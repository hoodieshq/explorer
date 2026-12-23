'use client';

// REVIEW(HOO-1701): explorer2's latest transaction card (Cards 2) for the explorer2 Pro and explorer2 page layouts;
// remove with those layouts if they lose.
import { useTokenInfos } from '@entities/token-info';
import { useCluster } from '@providers/cluster';
import { LAMPORTS_PER_SOL } from '@utils/index';
import { useClusterPath } from '@utils/url';
import Link from 'next/link';
import {
    type CSSProperties,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent,
    type ReactNode,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { getAmountMultiplier, useScaledUiAmountMultiplier } from '@/app/providers/accounts/tokens';
import { formatRelativeTime } from '@/app/utils/date';

import { type BalanceChange, formatOutcomeAmount } from '../../lib/outcome-summary';
import { type CardDetailRow, shortAddress, type TransactionCardContent } from '../../lib/transaction-card';
import { calm, FAILED, type Fill, fillCss, SUCCESS } from './card-fill';
import { X2_FONTS } from './explorer2-fonts';
import styles from './TransactionCard2.module.css';
import { X2Icon } from './X2Icon';

// CSS module classes, read once: the project reads index signatures by key only.
const {
    address: cssAddress,
    aim,
    amount: cssAmount,
    back,
    backButton,
    backHead,
    backTitle,
    card: cssCard,
    cardBack,
    chip,
    chips,
    copy: cssCopy,
    cornersFixed,
    textFloor,
    calmRim,
    figure: cssFigure,
    flip: cssFlip,
    foot,
    front,
    head,
    hit,
    label: cssLabel,
    landscape,
    middle,
    pt,
    root: cssRoot,
    row,
    rows,
    shadow,
    sheen,
    side,
    signer: cssSigner,
    state: cssState,
    status: cssStatus,
    storyLine,
    storyMiddle,
    storySub,
    sub: cssSub,
    turn,
    unit: cssUnit,
    unitLine,
    when: cssWhen,
} = styles;

/**
 * explorer2's latest transaction card. The front: what it did and where at the top left, the coins' marks at the top
 * right; the amount as one large figure in the card's palest tints; at the foot, when and how it ended on the left and
 * who signed it on the right. It leans toward the pointer with a soft sheen, a mark beside the pointer says a click
 * turns it over, and the back lists every detail as a row of a receipt, each one to copy. Its colour says how it ended:
 * green for a success, maroon for a failure.
 */
// REVIEW(HOO-1701): no layout turns the card over to its details for now; the front alone stays, still leaning to the
// pointer.
const FLIPS: boolean = false;

export function TransactionCard2({
    content,
    blockTime,
    signer,
    details,
    story = false,
    lede,
    smallText = 'scale',
    shape = 'portrait',
    settled,
    corners = 'scale',
    unitPlace = 'beside',
}: {
    content: TransactionCardContent;
    blockTime: number | undefined;
    signer: string | undefined;
    details: CardDetailRow[];
    /**
     * REVIEW(HOO-1701): layout 8. The front tells what happened, as the OG cards of design 7 do: the verb with the
     * amount in one line, to whom and for what under it, the program at the top, the date and the status at the foot.
     */
    story?: boolean;
    /** REVIEW(HOO-1701): the line under the story's, in place of to whom: from whom to whom, as layout 2's title has it. */
    lede?: ReactNode;
    /** REVIEW(HOO-1701): `floor` keeps the small type at 16px or more, its size on a 577px window (layout 1). */
    smallText?: 'scale' | 'floor';
    /** REVIEW(HOO-1701): layout 8 lays the card on its side, to give the story's line the width. */
    shape?: 'portrait' | 'landscape';
    /** How settled it is, after the status on the story front: "finalized", or a count of confirmations. */
    settled?: string | undefined;
    /**
     * REVIEW(HOO-1701): `fixed` keeps the type in the corners at the 20rem card's size on a smaller card (layout 3);
     * `scale` draws them with the rest of the card.
     */
    corners?: 'scale' | 'fixed';
    /** REVIEW(HOO-1701): `below` sets the coin's name on a line of its own under the figure (layout 3). */
    unitPlace?: 'beside' | 'below';
}) {
    const fill = story ? calm(content.failed ? FAILED : SUCCESS) : content.failed ? FAILED : SUCCESS;
    const [flipped, setFlipped] = useState(false);
    const reduced = useReducedMotion();
    const root = useRef<HTMLElement>(null);
    const hitRef = useRef<HTMLButtonElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);
    const frame = useRef(0);
    const turned = useRef(false);
    const title = content.label.filter(Boolean).join(' ');
    const when = blockTime === undefined ? undefined : formatRelativeTime(blockTime * 1000);
    const state = content.failed ? 'Failed' : 'Success';

    // The focus goes with the face that is shown, when the card itself was turned.
    useEffect(() => {
        if (!turned.current) return;
        turned.current = false;
        (flipped ? closeRef.current : hitRef.current)?.focus({ preventScroll: true });
    }, [flipped]);
    useEffect(() => () => cancelAnimationFrame(frame.current), []);

    // A turn by pointer moves the focus quietly; the ring shows only once a key is used.
    const turnOver = (event?: { detail: number }) => {
        turned.current = true;
        const element = root.current;
        if (element) {
            if (event && event.detail > 0) element.dataset['quiet'] = '';
            else delete element.dataset['quiet'];
        }
        setFlipped(value => !value);
    };

    // The turn mark follows the pointer and the card leans toward it. Over the back's rows and buttons the card holds
    // the lean it has, so what is aimed at stays under the pointer.
    const lean = (event: PointerEvent<HTMLElement>) => {
        const element = root.current;
        if (!element || event.pointerType === 'touch') return;
        const box = element.getBoundingClientRect();
        const px = event.clientX - box.left;
        const py = event.clientY - box.top;
        const target = event.target as Element;
        const aimed = flipped && Boolean(target.closest(AIMED));
        const still = reduced || (flipped && Boolean(target.closest(HOLD)));
        const x = Math.min(1, Math.max(0, px / box.width));
        const y = Math.min(1, Math.max(0, py / box.height));
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
            element.dataset['hover'] = '';
            if (aimed) element.dataset['aimed'] = '';
            else delete element.dataset['aimed'];
            element.style.setProperty('--px', `${px.toFixed(1)}px`);
            element.style.setProperty('--py', `${py.toFixed(1)}px`);
            if (still) return;
            element.style.setProperty('--rx', ((x - 0.5) * 2).toFixed(3));
            element.style.setProperty('--ry', ((y - 0.5) * 2).toFixed(3));
            element.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
            element.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        });
    };
    const rest = () => {
        const element = root.current;
        if (!element) return;
        cancelAnimationFrame(frame.current);
        delete element.dataset['hover'];
        delete element.dataset['aimed'];
        element.style.setProperty('--rx', '0');
        element.style.setProperty('--ry', '0');
    };
    // A click on the back turns it back, on a value too; its buttons and links do not, nor a drag that selected text.
    const onBackClick = (event: MouseEvent<HTMLDivElement>) => {
        if ((event.target as Element).closest(AIMED)) return;
        if (window.getSelection()?.toString()) return;
        turnOver(event);
    };
    const onKey = (event: KeyboardEvent<HTMLElement>) => {
        delete root.current?.dataset['quiet'];
        if (event.key === 'Escape' && flipped) {
            event.stopPropagation();
            turnOver();
        }
    };

    return (
        <article
            ref={root}
            className={`${X2_FONTS} ${cssRoot} ${shape === 'landscape' ? landscape : ''} ${corners === 'fixed' ? cornersFixed : ''} ${smallText === 'floor' ? textFloor : ''} ${story ? calmRim : ''}`}
            data-flipped={flipped || undefined}
            data-still={reduced || undefined}
            style={{ '--lean': `${flipped ? 4 : 11}deg`, '--shade': fill.base[1] } as CSSProperties}
            onPointerMove={lean}
            onPointerLeave={rest}
            onPointerCancel={rest}
            onKeyDown={onKey}
        >
            <span className={shadow} aria-hidden />
            <div className={turn}>
                <div className={cssFlip}>
                    <div className={`${side} ${front}`} inert={flipped}>
                        {story ? (
                            <StoryFront
                                room={shape === 'landscape' ? LANDSCAPE_ROOM : ROOM}
                                content={content}
                                fill={fill}
                                blockTime={blockTime}
                                state={settled ? `${state}, ${settled}` : state}
                                signer={signer}
                                lede={lede}
                            />
                        ) : (
                            <Front
                                content={content}
                                fill={fill}
                                when={when}
                                state={state}
                                signer={signer}
                                unitPlace={unitPlace}
                            />
                        )}
                        <span className={sheen} aria-hidden />
                        {FLIPS && (
                            <button
                                ref={hitRef}
                                type="button"
                                className={hit}
                                aria-pressed={flipped}
                                aria-label={`${title}. ${state}${when ? `, ${when}` : ''}. Show the details`}
                                onClick={event => turnOver(event)}
                            />
                        )}
                    </div>
                    {FLIPS && (
                        <div className={`${side} ${back}`} inert={!flipped} onClick={onBackClick}>
                            <div
                                className={`${cssCard} ${cardBack}`}
                                style={{ '--fill': fillCss(fill) } as CSSProperties}
                            >
                                <header className={backHead}>
                                    <p className={backTitle}>{title}</p>
                                    <button
                                        ref={closeRef}
                                        type="button"
                                        className={backButton}
                                        onClick={event => turnOver(event)}
                                        aria-label="Close details"
                                        title="Close"
                                    >
                                        <X2Icon name="close" size={20} />
                                    </button>
                                </header>
                                <dl className={rows}>
                                    {details.map(detail => (
                                        <DetailRow key={detail.label} detail={detail} />
                                    ))}
                                </dl>
                            </div>
                            <span className={sheen} aria-hidden />
                        </div>
                    )}
                </div>
            </div>
            {/* The turn mark: it follows the pointer and says a click turns the card over; it turns with the card. */}
            {FLIPS && (
                <span className={aim} aria-hidden>
                    <X2Icon name="flip" size={18} />
                </span>
            )}
        </article>
    );
}

