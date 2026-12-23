// REVIEW(HOO-1701): goes with the header layouts compared in review.
import {
    getFactsInHeader,
    hasExplorer2Card,
    hasExplorer2Parts,
    hasHero,
    hasRail,
    type HeaderVariant,
    isExplorer2Pro,
    isExplorer2Story,
    LAYOUTS,
} from '../header-variant';

describe('getFactsInHeader', () => {
    it('should leave every Summary row in place under the current header of a successful transaction', () => {
        expect([...getFactsInHeader('current', false)]).toEqual([]);
    });

    it('should take the status out when the current header says the transaction failed', () => {
        expect([...getFactsInHeader('current', true)]).toEqual(['status']);
    });

    it('should treat the framed current header as the current one', () => {
        expect([...getFactsInHeader('framed', false)]).toEqual([]);
        expect([...getFactsInHeader('framed', true)]).toEqual(['status']);
    });

    it.each(['middle', 'explorer2', 'explorer2-side', 'explorer2-split'] as const)(
        'should take out every fact the %s header shows',
        variant => {
            expect([...getFactsInHeader(variant, false)]).toEqual(['status', 'signature', 'slot', 'fee', 'timestamp']);
        },
    );

    it.each([
        'explorer2-pro',
        'explorer2-page',
        'explorer2-pro-programs',
        'explorer2-pro-story',
        'explorer2-pro-wide',
        'explorer2-blocks',
        'explorer2-tron',
        'explorer2-pro-rail',
        'explorer2-study',
    ] as const)('should leave the fee to the Transaction details card under the %s header', variant => {
        expect([...getFactsInHeader(variant, false)]).toEqual(['status', 'signature', 'slot', 'timestamp']);
    });
});

describe('LAYOUTS', () => {
    it('should number the layouts through, so a review can name one by its number', () => {
        expect(LAYOUTS.map(({ number }) => number)).toEqual(LAYOUTS.map((_, index) => index + 1));
    });

    it('should show the rimmed head alone, under the number it was reviewed by', () => {
        expect(LAYOUTS.filter(({ hidden }) => !hidden)).toMatchObject([{ number: 8, study: 21 }]);
    });

    it('should list every header layout', () => {
        expect(new Set(LAYOUTS.map(({ variant }) => variant))).toEqual(new Set(VARIANTS));
    });
});

describe('isExplorer2Pro', () => {
    it('should count explorer2 Pro and the layouts built on it, and not explorer2 page', () => {
        expect(VARIANTS.filter(value => isExplorer2Pro(value))).toEqual([
            'explorer2-pro',
            'explorer2-pro-programs',
            'explorer2-pro-story',
            'explorer2-pro-wide',
            'explorer2-blocks',
            'explorer2-tron',
            'explorer2-pro-rail',
            'explorer2-study',
        ]);
        expect(hasExplorer2Card('explorer2-page')).toBe(true);
        expect(hasExplorer2Card('explorer2')).toBe(false);
    });

    it('should give explorer2 blocks explorer2 parts with no card, so the menu offers no Card switch', () => {
        expect(hasExplorer2Parts('explorer2-blocks')).toBe(true);
        expect(hasExplorer2Card('explorer2-blocks')).toBe(false);
    });
});

describe('isExplorer2Story', () => {
    it('should count the story layouts, 8 to 13, and not the Pro layouts before them', () => {
        expect(VARIANTS.filter(value => isExplorer2Story(value))).toEqual([
            'explorer2-pro-story',
            'explorer2-pro-wide',
            'explorer2-blocks',
            'explorer2-tron',
            'explorer2-pro-rail',
            'explorer2-study',
        ]);
    });
});

describe('hasRail', () => {
    it('should count the layouts with a rail, 9 and 12', () => {
        expect(VARIANTS.filter(value => hasRail(value))).toEqual(['explorer2-pro-wide', 'explorer2-pro-rail']);
    });
});

describe('hasHero', () => {
    it('should count the layouts that open on a hero, 10, 11 and 13', () => {
        expect(VARIANTS.filter(value => hasHero(value))).toEqual([
            'explorer2-blocks',
            'explorer2-tron',
            'explorer2-study',
        ]);
    });
});

// Every header layout, in the order they were added.
const VARIANTS: readonly HeaderVariant[] = [
    'current',
    'explorer2',
    'explorer2-side',
    'explorer2-split',
    'explorer2-pro',
    'explorer2-page',
    'explorer2-pro-programs',
    'explorer2-pro-story',
    'explorer2-pro-wide',
    'explorer2-blocks',
    'explorer2-tron',
    'explorer2-pro-rail',
    'explorer2-study',
    'framed',
    'middle',
];
