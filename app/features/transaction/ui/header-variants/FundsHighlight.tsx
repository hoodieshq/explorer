'use client';

// REVIEW(HOO-1701): layout 11's highlight of where the money went; remove with that layout if it loses.
import { Address } from '@components/common/Address';
import { useTokenInfos } from '@entities/token-info';
import { useCluster } from '@providers/cluster';
import { lamportsToSolString } from '@utils/index';
import type { BigNumber } from 'bignumber.js';
import { cva } from 'class-variance-authority';
import { type ReactNode, useState } from 'react';

import { Card } from '@/app/shared/ui/Card';

import type { FundAccount, FundTransfer } from '../../lib/fund-movements';

// A highlight, not the full list: the rest opens on request, and the Accounts and Token balances cards hold them all.
const SHOWN = 5;

/**
 * Where the money went, lifted to the top of the page: the accounts whose balance changed (address, change, balance
 * after) beside the transfers (from, to, how much), two columns from `lg`, stacked under it. Each list shows its first
 * five rows and opens the rest on request.
 */
export function FundsHighlight({ accounts, transfers }: { accounts: FundAccount[]; transfers: FundTransfer[] }) {
    const { cluster, genesisHash } = useCluster();
    const mints = [
        ...new Set(
            [...accounts, ...transfers].flatMap(item => (item.kind === 'token' && item.mint ? [item.mint] : [])),
        ),
    ];
    const { tokenInfos } = useTokenInfos({ cluster, genesisHash, includeOnChainFallback: true, mints });
    const unit = (mint: string | undefined) => (mint && tokenInfos.get(mint)?.symbol) || 'tokens';

    if (accounts.length === 0 && transfers.length === 0) return undefined;

    return (
        <Card ui="dashkit" marginBottom="none">
            <div className="grid lg:grid-cols-2">
                {accounts.length > 0 && (
                    <FundsList
                        label="Balance changes"
                        columns={['Account', 'Change', 'Balance after']}
                        rows={accounts.map(account => (
                            <>
                                <Address pubkey={account.address} link />
                                <Amount
                                    value={account.delta}
                                    sol={account.kind === 'sol'}
                                    unit={account.kind === 'token' ? unit(account.mint) : undefined}
                                    signed
                                />
                                <Amount
                                    value={account.balance}
                                    sol={account.kind === 'sol'}
                                    unit={account.kind === 'token' ? unit(account.mint) : undefined}
                                />
                            </>
                        ))}
                    />
                )}
                {transfers.length > 0 && (
                    <FundsList
                        label="Transfers"
                        columns={['From', 'To', 'Amount']}
                        ruled={accounts.length > 0}
                        rows={transfers.map(transfer => (
                            <>
                                <Address pubkey={transfer.from} link />
                                <Address pubkey={transfer.to} link />
                                <Amount
                                    value={transfer.amount}
                                    sol={transfer.kind === 'sol'}
                                    unit={transfer.kind === 'token' ? unit(transfer.mint) : undefined}
                                />
                            </>
                        ))}
                    />
                )}
            </div>
        </Card>
    );
}

/** A list of where the money went under its name, its first five rows and the rest on request. */
export function FundsList({
    label,
    columns,
    rows,
    ruled = false,
}: {
    label: string;
    columns: [string, string, string];
    rows: ReactNode[];
    /** A hairline before the list: over it when stacked, on its left from `lg`. */
    ruled?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const shown = open ? rows : rows.slice(0, SHOWN);
    return (
        <section className={listVariants({ ruled })}>
            <h2 className="m-0 text-[0.8125rem] font-normal leading-5 text-outer-space-300">{label}</h2>
            {/* The addresses take what the amounts leave; the amounts keep to the right, under their names. */}
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-x-4 gap-y-2 text-sm leading-5">
                {columns.map((column, index) => (
                    <span key={column} className={columnVariants({ right: index > 0 })}>
                        {column}
                    </span>
                ))}
                {shown.map((row, index) => (
                    // The rows come from the transaction in its own order and never move, so the index is their key.
                    <div key={index} className="contents [&>*:not(:first-child)]:justify-self-end">
                        {row}
                    </div>
                ))}
            </div>
            {rows.length > SHOWN && (
                <button
                    type="button"
                    onClick={() => setOpen(!open)}
                    className="self-start border-0 bg-transparent p-0 text-sm leading-5 text-accent hover:underline"
                >
                    {open ? 'Show fewer' : `Show all ${rows.length}`}
                </button>
            )}
        </section>
    );
}

const listVariants = cva(
    'flex min-w-0 flex-col gap-3 border-0 border-solid border-outer-space-850 px-4 py-3.5 md:px-6',
    {
        variants: { ruled: { false: '', true: 'border-t lg:border-l lg:border-t-0' } },
    },
);

const columnVariants = cva('text-xs leading-4 text-outer-space-400', {
    variants: { right: { false: '', true: 'justify-self-end' } },
});

/** An amount in SOL (from lamports) or a token's UI amount; `signed` colours a change and gives it its sign. */
function Amount({
    value,
    sol,
    unit,
    signed = false,
}: {
    value: BigNumber | string;
    sol: boolean;
    unit: string | undefined;
    signed?: boolean;
}) {
    const amount = typeof value === 'string' ? value : value.abs().toString();
    const negative = typeof value !== 'string' && value.isNegative();
    const text = sol ? `◎${lamportsToSolString(BigInt(amount))}` : `${amount} ${unit ?? ''}`.trim();
    return (
        <span className={amountVariants({ tone: !signed ? 'plain' : negative ? 'out' : 'in' })}>
            {signed && (negative ? '−' : '+')}
            {text}
        </span>
    );
}

const amountVariants = cva('whitespace-nowrap font-mono', {
    variants: { tone: { in: 'text-accent', out: 'text-[#f87171]', plain: 'text-white' } },
});
