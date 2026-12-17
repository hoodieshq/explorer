import type { ProgramIdlNames } from '@entities/idl';
import { findFailedProgramAddress, parseAnchorErrorLog, parseProgramLogs } from '@entities/program-logs';
import { isComputeBudget, type NamedInstruction, type TransactionWithMeta } from '@entities/transaction-data';
import { type ParsedInstruction, type PartiallyDecodedInstruction, PublicKey } from '@solana/web3.js';
import { parseInstructionError, type SupportedTransactionError } from '@utils/program-err';
import { BigNumber } from 'bignumber.js';

import { toSafeUint } from '@/app/shared/lib/bigint-to-number';

import { generateTokenBalanceRows } from './token-balance-rows';

/** What the transaction did, told from the side of the first signer whose balances changed. */
export type OutcomeSummary =
    | { kind: 'failed'; cause: FailureCause; attempt: string | undefined }
    | { kind: 'swapped'; paid: BalanceChange[]; received: BalanceChange[] }
    | { kind: 'bought'; item: TokenChange; price: BalanceChange }
    | { kind: 'sold'; item: TokenChange; price: BalanceChange }
    | { kind: 'deposited'; paid: BalanceChange[] }
    | { kind: 'sent'; paid: BalanceChange; sender: Recipient; recipient: Recipient | undefined }
    | { kind: 'received'; received: BalanceChange[] }
    | { kind: 'signed'; tokenHolders: PublicKey[] }
    | { kind: 'unknown' };

/** One account, named, or how many there are. */
export type Recipient = { kind: 'account'; address: PublicKey } | { kind: 'accounts'; count: number };

export type FailureCause =
    | { kind: 'transaction-error'; name: string; account: ErrorAccount | undefined }
    | ({ kind: 'builtin-instruction-error'; message: string } & FailedInstruction)
    | ({ kind: 'program-error-named'; name: string; message: string | undefined } & FailedInstruction)
    | ({ kind: 'program-error-code'; code: number } & FailedInstruction);

type FailedInstruction = { index: number; instruction: NamedInstruction | undefined };

type ErrorAccount = { kind: 'address'; address: PublicKey } | { kind: 'index'; index: number };

/** A balance change in lamports for SOL, in UI units for a token. */
export type BalanceChange = { kind: 'sol'; delta: BigNumber } | TokenChange;

type TokenChange = { kind: 'token'; mint: string; delta: BigNumber; decimals: number | undefined };

/** A program the transaction called at the top level, in call order. */
export type InvokedProgram = { programId: PublicKey; programName: string | undefined };

export function getOutcomeSummary({
    err,
    transactionWithMeta,
    instructions,
    idlNames,
}: {
    err: SupportedTransactionError | null | undefined;
    transactionWithMeta: TransactionWithMeta | undefined;
    instructions: readonly NamedInstruction[];
    idlNames: ReadonlyMap<string, ProgramIdlNames>;
}): OutcomeSummary {
    if (err) {
        return {
            attempt: getAttempt(transactionWithMeta),
            cause: getFailureCause({ err, idlNames, instructions, transactionWithMeta }),
            kind: 'failed',
        };
    }
    if (!transactionWithMeta?.meta) return { kind: 'unknown' };

    const changes = getBalanceChanges(transactionWithMeta);
    const subject = changes.find(({ signer, sol, tokens }) => signer && (sol.length > 0 || tokens.length > 0));
    if (!subject) {
        // No signer gained or lost beyond the fee, yet a program may have moved tokens it controls. Which of
        // those holders acted for the signer the balances cannot tell: a bot's vault and the pool it traded
        // with change alike. So the outcome names them all and picks no side.
        const tokenHolders = changes.filter(({ signer, tokens }) => !signer && tokens.length > 0);
        return { kind: 'signed', tokenHolders: tokenHolders.map(({ address }) => address) };
    }

    const own = [...subject.sol, ...subject.tokens];
    const paid = own.filter(({ delta }) => delta.lt(0));
    const received = own.filter(({ delta }) => delta.gt(0));
    const [onlyPaid] = paid;
    const [onlyReceived] = received;

    if (paid.length === 1 && received.length === 1 && onlyPaid && onlyReceived) {
        if (isNft(onlyReceived) && !isNft(onlyPaid)) return { item: onlyReceived, kind: 'bought', price: onlyPaid };
        if (isNft(onlyPaid) && !isNft(onlyReceived)) return { item: onlyPaid, kind: 'sold', price: onlyReceived };
    }
    // A pool hands a liquidity position over as an NFT: what was paid for it went into the pool, not to a seller.
    if (paid.length > 1 && received.length > 0 && received.every(isNft)) return { kind: 'deposited', paid };
    if (paid.length > 0 && received.length > 0) return { kind: 'swapped', paid, received };
    if (paid.length > 1) return { kind: 'deposited', paid };
    if (onlyPaid) {
        return {
            kind: 'sent',
            paid: onlyPaid,
            recipient: getRecipient(changes, subject.address, onlyPaid),
            sender: getSender(changes, subject.address, onlyPaid),
        };
    }
    return { kind: 'received', received };
}

