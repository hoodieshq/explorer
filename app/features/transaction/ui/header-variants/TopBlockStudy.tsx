'use client';

// REVIEW(HOO-1701): layout 13, a study of layouts for layout 10's top block; keep the winner, remove the rest and the
// switcher before the external PR.
import { Address } from '@components/common/Address';
import { Signature } from '@components/common/Signature';
import { Slot } from '@components/common/Slot';
import { Timestamp } from '@components/shared/ui/timestamp';
import { cn } from '@components/shared/utils';
import { useClusterPath } from '@utils/url';
import { cva } from 'class-variance-authority';
import { useAtomValue } from 'jotai';
import Link from 'next/link';
import { type CSSProperties, type ReactNode, type RefObject, useEffect, useRef } from 'react';

// The page's other cards (Summary, Accounts and the rest) are dashkit's; these match them in frame, fill and corners.
// Every card and every section of one pads 16px across and 12px down on a phone, 20px from `sm`, 24px from `md`; a
// grid's cells keep those sides.
import { Card } from '@/app/shared/ui/Card';

import type { FailureCause, InvokedProgram, OutcomeSummary } from '../../lib/outcome-summary';
import { SHOWN_STUDIES, topStudyAtom } from '../../model/header-variant';
import { MemoLines } from '../HeaderMemos';
import { NftPreview } from '../NftPreview';
import {
    FailureSentence,
    InkAddresses,
    OutcomeDetail,
    OutcomeHeadline,
    ProgramList,
    SentParties,
} from '../OutcomeHeadline';
import { FAILED, heroCss, SUCCESS } from './card-fill';
import { EXPLAIN_ZONE_STYLE, HEAD_ZONE_STYLE } from './explain-zone';
import { FailureCost } from './FailureCard';
import type { HeaderFactsData } from './HeaderFacts';
import { StatusTag } from './HeaderFacts';
import { HERO_CALLS } from './VariantHeaders';
import { X2Icon } from './X2Icon';

// Layout 10's calls grid, without its 8px over the calls: here the parts' own gap sets it.
const HERO_CALLS_TOP = HERO_CALLS.replace('mt-2 ', '');

type StudyProps = {
    outcome: Exclude<OutcomeSummary, { kind: 'unknown' }>;
    programs: InvokedProgram[];
    facts: HeaderFactsData;
    /** Explain it, which answers in the block. */
    action: ReactNode;
    /** The raw data and the receipt. */
    actions?: ReactNode;
    inspect?: ReactNode;
    /** How settled the transaction is, after the status: "finalized", or how many confirmations it has. */
    settled: string;
    /** Why a failure failed, the line under its title. */
    failure?: ReactNode;
    /** What the program says it did and what to beware of, under the line under the title. */
    notes?: ReactNode;
    /** The Summary tab's anchor. */
    id?: string | undefined;
};

/** The parts every layout sets: all that layout 10's top block says. */
type Parts = StudyProps & {
    status: (tone?: 'soft' | 'solid') => ReactNode;
    /** `fill` sets the title in the ink of the colour it stands on (20's head), not the page's white. */
    title: (size: TitleSize, className?: string, ink?: TitleInk) => ReactNode;
    /** The line under the title, or the failure's reason. */
    lede: ReactNode;
    /** The picture of the NFT it bought or sold, beside the title where a layout has room for it (20, 21). */
    art: ReactNode;
    calls: (className?: string) => ReactNode;
    params: Param[];
    /** The parameters the stamp does not hold: all but the time and the slot. */
    unstamped: Param[];
};

type Param = { key: string; label: string; value: ReactNode };
// `xlSm` is `xl` grown from `sm` rather than `md` (18).
type TitleSize = 'xl' | 'xlSm' | 'lg';
type TitleInk = 'page' | 'fill';

/**
 * Layout 13: layout 10's top block in several layouts, one at a time. Its number stands after the logo, with buttons to
 * step through them; the arrow keys step too. 1 to 3 set the status as a tag and
 * the time and slot with the other parameters; 4 sets the status, the time and the slot as a band across the card; 10
 * keeps only the status in a small chip, with the time and the slot beside it; 13 sets the top of the block on a plate
 * as wide as the column, its parts in the corners as explorer2's card has them; 14 follows that plate with a card of the
 * programs and the calls and a card of the other parameters; 15 keeps 14's cards with 1's colours, the colour in the
 * status alone; 16 and 17 move 15's buttons into its head and join the programs and the parameters in one card, with
 * one Explain it for all; 18 is 17 without the programs, Explain it among the head's buttons. Each keeps the number it was reviewed
 * under; the ones set aside are gone.
 */
export function TopBlockStudy(props: StudyProps) {
    const study = useAtomValue(topStudyAtom);
    // A layout set aside still shows when the design menu picks it.
    const parts = getParts(props);
    const [, Layout] = STUDIES.find(([number]) => number === study) ?? SHOWN.at(0) ?? [1, StudyGridSheet];
    const lede = (
        <>
            {parts.lede}
            {props.notes}
        </>
    );
    return <Layout {...parts} lede={props.notes ? lede : parts.lede} />;
}

// The layouts by the number each was reviewed under.
const STUDIES: [number, (parts: Parts) => ReactNode][] = [
    [1, StudyGridSheet],
    [2, StudyHeroStrip],
    [3, StudyBento],
    [4, StudySheetStamp],
    [10, StudyChipLine],
    [13, StudyPlate],
    [14, StudyPlateCards],
    [15, StudyCardsQuiet],
    [16, StudyQuietOneCard],
    [17, StudyQuietOneCardRow],
    [18, StudyQuietButtonsRow],
    [19, StudyStatusOnTop],
    [20, StudyTintedHead],
    [21, StudyRimmedHead],
];

// The ones still compared; the rest are set aside, kept to bring back.
const SHOWN = STUDIES.filter(([number]) => SHOWN_STUDIES.includes(number));

function getParts(props: StudyProps): Parts {
    const { outcome, programs, facts, action, actions, inspect, settled, failure } = props;
    // The recipient is part of the outcome, which names it, so it is not a parameter of its own.
    const { failed, signature, blockTime, slot, from, memos } = facts;
    const params: Param[] = [
        {
            key: 'signature',
            label: 'Signature',
            value: <Signature signature={signature} alignItems="start" noTruncate />,
        },
        {
            key: 'time',
            label: 'Time',
            value: blockTime === undefined ? 'Unavailable' : <Timestamp unixTimestamp={blockTime} />,
        },
        { key: 'slot', label: 'Slot', value: slot === undefined ? '—' : <Slot slot={slot} link /> },
        ...(from ? [{ key: 'from', label: 'From', value: <Address pubkey={from} link /> }] : []),
        ...(memos.length > 0
            ? [{ key: 'memo', label: memos.length === 1 ? 'Memo' : 'Memos', value: <MemoLines memos={memos} /> }]
            : []),
    ];
    return withHead({
        ...props,
        art: outcome.kind === 'bought' || outcome.kind === 'sold' ? <NftPreview mint={outcome.item.mint} /> : undefined,
        calls: className => (
            <div className={cn(HERO_CALLS_TOP, className)}>
                {action}
                <div className={cn('flex flex-wrap items-center gap-2', action && 'col-start-2 row-start-1')}>
                    {inspect}
                    {actions}
                </div>
            </div>
        ),
        lede: failure ?? <OutcomeDetail outcome={outcome} />,
        params,
        // A failure keeps its programs: its reason is the title now, not a line in their place.
        programs,
        status: (tone = 'soft') => <StatusTag failed={failed} size="control" settled={settled} tone={tone} />,
        title: (size, className, ink) => (
            <h1 className={cn(titleVariants({ ink, size }), className)}>
                <OutcomeHeadline outcome={outcome} />
            </h1>
        ),
        unstamped: params.filter(param => param.key !== 'time' && param.key !== 'slot'),
    });
}

