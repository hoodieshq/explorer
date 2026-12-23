'use client';

// REVIEW(HOO-1701): the design menu's pill names and steps through the sample transactions; remove before the external PR.
import { useTransactionDetails, useTransactionStatus } from '@providers/transactions';
import { getPretendFailure, pretendFailureAtom } from '@providers/transactions/pretend-failure';
import type { TransactionSignature } from '@solana/web3.js';
import { useBuildClusterPath } from '@utils/url';
import { cva } from 'class-variance-authority';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import {
    headerVariantAtom,
    LAYOUTS,
    pixelLettersAtom,
    topStudyAtom,
    type WaveLook,
    waveLookAtom,
} from '../../model/header-variant';
import { SAMPLE_TRANSACTIONS } from '../../model/sample-transactions';

/** The type of the transaction shown, by its number and name. */
export function StudyName({ signature }: { signature: TransactionSignature }) {
    const at = SAMPLE_TRANSACTIONS.findIndex(sample => sample.signature === signature);
    return (
        <span className="max-w-60 truncate text-sm tabular-nums text-white">
            {at === -1 ? '–' : at + 1} {(at === -1 ? undefined : SAMPLE_TRANSACTIONS.at(at)?.name) ?? 'Other'}
        </span>
    );
}

/**
 * A dot that shows the transaction as a success or a failure. The arrow keys step through the sample transactions, and Space turns the dot. On a transaction outside the
 * samples a step goes to the first or the last of them.
 */
export function StudyCarousel({ signature }: { signature: TransactionSignature }) {
    const variant = useAtomValue(headerVariantAtom);
    const study = useAtomValue(topStudyAtom);
    const router = useRouter();
    const buildPath = useBuildClusterPath();
    const at = SAMPLE_TRANSACTIONS.findIndex(sample => sample.signature === signature);
    const step = useCallback(
        (by: number) => {
            const next = at === -1 ? (by > 0 ? 0 : -1) : (at + by) % SAMPLE_TRANSACTIONS.length;
            const stop = SAMPLE_TRANSACTIONS.at(next);
            if (stop) router.push(buildPath(`/tx/${stop.signature}`), { scroll: false });
        },
        [at, buildPath, router],
    );
    const info = useTransactionStatus(signature)?.data?.info;
    const failed = Boolean(info?.result.err);
    const flip = useFlip(signature);
    useStudyKeys(step);
    useSpace(flip);

    // Layout 13's layouts share its variant, so the first match of the variant alone stands in for one not listed.
    const layout =
        LAYOUTS.find(entry => entry.variant === variant && (entry.study ?? study) === study) ??
        LAYOUTS.find(entry => entry.variant === variant);
    useLayoutInUrl({ failed: info ? failed : undefined, number: layout?.number, signature });
    return (
        <button
            type="button"
            onClick={flip}
            disabled={!flip}
            aria-label={failed ? 'Show as a success' : 'Show as a failure'}
            title={!flip ? 'Failed on chain' : failed ? 'Failed: show as a success' : 'Success: show as a failure'}
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0"
        >
            <span className={dotVariants({ failed })} />
        </button>
    );
}

/**
 * A link names the layout and the state it shows, as `?layout=7&state=fail`: opened, it shows them; then every step,
 * pick in the design menu or turn of the dot writes them back, so the address can be passed on as it is. `fail` shows
 * a success as its failure (see `pretend-failure`); on one that failed on chain the state follows the data. The
 * motions of Explain it go along, as `&letters=on&motion=wave`, by the names the design menu gives them.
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
    const [letters, setLetters] = useAtom(pixelLettersAtom);
    const [wave, setWave] = useAtom(waveLookAtom);
    const [isRead, setIsRead] = useState(false);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const layout = LAYOUTS.find(({ number }) => String(number) === params.get(LAYOUT_PARAM));
        if (layout) {
            setVariant(layout.variant);
            if (layout.study !== undefined) setStudy(layout.study);
        }
        const state = params.get(STATE_PARAM);
        if (state) setPretended(state === 'fail' ? signature : undefined);
        const lettersParam = params.get(LETTERS_PARAM);
        if (lettersParam === 'on' || lettersParam === 'off') setLetters(lettersParam === 'on');
        const motion = MOTIONS.find(({ name }) => name === params.get(MOTION_PARAM));
        if (motion) setWave(motion.look);
        setIsRead(true);
    }, [setLetters, setPretended, setStudy, setVariant, setWave, signature]);

    useEffect(() => {
        if (!isRead || number === undefined) return;
        const url = new URL(window.location.href);
        url.searchParams.set(LAYOUT_PARAM, String(number));
        if (failed !== undefined) url.searchParams.set(STATE_PARAM, failed ? 'fail' : 'success');
        url.searchParams.set(LETTERS_PARAM, letters ? 'on' : 'off');
        const motion = MOTIONS.find(({ look }) => look === wave);
        if (motion) url.searchParams.set(MOTION_PARAM, motion.name);
        if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
    }, [failed, isRead, letters, number, signature, wave]);
}

const LAYOUT_PARAM = 'layout';
const STATE_PARAM = 'state';
const LETTERS_PARAM = 'letters';
const MOTION_PARAM = 'motion';
const MOTIONS: readonly { look: WaveLook; name: string }[] = [
    { look: 'noise', name: 'noise' },
    { look: 'smooth', name: 'wave' },
    { look: 'pixels', name: 'pixels' },
];
// The status's own colours: the success green, the failure red.
const dotVariants = cva('h-2.5 w-2.5 rounded-full', {
    variants: { failed: { false: 'bg-[#1dd79b]', true: 'bg-red-400' } },
});

/**
 * Shows a transaction that landed as the failure it could have been and back, in the data the whole page reads (see
 * `pretend-failure`). None for one that failed on chain, or whose details are still loading.
 */
function useFlip(signature: TransactionSignature): (() => void) | undefined {
    const [pretended, setPretended] = useAtom(pretendFailureAtom);
    const transactionWithMeta = useTransactionDetails(signature)?.data?.transactionWithMeta;
    const canFlip = pretended === signature || getPretendFailure(signature, transactionWithMeta) !== undefined;
    const flip = useCallback(
        () => setPretended(value => (value === signature ? undefined : signature)),
        [setPretended, signature],
    );
    return canFlip ? flip : undefined;
}

/** The arrow keys step through the sample transactions, unless one is typing. */
function useStudyKeys(step: (by: number) => void) {
    useEffect(() => {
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

// An empty field has no text to move through or space out, and the page opens with the empty search in focus, so the keys
// work from one.
function isEditable(target: EventTarget | null): boolean {
    if (target instanceof HTMLInputElement && target.value === '') return false;
    return target instanceof HTMLElement && Boolean(target.closest('input, select, textarea, [contenteditable]'));
}
