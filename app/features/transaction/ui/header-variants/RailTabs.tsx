'use client';

// REVIEW(HOO-1701): layout 9's tabs, down the page's rail under the card; remove with that layout if it loses.
import { formatRelativeTime } from '@utils/date';
import { cva } from 'class-variance-authority';
import { type MouseEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import type { NavigationTab } from '@/app/shared/ui/navigation-tabs/model/types';
import { useScrollSpy } from '@/app/shared/ui/navigation-tabs/model/use-scroll-spy';

import type { OutcomeSummary } from '../../lib/outcome-summary';
import { OutcomeHeadline } from '../OutcomeHeadline';
import { X2Icon } from './X2Icon';

/**
 * The page's tabs as a list down the rail, as explorer2's On this page: the part in view is white, with the accent on
 * its left; a click scrolls to that part. Once the card has gone up past it, `summary` stands over the list, so the
 * reader still knows what they are reading.
 */
export function RailTabs({ tabs, summary }: { tabs: NavigationTab[]; summary?: ReactNode }) {
    // The spy measures a bar over the page; the rail has none, so it measures this empty line instead.
    const marker = useRef<HTMLSpanElement>(null);
    const paths = useMemo(() => tabs.map(tab => tab.path), [tabs]);
    const { active } = useScrollSpy({ enabled: true, paths, registerStickyHeight: false, wrapperRef: marker });
    const go = (path: string) => (event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        document.getElementById(path)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    return (
        <nav
            aria-label="On this page"
            className="relative flex flex-col border-0 border-l border-solid border-outer-space-800"
        >
            {summary && <RailSummary>{summary}</RailSummary>}
            <span ref={marker} aria-hidden className="block h-0" />
            {tabs.map(tab => (
                <a
                    key={tab.path}
                    href={`#${tab.path}`}
                    onClick={go(tab.path)}
                    aria-current={tab.path === active ? 'location' : undefined}
                    className={railTabVariants({ active: tab.path === active })}
                >
                    {tab.title}
                </a>
            ))}
        </nav>
    );
}

const railTabVariants = cva('-ml-px border-0 border-l border-solid py-2 pl-4 text-sm leading-5 no-underline', {
    variants: {
        active: {
            false: 'border-transparent text-outer-space-200 hover:text-white',
            true: 'border-l-accent text-white',
        },
    },
});

/**
 * The record in two lines, as explorer2's rail says it once the card has gone: how it ended, how settled (when not yet
 * final) and how long ago, then the headline in plain words.
 */
export function RailLine({
    outcome,
    failed,
    settled,
    blockTime,
}: {
    outcome: Exclude<OutcomeSummary, { kind: 'unknown' }>;
    failed: boolean;
    settled: string;
    blockTime: number | undefined;
}) {
    return (
        <>
            <p className="m-0 flex flex-wrap items-center gap-x-2 text-sm leading-5 text-outer-space-300">
                <span className={stateVariants({ failed })}>
                    <X2Icon name={failed ? 'failed' : 'landed'} size={16} />
                    {failed ? 'Failed' : 'Success'}
                </span>
                {settled !== 'finalized' && <span>· {settled}</span>}
                {blockTime !== undefined && <span>· {formatRelativeTime(blockTime * 1000)}</span>}
            </p>
            <p className="m-0 mt-2 text-[0.9375rem] font-medium leading-[1.375rem] text-white [text-wrap:pretty]">
                <OutcomeHeadline outcome={outcome} plain />
            </p>
        </>
    );
}

const stateVariants = cva('inline-flex items-center gap-1.5 font-medium', {
    variants: { failed: { false: 'text-accent', true: 'text-[#f87171]' } },
});

/**
 * explorer2's RailSummary: hidden while the card is in view, it comes in over the list once the list has stuck and the
 * card has passed above where it shows. It stands in the room the stuck list keeps above itself (--rail-sum), so
 * nothing moves when it shows.
 */
function RailSummary({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    const [on, setOn] = useState(false);
    useEffect(() => {
        const el = ref.current;
        const nav = el?.parentElement;
        const sticky = nav?.parentElement;
        if (!el || !nav || !sticky) return;
        const check = () => {
            const room = el.offsetHeight + GAP;
            sticky.style.setProperty('--rail-sum', `${room}px`);
            const top = parseFloat(getComputedStyle(sticky).top) || 0;
            const stuck = sticky.getBoundingClientRect().top <= top + 0.5;
            const summaryTop = nav.getBoundingClientRect().top - room;
            // Whatever stands over the list in the rail (the card) must have passed above the summary first.
            let above = sticky.previousElementSibling;
            let clear = true;
            while (above && clear) {
                clear = above.getBoundingClientRect().bottom <= summaryTop - 8;
                above = above.previousElementSibling;
            }
            setOn(window.scrollY > 0 && stuck && clear);
        };
        check();
        addEventListener('scroll', check, { passive: true });
        addEventListener('resize', check);
        return () => {
            removeEventListener('scroll', check);
            removeEventListener('resize', check);
        };
    }, []);
    return (
        <div
            ref={ref}
            aria-hidden
            data-on={on || undefined}
            className="invisible absolute bottom-full left-0 right-0 mb-6 -translate-y-1.5 border-0 border-b border-solid border-outer-space-800 pb-3 opacity-0 transition-[opacity,transform,visibility] duration-200 data-[on]:visible data-[on]:translate-y-0 data-[on]:opacity-100"
        >
            {children}
        </div>
    );
}

// The summary's line to the list: its own 24px under it.
const GAP = 24;
