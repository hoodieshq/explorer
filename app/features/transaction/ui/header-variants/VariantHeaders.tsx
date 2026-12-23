// REVIEW(HOO-1701): the framed current, explorer2 and middle header layouts, and the framed programs and memo of the
// current one, compared in review; remove the losing ones before the external PR.
import { Address } from '@components/common/Address';
import { Signature } from '@components/common/Signature';
import { Slot } from '@components/common/Slot';
import { Timestamp } from '@components/shared/ui/timestamp';
import { cn } from '@components/shared/utils';
import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { Card } from '@/app/shared/ui/Card';
import { pageTitleVariants } from '@/app/shared/ui/page-layout';

import type { InvokedProgram, OutcomeSummary } from '../../lib/outcome-summary';
import { HeaderMemos } from '../HeaderMemos';
import { FailureSentence, OutcomeDetail, OutcomeHeadline, ProgramList, SentParties } from '../OutcomeHeadline';
import { ProgramsAndAction } from '../ProgramsAndAction';
import { FAILED, heroCss, SUCCESS } from './card-fill';
import { FailureCost } from './FailureCard';
import { HeaderFacts, type HeaderFactsData, StatusTag } from './HeaderFacts';
import { X2Icon } from './X2Icon';

type Props = {
    outcome: Exclude<OutcomeSummary, { kind: 'unknown' }>;
    programs: InvokedProgram[];
    facts: HeaderFactsData;
    action: ReactNode;
    /** View receipt and Download, shown beside the status in the middle and explorer2 Pro layouts. */
    actions?: ReactNode;
};

/**
 * The current header in a frame, rounded as the page's cards. The outcome fills its top; a section under a hairline
 * lists the programs under a label, with the Explain button at its right end. The answer takes the programs' place
 * under an Explanation label, as in the other layouts, and the button turns into Collapse where it stands. The memo, when
 * there is one, closes the frame in a section of its own.
 */
export function FramedHeader({
    outcome,
    programs,
    action,
    memos,
}: Pick<Props, 'outcome' | 'programs' | 'action'> & { memos: string[] }) {
    return (
        // The Summary card's frame and fill, so the header and the card under it read as one set.
        <header className="mb-6 mt-6">
            <Card ui="dashkit" marginBottom="none">
                {/* The Summary rows' 12px side padding; the headline gets more room above and below. */}
                <div className="flex flex-col gap-1.5 px-3 py-4">
                    <span className="text-xs font-normal uppercase text-outer-space-300">Transaction</span>
                    <h1 className={pageTitleVariants({ leading: 'snug', size: 'lg' })}>
                        <OutcomeHeadline outcome={outcome} />
                    </h1>
                    <OutcomeDetail outcome={outcome} />
                </div>
                <ProgramsAndMemo programs={programs} action={action} memos={memos} frame="sheet" />
            </Card>
        </header>
    );
}

/**
 * The programs under a label, with the Explain button at the right end, and the memo under a hairline. The answer
 * takes the programs' place under an Explanation label. `sheet` sits at the foot of a framed header and draws only the
 * line above it; `box` is a block of its own, framed and rounded as the page's cards; `bare` is part of the cell it
 * stands in, with neither line nor padding of its own; `block` opens a card of its own: its padding, no line above. `look` sets the padding and the
 * labels: the Summary rows', or explorer2 Pro's tiles'.
 */
