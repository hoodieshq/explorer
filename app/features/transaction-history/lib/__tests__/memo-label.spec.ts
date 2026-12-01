import { describe, expect, it } from 'vitest';

import { memoLabel } from '../memo-label';

describe('memoLabel', () => {
    it('should leave a single memo unnumbered', () => {
        expect(memoLabel(0, 1)).toBe('Memo');
    });

    it('should number memos from one when there are several', () => {
        expect([0, 1, 2].map(index => memoLabel(index, 3))).toEqual(['Memo 1', 'Memo 2', 'Memo 3']);
    });
});