const titleVariants = cva('m-0 font-medium [text-wrap:balance]', {
    defaultVariants: { ink: 'page' },
    variants: {
        ink: { fill: 'text-inherit', page: 'text-white' },
        size: {
            lg: 'text-2xl leading-8 md:text-[2rem] md:leading-10',
            xl: 'text-[1.75rem] leading-9 md:text-[2.5rem] md:leading-[3rem]',
            xlSm: 'text-[1.75rem] leading-9 sm:text-[2.5rem] sm:leading-[3rem]',
        },
    },
});

// The failure's mark before its title: the state's red, or on 20's red fill the fill's ink, where red would vanish.
const failureMarkVariants = cva('inline-flex align-[-0.1em] [&>svg]:h-[0.9em] [&>svg]:w-[0.9em]', {
    defaultVariants: { ink: 'page', size: 'xl' },
    variants: {
        ink: { fill: 'text-inherit', page: 'text-red-400' },
        // 18's to 21's title, `xlSm`, keeps its mark half as far from the words.
        size: { lg: 'mr-3', xl: 'mr-3', xlSm: 'mr-1.5' },
    },
});

// --- 1. Grid sheet: one card, the words on top, the parameters in a grid of cells under a hairline, as layout 3.
function StudyGridSheet(parts: Parts) {
    const { id, status, title, lede, programs, calls, params } = parts;
    return (
        <header id={id} className="mb-6 mt-6">
            <Card ui="dashkit" marginBottom="none">
                <div className="flex flex-col items-start gap-4 px-4 py-3 sm:p-5 md:p-6">
                    {status()}
                    <Words title={title('xl')} lede={lede} />
                    <Programs programs={programs} />
                    {calls()}
                </div>
                <ParamGrid params={params} />
            </Card>
        </header>
    );
}

// --- 2. Hero strip: no card, on the hero's light; the parameters run in one strip under the words.
function StudyHeroStrip(parts: Parts) {
    const { id, status, title, lede, programs, calls, params, facts } = parts;
    const memo = params.find(param => param.key === 'memo');
    const strip = params.filter(param => param.key !== 'memo');
    return (
        <header id={id} className="relative isolate mb-6 flex flex-col gap-8 pb-10 pt-8 md:pt-12">
            <HeroLight failed={facts.failed} />
            <div className="flex max-w-4xl flex-col items-start gap-4">
                {status('solid')}
                <Words title={title('xl')} lede={lede} />
                <Programs programs={programs} />
                {calls()}
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-0 border-t border-solid border-[rgb(255_255_255/0.14)] pt-5 md:grid-cols-[minmax(0,2.2fr)_repeat(3,minmax(0,1fr))]">
                {strip.map(param => (
                    <Labelled
                        key={param.key}
                        label={param.label}
                        className={param.key === 'signature' ? 'col-span-2 md:col-span-1' : undefined}
                    >
                        {param.value}
                    </Labelled>
                ))}
            </div>
            {memo && <Labelled label={memo.label}>{memo.value}</Labelled>}
        </header>
    );
}

// --- 3. Bento: a card for each part, the words in the largest.
function StudyBento(parts: Parts) {
    const { id, status, title, lede, programs, calls, params } = parts;
    const byKey = new Map(params.map(param => [param.key, param]));
    const tile = (key: string, className?: string) => {
        const param = byKey.get(key);
        return param ? (
            <Card ui="dashkit" marginBottom="none" className={cn('px-4 py-3 sm:p-5 md:p-6', className)}>
                <Labelled label={param.label}>{param.value}</Labelled>
            </Card>
        ) : undefined;
    };
    return (
        <header id={id} className="mb-6 mt-6 grid gap-3 md:grid-cols-4">
            <Card ui="dashkit" marginBottom="none" className="px-4 py-3 sm:p-5 md:col-span-3 md:row-span-2 md:p-6">
                <div className="flex flex-col items-start gap-4">
                    {status()}
                    <Words title={title('xl')} lede={lede} />
                    <Programs programs={programs} />
                    {calls()}
                </div>
            </Card>
            {tile('time')}
            {tile('slot')}
            {tile('signature', 'md:col-span-2')}
            {tile('from', 'md:col-span-2')}
            {tile('memo', 'md:col-span-4')}
        </header>
    );
}

// --- 4. Banded sheet: 1's card with the stamp as a coloured band across its top edge, not a card of its own; the
// slot stands in the parameters' row with the signature and who signed it.
function StudySheetStamp(parts: Parts) {
    const { id, programs, calls, params, facts, settled, title, lede } = parts;
    // The slot leaves the band for the parameters' row, after the signature and who signed it.
    const rowParams = SIGNED_ROW.flatMap(key => params.filter(param => param.key === key)).map(param =>
        param.key === 'from' ? { ...param, label: 'Signed by' } : param,
    );
    return (
        <header id={id} className="mb-6 mt-6">
            <Card ui="dashkit" marginBottom="none" className="overflow-hidden">
                <div
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm leading-5 sm:px-5 md:px-6"
                    style={stampStyle(facts.failed)}
                >
                    <StampState failed={facts.failed} settled={settled} />
                    <StampTime blockTime={facts.blockTime} ink="inherit" />
                </div>
                <div className="flex flex-col items-start gap-4 px-4 py-3 sm:p-5 md:p-6">
                    <Words title={title('xl')} lede={lede} />
                    {/* The programs as small as the parameters' values under them, such as who signed it. */}
                    <Programs programs={programs} size="sm" />
                    {calls()}
                </div>
                <ParamGrid params={rowParams} />
            </Card>
        </header>
    );
}

const SIGNED_ROW = ['signature', 'from', 'slot', 'memo'];

// --- 10. Chip and a line: the status alone in a small chip, the time and the slot beside it on the page, one line.
function StudyChipLine(parts: Parts) {
    const { id, title, lede, programs, calls, unstamped, facts, settled } = parts;
    return (
        <header id={id} className="mb-6 mt-8 flex flex-col gap-8">
            <div className="flex max-w-4xl flex-col items-start gap-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm leading-5">
                    <StampChip failed={facts.failed} settled={settled} />
                    <TimeAndSlot blockTime={facts.blockTime} slot={facts.slot} />
                </div>
                <Words title={title('xl')} lede={lede} />
                <Programs programs={programs} />
                {calls()}
            </div>
            <ParamStrip params={unstamped} />
        </header>
    );
}