export function ProgramsAndMemo({
    programs,
    action,
    memos,
    frame,
    look = 'summary',
    explain = 'beside',
}: Pick<Props, 'programs' | 'action'> & {
    memos: string[];
    frame: 'sheet' | 'box' | 'bare' | 'block';
    look?: 'summary' | 'pro' | 'x2';
    /** REVIEW(HOO-1701): `under` sets Explain under the programs on a phone, beside them from `md` (layout 1). */
    explain?: 'beside' | 'under';
}) {
    // `bare` sits inside a cell that already has its padding, with no line above it.
    const padding = frame === 'bare' ? '' : sectionPaddingVariants({ look });
    const sections = (
        <>
            <div className={cn(disclosureVariants({ explain }), padding)}>
                {/* Labelled as the memo under it is, so the two sections read alike and stand as tall. */}
                {programs.length > 0 && (
                    <div data-programs className="col-start-1 row-start-1 flex min-w-0 flex-col gap-1">
                        <span className={sectionLabelVariants({ look })}>Programs</span>
                        <ProgramList programs={programs} look="value" />
                    </div>
                )}
                {action}
            </div>
            {memos.length > 0 && (
                <HeaderMemos
                    memos={memos}
                    label={look === 'summary' ? 'caps' : 'pro'}
                    className={`${SECTION_LINE} ${padding}`}
                />
            )}
        </>
    );
    // `box` is the Summary card's frame and fill.
    if (frame === 'box') {
        return (
            <Card ui="dashkit" marginBottom="none">
                {sections}
            </Card>
        );
    }
    return (
        <div className={frame === 'bare' || frame === 'block' ? 'flex flex-col' : `flex flex-col ${SECTION_LINE}`}>
            {sections}
        </div>
    );
}

// The Summary card's rows: their padding and the line between them. `pro` takes explorer2 Pro's tiles' padding.
// `x2` is the explorer2 page's tiles: their padding, and their label in explorer2's quiet ink.
const sectionPaddingVariants = cva('', {
    variants: { look: { pro: 'px-4 py-3.5 md:px-6', summary: 'px-3 py-2.5', x2: 'px-4 py-3.5 md:px-6' } },
});
const sectionLabelVariants = cva('', {
    variants: {
        look: {
            pro: 'text-[0.8125rem] leading-5 text-outer-space-300',
            summary: 'text-xs uppercase text-outer-space-300',
            x2: 'text-[13px] leading-5 text-[#a0a0aa]',
        },
    },
});
const SECTION_LINE = 'border-0 border-t border-solid border-outer-space-850';

// The Explain button sits in the right column of the first row, whether or not programs are there; 6px down centres it
// on a one-line programs block and keeps it there while a long answer fills the row. The answer takes the programs'
// cell, and the note of a waiting transaction spans the row under it; all come from the explanation, which marks them
// for this grid. The padding comes with the look, as the memo section's.
const DISCLOSURE_SECTION = [
    'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-4 empty:hidden',
    '[&_[data-explain-body]]:col-start-1 [&_[data-explain-body]]:row-start-1',
    // REVIEW(HOO-1701): the line of pixels stands in the middle of the row, level with Explain, not at its top.
    '[&_[data-explain-loading]]:self-center',
    '[&:has([data-explain-body]:not([data-explain-loading]))>[data-programs]]:hidden',
    // REVIEW(HOO-1701): while it writes, the programs keep their room unseen, so the block keeps its height, and the line
    // of pixels stands over them, in the middle.
    '[&:has([data-explain-loading])>[data-programs]]:invisible',
    '[&_[data-explain-note]]:col-span-full',
].join(' ');
const disclosureVariants = cva(DISCLOSURE_SECTION, {
    variants: {
        explain: {
            beside: '[&_[data-explain-toggle]]:col-start-2 [&_[data-explain-toggle]]:row-start-1 [&_[data-explain-toggle]]:mt-1.5',
            // On a phone Explain starts a row of its own under the programs, at its left edge.
            under: [
                '[&_[data-explain-toggle]]:col-start-1 [&_[data-explain-toggle]]:row-start-2 [&_[data-explain-toggle]]:justify-self-start',
                'md:[&_[data-explain-toggle]]:col-start-2 md:[&_[data-explain-toggle]]:row-start-1 md:[&_[data-explain-toggle]]:mt-1.5',
            ].join(' '),
        },
    },
});

/**
 * explorer2's head without its card: one framed sheet, rounded as the page's cards. The main cell holds the headline
 * with the status in its top right corner (on a phone, on a line under the outcome), and at its foot the programs
 * followed by the Explain button, whose answer takes the programs' place. The facts follow in one row.
 */
export function Explorer2Header(props: Props) {
    return <SheetHeader {...props} frame="framed" />;
}

/**
 * explorer2 with the facts in a column on the right, about a third of the sheet wide, from `lg` up: the signature,
 * time, fee and slot stacked at the top, the slot's cell running on to the bottom. The memo stays on the left under
 * the programs, and the gap above the programs takes what the column leaves free. Narrower windows stack the facts and then the memo under the main cell, as
 * explorer2 does.
 */
