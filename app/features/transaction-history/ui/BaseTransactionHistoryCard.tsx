'use client';

import { RefreshButton } from '@components/shared/ui/refresh-button';
import { type ReactNode } from 'react';

import { cn } from '@/app/components/shared/utils';
import { DataListCard } from '@/app/shared/ui/DataListCard';
import { HistoryCardFooterContent } from '@/app/shared/ui/HistoryCard';
import { ROW_PADDING } from '@/app/shared/ui/spacing';

import type { MemoPlacement } from '../model/memo-placement';

export const STATUS_BADGE = {
    failed: { label: 'Failed', variant: 'warning' },
    success: { label: 'Success', variant: 'success' },
} as const;

export type TransactionStatus = keyof typeof STATUS_BADGE;

export type TransactionHistoryRowView = {
    signature: string;
    slot: number;
    blockTime: number | null | undefined;
    status: TransactionStatus;
    // Cleaned memo texts, in instruction order; empty when the transaction has none.
    memos: string[];
};

// Optional columns, each shown only when at least one loaded row has something to put in it. With the
// memos under the time, a memo is enough to bring the Time column in, and there is no Memo column.
export type HistoryColumns = {
    hasTimestamps: boolean;
    hasMemos: boolean;
    memoUnderTime: boolean;
};

export type BaseTransactionHistoryCardProps = {
    rows: TransactionHistoryRowView[];
    fetching: boolean;
    failed?: boolean;
    foundOldest: boolean;
    onRefresh: () => void;
    onLoadMore: () => void;
    headerActions?: ReactNode;
    headerSubRow?: ReactNode;
    renderRow: (row: TransactionHistoryRowView, columns: HistoryColumns) => ReactNode;
    // REVIEW(HOO-3039): two designs for the inner review; keep the chosen one before the external PR.
    memoPlacement?: MemoPlacement;
};

// Desktop (lg+) column track shared by the header and every row so they stay aligned: the signature
// column takes the slack; Time (only when a row has a timestamp), Block and Size are fixed-share tracks
// mirroring the previous table's column widths. Below lg the rows render as stacked cards, so this is
// scoped to `lg:`. A Memo column comes last and shares the slack with the signature; the fixed tracks
// narrow so a reference ID fits on one line.
export function historyGridCols({ hasTimestamps, hasMemos }: HistoryColumns): string {
    if (hasMemos) {
        return hasTimestamps
            ? 'lg:grid-cols-[minmax(0,1fr)_minmax(190px,20%)_minmax(110px,13%)_minmax(100px,11%)_minmax(0,1fr)]'
            : 'lg:grid-cols-[minmax(0,1fr)_minmax(110px,13%)_minmax(100px,11%)_minmax(0,1fr)]';
    }
    return hasTimestamps
        ? 'lg:grid-cols-[minmax(0,1fr)_minmax(190px,26%)_minmax(150px,19%)_minmax(120px,16%)]'
        : 'lg:grid-cols-[minmax(0,1fr)_minmax(150px,19%)_minmax(120px,16%)]';
}

export function BaseTransactionHistoryCard({
    rows,
    fetching,
    failed,
    foundOldest,
    onRefresh,
    onLoadMore,
    headerActions,
    headerSubRow,
    renderRow,
    memoPlacement = 'column',
}: BaseTransactionHistoryCardProps) {
    const anyMemo = rows.some(row => row.memos.length > 0);
    const memoUnderTime = memoPlacement === 'time';
    const columns: HistoryColumns = {
        hasMemos: anyMemo && !memoUnderTime,
        hasTimestamps: rows.some(row => row.blockTime) || (anyMemo && memoUnderTime),
        memoUnderTime,
    };
    const isEmpty = rows.length === 0;

    const header = !isEmpty ? (
        <div
            className={cn(
                'hidden items-baseline gap-4 border-0 border-b border-solid border-white/10 text-xs uppercase text-outer-space-300 lg:grid',
                ROW_PADDING,
                historyGridCols(columns),
            )}
        >
            <div>Transaction Signature</div>
            {columns.hasTimestamps && <div>{memoUnderTime && anyMemo ? 'Time / Memo' : 'Time'}</div>}
            <div>Block</div>
            <div>Size (bytes)</div>
            {columns.hasMemos && <div>Memo</div>}
        </div>
    ) : undefined;

    const isEmptyHistory = isEmpty && foundOldest;

    const footer = (
        <div
            className={cn(
                // Mobile: no outer card frame, so no top divider and no horizontal padding.
                // Desktop: the footer sits inside the card, so add the top divider + padding.
                'border-0 border-solid border-dark-border px-0 py-3 lg:px-3',
                !isEmpty && 'lg:border-t',
                isEmpty && 'py-12',
            )}
        >
            {isEmptyHistory ? (
                <div className="text-center text-outer-space-300">No transactions found</div>
            ) : (
                <HistoryCardFooterContent fetching={fetching} foundOldest={foundOldest} loadMore={onLoadMore} />
            )}
        </div>
    );

    return (
        <DataListCard
            title="Transaction History"
            collapsible={false}
            actions={
                <>
                    {headerActions}
                    <RefreshButton
                        analyticsSection="transaction_history_header"
                        onClick={onRefresh}
                        fetching={fetching}
                        failed={failed}
                    />
                </>
            }
            belowTitle={headerSubRow ? <div className="flex flex-wrap gap-2">{headerSubRow}</div> : undefined}
            header={header}
            footer={footer}
        >
            {rows.map(row => renderRow(row, columns))}
        </DataListCard>
    );
}
