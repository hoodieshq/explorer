import { render, screen } from '@testing-library/react';

import { HeaderFacts, type HeaderFactsData } from '../HeaderFacts';

// The cells' own components read the cluster; the row layout is what is under test.
vi.mock('@components/common/Signature', () => ({ Signature: ({ signature }: { signature: string }) => signature }));
vi.mock('@components/common/Slot', () => ({ Slot: ({ slot }: { slot: number }) => slot }));
vi.mock('@components/common/SolBalance', () => ({ SolBalance: ({ lamports }: { lamports: number }) => lamports }));
vi.mock('@components/shared/ui/timestamp', () => ({ Timestamp: () => 'time' }));

const FACTS: HeaderFactsData = {
    blockTime: 1_700_000_000,
    failed: false,
    fee: 5000,
    memos: [],
    signature: 'sig',
    slot: 1,
};

describe('HeaderFacts', () => {
    it('should close the facts with the memo of a transaction that has one', () => {
        render(<HeaderFacts facts={{ ...FACTS, memos: ['gm from the memo'] }} frame="box" />);

        const cells = screen.getAllByRole('listitem');
        expect(cells.at(-1)).toHaveTextContent('Memogm from the memo');
    });

    it('should name several memos in the plural, one line each', () => {
        render(<HeaderFacts facts={{ ...FACTS, memos: ['first', 'second'] }} frame="sheet" />);

        expect(screen.getByText('Memos')).toBeInTheDocument();
        expect(screen.getByText('first')).toBeInTheDocument();
        expect(screen.getByText('second')).toBeInTheDocument();
    });

    it('should show no memo row for a transaction without a memo', () => {
        render(<HeaderFacts facts={FACTS} frame="box" />);

        expect(screen.getAllByRole('listitem')).toHaveLength(4);
        expect(screen.queryByText('Memo')).toBeNull();
    });
});