export function Explorer2SideHeader(props: Props) {
    return <SheetHeader {...props} frame="framed" columns="side" />;
}

/**
 * explorer2 side split in two cards side by side from `lg` up, each as tall as its own content: on the left the
 * outcome, the programs and the memo; on the right the signature, time, fee and slot one under another, set as the
 * Summary card's rows. Narrower windows stack the facts card under the other.
 */
export function Explorer2SplitHeader({ outcome, programs, facts, action }: Props) {
    return (
        <header className="mb-6 mt-6 grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:items-start">
            {/* Both cards have the Summary card's frame and fill. */}
            <Card ui="dashkit" marginBottom="none">
                <div className="flex flex-col p-4 md:p-6">
                    <div className={topRowVariants({ frame: 'framed', side: false })}>
                        <div className="flex min-w-0 flex-col gap-1.5">
                            <h1 className={titleVariants({ side: true })}>
                                <OutcomeHeadline outcome={outcome} />
                            </h1>
                            <OutcomeDetail outcome={outcome} />
                        </div>
                        <div className={statusCellVariants({ frame: 'framed' })}>
                            <StatusTag failed={facts.failed} size="large" />
                        </div>
                    </div>
                    <ProgramsAndAction
                        programs={programs}
                        action={action}
                        className={programsGapVariants({ frame: 'framed', side: false })}
                    />
                </div>
                <HeaderMemos
                    memos={facts.memos}
                    label="summary"
                    className="border-0 border-t border-solid border-outer-space-800 p-4 md:px-6"
                />
            </Card>
            <HeaderFacts facts={{ ...facts, memos: [] }} frame="column" />
        </header>
    );
}

/**
 * explorer2's main cell with no frame, flush with the page edge, the status, View receipt and Download under the
 * outcome, over the facts in a rounded block of their own.
 */
/**
 * REVIEW(HOO-1701): layout 10. A hero lit in the card's colour across the whole width, fading out at its foot: what the
 * transaction did as its title, the status over it, the programs it called under it, then Explain it as the call to
 * action, its answer opening under it. The parameters stand in a column on the right from `lg`, under the rest on a
 * narrower window: a card of the signature, time, slot, and who signed it beside to whom. Inspect, the raw data and
 * the receipt follow Explain it. A failure says why where the programs would stand, and Explain it answers it in the
 * hero too. The memo follows the hero as a card of its own. The fee goes to Transaction details, as in layout 8.
 */
