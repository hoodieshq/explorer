'use client';

import { cva } from 'class-variance-authority';
import { useEffect, useState } from 'react';

/**
 * REVIEW(HOO-1701): what layout 13 shows while the model writes its answer: a small field, half full from the start,
 * where pixels fall from the top and drop out at the bottom, each at its own pace, now and then a step aside. A pixel
 * waits while the place under it is taken, so they bunch into shapes that drift down together. Now and then a gust
 * blows them sideways for a few steps and holds their fall. Some are dimmer, which gives the field depth. Still, on
 * its first state, for a reader who asks for less motion. In the toggle's colour.
 */
export function PixelLoader({ tone = 'accent' }: { tone?: 'accent' | 'violet' }) {
    const cells = useFall();
    return (
        <span aria-hidden className={gridVariants({ tone })}>
            {cells.map((state, index) => (
                // The field's cells never move or change in number, so the position is the cell.

                <span key={index} className={cellVariants({ state })} />
            ))}
        </span>
    );
}

const COLUMNS = 12;
export const ROWS = 6;
export const TICK = 140;

// 2px pixels, 1px apart: 35 by 17px, as tall as the line beside it.
const gridVariants = cva('grid shrink-0 grid-cols-[repeat(12,2px)] grid-rows-[repeat(6,2px)] gap-px', {
    variants: { tone: { accent: 'text-[#1dd79b]', violet: 'text-[#c39bff]' } },
});
// A pixel fades in and out over part of a step, so it reads as moving rather than flickering.
const cellVariants = cva('bg-current transition-opacity duration-100', {
    variants: { state: { bright: 'opacity-100', dim: 'opacity-50', off: 'opacity-0' } },
});

type Pixel = { x: number; y: number; pace: number; dim: boolean };
export type Weather = { pixels: Pixel[]; wind: number; gust: number };
type CellState = 'bright' | 'dim' | 'off';

// How likely a step is to: start a gust, move a pixel with the wind while it blows, nudge a still air pixel aside.
const GUST_CHANCE = 0.05;
const WITH_WIND = 0.75;
const NUDGE = 0.12;

// The first field, the same on the server and the client: half the cells, picked by a small linear congruential
// sequence rather than at random, so the markup agrees.
const SEED: Weather = (() => {
    let value = 7;
    const next = () => {
        value = (value * 1_103_515_245 + 12_345) % 2_147_483_648;
        return value / 2_147_483_648;
    };
    const pixels = Array.from({ length: COLUMNS * ROWS }, (_, index) => index)
        .filter(() => next() < 0.5)
        .map(index => ({
            dim: next() < 0.35,
            pace: 0.35 + next() * 0.5,
            x: index % COLUMNS,
            y: Math.floor(index / COLUMNS),
        }));
    return { gust: 0, pixels, wind: 0 };
})();

function useFall(): CellState[] {
    const [weather, setWeather] = useState(SEED);
    useEffect(() => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const timer = setInterval(() => setWeather(weather => blow(weather)), TICK);
        return () => clearInterval(timer);
    }, []);
    return toCells(weather.pixels);
}

/**
 * One step: the wind turns, every pixel falls or holds, the bottom ones drop out, new ones come in at the top. The
 * field is `columns` wide, the loader's own width unless a wider field falls the same way.
 */
export function blow({ pixels, wind, gust }: Weather, columns = COLUMNS): Weather {
    // About half the field lit at any time: new pixels come in at the top as others drop out.
    const half = Math.round((columns * ROWS) / 2);
    const wrap = (x: number) => (x + columns) % columns;
    // A gust blows one way for 3 to 6 steps, then the air is still until the next.
    const gusting = gust > 0 || Math.random() < GUST_CHANCE;
    const nextGust = gust > 0 ? gust - 1 : gusting ? 3 + Math.floor(Math.random() * 4) : 0;
    const nextWind = gust > 0 ? wind : gusting ? (Math.random() < 0.5 ? -1 : 1) : 0;

    const taken = new Set(pixels.map(({ x, y }) => y * columns + x));
    const moved: Pixel[] = [];
    // The lowest first, so a pixel moves into a place the one under it has just left.
    for (const pixel of [...pixels].sort((a, b) => b.y - a.y)) {
        taken.delete(pixel.y * columns + pixel.x);
        const side =
            nextWind !== 0 && Math.random() < WITH_WIND
                ? nextWind
                : Math.random() < NUDGE
                  ? Math.random() < 0.5
                      ? -1
                      : 1
                  : 0;
        // A gust holds a pixel up: it falls at half its pace while the wind blows.
        const down = Math.random() < (nextWind === 0 ? pixel.pace : pixel.pace / 2) ? 1 : 0;
        if (pixel.y + down >= ROWS) continue;
        const place = [
            { x: wrap(pixel.x + side), y: pixel.y + down },
            { x: pixel.x, y: pixel.y + down },
            { x: wrap(pixel.x + side), y: pixel.y },
            { x: pixel.x, y: pixel.y },
        ].find(({ x, y }) => !taken.has(y * columns + x)) ?? { x: pixel.x, y: pixel.y };
        taken.add(place.y * columns + place.x);
        moved.push({ ...pixel, ...place });
    }

    // New pixels come in along the top while the field holds less than half, three at most a step.
    // A wider field takes more at a step, as many for its width as the loader takes.
    const most = Math.ceil(columns / 4);
    const free = Array.from({ length: columns }, (_, x) => x).filter(x => !taken.has(x));
    for (let count = 0; count < most && moved.length < half && free.length > 0; count += 1) {
        // The sides meet, so a pixel blown off one comes in at the other (see `wrap`).
        const [x] = free.splice(Math.floor(Math.random() * free.length), 1);
        if (x === undefined) break;
        moved.push({ dim: Math.random() < 0.35, pace: 0.35 + Math.random() * 0.5, x, y: 0 });
    }
    return { gust: nextGust, pixels: moved, wind: nextWind };
}

function toCells(pixels: Pixel[]): CellState[] {
    const cells: CellState[] = Array.from({ length: COLUMNS * ROWS }, () => 'off');
    for (const { x, y, dim } of pixels) cells.splice(y * COLUMNS + x, 1, dim ? 'dim' : 'bright');
    return cells;
}
