'use client';

import { cva } from 'class-variance-authority';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

/**
 * REVIEW(HOO-1701): while `active`, each line of the text it holds turns into a skeleton bar where it stands. The text
 * keeps its place, so the block keeps its size while the model writes. `PixelText`'s still twin, shown when the design
 * menu turns the falling letters off.
 */
export function SkeletonText({ active, children }: { active: boolean; children: ReactNode }) {
    const text = useRef<HTMLDivElement>(null);
    const [bars, setBars] = useState<Bar[]>([]);
    useLayoutEffect(() => {
        const words = text.current;
        if (!active || !words) return setBars([]);
        setBars(layBars(words));
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => setBars(layBars(words)));
        observer.observe(words);
        return () => observer.disconnect();
    }, [active]);
    return (
        <div className="relative">
            <div ref={text} className={textVariants({ active })} inert={active}>
                {children}
            </div>
            {/* The bars never reorder: each is a line of the text, top to bottom. */}
            {bars.map((bar, index) => (
                <span
                    key={index}
                    aria-hidden
                    className="pointer-events-none absolute animate-pulse rounded motion-reduce:animate-none"
                    // On the answer's purple and on the card's grey alike: a wash of the ink, not a grey of its own.
                    style={{ ...bar, backgroundColor: 'rgb(255 255 255 / 0.14)' }}
                />
            ))}
        </div>
    );
}

const textVariants = cva('transition-opacity duration-300', {
    variants: { active: { false: 'opacity-100', true: 'opacity-0' } },
});

type Bar = { left: number; top: number; width: number; height: number };

// How much of a line's height its bar takes: about the letters' own height.
const BAR_SHARE = 0.55;
// Pieces of one line stand this close in height; and this close side by side they are one bar.
const SAME_LINE = 4;
const JOINED = 12;

/** One bar a run of text on a line, where it lies in the block: pieces a word's space apart join into one. */
function layBars(words: HTMLElement): Bar[] {
    const box = words.getBoundingClientRect();
    const bars: Bar[] = [];
    const walker = document.createTreeWalker(words, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent?.trim()) continue;
        range.selectNodeContents(node);
        for (const line of range.getClientRects()) {
            if (line.width < 2) continue;
            const height = Math.round(line.height * BAR_SHARE);
            const bar = {
                height,
                left: Math.round(line.left - box.left),
                top: Math.round(line.top - box.top + (line.height - height) / 2),
                width: Math.round(line.width),
            };
            const last = bars.at(-1);
            const joins =
                last &&
                Math.abs(last.top + last.height / 2 - (bar.top + bar.height / 2)) <= SAME_LINE &&
                bar.left - (last.left + last.width) <= JOINED &&
                bar.left >= last.left;
            if (joins) {
                last.width = Math.max(last.width, bar.left + bar.width - last.left);
            } else {
                bars.push(bar);
            }
        }
    }
    return bars;
}
