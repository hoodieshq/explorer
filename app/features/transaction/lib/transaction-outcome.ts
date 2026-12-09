import type { ProgramIdlNames } from '@entities/idl';
import { findFailedProgramAddress, parseAnchorErrorLog, parseProgramLogs } from '@entities/program-logs';
import { isComputeBudget, type NamedInstruction, type TransactionWithMeta } from '@entities/transaction-data';
import type { PublicKey } from '@solana/web3.js';
import { parseInstructionError, type SupportedTransactionError } from '@utils/program-err';
import { BigNumber } from 'bignumber.js';

import { toSafeUint } from '@/app/shared/lib/bigint-to-number';

import { generateTokenBalanceRows } from './token-balance-rows';

export type TransactionOutcome =
    | { kind: 'failed'; cause: FailureCause }
    | {
          kind: 'balance-change';
          subject: PublicKey;
          paid: BalanceChange[];
          received: BalanceChange[];
          instructions: NamedInstruction[];
      }
    | { kind: 'calls'; instructions: NamedInstruction[] }
    | { kind: 'unknown' };

export type FailureCause =
    | { kind: 'transaction-error'; name: string; account: ErrorAccount | undefined }
    | ({ kind: 'builtin-instruction-error'; message: string } & FailedInstruction)
    | ({ kind: 'program-error-named'; name: string; message: string | undefined } & FailedInstruction)
    | ({ kind: 'program-error-code'; code: number } & FailedInstruction);

type FailedInstruction = { index: number; instruction: NamedInstruction | undefined };

type ErrorAccount = { kind: 'address'; address: PublicKey } | { kind: 'index'; index: number };

export type BalanceChange = { kind: 'sol'; delta: BigNumber } | { kind: 'token'; mint: string; delta: BigNumber };

export function getTransactionOutcome({
    err,
    transactionWithMeta,
    instructions,
    idlNames,
}: {
    err: SupportedTransactionError | null | undefined;
    transactionWithMeta: TransactionWithMeta | undefined;
    instructions: readonly NamedInstruction[];
    idlNames: ReadonlyMap<string, ProgramIdlNames>;
}): TransactionOutcome {
    if (err) return { cause: getFailureCause({ err, idlNames, instructions, transactionWithMeta }), kind: 'failed' };
    if (!transactionWithMeta) return { kind: 'unknown' };

    const listed = omitComputeBudget(instructions);
    const balanceChange = getSubjectBalanceChange(transactionWithMeta);
    if (balanceChange) return { ...balanceChange, instructions: listed, kind: 'balance-change' };
    if (listed.length === 0) return { kind: 'unknown' };
    return { instructions: listed, kind: 'calls' };
}

type OutcomeClass =
    FailureCause['kind'] | 'paid-and-received' | 'paid' | 'received' | 'calls-named' | 'calls-unnamed' | 'unknown';

export function toOutcomeClass(outcome: TransactionOutcome): OutcomeClass {
    switch (outcome.kind) {
        case 'failed':
            return outcome.cause.kind;
        case 'balance-change':
            if (outcome.paid.length === 0) return 'received';
            return outcome.received.length === 0 ? 'paid' : 'paid-and-received';
        case 'calls':
            return outcome.instructions.some(isNamed) ? 'calls-named' : 'calls-unnamed';
        case 'unknown':
            return 'unknown';
    }
}

export function getFailedProgramAddress(transactionWithMeta: TransactionWithMeta | undefined): string | undefined {
    return findFailedProgramAddress(parseProgramLogs(transactionWithMeta?.meta?.logMessages ?? []));
}

function isNamed({ name, programName }: NamedInstruction): boolean {
    return name !== undefined || programName !== undefined;
}

function omitComputeBudget(instructions: readonly NamedInstruction[]): NamedInstruction[] {
    const others = instructions.filter(({ programId }) => !isComputeBudget(programId));
    return others.length > 0 ? others : [...instructions];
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

function getSubjectBalanceChange({
    meta,
    transaction,
}: TransactionWithMeta): { subject: PublicKey; paid: BalanceChange[]; received: BalanceChange[] } | undefined {
    if (!meta) return undefined;

    const { accountKeys } = transaction.message;
    const tokenDeltas = getTokenDeltas(meta, accountKeys);

    for (const [index, { pubkey, signer }] of accountKeys.entries()) {
        if (!signer) continue;

        const changes = [
            ...getSolChange(meta, index),
            ...sumByMint(tokenDeltas.filter(({ owner }) => owner === pubkey.toBase58())),
        ];
        if (changes.length === 0) continue;

        return {
            paid: changes.filter(({ delta }) => delta.lt(0)),
            received: changes.filter(({ delta }) => delta.gt(0)),
            subject: pubkey,
        };
    }
    return undefined;
}

type Meta = NonNullable<TransactionWithMeta['meta']>;

const FEE_PAYER_INDEX = 0;

function getSolChange({ fee, postBalances, preBalances }: Meta, index: number): BalanceChange[] {
    const pre = preBalances.at(index);
    const post = postBalances.at(index);
    if (pre === undefined || post === undefined) return [];

    const delta = new BigNumber(post).minus(pre).plus(index === FEE_PAYER_INDEX ? fee : 0);
    return delta.isZero() ? [] : [{ delta, kind: 'sol' }];
}

type TokenDelta = { owner: string | undefined; mint: string; delta: BigNumber };

function getTokenDeltas(
    { postTokenBalances, preTokenBalances }: Meta,
    accountKeys: TransactionWithMeta['transaction']['message']['accountKeys'],
): TokenDelta[] {
    if (!preTokenBalances || !postTokenBalances) return [];

    const preOwners = new Map(preTokenBalances.map(({ accountIndex, owner }) => [accountIndex, owner]));
    return generateTokenBalanceRows(preTokenBalances, postTokenBalances, accountKeys).map(
        ({ accountIndex, delta, mint, owner }) => ({ delta, mint, owner: owner ?? preOwners.get(accountIndex) }),
    );
}

function sumByMint(tokenDeltas: readonly TokenDelta[]): BalanceChange[] {
    const sums = new Map<string, BigNumber>();
    for (const { delta, mint } of tokenDeltas) {
        sums.set(mint, (sums.get(mint) ?? new BigNumber(0)).plus(delta));
    }
    return [...sums]
        .filter(([, delta]) => !delta.isZero())
        .map(([mint, delta]) => ({ delta, kind: 'token' as const, mint }));
}
