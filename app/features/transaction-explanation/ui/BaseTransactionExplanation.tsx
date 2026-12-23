import { Button } from '@components/shared/ui/button';
import { cn } from '@components/shared/utils';
import { useTokenInfos } from '@entities/token-info';
import { useCluster } from '@providers/cluster';
import { useClusterPath } from '@utils/url';
import { cva } from 'class-variance-authority';
import Link from 'next/link';
import React, { type CSSProperties, type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef } from 'react';
import { ChevronDown, ChevronUp, List } from 'react-feather';

import getInstructionCardScrollAnchorId from '@/app/utils/get-instruction-card-scroll-anchor-id';

import type { ExplanationResult, UnavailableReason } from '../api/fetch-explanation';
import { type Explanation, type Segment, SOL_UNIT } from '../model/explanation';
import { PixelLoader } from './PixelLoader';
import { PixelText } from './PixelText';
import { SkeletonText } from './SkeletonText';
import { SparkleIcon } from './SparkleIcon';

export type ExplanationCardState =
    { status: 'idle' } | { status: 'waiting' } | { status: 'loading' } | ExplanationResult;

export type ExplanationView = 'intents' | 'explanation';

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
    layout?: 'inline' | 'disclosure' | 'intents' | undefined;
    /**
     * REVIEW(HOO-1701): the `intents` layout. Its toggle opens `intents`, what the programs say each instruction does,
     * with Explain it inside. Once asked, the answer and the intents share the block and `view` says which one shows.
     * `canExplain` off leaves the intents alone, where the Explorer cannot explain.
     */
    intents?: ReactNode;
    /**
     * REVIEW(HOO-1701): the two motions compared from the design menu. `letters` off turns the intents into a skeleton while
     * the model writes; `wave` picks how the ground comes: a smooth wave, one built of pixels, or no
     * wave: it fades in, its specks many and restless until the answer comes.
     */
    letters?: boolean | undefined;
    wave?: 'smooth' | 'pixels' | 'noise' | undefined;
    open?: boolean | undefined;
    view?: ExplanationView | undefined;
    canExplain?: boolean | undefined;
    onToggle?: (() => void) | undefined;
    onView?: ((view: ExplanationView) => void) | undefined;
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
     * leaning to the purple and its pixels too, as layout 7 (13.18) has it. `ringed-violet` rims the button in a lighter purple
     * for layout 8's bright head.
     */
    tint?: 'default' | 'violet' | 'ringed-violet' | undefined;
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
    if (props.layout === 'intents') return <IntentsDisclosure {...props} />;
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
                        <PixelLoader tone={tint === 'default' ? 'accent' : 'violet'} />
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
    const section = useRef<HTMLElement>(null);
    // The answer slides out, grows as it fills and slides back in.
    useSlidingAnswer(section, state.status !== 'idle' && state.status !== 'waiting');
    const collapse = () => {
        const shut = section.current ? slideAnswer(section.current, 'in') : undefined;
        if (!shut) return onCollapse();
        shut.finished.then(onCollapse, onCollapse);
    };
    const violet = toggle === 'violet' || tint !== 'default';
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
                variant={tint === 'ringed-violet' ? 'violet-ring' : violet ? 'violet' : accent ? 'accent' : 'outline'}
                size="sm"
                aria-expanded={isOpen}
                aria-controls={isOpen ? bodyId : undefined}
                disabled={state.status === 'waiting'}
                onClick={isOpen ? collapse : onExplain}
                data-explain-toggle
            >
                {face === 'explain' && <SparkleIcon size={14} />}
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
                    ref={section}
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

/**
 * REVIEW(HOO-1701): layout 8's block. Intents is the call to action: it opens what the programs say, on the card's own
 * ground, with Explain it inside. A press on Explain it rolls a wave of the answer's purple ground out of the button, in a
 * circle, and the ground lies whole behind it. Once asked, a switch stands where Explain it stood.
 */
