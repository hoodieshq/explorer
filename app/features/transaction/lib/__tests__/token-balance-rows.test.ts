import { PublicKey, type TokenBalance } from '@solana/web3.js';
import { BigNumber } from 'bignumber.js';
import { describe, expect, it } from 'vitest';

import { generateTokenBalanceRows } from '../token-balance-rows';

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const ACCOUNTS = [PublicKey.default, new PublicKey(MINT)].map(pubkey => ({ pubkey, signer: false, writable: true }));

function tokenBalance(accountIndex: number, uiAmountString: string): TokenBalance {
    return {
        accountIndex,
        mint: MINT,
        owner: 'owner',
        uiTokenAmount: { amount: '0', decimals: 6, uiAmount: null, uiAmountString },
    };
}

describe('generateTokenBalanceRows', () => {
    it('should give the account and a BigNumber delta for a changed account and for a closed one', () => {
        const rows = generateTokenBalanceRows(
            [tokenBalance(0, '1.5'), tokenBalance(1, '270.363287')],
            [tokenBalance(0, '4')],
            ACCOUNTS,
        );

        expect(rows).toEqual([
            {
                account: ACCOUNTS[0]?.pubkey,
                accountIndex: 0,
                balance: '4',
                delta: new BigNumber('2.5'),
                mint: MINT,
                owner: 'owner',
            },
            {
                account: ACCOUNTS[1]?.pubkey,
                accountIndex: 1,
                balance: '0',
                delta: new BigNumber('-270.363287'),
                mint: MINT,
                owner: undefined,
            },
        ]);
    });
});
