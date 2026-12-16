import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { CHRISTMAS_LOGO_VARIANTS, type ChristmasLogoVariant } from '../BaseChristmasLogo';
import { ChristmasLogoDialog } from '../ChristmasLogoDialog';

function Picker() {
    const [selected, setSelected] = useState<ChristmasLogoVariant>('hat');
    return <ChristmasLogoDialog open onOpenChange={() => undefined} selected={selected} onSelect={setSelected} />;
}

describe('ChristmasLogoDialog', () => {
    it('should show every variant at once', () => {
        render(<Picker />);
        CHRISTMAS_LOGO_VARIANTS.forEach(({ label }) =>
            expect(screen.getByRole('button', { name: label })).toBeInTheDocument(),
        );
    });

    it('should mark the clicked variant as selected', () => {
        render(<Picker />);
        fireEvent.click(screen.getByRole('button', { name: 'A half tree with lights' }));
        expect(screen.getByRole('button', { name: 'A half tree with lights' })).toHaveAttribute('aria-pressed', 'true');
    });
});
