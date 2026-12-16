import type { CSSProperties } from 'react';

import { LAST_A_OUTLINE, MARK_BOTTOM_BAR, MARK_MIDDLE_BAR, MARK_TOP_BAR, WORDMARK_PATHS } from './logo-paths';

export type ChristmasLogoVariant = 'hat' | 'tree-lights' | 'scarf' | 'cycle';

// `inMs`: how long the variant takes to appear from the plain mark; going back plays the same animation in reverse.
// The loop never ends, so it has no length: switching away from it is immediate.
export const CHRISTMAS_LOGO_VARIANTS: { id: ChristmasLogoVariant; inMs: number; label: string }[] = [
    { id: 'hat', inMs: 1400, label: 'Santa hat on the A' },
    { id: 'tree-lights', inMs: 4250, label: 'A half tree with lights' },
    { id: 'scarf', inMs: 2000, label: 'A scarf between the bars' },
    { id: 'cycle', inMs: 0, label: 'All of them in a loop' },
];

// still: the variant at rest. in: it appears from the plain mark. out: it goes back into the plain mark.
export type ChristmasLogoPhase = 'still' | 'in' | 'out';

// The lockup is 427×111; the box grows 34 units up and 29 to the right so the tilted hat fits.
export const CHRISTMAS_LOGO_VIEWBOX = { height: 145, width: 456 };

export function BaseChristmasLogo({
    variant,
    phase = 'still',
    quick = false,
    className,
}: {
    variant: ChristmasLogoVariant;
    phase?: ChristmasLogoPhase;
    // The loop only: a variant every 4 s instead of every 8 s.
    quick?: boolean;
    className?: string;
}) {
    return (
        <svg
            viewBox={`0 -34 ${CHRISTMAS_LOGO_VIEWBOX.width} ${CHRISTMAS_LOGO_VIEWBOX.height}`}
            className={[
                phaseClass(phase),
                variant === 'cycle' ? 'xl-cycle' : undefined,
                quick ? 'xl-cycle-quick' : undefined,
                className,
            ]
                .filter(Boolean)
                .join(' ')}
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label="Solana Explorer"
        >
            <style>{STYLES}</style>
            <defs>
                {/* Every instance declares the same gradients, so a repeated id resolves to an identical definition. */}
                <linearGradient
                    id="xl-mark"
                    x1="95.6506"
                    y1="23.1675"
                    x2="24.6894"
                    y2="86.7422"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop stopColor="#19FB9B" />
                    <stop offset="1" stopColor="#28E0B9" />
                </linearGradient>
                {/* One row per mark bar, ending at the vertical the bars slide under; the rounding is on the right. */}
                <clipPath id="xl-tree-clip">
                    <rect x="0" y="9.5" width="110.5" height="23.3" rx="2.5" />
                    <rect x="0" y="43.3" width="110.5" height="23.3" rx="2.5" />
                    <rect x="0" y="77.1" width="110.5" height="23.3" rx="2.5" />
                </clipPath>
                {/* Hides the hat behind the A's outer contour, its counter included. */}
                <mask id="xl-hat-mask" maskUnits="userSpaceOnUse" x="300" y="-40" width="160" height="160">
                    <rect x="300" y="-40" width="160" height="160" fill="white" />
                    <path d={LAST_A_OUTLINE} fill="black" />
                </mask>
                <filter id="xl-glow-bright" x="-2" y="-2" width="5" height="5">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>
                <filter id="xl-glow" x="-1" y="-1" width="3" height="3">
                    <feGaussianBlur stdDeviation="2" result="blur" />
                    <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>
                <linearGradient id="xl-hat" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#FF5468" />
                    <stop offset="1" stopColor="#DA2340" />
                </linearGradient>
                <linearGradient id="xl-scarf" x1="0" y1="62" x2="0" y2="104" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FF5468" />
                    <stop offset="1" stopColor="#DA2340" />
                </linearGradient>
            </defs>
            {variant === 'hat' && (
                <>
                    <Mark />
                    <HatBehindA />
                </>
            )}
            {variant === 'tree-lights' && <TreeWithLights />}
            {variant === 'scarf' && (
                <>
                    <Mark />
                    <ScarfKnot />
                </>
            )}
            {variant === 'cycle' && <Cycle />}
            {WORDMARK_PATHS.map(d => (
                <path key={d} d={d} fill="white" />
            ))}
            {(variant === 'hat' || variant === 'cycle') && <HatOverA />}
        </svg>
    );
}

