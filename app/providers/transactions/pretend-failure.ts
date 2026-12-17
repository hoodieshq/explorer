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

export function getPretendFailure(signature: string | undefined): PretendFailure | undefined {
    return signature === undefined ? undefined : PRETEND_FAILURES.get(signature);
}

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
 * on consumed comes back, less what the failing one still spends; a sample's are flat calls, so each consumed line
 * among them is one of theirs.
 */
function cutLogs(logs: string[], { index, code, log, consumed }: PretendFailure): { logs: string[]; unspent: number } {
    const starts = logs.flatMap((line, at) => (line.endsWith(INVOKE) ? [at] : []));
    const start = starts.at(index);
    if (start === undefined) return { logs, unspent: 0 };
    const invoke = logs.at(start) ?? '';
    const program = invoke.slice('Program '.length, -INVOKE.length);
    const spent = logs.slice(start).reduce((sum, line) => sum + (readConsumed(line)?.used ?? 0), 0);
    const left = readConsumed(logs.at(start + 1) ?? '')?.of ?? 200_000;
    return {
        logs: [
            ...logs.slice(0, start),
            invoke,
            log,
            `Program ${program} consumed ${consumed} of ${left} compute units`,
            `Program ${program} failed: custom program error: 0x${code.toString(16)}`,
        ],
        unspent: spent - consumed,
    };
}

const INVOKE = ' invoke [1]';

// "Program <id> consumed <used> of <of> compute units".
function readConsumed(line: string): { used: number; of: number } | undefined {
    const words = line.split(' ');
    const at = words.indexOf('consumed');
    if (at === -1 || words.at(at + 2) !== 'of') return undefined;
    return { of: Number(words.at(at + 3)), used: Number(words.at(at + 1)) };
}
