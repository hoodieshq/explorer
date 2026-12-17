// REVIEW(HOO-1701): layout 11's highlight of where the money went; remove with that layout if it loses.
import type { TransactionWithMeta } from '@entities/transaction-data';
import type { ParsedInstruction, PartiallyDecodedInstruction, TokenBalance } from '@solana/web3.js';
import { PublicKey } from '@solana/web3.js';
import { BigNumber } from 'bignumber.js';

import { generateTokenBalanceRows } from './token-balance-rows';

/** An account whose balance the transaction changed: SOL in lamports, a token in its UI amount. */
export type FundAccount =
    | { kind: 'sol'; address: PublicKey; delta: BigNumber; balance: BigNumber }
    | { kind: 'token'; address: PublicKey; mint: string; delta: BigNumber; balance: string };

/** A transfer instruction, at the top level or inner: who paid, who got it, how much (lamports or a UI amount). */
export type FundTransfer =
    | { kind: 'sol'; from: PublicKey; to: PublicKey; amount: BigNumber }
    | { kind: 'token'; from: PublicKey; to: PublicKey; amount: BigNumber; mint: string | undefined };

/**
 * Where the money went: every account whose SOL or token balance changed, with its balance after, and every SOL or
 * token transfer in the order it ran. A token is told by its holder's wallet when the balances name one, so the
 * accounts and the transfers read in the same wallets; otherwise by the token account itself.
 */
export function getFundMovements(transactionWithMeta: TransactionWithMeta | null | undefined): {
    accounts: FundAccount[];
    transfers: FundTransfer[];
} {
    const meta = transactionWithMeta?.meta;
    if (!transactionWithMeta || !meta) return { accounts: [], transfers: [] };
    const { accountKeys, instructions } = transactionWithMeta.transaction.message;

    const solAccounts: FundAccount[] = [];
    accountKeys.forEach(({ pubkey }, index) => {
        const pre = meta.preBalances.at(index);
        const post = meta.postBalances.at(index);
        if (pre === undefined || post === undefined || pre === post) return;
        solAccounts.push({
            address: pubkey,
            balance: new BigNumber(post),
            delta: new BigNumber(post - pre),
            kind: 'sol',
        });
    });

    const preTokens = meta.preTokenBalances ?? [];
    const postTokens = meta.postTokenBalances ?? [];
    const tokenAccounts: FundAccount[] = generateTokenBalanceRows(preTokens, postTokens, accountKeys)
        .filter(row => !row.delta.isZero())
        .map(row => ({
            address: row.owner ? new PublicKey(row.owner) : row.account,
            balance: row.balance,
            delta: row.delta,
            kind: 'token',
            mint: row.mint,
        }));

    const tokenInfo = new Map<string, TokenBalance>();
    for (const balance of [...preTokens, ...postTokens]) {
        const address = accountKeys.at(balance.accountIndex)?.pubkey.toBase58();
        if (address) tokenInfo.set(address, balance);
    }
    const holder = (tokenAccount: string) => new PublicKey(tokenInfo.get(tokenAccount)?.owner ?? tokenAccount);

    const inner = new Map((meta.innerInstructions ?? []).map(({ index, instructions }) => [index, instructions]));
    const transfers = instructions
        .flatMap((instruction, index) => [instruction, ...(inner.get(index) ?? [])])
        .flatMap(instruction => readTransfer(instruction, { holder, tokenInfo }) ?? []);

    return { accounts: [...solAccounts, ...tokenAccounts], transfers };
}

function readTransfer(
    instruction: ParsedInstruction | PartiallyDecodedInstruction,
    {
        holder,
        tokenInfo,
    }: { holder: (tokenAccount: string) => PublicKey; tokenInfo: ReadonlyMap<string, TokenBalance> },
): FundTransfer | undefined {
    if (!('parsed' in instruction) || typeof instruction.parsed !== 'object' || instruction.parsed === null) {
        return undefined;
    }
    const { type, info } = instruction.parsed as { type?: unknown; info?: TransferInfo };
    if (!info) return undefined;

    if (instruction.program === 'system' && (type === 'transfer' || type === 'transferWithSeed')) {
        const { source, destination, lamports } = info;
        if (typeof source !== 'string' || typeof destination !== 'string') return undefined;
        return {
            amount: new BigNumber(String(lamports)),
            from: new PublicKey(source),
            kind: 'sol',
            to: new PublicKey(destination),
        };
    }

    if (instruction.program === 'spl-token' && (type === 'transfer' || type === 'transferChecked')) {
        const { source, destination } = info;
        if (typeof source !== 'string' || typeof destination !== 'string') return undefined;
        const known = tokenInfo.get(source) ?? tokenInfo.get(destination);
        const amount =
            type === 'transferChecked'
                ? new BigNumber(String(info.tokenAmount?.uiAmountString))
                : new BigNumber(String(info.amount)).shiftedBy(-(known?.uiTokenAmount.decimals ?? 0));
        return {
            amount,
            from: holder(source),
            kind: 'token',
            mint: typeof info.mint === 'string' ? info.mint : known?.mint,
            to: holder(destination),
        };
    }

    return undefined;
}

// The fields the RPC's parsed transfers carry, system and token; each read is checked, as the RPC shapes them loosely.
type TransferInfo = {
    source?: unknown;
    destination?: unknown;
    lamports?: unknown;
    amount?: unknown;
    mint?: unknown;
    tokenAmount?: { uiAmountString?: string } | undefined;
};
