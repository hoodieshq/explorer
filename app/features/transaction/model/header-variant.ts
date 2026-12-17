// REVIEW(HOO-1701): the header layouts compared in review; remove with the design menu before the external PR.
import { useAtomValue } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

export type HeaderVariant =
    | 'current'
    | 'framed'
    | 'explorer2'
    | 'explorer2-side'
    | 'explorer2-split'
    | 'explorer2-pro'
    | 'explorer2-page'
    | 'explorer2-pro-programs'
    | 'explorer2-pro-story'
    | 'explorer2-pro-wide'
    | 'explorer2-blocks'
    | 'explorer2-tron'
    | 'explorer2-pro-rail'
    | 'explorer2-study'
    | 'middle';

// One numbering through every layout, layout 13's each on its own: the ones the review still compares first, in the
// order the pill after the logo steps through them, then the ones set aside, behind the design menu's Hidden toggle.
// `study` names one of layout 13's by the number it was reviewed under, which the stored choice keeps.
const COMPARED: readonly LayoutEntry[] = [
    { name: 'Pro, story card', variant: 'explorer2-pro-story' },
    { name: 'Pro, wide', variant: 'explorer2-pro-wide' },
    { name: 'explorer2 Tron', variant: 'explorer2-tron' },
    { name: 'Top block, stamp', study: 4, variant: 'explorer2-study' },
    { name: 'Top block, plate cards', study: 14, variant: 'explorer2-study' },
    { name: 'Top block, one card', study: 16, variant: 'explorer2-study' },
    { name: 'Top block, buttons row', study: 18, variant: 'explorer2-study' },
];

const SET_ASIDE: readonly LayoutEntry[] = [
    { name: 'Current', variant: 'current' },
    { name: 'explorer2', variant: 'explorer2' },
    { name: 'explorer2 side', variant: 'explorer2-side' },
    { name: 'explorer2 split', variant: 'explorer2-split' },
    { name: 'explorer2 Pro', variant: 'explorer2-pro' },
    { name: 'explorer2 page', variant: 'explorer2-page' },
    { name: 'Pro, programs', variant: 'explorer2-pro-programs' },
    { name: 'explorer2 blocks', variant: 'explorer2-blocks' },
    { name: 'Pro, rail facts', variant: 'explorer2-pro-rail' },
    { name: 'Top block, grid sheet', study: 1, variant: 'explorer2-study' },
    { name: 'Top block, hero strip', study: 2, variant: 'explorer2-study' },
    { name: 'Top block, bento', study: 3, variant: 'explorer2-study' },
    { name: 'Top block, chip line', study: 10, variant: 'explorer2-study' },
    { name: 'Top block, plate', study: 13, variant: 'explorer2-study' },
    { name: 'Top block, quiet cards', study: 15, variant: 'explorer2-study' },
    { name: 'Top block, one card row', study: 17, variant: 'explorer2-study' },
    { name: 'Top block, status on top', study: 19, variant: 'explorer2-study' },
    { name: 'Current framed', variant: 'framed' },
    { name: 'Middle', variant: 'middle' },
];

type LayoutEntry = { name: string; variant: HeaderVariant; study?: number };

export type NumberedLayout = LayoutEntry & { number: number; hidden: boolean };

export const LAYOUTS: readonly NumberedLayout[] = [
    ...COMPARED.map(layout => ({ ...layout, hidden: false })),
    ...SET_ASIDE.map(layout => ({ ...layout, hidden: true })),
].map((layout, index) => ({ ...layout, number: index + 1 }));

/** The stops the pill after the logo steps through: the layouts still compared. */
export const STUDY_STOPS: readonly NumberedLayout[] = LAYOUTS.filter(layout => !layout.hidden);

/** Layout 13's layouts the review still compares, by the number each was reviewed under. */
export const SHOWN_STUDIES: readonly number[] = STUDY_STOPS.flatMap(layout =>
    layout.study === undefined ? [] : [layout.study],
);

/**
 * explorer2 Pro and the layouts built on it: 7 sets the programs, Explain and the failure in a block of their own, 8
 * does that too and lets the card tell what happened, 9 takes 8 across the whole page. 10 keeps 8's parts with no card,
 * in explorer2's rows, each a block of its own. 11 is explorer2's Tron stage, with the card of the result alone. 12 is
 * 9 with the head moved into the rail: the status, the outcome, the facts and the buttons under the card. 13 studies
 * layouts of 10's top block, one shown at a time.
 */
export function isExplorer2Pro(variant: HeaderVariant): boolean {
    return (
        variant === 'explorer2-pro' ||
        variant === 'explorer2-pro-programs' ||
        variant === 'explorer2-pro-story' ||
        variant === 'explorer2-pro-wide' ||
        variant === 'explorer2-blocks' ||
        variant === 'explorer2-tron' ||
        variant === 'explorer2-pro-rail' ||
        variant === 'explorer2-study'
    );
}