function Front({
    content,
    fill,
    when,
    state,
    signer,
    unitPlace,
}: {
    content: TransactionCardContent;
    fill: Fill;
    when: string | undefined;
    state: string;
    signer: string | undefined;
    unitPlace: 'beside' | 'below';
}) {
    const figure = useFigureParts(content.figure.kind === 'amount' ? content.figure.change : undefined);
    const sub = useFigureParts(content.sub?.kind === 'amount' ? content.sub.change : undefined);
    const text = content.figure.kind === 'word' ? content.figure.text : figure.amount;
    const unit = content.figure.kind === 'word' ? undefined : figure.unit;
    const marks = useMarks(content, figure.logo, sub.logo);
    // A coin's name on a line of its own leaves the figure the measure to itself.
    const size = fitSize(text, unitPlace === 'beside' ? unit : undefined);
    return (
        <div
            className={cssCard}
            style={
                {
                    '--fill': fillCss(fill),
                    '--ink-a': fill.ink[0],
                    '--ink-b': fill.ink[1],
                    '--size': size,
                } as CSSProperties
            }
        >
            <header className={head}>
                <p className={cssLabel}>
                    <span>{content.label[0]}</span>
                    {content.label[1] && (
                        <span>
                            <ToLine text={content.label[1]} recipient={content.recipient} />
                        </span>
                    )}
                </p>
                <Marks logos={marks} />
            </header>
            <div className={middle}>
                <p className={cssAmount}>
                    <span className={cssFigure}>
                        <FigureText text={text} />
                    </span>
                    {unit && unitPlace === 'beside' && <span className={cssUnit}>{unit}</span>}
                </p>
                {unit && unitPlace === 'below' && <p className={unitLine}>{unit}</p>}
                {content.sub?.kind === 'text' && <p className={cssSub}>{content.sub.text}</p>}
                {content.sub?.kind === 'amount' && (
                    <p className={cssSub}>{`${content.sub.prefix}${sub.amount} ${sub.unit}`}</p>
                )}
            </div>
            {/* The foot: when and how it went on the left, who signed it on the right, each a quiet word over the fact. */}
            <footer className={foot}>
                <div className={cssStatus}>
                    {when && <p className={cssWhen}>{when}</p>}
                    <p className={cssState}>
                        <span>{state}</span>
                        <X2Icon name={state === 'Failed' ? 'failed' : 'landed'} size={16} />
                    </p>
                </div>
                {signer && (
                    <p className={cssSigner}>
                        <span>Signed by</span>
                        <CardAddress address={signer} />
                    </p>
                )}
            </footer>
        </div>
    );
}

