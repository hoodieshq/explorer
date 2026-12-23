'use client';

// REVIEW(HOO-1701): the SOL and token balance changes as two blocks of their own after the header, behind the design
// menu's Changes on top switch; remove with the menu if it loses.
import { Address } from '@components/common/Address';
import { BalanceDelta } from '@components/common/BalanceDelta';
import { SolBalance } from '@components/common/SolBalance';
import { useTokenInfos } from '@entities/token-info';
import { useCluster } from '@providers/cluster';
import { useTransactionDetails } from '@providers/transactions';
import { cva } from 'class-variance-authority';

import { Card } from '@/app/shared/ui/Card';

import { type FundAccount, getFundMovements } from '../../lib/fund-movements';
import { FundsList } from './FundsHighlight';

/**
 * The accounts whose SOL balance changed and the wallets whose token balance changed, each a block of its own: the
 * account, its change as the page's balance badge and its balance after. Side by side from `lg` when both have rows.
 */
export function BalanceChangeBlocks({
    signature,
    spacing = 'loose',
}: {
    signature: string;
    /** The header's own spacing between its cards, kept to the blocks: 12px in the top-block layouts, 24px elsewhere. */
    spacing?: 'tight' | 'loose';
}) {
    const details = useTransactionDetails(signature);
    const { accounts } = getFundMovements(details?.data?.transactionWithMeta);
    const sol = accounts.filter(account => account.kind === 'sol');
    const tokens = accounts.filter(
        (account): account is Extract<FundAccount, { kind: 'token' }> => account.kind === 'token',
    );
    const { cluster, genesisHash } = useCluster();
    const { tokenInfos } = useTokenInfos({
        cluster,
        genesisHash,
        includeOnChainFallback: true,
        mints: [...new Set(tokens.map(token => token.mint))],
    });
    const unit = (mint: string) => tokenInfos.get(mint)?.symbol || 'tokens';

    if (sol.length === 0 && tokens.length === 0) return undefined;

    return (
        <div className={blocksVariants({ pair: sol.length > 0 && tokens.length > 0, spacing })}>
            {sol.length > 0 && (
                <Card ui="dashkit" marginBottom="none">
                    <FundsList
                        label="SOL balance changes"
                        columns={['Account', 'Change', 'Balance after']}
                        rows={sol.map(account => (
                            <>
                                <Address pubkey={account.address} link />
                                <BalanceDelta delta={account.delta} isSol />
                                <span className="whitespace-nowrap text-white">
                                    <SolBalance lamports={BigInt(account.balance.toString())} />
                                </span>
                            </>
                        ))}
                    />
                </Card>
            )}
            {tokens.length > 0 && (
                <Card ui="dashkit" marginBottom="none">
                    <FundsList
                        label="Token balance changes"
                        columns={['Owner', 'Change', 'Balance after']}
                        rows={tokens.map(token => (
                            <>
                                <Address pubkey={token.address} link />
                                <BalanceDelta delta={token.delta} unit={unit(token.mint)} />
                                <span className="whitespace-nowrap font-mono text-white">
                                    {token.balance} {unit(token.mint)}
                                </span>
                            </>
                        ))}
                    />
                </Card>
            )}
        </div>
    );
}

const blocksVariants = cva('mb-6 grid min-w-0', {
    variants: {
        pair: { false: '', true: 'lg:grid-cols-2' },
        // Tight, the header's 24px foot gives back 12px, so the blocks follow its cards 12px apart.
        spacing: { loose: 'gap-6', tight: '-mt-3 gap-3' },
    },
});
