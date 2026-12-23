import type { NamedInstruction, TransactionWithMeta } from '@entities/transaction-data';
import { getOwn } from '@shared/lib/object';
import type { ParsedInstruction, PartiallyDecodedInstruction, PublicKey } from '@solana/web3.js';
import { BigNumber } from 'bignumber.js';

import type { BalanceChange, OutcomeSummary } from './outcome-summary';

type TokenAmount = Extract<BalanceChange, { kind: 'token' }>;

/**
 * What the called program says the transaction did. The author of the program writes the name, so it is a claim and
 * not a fact: `contradiction` holds what the signer paid when the name promises them something and they only paid.
 */
export type ProgramClaim =
    | { kind: 'quote'; name: string }
    /** `name` is absent when its text is itself suspicious (see `isSuspiciousText`). */
    | { kind: 'contradiction'; name: string | undefined; paid: BalanceChange[] };

/** Control of the signer's assets that another account still holds once the transaction ends. */
export type ControlGrant =
    /** `amount` is absent when the approval has no limit. */
    | { kind: 'spend'; to: string; mint: string; amount: TokenAmount | undefined }
    | { kind: 'token-account'; to: string; amount: TokenAmount }
    | { kind: 'wallet'; to: string; wallet: string };

export type TransactionSignals = {
    claim: ProgramClaim | undefined;
    grants: ControlGrant[];
    /** Accounts of the transaction that the Explorer lists as part of a hack or a scam. */
    flagged: PublicKey[];
};

export function getTransactionSignals({
    outcome,
    instructions,
    transactionWithMeta,
    isFlagged,
}: {
    outcome: OutcomeSummary;
    instructions: readonly NamedInstruction[];
    transactionWithMeta: TransactionWithMeta | undefined;
    isFlagged: (address: string) => boolean;
}): TransactionSignals {
    if (!transactionWithMeta?.meta || outcome.kind === 'unknown') return NO_SIGNALS;

    return {
        claim: getProgramClaim({ instructions, outcome, transactionWithMeta }),
        flagged: transactionWithMeta.transaction.message.accountKeys.flatMap(({ pubkey }) =>
            isFlagged(pubkey.toBase58()) ? [pubkey] : [],
        ),
        // A failed transaction is rolled back, and the control it handed over with it.
        grants: outcome.kind === 'failed' ? [] : getControlGrants(transactionWithMeta),
    };
}

const NO_SIGNALS: TransactionSignals = { claim: undefined, flagged: [], grants: [] };

function getProgramClaim({
    outcome,
    instructions,
    transactionWithMeta,
}: {
    outcome: OutcomeSummary;
    instructions: readonly NamedInstruction[];
    transactionWithMeta: TransactionWithMeta;
}): ProgramClaim | undefined {
    const acting = instructions.filter(({ programId }) => !KNOWN_MEANING_PROGRAMS.has(programId.toBase58()));
    const logs = transactionWithMeta.meta?.logMessages ?? [];
    const names = getActionNames(acting, logs);
    // The first call often prepares the accounts of the one that acts.
    const rawName = names.find(name => !SETUP_NAME.test(toWords(name))) ?? names.at(0);
    if (rawName === undefined) return undefined;

    const name = toWords(rawName);
    const suspicious = isSuspiciousText(rawName);
    const paid = getOnlyPaid(outcome);
    // With two actions the payment can belong to the other one. A compressed NFT is received without any balance change.
    if (paid && acting.length === 1 && INCOMING.test(name) && !logs.some(line => line.includes(BUBBLEGUM))) {
        return { kind: 'contradiction', name: suspicious ? undefined : name, paid };
    }
    if (suspicious) return undefined;
    // A title that names the action in the Explorer's own words leaves the program's name nothing to add.
    if ('action' in outcome && outcome.action) return undefined;
    // "Swapped …" already says what a program calls Route or Buy.
    if (TRADES.has(outcome.kind) && TRADE_NAME.test(name)) return undefined;
    return { kind: 'quote', name };
}

function getOnlyPaid(outcome: OutcomeSummary): BalanceChange[] | undefined {
    if (outcome.kind === 'sent') return [outcome.paid];
    return outcome.kind === 'deposited' ? outcome.paid : undefined;
}