export function Explorer2BlocksHeader({
    outcome,
    programs,
    facts,
    action,
    actions,
    inspect,
    settled,
    failure,
    notes,
    id,
}: Props & {
    /** Inspect, beside Explain it. */
    inspect?: ReactNode;
    /** How settled the transaction is, after the status: "finalized", or how many confirmations it has. */
    settled: string;
    failure?: ReactNode;
    /** What the program says it did and what to beware of, under the line under the title. */
    notes?: ReactNode;
    /** The Summary tab's anchor. */
    id?: string | undefined;
}) {
    const { failed, memos, signature, blockTime, slot, from, to } = facts;
    return (
        <header id={id} className="mb-6 flex flex-col gap-6">
            <section className="relative isolate flex flex-col items-start gap-6 pb-10 pt-8 md:pb-14 md:pt-12 lg:flex-row lg:justify-between">
                {/* The light runs past the page's column to both edges of the window, and up through the page's top
                    padding (PageLayout's pt-3, lg:pt-5) to meet the navigation bar. Its height is fixed, as tall as the
                    hero of a closed answer on a wide window, so opening an answer does not stretch it. */}
                <div
                    aria-hidden
                    className="pointer-events-none absolute -top-3 left-1/2 -z-10 h-[37rem] w-screen -translate-x-1/2 lg:-top-5"
                    style={{ background: heroCss(failed ? FAILED : SUCCESS) }}
                />
                {/* From `lg` the texts stand centred on the parameters beside them; the parameters keep their top, so an
                    answer taller than they are grows the row down without moving them. */}
                <div className="flex min-w-0 max-w-4xl flex-col items-start gap-4 lg:flex-1 lg:self-center">
                    <StatusTag failed={failed} size="control" settled={settled} tone="solid" />
                    <div className="flex min-w-0 flex-col gap-2">
                        {/* 28px on a phone, 40px from `md`: the Pro head's title. */}
                        <h1 className="m-0 text-[1.75rem] font-medium leading-9 text-white md:text-[2.5rem] md:leading-[3rem]">
                            <OutcomeHeadline outcome={outcome} />
                        </h1>
                        {/* The failure's block explains a failure; the line under the title stays for the rest. */}
                        {!failure && <OutcomeDetail outcome={outcome} />}
                        {notes}
                    </div>
                    {/* A failure says why where the programs would stand. */}
                    {failure ?? (programs.length > 0 && <ProgramList programs={programs} />)}
                    <div className={HERO_CALLS}>
                        {action}
                        {/* Inspect, the raw data and the receipt follow Explain it, or lead while it is off. */}
                        <div className={cn('flex flex-wrap items-center gap-2', action && 'col-start-2 row-start-1')}>
                            {inspect}
                            {actions}
                        </div>
                    </div>
                </div>
                {/* The parameters stand on the hero's light itself, with no card and no lines between them. */}
                <div className="flex w-full min-w-0 flex-col lg:w-[22rem] lg:shrink-0">
                    <ProTile label="Signature" density="bare">
                        <Signature signature={signature} alignItems="start" noTruncate />
                    </ProTile>
                    <ProTile label="Time" density="bare">
                        {blockTime === undefined ? 'Unavailable' : <Timestamp unixTimestamp={blockTime} />}
                    </ProTile>
                    <ProTile label="Slot" density="bare">
                        {slot === undefined ? '—' : <Slot slot={slot} link />}
                    </ProTile>
                    {/* Who signed it and to whom read as one line, side by side. */}
                    {(from || to) && (
                        <div className="grid auto-cols-fr grid-flow-col">
                            {from && (
                                <ProTile label="From" density="bare">
                                    <Address pubkey={from} link />
                                </ProTile>
                            )}
                            {to && (
                                <ProTile label="To" density="bare" className={from ? 'pl-4' : undefined}>
                                    <Address pubkey={to} link />
                                </ProTile>
                            )}
                        </div>
                    )}
                </div>
            </section>
            {memos.length > 0 && (
                <Card ui="dashkit" marginBottom="none">
                    <HeaderMemos memos={memos} label="pro" className="px-4 py-3.5 md:px-6" />
                </Card>
            )}
        </header>
    );
}

// Explain it, then Inspect and the rest side by side, 8px under the programs; the answer, and the note of a waiting transaction, take
// the full width of the hero's column under them.
export const HERO_CALLS = [
    'mt-2 grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-4',
    '[&_[data-explain-toggle]]:col-start-1 [&_[data-explain-toggle]]:row-start-1',
    '[&_[data-explain-body]]:col-span-full [&_[data-explain-note]]:col-span-full',
].join(' ');

/**
 * explorer2 Pro's head in the page's own colours, corners and type: one card. The top cell holds the headline and the
 * line under it, then the status, saying how settled the transaction is, beside the receipt's buttons and Inspect.
 * The programs with the Explain button close that cell. Under a hairline the signature fills the left tile, two rows
 * tall, and the time and the slot stand one over the other on the right; a phone stacks the three. The memo, when there
 * is one, is a card of its own under it. explorer2's transaction card, when shown, stands on the left of them all
 * from `lg`, and above them, centred, on a narrower window.
 */