function IntentsDisclosure({
    state,
    intents,
    letters = true,
    wave = 'noise',
    open = false,
    view = 'intents',
    canExplain = true,
    onToggle,
    onExplain,
    onView,
    children,
    look = 'default',
    place = 'programs',
    failedInstruction,
    programNames,
    toggle = 'outline',
    source = 'label',
    links = 'hover',
}: Props) {
    const bodyId = useId();
    const section = useRef<HTMLElement>(null);
    const layers = useRef<HTMLSpanElement>(null);
    const grain = useRef<HTMLCanvasElement>(null);
    // Where the press that asked for the answer landed: the wave rolls out of that button.
    const pressed = useRef<{ x: number; y: number }>(undefined);
    const asked = state.status !== 'idle' && state.status !== 'waiting';
    const showsAnswer = asked && view === 'explanation';
    useEasedHeight(section, open);
    useLayoutEffect(() => {
        const from = pressed.current;
        pressed.current = undefined;
        if (!showsAnswer || !from || !layers.current) return;
        if (wave === 'noise') return;
        return rollWave(layers.current, from, wave === 'pixels');
        // The look is read when the wave starts: a switch flipped meanwhile waits for the next one.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [showsAnswer]);
    const shimmers = wave === 'noise' && showsAnswer && state.status === 'loading';
    useEffect(() => {
        if (!shimmers || !grain.current) return;
        return twinkle(grain.current);
    }, [shimmers]);
    const collapse = () => {
        const shut = section.current ? slideAnswer(section.current, 'in') : undefined;
        if (!shut || !onToggle) return onToggle?.();
        shut.finished.then(onToggle, onToggle);
    };
    return (
        <div className="contents">
            <Button
                type="button"
                variant="accent"
                size="sm"
                aria-expanded={open}
                aria-controls={open ? bodyId : undefined}
                onClick={open ? collapse : onToggle}
                data-explain-toggle
            >
                <List size={14} aria-hidden />
                Intents
                {open ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
            </Button>
            {open && (
                <section
                    ref={section}
                    id={bodyId}
                    aria-label={showsAnswer ? 'Explanation' : 'Intents'}
                    aria-live="polite"
                    className={answerVariants({ look, place })}
                    // The block's purple belongs to the answer, so it lies on a layer the wave uncovers; the block
                    // itself stays on the card's ground.
                    style={{ ...(showsAnswer && toggle === 'violet' ? VIOLET_INK : undefined), ...PLAIN_GROUND }}
                    data-explain-body
                >
                    <span ref={layers} aria-hidden className={WAVE_LAYERS}>
                        <span
                            className={WAVE_GROUND}
                            style={{
                                backgroundImage: 'var(--explain-zone)',
                                opacity: showsAnswer ? 1 : 0,
                                // It comes with the wave, or fades in out of the dark under the specks, and leaves by
                                // fading.
                                transition:
                                    showsAnswer && wave !== 'noise'
                                        ? 'none'
                                        : `opacity ${showsAnswer ? GRAIN_COMES : 200}ms ease-out`,
                            }}
                            data-explain-ground
                        />
                        {wave === 'noise' && (
                            // The grain's specks alone, up to white, each lighting and dimming in its own time
                            // while the model writes; the ground under them stays as dark as it is. They go when
                            // the answer comes.
                            <canvas
                                ref={grain}
                                className="absolute inset-0 h-full w-full rounded-lg"
                                style={{
                                    opacity: shimmers ? 1 : 0,
                                    transition: `opacity ${shimmers ? GRAIN_COMES : GRAIN_SETTLES}ms ease-out`,
                                }}
                                data-explain-grain
                            />
                        )}
                    </span>
                    {canExplain && (
                        <div
                            className="flex flex-wrap items-center gap-x-3 gap-y-2"
                            onClickCapture={({ target }) => {
                                // The wave rolls once, when the answer is asked for: a switch back to an answer
                                // already there shows its ground at once.
                                if (asked) return;
                                const button = target instanceof Element ? target.closest('button') : undefined;
                                if (!button) return;
                                const { left, top, width, height } = button.getBoundingClientRect();
                                pressed.current = { x: left + width / 2, y: top + height / 2 };
                            }}
                        >
                            {asked ? (
                                <ViewSwitch view={view} onView={onView} />
                            ) : (
                                <ExplainButton
                                    label="Explain it"
                                    tint="violet"
                                    disabled={state.status === 'waiting'}
                                    onClick={onExplain}
                                />
                            )}
                            {state.status === 'waiting' && (
                                <span className="text-sm text-outer-space-300">
                                    The Explorer can explain this transaction when it is finalized.
                                </span>
                            )}
                            {showsAnswer && state.status === 'loading' && (
                                <span className={`text-sm leading-5 ${QUIET_INK}`}>Explaining…</span>
                            )}
                        </div>
                    )}
                    {!showsAnswer || state.status === 'loading' ? (
                        // While the model writes, the intents keep their place and turn into pixels, so the block
                        // keeps its size until the answer comes; with the falling letters off, into a skeleton.
                        letters ? (
                            <PixelText active={showsAnswer}>{intents}</PixelText>
                        ) : (
                            <SkeletonText active={showsAnswer}>{intents}</SkeletonText>
                        )
                    ) : (
                        <>
                            <AnswerOrReason
                                state={state}
                                look={look}
                                links={links}
                                failedInstruction={failedInstruction}
                                programNames={programNames}
                                showsFailure={place === 'programs'}
                            />
                            {children}
                            {state.status === 'unavailable' && state.reason === 'error' && (
                                <div>
                                    <ExplainButton label="Retry" onClick={onExplain} />
                                </div>
                            )}
                            {state.status === 'ready' && (
                                <p className={`m-0 text-xs leading-4 ${QUIETER_INK}`}>
                                    {source === 'foot'
                                        ? 'AI-generated from on-chain data.'
                                        : 'Explanation · AI-generated from on-chain data.'}
                                </p>
                            )}
                        </>
                    )}
                </section>
            )}
        </div>
    );
}

/** Which of the two the block shows, once there is an answer to switch to. */
function ViewSwitch({
    view,
    onView,
}: {
    view: ExplanationView;
    onView: ((view: ExplanationView) => void) | undefined;
}) {
    return (
        <div className="inline-flex h-7 items-stretch gap-0.5 rounded border border-solid border-white/15 p-0.5">
            {VIEWS.map(({ label, value }) => (
                <button
                    key={value}
                    type="button"
                    aria-pressed={view === value}
                    className={viewVariants({ shown: view === value })}
                    onClick={() => onView?.(value)}
                >
                    {value === 'explanation' && <SparkleIcon size={12} />}
                    {label}
                </button>
            ))}
        </div>
    );
}

const VIEWS: { label: string; value: ExplanationView }[] = [
    { label: 'Intents', value: 'intents' },
    { label: 'Explanation', value: 'explanation' },
];

const viewVariants = cva('inline-flex cursor-pointer items-center gap-1.5 rounded-sm border-0 px-2.5 text-xs', {
    variants: {
        shown: { false: 'bg-transparent text-white/70 hover:text-white', true: 'bg-white/15 text-white' },
    },
});

// The block on the card's ground, whatever ground its layout gives an answer. It keeps the answer's shape, rounded and
// rimmed all round, its rim the colour of the card's border (`outer-space-800`), which it lies on; the answer's ground
// and rim lie over it.
const PLAIN_GROUND: CSSProperties = {
    backgroundColor: 'transparent',
    backgroundImage: 'none',
    borderColor: 'oklch(33.501% 0.01351 189.14)',
};
// Over the block's own ground and rim, under its words. It clips the wave to the answer's rounded shape.
const WAVE_LAYERS = 'pointer-events-none absolute -inset-px -z-10 overflow-hidden rounded-lg';
// The answer's ground as layout 8 has it: a dark Solana purple under the grain, its rim a lighter shade.
const WAVE_GROUND = 'absolute inset-0 rounded-lg border border-solid border-[#55349a] bg-[#2c1458]';
// The wave is the difference between the two grounds, the answer's purple and the card's grey, and all of it comes out
// of the button: a spot of purple that is there on the press and grows; then its middle sinks back towards the grey
// and rises again, troughs a period apart behind the edge, each shallower than the one nearer it. Nothing stands
// ahead of the edge, or the block would open with rings no spot had sent yet.
// The numbers are the ones picked by eye in the wave lab (ALX_LOCAL/wave-lab): a soft edge three quarters of a period
// wide, four shallow troughs, a roll that gathers a little speed, and a wave that grows in and then dies down slowly.
const WAVE_PERIOD = 146;
// Each trough 0.35 of the one nearer the edge.
const WAVE_SWELLS = [0.6, 0.21, 0.074, 0.026];
// The wave fits this (with pixels, the ground's coming in after it too), whatever the block's size, so it reads as one
// gesture on a phone and on a wide screen alike; a wider block's wave runs faster.
const WAVE_MS = 1200;
// With pixels, the share of that the ground takes to come in.
const WAVE_FADE = 0.3;
// The share of the way the edge goes at a steady pace, the rest gathering speed.
const WAVE_START = 0.8;
// The share of the run the wave takes to reach its height.
const WAVE_GROW = 0.5;
// The edge rises from the grey to the purple over this much.
const WAVE_RISE = WAVE_PERIOD * 0.75;
// From the edge to the last trough behind it, past the rise.
const WAVE_BEHIND = WAVE_RISE + WAVE_SWELLS.length * WAVE_PERIOD;
// How long the ground takes to fade in under the specks, and how long they take to go after.
const GRAIN_COMES = 900;
const GRAIN_SETTLES = 900;
// A speck to this many square pixels of the block: about half of what the ground's own grain shows.
const SPECK_AREA = 340;
// A speck takes from this long to light and dim, to this long more.
const SPECK_BREATH = 1200;
const SPECK_BREATH_SPREAD = 1800;

type Speck = { x: number; y: number; peak: number; breath: number; born: number; dim: boolean };

/**
 * Specks of the ground's grain, white, each lighting and dimming in its own time: it comes up where it stands, goes
 * down there, and only then turns up somewhere else, so none jumps and no two keep step. Half of them are dim; of the
 * rest most stay faint and a few reach full white. Still for a reader who asks for less motion. Returns how to stop it, which leaves the specks as they are
 * for the canvas to fade out with.
 */
function twinkle(canvas: HTMLCanvasElement): () => void {
    const context = canvas.getContext('2d');
    if (!context) return () => undefined;
    const { width, height } = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.scale(ratio, ratio);
    context.fillStyle = '#fff';

    const place = (now: number, dim: boolean): Speck => ({
        born: now,
        breath: SPECK_BREATH + Math.random() * SPECK_BREATH_SPREAD,
        dim,
        // Cubed, so most specks stay faint and one in a few reaches white; the dim ones never come near it.
        peak: dim ? 0.06 + 0.16 * Math.random() : 0.2 + 0.8 * Math.random() ** 3,
        x: Math.floor(Math.random() * width),
        y: Math.floor(Math.random() * height),
    });
    const start = performance.now();
    // Each starts somewhere in its breath, so they are lit from the first moment and out of step.
    // As many dim ones again, a quiet field under the bright.
    const specks = Array.from({ length: 2 * Math.round((width * height) / SPECK_AREA) }, (_, index) => {
        const speck = place(start, index % 2 === 1);
        return { ...speck, born: start - Math.random() * speck.breath };
    });
    const draw = (now: number) => {
        context.clearRect(0, 0, width, height);
        specks.forEach((speck, index) => {
            const along = (now - speck.born) / speck.breath;
            if (along >= 1) {
                specks.splice(index, 1, place(now, speck.dim));
                return;
            }
            context.globalAlpha = speck.peak * Math.sin(Math.PI * along) ** 2;
            context.fillRect(speck.x, speck.y, 1, 1);
        });
    };
    draw(start);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => undefined;
    let frame = requestAnimationFrame(function step(now) {
        draw(now);
        frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
}

// REVIEW(HOO-1701): the wave has two looks, picked in the design menu: smooth, a mask on the ground, or built of pixels.
// The one not chosen goes before the external PR.
// How finely the mask follows the wave's shape.
const WAVE_STEP = WAVE_PERIOD / 16;
// A pixel is 2px in a 3px cell, as the loader's is; about one in eight glows on a roll, and they roll this often.
const PIXEL_PITCH = 3;
const PIXEL_GLOWING = 0.24;
const PIXEL_TICK = 90;
// The ground's rim for a pixel, the Explain button's violet for one that glows.
const PIXEL_INK = '#55349a';
const PIXEL_GLOW = '#9945ff';

/**
 * Rolls the wave out of `from`, a point of the viewport, until its last trough has passed the block's farthest corner.
 * Nothing when the reader asks for less motion. Returns how to stop it.
 */
function rollWave(layers: HTMLElement, from: { x: number; y: number }, pixels: boolean): (() => void) | undefined {
    const ground = layers.querySelector<HTMLElement>('[data-explain-ground]');
    if (!ground || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const box = layers.getBoundingClientRect();
    const spot = { x: from.x - box.left, y: from.y - box.top };
    const reach = Math.hypot(Math.max(spot.x, box.width - spot.x), Math.max(spot.y, box.height - spot.y)) + WAVE_BEHIND;
    const painter = pixels ? paintPixels(layers, ground, box) : paintMask(ground);
    if (!painter) return undefined;

    // The pixels' wave leaves the end of the run to the ground's coming in.
    const waveMs = pixels ? WAVE_MS * (1 - WAVE_FADE) : WAVE_MS;
    const draw = (run: number) => {
        const passed = Math.min(1, run / waveMs);
        // The edge starts a soft edge's width out, so the spot is there on the press, lit in the middle; most of the
        // way it goes at a steady pace, the rest gathering speed.
        const edge = WAVE_RISE + (WAVE_START * passed + (1 - WAVE_START) * passed ** 2.9) * (reach - WAVE_RISE);
        // The troughs grow in over the first half of the run, then die down.
        const grown = Math.sin((Math.PI / 2) * Math.min(1, passed / WAVE_GROW)) ** 2;
        painter.draw({
            edge,
            fade: Math.max(0, run - waveMs) / (WAVE_MS - waveMs || 1),
            height: grown * (1 - passed) ** 0.7,
            run,
            spot,
        });
    };
    draw(0);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
        const run = now - start;
        if (run >= WAVE_MS) return painter.finish();
        draw(run);
        frame = requestAnimationFrame(step);
    });
    return () => {
        cancelAnimationFrame(frame);
        painter.finish();
    };
}

type WaveFrame = { edge: number; height: number; fade: number; run: number; spot: { x: number; y: number } };
type WavePainter = { draw: (frame: WaveFrame) => void; finish: () => void };

/** The wave as a mask on the ground: the purple shows through it as much as the wave stands at each radius. */
function paintMask(ground: HTMLElement): WavePainter {
    const mask = (image: string) => {
        ground.style.maskImage = image;
        ground.style.setProperty('-webkit-mask-image', image);
    };
    return {
        draw: ({ edge, height, spot }) => {
            // Until the last trough has left the button, the middle is wherever the wave is there.
            const stops = [`rgb(0 0 0 / ${waveHeight(edge, height).toFixed(3)}) ${Math.max(0, edge - WAVE_BEHIND)}px`];
            for (let behind = WAVE_BEHIND - WAVE_STEP; behind > 0; behind -= WAVE_STEP) {
                const radius = edge - behind;
                if (radius > 0) stops.push(`rgb(0 0 0 / ${waveHeight(behind, height).toFixed(3)}) ${radius}px`);
            }
            stops.push(`rgb(0 0 0 / 0) ${edge}px`);
            mask(`radial-gradient(circle at ${spot.x}px ${spot.y}px, ${stops.join(', ')})`);
        },
        finish: () => mask(''),
    };
}

/**
 * The wave built of square pixels, as the loader is: a pixel lights when the purple at its place is over the pixel's own
 * threshold, so the edge and the troughs come as a scatter that thickens, and lit pixels keep rolling their brightness.
 * No shape is laid over them: once the block is filled the ground comes in under them as a whole while they go to
 * nothing, still rolling.
 */
function paintPixels(layers: HTMLElement, ground: HTMLElement, box: DOMRect): WavePainter | undefined {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    canvas.className = 'absolute inset-0 h-full w-full';
    layers.append(canvas);
    context.scale(ratio, ratio);

    const columns = Math.ceil(box.width / PIXEL_PITCH);
    const rows = Math.ceil(box.height / PIXEL_PITCH);
    const dot = PIXEL_PITCH - 1;
    const lit = new Uint8Array(columns * rows);
    return {
        draw: ({ edge, height, fade, run, spot }) => {
            const tick = Math.floor(run / PIXEL_TICK);
            context.clearRect(0, 0, box.width, box.height);
            context.globalAlpha = 1 - fade;
            context.fillStyle = PIXEL_INK;
            for (let row = 0; row < rows; row++) {
                for (let column = 0; column < columns; column++) {
                    const far = Math.hypot(
                        column * PIXEL_PITCH + dot / 2 - spot.x,
                        row * PIXEL_PITCH + dot / 2 - spot.y,
                    );
                    const on = far <= edge && waveHeight(edge - far, height) > grainOf(column, row, 1);
                    lit[row * columns + column] = on ? 1 : 0;
                    if (on) context.fillRect(column * PIXEL_PITCH, row * PIXEL_PITCH, dot, dot);
                }
            }
            context.fillStyle = PIXEL_GLOW;
            for (let row = 0; row < rows; row++) {
                for (let column = 0; column < columns; column++) {
                    if (!lit[row * columns + column]) continue;
                    const roll = grainOf(column, row, 3 + tick);
                    if (roll >= PIXEL_GLOWING) continue;
                    context.globalAlpha = (1 - fade) * (1 - roll / PIXEL_GLOWING);
                    context.fillRect(column * PIXEL_PITCH, row * PIXEL_PITCH, dot, dot);
                }
            }
            ground.style.opacity = String(fade);
        },
        finish: () => {
            canvas.remove();
            // What the block sets it to while it shows the answer.
            ground.style.opacity = '1';
        },
    };
}

/**
 * How much of the purple shows `behind` the edge, the wave `height` of its full height: none to all of it across the
 * edge, then troughs out of it, then all of it.
 */
function waveHeight(behind: number, height: number): number {
    if (behind >= WAVE_BEHIND) return 1;
    // The edge itself: the purple rises to its whole, whatever is left of the wave.
    if (behind < WAVE_RISE) return Math.sin((Math.PI * behind) / (2 * WAVE_RISE)) ** 2;
    const along = behind - WAVE_RISE;
    const swell =
        Math.sin((Math.PI * along) / WAVE_PERIOD) ** 2 * (WAVE_SWELLS.at(Math.floor(along / WAVE_PERIOD)) ?? 0);
    return 1 - swell * height;
}

/** A number from 0 to 1 that a pixel keeps for a `salt`, so the scatter does not flicker from frame to frame. */
function grainOf(column: number, row: number, salt: number): number {
    const value = Math.sin(column * 12.9898 + row * 78.233 + salt * 37.719) * 43758.5453;
    return value - Math.floor(value);
}

/**
 * The block slides out when it opens, as an answer does; after that it grows and shrinks to what it holds, since its
 * two views differ in height and a jump would move the page under it.
 */
function useEasedHeight(section: React.RefObject<HTMLElement | null>, on: boolean) {
    useLayoutEffect(() => {
        const block = section.current;
        if (!on || !block || typeof ResizeObserver === 'undefined') return;
        let height = 0;
        let easing = false;
        const observer = new ResizeObserver(() => {
            // Its own animation resizes it too.
            if (easing) return;
            const from = height;
            height = block.offsetHeight;
            if (Math.abs(height - from) <= 1) return;
            if (from === 0) {
                slideAnswer(block, 'out', height);
                return;
            }
            const eased = easeHeight(block, from, height);
            if (!eased) return;
            easing = true;
            const done = () => {
                easing = false;
            };
            eased.finished.then(done, done);
        });
        observer.observe(block);
        return () => observer.disconnect();
    }, [section, on]);
}

function easeHeight(block: HTMLElement, from: number, to: number): Animation | undefined {
    if (typeof block.animate !== 'function' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return undefined;
    }
    return block.animate(
        [
            { height: `${from}px`, overflow: 'hidden' },
            { height: `${to}px`, overflow: 'hidden' },
        ],
        { duration: 280, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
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
    icon = 'spark',
    tint = 'default',
    disabled,
    onClick,
}: {
    label: string;
    tint?: 'default' | 'violet' | 'ringed-violet';
    /** `chevron` offers back an answer folded away. */
    icon?: 'spark' | 'chevron';
    disabled?: boolean;
    onClick: () => void;
}) {
    return (
        <Button
            type="button"
            variant={tint === 'ringed-violet' ? 'violet-ring' : tint === 'violet' ? 'violet' : 'outline'}
            size="sm"
            disabled={disabled}
            onClick={onClick}
        >
            {icon === 'spark' && <SparkleIcon size={14} />}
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

/**
 * While the answer is open, slides out what it gains: the whole of it when it opens, the difference
 * when it grows from its pixels to the answer. Watched before the first paint, so it never shows at its full height
 * first.
 */
function useSlidingAnswer(section: React.RefObject<HTMLElement | null>, on: boolean) {
    useLayoutEffect(() => {
        const answer = section.current;
        if (!on || !answer || typeof ResizeObserver === 'undefined') return;
        let height = 0;
        const observer = new ResizeObserver(() => {
            const grown = answer.offsetHeight - height;
            height = answer.offsetHeight;
            if (grown > 1) slideAnswer(answer, 'out', grown);
        });
        observer.observe(answer);
        return () => observer.disconnect();
    }, [section, on]);
}

/**
 * Slides the answer out from under what lies over its top, or back in: its top margin pulls it up by `by` and a clip of
 * as much hides what is pulled, so what shows always starts where its top rests and the page under it moves with it.
 * Nothing when the reader asks for less motion.
 */
function slideAnswer(answer: HTMLElement, way: 'out' | 'in', by = answer.offsetHeight): Animation | undefined {
    if (typeof answer.animate !== 'function' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return undefined;
    }
    answer.getAnimations().forEach(animation => animation.cancel());
    const margin = parseFloat(getComputedStyle(answer).marginTop) || 0;
    const tucked = { clipPath: `inset(${by}px 0 0 0)`, marginTop: `${margin - by}px` };
    const shown = { clipPath: 'inset(0px 0 0 0)', marginTop: `${margin}px` };
    return answer.animate(way === 'out' ? [tucked, shown] : [shown, tucked], {
        duration: way === 'out' ? 360 : 280,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
        // Sliding in, it stays tucked until it is taken away.
        fill: way === 'in' ? 'forwards' : 'none',
    });
}