type OutcomeClass = FailureCause['kind'] | Exclude<OutcomeSummary['kind'], 'failed'>;

export function toOutcomeClass(outcome: OutcomeSummary): OutcomeClass {
    return outcome.kind === 'failed' ? outcome.cause.kind : outcome.kind;
}

/** The programs the transaction called at the top level, each once, without Compute Budget when others exist. */
export function getInvokedPrograms(instructions: readonly NamedInstruction[]): InvokedProgram[] {
    const others = instructions.filter(({ programId }) => !isComputeBudget(programId));
    const listed = others.length > 0 ? others : instructions;

    const programs = new Map<string, InvokedProgram>();
    for (const { programId, programName } of listed) {
        const key = programId.toBase58();
        const known = programs.get(key);
        if (!known) programs.set(key, { programId, programName });
        else if (known.programName === undefined && programName !== undefined) known.programName = programName;
    }
    return [...programs.values()];
}

/**
 * Up to four significant digits, as explorer2 states amounts in its headline. The whole part of a number is
 * never rounded away: 215,448.72 reads 215,449, not 215,400.
 */
export function formatOutcomeAmount(amount: BigNumber): string {
    const value = amount.abs();
    if (value.lt(1)) return value.precision(4).toFormat();
    const wholeDigits = value.integerValue(BigNumber.ROUND_DOWN).toFixed().length;
    return value.decimalPlaces(Math.max(0, 4 - wholeDigits)).toFormat();
}

export function getFailedProgramAddress(transactionWithMeta: TransactionWithMeta | undefined): string | undefined {
    return findFailedProgramAddress(parseProgramLogs(transactionWithMeta?.meta?.logMessages ?? []));
}

/**
 * What a failed transaction set out to do, as explorer2 names it: a swap when it reached a trading venue, else the
 * first top-level call that is not set-up (compute budget, a nonce, an account to receive in, a note).
 */
function getAttempt(transactionWithMeta: TransactionWithMeta | undefined): string | undefined {
    if (!transactionWithMeta) return undefined;
    const { meta, transaction } = transactionWithMeta;
    // The logs name every program called, at any depth: a bot's own program trading on a pool still reads as a swap.
    const invoked = (meta?.logMessages ?? []).flatMap(line => {
        const [word, address, verb] = line.split(' ');
        return word === 'Program' && verb === 'invoke' && address ? [address] : [];
    });
    const topLevel = transaction.message.instructions.map(({ programId }) => programId.toBase58());
    if ([...topLevel, ...invoked].some(address => SWAP_VENUES.has(address))) return 'Swap';

    for (const instruction of transaction.message.instructions) {
        if (SETUP_PROGRAMS.has(instruction.programId.toBase58())) continue;
        if (!('parsed' in instruction) || typeof instruction.parsed !== 'object') return undefined;
        const type = String(instruction.parsed?.type);
        if (instruction.program === 'system' && (type === 'advanceNonce' || type.startsWith('createAccount'))) continue;
        if (instruction.program === 'spl-token' && (type.startsWith('initializeAccount') || type === 'syncNative')) {
            continue;
        }
        return ATTEMPTS.get(`${instruction.program}:${type}`);
    }
    return undefined;
}

const SWAP_VENUES = new Set([
    'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4',
    'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc',
    'pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA',
    '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8',
    'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK',
    'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C',
    'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo',
    '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
]);

