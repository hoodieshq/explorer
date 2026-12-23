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

// One numbering through every layout, layout 13's each on its own. The review settled on one, the rimmed head, which keeps
// its number 8; the rest are set aside, behind the design menu's Hidden toggle, and open by `?layout=` too.
// `study` names one of layout 13's by the number it was reviewed under, which the stored choice keeps.
const COMPARED: readonly LayoutEntry[] = [
    { hidden: true, name: 'Pro, story card', variant: 'explorer2-pro-story' },
    { hidden: true, name: 'Pro, wide', variant: 'explorer2-pro-wide' },
    { hidden: true, name: 'explorer2 Tron', variant: 'explorer2-tron' },
    { hidden: true, name: 'Top block, stamp', study: 4, variant: 'explorer2-study' },
    { hidden: true, name: 'Top block, plate cards', study: 14, variant: 'explorer2-study' },
    { hidden: true, name: 'Top block, one card', study: 16, variant: 'explorer2-study' },
    { hidden: true, name: 'Top block, buttons row', study: 18, variant: 'explorer2-study' },
    { name: 'Top block, buttons row, rimmed head', study: 21, variant: 'explorer2-study' },
    { hidden: true, name: 'Top block, buttons row, tinted head', study: 20, variant: 'explorer2-study' },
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

type LayoutEntry = { name: string; variant: HeaderVariant; study?: number; hidden?: boolean };

export type NumberedLayout = LayoutEntry & { number: number; hidden: boolean };

export const LAYOUTS: readonly NumberedLayout[] = [
    ...COMPARED.map(layout => ({ ...layout, hidden: layout.hidden ?? false })),
    ...SET_ASIDE.map(layout => ({ ...layout, hidden: true })),
].map((layout, index) => ({ ...layout, number: index + 1 }));

/** Layout 13's layouts the review still shows, by the number each was reviewed under. */
export const SHOWN_STUDIES: readonly number[] = LAYOUTS.flatMap(({ hidden, study }) =>
    hidden || study === undefined ? [] : [study],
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
 * Layouts 8 to 12: Transaction details folds, and the page's tabs, under explorer2's names, start with a Summary tab for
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
 * receipt's buttons, and the fee kept for Transaction details.
 */
export function hasExplorer2Parts(variant: HeaderVariant): boolean {
    return isExplorer2Pro(variant) || variant === 'explorer2-page';
}

/** The layouts that show explorer2's transaction card, and so the menu's Card switch. */
export function hasExplorer2Card(variant: HeaderVariant): boolean {
    return hasExplorer2Parts(variant) && variant !== 'explorer2-blocks' && variant !== 'explorer2-study';
}

/** Which of layout 13's layouts is shown, by the number it was reviewed under. */
export const topStudyAtom = atomWithStorage<number>('hoo-1701:top-study:2', 21);

// The layout the review settled on, until the menu or a link picks another; the keys end in 2 so a browser that stored a
// layout since set aside opens on it too. The tests keep the current header, which they were written for.
export const headerVariantAtom = atomWithStorage<HeaderVariant>(
    'hoo-1701:header-variant:2',
    process.env['VITEST'] ? 'current' : 'explorer2-study',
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

/**
 * REVIEW(HOO-1701): whether the Accounts and Tokens cards list only the rows whose balance changed, as explorer2 does,
 * the rest behind a button.
 */
export const foldUnchangedAtom = atomWithStorage<boolean>('hoo-1701:fold-unchanged', false);

/** REVIEW(HOO-1701): whether the SOL and token balance changes stand as two blocks of their own after the header. */
export const balanceBlocksAtom = atomWithStorage<boolean>('hoo-1701:balance-blocks', false);

/**
 * REVIEW(HOO-1701): layout 8's motions, compared: the intents falling as pixels while the model writes, on or off. The
 * key ends in 2 so a browser that stored the earlier default, on, starts with it off too.
 */
export const pixelLettersAtom = atomWithStorage<boolean>('hoo-1701:pixel-letters:2', false);

/**
 * REVIEW(HOO-1701): how the answer's ground comes. `noise` is the one kept: no wave, the ground fades in and specks of
 * its grain twinkle while the model writes. The smooth wave and the one built of pixels are the ones it was picked
 * over; they go before the external PR.
 */
export type WaveLook = 'smooth' | 'pixels' | 'noise';
export const waveLookAtom = atomWithStorage<WaveLook>('hoo-1701:wave-look', 'noise');

/** REVIEW(HOO-1701): 13.18, 13.19 and 13.20 put Explain it in the head's line, with its answer in purple. */
export function hasExplainInHead(variant: HeaderVariant, study: number): boolean {
    return variant === 'explorer2-study' && [18, 19, 20, 21].includes(study);
}

/** REVIEW(HOO-1701): 13.16, 13.18, 13.19 and 13.20 say how settled it is in Transaction details, not after the status. */
export function hasConfirmationInFees(variant: HeaderVariant, study: number): boolean {
    return variant === 'explorer2-study' && [16, 18, 19, 20, 21].includes(study);
}

/** REVIEW(HOO-1701): 13.16, 13.18, 13.19 and 13.20 set Inspect, the raw data and the receipt as icons until `md`. */
export function hasIconButtonsOnPhone(variant: HeaderVariant, study: number): boolean {
    // Layouts 3, 4 and 5 take 7's buttons (18's) too.
    if (variant === 'explorer2-tron') return true;
    return variant === 'explorer2-study' && [4, 14, 16, 18, 19, 20, 21].includes(study);
}

/** Which of layout 13's layouts is shown. */
export function useTopStudy(): number {
    return useAtomValue(topStudyAtom);
}

export type HeaderFact = 'status' | 'signature' | 'slot' | 'fee' | 'timestamp';

const ALL_FACTS: readonly HeaderFact[] = ['status', 'signature', 'slot', 'fee', 'timestamp'];

/**
 * What the page header already says, so the Summary leaves it out. The middle and the explorer2 layouts show the
 * facts and the status; explorer2 Pro and explorer2 page all but the fee, which their Transaction details card keeps; the
 * current one, framed or not, says only that the transaction failed.
 */
export function getFactsInHeader(variant: HeaderVariant, failed: boolean): ReadonlySet<HeaderFact> {
    if (hasExplorer2Parts(variant)) {
        return new Set(ALL_FACTS.filter(fact => fact !== 'fee'));
    }
    if (variant !== 'current' && variant !== 'framed') return new Set(ALL_FACTS);
    return new Set<HeaderFact>(failed ? ['status'] : []);
}