// --- 13. Plate: after layout 8, where the card tells what happened, and set as explorer2's card is (see `Plate`). The
// signature follows the plate, in full but quiet; the line under the title or the failure, the programs and the calls
// follow it on the page.
function StudyPlate(parts: Parts) {
    const { id, programs, calls, facts } = parts;
    return (
        <header id={id} className="mb-6 mt-6 flex flex-col gap-4">
            <Plate {...parts} />
            <div className="flex min-w-0 flex-wrap gap-x-2 text-sm leading-5 text-outer-space-400">
                <span className="shrink-0">Signature</span>
                <span className="min-w-0 font-mono [overflow-wrap:anywhere]">{facts.signature}</span>
            </div>
            <div className="flex max-w-4xl flex-col items-start gap-4">
                <Programs programs={programs} />
                {calls()}
            </div>
        </header>
    );
}

// --- 14. Plate and two cards: 13's plate, then the programs with the calls in one card and the signature, in full, in
// another beside it, from `md`; under it they stack. The signature's card keeps its height while the answer opens, as
// 15's does.
function StudyPlateCards(parts: Parts) {
    return (
        <header id={parts.id} className="mb-6 mt-6 flex flex-col gap-3">
            <Plate {...parts} room="wide" />
            <CallsAndSignature {...parts} answer="keep" />
        </header>
    );
}

// --- 15. 14's cards in 1's colours: the head is a card as the page's others are, and the colour goes to the status
// alone, a small plate that says how it ended and how settled it is; the time, the slot and who signed it follow it on
// the same line, off the plate.
function StudyCardsQuiet(parts: Parts) {
    const { id, facts } = parts;
    const { slot, from: signer } = facts;
    return (
        <header id={id} className="mb-6 mt-6 flex flex-col gap-3">
            <QuietHead
                {...parts}
                end={
                    // Who signed it keeps to the right end of the line.
                    signer && (
                        <span className="ml-auto">
                            <span className="text-outer-space-300">Signed by </span>
                            <PlateAddress address={signer.toBase58()} ink="page" />
                        </span>
                    )
                }
            >
                <span>
                    <span className="text-outer-space-300">Slot </span>
                    {slot === undefined ? '—' : <Slot slot={slot} link />}
                </span>
            </QuietHead>
            <CallsAndSignature {...parts} answer="keep" />
        </header>
    );
}

// --- 16. 15 with the buttons in the head: Inspect, the raw data and the receipt take who signed it's place at the end
// of the status line. One card under it in two equal halves from `md`, ruled apart: the signature over who signed it,
// the slot beside that; the line under the title, the programs, and Explain it at the column's foot.
function StudyQuietOneCard(parts: Parts) {
    const { id, inspect, actions } = parts;
    return (
        <header id={id} className="mb-6 mt-6 flex flex-col gap-3">
            <QuietHead {...parts} end={<HeadButtons inspect={inspect} actions={actions} />} settledHere={false} />
            <ColumnsCard {...parts} />
        </header>
    );
}

// --- 17. 16's head with the parameters in a row of its own, then the memo in a card of its own, and a card of the
// programs with Explain it at its top right.
function StudyQuietOneCardRow(parts: Parts) {
    const { id, inspect, actions } = parts;
    return (
        <header id={id} className="mb-6 mt-6 flex flex-col gap-3">
            <QuietHead
                {...parts}
                end={<HeadButtons inspect={inspect} actions={actions} />}
                row={<ParamsRow {...parts} />}
                memo="apart"
            />
            <MemoCard memos={parts.facts.memos} />
            <FactsCard {...parts} />
        </header>
    );
}

// 18's line under the title, a failure's cost or a transfer's parties, in one face.
const LEDE = 'm-0 text-lg text-outer-space-300';

// --- 18. 17 without the programs: Explain it joins Inspect, the raw data and the receipt at the end of the head's line,
// and the line under the title moves under the title, so no card is left below the memo. A failure's reason is the
// title, what it cost the line under it.
function StudyQuietButtonsRow(parts: Parts) {
    return <QuietButtonsHeader parts={parts} line="under" />;
}

// --- 19. 18 with the status's line, its buttons and Explain it over the title at every width; the answer still opens
// at the head's foot, under the line under the title.
function StudyStatusOnTop(parts: Parts) {
    return <QuietButtonsHeader parts={parts} line="over" />;
}

// --- 20. 18 with its head on the colour of how it ended, the stamp's green or red, and the status as plain words after
// its mark, not a badge.
function StudyTintedHead(parts: Parts) {
    return <QuietButtonsHeader parts={parts} line="under" tint="fill" />;
}

// --- 21. 20 with the colour of how it ended as the head's hairline rim, on a dark shade of it in the answer's grain, so
// its words keep the page's ink and the status is 18's badge again.
function StudyRimmedHead(parts: Parts) {
    return <QuietButtonsHeader parts={parts} line="under" tint="rim" />;
}

/**
 * Every layout's title and the line under it, as 18 set them: a failure's reason is the title, after the failure card's
 * mark, and what it cost the line under it; a transfer's title keeps what was sent, and whom from and to follow in the
 * line under it.
 */
function withHead(parts: Parts): Parts {
    const { outcome } = parts;
    if (outcome.kind === 'failed') return failedHead(parts, outcome.cause);
    // An action named without its amounts leaves the transfer, whole, to the line under the title; one that names its
    // own accounts ("to validator A") says them there in place of the transfer's parties.
    if (outcome.kind !== 'sent' || outcome.action?.amounts.length === 0 || outcome.action?.places) return parts;
    return {
        ...parts,
        lede: (
            <p className={LEDE}>
                <SentParties outcome={outcome} />
            </p>
        ),
        title: (size, className, ink) => (
            <h1 className={cn(titleVariants({ ink, size }), className)}>
                <OutcomeHeadline outcome={outcome} parties="apart" />
            </h1>
        ),
    };
}

/** A failure's head: its reason is the title, after the failure card's mark, and what it cost the line under it. */
function failedHead(parts: Parts, cause: FailureCause): Parts {
    const { facts } = parts;
    return {
        ...parts,
        lede: (
            <p className={LEDE}>
                <FailureCost cause={cause} fee={facts.fee} instructionCount={facts.instructionCount ?? 0} />
            </p>
        ),
        title: (size, className, ink) => (
            <h1 className={cn(titleVariants({ ink, size }), className)}>
                {/* The failure card's mark, in the state's red, at the title's size: 0.9em, its middle on the capitals'
                  (0.35em up), so it is lowered by 0.45em less that. */}
                <span className={failureMarkVariants({ ink, size })}>
                    <X2Icon name="failed-22" size={22} label="Failed" />
                </span>
                <FailureSentence cause={cause} />
            </h1>
        ),
    };
}

/** 18's and 19's header: the head with the buttons in its status's line, then the memo's card. */
function QuietButtonsHeader({ parts, line, tint = false }: { parts: Parts; line: 'under' | 'over'; tint?: HeadTint }) {
    const { id } = parts;
    return (
        <header id={id} className="mb-6 mt-6 flex flex-col gap-3">
            <QuietHead
                {...parts}
                row={<ParamsRow {...parts} phone="pair" />}
                memo="apart"
                withExplain={line}
                tint={tint}
            />
            <MemoCard memos={parts.facts.memos} />
        </header>
    );
}

