'use client';

import ScaledUiAmountMultiplierTooltip from '@components/account/token-extensions/ScaledUiAmountMultiplierTooltip';
import { Address } from '@components/common/Address';
import { BalanceDelta } from '@components/common/BalanceDelta';
import { cn } from '@components/shared/utils';
import { useTokenInfos } from '@entities/token-info';
import { useTransactionDetails } from '@providers/transactions';
import { PublicKey } from '@solana/web3.js';
import type { SignatureProps } from '@utils/index';
import { BigNumber } from 'bignumber.js';

import { getAmountMultiplier, useScaledUiAmountMultiplier } from '@/app/providers/accounts/tokens';
import { useCluster } from '@/app/providers/cluster';
import { DataListCard, DataListRow } from '@/app/shared/ui/DataListCard';
import { ROW_PADDING } from '@/app/shared/ui/spacing';

import { generateTokenBalanceRows, type TokenBalanceRow } from '../lib/token-balance-rows';
import { UnchangedRows } from './UnchangedRows';

export function TokenBalancesCard({
    signature,
    fold = false,
}: SignatureProps & {
    /** REVIEW(HOO-1701): list the tokens whose balance changed, the rest behind a button. */
    fold?: boolean;
}) {
    const details = useTransactionDetails(signature);

    if (!details) {
        return null;
    }

    const transactionWithMeta = details.data?.transactionWithMeta;
    const preTokenBalances = transactionWithMeta?.meta?.preTokenBalances;
    const postTokenBalances = transactionWithMeta?.meta?.postTokenBalances;
    const accountKeys = transactionWithMeta?.transaction.message.accountKeys;

    if (!preTokenBalances || !postTokenBalances || !accountKeys) {
        return null;
    }

    const rows = generateTokenBalanceRows(preTokenBalances, postTokenBalances, accountKeys);

    if (rows.length < 1) {
        return null;
    }

    return <TokenBalancesCardInner rows={rows} fold={fold} />;
}

export type TokenBalancesCardInnerProps = {
    rows: TokenBalanceRow[];
    fold?: boolean;
};

export function TokenBalancesCardInner({ rows, fold = false }: TokenBalancesCardInnerProps) {
    const { cluster, genesisHash } = useCluster();
    const { tokenInfos } = useTokenInfos({
        cluster,
        genesisHash,
        includeOnChainFallback: true,
        mints: rows.map(row => row.mint),
    });
    const rendered = rows.map((row, index) => ({
        changed: !row.delta.isZero(),
        row: (
            <TokenBalanceRow
                index={index}
                key={row.account.toBase58() + row.mint}
                account={row.account}
                owner={row.owner}
                delta={row.delta}
                balance={row.balance}
                mint={row.mint}
                units={tokenInfos.get(row.mint)?.symbol || 'tokens'}
            />
        ),
    }));

    return (
        <DataListCard id="tokens" title="Tokens" className="mb-6">
            {fold ? (
                <>
                    {rendered.filter(({ changed }) => changed).map(({ row }) => row)}
                    <UnchangedRows count={rendered.filter(({ changed }) => !changed).length} noun="token">
                        {rendered.filter(({ changed }) => !changed).map(({ row }) => row)}
                    </UnchangedRows>
                </>
            ) : (
                rendered.map(({ row }) => row)
            )}
        </DataListCard>
    );
}

function TokenBalanceRow({
    account,
    owner,
    delta,
    balance,
    mint,
    units,
    index,
}: {
    account: PublicKey;
    owner?: string | undefined;
    delta: BigNumber;
    balance: string;
    mint: string;
    units: string;
    index: number;
}) {
    const scaledUiAmountMultiplier = useScaledUiAmountMultiplier(mint);
    const multiplier = getAmountMultiplier(scaledUiAmountMultiplier);
    const scaledBalance = new BigNumber(balance).multipliedBy(multiplier).toString();
    const scaledDelta = delta.multipliedBy(multiplier);
    const mintPubkey = new PublicKey(mint);
    const ownerPubkey = owner ? new PublicKey(owner) : undefined;

    return (
        <DataListRow>
            <div className={cn('flex min-h-9 items-start gap-3 text-sm', ROW_PADDING)}>
                <div className="shrink-0 text-outer-space-300">{index + 1}</div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    {ownerPubkey && (
                        <div className="flex items-center gap-3">
                            <span className="w-14 shrink-0 text-outer-space-300">Owner</span>
                            <Address pubkey={ownerPubkey} link />
                        </div>
                    )}
                    <div className="flex items-center gap-3">
                        <span className="w-14 shrink-0 text-outer-space-300">Addr</span>
                        <Address pubkey={account} link />
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="w-14 shrink-0 text-outer-space-300">Token</span>
                        <Address pubkey={mintPubkey} link fetchTokenLabelInfo />
                    </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-0.5 whitespace-nowrap text-right">
                    <BalanceDelta delta={scaledDelta} />
                    <span>
                        {scaledBalance} {units}
                        <ScaledUiAmountMultiplierTooltip
                            rawAmount={balance}
                            scaledUiAmountMultiplier={scaledUiAmountMultiplier}
                        />
                    </span>
                </div>
            </div>
        </DataListRow>
    );
}
