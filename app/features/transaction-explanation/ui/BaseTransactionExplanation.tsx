import { Button } from '@components/shared/ui/button';
import { cn } from '@components/shared/utils';
import { useTokenInfos } from '@entities/token-info';
import { useCluster } from '@providers/cluster';
import { useClusterPath } from '@utils/url';
import { cva } from 'class-variance-authority';
import Link from 'next/link';
import React, { type CSSProperties, type ReactNode, useId, useMemo } from 'react';
import { ChevronDown, ChevronUp, Zap } from 'react-feather';

import getInstructionCardScrollAnchorId from '@/app/utils/get-instruction-card-scroll-anchor-id';

import type { ExplanationResult, UnavailableReason } from '../api/fetch-explanation';
import { type Explanation, type Segment, SOL_UNIT } from '../model/explanation';
import { PixelLoader } from './PixelLoader';

export type ExplanationCardState =
    { status: 'idle' } | { status: 'waiting' } | { status: 'loading' } | ExplanationResult;

type Props = {
    state: ExplanationCardState;
    /** The count of top-level instructions, shown while the model reads them. */
    instructionCount: number | undefined;
    onExplain: () => void;
    /** Folds the answer away and brings the Explain button back. */
    onCollapse: () => void;
    /** Shown under the answer or the failure. */
    children?: ReactNode;
    /**
     * REVIEW(HOO-1701): `disclosure` is for the framed current header; keep one layout before the external PR.
     * `inline` puts the answer in the programs' place. `disclosure` keeps one toggle (Explain, then Collapse) beside
     * a labelled programs block and puts the answer in that block's place, under an Explanation label. The toggle,
     * the answer and the note of a waiting transaction come as siblings for the parent's grid, marked
     * `data-explain-toggle`, `data-explain-body` and `data-explain-note`.
     */
    layout?: 'inline' | 'disclosure' | undefined;
    /**
     * REVIEW(HOO-1701): how the disclosure's Explanation label is set, as the programs label it replaces: `caps` in
     * small capitals, `sentence` in sentence case, as explorer2 Pro's labels are. `none` leaves it out, as layout 13 does:
     * the toggle beside the answer already reads Explanation.
     */
    label?: 'caps' | 'sentence' | 'none' | undefined;
    /**
     * REVIEW(HOO-1701): how the disclosure's answer is set. `x2` is explorer2's type: one quiet label line, the headline
     * as a statement, the steps numbered by their instructions in a column of their own, addresses in the text's ink.
     */
    look?: 'default' | 'x2' | undefined;
    /**
     * REVIEW(HOO-1701): where an `x2` answer stands. `programs` takes the programs' place beside the toggle. `failure` is
     * inside a failure's own block: a hairline parts it from the failure's words, and its failure line is left out,
     * since the block says it. `hero` is layout 10's hero, which says a failure itself, so the line is left out there too.
     */
    place?: 'programs' | 'failure' | 'hero' | undefined;
    /** REVIEW(HOO-1701): the instruction the transaction failed at, counted from 1, whose step an `x2` answer marks. */
    failedInstruction?: number | undefined;
    /**
     * REVIEW(HOO-1701): an answer is kept while it is folded away, so the toggle offers it back as Explanation with a
     * chevron, the way Collapse folds it, instead of asking to explain again.
     */
    answered?: boolean | undefined;
    /**
     * REVIEW(HOO-1701): `accent` makes Explain the page's call to action, "Explain it", as layout 10's hero has it;
     * `details` is that button as "Explain details", for layout 11's hero, which leaves out the programs it would explain;
     * `violet` is `accent` in Solana's brand purple, for layout 13.18.
     */
    toggle?: 'outline' | 'accent' | 'details' | 'violet' | undefined;
    /**
     * REVIEW(HOO-1701): `violet` sets Explain in Solana's brand purple whatever `toggle` says it reads, its answer's greys
     * leaning to the purple and its pixels too, as layout 7 (13.18) has it.
     */
    tint?: 'default' | 'violet' | undefined;
    /** REVIEW(HOO-1701): each instruction's program, shortly named, which an `x2` answer writes beside its steps' numbers. */
    programNames?: string[] | undefined;
    /**
     * REVIEW(HOO-1701): what the disclosure shows while the model writes. `reading` is the Explanation label over how
     * many instructions it reads; `pixels` is one line, a field of blinking pixels and "Explaining…", for layout 13.
     */
    loading?: 'reading' | 'pixels' | undefined;
    /**
     * REVIEW(HOO-1701): where an answer says it is AI-generated: `label` after the Explanation label, `foot` under the
     * answer in small grey type, out of the way of what it says (layout 13).
     */
    source?: 'label' | 'foot' | undefined;
    /**
     * REVIEW(HOO-1701): how an `x2` answer marks its links: `hover` underlines one under the pointer only; `underlined`
     * keeps a 1px underline under each, half seen, as layout 13.14's sentences on a fill mark theirs.
     */
    links?: 'hover' | 'underlined' | undefined;
};

