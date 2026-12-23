'use client';

import type { ReactNode } from 'react';

import type { InstructionIntentListEntry } from './InstructionIntentList';
import { InstructionIntentListItem } from './InstructionIntentListItem';

/**
 * REVIEW(HOO-1701): the intent list's rows with no toggle and no ground of their own, for a block that opens them
 * itself: the transaction header's Intents. Keep it or `InstructionIntentList` before the external PR.
 */
export function InstructionIntentFlatList({ entries }: { entries: readonly InstructionIntentListEntry[] }): ReactNode {
    if (entries.length === 0) return undefined;
    return (
        <div className="flex flex-col gap-1.5" data-testid="instruction-intent-flat-list">
            <ol className="m-0 grid list-none grid-cols-[max-content_1fr] gap-x-1.5 p-0">
                {entries.map(({ programId, ixFetchResult }, index) => (
                    <InstructionIntentListItem
                        // Program IDs repeat within a transaction, so the position is the row identity
                        key={index}
                        index={index}
                        programId={programId}
                        ixFetchResult={ixFetchResult}
                    />
                ))}
            </ol>
            <p className="m-0 text-xs text-outer-space-300">
                Intents may use current account data, which can differ from the time of this transaction.
            </p>
        </div>
    );
}
