import { getTokenBalanceDeltas } from '@explorer/utils';
import { invariant } from '@shared/lib/invariant';
import type { ParsedMessageAccount, PublicKey, TokenBalance } from '@solana/web3.js';
import { BigNumber } from 'bignumber.js';

export type TokenBalanceRow = {
    account: PublicKey;
    owner?: string | undefined;
    mint: string;
    balance: string;
    delta: BigNumber;
    accountIndex: number;
};

export function generateTokenBalanceRows(
    preTokenBalances: TokenBalance[],
    postTokenBalances: TokenBalance[],
    accounts: ParsedMessageAccount[],
): TokenBalanceRow[] {
    return getTokenBalanceDeltas(preTokenBalances, postTokenBalances).map(({ accountIndex, delta, ...row }) => {
        const account = accounts.at(accountIndex)?.pubkey;
        invariant(account, `account index ${accountIndex} out of range`);
        return { ...row, account, accountIndex, delta: new BigNumber(delta) };
    });
}
