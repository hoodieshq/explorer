import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { UnchangedRows } from '../UnchangedRows';

describe('UnchangedRows', () => {
    test('should fold the rows behind a button that names how many there are', () => {
        render(
            <UnchangedRows count={2} noun="account">
                <div>Row A</div>
            </UnchangedRows>,
        );
        expect(screen.queryByText('Row A')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Show 2 accounts with no change' }));
        expect(screen.getByText('Row A')).toBeTruthy();
        expect(
            screen.getByRole('button', { name: 'Hide 2 accounts with no change' }).getAttribute('aria-expanded'),
        ).toBe('true');
    });

    test('should name one row in the singular', () => {
        render(
            <UnchangedRows count={1} noun="token">
                <div>Row</div>
            </UnchangedRows>,
        );
        expect(screen.getByRole('button', { name: 'Show 1 token with no change' })).toBeTruthy();
    });

    test('should render nothing without rows', () => {
        const { container } = render(
            <UnchangedRows count={0} noun="token">
                <div>Row</div>
            </UnchangedRows>,
        );
        expect(container.textContent).toBe('');
    });
});
