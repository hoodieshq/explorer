import { createNextjsParameters, withCluster } from '@storybook-config/decorators';
import type { Meta, StoryObj } from '@storybook-config/types';
import { displayTimestampUtc, unixTimestampToMs } from '@utils/date';

import { Signature } from '@/app/components/common/Signature';
import { Slot } from '@/app/components/common/Slot';
import { Badge } from '@/app/components/shared/ui/badge';
import { cn } from '@/app/components/shared/utils';
import { DataListRow } from '@/app/shared/ui/DataListCard';
import { ROW_PADDING } from '@/app/shared/ui/spacing';

import {
    BaseTransactionHistoryCard,
    type HistoryColumns,
    historyGridCols,
    STATUS_BADGE,
    type TransactionHistoryRowView,
} from '../BaseTransactionHistoryCard';
import { InstructionList } from '../InstructionList';
import { MemoLines } from '../MemoLines';

const SIGNATURES = {
    failed: '5YtADoExampleHistoryCardSignaturePlaceholderForStoriesLJatMabcdefghijkmn',
    first: '2JgaFoExampleHistoryCardSignaturePlaceholderForStoriesZBbGUabcdefghijkmnop',
    third: 'dbaW9oExampleHistoryCardSignaturePlaceholderForStoriesfa3ewabcdefghijkmnopq',
};

function makeRow(
    overrides: Partial<TransactionHistoryRowView> & Pick<TransactionHistoryRowView, 'signature'>,
): TransactionHistoryRowView {
    return {
        blockTime: undefined,
        memos: [],
        slot: 312_456_789,
        status: 'success',
        ...overrides,
    };
}

// A simplified row renderer for the story — the pure card owns the shell (external
// header + filter slot + refresh + table head + footer); the container owns the row.
// Real InstructionList keeps the programs cell representative without clipboard/download wiring.
function renderRow(row: TransactionHistoryRowView, columns: HistoryColumns) {
    const badge = STATUS_BADGE[row.status];
    const signatureLink = <Signature signature={row.signature} link />;
    const statusBadge = (
        <Badge ui="dashkit" tone="soft" variant={badge.variant}>
            {badge.label}
        </Badge>
    );
    const programs = <InstructionList instructions={[{ name: 'Transfer', programName: 'System' }]} />;
    return (
        <DataListRow key={row.signature}>
            <div className={cn('flex flex-col gap-1 text-sm lg:hidden', ROW_PADDING)}>
                <div className="flex min-w-0 items-start gap-2">
                    <span className="min-w-0">{signatureLink}</span>
                    {statusBadge}
                </div>
                {row.memos.length > 0 && <MemoLines memos={row.memos} clamp />}
                <div>{programs}</div>
            </div>

            <div className={cn('hidden items-baseline gap-4 lg:grid', ROW_PADDING, historyGridCols(columns))}>
                <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                        <span className="min-w-0 text-sm">{signatureLink}</span>
                        {statusBadge}
                    </div>
                    <div className="mt-1">{programs}</div>
                </div>
                {columns.hasTimestamps && (
                    <div className="text-outer-space-300">
                        {row.blockTime ? displayTimestampUtc(unixTimestampToMs(row.blockTime), true) : '—'}
                        {columns.memoUnderTime && row.memos.length > 0 && <MemoLines memos={row.memos} clamp />}
                    </div>
                )}
                <div>
                    <Slot slot={row.slot} link />
                </div>
                <div>
                    <span className="text-dk-gray-700">Raw</span>
                </div>
                {columns.hasMemos && (
                    <div className="min-w-0">
                        {row.memos.length > 0 ? (
                            <MemoLines memos={row.memos} clamp />
                        ) : (
                            <span className="text-outer-space-300">—</span>
                        )}
                    </div>
                )}
            </div>
        </DataListRow>
    );
}

const meta = {
    component: BaseTransactionHistoryCard,
    decorators: [withCluster],
    parameters: createNextjsParameters(),
    tags: ['autodocs', 'test'],
    title: 'Features/TransactionHistory/TransactionHistoryCard',
} satisfies Meta<typeof BaseTransactionHistoryCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EmptyHistory: Story = {
    args: {
        fetching: false,
        foundOldest: true,
        onLoadMore: () => {},
        onRefresh: () => {},
        renderRow,
        rows: [],
    },
};

