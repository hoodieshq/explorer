'use client';

import { Button } from '@components/shared/ui/button';
import { cva } from 'class-variance-authority';
import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'react-feather';

// REVIEW(design-menu): part of the review-only design menu; remove with it.

export type DesignMenuOption<T extends string> = {
    label: string;
    value: T;
    /** Set aside for now: listed only after "Hidden" is opened. */
    hidden?: boolean;
};

/**
 * One pick among a few variants, as buttons; the picked one has the pressed look of the cards' Raw toggle. A row fits
 * up to three or four short labels in the menu's width and wraps the rest; `pairs` lays them out two to a line, for
 * longer labels; `grid` three to a line; `numbers` six, for numbers alone. Hidden options wait behind a "Hidden"
 * toggle, which starts closed.
 */
export function DesignMenuOptions<T extends string>({
    layout = 'row',
    options,
    value,
    onChange,
}: {
    layout?: 'row' | 'pairs' | 'grid' | 'numbers';
    options: readonly DesignMenuOption<T>[];
    value: T;
    onChange: (value: T) => void;
}) {
    const shown = options.filter(option => !option.hidden);
    const hidden = options.filter(option => option.hidden);
    const [isHiddenOpen, setIsHiddenOpen] = useState(false);

    const renderOption = (option: DesignMenuOption<T>) => (
        <Button
            key={option.value}
            size="sm"
            variant={value === option.value ? 'default' : 'outline'}
            aria-pressed={value === option.value}
            className="min-w-0 flex-1"
            onClick={() => onChange(option.value)}
        >
            {option.label}
        </Button>
    );

    return (
        <>
            <div className={optionsVariants({ layout })}>{shown.map(renderOption)}</div>
            {hidden.length > 0 && (
                <>
                    <Button
                        size="sm"
                        variant="ghost"
                        aria-expanded={isHiddenOpen}
                        className="self-start px-0 text-xs text-outer-space-300"
                        onClick={() => setIsHiddenOpen(open => !open)}
                    >
                        {isHiddenOpen ? <ChevronUp size={12} aria-hidden /> : <ChevronDown size={12} aria-hidden />}
                        Hidden ({hidden.length})
                    </Button>
                    {isHiddenOpen && <div className={optionsVariants({ layout })}>{hidden.map(renderOption)}</div>}
                </>
            )}
        </>
    );
}

const optionsVariants = cva('gap-2', {
    variants: {
        layout: {
            grid: 'grid grid-cols-3',
            numbers: 'grid grid-cols-6',
            pairs: 'grid grid-cols-2',
            row: 'flex flex-wrap',
        },
    },
});
