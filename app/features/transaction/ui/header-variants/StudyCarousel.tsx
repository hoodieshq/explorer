'use client';

// REVIEW(HOO-1701): the pill after the logo that steps through the layouts still compared; remove with them before the
// external PR.
import { useTransactionStatus } from '@providers/transactions';
import { getPretendFailure, pretendFailureAtom } from '@providers/transactions/pretend-failure';
import type { TransactionSignature } from '@solana/web3.js';
import { useBuildClusterPath } from '@utils/url';
import { cva } from 'class-variance-authority';
import { useAtom, useSetAtom } from 'jotai';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight } from 'react-feather';

import { headerVariantAtom, LAYOUTS, STUDY_STOPS, topStudyAtom } from '../../model/header-variant';

/**
 * The layout's number after the logo, with buttons to step back and on through the layouts still
 * compared, and a dot that shows the transaction as a success or a failure. The arrow keys step too, and Space turns
 * the dot. On a layout set aside it shows that one's number, and a step goes to the first or the last compared.
 */
export function StudyCarousel({ signature }: { signature: TransactionSignature }) {
    const [variant, setVariant] = useAtom(headerVariantAtom);
    const [study, setStudy] = useAtom(topStudyAtom);
    const isCurrent = (layout: (typeof LAYOUTS)[number]) =>
        layout.variant === variant && (layout.study ?? study) === study;
    const at = STUDY_STOPS.findIndex(isCurrent);
    const step = useCallback(
        (by: number) => {
            // From a layout set aside, on goes to the first compared and back to the last.
            const next = at === -1 ? (by > 0 ? 0 : -1) : (at + by) % STUDY_STOPS.length;
            const stop = STUDY_STOPS.at(next);
            if (!stop) return;
            setVariant(stop.variant);
            if (stop.study !== undefined) setStudy(stop.study);
        },
        [at, setStudy, setVariant],
    );
    const info = useTransactionStatus(signature)?.data?.info;
    const failed = Boolean(info?.result.err);
    const flip = useFlip(signature);
    useStudyKeys(step);
    useSpace(flip);

    const [slot, setSlot] = useState<HTMLElement>();
    useEffect(() => setSlot(document.getElementById(STUDY_SLOT_ID) ?? undefined), []);
    // Layout 13's layouts set aside share its variant, so the first match of the variant alone stands in for one.
    const current = LAYOUTS.find(isCurrent) ?? LAYOUTS.find(layout => layout.variant === variant);
    useLayoutInUrl({ failed: info ? failed : undefined, number: current?.number, signature });
    if (!slot || !current) return undefined;
    return createPortal(
        <span className="flex items-center gap-0.5 rounded-full border border-solid border-outer-space-700 px-1 text-sm leading-6 text-white">
            <button type="button" onClick={() => step(-1)} aria-label="Previous layout" className={STEP_BUTTON}>
                <ChevronLeft size={14} aria-hidden />
            </button>
            <span className="tabular-nums">{current.number}</span>
            <button type="button" onClick={() => step(1)} aria-label="Next layout" className={STEP_BUTTON}>
                <ChevronRight size={14} aria-hidden />
            </button>
            <button
                type="button"
                onClick={flip}
                aria-label={failed ? 'Show as a success' : 'Show as a failure'}
                title={failed ? 'Failed: show as a success' : 'Success: show as a failure'}
                className={STEP_BUTTON}
            >
                <span className={dotVariants({ failed })} />
            </button>
        </span>,
        slot,
    );
}

const STUDY_SLOT_ID = 'design-study-slot';

/**
 * A link names the layout and the state it shows, as `?layout=7&state=fail`: opened, it shows them; then every step,
 * pick in the design menu or turn of the dot writes them back, so the address can be passed on as it is. `fail` shows
 * the sample success as its failure (see `pretend-failure`); on any other transaction the state follows the data.
 */
function useLayoutInUrl({
    signature,
    number,
    failed,
}: {
    signature: TransactionSignature;
    number: number | undefined;
    failed: boolean | undefined;
}) {
    const setVariant = useSetAtom(headerVariantAtom);
    const setStudy = useSetAtom(topStudyAtom);
    const setPretended = useSetAtom(pretendFailureAtom);
    const [isRead, setIsRead] = useState(false);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const layout = LAYOUTS.find(({ number }) => String(number) === params.get(LAYOUT_PARAM));
        if (layout) {
            setVariant(layout.variant);
            if (layout.study !== undefined) setStudy(layout.study);
        }
        const state = params.get(STATE_PARAM);
        if (state && getPretendFailure(signature)) setPretended(state === 'fail' ? signature : undefined);
        setIsRead(true);
    }, [setPretended, setStudy, setVariant, signature]);

    useEffect(() => {
        if (!isRead || number === undefined) return;
        const url = new URL(window.location.href);
        url.searchParams.set(LAYOUT_PARAM, String(number));
        if (failed !== undefined) url.searchParams.set(STATE_PARAM, failed ? 'fail' : 'success');
        if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
    }, [failed, isRead, number]);
}

const LAYOUT_PARAM = 'layout';
const STATE_PARAM = 'state';
const STEP_BUTTON =
    'flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-outer-space-300 hover:text-white';
// The status's own colours: the success green, the failure red.
const dotVariants = cva('h-2.5 w-2.5 rounded-full', {
    variants: { failed: { false: 'bg-[#1dd79b]', true: 'bg-red-400' } },
});

/**
 * Shows the sample success as the failure it could have been and back, in the data the whole page reads (see
 * `pretend-failure`). On any other transaction it opens that sample.
 */
function useFlip(signature: TransactionSignature): () => void {
    const setPretended = useSetAtom(pretendFailureAtom);
    const router = useRouter();
    const buildPath = useBuildClusterPath();
    return useCallback(() => {
        if (getPretendFailure(signature)) setPretended(value => (value === signature ? undefined : signature));
        else router.push(buildPath(`/tx/${SAMPLE}`));
    }, [buildPath, router, setPretended, signature]);
}

// The demo answers' payout with a memo, which `pretend-failure` can fail.
const SAMPLE = '4zEvY79dYfsknCKNePDT8bPHi5Q2mRfV6euuF7Nt48tCP2ooxiJR46mCqhbgWxr2Dj1mDkLvhMiu5bKd4KcNCrQ6';

/** The arrow keys step through the layouts, unless one is typing. */
function useStudyKeys(step: ((by: number) => void) | undefined) {
    useEffect(() => {
        if (!step) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            if (isEditable(event.target)) return;
            step(event.key === 'ArrowLeft' ? -1 : 1);
        };
        addEventListener('keydown', onKey);
        return () => removeEventListener('keydown', onKey);
    }, [step]);
}

/** Space turns the dot. Not while typing, nor on a control, which Space presses. */
function useSpace(flip: (() => void) | undefined) {
    useEffect(() => {
        if (!flip) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== ' ' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
            if (isEditable(event.target) || (event.target instanceof HTMLElement && event.target.closest(CONTROL)))
                return;
            event.preventDefault();
            flip();
        };
        addEventListener('keydown', onKey);
        return () => removeEventListener('keydown', onKey);
    }, [flip]);
}

const CONTROL = 'a, button, summary, [role="button"], [role="tab"], [role="switch"], [role="menuitem"]';

function isEditable(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && Boolean(target.closest('input, select, textarea, [contenteditable]'));
}