function Mark() {
    return (
        <>
            <path d={MARK_TOP_BAR} fill="url(#xl-mark)" />
            <path d={MARK_MIDDLE_BAR} fill="url(#xl-mark)" />
            <path d={MARK_BOTTOM_BAR} fill="url(#xl-mark)" />
        </>
    );
}

// The hat is drawn twice with the same motion. The copy under the wordmark, masked by the A's outline, is the one
// seen sliding out from behind the letter; the copy over the wordmark switches on once the hat has landed, so the
// brim then lies over the A.
function HatBehindA() {
    return (
        <g mask="url(#xl-hat-mask)">
            <Hat />
        </g>
    );
}

function HatOverA() {
    return (
        <g className="xl-hat-front">
            <Hat />
        </g>
    );
}

// Starts shrunk inside the A's outline and grows up and out from behind it.
function Hat() {
    return (
        <g className="xl-hat-rise">
            <g className="xl-hat-sway">
                <g transform="translate(8 4) rotate(22 396 8)">
                    {/* Same reds as the scarf: its gradient, its dark outline, the fold in the outline's colour. */}
                    <path
                        d="M377 5C379 -13 391 -27 409 -29C420 -30 428 -25 432 -16C425 -20 417 -19 413 -13C410 -6 413 1 416 5Z"
                        fill="url(#xl-hat)"
                        stroke="#A8172C"
                        strokeWidth="2"
                        strokeLinejoin="round"
                    />
                    <path d="M413 -13C410 -6 413 1 416 5H407C405 -3 407 -10 413 -13Z" fill="#A8172C" />
                    <rect x="372" y="1" width="49" height="12" rx="6" fill="#F4F7F6" />
                    <circle cx="432" cy="-16" r="7.5" fill="#F4F7F6" />
                </g>
            </g>
        </g>
    );
}

// Half a tree: the mark's own bars, slid right under an invisible vertical at x 110 (the wordmark side) so each
// shows as a step, longer towards the bottom. The middle bar first turns round a vertical axis, so all three end up
// slanting the same way. Each row is clipped by its own rectangle with rounded right corners, which keeps the right
// end of every step rounded like the mark. The lights come on once the steps are in place and go out before the
// bars slide back into the mark.
const HALF_TREE_LIGHTS = [
    { color: '#FF5468', cx: 102, cy: 22 },
    { color: '#FF5468', cx: 89, cy: 57 },
    { color: '#FF5468', cx: 102, cy: 53 },
    { color: '#FF5468', cx: 74, cy: 91 },
    { color: '#FF5468', cx: 88, cy: 87 },
    { color: '#FF5468', cx: 102, cy: 90 },
];

function TreeWithLights() {
    return (
        <>
            <HalfTreeBars />
            {HALF_TREE_LIGHTS.map(({ color, cx, cy }, index) => (
                <Light
                    key={`${cx}-${cy}`}
                    className="xl-half-tree-light"
                    color={color}
                    cx={cx}
                    cy={cy}
                    delay={index * 0.05}
                />
            ))}
        </>
    );
}

// A bulb in its own colour with a white core that flashes bright when it twinkles; the core is off at rest.
function Light({
    color,
    cx,
    cy,
    delay,
    className,
}: {
    color: string;
    cx: number;
    cy: number;
    delay: number;
    className: string;
}) {
    return (
        <g
            className={className}
            style={{ '--xl-delay': `${delay}s`, transformOrigin: `${cx}px ${cy}px` } as CSSProperties}
        >
            <circle cx={cx} cy={cy} r="3" fill={color} filter="url(#xl-glow)" />
            <circle
                className="xl-light-flash"
                cx={cx}
                cy={cy}
                r="2.8"
                fill="white"
                filter="url(#xl-glow-bright)"
                opacity="0"
            />
        </g>
    );
}

