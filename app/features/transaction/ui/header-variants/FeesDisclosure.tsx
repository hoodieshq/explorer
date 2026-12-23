// REVIEW(HOO-1701): explorer2's Transaction details fold for the explorer2 page layout; remove with that layout if it loses.
import { cn } from '@components/shared/utils';
import type { ReactNode } from 'react';

import { X2 } from './explorer2-look';
import { X2Icon } from './X2Icon';

export type FeesLine = { label: string; value: ReactNode };

/**
 * explorer2's Transaction details fold: the title inside the card, in a row as tall as a press, with the chevron that
 * folds it at the right end; it opens unfolded. Each line is a name and its value, both set from the left, a hairline
 * between lines; on a phone the name stands over its value.
 */
export function FeesDisclosure({ id, lines }: { id?: string; lines: FeesLine[] }) {
    return (
        <details id={id} open className={cn(X2.frame, X2.ground, 'group scroll-mt-32')}>
            <summary className="flex min-h-14 cursor-pointer select-none list-none items-center gap-3 px-4 md:px-6 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1 text-base font-medium leading-6">Transaction details</span>
                <span className={cn(X2.muted, 'flex transition-transform group-open:rotate-180')}>
                    <X2Icon name="expand" size={18} />
                </span>
            </summary>
            <div className="px-4 pb-4 md:px-6 md:pb-6">
                <dl className="m-0 -mb-3">
                    {lines.map(line => (
                        <div
                            key={line.label}
                            className={cn(
                                X2.line,
                                'grid grid-cols-1 gap-x-6 gap-y-1 py-3 first:border-t-0 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-baseline',
                            )}
                        >
                            <dt className={cn(X2.label, 'font-normal')}>{line.label}</dt>
                            <dd className="m-0 flex min-w-0 flex-wrap items-baseline gap-x-2 text-[15px] leading-6 [overflow-wrap:anywhere]">
                                {line.value}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>
        </details>
    );
}
