import { useProgramIdlNames } from '@entities/idl';
import { useTransactionInstructionNames } from '@entities/transaction-data/client';
import { type CacheEntry, FetchStatus } from '@providers/cache';
import { useCluster } from '@providers/cluster';
import type { TransactionStatusInfo } from '@providers/transactions';
import type { Details } from '@providers/transactions/parsed';
import { programNameByAddress } from '@utils/programs';
import { useEffect, useMemo, useRef } from 'react';

import FLAGGED_ACCOUNTS_WARNING from '@/app/providers/accounts/flagged-accounts';
import { transactionOutcomeAnalytics } from '@/app/shared/lib/analytics';

import {
    getFailedProgramAddress,
    getInvokedPrograms,
    getOutcomeSummary,
    type InvokedProgram,
    type OutcomeSummary,
    toOutcomeClass,
} from '../lib/outcome-summary';
import { getTransactionSignals, type TransactionSignals } from '../lib/transaction-signals';

export function useOutcomeSummary({
    signature,
    info,
    details,
}: {
    signature: string;
    info: TransactionStatusInfo | undefined;
    details: CacheEntry<Details> | undefined;
}): { outcome: OutcomeSummary; programs: InvokedProgram[]; signals: TransactionSignals } {
    const { cluster, url } = useCluster();
    const transactionWithMeta = details?.data?.transactionWithMeta ?? undefined;
    const err = info?.result.err;

    const { instructions } = useTransactionInstructionNames(transactionWithMeta);

    const failedProgramIds = useMemo(() => {
        const failedProgramAddress = err ? getFailedProgramAddress(transactionWithMeta) : undefined;
        return failedProgramAddress === undefined ? [] : [failedProgramAddress];
    }, [err, transactionWithMeta]);
    const { idlNames, settled: errorNamesSettled } = useProgramIdlNames(failedProgramIds, cluster, url);

    const outcome = useMemo<OutcomeSummary>(
        () => (info ? getOutcomeSummary({ err, idlNames, instructions, transactionWithMeta }) : { kind: 'unknown' }),
        [info, err, idlNames, instructions, transactionWithMeta],
    );

    const detailsSettled = details?.status === FetchStatus.Fetched || details?.status === FetchStatus.FetchFailed;
    const settled = info !== undefined && detailsSettled && errorNamesSettled;
    const outcomeClass = toOutcomeClass(outcome);
    const version = transactionWithMeta?.version;
    const trackedSignatureRef = useRef<string>(undefined);
    useEffect(() => {
        if (!settled || trackedSignatureRef.current === signature) return;
        trackedSignatureRef.current = signature;
        transactionOutcomeAnalytics.trackViewed(outcomeClass, version);
    }, [settled, signature, outcomeClass, version]);

    const programs = useMemo(() => getInvokedPrograms(instructions), [instructions]);

    const signals = useMemo(
        () => getTransactionSignals({ instructions, isFlagged, outcome, transactionWithMeta }),
        [instructions, outcome, transactionWithMeta],
    );

    return { outcome, programs, signals };
}

// The flagged programs are ones whose upgrade key leaked after most of their trades, so a trade through one is no scam.
function isFlagged(address: string): boolean {
    return Object.hasOwn(FLAGGED_ACCOUNTS_WARNING, address) && programNameByAddress(address) === undefined;
}
