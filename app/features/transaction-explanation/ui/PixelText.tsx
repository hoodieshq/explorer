'use client';

import { cva } from 'class-variance-authority';
import { type ReactNode, useEffect, useRef } from 'react';

import { blow, ROWS, TICK, type Weather } from './PixelLoader';

/**
 * REVIEW(HOO-1701): while `active`, each line of the text it holds turns into pixels where it stands, letter by letter,
 * and then they fall as the loader's do, all at once, each line within its own strip. The text keeps its place, so the block keeps its size while the
 * model writes. Still for a reader who asks for less motion.
 */
export function PixelText({ active, children }: { active: boolean; children: ReactNode }) {
    const text = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const [words, field] = [text.current, canvas.current];
        if (!active || !words || !field) return;
        let strips = layStrips(words, field);
        const draw = () => paint(field, strips);
        draw();
        const observer =
            typeof ResizeObserver === 'undefined'
                ? undefined
                : new ResizeObserver(() => {
                      strips = layStrips(words, field);
                      draw();
                  });
        observer?.observe(words);
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => observer?.disconnect();
        // All of it starts to fall on the first step, as the wave rolls out of the button.
        const timer = setInterval(() => {
            strips.forEach(strip => (strip.weather = blow(strip.weather, strip.columns)));
            draw();
        }, TICK);
        return () => {
            clearInterval(timer);
            observer?.disconnect();
        };
    }, [active]);
    return (
        <div className="relative">
            <div ref={text} className={textVariants({ active })} inert={active}>
                {children}
            </div>
            {active && <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />}
        </div>
    );
}

const textVariants = cva('transition-opacity duration-300', {
    variants: { active: { false: 'opacity-100', true: 'opacity-0' } },
});

// The loader's pixels: 2px, 1px apart, in its purple, some of them dimmer.
const PIXEL = 2;
const PITCH = 3;
const INK = '#c39bff';

type Strip = { left: number; top: number; columns: number; weather: Weather };

/**
 * One strip a line of text, where the line lies in the block. Its first pixels are the line's own letters, read off a
 * drawing of them cell by cell, so the text turns into pixels where it stands.
 */
function layStrips(words: HTMLElement, field: HTMLCanvasElement): Strip[] {
    const box = words.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    field.width = Math.round(box.width * scale);
    field.height = Math.round(box.height * scale);
    const letters = drawLetters(words, box);
    const strips: Strip[] = [];
    const walker = document.createTreeWalker(words, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent?.trim()) continue;
        range.selectNodeContents(node);
        for (const line of range.getClientRects()) {
            const columns = Math.floor(line.width / PITCH);
            if (columns < 2) continue;
            const left = Math.round(line.left - box.left);
            // The strip stands at the line's middle.
            const top = Math.round(line.top - box.top + (line.height - ROWS * PITCH) / 2);
            strips.push({
                columns,
                left,
                top,
                weather: { gust: 0, pixels: readPixels(letters, left, top, columns), wind: 0 },
            });
        }
    }
    return strips;
}

/** The text drawn letter by letter where each stands, in CSS pixels, to read its shape from. */
function drawLetters(words: HTMLElement, box: DOMRect): CanvasRenderingContext2D | undefined {
    const sheet = document.createElement('canvas');
    sheet.width = Math.ceil(box.width);
    sheet.height = Math.ceil(box.height);
    const context = sheet.getContext('2d', { willReadFrequently: true });
    if (!context) return undefined;
    context.textBaseline = 'middle';
    context.fillStyle = '#000';
    const walker = document.createTreeWalker(words, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? '';
        if (!text.trim() || !node.parentElement) continue;
        const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(node.parentElement);
        context.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
        Array.from(text).reduce((offset, letter) => {
            if (letter.trim()) {
                range.setStart(node, offset);
                range.setEnd(node, offset + letter.length);
                const place = range.getBoundingClientRect();
                context.fillText(letter, place.left - box.left, place.top - box.top + place.height / 2);
            }
            return offset + letter.length;
        }, 0);
    }
    return context;
}

// How much of a cell a letter must cover to light its pixel, and to light it in full.
const LIT = 0.3;
const BRIGHT = 0.6;

function readPixels(
    letters: CanvasRenderingContext2D | undefined,
    left: number,
    top: number,
    columns: number,
): Weather['pixels'] {
    const width = columns * PITCH;
    const height = ROWS * PITCH;
    if (!letters || left < 0 || top < 0) return [];
    const { data } = letters.getImageData(left, top, width, height);
    const pixels: Weather['pixels'] = [];
    for (let y = 0; y < ROWS; y += 1) {
        for (let x = 0; x < columns; x += 1) {
            let covered = 0;
            for (let dy = 0; dy < PITCH; dy += 1) {
                for (let dx = 0; dx < PITCH; dx += 1) {
                    covered += (data.at(((y * PITCH + dy) * width + x * PITCH + dx) * 4 + 3) ?? 0) / 255;
                }
            }
            const share = covered / (PITCH * PITCH);
            if (share >= LIT) pixels.push({ dim: share < BRIGHT, pace: 0.35 + Math.random() * 0.5, x, y });
        }
    }
    return pixels;
}

function paint(field: HTMLCanvasElement, strips: Strip[]) {
    const context = field.getContext('2d');
    if (!context) return;
    const scale = window.devicePixelRatio || 1;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, field.width, field.height);
    context.fillStyle = INK;
    for (const { left, top, weather } of strips) {
        for (const { x, y, dim } of weather.pixels) {
            context.globalAlpha = dim ? 0.5 : 1;
            context.fillRect(left + x * PITCH, top + y * PITCH, PIXEL, PIXEL);
        }
    }
}
