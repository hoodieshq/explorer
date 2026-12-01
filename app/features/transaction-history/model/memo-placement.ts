import { useAtomValue } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

// REVIEW(HOO-3039): the switch between the two history designs, for the inner review; keep the chosen one and
// remove this before the external PR.

/** Where the history shows memos: in a Memo column of their own, or under the time in the Time column. */
export type MemoPlacement = 'column' | 'time';

export const memoPlacementAtom = atomWithStorage<MemoPlacement>('hoo-3039:memo-placement', 'time');

export function useMemoPlacement(): MemoPlacement {
    return useAtomValue(memoPlacementAtom);
}