const SETUP_PROGRAMS = new Set([
    'ComputeBudget111111111111111111111111111111',
    'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
    'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr',
    'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo',
]);

const ATTEMPTS = new Map([
    ['system:transfer', 'Transfer'],
    ['system:transferWithSeed', 'Transfer'],
    ['spl-token:transfer', 'Transfer'],
    ['spl-token:transferChecked', 'Transfer'],
    ['spl-token:burn', 'Burn'],
    ['spl-token:burnChecked', 'Burn'],
    ['spl-token:mintTo', 'Mint'],
    ['spl-token:mintToChecked', 'Mint'],
    ['spl-token:closeAccount', 'Close account'],
    ['stake:delegate', 'Stake'],
    ['stake:deactivate', 'Unstake'],
    ['stake:withdraw', 'Withdrawal'],
]);

function isNft(change: BalanceChange): change is TokenChange {
    return change.kind === 'token' && change.decimals === 0 && change.delta.abs().eq(1);
}

function getFailureCause({
    err,
    transactionWithMeta,
    instructions,
    idlNames,
}: {
    err: SupportedTransactionError;
    transactionWithMeta: TransactionWithMeta | undefined;
    instructions: readonly NamedInstruction[];
    idlNames: ReadonlyMap<string, ProgramIdlNames>;
}): FailureCause {
    const instructionError = parseInstructionError(err);
    if (!instructionError) return getTransactionErrorCause(err, transactionWithMeta);

    const { cause, index } = instructionError;
    const failed: FailedInstruction = { index, instruction: instructions.at(index) };
    if (cause.kind === 'builtin') return { ...failed, kind: 'builtin-instruction-error', message: cause.message };

    const anchorError = (transactionWithMeta?.meta?.logMessages ?? [])
        .map(parseAnchorErrorLog)
        .find(log => log?.code === cause.code);
    if (anchorError) {
        return { ...failed, kind: 'program-error-named', message: anchorError.message, name: anchorError.name };
    }

    const failedProgramAddress = getFailedProgramAddress(transactionWithMeta);
    const name =
        failedProgramAddress === undefined
            ? undefined
            : idlNames.get(failedProgramAddress)?.resolveErrorName?.(cause.code);
    if (name !== undefined) return { ...failed, kind: 'program-error-named', message: undefined, name };

    return { ...failed, code: cause.code, kind: 'program-error-code' };
}

function getTransactionErrorCause(
    err: SupportedTransactionError,
    transactionWithMeta: TransactionWithMeta | undefined,
): FailureCause {
    if (typeof err === 'string') return { account: undefined, kind: 'transaction-error', name: err };

    const [entry, ...otherEntries] = Object.entries(err);
    if (!entry || otherEntries.length > 0) {
        return { account: undefined, kind: 'transaction-error', name: JSON.stringify(err) };
    }

    const [name, detail] = entry;
    const hasPrimitiveDetail = ['bigint', 'number', 'string'].includes(typeof detail);
    return {
        account: getErrorAccount(detail, transactionWithMeta),
        kind: 'transaction-error',
        name: hasPrimitiveDetail ? `${name}: ${detail}` : name,
    };
}

function getErrorAccount(
    detail: unknown,
    transactionWithMeta: TransactionWithMeta | undefined,
): ErrorAccount | undefined {
    if (detail === null || typeof detail !== 'object' || !('account_index' in detail)) return undefined;
    const index = toSafeUint(detail.account_index);
    if (index === undefined) return undefined;

    const address = transactionWithMeta?.transaction.message.accountKeys.at(index)?.pubkey;
    return address ? { address, kind: 'address' } : { index, kind: 'index' };
}

/** The SOL and token changes of one holder: an account for SOL, the owner of its token accounts for tokens. */
type HolderChanges = { address: PublicKey; signer: boolean; sol: BalanceChange[]; tokens: TokenChange[] };