// Withdraw, collect and harvest are left out: such a call often pays into a position before it takes from it.
// eslint-disable-next-line no-restricted-syntax -- matches one word at the start of a name
const INCOMING = /^(claim|receive|redeem|refund|reward|airdrop|bonus|gift)/i;
const TRADES = new Set<OutcomeSummary['kind']>(['swapped', 'bought', 'sold']);
// eslint-disable-next-line no-restricted-syntax -- matches whole words
const TRADE_NAME = /\b(swap|route|buy|sell|trade)\b/i;
const BUBBLEGUM = 'BGUMAp9Gq7iTEuizy4pqaxsTyUCBK68MDfK752saRPUY';

// eslint-disable-next-line no-restricted-syntax -- matches whole words
const SETUP_NAME = /\b(initialize|init|idempotency|nonce|refresh|wrap|flash (borrow|loan)|flashloan)\b/i;

/** An Anchor program logs the name of each instruction it runs, so a program with no IDL can still name its action. */
function getActionNames(acting: readonly NamedInstruction[], logs: readonly string[]): string[] {
    const callCounts = new Map<string, number>();
    return acting.flatMap(({ name, programId }) => {
        const address = programId.toBase58();
        const call = callCounts.get(address) ?? 0;
        callCounts.set(address, call + 1);
        if (name !== undefined) return [name];
        const invoke = `Program ${address} invoke [1]`;
        const logged = logs.flatMap((line, index) => (line === invoke ? [logs.at(index + 1) ?? ''] : [])).at(call);
        const loggedName = LOGGED_NAME.exec(logged ?? '')?.[1];
        return loggedName === undefined ? [] : [loggedName];
    });
}

// eslint-disable-next-line no-restricted-syntax -- reads the name out of a log line
const LOGGED_NAME = /^Program log: Instruction: (.+)$/;

