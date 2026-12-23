// TODO(HOO-1664): take requested CUs, priority fee and size limit from @explorer/parsers/transaction.
import { Address } from '@components/common/Address';
import { ErrorCard } from '@components/common/ErrorCard';
import { InfoTooltip } from '@components/common/InfoTooltip';
import { LoadingCard } from '@components/common/LoadingCard';
import { Signature } from '@components/common/Signature';
import { Slot } from '@components/common/Slot';
import { SolBalance } from '@components/common/SolBalance';
import { Badge } from '@components/shared/ui/badge';
import { Button } from '@components/shared/ui/button';
import { CollapsibleSection } from '@components/shared/ui/collapsible-section';
import { RefreshButton } from '@components/shared/ui/refresh-button';
import { Timestamp } from '@components/shared/ui/timestamp';
import { estimateRequestedComputeUnitsForParsedTransaction } from '@entities/compute-unit';
import { formatTransactionVersion } from '@entities/transaction-data';
import {
    BaseResourceFeeProjection,
    derivePriorityFeeLamports,
    estimateRequestedCostUnits,
    isSimd0553FeeEnabled,
    projectResourceAndInclusionFees,
} from '@entities/transaction-fee';
import { ViewReceiptButton } from '@features/receipt';
import { FetchStatus } from '@providers/cache';
import { useCluster, useEpochSchedule } from '@providers/cluster';
import { useFetchTransactionStatus, useTransactionDetails, useTransactionStatus } from '@providers/transactions';
import type { TransactionVersion } from '@solana/kit';
import { PACKET_DATA_SIZE, SystemInstruction, SystemProgram } from '@solana/web3.js';
import { ClusterStatus } from '@utils/cluster';
import { lamportsToSolString, type SignatureProps } from '@utils/index';
import { intoTransactionInstruction } from '@utils/tx';
import { useClusterPath } from '@utils/url';
import Link from 'next/link';
import { useCallback, useEffect, useRef } from 'react';
import { ZoomIn } from 'react-feather';

import { useFetchRawTransaction, useRawTransactionDetails } from '@/app/providers/transactions/raw';
import { DownloadDropdown } from '@/app/shared/components/DownloadDropdown';
import { AutoRefresh, useAutoRefreshInterval, type WithAutoRefreshProp } from '@/app/shared/lib/use-auto-refresh';
import { V1_TRANSACTION_SIZE_LIMIT } from '@/app/shared/lib/v1-message-bridge';
import { baseCardVariants } from '@/app/shared/ui/Card';
import { type KeyValueRowInput, KeyValueRows, TextValue } from '@/app/shared/ui/key-value';
import { OverviewCard } from '@/app/shared/ui/OverviewCard';
import { getEpochForSlot } from '@/app/utils/epoch-schedule';

import {
    getFactsInHeader,
    hasConfirmationInFees,
    isExplorer2Pro,
    isExplorer2Story,
    useHeaderVariant,
    useTopStudy,
} from '../model/header-variant';
import { FeesDisclosure, type FeesLine } from './header-variants/FeesDisclosure';
import { TransactionNotFoundCard } from './TransactionNotFoundCard';