function getBalanceChanges({ meta, transaction }: TransactionWithMeta): HolderChanges[] {
    if (!meta) return [];
    const { accountKeys } = transaction.message;
    const solDeltas = getSolDeltas(meta, transaction);
    const tokenDeltas = getTokenDeltas(meta, accountKeys);

    const holders: HolderChanges[] = accountKeys.map(({ pubkey, signer }, index) => {
        const delta = solDeltas.get(index) ?? new BigNumber(0);
        return {
            address: pubkey,
            signer,
            sol: delta.isZero() ? [] : [{ delta, kind: 'sol' as const }],
            tokens: sumByMint(tokenDeltas.filter(({ owner }) => owner === pubkey.toBase58())),
        };
    });

    // A token transfer lists the recipient's token account, not the wallet that owns it, so the owner of a
    // token balance may be missing from the account keys.
    const listed = new Set(accountKeys.map(({ pubkey }) => pubkey.toBase58()));
    const unlisted = new Set(
        tokenDeltas.flatMap(({ owner }) => (owner !== undefined && !listed.has(owner) ? [owner] : [])),
    );
    for (const owner of unlisted) {
        holders.push({
            address: new PublicKey(owner),
            signer: false,
            sol: [],
            tokens: sumByMint(tokenDeltas.filter(delta => delta.owner === owner)),
        });
    }
    return holders;
}

function getRecipient(changes: HolderChanges[], subject: PublicKey, paid: BalanceChange): Recipient | undefined {
    const recipients = new Map<string, PublicKey>();
    for (const { address, sol, tokens } of changes) {
        if (address.equals(subject)) continue;
        const gains = paid.kind === 'sol' ? sol : tokens.filter(({ mint }) => mint === paid.mint);
        if (gains.some(({ delta }) => delta.gt(0))) recipients.set(address.toBase58(), address);
    }

    const [only] = recipients.values();
    if (recipients.size === 1 && only) return { address: only, kind: 'account' };
    return recipients.size > 1 ? { count: recipients.size, kind: 'accounts' } : undefined;
}

// Every account that lost what the signer sent: the signer, and any other it was sent from alongside.
function getSender(changes: HolderChanges[], subject: PublicKey, paid: BalanceChange): Recipient {
    const senders = new Set([subject.toBase58()]);
    for (const { address, sol, tokens } of changes) {
        const losses = paid.kind === 'sol' ? sol : tokens.filter(({ mint }) => mint === paid.mint);
        if (losses.some(({ delta }) => delta.lt(0))) senders.add(address.toBase58());
    }
    return senders.size === 1 ? { address: subject, kind: 'account' } : { count: senders.size, kind: 'accounts' };
}

type Meta = NonNullable<TransactionWithMeta['meta']>;

const FEE_PAYER_INDEX = 0;

/**
 * Lamport changes beyond the fee, with the rent of accounts the transaction created taken out: rent parks SOL
 * in an account the signer controls, so it is neither paid nor sent. explorer2 nets the rent of the signer's
 * own token accounts; this nets every created account that still exists afterwards, so a multisig proposal
 * or a new token account reads as no payment.
 */
function getSolDeltas(meta: Meta, transaction: TransactionWithMeta['transaction']): Map<number, BigNumber> {
    const { fee, postBalances, preBalances } = meta;
    const { accountKeys } = transaction.message;
    const deltas = new Map<number, BigNumber>();
    accountKeys.forEach((_, index) => {
        const pre = preBalances.at(index);
        const post = postBalances.at(index);
        if (pre === undefined || post === undefined) return;
        deltas.set(index, new BigNumber(post).minus(pre).plus(index === FEE_PAYER_INDEX ? fee : 0));
    });

    const indexOf = (address: string) => accountKeys.findIndex(({ pubkey }) => pubkey.toBase58() === address);
    for (const { newAccount, source, rent } of getCreatedAccounts(meta, transaction)) {
        const created = indexOf(newAccount);
        const payer = indexOf(source);
        const createdDelta = deltas.get(created);
        const payerDelta = deltas.get(payer);
        // An account closed again in the same transaction returned its rent already.
        if (!createdDelta || !payerDelta || createdDelta.lte(0)) continue;
        const parked = BigNumber.min(rent, createdDelta);
        deltas.set(created, createdDelta.minus(parked));
        deltas.set(payer, payerDelta.plus(parked));
    }
    return deltas;
}

type CreatedAccount = { newAccount: string; source: string; rent: BigNumber };

