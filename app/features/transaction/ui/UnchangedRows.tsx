'use client';

import { cva } from 'class-variance-authority';
import { type ReactNode, useState } from 'react';
import { ChevronDown } from 'react-feather';

import { DataListRow } from '@/app/shared/ui/DataListCard';
import { ROW_PADDING } from '@/app/shared/ui/spacing';

/**
 * REVIEW(HOO-1701): the rows of a balance list whose balance did not change, folded behind a row that names how many
 * there are, as explorer2 folds them. Opened, they follow it in their own order.
 */
export function UnchangedRows({ count, noun, children }: { count: number; noun: string; children: ReactNode }) {
    const [open, setOpen] = useState(false);
    if (count === 0) return undefined;
    return (
        <>
            <DataListRow>
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                    className={`flex min-h-9 w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent text-left text-sm text-outer-space-300 hover:text-white ${ROW_PADDING}`}
                >
                    {`${open ? 'Hide' : 'Show'} ${count} ${count === 1 ? noun : `${noun}s`} with no change`}
                    <ChevronDown size={16} aria-hidden className={chevronVariants({ open })} />
                </button>
            </DataListRow>
            {open && children}
        </>
    );
}

const chevronVariants = cva('shrink-0 transition-transform duration-200', {
    variants: { open: { false: '', true: 'rotate-180' } },
});