const REASON_TEXT: Record<UnavailableReason, string> = {
    error: 'The explanation did not load.',
    outdated: 'This page is out of date. Reload the page to explain this transaction.',
    paused: 'Explanations are paused. Try again later.',
    'rate-limited': 'Too many requests. Try again in a minute.',
    refused: 'The Explorer could not verify this browser, so it cannot explain the transaction.',
    rejected: 'The Explorer could not explain this transaction.',
    'too-large': 'This transaction is too large to explain.',
};

/**
 * Before a press it is the Explain button alone, after the programs in the transaction page header. The answer, its
 * loading state and its failure take the place of the programs line as plain text under an `Explanation` title, with
 * no card around them; a Collapse button after them brings the programs and the Explain button back.
 */
export function BaseTransactionExplanation(props: Props) {
    if (props.layout === 'disclosure') return <DisclosureExplanation {...props} />;
    return <InlineExplanation {...props} />;
}

function InlineExplanation({
    state,
    instructionCount,
    onExplain,
    onCollapse,
    children,
    answered = false,
    tint = 'default',
    loading = 'reading',
}: Props) {
    if (state.status === 'idle') {
        return answered ? (
            <ExplainButton label="Explanation" icon="chevron" tint={tint} onClick={onExplain} />
        ) : (
            <ExplainButton label="Explain" tint={tint} onClick={onExplain} />
        );
    }
    if (state.status === 'waiting') {
        return (
            <span className="flex flex-wrap items-center gap-2">
                <ExplainButton label="Explain" tint={tint} disabled onClick={onExplain} />
                <span className="text-sm text-outer-space-300">
                    The Explorer can explain this transaction when it is finalized.
                </span>
            </span>
        );
    }
    if (state.status === 'loading') {
        return (
            // While the model reads, its progress stands where the Explanation title will be.
            <section aria-label="Explanation" aria-live="polite">
                {loading === 'pixels' ? (
                    <span className={`flex items-center gap-3 text-sm leading-5 ${QUIET_INK}`}>
                        <PixelLoader tone={tint === 'violet' ? 'violet' : 'accent'} />
                        Explaining…
                    </span>
                ) : (
                    <span className={TITLE_LINE}>{readingText(instructionCount)}</span>
                )}
            </section>
        );
    }

    return (
        <section aria-label="Explanation" aria-live="polite" className="flex flex-col gap-3">
            {/* The note on where the answer comes from follows the title on its line. */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <SectionTitle />
                {state.status === 'ready' && (
                    <span className="text-sm text-outer-space-300">AI-generated from on-chain data.</span>
                )}
            </div>
            <AnswerOrReason state={state} />
            {children}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Button type="button" variant="outline" size="sm" onClick={onCollapse}>
                    <ChevronUp size={14} aria-hidden />
                    Collapse
                </Button>
                {state.status === 'unavailable' && state.reason === 'error' && (
                    <ExplainButton label="Retry" onClick={onExplain} />
                )}
            </div>
        </section>
    );
}

// The toggle never leaves its place: Explain before a press, Explanation once pressed, its chevron up while the answer
// is open, loading or failed, and down once it is folded away.
function DisclosureExplanation({
    state,
    instructionCount,
    onExplain,
    onCollapse,
    children,
    label = 'caps',
    look = 'default',
    place = 'programs',
    failedInstruction,
    programNames,
    toggle = 'outline',
    tint = 'default',
    answered = false,
    loading = 'reading',
    source = 'label',
    links = 'hover',
}: Props) {
    const bodyId = useId();
    const violet = toggle === 'violet' || tint === 'violet';
    const pixels = state.status === 'loading' && loading === 'pixels';
    const isOpen = state.status !== 'idle' && state.status !== 'waiting';
    const accent = toggle !== 'outline';
    // Open or folded, an answer's toggle reads Explanation; only its chevron says which way it goes.
    const face = isOpen ? 'collapse' : answered ? 'answer' : 'explain';
    return (
        <div className="contents">
            <Button
                type="button"
                // The accent toggle stays green whatever it says, so the answer keeps one button.
                variant={violet ? 'violet' : accent ? 'accent' : 'outline'}
                size="sm"
                aria-expanded={isOpen}
                aria-controls={isOpen ? bodyId : undefined}
                disabled={state.status === 'waiting'}
                onClick={isOpen ? onCollapse : onExplain}
                data-explain-toggle
            >
                {face === 'explain' && <Zap size={14} aria-hidden />}
                {/* Both labels share one cell, so the button keeps one width and the programs beside it never reflow. */}
                <span className="grid">
                    <span
                        className={toggleLabelVariants({ shown: face === 'explain' })}
                        aria-hidden={face !== 'explain'}
                    >
                        {explainLabel(toggle)}
                    </span>
                    <span
                        className={toggleLabelVariants({ shown: face !== 'explain' })}
                        aria-hidden={face === 'explain'}
                    >
                        Explanation
                    </span>
                </span>
                {/* A disclosure's chevron trails its label. */}
                {face === 'collapse' && <ChevronUp size={14} aria-hidden />}
                {face === 'answer' && <ChevronDown size={14} aria-hidden />}
            </Button>
            {state.status === 'waiting' && (
                <span className="text-sm text-outer-space-300" data-explain-note>
                    The Explorer can explain this transaction when it is finalized.
                </span>
            )}
            {isOpen && (
                <section
                    id={bodyId}
                    aria-label="Explanation"
                    aria-live="polite"
                    className={answerVariants({ look, place })}
                    // REVIEW(HOO-1701): marks the one line of pixels, so a block can centre it as it centres Explain.
                    data-explain-loading={pixels || undefined}
                    // Only 13.18's answer stands on purple, so only its greys take the purple's hue (see QUIET_INK).
                    style={toggle === 'violet' ? VIOLET_INK : undefined}
                    data-explain-body
                >
                    {/* Labelled as the programs it replaces, so the label row keeps its place. */}
                    {pixels ? (
                        // One line while it writes: the label comes with the answer.
                        <span className={`flex items-center gap-3 text-sm leading-5 ${QUIET_INK}`}>
                            <PixelLoader tone={violet ? 'violet' : 'accent'} />
                            Explaining…
                        </span>
                    ) : label === 'none' ? undefined : look === 'x2' ? (
                        <h2 className={QUIET}>
                            Explanation
                            {state.status === 'ready' && source === 'label' && ' · AI-generated from on-chain data'}
                        </h2>
                    ) : (
                        <div className="flex flex-wrap items-baseline gap-x-3">
                            <h2 className={headingVariants({ label })}>Explanation</h2>
                            {state.status === 'ready' && source === 'label' && (
                                <span className="text-xs text-outer-space-300">AI-generated from on-chain data.</span>
                            )}
                        </div>
                    )}
                    {pixels ? undefined : state.status === 'loading' ? (
                        // While the model reads, its progress stands where the programs were.
                        <span className={look === 'x2' ? QUIET : 'text-sm text-outer-space-300'}>
                            {readingText(instructionCount)}
                        </span>
                    ) : (
                        <>
                            <div className={look === 'x2' ? '' : 'mt-1'}>
                                <AnswerOrReason
                                    state={state}
                                    look={look}
                                    links={links}
                                    failedInstruction={failedInstruction}
                                    programNames={programNames}
                                    showsFailure={place === 'programs'}
                                />
                            </div>
                            {children}
                            {state.status === 'unavailable' && state.reason === 'error' && (
                                <div>
                                    <ExplainButton label="Retry" onClick={onExplain} />
                                </div>
                            )}
                            {state.status === 'ready' && source === 'foot' && (
                                <p className={`m-0 text-xs leading-4 ${QUIETER_INK}`}>
                                    AI-generated from on-chain data.
                                </p>
                            )}
                        </>
                    )}
                </section>
            )}
        </div>
    );
}

// explorer2's parts of a card: the label in the quiet 14/20, the rest set apart by 12px; in a failure's block, a
// hairline over the answer. The label: explorer2's `label`.
const answerVariants = cva('flex min-w-0 flex-col', {
    compoundVariants: [
        { class: 'border-0 border-t border-solid border-outer-space-800 pt-4', look: 'x2', place: 'failure' },
    ],
    variants: {
        look: { default: 'gap-1', x2: 'gap-3' },
        place: { failure: '', hero: '', programs: '' },
    },
});
const QUIET = 'm-0 text-sm font-normal leading-5 text-outer-space-300';
// REVIEW(HOO-1701): the answer's greys, the page's own unless the answer sets its hue: the page's greys lean to its
// green, and a violet answer's lean to its purple, at the same lightness.
// REVIEW(HOO-1701): a link in the text's ink, marked by a 1px underline half seen, full on hover, as layout 13.14's are.
const UNDERLINED =
    'text-inherit underline decoration-[color-mix(in_srgb,currentColor_45%,transparent)] decoration-1 underline-offset-[3px] hover:text-inherit hover:decoration-current';
const QUIET_INK = 'text-[color:var(--explain-quiet,theme(colors.outer-space.300))]';
const QUIETER_INK = 'text-[color:var(--explain-quieter,theme(colors.outer-space.400))]';
const VIOLET_INK = {
    '--explain-quiet': 'oklch(70.297% 0.04 300)',
    '--explain-quieter': 'oklch(63.845% 0.045 300)',
} as CSSProperties;

const headingVariants = cva('m-0 font-normal text-outer-space-300', {
    variants: { label: { caps: 'text-xs uppercase', none: 'hidden', sentence: 'text-[0.8125rem] leading-5' } },
});

const toggleLabelVariants = cva('[grid-area:1/1]', { variants: { shown: { false: 'invisible', true: '' } } });

function AnswerOrReason({
    state,
    look = 'default',
    links = 'hover',
    failedInstruction,
    programNames,
    showsFailure = true,
}: {
    state: ExplanationResult;
    look?: 'default' | 'x2';
    links?: 'hover' | 'underlined';
    failedInstruction?: number | undefined;
    programNames?: string[] | undefined;
    showsFailure?: boolean;
}) {
    if (state.status === 'ready') {
        return look === 'x2' ? (
            <X2ExplanationText
                explanation={state.explanation}
                links={links}
                failedInstruction={failedInstruction}
                programNames={programNames}
                showsFailure={showsFailure}
            />
        ) : (
            <ExplanationText explanation={state.explanation} />
        );
    }
    return (
        <span className={look === 'x2' ? 'text-[0.9375rem] leading-6 text-white' : 'text-white'}>
            {REASON_TEXT[state.reason]}
        </span>
    );
}

function readingText(instructionCount: number | undefined): string {
    if (instructionCount === undefined) return 'Reading the transaction…';
    return `Reading ${instructionCount} instruction${instructionCount === 1 ? '' : 's'}…`;
}

function SectionTitle() {
    return <h2 className={`m-0 font-normal ${TITLE_LINE}`}>Explanation</h2>;
}

// Set as the programs line it replaces: the same size, colour and height, so the line keeps its place. The grey is
// the one of the labels in the Summary card.
const TITLE_LINE = 'flex min-h-7 items-center text-sm text-outer-space-300';

// A button, not a link: a crawler that follows every href must not start a model call.
function ExplainButton({
    label,
    icon = 'zap',
    tint = 'default',
    disabled,
    onClick,
}: {
    label: string;
    tint?: 'default' | 'violet';
    /** `chevron` offers back an answer folded away. */
    icon?: 'zap' | 'chevron';
    disabled?: boolean;
    onClick: () => void;
}) {
    return (
        <Button
            type="button"
            variant={tint === 'violet' ? 'violet' : 'outline'}
            size="sm"
            disabled={disabled}
            onClick={onClick}
        >
            {icon === 'zap' && <Zap size={14} aria-hidden />}
            {label}
            {icon === 'chevron' && <ChevronDown size={14} aria-hidden />}
        </Button>
    );
}

// The answer's parts sit closer to each other than the answer sits to its title, so they read as one block.
function ExplanationText({ explanation: { failure, headline, note, steps } }: { explanation: Explanation }) {
    return (
        <div className="flex flex-col gap-2">
            <div className="text-lg text-white">
                <Segments segments={headline} />
            </div>
            {failure && (
                <div className="text-red-400">
                    <Segments segments={failure} />
                </div>
            )}
            {steps.length > 0 && (
                <ul className="m-0 flex list-disc flex-col gap-1 pl-4">
                    {steps.map((step, index) => (
                        // The steps of one answer never reorder, and two steps can hold the same text.
                        <li key={index}>
                            <Segments segments={step.segments} />{' '}
                            {step.instructions.map(number => (
                                <a
                                    key={number}
                                    className="ml-1"
                                    href={`#${getInstructionCardScrollAnchorId([number])}`}
                                >
                                    #{number}
                                </a>
                            ))}
                        </li>
                    ))}
                </ul>
            )}
            {note && (
                <p className={`m-0 text-sm ${QUIET_INK}`}>
                    <Segments segments={note} />
                </p>
            )}
        </div>
    );
}

/**
 * explorer2's way with a story under a statement: the headline in 16/24 medium, set 8px over what explains it; the steps
 * in 15/24, each led by its instructions in a quiet mono column ("2–4" for a run), so the numbers line up and the
 * sentences start at one edge. A failure reads in red under the headline, and the step it happened at is marked red.
 */
function X2ExplanationText({
    explanation: { failure, headline, note, steps },
    failedInstruction,
    programNames,
    showsFailure,
    links,
}: {
    explanation: Explanation;
    links: 'hover' | 'underlined';
    failedInstruction: number | undefined;
    programNames: string[] | undefined;
    showsFailure: boolean;
}) {
    return (
        <div className="flex flex-col gap-2">
            <p className="m-0 text-base font-medium leading-6 text-white [text-wrap:pretty]">
                <Segments segments={headline} look="x2" links={links} />
            </p>
            {showsFailure && failure && (
                <p className="m-0 text-[0.9375rem] leading-6 text-red-400 [text-wrap:pretty]">
                    <Segments segments={failure} look="x2" links={links} />
                </p>
            )}
            {steps.length > 0 && (
                <ol className="m-0 grid list-none grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 p-0 text-[0.9375rem] leading-6">
                    {steps.map((step, index) => {
                        const failed = failedInstruction !== undefined && step.instructions.includes(failedInstruction);
                        return (
                            // The steps of one answer never reorder, and two steps can hold the same text.
                            <li key={index} className="contents" aria-current={failed ? 'step' : undefined}>
                                <span className={stepNumberVariants({ failed })}>
                                    {toRanges(step.instructions).map(([first, last], at) => (
                                        <React.Fragment key={first}>
                                            {at > 0 && ', '}
                                            {/* A number and its program's short name stay on one line, one step one
                                                row; the names are short enough for the column to stay narrow. */}
                                            <span className="whitespace-nowrap">
                                                <a
                                                    className={numberLinkVariants({ links })}
                                                    href={`#${getInstructionCardScrollAnchorId([first])}`}
                                                    aria-label={
                                                        first === last
                                                            ? `Instruction ${first}`
                                                            : `Instructions ${first} to ${last}`
                                                    }
                                                >
                                                    {first === last ? first : `${first}–${last}`}
                                                </a>
                                                {programsOf(programNames, first, last) && (
                                                    <span className="ml-1.5">
                                                        {programsOf(programNames, first, last)}
                                                    </span>
                                                )}
                                            </span>
                                        </React.Fragment>
                                    ))}
                                </span>
                                <span className={stepTextVariants({ failed })}>
                                    <Segments segments={step.segments} look="x2" links={links} />
                                    {failed && <span className="sr-only"> (the transaction failed here)</span>}
                                </span>
                            </li>
                        );
                    })}
                </ol>
            )}
            {note && (
                <p className={`m-0 text-sm leading-5 ${QUIET_INK} [text-wrap:pretty]`}>
                    <Segments segments={note} look="x2" links={links} />
                </p>
            )}
        </div>
    );
}

// The step the transaction stopped at stands in the red failures are written in (red-400), its number and its words.
const stepNumberVariants = cva('font-mono text-sm leading-6 tabular-nums', {
    variants: { failed: { false: QUIET_INK, true: 'font-medium text-red-400' } },
});
const numberLinkVariants = cva('', {
    variants: { links: { hover: 'text-inherit no-underline hover:underline', underlined: UNDERLINED } },
});
const stepTextVariants = cva('[text-wrap:pretty]', {
    variants: { failed: { false: 'text-white', true: 'text-red-400' } },
});

// The program of instructions first to last: "Compute" for 1–2, and "System +1" for a run of two programs, so the
// column stays as narrow as one name.
function programsOf(programNames: string[] | undefined, first: number, last: number): string | undefined {
    if (!programNames) return undefined;
    const [name, ...others] = new Set(programNames.slice(first - 1, last).filter(Boolean));
    if (!name) return undefined;
    return others.length > 0 ? `${name} +${others.length}` : name;
}

// Runs of consecutive instruction numbers, as [first, last]: 2, 3, 4 and 7 read "2–4, 7", so the column stays narrow.
function toRanges(numbers: number[]): [number, number][] {
    const ranges: [number, number][] = [];
    for (const number of numbers) {
        const last = ranges.at(-1);
        if (last && number === last[1] + 1) last[1] = number;
        else ranges.push([number, number]);
    }
    return ranges;
}

function Segments({
    segments,
    look = 'default',
    links = 'hover',
}: {
    segments: Segment[];
    look?: 'default' | 'x2';
    links?: 'hover' | 'underlined';
}) {
    return segments.map((segment, index) => {
        // The segments of one sentence never reorder, and two segments can hold the same value.
        if (segment.type === 'text') {
            const next = segments[index + 1];
            return <span key={index}>{next?.type === 'address' ? tieLastWord(segment.text) : segment.text}</span>;
        }
        if (segment.type === 'address')
            return <InlineAddress key={index} address={segment.address} look={look} links={links} />;
        const { amount } = segment;
        return (
            <span key={index}>
                {amount.amount}
                {NBSP}
                {amount.asset === 'sol' ? (
                    SOL_UNIT
                ) : (
                    <InlineAddress address={amount.mint} fetchTokenLabelInfo look={look} links={links} />
                )}
            </span>
        );
    });
}

// Ties an amount to its asset and the word before an address to it ("to B2v6…Gy1M"), so a line breaks between
// phrases, not inside one.
const NBSP = '\u00A0';

function tieLastWord(text: string): string {
    return text.endsWith(' ') ? `${text.slice(0, -1)}${NBSP}` : text;
}

function InlineAddress({
    address,
    fetchTokenLabelInfo,
    look = 'default',
    links = 'hover',
}: {
    address: string;
    fetchTokenLabelInfo?: boolean;
    look?: 'default' | 'x2';
    links?: 'hover' | 'underlined';
}) {
    const path = useClusterPath({ pathname: `/address/${address}` });
    const label = useTokenLabel(address, fetchTokenLabelInfo === true);
    if (label) {
        return (
            <Link href={path} className={addressVariants({ links, look })}>
                {label}
            </Link>
        );
    }
    return (
        <Link
            href={path}
            className={cn(addressVariants({ links, look }), 'whitespace-nowrap font-mono')}
            title={address}
        >
            {address.slice(0, 4)}…{address.slice(-4)}
        </Link>
    );
}

// explorer2 sets an address in a sentence in the text's own ink, marked by its face and an underline on hover; layout 13
// keeps the underline, half seen.
const addressVariants = cva('', {
    compoundVariants: [
        { class: 'text-inherit no-underline underline-offset-4 hover:underline', links: 'hover', look: 'x2' },
        { class: UNDERLINED, links: 'underlined', look: 'x2' },
    ],
    variants: { links: { hover: '', underlined: '' }, look: { default: '', x2: '' } },
});

// A token's symbol, or its name when it has none; read only for a mint, so an account costs no lookup.
function useTokenLabel(mint: string, enabled: boolean): string | undefined {
    const { cluster, genesisHash } = useCluster();
    const mints = useMemo(() => (enabled ? [mint] : []), [enabled, mint]);
    const info = useTokenInfos({ cluster, genesisHash, includeOnChainFallback: true, mints }).tokenInfos.get(mint);
    return info?.symbol || info?.name || undefined;
}

function explainLabel(toggle: 'outline' | 'accent' | 'details' | 'violet'): string {
    if (toggle === 'details') return 'Explain details';
    return toggle === 'outline' ? 'Explain' : 'Explain it';
}
