'use client';

import { rawInstructionsOf } from '@entities/instruction-card';
import { InstructionIntentFlatList } from '@entities/instruction-intent';
import { useTransactionDetails } from '@providers/transactions';
import { useFetchRawTransaction, useRawTransactionDetails } from '@providers/transactions/raw';
import { useMemo } from 'react';

import { toIntentListEntries } from '../lib/intent-list-entries';

/** REVIEW(HOO-1701): what each instruction of a transaction does, as its programs describe it, for the header's Intents. */
export function TransactionIntents({ signature }: { signature: string }) {
    const transaction = useTransactionDetails(signature)?.data?.transactionWithMeta?.transaction;
    const rawDetails = useRawTransactionDetails(signature);
    const fetchRaw = useFetchRawTransaction();
    const entries = useMemo(() => {
        if (!transaction) return [];
        // The list never calls `fetchRaw`: `rawInstructionsOf` asks for it by its type.
        const rawInstructions = rawInstructionsOf(rawDetails, () => fetchRaw(signature));
        return toIntentListEntries({ parsed: transaction, rawInstructions });
    }, [fetchRaw, rawDetails, signature, transaction]);
    return <InstructionIntentFlatList entries={entries} />;
}
