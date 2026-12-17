// REVIEW(HOO-1701): explorer2's type and colours for the explorer2 page layout; remove with that layout if it loses.
/**
 * explorer2's dark theme, as its Pro page computes it: the ground, the ink and the quiet ink, the hairline, and the two
 * states with their soft grounds. Classes, so Tailwind sees them whole.
 */
export const X2 = {
    display: '[font-family:var(--x2-display)]',

    /** A card's frame: one hairline, square corners. */
    frame: 'border border-solid border-[rgba(255,255,255,0.08)]',

    ground: 'bg-[#0c0c0f]',

    /** The page's title. */
    h1: 'm-0 text-[28px] font-medium leading-8 tracking-[-0.03em] [text-wrap:balance] md:text-[40px] md:leading-[48px]',

    /** A section's title. */
    h2: 'm-0 text-[20px] font-medium leading-7 tracking-[-0.02em]',

    label: 'text-sm leading-5 text-[#a0a0aa]',

    /** A hairline between parts. */
    line: 'border-0 border-t border-solid border-[rgba(255,255,255,0.08)]',

    mono: '[font-family:var(--x2-mono)] tabular-nums',

    muted: 'text-[#a0a0aa]',

    /** The wrapper: Geist and the ink; the faces' variables come from explorer2-fonts. */
    root: '[font-family:var(--x2-text)] text-[#f2f2ee]',
};

export const X2_STATE = {
    failed: { color: '#ff6b61', soft: '#33130f' },
    success: { color: '#3dd68c', soft: '#0f2a1d' },
};