export function SummaryCard({ signature, autoRefresh }: SignatureProps & WithAutoRefreshProp) {
    const fetchStatus = useFetchTransactionStatus();
    const fetchRaw = useFetchRawTransaction();
    const status = useTransactionStatus(signature);
    const details = useTransactionDetails(signature);
    const rawDetails = useRawTransactionDetails(signature);
    const { cluster, status: clusterStatus } = useCluster();
    const epochSchedule = useEpochSchedule();
    const inspectPath = useClusterPath({ pathname: `/tx/${signature}/inspect` });
    // REVIEW(HOO-1701): the header layout decides which rows the header already states.
    const headerVariant = useHeaderVariant();
    // REVIEW(HOO-1701): 13.16 and 13.18 say how settled it is here rather than after their status.
    const topStudy = useTopStudy();
    const confirmationInTable = hasConfirmationInFees(headerVariant, topStudy);
    const receiptPath = useClusterPath({
        additionalParams: new URLSearchParams({ view: 'receipt' }),
        pathname: `/tx/${signature}`,
    });

    const serializedRawData = rawDetails?.data?.raw?.messageBytes;
    const serializedSize = rawDetails?.data?.raw?.serializedSize;
    // Read the version off the raw details rather than the parsed ones, so the size and the limit it
    // is compared against always come from the same fetch.
    const rawVersion = rawDetails?.data?.raw?.version;
    const blockTime = rawDetails?.data?.raw?.blockTime ?? details?.data?.transactionWithMeta?.blockTime ?? undefined;
    const transactionFetchesSucceeded = isFetched(rawDetails) && isFetched(details);

    useEffect(() => {
        if (!rawDetails && clusterStatus === ClusterStatus.Connected) {
            fetchRaw(signature);
        }
    }, [signature, clusterStatus]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!status && clusterStatus === ClusterStatus.Connected) {
            fetchStatus(signature);
        }
    }, [signature, clusterStatus]); // eslint-disable-line react-hooks/exhaustive-deps

    const rawEntryRef = useRef(rawDetails);
    rawEntryRef.current = rawDetails;
    const refresh = useCallback(() => {
        fetchStatus(signature);
        const entry = rawEntryRef.current;
        if (!entry?.data?.raw && entry?.status !== FetchStatus.Fetching) fetchRaw(signature);
    }, [fetchStatus, fetchRaw, signature]);
    useAutoRefreshInterval(autoRefresh, refresh);

    // Finality stops auto-refresh, so a raw fetch still open on the last tick gets no retry from the timer.
    // The ref allows one retry per cache entry, so an RPC that keeps returning nothing is not polled.
    const isFinalized = status?.data?.info?.confirmations === 'max';
    const hasRawEntry = rawDetails !== undefined;
    const isRawSettledEmpty = hasRawEntry && rawDetails.status !== FetchStatus.Fetching && !rawDetails.data?.raw;
    const finalityRetrySignatureRef = useRef<string>(undefined);
    useEffect(() => {
        if (!hasRawEntry) finalityRetrySignatureRef.current = undefined;
        if (!isFinalized || !isRawSettledEmpty || finalityRetrySignatureRef.current === signature) return;
        finalityRetrySignatureRef.current = signature;
        fetchRaw(signature);
    }, [hasRawEntry, isFinalized, isRawSettledEmpty, signature, fetchRaw]);

    if (!status || (status.status === FetchStatus.Fetching && autoRefresh === AutoRefresh.Inactive)) {
        return <LoadingCard />;
    } else if (status.status === FetchStatus.FetchFailed) {
        return <ErrorCard retry={refresh} text="Fetch Failed" />;
    } else if (!status.data?.info) {
        return <TransactionNotFoundCard signature={signature} retry={refresh} />;
    }

    const { info } = status.data;

    const transactionWithMeta = details?.data?.transactionWithMeta;
    const fee = transactionWithMeta?.meta?.fee;
    const costUnits = transactionWithMeta?.meta?.costUnits;
    const computeUnitsConsumed = transactionWithMeta?.meta?.computeUnitsConsumed;
    const transactionConfig = rawDetails?.data?.raw?.transactionConfig;
    // v1 declares its compute unit limit on the message; every earlier version has to have it
    // reconstructed from the Compute Budget instructions, which v1 does not carry.
    const reservedCUs =
        transactionConfig?.computeUnitLimit ??
        (transactionWithMeta?.transaction && transactionWithMeta.version !== 1
            ? estimateRequestedComputeUnitsForParsedTransaction(
                  transactionWithMeta.transaction,
                  epochSchedule ? getEpochForSlot(epochSchedule, BigInt(info.slot)) : undefined,
                  cluster,
              )
            : undefined);
    const transaction = transactionWithMeta?.transaction;
    const blockhash = transaction?.message.recentBlockhash;
    const version = transactionWithMeta?.version;
    const feePayer = transaction?.message.accountKeys[0]?.pubkey;
    const priorityFeeLamports = readPriorityFeeLamports({
        declared: transactionConfig?.priorityFeeLamports,
        feeLamports: fee,
        signatureCount: transaction?.signatures.length,
    });
    // SIMD-0553 charges the cost units a transaction *requested*, while `costUnits` reports what it
    // executed, so the requested compute limit is needed to correct it. Without one there is nothing
    // honest to project, and the row is left out.
    const feeProjections =
        isSimd0553FeeEnabled() &&
        costUnits !== undefined &&
        computeUnitsConsumed !== undefined &&
        reservedCUs !== undefined &&
        priorityFeeLamports !== undefined
            ? projectResourceAndInclusionFees({
                  priorityFeeLamports,
                  requestedCostUnits: estimateRequestedCostUnits({
                      computeUnitsConsumed,
                      executedCostUnits: costUnits,
                      requestedComputeUnits: reservedCUs,
                  }),
              })
            : undefined;

    const isNonce = (() => {
        if (!transaction || !transaction.message.instructions[0]) return false;
        const ix = intoTransactionInstruction(transaction, transaction.message.instructions[0]);
        return (
            ix &&
            SystemProgram.programId.equals(ix.programId) &&
            SystemInstruction.decodeInstructionType(ix) === 'AdvanceNonceAccount'
        );
    })();

    let statusClass: 'success' | 'warning' = 'success';
    let statusText = 'Success';
    let statusFinality = 'Finalized (MAX Confirmations)';

    if (info.result.err) {
        statusClass = 'warning';
        statusText = 'Error';
    } else if (info.confirmations !== 'max') {
        statusFinality = `${info.confirmations ?? 0} confirmation${info.confirmations === 1 ? '' : 's'}`;
    }

    const simdFeeRow: KeyValueRowInput = fee !== undefined &&
        feeProjections !== undefined && {
            label: (
                <InfoTooltip text="Not active yet. SIMD-0553 would charge a 2,500-lamport inclusion fee to the leader plus a burned resource fee on the cost units a transaction requests, replacing today's flat 5,000-per-signature base fee and leaving the priority fee unchanged. Estimated by swapping this transaction's consumed compute units for its requested limit; the loaded-accounts-data-size term still reflects what it loaded, so each figure is a floor.">
                    Fee under SIMD-0553
                </InfoTooltip>
            ),
            value: <BaseResourceFeeProjection currentFeeLamports={fee} projections={feeProjections} />,
        };
    const inHeader = getFactsInHeader(headerVariant, Boolean(info.result.err));
    const rows: KeyValueRowInput[] = [
        !inHeader.has('status') && {
            label: 'Status',
            value: (
                <Badge ui="dashkit" variant={statusClass}>
                    {statusText}
                </Badge>
            ),
            valueClassName: 'items-center',
        },
        { label: 'Confirmation', value: <TextValue mono={false}>{statusFinality}</TextValue> },
        !inHeader.has('signature') && {
            label: 'Signature',
            value: <Signature signature={signature} alignItems="start" noTruncate />,
        },
        feePayer && {
            label: 'Fee payer',
            value: <Address pubkey={feePayer} link noTruncate />,
        },
        !inHeader.has('slot') && { label: 'Slot', value: <Slot slot={info.slot} link /> },
        blockhash && {
            label: isNonce ? (
                'Nonce'
            ) : (
                <InfoTooltip text="Transactions use a previously confirmed blockhash as a nonce to prevent double spends">
                    Recent Blockhash
                </InfoTooltip>
            ),
            value: <TextValue>{blockhash}</TextValue>,
        },
        fee !== undefined && !inHeader.has('fee') && { label: 'Fee', value: <SolBalance lamports={fee} /> },
        simdFeeRow,
        costUnits !== undefined && {
            label: 'Transaction cost',
            value: <TextValue mono={false}>{costUnits.toLocaleString('en-US')}</TextValue>,
        },
        computeUnitsConsumed !== undefined &&
            reservedCUs !== undefined && {
                label: 'CUs Consumed / Limit',
                value: (
                    <TextValue mono={false}>
                        {computeUnitsConsumed.toLocaleString('en-US')} / {reservedCUs.toLocaleString('en-US')}
                    </TextValue>
                ),
            },
        computeUnitsConsumed !== undefined &&
            reservedCUs === undefined && {
                label: 'CUs Consumed',
                value: <TextValue mono={false}>{computeUnitsConsumed.toLocaleString('en-US')}</TextValue>,
            },
        transactionConfig?.priorityFeeLamports !== undefined && {
            label: (
                <InfoTooltip text="A total amount paid for prioritization, unlike the per-compute-unit price used before v1">
                    Priority fee (total)
                </InfoTooltip>
            ),
            value: <SolBalance lamports={transactionConfig.priorityFeeLamports} />,
        },
        transactionConfig?.loadedAccountsDataSizeLimit !== undefined && {
            label: 'Loaded accounts data size limit',
            value: <TextValue>{transactionConfig.loadedAccountsDataSizeLimit.toLocaleString('en-US')}</TextValue>,
        },
        transactionConfig?.heapSize !== undefined && {
            label: 'Heap size',
            value: <TextValue>{transactionConfig.heapSize.toLocaleString('en-US')}</TextValue>,
        },
        version !== undefined && {
            label: 'Transaction Version',
            value: formatTransactionVersion(version),
            valueClassName: 'uppercase',
        },
        serializedSize !== undefined && {
            label: (
                <InfoTooltip text="Size on the wire: signatures plus the compiled message">
                    Transaction size
                </InfoTooltip>
            ),
            value: (
                <>
                    {serializedSize.toLocaleString('en-US')} bytes
                    {/* No over-limit styling here, unlike the inspector: a transaction that landed is
                        necessarily within the limit. The cap is context for headroom. */}
                    <span className="text-outer-space-300">
                        Max is {transactionSizeLimit(rawVersion).toLocaleString('en-US')} bytes
                    </span>
                </>
            ),
            valueClassName: 'flex-wrap items-baseline gap-x-2',
        },
        blockTime !== undefined &&
            !inHeader.has('timestamp') && {
                label: 'Timestamp',
                value: <Timestamp unixTimestamp={blockTime} />,
            },
        blockTime === undefined &&
            transactionFetchesSucceeded &&
            !inHeader.has('timestamp') && {
                label: 'Timestamp',
                value: (
                    <InfoTooltip bottom text="Timestamps are only available for confirmed blocks">
                        Unavailable
                    </InfoTooltip>
                ),
            },
    ];

    const actions = (
        <div className="flex shrink-0 gap-1">
            <ViewReceiptButton
                signature={signature}
                transactionWithMeta={transactionWithMeta}
                receiptPath={receiptPath}
            />
            <Button variant="outline" size="sm" asChild aria-label="Inspect">
                <Link href={inspectPath}>
                    <ZoomIn size={12} />
                    <span className="d-none d-md-inline">Inspect</span>
                </Link>
            </Button>
            <RefreshButton
                fetching={autoRefresh === AutoRefresh.Active}
                analyticsSection="transaction_card"
                onClick={refresh}
            />
            <DownloadDropdown
                filename={signature}
                data={serializedRawData}
                loading={rawDetails?.status === FetchStatus.Fetching}
                error={
                    rawDetails?.status === FetchStatus.FetchFailed
                        ? new Error('Failed to fetch raw transaction')
                        : undefined
                }
            />
        </div>
    );

    // REVIEW(HOO-1701): explorer2 Pro renames the card and keeps what the transaction cost to run, in its order: the
    // fees, the compute, then the message's blockhash, version and size. The table itself stays the Summary's. The
    // header has the receipt's buttons and Inspect; the raw download stays on the inspector page. The header states the rest; the fee payer
    // stays in the Accounts card.
    // REVIEW(HOO-1701): explorer2 page sets the card as explorer2's Transaction details fold, its lines as explorer2 has
    // them: the fees in SOL, the compute, then the message's blockhash, version and size.
    if (headerVariant === 'explorer2-page') {
        const lines: (FeesLine | false | '' | undefined)[] = [
            fee !== undefined && {
                label: 'Fee (SOL)',
                value: <span className={MONO}>{lamportsToSolString(fee)}</span>,
            },
            {
                label: 'Priority fee (SOL)',
                value: (
                    <span className={MONO}>
                        {priorityFeeLamports === undefined ? 'None' : lamportsToSolString(priorityFeeLamports)}
                    </span>
                ),
            },
            computeUnitsConsumed !== undefined && {
                label: 'Compute units',
                value: (
                    <span className={MONO}>
                        {computeUnitsConsumed.toLocaleString('en-US')}
                        {reservedCUs !== undefined && ` of ${reservedCUs.toLocaleString('en-US')}`}
                    </span>
                ),
            },
            blockhash && {
                label: isNonce ? 'Nonce' : 'Recent blockhash',
                value: <span className={MONO}>{blockhash}</span>,
            },
            version !== undefined && {
                label: 'Version',
                value: <span className={MONO}>{formatTransactionVersion(version)}</span>,
            },
            serializedSize !== undefined && {
                label: 'Size (bytes)',
                value: <span className={MONO}>{serializedSize.toLocaleString('en-US')}</span>,
            },
        ];
        return <FeesDisclosure id="summary" lines={lines.filter((line): line is FeesLine => Boolean(line))} />;
    }

    if (isExplorer2Pro(headerVariant)) {
        const proRows: KeyValueRowInput[] = [
            // How settled it is, then how many confirmations of the most in grey, as Size sets its maximum.
            confirmationInTable && {
                label: 'Confirmation',
                value: <Confirmations confirmations={info.confirmations} />,
                valueClassName: 'flex-wrap items-baseline gap-x-2',
            },
            fee !== undefined && { label: 'Fee', value: <SolBalance lamports={fee} /> },
            simdFeeRow,
            priorityFeeLamports !== undefined && {
                label: 'Priority fee',
                value: <SolBalance lamports={priorityFeeLamports} />,
            },
            computeUnitsConsumed !== undefined && {
                label: 'Compute units',
                value: (
                    <TextValue mono={false}>
                        {computeUnitsConsumed.toLocaleString('en-US')}
                        {reservedCUs !== undefined && ` of ${reservedCUs.toLocaleString('en-US')}`}
                    </TextValue>
                ),
            },
            costUnits !== undefined && {
                label: 'Transaction cost',
                value: <TextValue mono={false}>{costUnits.toLocaleString('en-US')}</TextValue>,
            },
            transactionConfig?.loadedAccountsDataSizeLimit !== undefined && {
                label: 'Loaded accounts data size limit',
                value: <TextValue>{transactionConfig.loadedAccountsDataSizeLimit.toLocaleString('en-US')}</TextValue>,
            },
            transactionConfig?.heapSize !== undefined && {
                label: 'Heap size',
                value: <TextValue>{transactionConfig.heapSize.toLocaleString('en-US')}</TextValue>,
            },
            blockhash && {
                label: isNonce ? 'Nonce' : 'Recent blockhash',
                value: <TextValue>{blockhash}</TextValue>,
            },
            version !== undefined && {
                label: 'Version',
                value: formatTransactionVersion(version),
                valueClassName: 'uppercase',
            },
            serializedSize !== undefined && {
                label: 'Size (bytes)',
                value: (
                    <>
                        {serializedSize.toLocaleString('en-US')}
                        <span className="text-outer-space-300">
                            Max is {transactionSizeLimit(rawVersion).toLocaleString('en-US')}
                        </span>
                    </>
                ),
                valueClassName: 'flex-wrap items-baseline gap-x-2',
            },
        ];
        // REVIEW(HOO-1701): layouts 8 and 9 fold the section, as the page's other long sections fold.
        if (isExplorer2Story(headerVariant)) {
            return (
                <CollapsibleSection
                    id="summary"
                    title="Transaction details"
                    className={baseCardVariants({ marginBottom: 'none', ui: 'dashkit' })}
                >
                    <KeyValueRows rows={proRows} />
                </CollapsibleSection>
            );
        }
        return (
            <OverviewCard id="summary" title="Transaction details">
                <KeyValueRows rows={proRows} />
            </OverviewCard>
        );
    }

    return (
        <OverviewCard id="summary" title="Summary" actions={actions}>
            <KeyValueRows rows={rows} />
        </OverviewCard>
    );
}