/**
 * The story front: the program top left and the coins' marks top right; the verb and the amount in one line, set to
 * the measure (or the verb over the amount, when one line would set them too small), with to whom and for what under
 * it, all from the left edge; at the foot, the date over the status on the left and who signed it on the right.
 */
function StoryFront({
    content,
    fill,
    room,
    blockTime,
    state,
    signer,
    lede,
}: {
    content: TransactionCardContent;
    fill: Fill;
    /** The width the line may take, in the card's units: the portrait card's, or the landscape card's. */
    room: number;
    blockTime: number | undefined;
    state: string;
    signer: string | undefined;
    lede: ReactNode;
}) {
    const figure = useFigureParts(content.figure.kind === 'amount' ? content.figure.change : undefined);
    const sub = useFigureParts(content.sub?.kind === 'amount' ? content.sub.change : undefined);
    const marks = useMarks(content, figure.logo, sub.logo);
    // A failure says the word alone; "Signed" stands without the 0 the amount card shows.
    const verb = content.failed ? undefined : content.label[0];
    const amount = content.figure.kind === 'amount' ? figure.amount : content.failed ? content.figure.text : undefined;
    // The coin is named in the line's own size: the story reads as one sentence, not a figure and its unit.
    const unit = content.figure.kind === 'amount' ? figure.unit : undefined;
    const sum = [amount, unit].filter(Boolean).join(' ');
    const line = [verb, sum].filter(Boolean).join(' ');
    const oneLine = fitSize(line, undefined, room);
    const stacked = oneLine < STACK_BELOW && verb !== undefined && sum !== '';
    const size = stacked ? Math.min(fitSize(verb, undefined, room), fitSize(sum, undefined, room)) : oneLine;
    const to = content.label[1]?.startsWith('to ') ? content.label[1] : undefined;
    const date = blockTime === undefined ? undefined : DATE.format(new Date(blockTime * 1000));
    return (
        <div
            className={cssCard}
            style={
                {
                    '--fill': fillCss(fill),
                    '--ink-a': fill.ink[0],
                    '--ink-b': fill.ink[1],
                    '--size': size,
                } as CSSProperties
            }
        >
            <header className={head}>
                <p className={cssLabel}>
                    <span>Transaction</span>
                    {content.where && <span>{content.where}</span>}
                </p>
                <Marks logos={marks} />
            </header>
            <div className={`${middle} ${storyMiddle}`}>
                <p className={`${cssAmount} ${storyLine}`}>
                    <span className={cssFigure}>
                        {stacked ? (
                            <>
                                {verb}
                                <br />
                                <FigureText text={sum} />
                            </>
                        ) : (
                            <FigureText text={line} />
                        )}
                    </span>
                </p>
                {lede ? (
                    <p className={`${cssSub} ${storySub}`}>{lede}</p>
                ) : (
                    to && (
                        <p className={`${cssSub} ${storySub}`}>
                            <ToLine text={to} recipient={content.recipient} />
                        </p>
                    )
                )}
                {content.sub?.kind === 'amount' && (
                    <p className={`${cssSub} ${storySub}`}>{`${content.sub.prefix}${sub.amount} ${sub.unit}`}</p>
                )}
                {content.sub?.kind === 'text' && <p className={`${cssSub} ${storySub}`}>{content.sub.text}</p>}
            </div>
            <footer className={foot}>
                <div className={cssStatus}>
                    {date && <p className={cssWhen}>{date}</p>}
                    <p className={cssState}>
                        <span>{state}</span>
                        <X2Icon name={content.failed ? 'failed' : 'landed'} size={16} />
                    </p>
                </div>
                {signer && (
                    <p className={cssSigner}>
                        <span>Signed by</span>
                        <CardAddress address={signer} />
                    </p>
                )}
            </footer>
        </div>
    );
}