// No block times → the Time column is omitted. Includes a failed row to exercise the badge.
export const WithSignatures: Story = {
    args: {
        fetching: false,
        foundOldest: false,
        onLoadMore: () => {},
        onRefresh: () => {},
        renderRow,
        rows: [
            makeRow({ signature: SIGNATURES.first, slot: 312_456_789 }),
            makeRow({ signature: SIGNATURES.failed, slot: 312_456_790, status: 'failed' }),
            makeRow({ signature: SIGNATURES.third, slot: 312_456_791 }),
        ],
    },
};

// At least one row with a block time → the Time column appears.
export const WithTimestamps: Story = {
    args: {
        fetching: false,
        foundOldest: false,
        onLoadMore: () => {},
        onRefresh: () => {},
        renderRow,
        rows: [
            makeRow({ blockTime: 1_718_000_000, signature: SIGNATURES.first, slot: 312_456_789 }),
            makeRow({ blockTime: 1_718_000_500, signature: SIGNATURES.third, slot: 312_456_790 }),
        ],
    },
};

// At least one row with a memo → the Memo column appears; rows without one show a dim em dash, as on the feature gate pages. The
// long memo is cut to two lines, and the last row carries two memos.
export const WithMemos: Story = {
    args: {
        fetching: false,
        foundOldest: false,
        onLoadMore: () => {},
        onRefresh: () => {},
        renderRow,
        rows: [
            makeRow({
                blockTime: 1_718_000_000,
                memos: ['PAYOUT-EX-abac8c1d-0b5e-4c7a-9b2e-11f3d2c4a5b6'],
                signature: SIGNATURES.first,
                slot: 312_456_789,
            }),
            makeRow({ blockTime: 1_718_000_200, signature: SIGNATURES.failed, slot: 312_456_790, status: 'failed' }),
            makeRow({
                blockTime: 1_718_000_500,
                memos: [
                    '0x9f2c4e1a7b3d5f8e0c6a2b4d9e1f3a5c7b9d0e2f4a6c8b1d3e5f7a9c0b2d4e6f8',
                    '0x1a3c5e7f9b0d2f4a6c8e1b3d5f7a9c0e2b4d6f8a1c3e5b7d9f0a2c4e6b8d1f3a5',
                ],
                signature: SIGNATURES.third,
                slot: 312_456_791,
            }),
        ],
    },
};

// REVIEW(HOO-3039): design B. The same rows with each memo under its time; the Memo column is gone.
export const WithMemosUnderTime: Story = {
    args: {
        fetching: false,
        foundOldest: false,
        memoPlacement: 'time',
        onLoadMore: () => {},
        onRefresh: () => {},
        renderRow,
        rows: [
            makeRow({
                blockTime: 1_718_000_000,
                memos: ['PAYOUT-EX-abac8c1d-0b5e-4c7a-9b2e-11f3d2c4a5b6'],
                signature: SIGNATURES.first,
                slot: 312_456_789,
            }),
            makeRow({ blockTime: 1_718_000_200, signature: SIGNATURES.failed, slot: 312_456_790, status: 'failed' }),
            makeRow({
                blockTime: 1_718_000_500,
                memos: [
                    '0x9f2c4e1a7b3d5f8e0c6a2b4d9e1f3a5c7b9d0e2f4a6c8b1d3e5f7a9c0b2d4e6f8',
                    '0x1a3c5e7f9b0d2f4a6c8e1b3d5f7a9c0e2b4d6f8a1c3e5b7d9f0a2c4e6b8d1f3a5',
                ],
                signature: SIGNATURES.third,
                slot: 312_456_791,
            }),
        ],
    },
};

export const Fetching: Story = {
    args: {
        fetching: true,
        foundOldest: false,
        onLoadMore: () => {},
        onRefresh: () => {},
        renderRow,
        rows: [makeRow({ signature: SIGNATURES.first })],
    },
};
