// REVIEW(HOO-1701): layout 9's instructions and logs, paired as explorer2 Pro pairs them; remove with that layout if it
// loses.
import { ErrorCard } from '@components/common/ErrorCard';
import { LoadingCard } from '@components/common/LoadingCard';
import { InstructionNodeCard } from '@components/instruction/InstructionNodeCard';
import { CollapsibleSection } from '@components/shared/ui/collapsible-section';
import { instructionDataOf, InstructionNodeCards, TxInstructionSurface } from '@entities/instruction-card';
import { parseProgramLogs, ProgramLogs, toInstructionLogRows } from '@entities/program-logs';
import { trustedInnerInstructions } from '@entities/transaction-data';
import { useTransactionInstructionNames } from '@entities/transaction-data/client';
import { useCluster } from '@providers/cluster';
import { useTransactionDetails, useTransactionStatus } from '@providers/transactions';
import { useFetchTransactionDetails } from '@providers/transactions/parsed';
import type { SignatureProps } from '@utils/index';
import { getTransactionInstructionError } from '@utils/program-err';
import { Suspense, useMemo } from 'react';

import { toInstructionNodes } from '../../lib/instruction-nodes';

/**
 * Each instruction beside its own part of the log, as explorer2 Pro sets them: both scroll with the page, the column
 * heads stay at the top, and the shorter side of a pair stays under them while the longer one passes. On a narrow
 * window the log stands under its instruction.
 */
export function InstructionLogPairs({ signature }: SignatureProps) {
    const status = useTransactionStatus(signature);
    const details = useTransactionDetails(signature);
    const { cluster } = useCluster();
    const fetchDetails = useFetchTransactionDetails();

    const result = status?.data?.info?.result;
    const transactionWithMeta = details?.data?.transactionWithMeta;
    const nodes = useMemo(
        () =>
            transactionWithMeta &&
            toInstructionNodes(
                transactionWithMeta.transaction,
                trustedInnerInstructions(transactionWithMeta.meta?.innerInstructions, {
                    cluster,
                    slot: transactionWithMeta.slot,
                }),
            ),
        [cluster, transactionWithMeta],
    );
    const instructionData = useMemo(() => instructionDataOf(nodes ?? []), [nodes]);
    const { instructions } = useTransactionInstructionNames(transactionWithMeta);
    const logMessages = transactionWithMeta?.meta?.logMessages ?? undefined;
    const logRows = useMemo(
        () =>
            logMessages &&
            toInstructionLogRows({
                cluster,
                error: getTransactionInstructionError(transactionWithMeta?.meta?.err),
                instructions,
                logs: parseProgramLogs(logMessages),
            }),
        [cluster, instructions, logMessages, transactionWithMeta],
    );

    if (!result || !nodes || nodes.length === 0) {
        return <ErrorCard retry={() => fetchDetails(signature)} text="No instructions found" />;
    }

    return (
        // The section does not fold: a fold clips its body, and the clip would hold the heads and the pinned sides from
        // sticking to the page.
        <CollapsibleSection id="programs" title="Instructions and logs" className="" collapsible={false} bleed>
            <TxInstructionSurface
                result={result}
                signature={signature}
                Card={InstructionNodeCard}
                instructionData={instructionData}
            >
                <div className="sticky top-0 z-10 hidden grid-cols-2 gap-6 bg-[var(--background)] pb-3 pt-1 text-sm text-outer-space-300 lg:grid">
                    <span>Instruction</span>
                    <span>Program log</span>
                </div>
                <Suspense fallback={<LoadingCard message="Loading Instructions" />}>
                    {/* The instruction cards keep their own space under them, so the pairs need no gap. */}
                    <div className="flex flex-col">
                        {nodes.map((node, index) => {
                            const row = logRows?.at(index);
                            const instruction = instructions.at(index);
                            return (
                                // The pairs keep the instructions' order, and the instructions have no key of their own.
                                <div key={index} className="grid grid-cols-1 gap-2 lg:grid-cols-2 lg:gap-6">
                                    {/* Both sides stick under the heads; only the shorter one has room to. */}
                                    <div className="min-w-0 self-start lg:sticky lg:top-11">
                                        <InstructionNodeCards nodes={[node]} />
                                    </div>
                                    <div className="min-w-0 self-start lg:sticky lg:top-11">
                                        {row && (
                                            <ProgramLogs
                                                rows={[row]}
                                                instructions={instruction ? [instruction] : []}
                                                start={index}
                                            />
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </Suspense>
            </TxInstructionSurface>
        </CollapsibleSection>
    );
}
