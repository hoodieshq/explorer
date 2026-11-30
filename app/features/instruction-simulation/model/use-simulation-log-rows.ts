import 'client-only';

import { type LogRow, toInstructionLogRows } from '@entities/program-logs';
import type { NamedInstruction } from '@entities/transaction-data';
import { useCluster } from '@providers/cluster';
import { useMemo } from 'react';

import type { SimulationResult } from '../lib/simulate-transaction';

export function useSimulationLogRows(
    result: SimulationResult | undefined,
    instructions: readonly NamedInstruction[],
): LogRow[] | undefined {
    const { cluster } = useCluster();
    const logs = result?.logs;
    const error = result?.instructionError;

    return useMemo(() => {
        if (!logs || (logs.invocations.length === 0 && !error)) return undefined;

        return toInstructionLogRows({ cluster, error, instructions, logs });
    }, [cluster, error, instructions, logs]);
}
