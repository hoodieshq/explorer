'use client';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@components/shared/ui/dialog';
import { cva } from 'class-variance-authority';

import { useHoverReplay } from '../model/use-hover-replay';
import { BaseChristmasLogo, CHRISTMAS_LOGO_VARIANTS, type ChristmasLogoVariant } from './BaseChristmasLogo';

export function ChristmasLogoDialog({
    open,
    onOpenChange,
    selected,
    onSelect,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    selected: ChristmasLogoVariant;
    onSelect: (variant: ChristmasLogoVariant) => void;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Christmas logo</DialogTitle>
                    <DialogDescription className="m-0">
                        Hover a variant to play it, click to show it in the navbar.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-3">
                    {CHRISTMAS_LOGO_VARIANTS.map(({ id, label }) => (
                        <VariantTile
                            key={id}
                            variant={id}
                            label={label}
                            selected={id === selected}
                            onSelect={() => onSelect(id)}
                        />
                    ))}
                </div>
            </DialogContent>
        </Dialog>
    );
}

function VariantTile({
    variant,
    label,
    selected,
    onSelect,
}: {
    variant: ChristmasLogoVariant;
    label: string;
    selected: boolean;
    onSelect: () => void;
}) {
    const replay = useHoverReplay();
    return (
        <button
            type="button"
            aria-label={label}
            aria-pressed={selected}
            onClick={onSelect}
            onMouseEnter={replay.onMouseEnter}
            className={tile({ selected })}
        >
            <BaseChristmasLogo
                key={replay.key}
                variant={variant}
                phase={replay.animated ? 'in' : 'still'}
                className="h-20 w-auto max-w-full"
            />
            <span className="text-sm text-neutral-400">{label}</span>
        </button>
    );
}

const tile = cva(
    'flex cursor-pointer flex-col items-center gap-3 rounded-lg border border-solid bg-heavy-metal-850 px-6 pb-4 pt-6',
    {
        variants: {
            selected: { false: 'border-transparent hover:border-outer-space-700', true: 'border-accent' },
        },
    },
);