/**
 * 15's to 18's head: a card as the page's others are, the title over one line that starts with how it ended, in the
 * page's status badge, and the time; `children` follow the time, and `end` closes the line. `row`, when given, stands under a
 * hairline, over the memo, and pads its own cells; `apart` leaves the memo to a card of its own. `withExplain` sets the
 * line under the title or the failure beneath the title, and closes the line with Inspect, the raw data, the receipt
 * and, in the corner, Explain it, the line `under` the title or `over` it; its answer opens at the head's foot, across
 * the card.
 */
function QuietHead({
    facts,
    settled,
    title,
    lede,
    art,
    action,
    inspect,
    actions,
    children,
    end,
    row,
    memo = 'inside',
    withExplain = false,
    settledHere = true,
    tint = false,
}: Parts & {
    children?: ReactNode;
    end?: ReactNode;
    row?: ReactNode;
    memo?: 'inside' | 'apart';
    // 18's `under` holds from `md`: narrower, it parts the line, the status over the title, the buttons under it.
    withExplain?: false | 'under' | 'over';
    /** Off (16), how settled it is goes to Transaction details, as 18's does. */
    settledHere?: boolean;
    /**
     * The head laid over its answer as a card of its own in the colour of how it ended: 20's `fill`, its words in the
     * fill's ink and the status as words after a mark; 21's `rim`, that colour as its rim, the page's ink and badge.
     */
    tint?: HeadTint;
}) {
    const { failed, blockTime, memos } = facts;
    const body = useRef<HTMLDivElement>(null);
    const layered = tint !== false;
    const fill = tint === 'fill';
    useAnswerDepth(body, layered);
    const state = fill ? (
        // On the fill the status is its words after its mark, in the fill's ink.
        <StampState failed={failed} />
    ) : (
        // The page's own status badge, as tall and as round as the buttons: a success in the status green on its soft
        // ground, a failure on the bright red ground, so it reads first. 18 leaves how settled it is to the Confirmation
        // row of Transaction details, so the time fits on the status's line on a phone too.
        <StatusTag
            failed={failed}
            size="control"
            {...(!withExplain && settledHere && { settled })}
            tone={failed ? 'solid' : 'soft'}
        />
    );
    return (
        <Card ui="dashkit" marginBottom="none">
            <div
                ref={body}
                className={quietHeadBodyVariants({ phone: withExplain ? 'tight' : 'loose', tint: layered })}
                style={
                    fill ? { color: TINT_INK } : tint === 'rim' ? HEAD_RIM[failed ? 'failed' : 'success'] : undefined
                }
            >
                {tint && (
                    // 20's fill and 21's rim, a layer of its own, so the answer can lie under it: it ends 8px into the
                    // answer, its rounded foot over the answer's top. Its rim is an inset shadow, within its bounds.
                    <span
                        aria-hidden
                        className={TINT_LAYER}
                        style={(fill ? TINT_LOOK.fill : TINT_LOOK.rim)[failed ? 'failed' : 'success']}
                    />
                )}
                {withExplain ? (
                    <div className={explainLineVariants({ tint: layered })} style={EXPLAIN_ZONE}>
                        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
                            {state}
                            <StampTime blockTime={blockTime} ink={fill ? 'inherit' : 'page'} />
                        </div>
                        {action}
                        {/* Under `md` the buttons follow Explain it as one block, ordered one by one, since a box
                          shown as its contents is not ordered itself; from `md` they stand at the line's right end,
                          before it. */}
                        <div className="order-3 contents md:ml-auto md:flex md:flex-wrap md:items-center md:gap-2 [&>*]:order-3">
                            {inspect}
                            {actions}
                        </div>
                        {/* The title's block, and the NFT's picture beside it, as tall as the block. */}
                        <div className={explainTitleVariants({ line: withExplain, tint: fill })}>
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                                {fill ? (
                                    // On the fill the addresses take its ink, as the links would vanish in the green.
                                    <InkAddresses>
                                        {title('xlSm', undefined, 'fill')}
                                        {lede}
                                    </InkAddresses>
                                ) : (
                                    <>
                                        {title('xlSm')}
                                        {lede}
                                    </>
                                )}
                            </div>
                            {art}
                        </div>
                    </div>
                ) : (
                    <>
                        {/* The title and the line under it, as every layout sets them. */}
                        <div className="flex flex-col gap-1">
                            {title('xl')}
                            {lede}
                        </div>
                        {/* One line: how it ended, then the time, and what follows it, each with its name before it
                          but the time, which reads as one. */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                            {/* The time close to the status, as 18 sets them. */}
                            <div className="flex flex-wrap items-center gap-2">
                                {state}
                                <StampTime blockTime={blockTime} />
                            </div>
                            {children}
                            {end}
                        </div>
                    </>
                )}
            </div>
            {/* Under 20's fill and 21's rim, whose rounded foot parts it from the row, the row needs no hairline. */}
            {row && <div className={layered ? '' : 'border-0 border-t border-solid border-outer-space-850'}>{row}</div>}
            {memo === 'inside' && memos.length > 0 && (
                <div className="border-0 border-t border-solid border-outer-space-850 px-4 py-3 sm:p-5 md:p-6">
                    <Labelled label={memos.length === 1 ? 'Memo' : 'Memos'}>
                        <MemoLines memos={memos} />
                    </Labelled>
                </div>
            )}
        </Card>
    );
}

// The answer's look in 18 and 19: past a hairline, on the simulation's grain in purple.
const EXPLAIN_BODY_LOOK = [
    '[&_[data-explain-body]]:border-0 [&_[data-explain-body]]:border-t [&_[data-explain-body]]:border-solid',
    '[&_[data-explain-body]]:border-outer-space-850 [&_[data-explain-body]]:bg-[#141816]',
    '[&_[data-explain-body]]:[background-image:var(--explain-zone)]',
].join(' ');

// 18's and 19's head: one flex line set in order. The status and the time come first, a line of their own on a phone;
// then Explain it and the other buttons, as one block from the left under `md`, and from `md` at the line's right end
// with Explain it in the corner. The title takes its place by `explainTitleVariants`. The answer and the note come last, across the card. In the flex line the answer is as
// wide as the card by its width, which a flex basis would leave short of its margins.
const EXPLAIN_LINE = [
    'flex flex-wrap items-center gap-2',
    '[&_[data-explain-toggle]]:order-2 md:[&_[data-explain-toggle]]:order-4',
    '[&_[data-explain-body]]:order-6 [&_[data-explain-note]]:order-6 [&_[data-explain-note]]:basis-full',
    '[&_[data-explain-body]]:shrink-0',
].join(' ');

// The answer reaches the head's edges through the head's padding: the card's own in 18 and 19.
const EXPLAIN_BLEED = [
    '[&_[data-explain-body]]:-mx-4 [&_[data-explain-body]]:-mb-3',
    '[&_[data-explain-body]]:w-[calc(100%+2rem)]',
    'sm:[&_[data-explain-body]]:-mx-5 sm:[&_[data-explain-body]]:-mb-5',
    'sm:[&_[data-explain-body]]:w-[calc(100%+2.5rem)]',
    'md:[&_[data-explain-body]]:-mx-6 md:[&_[data-explain-body]]:-mb-6',
    'md:[&_[data-explain-body]]:w-[calc(100%+3rem)]',
].join(' ');

// 20's and 21's head pads 1px more, and a phone's the same on every side (see `quietHeadBodyVariants`).
const TINT_BLEED = [
    '[&_[data-explain-body]]:-mx-[17px] [&_[data-explain-body]]:-mb-[17px]',
    '[&_[data-explain-body]]:w-[calc(100%+34px)]',
    'sm:[&_[data-explain-body]]:-mx-[21px] sm:[&_[data-explain-body]]:-mb-[21px]',
    'sm:[&_[data-explain-body]]:w-[calc(100%+42px)]',
    'md:[&_[data-explain-body]]:-mx-[25px] md:[&_[data-explain-body]]:-mb-[25px]',
    'md:[&_[data-explain-body]]:w-[calc(100%+50px)]',
].join(' ');

// The answer's padding, the card's own, and its distance from the line above it.
const EXPLAIN_PAD = [
    '[&_[data-explain-body]]:mt-1 sm:[&_[data-explain-body]]:mt-3 md:[&_[data-explain-body]]:mt-4',
    '[&_[data-explain-body]]:px-4 [&_[data-explain-body]]:py-3',
    'sm:[&_[data-explain-body]]:p-5 md:[&_[data-explain-body]]:p-6',
].join(' ');

// 20's answer tucks its top 8px under the fill's rounded foot, so its top padding is 8px deeper. The fill must not grow
// when it opens: its foot stays where the head's own padding put it, the line's 8px gap and its bottom padding under the
// buttons (16, 20, 24px, and the 1px of the rim), so the answer starts 8px above that: 17 - 16, 21 - 16 and 25 - 16. It
// pads a phone 16px on every side, as the head over it does.
const TINT_PAD = [
    '[&_[data-explain-body]]:mt-px sm:[&_[data-explain-body]]:mt-[5px] md:[&_[data-explain-body]]:mt-[9px]',
    '[&_[data-explain-body]]:px-4 [&_[data-explain-body]]:pb-4 [&_[data-explain-body]]:pt-6',
    'sm:[&_[data-explain-body]]:px-5 sm:[&_[data-explain-body]]:pb-5 sm:[&_[data-explain-body]]:pt-7',
    'md:[&_[data-explain-body]]:px-6 md:[&_[data-explain-body]]:pb-6 md:[&_[data-explain-body]]:pt-8',
].join(' ');

const explainLineVariants = cva(EXPLAIN_LINE, {
    variants: {
        // 20 sets the answer under the fill as a card of its own in a dark Solana purple, the fill's rounded foot laid
        // over its top, the page's card under it; rounded, its rim a lighter shade of it, its words light on it.
        tint: {
            false: `${EXPLAIN_BODY_LOOK} ${EXPLAIN_PAD} ${EXPLAIN_BLEED}`,
            true: [
                TINT_PAD,
                TINT_BLEED,
                // The answer lies under the line, so the line would take the presses meant for it: the line lets them
                // through and its parts take their own.
                'pointer-events-none [&>*]:pointer-events-auto',
                '[&_[data-explain-body]]:relative [&_[data-explain-body]]:z-[-2]',
                '[&_[data-explain-body]]:rounded-lg [&_[data-explain-body]]:border [&_[data-explain-body]]:border-solid',
                '[&_[data-explain-body]]:border-[#55349a] [&_[data-explain-body]]:bg-[#2c1458]',
                '[&_[data-explain-body]]:text-[#f4efff] [&_[data-explain-body]]:[background-image:var(--explain-zone)]',
            ].join(' '),
        },
    },
});

// Where the title stands, its distances counted from its own line height, so they keep their ratio as the title grows
// (36px, 48px from `sm`): a whole line height parts the title's block from the buttons, a third of it the status from
// the title, the line's own 8px gap included. 19 sets the title under the whole line. 18 sets it over the line once the
// buttons, labelled, fit beside the status, from `md`. Narrower, where the buttons take a line of their own, 18 parts
// them: the status over the title and the buttons under it.
const explainTitleVariants = cva('flex basis-full gap-4', {
    variants: {
        line: {
            over: 'order-5 mt-7 sm:mt-10',
            under: 'order-1 mb-7 mt-1 sm:mb-10 sm:mt-2 md:-order-1 md:mt-0',
        },
        // 20: the line under the title in the fill's ink, a little quieter than the title, not the page's grey.
        tint: { false: '', true: '[&>div>p]:text-inherit [&>div>p]:opacity-80' },
    },
});

// The simulation's grain in purple, for 18's answer to take by its class.
const EXPLAIN_ZONE = { '--explain-zone': EXPLAIN_ZONE_STYLE.backgroundImage } as CSSProperties;

/** Inspect, the raw data and the receipt, at the right end of the head's line. */
function HeadButtons({ inspect, actions }: Pick<Parts, 'inspect' | 'actions'>) {
    return (
        // As 18's: under `md` the buttons take a line of their own under the status, from the left, as one block; from
        // `md`, labelled, they fit beside it, at the line's right end.
        <div className="flex w-full flex-wrap items-center gap-2 md:ml-auto md:w-auto">
            {inspect}
            {actions}
        </div>
    );
}

/**
 * 16's card, in two equal halves from `md`: the signature in full over who signed it, the slot beside that; then, past
 * a hairline (over it when the halves stack), the line under the title or the failure, the programs and Explain it, whose answer opens in
 * that column.
 */
function ColumnsCard({ programs, action, facts }: Parts) {
    const { signature, slot, from: signer } = facts;
    return (
        <Card ui="dashkit" marginBottom="none" className="grid md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3 px-4 py-3 sm:p-5 md:p-6">
                <Labelled label="Signature">
                    <span className="font-mono">{signature}</span>
                </Labelled>
                {/* Equal shares of the line; one that needs more than its share takes its own width and the other the
                    rest, and they wrap only when the two no longer fit side by side. */}
                <div className="flex flex-wrap gap-x-6 gap-y-3">
                    {signer && (
                        <div className={SHARE_SHRINKING}>
                            <Labelled label="Signed by">
                                <Address pubkey={signer} link />
                            </Labelled>
                        </div>
                    )}
                    <div className={SHARE}>
                        <Labelled label="Slot">{slot === undefined ? '—' : <Slot slot={slot} link />}</Labelled>
                    </div>
                </div>
            </div>
            <div className={cn(COLUMN_RULE, 'flex min-w-0 flex-col items-start gap-4 px-4 py-3 sm:p-5 md:p-6')}>
                {programs.length > 0 && (
                    <Labelled label="Programs">
                        <ProgramList programs={programs} look="value" />
                    </Labelled>
                )}
                {/* Explain it keeps to the foot of the column, level with the bottom of the parameters beside it. */}
                {action && <div className={cn(HERO_CALLS_TOP, 'mt-auto')}>{action}</div>}
            </div>
        </Card>
    );
}

// A share of a line: grows from nothing alike with the others, never below its own width.
const SHARE = 'min-w-max flex-[1_1_0%]';
// An address's share may go under its own width, down to a short form, as the address shortens in the middle to fit.
const SHARE_SHRINKING = 'min-w-[8.5rem] flex-[1_1_0%]';

// The second column: a hairline on its left from `md`, over it when the columns stack.
const COLUMN_RULE = 'min-w-0 border-0 border-t border-solid border-outer-space-850 md:border-l md:border-t-0';

/** The memo in a card of its own; nothing when there is none. */
function MemoCard({ memos }: { memos: string[] }) {
    if (memos.length === 0) return undefined;
    return (
        <Card ui="dashkit" marginBottom="none" className={PAD}>
            <Labelled label={memos.length === 1 ? 'Memo' : 'Memos'}>
                <MemoLines memos={memos} />
            </Labelled>
        </Card>
    );
}

/**
 * 17's parameters in a row: the signature in full on half of it, the slot and who signed it on a quarter each, hairlines
 * between them.
 */
function ParamsRow({ facts, phone = 'stack' }: Parts & { phone?: 'stack' | 'pair' }) {
    const { signature, slot, from: signer } = facts;
    return (
        <div className={paramsRowVariants({ phone })}>
            <div className={cn('col-span-full min-w-0 sm:col-span-1', PAD)}>
                <Labelled label="Signature">
                    <span className="font-mono">{signature}</span>
                </Labelled>
            </div>
            <div className={cn(ROW_CELL_RULED, PAD)}>
                <Labelled label="Slot">{slot === undefined ? '—' : <Slot slot={slot} link />}</Labelled>
            </div>
            {signer && (
                <div className={cn(ROW_CELL_RULED, PAD, phone === 'pair' && SECOND_OF_PAIR)}>
                    <Labelled label="Signed by">
                        <Address pubkey={signer} link />
                    </Labelled>
                </div>
            )}
        </div>
    );
}

// Under `sm` the cells stack, or, with `pair` (18), the slot and who signed it share a line under the signature.
const paramsRowVariants = cva('grid w-full min-w-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]', {
    variants: { phone: { pair: 'grid-cols-2', stack: '' } },
});

// Who signed it beside the slot on a phone: a hairline between them too.
const SECOND_OF_PAIR = 'border-l';

// A card's or a cell's padding, in three steps: a phone's 16px across and 12px down, a little roomier than the rows of
// Transaction details; a tablet's 20px from `sm`; a desktop's 24px from `md`.
const PAD = 'px-4 py-3 sm:p-5 md:p-6';

// The head's padding and its room between the title and the status line: 18 pads a phone's as its other rows, 16px
// across and 12px down, and keeps 36px over the status.
const quietHeadBodyVariants = cva('flex flex-col text-sm leading-5 md:gap-12', {
    variants: {
        phone: { loose: 'gap-12', tight: 'gap-9' },
        // 20's fill is a card of its own laid over the card: it covers the card's edge at the top and the sides and
        // rounds all four corners. Its rim, a lighter shade of its fill, is an inset shadow, not a border, so the answer
        // laid over its foot covers it. Laid over the card's 1px border, it pads 1px more than the card, so its words
        // stand on the vertical of the rows under it; and it pads a phone the same on every side, 16px, so its status
        // stands as far from its left edge as from its top and its buttons as far from its right as from its foot.
        tint: {
            false: 'px-4 py-3 sm:p-5 md:p-6',
            true: 'relative isolate -m-px rounded-lg p-[17px] sm:p-[21px] md:p-[25px]',
        },
    },
});

// A cell after the first: a hairline down its left, the row's full height, from `sm`; over it when the cells stack.
const ROW_CELL_RULED = 'min-w-0 border-0 border-t border-solid border-outer-space-850 sm:border-l sm:border-t-0';

/**
 * 17's card: the line under the title or the failure over the programs, and Explain it at the top right; its answer
 * opens under them, across the card.
 */
function FactsCard({ programs, action }: Parts) {
    return (
        <Card ui="dashkit" marginBottom="none" className="px-4 py-3 sm:p-5 md:p-6">
            <div className={EXPLAIN_TOP_RIGHT}>
                <div className="col-start-1 row-start-1 flex min-w-0 flex-col items-start gap-4">
                    {programs.length > 0 && (
                        <Labelled label="Programs">
                            <ProgramList programs={programs} look="value" />
                        </Labelled>
                    )}
                </div>
                {action}
            </div>
        </Card>
    );
}

const callsAndSignatureVariants = cva('grid gap-3 md:grid-cols-[minmax(0,1fr)_22rem]', {
    variants: {
        // The cards keep one height while the answer is closed; with `keep`, once it opens the signature's card stays as
        // tall as it was closed, neither growing with the answer nor shrinking to its own content.
        answer: {
            grow: '',
            keep: [
                'md:has-[[data-explain-body]]:items-start',
                'md:[&:has([data-explain-body])>:last-child]:min-h-[var(--closed-height)]',
            ].join(' '),
        },
    },
});

/**
 * Records, on the grid, how tall its last card stands while no answer is open, as `--closed-height`. Heights taken while
 * one is open are skipped: the card is then held at the recorded one.
 */
function useClosedHeight(grid: RefObject<HTMLDivElement | null>, enabled: boolean) {
    useEffect(() => {
        const element = grid.current;
        const card = element?.lastElementChild;
        if (!enabled || !element || !card) return;
        const observer = new ResizeObserver(() => {
            if (element.querySelector('[data-explain-body]')) return;
            element.style.setProperty('--closed-height', `${card.getBoundingClientRect().height}px`);
        });
        observer.observe(card);
        return () => observer.disconnect();
    }, [grid, enabled]);
}

// Explain it's toggle at the top right, its answer and note across under the rest.
const EXPLAIN_TOP_RIGHT = [
    'grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-4',
    '[&_[data-explain-toggle]]:col-start-2 [&_[data-explain-toggle]]:row-start-1',
    '[&_[data-explain-body]]:col-span-full [&_[data-explain-note]]:col-span-full',
].join(' ');

/**
 * 14's and 15's cards under the head: the programs with the calls, and the signature in full beside them from `md`. The
 * two stand as tall as each other; an opened answer grows them both, or, with `keep` (15), only its own card.
 */
function CallsAndSignature({ programs, calls, facts, answer = 'grow' }: Parts & { answer?: 'grow' | 'keep' }) {
    const grid = useRef<HTMLDivElement>(null);
    useClosedHeight(grid, answer === 'keep');
    return (
        <div ref={grid} className={callsAndSignatureVariants({ answer })}>
            <Card ui="dashkit" marginBottom="none" className="flex flex-col items-start gap-4 px-4 py-3 sm:p-5 md:p-6">
                {programs.length > 0 && (
                    <Labelled label="Programs">
                        <ProgramList programs={programs} look="value" />
                    </Labelled>
                )}
                {calls()}
            </Card>
            <Card ui="dashkit" marginBottom="none" className="flex flex-col gap-3 px-4 py-3 sm:p-5 md:p-6">
                <Labelled label="Signature">
                    <span className="font-mono">{facts.signature}</span>
                </Labelled>
            </Card>
        </div>
    );
}

/**
 * 13's plate, set as explorer2's card is: the title at the top; at the foot on the left the time over the status, with
 * how settled it is and its slot; on the right who signed it, shortened. The memo, when there is one, closes it under a
 * hairline. All in the plate's one ink, none of it greyed.
 */
function Plate({ outcome, facts, settled, room = 'tight' }: Parts & { room?: 'tight' | 'wide' }) {
    // The first account signs the transaction and pays its fee: explorer2's card names it as the one who signed.
    const { failed, blockTime, slot, from: signer, memos } = facts;
    return (
        <div className="flex flex-col rounded-lg text-sm leading-5" style={stampStyle(failed)}>
            <div className={plateBodyVariants({ room })}>
                {/* The plate's own ink: the addresses in the title read as the sentence, as the links would vanish in
                    the fill. */}
                {/* The title and the line under it as every layout sets them, in the plate's ink. */}
                <div className="flex flex-col gap-1">
                    <h1 className={titleVariants({ size: 'xl' })} style={{ color: 'inherit' }}>
                        {outcome.kind === 'failed' ? (
                            <FailureSentence cause={outcome.cause} />
                        ) : (
                            <OutcomeHeadline outcome={outcome} plain parties="apart" />
                        )}
                    </h1>
                    {outcome.kind === 'sent' && (
                        <p className="m-0 text-lg opacity-80">
                            <SentParties outcome={outcome} plain />
                        </p>
                    )}
                    {outcome.kind === 'failed' && (
                        <p className="m-0 text-lg opacity-80">
                            <FailureCost
                                cause={outcome.cause}
                                fee={facts.fee}
                                instructionCount={facts.instructionCount ?? 0}
                            />
                        </p>
                    )}
                </div>
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                    <div className="flex flex-col gap-0.5">
                        <StampTime blockTime={blockTime} ink="inherit" />
                        <StampState
                            failed={failed}
                            settled={settled}
                            after={
                                <>
                                    , <StampSlotLine slot={slot} lower />
                                </>
                            }
                        />
                    </div>
                    {signer && (
                        // On a phone it wraps under the time, so it keeps to the left edge; from `sm` it fits beside it,
                        // at the right end.
                        <div className="flex flex-col items-start gap-0.5 sm:items-end">
                            <span>Signed by</span>
                            <PlateAddress address={signer.toBase58()} />
                        </div>
                    )}
                </div>
            </div>
            {memos.length > 0 && (
                <div className="flex flex-col gap-0.5 border-0 border-t border-solid border-[rgb(255_255_255/0.2)] px-4 py-3 sm:p-5 md:p-6">
                    <span>{memos.length === 1 ? 'Memo' : 'Memos'}</span>
                    <MemoLines memos={memos} />
                </div>
            )}
        </div>
    );
}

/**
 * Who signed it, shortened as explorer2's card has it and linked to its page: in the plate's ink on the plate, as the
 * page's links on a card (`page`).
 */
function PlateAddress({ address, ink = 'plate' }: { address: string; ink?: 'plate' | 'page' }) {
    const path = useClusterPath({ pathname: `/address/${address}` });
    return (
        <Link href={path} title={address} className={plateAddressVariants({ ink })}>
            {`${address.slice(0, 4)}…${address.slice(-4)}`}
        </Link>
    );
}

// 14 and 15 leave twice 13's room between the title and the line under it.
const plateBodyVariants = cva('flex flex-col px-4 py-3 sm:p-5 md:p-6', {
    variants: { room: { tight: 'gap-5', wide: 'gap-10' } },
});

const plateAddressVariants = cva('font-mono', {
    variants: {
        ink: {
            page: '',
            plate: 'text-inherit underline decoration-[color-mix(in_srgb,currentColor_45%,transparent)] decoration-1 underline-offset-[3px] hover:text-inherit hover:decoration-current',
        },
    },
});

/** The time and the slot on the page, off the stamp: the time as it is, the slot after its name. */
function TimeAndSlot({ blockTime, slot }: { blockTime: number | undefined; slot: number | undefined }) {
    return (
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-white">
            <StampTime blockTime={blockTime} />
            <span>
                <span className="text-outer-space-300">Slot </span>
                {slot === undefined ? '—' : <Slot slot={slot} link />}
            </span>
        </span>
    );
}

/** The status alone, in a small chip of the stamp's colour. */
function StampChip({ failed, settled }: { failed: boolean; settled: string }) {
    return (
        <span className={cn(STAMP_CHIP, 'text-sm leading-5')} style={stampStyle(failed, 'flat')}>
            <StampState failed={failed} settled={settled} />
        </span>
    );
}

// --- The stamp: how it ended and how settled, the time and the slot, on the card of the result's colours. The time
// goes without a name, as a time reads as one; the slot's name stands before it, on its line.

function StampState({ failed, settled, after }: { failed: boolean; settled?: string; after?: ReactNode }) {
    return (
        <span className="flex items-center gap-1.5">
            <X2Icon name={failed ? 'failed' : 'landed'} size={16} />
            <span>
                {failed ? 'Failed' : 'Success'}
                {settled && `, ${settled}`}
                {after}
            </span>
        </span>
    );
}

/** The slot with its name before it on the same line; `lower` when it follows the status in its sentence. */
function StampSlotLine({ slot, lower = false }: { slot: number | undefined; lower?: boolean }) {
    return (
        <span>
            {lower ? 'slot ' : 'Slot '}
            <StampSlot slot={slot} />
        </span>
    );
}

/** The time; `inherit` on the stamp's fill, where the label and its chevron take the stamp's ink. */
function StampTime({ blockTime, ink = 'page' }: { blockTime: number | undefined; ink?: 'page' | 'inherit' }) {
    return blockTime === undefined ? 'Unavailable' : <Timestamp unixTimestamp={blockTime} ink={ink} />;
}

/** The slot, linked to its block in the stamp's ink rather than the page's link green, which the fill would swallow. */
function StampSlot({ slot }: { slot: number | undefined }) {
    const path = useClusterPath({ pathname: `/block/${slot ?? ''}` });
    if (slot === undefined) return '—';
    return (
        <Link href={path} className="font-mono text-inherit underline-offset-2 hover:underline">
            {slot.toLocaleString('en-US')}
        </Link>
    );
}

// A near-flat fill: the card of the result's middle colour, a shade lighter at the top, so the ink holds over all of it.
const STAMP_FILL: Record<'failed' | 'success', CSSProperties> = {
    failed: { background: 'linear-gradient(180deg, #8a1b2b 0%, #7a1024 100%)', color: '#fff1e8' },
    success: { background: 'linear-gradient(180deg, #0f7a5a 0%, #0b6b50 100%)', color: '#f0fff6' },
};

// A chip is flat: on a dark card a gradient's darker foot reads as a dark rim.
// 20's fill: Solana's bright green, and the bright red of a failure, in a near-black ink: 10.3:1 and 6.9:1, where white
// would hold only 1.9:1 and 2.8:1 (WCAG asks 4.5:1). The rim is the fill a third of the way to white.
// 21's rim is a hairline in a dimmed shade of that fill's colour, as the answer's purple rim is of the brand purple, on
// a dark shade of it in the answer's grain, which hides the answer's top under its foot.
type HeadTint = false | 'fill' | 'rim';
// 21's buttons keep the page's grey rim with a hint of the head's colour in it, by `--head-rim`.
const HEAD_RIM: Record<'failed' | 'success', CSSProperties> = {
    failed: { '--head-rim': 'color-mix(in srgb, #f87171 15%, #525252)' } as CSSProperties,
    success: { '--head-rim': 'color-mix(in srgb, #1dd79b 15%, #525252)' } as CSSProperties,
};
const TINT_LOOK: Record<'fill' | 'rim', Record<'failed' | 'success', CSSProperties>> = {
    fill: {
        failed: { background: '#f87171', boxShadow: 'inset 0 0 0 1px #faa0a0' },
        success: { background: '#1dd79b', boxShadow: 'inset 0 0 0 1px #68e4bc' },
    },
    rim: {
        failed: { ...HEAD_ZONE_STYLE.failed, boxShadow: 'inset 0 0 0 1px #8f3d3d' },
        success: { ...HEAD_ZONE_STYLE.success, boxShadow: 'inset 0 0 0 1px #2e6b57' },
    },
};
const TINT_INK = '#0c100e';
const TINT_LAYER = 'pointer-events-none absolute inset-x-0 top-0 z-[-1] h-[var(--fill-height,100%)] rounded-lg';

/**
 * REVIEW(HOO-1701): 20's fill ends 8px into its answer: this keeps `--fill-height` on the head's body, from its top to
 * there, unset with the answer closed, when the fill takes the whole head.
 */
function useAnswerDepth(ref: RefObject<HTMLDivElement | null>, on: boolean) {
    useEffect(() => {
        const body = ref.current;
        if (!on || !body) return;
        const measure = () => {
            const answer = body.querySelector('[data-explain-body]');
            // While the answer slides, a clip hides its top: what shows starts that far below its top.
            const clip = answer ? getComputedStyle(answer).clipPath : 'none';
            const hidden = clip.startsWith('inset(') ? parseFloat(clip.slice('inset('.length)) || 0 : 0;
            // Counted from the top, which stays put while the answer slides, so the fill holds still.
            if (!answer) {
                body.style.removeProperty('--fill-height');
                return;
            }
            const shows = answer.getBoundingClientRect().top + hidden;
            body.style.setProperty('--fill-height', `${shows - body.getBoundingClientRect().top + 8}px`);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(body);
        return () => observer.disconnect();
    }, [ref, on]);
}

const STAMP_FLAT: Record<'failed' | 'success', CSSProperties> = {
    failed: { background: '#821628', color: '#fff1e8' },
    success: { background: '#0d7255', color: '#f0fff6' },
};

function stampStyle(failed: boolean, fill: 'gradient' | 'flat' = 'gradient'): CSSProperties {
    return (fill === 'flat' ? STAMP_FLAT : STAMP_FILL)[failed ? 'failed' : 'success'];
}

// The status chip stands as tall as the buttons beside it (`sm`, 28px) and rounds as they do.
const STAMP_CHIP = 'inline-flex h-7 items-center rounded px-2.5';

// One face, one size, one weight and one ink in the stamp: nothing on the fill is greyed.

// --- Shared pieces.

function Words({ title, lede }: { title: ReactNode; lede: ReactNode }) {
    return (
        <div className="flex flex-col gap-2">
            {title}
            {lede}
        </div>
    );
}

function Programs({ programs, size }: { programs: InvokedProgram[]; size?: 'sm' | 'lg' }) {
    return programs.length > 0 ? <ProgramList programs={programs} {...(size && { size })} /> : undefined;
}

/**
 * 1's grid of cells under a hairline: the signature, the widest, then the rest in one row, the memo across the foot.
 * With the time and the slot (1), the row forms from `md` and the cells stack under it; with who paid alone beside the
 * signature (the stamp's layouts), from `sm`.
 */
function ParamGrid({ params }: { params: Param[] }) {
    const memo = params.find(param => param.key === 'memo');
    const cells = params.filter(param => param.key !== 'memo');
    const columns = cells.length > 3 ? 'four' : cells.length === 3 ? 'three' : 'two';
    return (
        <div className={paramGridVariants({ columns })}>
            {cells.map((param, index) => (
                <Cell key={param.key} label={param.label} className={index > 0 ? ruleVariants({ columns }) : undefined}>
                    {param.value}
                </Cell>
            ))}
            {memo && (
                <Cell label={memo.label} className="col-span-full">
                    {memo.value}
                </Cell>
            )}
        </div>
    );
}

const paramGridVariants = cva('grid', {
    variants: {
        columns: {
            four: 'md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]',
            three: 'md:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))]',
            two: 'sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
        },
    },
});
const ruleVariants = cva('', {
    variants: { columns: { four: 'md:border-l', three: 'md:border-l', two: 'sm:border-l' } },
});

/** 2's strip with no light: the signature and who paid in a row under a hairline, then the memo. */
function ParamStrip({ params }: { params: Param[] }) {
    const memo = params.find(param => param.key === 'memo');
    const strip = params.filter(param => param.key !== 'memo');
    return (
        <div className="flex flex-col gap-4 border-0 border-t border-solid border-outer-space-800 pt-5">
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                {strip.map(param => (
                    <Labelled key={param.key} label={param.label}>
                        {param.value}
                    </Labelled>
                ))}
            </div>
            {memo && <Labelled label={memo.label}>{memo.value}</Labelled>}
        </div>
    );
}

/** A parameter's name, quiet, over its value, both in the one size of the block's text. */
function Labelled({
    label,
    className,
    children,
}: {
    label: string;
    className?: string | undefined;
    children: ReactNode;
}) {
    return (
        <div className={cn('flex min-w-0 flex-col gap-0.5', className)}>
            <span className="text-sm leading-5 text-outer-space-300">{label}</span>
            <span className="min-w-0 text-sm leading-5 text-white [overflow-wrap:anywhere]">{children}</span>
        </div>
    );
}

/** A cell of the grid sheet, with a hairline over it. */
function Cell({ label, className, children }: { label: string; className?: string | undefined; children: ReactNode }) {
    return (
        <div
            className={cn('border-0 border-t border-solid border-outer-space-850 px-4 py-3 sm:px-5 md:px-6', className)}
        >
            <Labelled label={label}>{children}</Labelled>
        </div>
    );
}

/** Layout 10's light, past the page's column to both edges of the window and up to the navigation bar. */
function HeroLight({ failed }: { failed: boolean }) {
    return (
        <div
            aria-hidden
            className="pointer-events-none absolute -top-3 left-1/2 -z-10 h-[37rem] w-screen -translate-x-1/2 lg:-top-5"
            style={{ background: heroCss(failed ? FAILED : SUCCESS) }}
        />
    );
}
