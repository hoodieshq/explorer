'use client';

import { type ProgramIdlNames, useProgramIdlNames } from '@entities/idl/@x/transaction-data';
import { useCluster } from '@providers/cluster';
import { useMemo } from 'react';

import { toNamedInstruction } from '../lib/instruction-summary';
import { applyNameSources, applyNameSourcesToSummaries } from '../lib/name-sources';
import type { InstructionNameLookup, InstructionSummary, NamedInstruction } from '../lib/types';
import type { TransactionWithMeta } from './types';

export function useTransactionInstructionNames(transactionWithMeta: TransactionWithMeta | null | undefined): {
    instructions: NamedInstruction[];
    idlNamesSettled: boolean;
} {
    const rows = useMemo(
        () => transactionWithMeta?.transaction.message.instructions.map(toNamedInstruction) ?? [],
        [transactionWithMeta],
    );
    const { idlNames, settled } = useIdlNames(rows);
    const instructions = useMemo(() => applyNameSourcesToInstructions(rows, idlNames), [rows, idlNames]);

    return { idlNamesSettled: settled, instructions };
}

export function useResolvedInstructionNames(instructions: readonly NamedInstruction[]): NamedInstruction[] {
    const { idlNames } = useIdlNames(instructions);

    return useMemo(() => applyNameSourcesToInstructions(instructions, idlNames), [instructions, idlNames]);
}

function applyNameSourcesToInstructions(
    instructions: readonly NamedInstruction[],
    idlNames: Map<string, ProgramIdlNames>,
): NamedInstruction[] {
    return instructions.map(row => ({
        ...applyNameSources(row, idlNames),
        data: row.data,
        programId: row.programId,
    }));
}

/**
 * `useResolvedInstructionNames` for summary rows. `undefined` passes through, so a caller can hand over
 * a still-loading transaction.
 * @param summaries - Summary rows for one signature, names still at their sentinels
 */
export function useResolvedSummaryNames(
    summaries: readonly InstructionSummary[] | undefined,
): readonly InstructionSummary[] | undefined {
    const { idlNames } = useIdlNames(summaries ?? NO_ROWS);

    return useMemo(
        () => (summaries === undefined ? undefined : applyNameSourcesToSummaries(summaries, idlNames)),
        [summaries, idlNames],
    );
}

// Stable identity, so absent rows do not recompute `programIds` every render.
const NO_ROWS: readonly { nameLookup?: InstructionNameLookup }[] = [];

/**
 * IDL names for the programs in `rows`, fetched once for the whole set. A row still carrying a
 * `nameLookup` is a row still unnamed, so those are the only programs worth fetching — and reading only
 * that field is why summary rows and named instructions both fit.
 */
function useIdlNames(rows: readonly { nameLookup?: InstructionNameLookup }[]): {
    idlNames: Map<string, ProgramIdlNames>;
    settled: boolean;
} {
    const { cluster, url } = useCluster();

    const programIds = useMemo(
        () => rows.flatMap(({ nameLookup }) => (nameLookup ? [nameLookup.programId] : [])),
        [rows],
    );

    return useProgramIdlNames(programIds, cluster, url);
}
