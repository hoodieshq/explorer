'use client';

import { Popover, PopoverContent, PopoverTrigger } from '@components/shared/ui/popover';
import { cva } from 'class-variance-authority';
import { useAtom } from 'jotai';
import { type PointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';

import { keepInViewport, placeInViewport, type Point, type Size, SQUEEZED_EDGE_GAP } from '../lib/place-in-viewport';
import { designMenuPositionAtom } from '../model/position';

// REVIEW(design-menu): the review-only design menu (template: ALX_LOCAL/recipes/design-menu); remove before the
// external PR.

/**
 * A small floating button that opens the design menu on a press and moves when dragged, by a mouse, a finger or a
 * pen. It remembers where the user dropped it and stays inside the window when the window shrinks. A `label` widens it
 * into a pill that names what is shown, and an `action`, a control of its own, follows the label. All three come from
 * the page that mounts it: a feature may not import another feature.
 */
export function DesignMenu({
    action,
    children,
    label,
}: {
    action?: ReactNode;
    children: ReactNode;
    label?: ReactNode;
}) {
    const [pill, setPill] = useState<HTMLElement>();
    // Stable, or React would detach and attach it again on every render.
    const pillRef = useCallback((element: HTMLElement | null) => setPill(element ?? undefined), []);
    const size = useElementSize(pill) ?? BUTTON;
    const viewport = useViewportSize();
    const [chosen, setChosen] = useAtom(designMenuPositionAtom);
    const [dragPoint, setDragPoint] = useState<Point>();
    const [open, setOpen] = useState(false);
    const drag = useRef<
        { pointerX: number; pointerY: number; start: Point; point?: Point; threshold: number } | undefined
    >(undefined);
    // The click that ends a drag must not open the menu.
    const suppressClick = useRef(false);

    if (!viewport) return undefined;
    // Until the first drag: at the left edge, halfway down, following the window as it resizes.
    const defaultSpot = { left: SQUEEZED_EDGE_GAP, top: Math.round((viewport.height - BUTTON.height) / 2) };
    const home = chosen ?? defaultSpot;
    const shown = dragPoint ?? placeInViewport(home, size, viewport);

    const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        // A finger lifted after a drag gets no click, so a flag left from that drag would swallow the next tap.
        suppressClick.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
            pointerX: event.clientX,
            pointerY: event.clientY,
            start: shown,
            threshold: event.pointerType === 'mouse' ? MOUSE_DRAG_THRESHOLD : TOUCH_DRAG_THRESHOLD,
        };
    };
    const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
        const current = drag.current;
        if (!current) return;
        const dx = event.clientX - current.pointerX;
        const dy = event.clientY - current.pointerY;
        if (!current.point && Math.hypot(dx, dy) < current.threshold) return;
        if (!current.point) setOpen(false);
        // Kept here as well as in state: a fast touch can end before React renders the last move.
        current.point = keepInViewport({ left: current.start.left + dx, top: current.start.top + dy }, size, viewport);
        setDragPoint(current.point);
    };
    const onPointerUp = () => {
        const current = drag.current;
        drag.current = undefined;
        if (!current?.point) return;
        suppressClick.current = true;
        setChosen(current.point);
        setDragPoint(undefined);
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <div
                ref={pillRef}
                style={{ height: BUTTON.height, left: shown.left, minWidth: BUTTON.width, top: shown.top }}
                className={PILL_CLASS}
            >
                <PopoverTrigger asChild>
                    <button
                        type="button"
                        onPointerDown={onPointerDown}
                        onPointerMove={onPointerMove}
                        onPointerUp={onPointerUp}
                        onPointerCancel={onPointerUp}
                        onClick={event => {
                            if (!suppressClick.current) return;
                            suppressClick.current = false;
                            // Radix toggles the popover on click unless the handler prevents it.
                            event.preventDefault();
                        }}
                        className={triggerVariants({ content: action ? 'action' : label ? 'label' : 'icon' })}
                    >
                        <span className="sr-only">Design menu</span>
                        <span aria-hidden>🎨</span>
                        {label}
                    </button>
                </PopoverTrigger>
                {action && <span className="flex shrink-0 pr-2">{action}</span>}
            </div>
            <PopoverContent
                className="flex max-h-[var(--radix-popover-content-available-height)] w-72 flex-col gap-4 overflow-y-auto p-4"
                collisionPadding={SQUEEZED_EDGE_GAP}
            >
                <span className="text-xs uppercase tracking-[0.08em] text-outer-space-300">Design menu</span>
                {children}
            </PopoverContent>
        </Popover>
    );
}

const BUTTON: Size = { height: 40, width: 40 };

// `w-max`: near the right edge the pill keeps its full width, which is what moves it back inside.
const PILL_CLASS = [
    'fixed z-40 flex w-max select-none items-center rounded-full border border-solid border-outer-space-800',
    'bg-outer-space-900 shadow-[0_4px_12px_rgba(0,0,0,0.5)]',
].join(' ');

// `touch-none`: a finger on the button drags it instead of scrolling the page.
const triggerVariants = cva(
    'flex h-full flex-1 cursor-grab touch-none items-center justify-center gap-2 rounded-full border-0 bg-transparent py-0 text-lg active:cursor-grabbing',
    { variants: { content: { action: 'pl-3 pr-0', icon: 'px-0', label: 'px-3' } } },
);

// A press that moves less than this is a click, so a slightly shaky press still opens the menu. A fingertip wobbles
// more than a mouse.
const MOUSE_DRAG_THRESHOLD = 4;
const TOUCH_DRAG_THRESHOLD = 10;

function useViewportSize(): Size | undefined {
    const [size, setSize] = useState<Size>();
    useEffect(() => {
        const update = () => setSize({ height: window.innerHeight, width: window.innerWidth });
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);
    return size;
}

function useElementSize(element: HTMLElement | undefined): Size | undefined {
    const [size, setSize] = useState<Size>();
    useEffect(() => {
        if (!element) return;
        const observer = new ResizeObserver(() =>
            setSize({ height: element.offsetHeight, width: element.offsetWidth }),
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, [element]);
    return size;
}
