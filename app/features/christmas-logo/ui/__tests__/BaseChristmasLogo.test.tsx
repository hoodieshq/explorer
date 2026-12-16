import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BaseChristmasLogo } from '../BaseChristmasLogo';

describe('BaseChristmasLogo', () => {
    it('should show the plain mark with the hat at rest', () => {
        render(<BaseChristmasLogo />);
        expect(screen.getByRole('img', { name: 'Solana Explorer' })).not.toHaveClass('xl-tree');
    });

    it('should turn the mark into the tree when asked', () => {
        render(<BaseChristmasLogo tree />);
        expect(screen.getByRole('img', { name: 'Solana Explorer' })).toHaveClass('xl-tree');
    });
});