export function Explorer2ProHeader({
    outcome,
    programs,
    facts,
    action,
    actions,
    settled,
    card,
    programsBlock = false,
    failure,
    headlineInCard = false,
    statusInCard = headlineInCard,
    head = true,
    headCell = true,
    id,
}: Props & {
    /** How settled the transaction is, after the status: "finalized", or how many confirmations it has. */
    settled: string;
    card?: ReactNode;
    /**
     * REVIEW(HOO-1701): layouts 7 and 8. The programs and Explain leave the headline's cell for a block of their own
     * after the memo, which also explains a failure (`failure`) above them.
     */
    programsBlock?: boolean;
    failure?: ReactNode;
    /**
     * REVIEW(HOO-1701): layout 8. The card tells what happened and how it ended, so the headline stays for screen
     * readers only and the status leaves the head. The card takes two thirds of the row, the facts the last third, and
     * the memo and the programs run the full width under them.
     */
    headlineInCard?: boolean;
    /** REVIEW(HOO-1701): layout 9. The card in the page's rail says how it ended, so the head does not. */
    statusInCard?: boolean;
    /** REVIEW(HOO-1701): layout 12 sets the head in the page's rail (`RailFacts`), so only the memo and the blocks stay. */
    head?: boolean;
    /**
     * REVIEW(HOO-1701): layout 2. The card in the page's rail says what happened, from whom to whom and how it ended,
     * and the buttons stand under it, so the head keeps only the signature, the time and the slot.
     */
    headCell?: boolean;
    /** The Summary tab's anchor, in layouts 8 and 9. */
    id?: string | undefined;
}) {
    const { signature, slot, blockTime, failed, memos } = facts;
    const story = headlineInCard && card !== undefined;
    const programsAndAction = (
        <ProgramsAndMemo
            programs={programs}
            action={action}
            memos={[]}
            frame={programsBlock ? (failure ? 'sheet' : 'block') : 'bare'}
            look="pro"
            explain={story ? 'under' : 'beside'}
        />
    );
    return (
        <header
            id={id}
            className={proLayoutVariants({
                card: story ? 'story' : card !== undefined ? 'side' : 'none',
                top: headCell ? 'page' : 'rail',
            })}
        >
            {card && <div className={cardColumnVariants({ story })}>{card}</div>}
            {/* The story layout's grid places the head and the blocks under it itself. */}
            <div className={story ? 'contents' : 'flex min-w-0 flex-col gap-6'}>
                {story ? (
                    // Layout 8's third: the facts' panel holds the facts alone, and the buttons stand under it.
                    // Stacked, the buttons stand 24px from the card and the panel, as the blocks stand apart; from `md`
                    // they keep 16px under the panel.
                    <div className="flex min-w-0 flex-col gap-6 md:gap-4">
                        <h1 className="sr-only">
                            <OutcomeHeadline outcome={outcome} />
                        </h1>
                        {/* The panel grows to the card's height, so the buttons under it meet the card's foot. */}
                        <Card ui="dashkit" marginBottom="none" flex="grow">
                            <ProTile label="Signature" ruled={false}>
                                <Signature signature={signature} alignItems="start" noTruncate />
                            </ProTile>
                            <ProTile label="Time">
                                {blockTime === undefined ? 'Unavailable' : <Timestamp unixTimestamp={blockTime} />}
                            </ProTile>
                            <ProTile label="Slot">{slot === undefined ? '—' : <Slot slot={slot} link />}</ProTile>
                        </Card>
                        {/* On a phone the buttons follow the card, over the panel, centred; from `md` they meet the card's
                            foot, from the left. */}
                        <div className="-order-1 flex flex-wrap items-center justify-center gap-2 md:order-none md:justify-start">
                            {actions}
                        </div>
                    </div>
                ) : !head ? undefined : (
                    // The Summary card's frame and fill.
                    <Card ui="dashkit" marginBottom="none">
                        {!headCell && (
                            <h1 className="sr-only">
                                <OutcomeHeadline outcome={outcome} />
                            </h1>
                        )}
                        {headCell && (
                            <div className="flex flex-col gap-3 px-4 py-5 md:p-6">
                                <div className="flex min-w-0 flex-col gap-1.5">
                                    {/* explorer2's title: 28px on a phone, 40px from `md`, in medium weight. */}
                                    <h1 className="m-0 text-[1.75rem] font-medium leading-8 text-white md:text-[2.5rem] md:leading-[3rem]">
                                        {/* As every compared layout sets it (layout 7): a transfer's title keeps what was
                                        sent, and whom from and to follow in the line under it; a failure's reason is
                                        the title, after the failure card's mark, and what it cost the line under it. */}
                                        {outcome.kind === 'failed' && !failure ? (
                                            <>
                                                <span className="mr-3 inline-flex align-[-0.1em] text-red-400 [&>svg]:h-[0.9em] [&>svg]:w-[0.9em]">
                                                    <X2Icon name="failed-22" size={22} label="Failed" />
                                                </span>
                                                <FailureSentence cause={outcome.cause} />
                                            </>
                                        ) : (
                                            <OutcomeHeadline outcome={outcome} parties="apart" />
                                        )}
                                    </h1>
                                    {/* The block under the memo explains a failure; the line under the title stays for the rest. */}
                                    {outcome.kind === 'sent' ? (
                                        <p className="m-0 text-lg text-outer-space-300">
                                            <SentParties outcome={outcome} />
                                        </p>
                                    ) : outcome.kind === 'failed' ? (
                                        !failure && (
                                            <p className="m-0 text-lg text-outer-space-300">
                                                <FailureCost
                                                    cause={outcome.cause}
                                                    fee={facts.fee}
                                                    instructionCount={facts.instructionCount ?? 0}
                                                />
                                            </p>
                                        )
                                    ) : (
                                        <OutcomeDetail outcome={outcome} />
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {!statusInCard && <StatusTag failed={failed} size="control" settled={settled} />}
                                    {actions}
                                </div>
                                {/* The programs belong to the headline's cell, 16px under the status, unless they have a block. */}
                                {!programsBlock && <div className="mt-1">{programsAndAction}</div>}
                            </div>
                        )}
                        {headCell ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2">
                                <ProTile label="Signature" className="sm:row-span-2">
                                    <Signature signature={signature} alignItems="start" noTruncate />
                                </ProTile>
                                <ProTile label="Time" className="sm:border-l">
                                    {blockTime === undefined ? 'Unavailable' : <Timestamp unixTimestamp={blockTime} />}
                                </ProTile>
                                <ProTile label="Slot" className="sm:border-l">
                                    {slot === undefined ? '—' : <Slot slot={slot} link />}
                                </ProTile>
                            </div>
                        ) : (
                            // Layout 2: the signature takes half the row, the time and the slot a quarter each, as 7's
                            // row of parameters; on a phone the time and the slot share a line under the signature.
                            // The first row opens the card, with no hairline over it, and the memo closes it.
                            <>
                                <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                                    <ProTile label="Signature" className="col-span-2 sm:col-span-1" ruled={false}>
                                        <Signature signature={signature} alignItems="start" noTruncate />
                                    </ProTile>
                                    <ProTile label="Time" ruled="phone" className="sm:border-l">
                                        {blockTime === undefined ? (
                                            'Unavailable'
                                        ) : (
                                            <Timestamp unixTimestamp={blockTime} />
                                        )}
                                    </ProTile>
                                    <ProTile label="Slot" ruled="phone" className="border-l">
                                        {slot === undefined ? '—' : <Slot slot={slot} link />}
                                    </ProTile>
                                </div>
                                {memos.length > 0 && (
                                    <HeaderMemos
                                        memos={memos}
                                        label="pro"
                                        className="border-0 border-t border-solid border-outer-space-850 px-4 py-3.5 md:px-6"
                                    />
                                )}
                            </>
                        )}
                    </Card>
                )}
                <div className={story ? 'flex min-w-0 flex-col gap-6 md:col-span-2' : 'contents'}>
                    {memos.length > 0 && (story || headCell) && (
                        <Card ui="dashkit" marginBottom="none">
                            <HeaderMemos memos={memos} label="pro" className="px-4 py-3.5 md:px-6" />
                        </Card>
                    )}
                    {programsBlock && (
                        // A failure's block holds the failure alone, with Explain facing its reason.
                        <Card ui="dashkit" marginBottom="none" tone={failure ? 'failed' : 'default'}>
                            {failure ?? programsAndAction}
                        </Card>
                    )}
                </div>
            </div>
        </header>
    );
}

/**
 * REVIEW(HOO-1701): layout 12's head, in the page's rail under the card: how it ended and how settled, what the
 * transaction did as the page's title, then the time, the slot and the signature, one under another. Inspect, the raw
 * data and the receipt stand under the panel. A failure's reason stays in its block beside the rail.
 */
export function RailFacts({
    outcome,
    facts,
    settled,
    actions,
}: Pick<Props, 'outcome' | 'facts' | 'actions'> & { settled: string }) {
    const { signature, slot, blockTime, failed } = facts;
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <Card ui="dashkit" marginBottom="none">
                <div className="flex flex-col items-start gap-3 px-4 py-4">
                    <StatusTag failed={failed} size="control" settled={settled} />
                    <div className="flex min-w-0 flex-col gap-1.5">
                        {/* The rail is 18–22rem wide, so the title is set a size under the head's. */}
                        <h1 className="m-0 text-[1.375rem] font-medium leading-7 text-white [text-wrap:pretty]">
                            <OutcomeHeadline outcome={outcome} />
                        </h1>
                        {!failed && <OutcomeDetail outcome={outcome} />}
                    </div>
                </div>
                <ProTile label="Time" density="rail">
                    {blockTime === undefined ? 'Unavailable' : <Timestamp unixTimestamp={blockTime} />}
                </ProTile>
                <ProTile label="Slot" density="rail">
                    {slot === undefined ? '—' : <Slot slot={slot} link />}
                </ProTile>
                <ProTile label="Signature" density="rail">
                    <Signature signature={signature} alignItems="start" noTruncate />
                </ProTile>
            </Card>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}

// The card's column is 18rem from `lg`: explorer2's 22rem out of its 72rem page, on this narrower one. Its top meets
// the header's. Layout 8's landscape card takes two thirds of the row from `md`, the facts the third beside it.
const proLayoutVariants = cva('mb-6', {
    variants: {
        card: {
            none: '',
            side: 'grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start',
            story: 'grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
        },
        // `rail` (layout 2) starts level with the rail's card from `lg`, as far under the bar as the page's sides are in;
        // stacked, it stands 24px under the card's buttons, as the blocks stand apart.
        top: { page: 'mt-6', rail: 'mt-6 lg:mt-1' },
    },
});
const cardColumnVariants = cva('w-full min-w-0', {
    variants: { story: { false: 'mx-auto max-w-[22rem]', true: '' } },
});

/** A tile under the Pro headline: its name, quiet and a size under, over its value. */
function ProTile({
    label,
    className,
    density = 'default',
    ruled = density !== 'bare',
    children,
}: {
    label: string;
    className?: string | undefined;
    /**
     * A hairline over the tile, on but for a bare one; the first tile of a panel goes without. `phone` draws it only
     * while the tiles stack, under `sm`.
     */
    ruled?: boolean | 'phone';
    /**
     * `rail` keeps the head's 16px sides at every width, as the rail is narrow (layout 12); `bare` stands on layout
     * 10's hero with no card, so it has neither sides of its own nor a hairline.
     */
    density?: 'default' | 'rail' | 'bare';
    children: ReactNode;
}) {
    return (
        <div className={cn(proTileVariants({ density, ruled }), className)}>
            <span className="text-[0.8125rem] leading-5 text-outer-space-300">{label}</span>
            <span className="min-w-0 text-[0.9375rem] leading-[1.375rem] text-white [overflow-wrap:anywhere]">
                {children}
            </span>
        </div>
    );
}

// The hairline's colour goes with the density, so a bare tile has none.
const proTileVariants = cva('flex min-w-0 flex-col gap-0.5 border-0 border-solid', {
    variants: {
        density: {
            bare: 'py-2',
            default: 'border-outer-space-850 px-4 py-3.5 md:px-6',
            rail: 'border-outer-space-850 px-4 py-3',
        },
        ruled: { false: '', phone: 'border-t sm:border-t-0', true: 'border-t' },
    },
});

export function MiddleHeader(props: Props) {
    return <SheetHeader {...props} frame="open" />;
}

function SheetHeader({
    outcome,
    programs,
    facts,
    action,
    actions,
    frame,
    columns = 'none',
}: Props & { frame: 'framed' | 'open'; columns?: 'none' | 'side' }) {
    const side = columns === 'side';
    return (
        <header className={sheetVariants({ columns, frame, memo: facts.memos.length > 0 })}>
            <div className={mainCellVariants({ frame, side })}>
                <div className={topRowVariants({ frame, side })}>
                    <div className="flex min-w-0 flex-col gap-1.5">
                        <h1 className={titleVariants({ side })}>
                            <OutcomeHeadline outcome={outcome} />
                        </h1>
                        <OutcomeDetail outcome={outcome} />
                    </div>
                    <div className={statusCellVariants({ frame })}>
                        <StatusTag failed={facts.failed} size={frame === 'open' ? 'control' : 'large'} />
                        {frame === 'open' && actions}
                    </div>
                </div>
                <ProgramsAndAction
                    programs={programs}
                    action={action}
                    className={programsGapVariants({ frame, side })}
                />
            </div>
            {/* The side layout keeps the memo on the left, under the programs, out of the narrow facts column. */}
            <HeaderFacts
                facts={side ? { ...facts, memos: [] } : facts}
                frame={side ? 'side' : frame === 'framed' ? 'sheet' : 'box'}
            />
            {side && (
                <HeaderMemos
                    memos={facts.memos}
                    className="border-0 border-t border-solid border-outer-space-800 p-4 [grid-area:memo] md:px-6"
                />
            )}
        </header>
    );
}

// `framed` sets the status in the top right corner, and under the outcome on a phone, so the headline keeps the
// width; `open` always sets it under the outcome, with View receipt and Download beside it. Beside the facts column
// the top row takes the height the column leaves free, so the gap above the programs stretches with it (48px at least).
const topRowVariants = cva('flex flex-col items-start gap-3', {
    variants: {
        frame: { framed: 'md:flex-row md:justify-between md:gap-4', open: '' },
        side: { false: '', true: 'lg:flex-1' },
    },
});

// The side layout's headline reads a step larger: it has the sheet's full height beside the facts.
const titleVariants = cva('m-0 font-normal leading-snug text-white', {
    variants: {
        side: {
            false: 'text-2xl md:text-3xl lg:text-4xl',
            true: 'text-[1.625rem] md:text-[2rem] lg:text-[2.5rem]',
        },
    },
});

const statusCellVariants = cva('', {
    variants: { frame: { framed: 'shrink-0 md:pt-1', open: 'flex flex-wrap items-center gap-2' } },
});

// A phone has little height to spare, so `open` draws the programs closer to the outcome there.
// Beside the facts column the gap above the programs stretches to the column's height, so its floor is smaller: the
// main cell must not outgrow the signature, time and fee, or the memo's top line drops below the slot's.
const programsGapVariants = cva('', {
    variants: {
        frame: { framed: 'mt-12', open: 'mt-6 md:mt-12' },
        side: { false: '', true: 'lg:mt-6' },
    },
});

const sheetVariants = cva('mb-6 mt-6 flex flex-col', {
    // From `lg` the facts list lends its cells to this grid and keeps them stacked at the top. The slot's cell runs
    // down to the bottom of the sheet, so any height the main cell needs beyond the facts lengthens it, with its value
    // still at its top; the memo closes the left side under the main cell.
    compoundVariants: [
        {
            class: [
                "lg:[grid-template-areas:'main_sig'_'main_time'_'main_fee'_'main_slot'_'main_slot'_'memo_slot']",
                'lg:grid-rows-[auto_auto_auto_auto_1fr_auto]',
            ].join(' '),
            columns: 'side',
            memo: true,
        },
        {
            class: [
                "lg:[grid-template-areas:'main_sig'_'main_time'_'main_fee'_'main_slot'_'main_slot']",
                'lg:grid-rows-[auto_auto_auto_auto_1fr]',
            ].join(' '),
            columns: 'side',
            memo: false,
        },
    ],
    variants: {
        // 7 : 3, a little under a third for the facts: the signature takes three lines there on a wide window. On a
        // narrower one the facts follow the main cell and the memo closes the sheet, as in explorer2.
        columns: {
            none: '',
            side: [
                "grid [grid-template-areas:'main'_'facts'_'memo']",
                'lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]',
            ].join(' '),
        },
        frame: { framed: 'rounded-lg border border-solid border-outer-space-800', open: '' },
        memo: { false: '', true: '' },
    },
});

const mainCellVariants = cva('flex flex-col', {
    // `open` keeps the gap the facts row had under the page header before: its bottom padding and margin.
    variants: { frame: { framed: 'p-4 md:p-6', open: 'pb-9' }, side: { false: '', true: '[grid-area:main]' } },
});
