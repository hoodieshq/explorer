import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DesignMenuOptions } from '../DesignMenuOptions';

const OPTIONS = [
    { label: 'Current', value: 'current' },
    { hidden: true, label: 'Middle', value: 'middle' },
] as const;

describe('DesignMenuOptions', () => {
    it('should keep a hidden option behind the Hidden toggle until it is opened', async () => {
        render(<DesignMenuOptions options={OPTIONS} value="current" onChange={vi.fn()} />);

        expect(screen.queryByRole('button', { name: 'Middle' })).toBeNull();
        await userEvent.click(screen.getByRole('button', { name: 'Hidden (1)' }));
        expect(screen.getByRole('button', { name: 'Middle' })).toBeInTheDocument();
    });

    it('should open the hidden options when the picked one is among them', () => {
        render(<DesignMenuOptions options={OPTIONS} value="middle" onChange={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'Middle' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Hidden (1)' })).toHaveAttribute('aria-expanded', 'true');
    });
});
