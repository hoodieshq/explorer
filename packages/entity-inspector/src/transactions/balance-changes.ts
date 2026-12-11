import { formatDecimal, getTokenBalanceDeltas } from '@explorer/utils';

import type { TransactionProbeEnvelope } from '../rpc/types.js';

const SOL_DECIMALS = 9;

/** A balance that the transaction changed. `delta` is a signed UI amount. */
export type BalanceChange =
    | { asset: 'sol'; account: string; delta: string }
    | { asset: 'token'; account: string; owner?: string | undefined; mint: string; delta: string };

export function getBalanceChanges(
    meta: NonNullable<TransactionProbeEnvelope>['meta'],
    accountKeys: readonly string[],
): BalanceChange[] {
    const changes: BalanceChange[] = [];
    const postBalances = meta?.postBalances ?? [];
    (meta?.preBalances ?? []).forEach((preBalance, accountIndex) => {
        const account = accountKeys[accountIndex];
        const postBalance = postBalances[accountIndex];
        if (account === undefined || postBalance === undefined) return;
        const lamports = BigInt(postBalance) - BigInt(preBalance);
        if (lamports === 0n) return;
        changes.push({ account, asset: 'sol', delta: formatDecimal(lamports, SOL_DECIMALS) });
    });

    for (const { accountIndex, delta, mint, owner } of getTokenBalanceDeltas(
        meta?.preTokenBalances ?? [],
        meta?.postTokenBalances ?? [],
    )) {
        const account = accountKeys[accountIndex];
        if (account === undefined || /^-?0(\.0+)?$/.test(delta)) continue;
        changes.push({ account, asset: 'token', delta, mint, owner });
    }
    return changes;
}