// The plain mark at rest; the tree-* classes slide (and turn) the bars into steps.
function HalfTreeBars() {
    return (
        <g clipPath="url(#xl-tree-clip)">
            <path className="xl-tree-top" d={MARK_TOP_BAR} fill="url(#xl-mark)" />
            <path className="xl-tree-middle" d={MARK_MIDDLE_BAR} fill="url(#xl-mark)" />
            <path className="xl-tree-bottom" d={MARK_BOTTOM_BAR} fill="url(#xl-mark)" />
        </g>
    );
}

// A knitted scarf in the gap between the middle and the bottom bar, drawn as two strands of even thickness.
// Tying runs in three beats: both strands crawl in from the sides at once and only cross at the centre; then, in one
// motion that starts and ends together, the right one drops as a tail while the left one folds back over the centre
// (that fold is the knot) and down as the other tail; the moment both tails land, the knot is pulled tight.
// Each segment is a dark outline under a lighter core. The left fold is drawn over its own first segment on purpose:
// the outline arc where they join reads as the fold.
const SCARF_RIGHT_IN = 'M107 73C94 68 76 69 62 74C60.5 74.8 59 75.4 57.5 76';
const SCARF_RIGHT_TAIL = 'M57.5 76C52 81 48 92 44 103';
// Starts in the notch where the middle bar's and the bottom bar's left slants meet (x 28), not at the mark's edge.
const SCARF_LEFT_IN = 'M28 72C38 69 50 70 58 73C59.5 73.8 61 74.6 62.5 75';
const SCARF_LEFT_FOLD = 'M62.5 75C66 76 70 72 68 67C66 62 56 62 53 67C50 72 54 80 58 82C62 89 70 96 79 101';

function ScarfKnot() {
    return (
        <g className="xl-scarf-cinch">
            <ScarfStrand
                segments={[
                    { className: 'xl-scarf-right-in', d: SCARF_RIGHT_IN },
                    { className: 'xl-scarf-right-tail', d: SCARF_RIGHT_TAIL },
                ]}
            />
            <path
                className="xl-scarf-stripe xl-scarf-stripe-right"
                d="M42.8 96.9L50.2 100.1"
                stroke="#F4F7F6"
                strokeOpacity="0.85"
                strokeWidth="2.5"
            />
            <ScarfStrand segments={[{ className: 'xl-scarf-left-in', d: SCARF_LEFT_IN }]} />
            <ScarfStrand segments={[{ className: 'xl-scarf-left-fold', d: SCARF_LEFT_FOLD }]} />
            <path
                className="xl-scarf-stripe xl-scarf-stripe-left"
                d="M77.7 95.5L73.5 102.3"
                stroke="#F4F7F6"
                strokeWidth="2.5"
            />
        </g>
    );
}

// Outlines of all segments go first, then the cores, so segments of one strand join without a seam.
function ScarfStrand({ segments }: { segments: { className: string; d: string }[] }) {
    return (
        <g>
            {segments.map(({ className, d }) => (
                <path
                    key={`outline-${d}`}
                    className={`xl-scarf-segment ${className}`}
                    d={d}
                    pathLength={1}
                    stroke="#A8172C"
                    strokeWidth="13.5"
                    strokeLinecap="round"
                />
            ))}
            {segments.map(({ className, d }) => (
                <path
                    key={`core-${d}`}
                    className={`xl-scarf-segment ${className}`}
                    d={d}
                    pathLength={1}
                    stroke="url(#xl-scarf)"
                    strokeWidth="11.5"
                    strokeLinecap="round"
                />
            ))}
        </g>
    );
}

