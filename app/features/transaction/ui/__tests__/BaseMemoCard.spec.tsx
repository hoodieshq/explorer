import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BaseMemoCard } from '../BaseMemoCard';

describe('BaseMemoCard', () => {
    it('should label a single memo as Memo', () => {
        render(<BaseMemoCard memos={['CTX-1']} />);

        expect(screen.getByText('CTX-1')).toBeInTheDocument();
        expect(screen.queryByText('Memo 1')).not.toBeInTheDocument();
    });

    it('should number the rows when the transaction has several memos', () => {
        render(<BaseMemoCard memos={['first', 'second']} />);

        expect(screen.getByText('Memo 1')).toBeInTheDocument();
        expect(screen.getByText('Memo 2')).toBeInTheDocument();
    });
});
