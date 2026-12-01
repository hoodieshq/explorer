import { useAtomValue } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

// REVIEW(HOO-3039): the switch between the two transaction page designs, for the inner review; keep the chosen one
// and remove this before the external PR.

/** Where the transaction page shows memos: as a row of the Summary card, or in a Memo card of their own under it. */
export type TxMemoPlacement = 'summary' | 'card';

export const txMemoPlacementAtom = atomWithStorage<TxMemoPlacement>('hoo-3039:tx-memo-placement', 'card');

export function useTxMemoPlacement(): TxMemoPlacement {
    return useAtomValue(txMemoPlacementAtom);
}