// Every variant in turn, from the plain mark and back to it, on a 24 s loop, 8 s each: the hat slides out of the A and back,
// the bars slide into the half tree and its lights come on, then slide back, then the scarf ties and fades.
function Cycle() {
    return (
        <>
            <HalfTreeBars />
            {HALF_TREE_LIGHTS.map(({ color, cx, cy }, index) => (
                <Light
                    key={`${cx}-${cy}`}
                    className="xl-cycle-light"
                    color={color}
                    cx={cx}
                    cy={cy}
                    delay={index * 0.05}
                />
            ))}
            <HatBehindA />
            <ScarfKnot />
        </>
    );
}

function phaseClass(phase: ChristmasLogoPhase) {
    if (phase === 'still') return 'xl-still';
    return phase === 'out' ? 'xl-out' : undefined;
}

// Keyframes live with the component so the SVG works anywhere without a global stylesheet.
// transform-origin values are in viewBox units (transform-box: view-box).
const ANIMATED = `.xl-hat-rise, .xl-hat-sway, .xl-hat-front, .xl-cycle-light, .xl-half-tree-light, .xl-light-flash,
.xl-tree-top, .xl-tree-middle, .xl-tree-bottom, .xl-scarf-cinch, .xl-scarf-segment, .xl-scarf-stripe`;

// Each variant's keyframes only take it in, from the plain mark to the variant, on one duration with all timing in
// the percentages (no per-element delays but the lights' small stagger). That makes "out" exact: the same keyframes
// played in reverse. "Still" jumps to the last frame, the variant at rest; reduced motion does the same.
const JUMP_TO_END = `animation-duration: 0.01ms !important; animation-delay: 0s !important;
animation-iteration-count: 1 !important;`;