// `ClaimReward` and `claim_reward` as the instruction cards show them: Claim Reward.
function toWords(name: string): string {
    const words = name
        .split('_')
        // eslint-disable-next-line no-restricted-syntax -- a space where a lowercase letter or digit meets an uppercase one
        .map(word => word.replace(/([a-z0-9])([A-Z])/g, '$1 $2'))
        .join(' ')
        .trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Whether the text of a program is not the name of an action: a link, a domain, bait, or characters that no
 * identifier holds. Look-alike letters and invisible characters are outside printable ASCII.
 */
export function isSuspiciousText(text: string): boolean {
    return text.length > MAX_NAME_LENGTH || !PRINTABLE_ASCII.test(text) || LINK.test(text) || BAIT.test(text);
}

const MAX_NAME_LENGTH = 48;
// eslint-disable-next-line no-restricted-syntax -- a character range
const PRINTABLE_ASCII = /^[ -~]+$/;
// eslint-disable-next-line no-restricted-syntax -- a domain has no fixed text
const LINK = /:\/\/|www\.|@|\bt\.me\b|[a-z0-9-]\.[a-z]{2,}/i;
// eslint-disable-next-line no-restricted-syntax -- matches any of several words, in any case
const BAIT = /winner|congrat|voucher|visit|verify ?_?(your|wallet)/i;

// Programs whose names the Explorer states itself, or that only set the transaction up or guard it.
const KNOWN_MEANING_PROGRAMS = new Set([
    '11111111111111111111111111111111',
    'AddressLookupTab1e1111111111111111111111111',
    'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
    'BPFLoaderUpgradeab1e11111111111111111111111',
    'ComputeBudget111111111111111111111111111111',
    'Ed25519SigVerify111111111111111111111111111',
    'KeccakSecp256k11111111111111111111111111111',
    'L2TExMFKdjpN9kozasaurPirfHy9P8sbXoAN1qA3S95',
    'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo',
    'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr',
    'Secp256r1SigVerify1111111111111111111111111',
    'Stake11111111111111111111111111111111111111',
    'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
    'Vote111111111111111111111111111111111111111',
]);

/**
 * Replays the approvals and owner changes in the order they ran, and keeps the ones still in force at the end: an
 * approval that was spent, revoked or closed with its account gave nobody a lasting right.
 */
function getControlGrants({ meta, transaction }: TransactionWithMeta): ControlGrant[] {
    if (!meta) return [];
    const { accountKeys, instructions } = transaction.message;
    const signers = new Set(accountKeys.flatMap(({ pubkey, signer }) => (signer ? [pubkey.toBase58()] : [])));
    const indexOf = (address: string) => accountKeys.findIndex(({ pubkey }) => pubkey.toBase58() === address);
    const balanceOf = (balances: typeof meta.preTokenBalances, account: string) => {
        const index = indexOf(account);
        return balances?.find(({ accountIndex }) => accountIndex === index);
    };

    const approvals = new Map<string, { delegate: string; left: BigNumber }>();
    const owners = new Map<string, string>();
    const wallets = new Map<string, string>();

    const ordered = instructions.flatMap((instruction, index) => [
        instruction,
        ...(meta.innerInstructions ?? []).flatMap(inner => (inner.index === index ? inner.instructions : [])),
    ]);
    for (const instruction of ordered) {
        const call = readCall(instruction);
        if (!call) continue;
        const { type, text, amount } = call;

        if (call.program === 'system') {
            const wallet = text('account');
            const owner = text('owner');
            // A signer with no SOL beforehand is an account being created, which is assigned to its program by design.
            const existed = wallet !== undefined && (meta.preBalances.at(indexOf(wallet)) ?? 0) > 0;
            if (type === 'assign' && wallet && owner && existed && signers.has(wallet)) wallets.set(wallet, owner);
            continue;
        }

        const source = text('source');
        const account = text('account');
        const authority = text('authority') ?? text('multisigAuthority');
        if (type === 'approve' || type === 'approveChecked') {
            const delegate = text('delegate');
            const owner = text('owner');
            if (!source || !delegate || !owner || !amount) continue;
            if (signers.has(owner) && !signers.has(delegate)) approvals.set(source, { delegate, left: amount });
            else approvals.delete(source);
        } else if (type === 'revoke') {
            if (source) approvals.delete(source);
        } else if (type === 'closeAccount') {
            if (account) approvals.delete(account);
        } else if (type.startsWith('transfer') || type.startsWith('burn')) {
            const from = source ?? account;
            const approval = from === undefined ? undefined : approvals.get(from);
            if (approval && amount && authority === approval.delegate) approval.left = approval.left.minus(amount);
        } else if (type === 'setAuthority' && text('authorityType') === 'accountOwner') {
            const newOwner = text('newAuthority');
            if (!account || !newOwner || !authority) continue;
            // A change of owner clears the account's delegate.
            approvals.delete(account);
            if (signers.has(authority) && !signers.has(newOwner)) owners.set(account, newOwner);
            else owners.delete(account);
        }
    }

    return [
        ...[...wallets].map(([wallet, to]): ControlGrant => ({ kind: 'wallet', to, wallet })),
        ...[...owners].flatMap(([account, to]): ControlGrant[] => {
            // An account made in the same transaction is an escrow or a transfer in two steps, not one the signer had.
            const post = balanceOf(meta.postTokenBalances, account);
            if (!post || !balanceOf(meta.preTokenBalances, account)) return [];
            const { amount, decimals } = post.uiTokenAmount;
            return [{ amount: toTokenAmount(post.mint, new BigNumber(amount), decimals), kind: 'token-account', to }];
        }),
        ...[...approvals].flatMap(([account, { delegate, left }]): ControlGrant[] => {
            const balance = balanceOf(meta.postTokenBalances, account);
            if (!balance || left.lte(0)) return [];
            const { mint, uiTokenAmount } = balance;
            const amount = left.gte(NO_LIMIT) ? undefined : toTokenAmount(mint, left, uiTokenAmount.decimals);
            return [{ amount, kind: 'spend', mint, to: delegate }];
        }),
    ];
}

// Half of the largest u64: an approval meant as unlimited stays above it after what was spent.
const NO_LIMIT = new BigNumber(2).pow(63);

function toTokenAmount(mint: string, raw: BigNumber, decimals: number): TokenAmount {
    return { decimals, delta: raw.shiftedBy(-decimals), kind: 'token', mint };
}

function readCall(instruction: ParsedInstruction | PartiallyDecodedInstruction) {
    if (!('parsed' in instruction) || typeof instruction.parsed !== 'object' || !instruction.parsed) return undefined;
    if (!CONTROL_PROGRAMS.has(instruction.program)) return undefined;
    const { type, info } = instruction.parsed;
    if (typeof type !== 'string' || typeof info !== 'object' || !info) return undefined;
    const text = (key: string): string | undefined => asString(getOwn(info, key));
    const raw: unknown = info.tokenAmount?.amount ?? info.amount;
    return {
        amount: typeof raw === 'string' ? new BigNumber(raw) : undefined,
        program: instruction.program,
        text,
        type,
    };
}

function asString(value: unknown): string | undefined {
    return typeof value === 'string' ? value : undefined;
}

// The RPC names both token programs `spl-token`.
const CONTROL_PROGRAMS = new Set(['system', 'spl-token']);
