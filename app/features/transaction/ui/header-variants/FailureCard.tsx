// REVIEW(HOO-1701): explorer2's failure card for the explorer2 page layout (6), and its words in the programs block of
// layouts 7 and 8; remove with those layouts if they lose.
import { cn } from '@components/shared/utils';
import { lamportsToSolString } from '@utils/index';
import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';

import type { FailureCause } from '../../lib/outcome-summary';
import { shortAddress } from '../../lib/transaction-card';
import { FailureSentence } from '../OutcomeHeadline';
import { X2, X2_STATE } from './explorer2-look';
import { X2Icon } from './X2Icon';

type Look = 'x2' | 'pro' | 'hero';

/**
 * explorer2's failure card: the reason leads, with the failed mark in its first line; under it, what the failure cost
 * and where it stopped. `x2` is explorer2's own card, on a red ground with a red hairline, in its type; `pro` is the same words as the first section of a card in the page's type and colours,
 * tinted toward the failure's red. `hero` is the words alone, with no ground or padding, in layout 10's hero where the
 * programs would stand.
 */
export function FailureCard({
    cause,
    fee,
    instructionCount,
    look = 'x2',
    action,
}: {
    cause: FailureCause;
    fee: number | undefined;
    instructionCount: number;
    look?: Look;
    /** The Explain disclosure, as part of the failure: its toggle faces the reason, its answer follows the cost. */
    action?: ReactNode;
}) {
    const pro = look !== 'x2';
    const red = pro ? RED.pro : RED.x2;
    return (
        <section
            aria-labelledby="failure-heading"
            className={sectionVariants({ explain: action !== undefined, look })}
            style={look === 'hero' ? undefined : pro ? GROUND.pro : GROUND.x2}
        >
            <h2 id="failure-heading" className={headingVariants({ look })}>
                {/* The mark stands in the reason's first line, in the state's red, and says Failed to a reader. Its middle
                    meets the middle of the capitals (0.7 em high in the heading's face): an inline-flex box takes its
                    baseline from its bottom edge, so it is raised by half the cap height less half its own 22px. */}
                <span className="mr-2 inline-flex align-[calc(0.35em_-_11px)]" style={{ color: red }}>
                    <X2Icon name="failed-22" size={22} label="Failed" />
                </span>
                <FailureSentence cause={cause} />
            </h2>
            <p className={bodyVariants({ look })}>
                <FailureCost cause={cause} fee={fee} instructionCount={instructionCount} />
            </p>
            {action}
        </section>
    );
}

/**
 * What a failure cost and where it stopped, under its reason: the fee, that nothing else moved, and the instruction the
 * program stopped at. Layout 11 sets it alone under the reason, which is its headline.
 */
export function FailureCost({
    cause,
    fee,
    instructionCount,
}: {
    cause: FailureCause;
    fee: number | undefined;
    instructionCount: number;
}) {
    const stopped =
        cause.kind === 'transaction-error'
            ? undefined
            : `${cause.instruction?.programName ?? shortAddress(cause.instruction?.programId.toBase58() ?? '')} stopped at instruction ${cause.index + 1} of ${Math.max(instructionCount, cause.index + 1)}`;
    return (
        <>
            {fee !== undefined && (
                <>
                    Fee charged: <span className="tabular-nums">{lamportsToSolString(fee)} SOL</span>.{' '}
                </>
            )}
            {/* The line ends without a period, as a title does: one stands only between its sentences. */}
            Nothing else moved
            {stopped && `. ${stopped}`}
        </>
    );
}

// With Explain the section is a grid: the toggle in the reason's row on the right, centred on its first line (28px
// tall, as the line on a phone; 2px down on the 32px line from `md`), and everything else across the width. The
// explanation marks its toggle, answer and note for its parent's grid.
const sectionVariants = cva('', {
    // In the hero the cost reads as the reason's second line.
    compoundVariants: [
        { class: 'gap-1', explain: false, look: 'hero' },
        { class: 'gap-4', explain: false, look: ['pro', 'x2'] },
    ],
    variants: {
        explain: {
            false: 'flex flex-col',
            true: [
                'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-4 [&>:not(h2)]:col-span-full',
                '[&_[data-explain-toggle]]:col-start-2 [&_[data-explain-toggle]]:row-start-1 md:[&_[data-explain-toggle]]:mt-0.5',
                '[&_[data-explain-body]]:col-span-full [&_[data-explain-note]]:col-span-full',
            ].join(' '),
        },
        look: { hero: '', pro: 'px-4 py-5 md:p-6', x2: 'border border-solid p-4 md:p-6' },
    },
});
const headingVariants = cva('[text-wrap:pretty]', {
    variants: {
        look: {
            hero: 'm-0 text-lg font-medium leading-7 text-white',
            pro: 'm-0 text-xl font-medium leading-7 text-white md:text-2xl md:leading-8',
            x2: cn(X2.display, X2.h2, 'md:text-2xl md:leading-8'),
        },
    },
});
const bodyVariants = cva('m-0 text-[0.9375rem] leading-6 [text-wrap:pretty]', {
    variants: { look: { hero: 'text-outer-space-300', pro: 'text-outer-space-300', x2: X2.muted } },
});

// explorer2 tints the card 7% toward the state's red on its ground and its hairline 45%. The page's look tints the section toward the red it writes failures in (red-400), over the card's own fill.
const RED = { pro: '#f87171', x2: X2_STATE.failed.color };
const GROUND = {
    pro: { background: `color-mix(in oklab, ${RED.pro} 7%, transparent)` },
    x2: {
        background: `color-mix(in oklab, ${RED.x2} 7%, #0c0c0f)`,
        borderColor: `color-mix(in oklab, ${RED.x2} 45%, transparent)`,
    },
};