const STYLES = `
${ANIMATED} { transform-box: view-box; }
.xl-still :is(${ANIMATED}) { ${JUMP_TO_END} }
.xl-out :is(${ANIMATED}) { animation-direction: reverse !important; }
@media (prefers-reduced-motion: reduce) { :is(${ANIMATED}) { ${JUMP_TO_END} } }

/* Hat, 1.4 s: pops out from behind the A on a springy curve that overshoots and settles (0–35 %), lies over the A
   from 36 %, then two small sways. */
.xl-hat-rise { transform-origin: 413px -2px; animation: xl-hat-in 1.4s linear; }
.xl-hat-sway { transform-origin: 404px 12px; animation: xl-hat-sway 1.4s ease-in-out; }
.xl-hat-front { animation: xl-hat-front 1.4s linear; }
@keyframes xl-hat-in {
    0% { transform: translate(-17px, 26px) scale(0.42); animation-timing-function: cubic-bezier(0.2, 0.9, 0.3, 1.3); }
    35%, 100% { transform: none; }
}
@keyframes xl-hat-sway {
    0%, 35%, 68%, 100% { transform: none; }
    52%, 84% { transform: rotate(4deg); }
}
@keyframes xl-hat-front {
    0%, 35% { opacity: 0; }
    36%, 100% { opacity: 1; }
}

/* Half tree, 4 s: the bars slide into steps (2–20 %), the lights come on (21–26 %) and slowly pulse brighter three
   times, about 0.9 s each.
   Shifts leave each step's bottom edge 26, 40 and 54 long left of the vertical. scaleX(−1) through 0 is the middle
   bar's turn round its vertical axis (SVG has no perspective, so a rotateY would draw the same). */
.xl-tree-top { animation: xl-tree-top 4s ease-in-out; }
.xl-tree-middle { transform-origin: 60px 55px; animation: xl-tree-middle 4s ease-in-out; }
.xl-tree-bottom { animation: xl-tree-bottom 4s ease-in-out; }
.xl-half-tree-light { animation: xl-half-tree-light 4s var(--xl-delay) ease-out; }
.xl-half-tree-light .xl-light-flash { animation: xl-half-tree-flash 4s var(--xl-delay) ease-in-out; }
@keyframes xl-tree-top {
    0%, 2% { transform: none; }
    20%, 100% { transform: translateX(74px); }
}
@keyframes xl-tree-middle {
    0%, 2% { transform: translateX(0) scaleX(1); }
    20%, 100% { transform: translateX(60px) scaleX(-1); }
}
@keyframes xl-tree-bottom {
    0%, 2% { transform: none; }
    20%, 100% { transform: translateX(46px); }
}
@keyframes xl-half-tree-light {
    0%, 21% { opacity: 0; transform: scale(0); }
    26%, 100% { opacity: 1; transform: none; }
}
@keyframes xl-half-tree-flash {
    0%, 30% { opacity: 0; }
    41% { opacity: 1; }
    53% { opacity: 0; }
    64% { opacity: 1; }
    76% { opacity: 0; }
    87% { opacity: 1; }
    99%, 100% { opacity: 0; }
}

/* pathLength=1 on every segment, so a dash of 1 is the whole segment and the offset draws it from its start.
   The gap is 2, not 1: with a gap of 1 the next dash starts exactly at the segment's end, and its round cap drew
   a dot at the knot before the strands got there. */
.xl-scarf-segment { stroke-dasharray: 1 2; }
/* Scarf, 2 s: strands in from the sides (2–30 %), knot and both tails together (30–67 %), then the stripes and the
   pull that tightens the knot. In reverse the offset going back to 1 retracts each segment towards its start. */
.xl-scarf-right-in, .xl-scarf-left-in { animation: xl-scarf-in 2s ease-in-out; }
.xl-scarf-right-tail, .xl-scarf-left-fold { animation: xl-scarf-tie 2s ease-in-out; }
.xl-scarf-stripe { animation: xl-scarf-stripe 2s linear; }
.xl-scarf-cinch { transform-origin: 60px 74px; animation: xl-scarf-cinch 2s ease-out; }
@keyframes xl-scarf-in {
    0%, 2% { stroke-dashoffset: 1; opacity: 0; }
    3% { opacity: 1; }
    30%, 100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes xl-scarf-tie {
    0%, 30% { stroke-dashoffset: 1; opacity: 0; }
    31% { opacity: 1; }
    67%, 100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes xl-scarf-stripe {
    0%, 67% { opacity: 0; }
    72%, 100% { opacity: 1; }
}
@keyframes xl-scarf-cinch {
    0%, 67% { transform: none; }
    75% { transform: scale(0.95, 1.05); }
    83% { transform: scale(1.02, 0.98); }
    90%, 100% { transform: none; }
}

/* The loop. A change takes 3 s: the shown variant goes back into the plain mark, the next one comes in from it.
   Then the variant holds (the tree's lights keep twinkling): 5 s in the calm loop (24 s, a change every 8 s), 1 s in
   the quick one while pointed at (12 s, a change every 4 s). */
.xl-cycle .xl-hat-rise { animation: xl-cycle-hat 24s infinite; }
.xl-cycle .xl-hat-sway { animation: none; }
.xl-cycle .xl-hat-front { animation: xl-cycle-hat-front 24s infinite; }
.xl-cycle .xl-cycle-light { animation: xl-cycle-light 24s var(--xl-delay) infinite; }
.xl-cycle .xl-light-flash { animation: xl-cycle-flash 24s var(--xl-delay) ease-in-out infinite; }
.xl-cycle .xl-tree-top { animation: xl-cycle-tree-top 24s ease-in-out infinite; }
.xl-cycle .xl-tree-middle { animation: xl-cycle-tree-middle 24s ease-in-out infinite; }
.xl-cycle .xl-tree-bottom { animation: xl-cycle-tree-bottom 24s ease-in-out infinite; }
.xl-cycle .xl-scarf-right-in, .xl-cycle .xl-scarf-left-in { animation: xl-cycle-scarf-in 24s infinite; }
.xl-cycle .xl-scarf-right-tail, .xl-cycle .xl-scarf-left-fold { animation: xl-cycle-scarf-tie 24s infinite; }
.xl-cycle .xl-scarf-stripe { animation: xl-cycle-scarf-stripe 24s infinite; }
.xl-cycle .xl-scarf-cinch { animation: xl-cycle-scarf-cinch 24s infinite; }
@keyframes xl-cycle-hat {
    0% { transform: translate(-17px, 26px) scale(0.42); animation-timing-function: ease-out; }
    3.12% { transform: translateY(-3px) scale(1.03); }
    4.17%, 25% { transform: none; }
    28.33%, 100% { transform: translate(-17px, 26px) scale(0.42); }
}
@keyframes xl-cycle-hat-front {
    0%, 4.11% { opacity: 0; }
    4.17%, 24.94% { opacity: 1; }
    25%, 100% { opacity: 0; }
}
@keyframes xl-cycle-tree-top {
    0%, 32.92%, 64.17%, 100% { transform: none; }
    35.97%, 61.25% { transform: translateX(74px); }
}
@keyframes xl-cycle-tree-middle {
    0%, 32.92%, 64.17%, 100% { transform: translateX(0) scaleX(1); }
    35.97%, 61.25% { transform: translateX(60px) scaleX(-1); }
}
@keyframes xl-cycle-tree-bottom {
    0%, 32.92%, 64.17%, 100% { transform: none; }
    35.97%, 61.25% { transform: translateX(46px); }
}
@keyframes xl-cycle-light {
    0%, 36.48% { opacity: 0; transform: scale(0); }
    37.5%, 58.33% { opacity: 1; transform: none; }
    59.55%, 100% { opacity: 0; transform: scale(0); }
}
@keyframes xl-cycle-flash {
    0%, 37.5% { opacity: 0; }
    40.83% { opacity: 1; }
    44.17% { opacity: 0; }
    47.5% { opacity: 1; }
    50.83% { opacity: 0; }
    54.17% { opacity: 1; }
    57.5% { opacity: 0; }
    100% { opacity: 0; }
}
@keyframes xl-cycle-scarf-in {
    0%, 64.17% { stroke-dashoffset: 1; opacity: 0; }
    64.36% { opacity: 1; }
    65.93%, 94.28% { stroke-dashoffset: 0; opacity: 1; }
    96.45% { stroke-dashoffset: 1; opacity: 1; }
    96.67%, 100% { stroke-dashoffset: 1; opacity: 0; }
}
@keyframes xl-cycle-scarf-tie {
    0%, 66.13% { stroke-dashoffset: 1; opacity: 0; }
    66.32% { opacity: 1; }
    68.48%, 92.1% { stroke-dashoffset: 0; opacity: 1; }
    94.28% { stroke-dashoffset: 1; opacity: 1; }
    94.49%, 100% { stroke-dashoffset: 1; opacity: 0; }
}
@keyframes xl-cycle-scarf-stripe {
    0%, 68.48% { opacity: 0; }
    68.87%, 91.67% { opacity: 1; }
    92.1%, 100% { opacity: 0; }
}
@keyframes xl-cycle-scarf-cinch {
    0%, 68.48% { transform: none; }
    69.26% { transform: scale(0.95, 1.05); }
    70.05% { transform: scale(1.02, 0.98); }
    70.83%, 100% { transform: none; }
}
.xl-cycle.xl-cycle-quick .xl-hat-rise { animation: xl-cycle-quick-hat 12s infinite; }
.xl-cycle.xl-cycle-quick .xl-hat-sway { animation: none; }
.xl-cycle.xl-cycle-quick .xl-hat-front { animation: xl-cycle-quick-hat-front 12s infinite; }
.xl-cycle.xl-cycle-quick .xl-cycle-light { animation: xl-cycle-quick-light 12s var(--xl-delay) infinite; }
.xl-cycle.xl-cycle-quick .xl-light-flash { animation: xl-cycle-quick-flash 12s var(--xl-delay) ease-in-out infinite; }
.xl-cycle.xl-cycle-quick .xl-tree-top { animation: xl-cycle-quick-tree-top 12s ease-in-out infinite; }
.xl-cycle.xl-cycle-quick .xl-tree-middle { animation: xl-cycle-quick-tree-middle 12s ease-in-out infinite; }
.xl-cycle.xl-cycle-quick .xl-tree-bottom { animation: xl-cycle-quick-tree-bottom 12s ease-in-out infinite; }
.xl-cycle.xl-cycle-quick .xl-scarf-right-in, .xl-cycle.xl-cycle-quick .xl-scarf-left-in { animation: xl-cycle-quick-scarf-in 12s infinite; }
.xl-cycle.xl-cycle-quick .xl-scarf-right-tail, .xl-cycle.xl-cycle-quick .xl-scarf-left-fold { animation: xl-cycle-quick-scarf-tie 12s infinite; }
.xl-cycle.xl-cycle-quick .xl-scarf-stripe { animation: xl-cycle-quick-scarf-stripe 12s infinite; }
.xl-cycle.xl-cycle-quick .xl-scarf-cinch { animation: xl-cycle-quick-scarf-cinch 12s infinite; }
@keyframes xl-cycle-quick-hat {
    0% { transform: translate(-17px, 26px) scale(0.42); animation-timing-function: ease-out; }
    6.25% { transform: translateY(-3px) scale(1.03); }
    8.33%, 16.67% { transform: none; }
    23.33%, 100% { transform: translate(-17px, 26px) scale(0.42); }
}
@keyframes xl-cycle-quick-hat-front {
    0%, 8.23% { opacity: 0; }
    8.33%, 16.56% { opacity: 1; }
    16.67%, 100% { opacity: 0; }
}
@keyframes xl-cycle-quick-tree-top {
    0%, 32.5%, 61.67%, 100% { transform: none; }
    38.61%, 55.83% { transform: translateX(74px); }
}
@keyframes xl-cycle-quick-tree-middle {
    0%, 32.5%, 61.67%, 100% { transform: translateX(0) scaleX(1); }
    38.61%, 55.83% { transform: translateX(60px) scaleX(-1); }
}
@keyframes xl-cycle-quick-tree-bottom {
    0%, 32.5%, 61.67%, 100% { transform: none; }
    38.61%, 55.83% { transform: translateX(46px); }
}
@keyframes xl-cycle-quick-light {
    0%, 39.63% { opacity: 0; transform: scale(0); }
    41.67%, 50% { opacity: 1; transform: none; }
    52.43%, 100% { opacity: 0; transform: scale(0); }
}
@keyframes xl-cycle-quick-flash {
    0%, 41.67% { opacity: 0; }
    45.83% { opacity: 1; }
    50% { opacity: 0; }
    100% { opacity: 0; }
}
@keyframes xl-cycle-quick-scarf-in {
    0%, 61.67% { stroke-dashoffset: 1; opacity: 0; }
    62.06% { opacity: 1; }
    65.2%, 88.55% { stroke-dashoffset: 0; opacity: 1; }
    92.9% { stroke-dashoffset: 1; opacity: 1; }
    93.33%, 100% { stroke-dashoffset: 1; opacity: 0; }
}
@keyframes xl-cycle-quick-scarf-tie {
    0%, 65.59% { stroke-dashoffset: 1; opacity: 0; }
    65.98% { opacity: 1; }
    70.29%, 84.2% { stroke-dashoffset: 0; opacity: 1; }
    88.55% { stroke-dashoffset: 1; opacity: 1; }
    88.99%, 100% { stroke-dashoffset: 1; opacity: 0; }
}
@keyframes xl-cycle-quick-scarf-stripe {
    0%, 70.29% { opacity: 0; }
    71.08%, 83.33% { opacity: 1; }
    84.2%, 100% { opacity: 0; }
}
@keyframes xl-cycle-quick-scarf-cinch {
    0%, 70.29% { transform: none; }
    71.86% { transform: scale(0.95, 1.05); }
    73.43% { transform: scale(1.02, 0.98); }
    75%, 100% { transform: none; }
}

/* Last and !important on purpose: every \`animation:\` shorthand above resets fill-mode to none, which showed delayed
   pieces (the scarf's knot, the lights) fully drawn until their animation started, and then made them blink. */
${ANIMATED} { animation-fill-mode: both !important; }
`;