/**
 * Layouts 8 to 12: Fees and compute folds, and the page's tabs, under explorer2's names, start with a Summary tab for
 * the head. 8 and 9 let the card tell what happened.
 */
export function isExplorer2Story(variant: HeaderVariant): boolean {
    return (
        variant === 'explorer2-pro-story' ||
        variant === 'explorer2-pro-wide' ||
        variant === 'explorer2-blocks' ||
        variant === 'explorer2-tron' ||
        variant === 'explorer2-pro-rail' ||
        variant === 'explorer2-study'
    );
}

/** Layouts 9 and 12 take the page's width, with the card and the tabs down a rail on the left. */
export function hasRail(variant: HeaderVariant): boolean {
    return variant === 'explorer2-pro-wide' || variant === 'explorer2-pro-rail';
}

/**
 * Layouts 10, 11 and 13 open on a hero as wide as the window: Explain it is its call to action and answers in it, Inspect,
 * the raw data and the receipt follow it, and the page's tabs let the hero show through until they stick.
 */
export function hasHero(variant: HeaderVariant): boolean {
    return variant === 'explorer2-blocks' || variant === 'explorer2-tron' || variant === 'explorer2-study';
}

/**
 * The layouts made of explorer2's parts: the answer as a disclosure under sentence-case labels, Inspect beside the
 * receipt's buttons, and the fee kept for Fees and compute.
 */
export function hasExplorer2Parts(variant: HeaderVariant): boolean {
    return isExplorer2Pro(variant) || variant === 'explorer2-page';
}

/** The layouts that show explorer2's transaction card, and so the menu's Card switch. */
export function hasExplorer2Card(variant: HeaderVariant): boolean {
    return hasExplorer2Parts(variant) && variant !== 'explorer2-blocks' && variant !== 'explorer2-study';
}

/** Which of layout 13's layouts is shown, by the number it was reviewed under. */
export const topStudyAtom = atomWithStorage<number>('hoo-1701:top-study', 1);

// Layout 1, the first compared, until the menu or the pill picks another. The tests keep the current header, which
// they were written for.
export const headerVariantAtom = atomWithStorage<HeaderVariant>(
    'hoo-1701:header-variant',
    process.env['VITEST'] ? 'current' : 'explorer2-pro-story',
);

export function useHeaderVariant(): HeaderVariant {
    return useAtomValue(headerVariantAtom);
}

/** Whether the explorer2 Pro layout shows explorer2's transaction card beside its header. */
export const headerCardAtom = atomWithStorage<boolean>('hoo-1701:header-card', true);

export function useHeaderCard(): boolean {
    return useAtomValue(headerCardAtom);
}

/** Whether the header shows the transaction's memo, in every layout; off, it reads as a transaction without one. */
export const headerMemoAtom = atomWithStorage<boolean>('hoo-1701:header-memo', true);

export function useHeaderMemo(): boolean {
    return useAtomValue(headerMemoAtom);
}

/** REVIEW(HOO-1701): 13.18 and 13.19 put Explain it in the head's line, with its answer in purple. */
export function hasExplainInHead(variant: HeaderVariant, study: number): boolean {
    return variant === 'explorer2-study' && (study === 18 || study === 19);
}

/** REVIEW(HOO-1701): 13.16, 13.18 and 13.19 set Inspect, the raw data and the receipt as icons until `md`. */
export function hasIconButtonsOnPhone(variant: HeaderVariant, study: number): boolean {
    return variant === 'explorer2-study' && (study === 16 || study === 18 || study === 19);
}

/** Which of layout 13's layouts is shown. */
export function useTopStudy(): number {
    return useAtomValue(topStudyAtom);
}

export type HeaderFact = 'status' | 'signature' | 'slot' | 'fee' | 'timestamp';

const ALL_FACTS: readonly HeaderFact[] = ['status', 'signature', 'slot', 'fee', 'timestamp'];

/**
 * What the page header already says, so the Summary leaves it out. The middle and the explorer2 layouts show the
 * facts and the status; explorer2 Pro and explorer2 page all but the fee, which their Fees and compute card keeps; the
 * current one, framed or not, says only that the transaction failed.
 */
export function getFactsInHeader(variant: HeaderVariant, failed: boolean): ReadonlySet<HeaderFact> {
    if (hasExplorer2Parts(variant)) {
        return new Set(ALL_FACTS.filter(fact => fact !== 'fee'));
    }
    if (variant !== 'current' && variant !== 'framed') return new Set(ALL_FACTS);
    return new Set<HeaderFact>(failed ? ['status'] : []);
}
