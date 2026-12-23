// REVIEW(HOO-1701): the design review shows one transaction both ways: Space turns a sample success into the failure
// it could have been, in the data every card reads, so the status, the instructions, the logs, the balances and
// Explain's answer tell the same story. Remove this file and its callers before the external PR.
import type { TransactionWithMeta } from '@entities/transaction-data';
import type { TransactionError } from '@solana/web3.js';
import { atom } from 'jotai';

/** The signature shown as its failure, if any. */
export const pretendFailureAtom = atom<string | undefined>(undefined);

/**
 * How a sample fails: the instruction that stops, counted from 0, the program's error code, and the log line the
 * program writes before it stops.
 */
export type PretendFailure = { index: number; code: number; log: string; consumed: number };

// The payout with a memo, its USDT frozen by Tether: the Token Program refuses the transfer (instruction 5, its
// error 17, AccountFrozen), after the two accounts the payout opens; the memo never runs.
const PRETEND_FAILURES = new Map<string, PretendFailure>([
    [
        '4zEvY79dYfsknCKNePDT8bPHi5Q2mRfV6euuF7Nt48tCP2ooxiJR46mCqhbgWxr2Dj1mDkLvhMiu5bKd4KcNCrQ6',
        { code: 17, consumed: 58, index: 4, log: 'Program log: Error: Account is frozen' },
    ],
]);

/**
 * How a transaction would fail: a sample by the failure written for it, any other that landed at the last instruction it
 * is about, with the error a program's own codes start at. None for one that failed on chain or is not loaded yet.
 */
export function getPretendFailure(
    signature: string | undefined,
    transaction: TransactionWithMeta | null | undefined,
): PretendFailure | undefined {
    if (signature === undefined) return undefined;
    const written = PRETEND_FAILURES.get(signature);
    if (written) return written;
    if (!transaction?.meta || transaction.meta.err) return undefined;
    const programs = transaction.transaction.message.instructions.map(({ programId }) => programId.toBase58());
    // A swap ends by closing its token account, so a program of its own comes before the native ones.
    const own = programs.findLastIndex(program => !SETUP_PROGRAMS.has(program) && !NATIVE_PROGRAMS.has(program));
    const lastMain = own === -1 ? programs.findLastIndex(program => !SETUP_PROGRAMS.has(program)) : own;
    const index = lastMain === -1 ? programs.length - 1 : lastMain;
    const program = programs.at(index);
    if (program === undefined) return undefined;
    return {
        code: NATIVE_PROGRAMS.has(program) ? NATIVE_CODE : FIRST_CUSTOM_CODE,
        consumed: 5_000,
        index,
        log: 'Program log: Error: the instruction was refused',
    };
}

// Anchor numbers a program's own errors from here; the System and token programs' 1 is too small a balance.
const FIRST_CUSTOM_CODE = 6000;
const NATIVE_CODE = 1;

const NATIVE_PROGRAMS = new Set([
    '11111111111111111111111111111111',
    'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
    'Stake11111111111111111111111111111111111111',
]);

const SETUP_PROGRAMS = new Set([
    'ComputeBudget111111111111111111111111111111',
    'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
    'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr',
    'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo',
]);

export function getPretendError({ index, code }: PretendFailure): TransactionError {
    return { InstructionError: [index, { Custom: code }] };
}

/**
 * The transaction as it would read had it failed: the error in its meta, the logs cut at the failing instruction, no
 * inner instructions after it, every balance as it was but the fee payer's, less the fee, and the compute of the
 * instructions that never ran given back.
 */
export function pretendFailed(transaction: TransactionWithMeta, failure: PretendFailure): TransactionWithMeta {
    const { meta } = transaction;
    if (!meta) return transaction;
    const err = getPretendError(failure);
    const { logs, unspent } = cutLogs(meta.logMessages ?? [], failure);
    return {
        ...transaction,
        meta: {
            ...meta,
            ...(meta.computeUnitsConsumed !== undefined && {
                computeUnitsConsumed: meta.computeUnitsConsumed - unspent,
            }),
            err,
            ...(meta.innerInstructions && {
                innerInstructions: meta.innerInstructions.filter(({ index }) => index < failure.index),
            }),
            logMessages: logs,
            postBalances: meta.preBalances.map((balance, index) => (index === 0 ? balance - meta.fee : balance)),
            ...(meta.preTokenBalances && { postTokenBalances: meta.preTokenBalances }),
        },
    };
}

/**
 * The logs up to the failing instruction, then its own: its invocation, the program's error, what it consumed and
 * its failure. Each top-level instruction opens with an `invoke [1]` line. What the instructions from the failing one
 * on consumed comes back, less what the failing one still spends. A call inside an instruction counts in the
 * instruction's own line, so only the lines of the top-level ones are summed.
 */
function cutLogs(logs: string[], { index, code, log, consumed }: PretendFailure): { logs: string[]; unspent: number } {
    const starts = logs.flatMap((line, at) => (line.endsWith(INVOKE) ? [at] : []));
    const start = starts.at(index);
    if (start === undefined) return { logs, unspent: 0 };
    const invoke = logs.at(start) ?? '';
    const program = invoke.slice('Program '.length, -INVOKE.length);
    const consumedLines = readTopLevelConsumed(logs.slice(start));
    const spent = consumedLines.reduce((sum, { used }) => sum + used, 0);
    const left = consumedLines.at(0)?.of ?? 200_000;
    // No more than the instruction spent when it landed, so the compute never grows by failing.
    const used = Math.min(consumed, consumedLines.at(0)?.used ?? consumed);
    return {
        logs: [
            ...logs.slice(0, start),
            invoke,
            log,
            `Program ${program} consumed ${used} of ${left} compute units`,
            `Program ${program} failed: custom program error: 0x${code.toString(16)}`,
        ],
        unspent: Math.max(0, spent - used),
    };
}

const INVOKE = ' invoke [1]';

/** What each top-level instruction consumed, told by how deep the calls stand when the line is written. */
function readTopLevelConsumed(logs: string[]): { used: number; of: number }[] {
    let depth = 0;
    const lines: { used: number; of: number }[] = [];
    for (const line of logs) {
        if (!line.startsWith('Program ') || line.startsWith('Program log:') || line.startsWith('Program data:'))
            continue;
        const consumed = readConsumed(line);
        if (line.includes(' invoke [')) depth++;
        else if (line.endsWith(' success') || line.includes(' failed')) depth--;
        else if (consumed && depth === 1) lines.push(consumed);
    }
    return lines;
}

// "Program <id> consumed <used> of <of> compute units".
function readConsumed(line: string): { used: number; of: number } | undefined {
    const words = line.split(' ');
    const at = words.indexOf('consumed');
    if (at === -1 || words.at(at + 2) !== 'of') return undefined;
    return { of: Number(words.at(at + 3)), used: Number(words.at(at + 1)) };
}
