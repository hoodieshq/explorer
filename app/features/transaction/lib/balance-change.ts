import type { BigNumber } from 'bignumber.js';

/** A balance change in lamports for SOL, in UI units for a token. */
export type BalanceChange = { kind: 'sol'; delta: BigNumber } | TokenChange;

export type TokenChange = { kind: 'token'; mint: string; delta: BigNumber; decimals: number | undefined };

export function isNft(change: BalanceChange): change is TokenChange {
    return change.kind === 'token' && change.decimals === 0 && change.delta.abs().eq(1);
}
