import { useCallback, useEffect, useRef, useState } from 'react';

import { CHRISTMAS_LOGO_VARIANTS, type ChristmasLogoPhase, type ChristmasLogoVariant } from '../ui/BaseChristmasLogo';

export const AUTO_SWITCH_MS = 8000;
export const HOVER_REPEAT_MS = 1000;

// Moments of the quick loop (ms into its 12 s) when it shows the plain mark between variants: leaving it there and
// restarting the calm loop, which opens on the plain mark, makes no visible jump.
const QUICK_LOOP_MS = 12000;
const QUICK_LOOP_REST_MS = [3350, 11600];

// Drives the navbar logo. On the loop variant, pointing at the logo runs the quick loop, a variant every 4 s,
// until the pointer leaves and the quick loop reaches the plain mark. On any other variant a switch takes the current variant back into the plain mark (its animation in reverse),
// then brings the next one in, and the next one stays. Pointing at the logo starts a switch; staying on it starts
// another 1 s after each one ends; with no pointer on it, a switch runs every 8 s. `key` remounts the logo for each
// phase, which restarts its CSS animation.
export function useLogoSwitcher(initial: ChristmasLogoVariant) {
    const [state, setState] = useState<{
        key: number;
        phase: ChristmasLogoPhase;
        quick: boolean;
        variant: ChristmasLogoVariant;
    }>({ key: 0, phase: 'still', quick: false, variant: initial });
    const quickSince = useRef(0);
    const variantRef = useRef(initial);
    const busy = useRef(false);
    const hovered = useRef(false);
    const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

    const later = useCallback((run: () => void, ms: number) => {
        timers.current.push(setTimeout(run, ms));
    }, []);

    const switchNext = useCallback(() => {
        // The loop variant is its own endless switching, so it is left to play.
        if (busy.current || variantRef.current === 'cycle') return;
        busy.current = true;
        const current = variantRef.current;
        setState(previous => ({ ...previous, key: previous.key + 1, phase: 'out', variant: current }));
        later(() => {
            const next = nextVariant(current);
            variantRef.current = next;
            setState(previous => ({ ...previous, key: previous.key + 1, phase: 'in', variant: next }));
            later(() => {
                busy.current = false;
                if (hovered.current) later(() => hovered.current && switchNext(), HOVER_REPEAT_MS);
            }, inMs(next));
        }, inMs(current));
    }, [later]);

    useEffect(() => {
        const auto = setInterval(() => {
            if (!hovered.current) switchNext();
        }, AUTO_SWITCH_MS);
        const pending = timers.current;
        return () => {
            clearInterval(auto);
            pending.forEach(clearTimeout);
        };
    }, [switchNext]);

    const select = useCallback((variant: ChristmasLogoVariant) => {
        timers.current.forEach(clearTimeout);
        timers.current = [];
        busy.current = false;
        variantRef.current = variant;
        setState(previous => ({ key: previous.key + 1, phase: 'still', quick: false, variant }));
    }, []);

    return {
        ...state,
        onMouseEnter: () => {
            hovered.current = true;
            if (variantRef.current !== 'cycle') {
                switchNext();
                return;
            }
            timers.current.forEach(clearTimeout);
            timers.current = [];
            if (state.quick) return;
            quickSince.current = Date.now();
            setState(previous => ({ ...previous, key: previous.key + 1, quick: true }));
        },
        onMouseLeave: () => {
            hovered.current = false;
            if (variantRef.current !== 'cycle' || !state.quick) return;
            later(
                () => {
                    if (hovered.current) return;
                    setState(previous => ({ ...previous, key: previous.key + 1, quick: false }));
                },
                msToQuickLoopRest(Date.now() - quickSince.current),
            );
        },
        select,
    };
}

const ROTATION = CHRISTMAS_LOGO_VARIANTS.filter(({ id }) => id !== 'cycle');

function nextVariant(variant: ChristmasLogoVariant): ChristmasLogoVariant {
    const index = ROTATION.findIndex(({ id }) => id === variant);
    return ROTATION.at((index + 1) % ROTATION.length)?.id ?? variant;
}

function inMs(variant: ChristmasLogoVariant): number {
    return CHRISTMAS_LOGO_VARIANTS.find(({ id }) => id === variant)?.inMs ?? 0;
}

function msToQuickLoopRest(elapsed: number): number {
    const into = elapsed % QUICK_LOOP_MS;
    const rest = QUICK_LOOP_REST_MS.find(at => at >= into) ?? QUICK_LOOP_MS + (QUICK_LOOP_REST_MS.at(0) ?? 0);
    return rest - into;
}