/** "to" and the account a transfer went to, the address a link; any other line as it is. */
function ToLine({ text, recipient }: { text: string; recipient: string | undefined }) {
    if (!recipient || text !== `to ${shortAddress(recipient)}`) return text;
    return (
        <>
            {'to '}
            <CardAddress address={recipient} />
        </>
    );
}

/** A short address linked to its page, in the card's ink with a 1px underline, and raised over the card's flip. */
function CardAddress({ address }: { address: string }) {
    const path = useClusterPath({ pathname: `/address/${address}` });
    return (
        <Link href={path} title={address} className={cssAddress}>
            {shortAddress(address)}
        </Link>
    );
}

/** The coins' marks, overlapping, top right; nothing when no coin has a logo. */
function Marks({ logos }: { logos: string[] }) {
    if (logos.length === 0) return undefined;
    return (
        <span className={chips} aria-hidden>
            {logos.map(logo => (
                // eslint-disable-next-line @next/next/no-img-element -- a token's logo from its metadata, any host.
                <img key={logo} src={logo} alt="" className={chip} />
            ))}
        </span>
    );
}

// A swap shows what left, then what arrived, as explorer2 does; the rest, the coins in the order they are told.
function useMarks(content: TransactionCardContent, figureLogo?: string, subLogo?: string): string[] {
    return (content.label[0] === 'Swapped' ? [subLogo, figureLogo] : [figureLogo, subLogo]).filter(
        (logo): logo is string => Boolean(logo),
    );
}

