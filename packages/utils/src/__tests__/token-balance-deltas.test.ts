import { describe, expect, it } from 'vitest';

import { formatDecimal, getTokenBalanceDeltas, type TokenBalanceEntry } from '../token-balance-deltas.js';

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const OTHER_MINT = 'So11111111111111111111111111111111111111112';

function balance(accountIndex: number, uiAmountString: string | undefined, mint = MINT): TokenBalanceEntry {
    return { accountIndex, mint, owner: 'owner', uiTokenAmount: { uiAmountString } };
}

describe('getTokenBalanceDeltas', () => {
    it('should subtract the pre balance from the post balance without a rounding error', () => {
        const deltas = getTokenBalanceDeltas(
            [balance(3, '0.1'), balance(1, '18446744073709.551615')],
            [balance(3, '0.3'), balance(1, '18446744073709.551614')],
        );

        expect(deltas).toEqual([
            { accountIndex: 1, balance: '18446744073709.551614', delta: '-0.000001', mint: MINT, owner: 'owner' },
            { accountIndex: 3, balance: '0.3', delta: '0.2', mint: MINT, owner: 'owner' },
        ]);
    });

    it('should give a negative delta, a zero balance and no owner for an account closed in the transaction', () => {
        expect(getTokenBalanceDeltas([balance(2, '270.363287')], [])).toEqual([
            { accountIndex: 2, balance: '0', delta: '-270.363287', mint: MINT, owner: undefined },
        ]);
    });

    it('should give the whole balance as the delta of an account created in the transaction', () => {
        expect(getTokenBalanceDeltas([], [balance(2, '5')])).toEqual([
            { accountIndex: 2, balance: '5', delta: '5', mint: MINT, owner: 'owner' },
        ]);
    });

    it('should give one row per mint when the mint of an account changes', () => {
        expect(getTokenBalanceDeltas([balance(2, '4')], [balance(2, '7', OTHER_MINT)])).toEqual([
            { accountIndex: 2, balance: '0', delta: '-4', mint: MINT, owner: 'owner' },
            { accountIndex: 2, balance: '7', delta: '7', mint: OTHER_MINT, owner: 'owner' },
        ]);
    });

    it('should give no row for a balance without a UI amount string', () => {
        expect(getTokenBalanceDeltas([balance(1, undefined)], [balance(1, '7'), balance(2, undefined)])).toEqual([]);
    });
});

describe('formatDecimal', () => {
    it('should put the sign before the whole part and drop the trailing zeros', () => {
        expect(formatDecimal(-5000n, 9)).toBe('-0.000005');
        expect(formatDecimal(-1_500_000_000n, 9)).toBe('-1.5');
        expect(formatDecimal(1_000_000_000_000_000_001n, 9)).toBe('1000000000.000000001');
        expect(formatDecimal(7n, 0)).toBe('7');
    });
});