// The minimum balance of a rent-exempt account: (128 + data bytes) × 3480 lamports per byte-year × 2 years.
const RENT_EXEMPT_LAMPORTS_PER_BYTE = 6960;
const ACCOUNT_STORAGE_OVERHEAD = 128;

function getCreatedAccounts(meta: Meta, transaction: TransactionWithMeta['transaction']): CreatedAccount[] {
    const instructions = [
        ...transaction.message.instructions,
        ...(meta.innerInstructions ?? []).flatMap(({ instructions }) => instructions),
    ];
    return instructions.flatMap(instruction => {
        const created = readCreateAccount(instruction);
        if (!created) return [];
        // A System account made from the payer's own address and a seed answers to the payer alone, so all the SOL
        // put in it stays the payer's, not just the rent.
        if (created.owner === SYSTEM_PROGRAM_ADDRESS && created.base === created.source) {
            return [{ ...created, rent: new BigNumber(created.lamports) }];
        }
        // A program's data account holds rent and nothing else: whatever reached it from nothing is rent, a top-up
        // for a later resize included (an Orca position grows after it is made). Only a System or Stake account
        // holds SOL beyond the rent that someone can spend or stake.
        if (created.owner !== undefined && !SOL_HOLDING_OWNERS.has(created.owner)) {
            return [{ ...created, rent: new BigNumber(Infinity) }];
        }
        const rentExempt = new BigNumber(created.space + ACCOUNT_STORAGE_OVERHEAD).times(RENT_EXEMPT_LAMPORTS_PER_BYTE);
        return [{ ...created, rent: BigNumber.min(rentExempt, created.lamports) }];
    });
}

function readCreateAccount(
    instruction: ParsedInstruction | PartiallyDecodedInstruction,
): CreatedAccountInstruction | undefined {
    if (!('parsed' in instruction) || instruction.program !== 'system') return undefined;
    const { type, info } = instruction.parsed ?? {};
    if (type !== 'createAccount' && type !== 'createAccountWithSeed') return undefined;
    const { base, newAccount, owner, source, lamports, space } = info ?? {};
    if (typeof newAccount !== 'string' || typeof source !== 'string') return undefined;
    if (typeof lamports !== 'number' || typeof space !== 'number') return undefined;
    return {
        base: typeof base === 'string' ? base : undefined,
        lamports,
        newAccount,
        owner: typeof owner === 'string' ? owner : undefined,
        source,
        space,
    };
}

type CreatedAccountInstruction = {
    newAccount: string;
    source: string;
    lamports: number;
    space: number;
    /** The address the account was derived from, for `createAccountWithSeed`. */
    base: string | undefined;
    owner: string | undefined;
};

const SYSTEM_PROGRAM_ADDRESS = '11111111111111111111111111111111';
const SOL_HOLDING_OWNERS = new Set([SYSTEM_PROGRAM_ADDRESS, 'Stake11111111111111111111111111111111111111']);

type TokenDelta = { owner: string | undefined; mint: string; delta: BigNumber; decimals: number | undefined };

function getTokenDeltas(meta: Meta, accountKeys: TransactionWithMeta['transaction']['message']['accountKeys']) {
    const { postTokenBalances, preTokenBalances } = meta;
    if (!preTokenBalances || !postTokenBalances) return [];

    const preOwners = new Map(preTokenBalances.map(({ accountIndex, owner }) => [accountIndex, owner]));
    const decimals = new Map(
        [...preTokenBalances, ...postTokenBalances].map(({ mint, uiTokenAmount }) => [mint, uiTokenAmount.decimals]),
    );
    return generateTokenBalanceRows(preTokenBalances, postTokenBalances, accountKeys).map(
        ({ accountIndex, delta, mint, owner }): TokenDelta => ({
            decimals: decimals.get(mint),
            delta,
            mint,
            owner: owner ?? preOwners.get(accountIndex),
        }),
    );
}

function sumByMint(tokenDeltas: readonly TokenDelta[]): TokenChange[] {
    const sums = new Map<string, TokenChange>();
    for (const { decimals, delta, mint } of tokenDeltas) {
        const sum = sums.get(mint);
        sums.set(mint, { decimals, delta: (sum?.delta ?? new BigNumber(0)).plus(delta), kind: 'token', mint });
    }
    return [...sums.values()].filter(({ delta }) => !delta.isZero());
}