/** The size, in shares of the card's width, that sets a line and its unit in the card's room, up to the figure's. */
function fitSize(text: string, unit: string | undefined, room = ROOM): number {
    return Math.min(FIGURE, (room - unitWidth(unit)) / (emWidth(text) + (unit ? 0.06 : 0)));
}

// Under this size one line of the story reads too small, and the verb takes a line of its own over the amount.
const STACK_BELOW = 13;
// The landscape card is 100 / 0.64 units wide (its unit is the portrait card's of the same height), less its padding.
const LANDSCAPE_ROOM = 143;
const DATE = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC', year: 'numeric' });

/** A line of the back: its name, its value (a link when it opens a page), and a copy button when it has one. */
function DetailRow({ detail }: { detail: CardDetailRow }) {
    const href = useClusterPath({ pathname: detail.href ?? '' });
    return (
        <div className={row} data-mono={detail.mono || undefined}>
            <dt>{detail.label}</dt>
            <dd title={detail.copy ?? detail.value}>
                {detail.href ? <Link href={href}>{detail.value}</Link> : detail.value}
            </dd>
            {detail.copy && <CopyButton value={detail.copy} label={detail.label} />}
        </div>
    );
}

/** Copies the full value and shows a tick for a moment. */
function CopyButton({ value, label }: { value: string; label: string }) {
    const [done, setDone] = useState(false);
    useEffect(() => {
        if (!done) return;
        const timer = window.setTimeout(() => setDone(false), 1600);
        return () => window.clearTimeout(timer);
    }, [done]);
    return (
        <button
            type="button"
            className={cssCopy}
            data-done={done || undefined}
            aria-label={done ? `${label} copied` : `Copy ${label.toLowerCase()}`}
            title={done ? 'Copied' : `Copy ${label.toLowerCase()}`}
            onClick={() => navigator.clipboard.writeText(value).then(() => setDone(true))}
        >
            <X2Icon name={done ? 'copied' : 'copy'} size={20} />
        </button>
    );
}

