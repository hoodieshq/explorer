// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AUTO_SWITCH_MS, HOVER_REPEAT_MS, useLogoSwitcher } from '../use-logo-switcher';

describe('useLogoSwitcher', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('should take the variant out, bring the next one in and keep it after the pointer leaves', () => {
        const { result } = renderHook(() => useLogoSwitcher('hat'));
        act(() => result.current.onMouseEnter());
        expect(result.current).toMatchObject({ phase: 'out', variant: 'hat' });
        act(() => vi.advanceTimersByTime(1400));
        expect(result.current).toMatchObject({ phase: 'in', variant: 'tree-lights' });
        act(() => result.current.onMouseLeave());
        act(() => vi.advanceTimersByTime(4250 + HOVER_REPEAT_MS));
        expect(result.current.variant).toBe('tree-lights');
    });

    it('should switch on its own every 8 s without the pointer', () => {
        const { result } = renderHook(() => useLogoSwitcher('scarf'));
        act(() => vi.advanceTimersByTime(AUTO_SWITCH_MS + 2000));
        expect(result.current).toMatchObject({ phase: 'in', variant: 'hat' });
    });
});
