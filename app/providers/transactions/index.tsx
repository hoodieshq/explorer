'use client';

import { getRpc } from '@entities/cluster';
import * as Cache from '@providers/cache';
import { ActionType, FetchStatus } from '@providers/cache';
import { useCacheEntry } from '@providers/cache-entry';
import { useCluster } from '@providers/cluster';
import { signature as createSignature } from '@solana/kit';
import type { SignatureResult, TransactionConfirmationStatus, TransactionSignature } from '@solana/web3.js';
import { Cluster } from '@utils/cluster';
import { useAtomValue } from 'jotai';
import React from 'react';

import { withNumbersInsteadOfBigInts } from '@/app/shared/lib/bigint-to-number';
import { Logger } from '@/app/shared/lib/logger';

import { type Details, DetailsProvider, StateContext as DetailsStateContext } from './parsed';
import { getPretendError, getPretendFailure, pretendFailureAtom } from './pretend-failure';
import { RawDetailsProvider } from './raw';

export { useTransactionDetails } from './parsed';

export type Confirmations = number | 'max';

export interface TransactionStatusInfo {
    slot: number;
    result: SignatureResult;
    confirmations: Confirmations;
    confirmationStatus?: TransactionConfirmationStatus | undefined;
}

export interface TransactionStatus {
    signature: TransactionSignature;
    info: TransactionStatusInfo | null;
}

type State = Cache.State<TransactionStatus>;
type Dispatch = Cache.Dispatch<TransactionStatus>;

export const StateContext: React.Context<State | undefined> = React.createContext<State | undefined>(undefined);
export const DispatchContext: React.Context<Dispatch | undefined> = React.createContext<Dispatch | undefined>(
    undefined,
);

type TransactionsProviderProps = { children: React.ReactNode };
export function TransactionsProvider({ children }: TransactionsProviderProps) {
    const { url } = useCluster();
    const [state, dispatch] = Cache.useReducer<TransactionStatus>(url);

    // Clear accounts cache whenever cluster is changed
    React.useEffect(() => {
        dispatch({ type: ActionType.Clear, url });
    }, [dispatch, url]);

    return (
        <StateContext.Provider value={state}>
            <DispatchContext.Provider value={dispatch}>
                <RawDetailsProvider>
                    <DetailsProvider>{children}</DetailsProvider>
                </RawDetailsProvider>
            </DispatchContext.Provider>
        </StateContext.Provider>
    );
}

export async function fetchTransactionStatus(
    dispatch: Dispatch,
    signature: TransactionSignature,
    cluster: Cluster,
    url: string,
) {
    dispatch({
        key: signature,
        status: FetchStatus.Fetching,
        type: ActionType.Update,
        url,
    });

    let fetchStatus;
    let data;
    try {
        const rpc = getRpc(url);
        const { value: statuses } = await rpc
            .getSignatureStatuses([createSignature(signature)], {
                searchTransactionHistory: true,
            })
            .send();
        if (statuses.length !== 1) {
            throw new Error(`expected 1 signature status, received ${statuses.length}`);
        }
        const value = statuses[0] ?? null;

        let info = null;
        if (value !== null) {
            info = {
                confirmationStatus: value.confirmationStatus ?? undefined,
                confirmations: typeof value.confirmations === 'bigint' ? Number(value.confirmations) : 'max',
                result: { err: withNumbersInsteadOfBigInts(value.err) },
                slot: Number(value.slot),
            } satisfies TransactionStatusInfo;
        }
        data = { info, signature };
        fetchStatus = FetchStatus.Fetched;
    } catch (error) {
        if (cluster !== Cluster.Custom) {
            Logger.error(error, { url });
        }
        fetchStatus = FetchStatus.FetchFailed;
    }

    dispatch({
        data,
        key: signature,
        status: fetchStatus,
        type: ActionType.Update,
        url,
    });
}

export function useTransactionStatus(
    signature: TransactionSignature | undefined,
): Cache.CacheEntry<TransactionStatus> | undefined {
    const context = React.useContext(StateContext);

    if (!context) {
        throw new Error(`useTransactionStatus must be used within a TransactionsProvider`);
    }

    const entry = useCacheEntry(context.entries, signature);
    // REVIEW(HOO-1701): a sample success shown as its failure.
    const pretended = useAtomValue(pretendFailureAtom);
    // How it would fail is read off its details, which a tree of the status alone does not have.
    const details = useCacheEntry(React.useContext(DetailsStateContext)?.entries ?? NO_ENTRIES, signature);
    const transactionWithMeta = details?.data?.transactionWithMeta;
    return React.useMemo(() => {
        const info = entry?.data?.info;
        const failure = pretended === signature ? getPretendFailure(signature, transactionWithMeta) : undefined;
        if (!failure || !entry?.data || !info) return entry;
        return { ...entry, data: { ...entry.data, info: { ...info, result: { err: getPretendError(failure) } } } };
    }, [entry, pretended, signature, transactionWithMeta]);
}

const NO_ENTRIES: Cache.State<Details>['entries'] = {};

export function useFetchTransactionStatus() {
    const dispatch = React.useContext(DispatchContext);
    if (!dispatch) {
        throw new Error(`useFetchTransactionStatus must be used within a TransactionsProvider`);
    }

    const { cluster, url } = useCluster();
    return React.useCallback(
        (signature: TransactionSignature) => {
            fetchTransactionStatus(dispatch, signature, cluster, url);
        },
        [dispatch, cluster, url],
    );
}
