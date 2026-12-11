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
    const preBalanceMap = new Map<number, TokenBalance>();
    const postBalanceMap = new Map<number, TokenBalance>();

    preTokenBalances.forEach(balance => preBalanceMap.set(balance.accountIndex, balance));
    postTokenBalances.forEach(balance => postBalanceMap.set(balance.accountIndex, balance));

    // Check if any pre token balances do not have corresponding
    // post token balances. If not, insert a post balance of zero
    // so that the delta is displayed properly
    for (const [index, preBalance] of preBalanceMap) {
        if (!postBalanceMap.has(index)) {
            postBalanceMap.set(index, {
                accountIndex: index,
                mint: preBalance.mint,
                uiTokenAmount: {
                    amount: '0',
                    decimals: preBalance.uiTokenAmount.decimals,
                    // eslint-disable-next-line unicorn/no-null -- the web3.js TokenAmount type allows no undefined here
                    uiAmount: null,
                    uiAmountString: '0',
                },
            });
        }
    }

    const rows: TokenBalanceRow[] = [];

    for (const { uiTokenAmount, accountIndex, mint, owner } of postBalanceMap.values()) {
        const preBalance = preBalanceMap.get(accountIndex);
        const account = accounts.at(accountIndex)?.pubkey;
        invariant(account, `account index ${accountIndex} out of range`);

        if (!uiTokenAmount.uiAmountString) {
            // uiAmount deprecation
            continue;
        }

        const postBalanceUiAmountString = uiTokenAmount.uiAmountString;
        const preBalanceUiAmountString = preBalance?.uiTokenAmount.uiAmountString;

        // case where mint changes
        if (preBalance && preBalance.mint !== mint) {
            if (!preBalanceUiAmountString) {
                // uiAmount deprecation
                continue;
            }

            rows.push({
                account,
                accountIndex,
                balance: '0',
                delta: new BigNumber(-preBalanceUiAmountString),
                mint: preBalance.mint,
                owner,
            });

            rows.push({
                account,
                accountIndex,
                balance: postBalanceUiAmountString,
                delta: new BigNumber(postBalanceUiAmountString),
                mint: mint,
                owner,
            });
            continue;
        }

        let delta;

        if (preBalance) {
            if (!preBalanceUiAmountString) {
                // uiAmount deprecation
                continue;
            }

            delta = new BigNumber(postBalanceUiAmountString).minus(new BigNumber(preBalanceUiAmountString || 0));
        } else {
            delta = new BigNumber(postBalanceUiAmountString);
        }

        rows.push({
            account,
            accountIndex,
            balance: postBalanceUiAmountString,
            delta,
            mint,
            owner,
        });
    }

    return rows.sort((a, b) => a.accountIndex - b.accountIndex);
}