/** The figure's points and commas, tightened: at this weight Geist sets them loose. */
function FigureText({ text }: { text: string }) {
    return (
        <>
            {[...text].map((char, index) =>
                char === '.' || char === ',' ? (
                    // The figure's characters, in the order they are read; nothing reorders them.
                    <span key={index} className={pt}>
                        {char}
                    </span>
                ) : (
                    char
                ),
            )}
        </>
    );
}

/** The amount without its sign, the token's symbol (the short mint while none is known), and its logo when known. */
function useFigureParts(change: BalanceChange | undefined): {
    amount: string;
    unit: string;
    logo?: string | undefined;
} {
    const mint = change?.kind === 'token' ? change.mint : undefined;
    const multiplier = getAmountMultiplier(useScaledUiAmountMultiplier(mint));
    const { cluster, genesisHash } = useCluster();
    const mints = useMemo(() => (mint ? [mint] : []), [mint]);
    const tokenInfo = useTokenInfos({ cluster, genesisHash, includeOnChainFallback: true, mints }).tokenInfos.get(
        mint ?? '',
    );
    if (!change) return { amount: '', unit: '' };
    if (change.kind === 'sol') {
        return { amount: formatOutcomeAmount(change.delta.dividedBy(LAMPORTS_PER_SOL)), unit: 'SOL' };
    }
    return {
        amount: formatOutcomeAmount(change.delta.multipliedBy(multiplier)),
        logo: tokenInfo?.logoURI,
        unit: tokenInfo?.symbol || tokenInfo?.name || shortAddress(change.mint),
    };
}

function useReducedMotion(): boolean {
    const [reduced, setReduced] = useState(false);
    useEffect(() => {
        const query = matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => setReduced(query.matches);
        update();
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);
    return reduced;
}

// What on the back is aimed at rather than turned by, and where the back holds still under the pointer.
const AIMED = 'button, a';
const HOLD = `.${rows}, button, a`;

// Geist's advances at weight 200, in em, measured by explorer2 in Chrome; the figure's tracking and the tightened
// point come off.
const ADVANCE = new Map(
    Object.entries({
        ',': 0.175,
        '.': 0.173,
        '0': 0.653,
        '1': 0.362,
        '2': 0.618,
        '3': 0.61,
        '4': 0.605,
        '5': 0.617,
        '6': 0.59,
        '7': 0.501,
        '8': 0.601,
        '9': 0.59,
    }),
);
const TRACK = 0.04;
const POINT = 0.032;
// Every figure is set at one size; only a figure too long for the card steps down. The room for figure, gap and unit
// is in shares of the card's width; the unit is Geist 300 at 4.6, about 0.68 em a letter.
const FIGURE = 23;
const ROOM = 86;

function emWidth(figure: string): number {
    if (figure === 'Failed') return 2.655 - 6 * TRACK;
    let width = 0;
    for (const char of figure) {
        width += (ADVANCE.get(char) ?? 0.56) - TRACK - (char === '.' || char === ',' ? POINT : 0);
    }
    return width;
}

function unitWidth(unit: string | undefined): number {
    return unit ? unit.length * 0.68 * 4.6 : 0;
}