/**
 * REVIEW(HOO-1701): 13.18's confirmation: "Finalized", or how many it has, then in grey how many of the most it can
 * get. The RPC stops counting once the slot is rooted, which takes 32 of them (a vote's lockout history plus the root),
 * and the page then has `max`.
 */
function Confirmations({ confirmations }: { confirmations: number | 'max' | null }) {
    if (confirmations === 'max') {
        return (
            <>
                Finalized
                <span className="text-outer-space-300">
                    {MAX_CONFIRMATIONS} of {MAX_CONFIRMATIONS} confirmations
                </span>
            </>
        );
    }
    return (
        <>
            {confirmations ?? 0}
            <span className="text-outer-space-300">of {MAX_CONFIRMATIONS} confirmations</span>
        </>
    );
}

const MAX_CONFIRMATIONS = 32;

function isFetched(entry?: { status: FetchStatus }): boolean {
    return entry?.status === FetchStatus.Fetched;
}

/**
 * SIMD-0553 carries priority fees over unchanged, so projecting a total needs them split out of the
 * single summed `fee` the RPC reports. v1 declares its total priority fee on the message; every
 * earlier version has to have it backed out of the total.
 */
function readPriorityFeeLamports({
    declared,
    feeLamports,
    signatureCount,
}: {
    declared: bigint | number | undefined;
    feeLamports: number | undefined;
    signatureCount: number | undefined;
}): number | undefined {
    if (declared !== undefined) {
        return Number(declared);
    }
    if (feeLamports === undefined || signatureCount === undefined) {
        return undefined;
    }
    return derivePriorityFeeLamports({ feeLamports, signatureCount });
}

/**
 * v1 raised the ceiling past the UDP packet size every earlier version is bounded by. Matches the
 * inspector's limit, so the same transaction reads the same on both pages.
 *
 * Deliberately not kit's `getTransactionSizeLimit`: that one masks the first message byte and treats
 * `1` as v1, but a legacy message opens with its signer count — so every single-signer legacy
 * transaction comes back as 4096. Keyed off the decoded version, which can't be confused that way.
 */
function transactionSizeLimit(version: TransactionVersion | undefined): number {
    return version === 1 ? V1_TRANSACTION_SIZE_LIMIT : PACKET_DATA_SIZE;
}

// REVIEW(HOO-1701): explorer2's figures in its Transaction details fold, in Geist Mono (the explorer2 page's --x2-mono).
const MONO = '[font-family:var(--x2-mono)] text-sm leading-5 tabular-nums';
