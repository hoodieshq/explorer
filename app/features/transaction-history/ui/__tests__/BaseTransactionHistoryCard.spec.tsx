import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BaseTransactionHistoryCard, type TransactionHistoryRowView } from '../BaseTransactionHistoryCard';

describe('BaseTransactionHistoryCard', () => {
    it('should keep the refresh button usable after a refresh fails', () => {
        const { rerender } = render(card({ failed: false, fetching: false }));

        fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
        rerender(card({ failed: false, fetching: true }));
        rerender(card({ failed: true, fetching: false }));

        expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled();
        expect(screen.queryByText('Refreshed')).not.toBeInTheDocument();
    });

    it('should show the Memo column when a row has a memo', () => {
        render(card({ failed: false, fetching: false, rows: [row([]), row(['PAYOUT-EX-1'])] }));

        expect(screen.getByText('Memo')).toBeInTheDocument();
    });

    it('should leave the Memo column out when no row has a memo', () => {
        render(card({ failed: false, fetching: false, rows: [row([]), row([])] }));

        expect(screen.queryByText('Memo')).not.toBeInTheDocument();
    });

    it('should put memos under the time instead of in a column of their own', () => {
        render(card({ failed: false, fetching: false, memoPlacement: 'time', rows: [row(['PAYOUT-EX-1'])] }));

        expect(screen.queryByText('Memo')).not.toBeInTheDocument();
        expect(screen.getByText('Time / Memo')).toBeInTheDocument();
    });
});

function row(memos: string[]): TransactionHistoryRowView {
    return {
        blockTime: undefined,
        memos,
        signature: `sig-${memos.join()}-${Math.random()}`,
        slot: 1,
        status: 'success',
    };
}

function card({
    fetching,
    failed,
    rows = [],
    memoPlacement,
}: {
    fetching: boolean;
    failed: boolean;
    rows?: TransactionHistoryRowView[];
    memoPlacement?: 'column' | 'time';
}) {
    return (
        <BaseTransactionHistoryCard
            rows={rows}
            fetching={fetching}
            failed={failed}
            foundOldest
            onRefresh={() => {}}
            onLoadMore={() => {}}
            renderRow={() => null}
            memoPlacement={memoPlacement}
        />
    );
}
