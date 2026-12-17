// REVIEW(HOO-1701): the transaction cards' light, after explorer2's fills (project/ui/carousel/fill.ts); remove with
// the card layouts if they lose.

type Glow = { at: [number, number]; size: [number, number]; color: string; alpha: number };
export type Fill = { base: [string, string, string]; glows: Glow[]; ink: [string, string] };

const pool = (color: string, alpha = 0.72): Glow => ({ alpha, at: [0.5, 1.02], color, size: [0.95, 0.3] });

// A success: deep green to the page's own success green, a mint glow in the corner. explorer2 colours a card by its
// coins; here the colour says only how it ended.
export const SUCCESS: Fill = {
    base: ['#03302a', '#0b6e52', '#14875c'],
    glows: [
        { alpha: 0.8, at: [0, 0.86], color: '#14a874', size: [0.95, 0.62] },
        { alpha: 0.55, at: [1, 0.6], color: '#2fb8a0', size: [0.62, 0.5] },
        pool('#04362c', 0.7),
        { alpha: 0.92, at: [1, 0], color: '#b8ffd9', size: [0.64, 0.45] },
    ],
    ink: ['#f0fff6', '#c9f5e0'],
};

// explorer2's failure: maroon to coral, never the red of an alarm.
export const FAILED: Fill = {
    base: ['#2a0610', '#7a1024', '#b0261c'],
    glows: [
        { alpha: 0.8, at: [0, 0.86], color: '#cf3a26', size: [0.95, 0.62] },
        { alpha: 0.5, at: [1, 0.6], color: '#f0508e', size: [0.62, 0.5] },
        pool('#3a0812'),
        { alpha: 0.92, at: [1, 0], color: '#ffb48e', size: [0.62, 0.45] },
    ],
    ink: ['#fff1e8', '#ffd2c4'],
};

/**
 * REVIEW(HOO-1701): layout 8's card, with fewer lights: the glow low on the left and the pool at the foot stay, the
 * bright corner and the glow on the right go.
 */
export function calm(fill: Fill): Fill {
    const [left, , pool] = fill.glows;
    return { ...fill, glows: [left, pool].filter((glow): glow is Glow => glow !== undefined) };
}

// A glow fades the way light does, not in a straight line: five stops stand in for the curve.
const FALL: [number, number][] = [
    [0, 1],
    [0.22, 0.82],
    [0.48, 0.45],
    [0.74, 0.13],
    [1, 0],
];

export function fillCss(fill: Fill): string {
    const glows = [...fill.glows].reverse().map(({ alpha, at, color, size }) => {
        const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
        const stops = FALL.map(
            ([stop, k]) => `rgb(${r} ${g} ${b} / ${Math.round(alpha * k * 1000) / 1000}) ${percent(stop)}`,
        );
        return `radial-gradient(ellipse ${percent(size[0])} ${percent(size[1])} at ${percent(at[0])} ${percent(at[1])}, ${stops.join(', ')})`;
    });
    return [...glows, `linear-gradient(180deg, ${fill.base[0]} 0%, ${fill.base[1]} 55%, ${fill.base[2]} 100%)`].join(
        ', ',
    );
}

/**
 * REVIEW(HOO-1701): layout 10's hero, lit as the card is: its low glow from the top left and its middle colour across,
 * both fading to nothing at the foot, so the page under it takes over.
 */
export function heroCss(fill: Fill): string {
    const [glow] = fill.glows;
    const layers = [
        glow && `radial-gradient(ellipse 70% 100% at 12% 0%, ${rgba(glow.color, 0.38)}, ${rgba(glow.color, 0)} 70%)`,
        `linear-gradient(180deg, ${rgba(fill.base[1], 0.55)} 0%, ${rgba(fill.base[0], 0.3)} 55%, ${rgba(fill.base[0], 0)} 100%)`,
    ];
    return layers.filter(Boolean).join(', ');
}

function rgba(color: string, alpha: number): string {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    return `rgb(${r} ${g} ${b} / ${alpha})`;
}

function percent(share: number): string {
    return `${Math.round(share * 1000) / 10}%`;
}
