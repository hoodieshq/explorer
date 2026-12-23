'use client';

import { ErrorCard } from '@components/common/ErrorCard';
import { LoadingCard } from '@components/common/LoadingCard';
import { CUProfilingSection } from '@features/cu-profiling';
import { Receipt } from '@features/receipt';
import { isReceiptEnabled } from '@features/receipt';
import { ReceiptIconButtons } from '@features/receipt';
import { TransactionIntents } from '@features/transaction';
import { TransactionExplanation } from '@features/transaction-explanation';
import { FetchStatus } from '@providers/cache';
import { useCluster } from '@providers/cluster';
import { useFetchTransactionStatus, useTransactionDetails, useTransactionStatus } from '@providers/transactions';
import { useFetchTransactionDetails } from '@providers/transactions/parsed';
import { getBase58Encoder } from '@solana/kit';
import type { TransactionSignature } from '@solana/web3.js';
import { ClusterStatus } from '@utils/cluster';
import type { SignatureProps } from '@utils/index';
import { cva } from 'class-variance-authority';
import { useAtomValue } from 'jotai';
import { useSearchParams } from 'next/navigation';
import { type ReactNode, Suspense, useEffect, useMemo, useRef, useState } from 'react';

import { DesignMenu } from '@/app/features/design-menu';
import { generateTokenBalanceRows } from '@/app/features/transaction/lib/token-balance-rows';
import {
    balanceBlocksAtom,
    foldUnchangedAtom,
    hasExplainInHead,
    hasExplorer2Parts,
    hasHero,
    hasIconButtonsOnPhone,
    hasRail,
    isExplorer2Pro,
    isExplorer2Story,
    pixelLettersAtom,
    useHeaderVariant,
    useTopStudy,
    waveLookAtom,
} from '@/app/features/transaction/model/header-variant';
import { AccountsCard } from '@/app/features/transaction/ui/AccountsCard';
import { BalanceChangeBlocks } from '@/app/features/transaction/ui/header-variants/BalanceChangeBlocks';
import { HeaderVariantSection } from '@/app/features/transaction/ui/header-variants/HeaderVariantSection';
import { InstructionLogPairs } from '@/app/features/transaction/ui/header-variants/InstructionLogPairs';
import { RailTabs } from '@/app/features/transaction/ui/header-variants/RailTabs';
import { StudyCarousel, StudyName } from '@/app/features/transaction/ui/header-variants/StudyCarousel';
import { RawDownload, TransactionActions } from '@/app/features/transaction/ui/header-variants/TransactionActions';
import { InstructionsSection } from '@/app/features/transaction/ui/InstructionsSection';
import { ProgramLogSection } from '@/app/features/transaction/ui/ProgramLogSection';
import { SummaryCard } from '@/app/features/transaction/ui/SummaryCard';
import { TokenBalancesCard } from '@/app/features/transaction/ui/TokenBalancesCard';
import { TransactionHeader } from '@/app/features/transaction/ui/TransactionHeader';
import { AutoRefresh, useAutoRefreshState } from '@/app/shared/lib/use-auto-refresh';
import { useBreakpoint } from '@/app/shared/lib/use-breakpoint';
import type { NavigationTab } from '@/app/shared/ui/navigation-tabs/model/types';
import { BaseNavigationTabs } from '@/app/shared/ui/navigation-tabs/ui/BaseNavigationTabs';
import { PageHeader, PageLayout, PageSections } from '@/app/shared/ui/page-layout';
import { useLogsPanelScrollSync } from '@/app/tx/[signature]/use-logs-scroll-sync';
import useTabVisibility from '@/app/utils/use-tab-visibility';

const BASE58_ENCODER = getBase58Encoder();

const ALL_TRANSACTION_TABS = [
    { path: 'summary', title: 'Summary' },
    { path: 'accounts', title: 'Accounts' },
    { path: 'tokens', title: 'Tokens' },
    { path: 'programs', title: 'Programs' },
    { path: 'logs', title: 'Logs' },
];

// REVIEW(HOO-1701): layout 8 names the tabs after explorer2's parts of a transaction (explorer/screens/tx.tsx).
const EXPLORER2_TAB_TITLES = new Map([
    ['summary', 'Transaction details'],
    ['tokens', 'Token balances'],
    ['programs', 'Instructions'],
]);

const ZERO_CONFIRMATION_BAILOUT = 5;

type Props = Readonly<{
    params: SignatureProps;
}>;

export function TransactionDetailsPageClient({ params: { signature: raw } }: Props) {
    let signature: TransactionSignature | undefined;
    const searchParams = useSearchParams();

    try {
        const decoded = BASE58_ENCODER.encode(raw);
        if (decoded.length === 64) {
            signature = raw;
        }
    } catch (_err) {
        /* empty */
    }

    const status = useTransactionStatus(signature);
    const clusterStatus = useCluster().status;
    const fetchStatus = useFetchTransactionStatus();
    // REVIEW(HOO-1701): the current headers, framed or not, open the explanation as a disclosure.
    const headerVariant = useHeaderVariant();
    const balanceBlocks = useAtomValue(balanceBlocksAtom);
    const pixelLetters = useAtomValue(pixelLettersAtom);
    const waveLook = useAtomValue(waveLookAtom);
    const topStudy = useTopStudy();
    // REVIEW(HOO-1701): 13.16 and 13.18 set Inspect, Raw and Receipt as icons alone until `md`.
    const iconsOnPhone = hasIconButtonsOnPhone(headerVariant, topStudy);
    // REVIEW(HOO-1701): layout 8's head stands on Solana's bright green or red, so its buttons take the fill's dark ink.
    const onFill = headerVariant === 'explorer2-study' && topStudy === 20;
    const onRim = headerVariant === 'explorer2-study' && topStudy === 21;
    const fillButton = onFill ? 'ink' : onRim ? 'rim-outline' : 'outline';
    const wide = hasRail(headerVariant);
    // Layout 12 sets the head in the rail, with Inspect, the raw data and the receipt under it.
    const railFacts = headerVariant === 'explorer2-pro-rail';
    // Layouts 10 and 11 open on a hero.
    const blocks = hasHero(headerVariant);
    // Layouts 7–10 give the programs, Explain and a failure a block of their own.
    const proBlock = isExplorer2Pro(headerVariant) && headerVariant !== 'explorer2-pro';
    const { isLg } = useBreakpoint();
    const [zeroConfirmationRetries, setZeroConfirmationRetries] = useState(0);

    const { visible: isTabVisible } = useTabVisibility();
    const autoRefresh = useAutoRefreshState({
        bailedOut: zeroConfirmationRetries >= ZERO_CONFIRMATION_BAILOUT,
        enabled: Boolean(status?.data?.info && status.data.info.confirmations !== 'max'),
        isTabVisible,
    });

    // REVIEW(HOO-1701): layouts 8 and 9 set the Summary card, which asks for the status, inside the details, which
    // wait for it. So the page asks itself, or a transaction opened by a link inside the app never loads.
    useEffect(() => {
        if (signature !== undefined && !status && clusterStatus === ClusterStatus.Connected) fetchStatus(signature);
    }, [signature, clusterStatus]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (status?.status === FetchStatus.Fetched && status.data?.info && status.data.info.confirmations === 0) {
            setZeroConfirmationRetries(retries => retries + 1);
        }
    }, [status]);

    useEffect(() => {
        if (status?.status === FetchStatus.Fetching && autoRefresh === AutoRefresh.BailedOut) {
            setZeroConfirmationRetries(0);
        }
    }, [status, autoRefresh, setZeroConfirmationRetries]);

    if (isReceiptEnabled && searchParams.get('view') === 'receipt' && signature) {
        return <Receipt signature={signature} autoRefresh={autoRefresh} />;
    }

    const header = (
        <>
            {signature === undefined || clusterStatus === ClusterStatus.Failure ? (
                <PageHeader eyebrow="Transaction" />
            ) : (
                <TransactionHeader
                    signature={signature}
                    action={
                        <TransactionExplanation
                            key={signature}
                            signature={signature}
                            // REVIEW(HOO-1701): layout 8 opens the intents first, with Explain it inside them.
                            intents={onRim ? <TransactionIntents signature={signature} /> : undefined}
                            letters={pixelLetters}
                            wave={waveLook}
                            layout={
                                onRim
                                    ? 'intents'
                                    : headerVariant === 'framed' ||
                                        headerVariant === 'current' ||
                                        hasExplorer2Parts(headerVariant)
                                      ? 'disclosure'
                                      : 'inline'
                            }
                            // REVIEW(HOO-1701): layout 13 has no label over the answer; its toggle names it.
                            label={
                                headerVariant === 'explorer2-study'
                                    ? 'none'
                                    : hasExplorer2Parts(headerVariant)
                                      ? 'sentence'
                                      : 'caps'
                            }
                            // REVIEW(HOO-1701): layouts 7–10 answer in explorer2's type; a failure's answer stands in its block.
                            look={proBlock ? 'x2' : 'default'}
                            place={
                                blocks
                                    ? 'hero'
                                    : // Only layout 1 keeps a failure's reason in a block, which its answer joins.
                                      headerVariant === 'explorer2-pro-story' && status?.data?.info?.result.err
                                      ? 'failure'
                                      : 'programs'
                            }
                            // REVIEW(HOO-1701): the heroes of layouts 10 and 11 ask for an explanation, a failure's too;
                            // 13.18 asks in purple.
                            toggle={
                                hasExplainInHead(headerVariant, topStudy) ? 'violet' : blocks ? 'accent' : 'outline'
                            }
                            // REVIEW(HOO-1701): every layout sets Explain in purple and waits for the answer on one line
                            // of falling pixels, as 13.18 did.
                            tint={onFill ? 'ringed-violet' : 'violet'}
                            loading="pixels"
                            source={headerVariant === 'explorer2-study' ? 'foot' : 'label'}
                            links={headerVariant === 'explorer2-study' ? 'underlined' : 'hover'}
                        />
                    }
                    // REVIEW(HOO-1701): the receipt's View and Download, in the middle and explorer2 Pro header layouts;
                    // explorer2 Pro also takes the Summary card's Inspect.
                    actions={
                        blocks ? (
                            // Layout 10 downloads the raw transaction, then offers the receipt; Inspect stands beside
                            // Explain it.
                            <>
                                <RawDownload
                                    signature={signature}
                                    labelled={iconsOnPhone ? 'md' : true}
                                    variant={fillButton}
                                />
                                <ReceiptIconButtons
                                    signature={signature}
                                    labelled={iconsOnPhone ? 'md' : true}
                                    download={false}
                                    variant={fillButton}
                                />
                            </>
                        ) : (
                            <>
                                <ReceiptIconButtons
                                    signature={signature}
                                    variant={headerVariant === 'explorer2-page' ? 'ghost' : 'outline'}
                                    labelled={isExplorer2Story(headerVariant)}
                                />
                                {hasExplorer2Parts(headerVariant) && (
                                    <TransactionActions
                                        signature={signature}
                                        variant={headerVariant === 'explorer2-page' ? 'ghost' : 'outline'}
                                        labelled={isExplorer2Story(headerVariant)}
                                    />
                                )}
                            </>
                        )
                    }
                    inspect={
                        blocks ? (
                            <TransactionActions
                                signature={signature}
                                labelled={iconsOnPhone ? 'md' : true}
                                variant={fillButton}
                            />
                        ) : undefined
                    }
                    // REVIEW(HOO-1701): explorer2 page sets the Summary card in its own top, beside the transaction card.
                    summary={
                        headerVariant === 'explorer2-page' ? (
                            <SummaryCard signature={signature} autoRefresh={autoRefresh} />
                        ) : undefined
                    }
                />
            )}
            {/* REVIEW(HOO-1701): the design menu's Changes on top sets the balance changes after the header. */}
            {balanceBlocks && signature !== undefined && clusterStatus !== ClusterStatus.Failure && (
                <BalanceChangeBlocks
                    signature={signature}
                    spacing={headerVariant === 'explorer2-study' ? 'tight' : 'loose'}
                />
            )}
        </>
    );

    return (
        <PageLayout width={wide ? 'full' : undefined}>
            {/* REVIEW(HOO-1701): the review-only design menu with the header layouts; remove before the external PR. */}
            <DesignMenu
                label={signature !== undefined && <StudyName signature={signature} />}
                action={signature !== undefined && <StudyCarousel signature={signature} />}
            >
                <HeaderVariantSection />
            </DesignMenu>
            {wide && signature !== undefined && clusterStatus !== ClusterStatus.Failure ? (
                // REVIEW(HOO-1701): layouts 9 and 12 take the page's width: the card and the tabs down a rail on the
                // left, the head and the rest of the page beside them; 12 sets the head in the rail too.
                // Layout 2's rail is 40px narrower, so its card is, and the page's top padding stands as wide as its
                // sides.
                <div className={railGridVariants({ rail: headerVariant === 'explorer2-pro-wide' ? 'narrow' : 'wide' })}>
                    <aside
                        className={railAsideVariants({
                            rail: headerVariant === 'explorer2-pro-wide' ? 'narrow' : 'wide',
                        })}
                    >
                        {/* Stacked, layout 2's buttons stand 24px under the card, as layout 1's; in the rail, 16px. */}
                        <div className="mx-auto flex w-full max-w-[22rem] flex-col gap-6 lg:gap-4">
                            <TransactionHeader signature={signature} part="card" />
                            {/* REVIEW(HOO-1701): layout 2 sets the receipt's buttons and Inspect under its card. */}
                            {headerVariant === 'explorer2-pro-wide' && (
                                // Centred under the card while it stands over the rest; from its left edge in the rail.
                                <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                                    <ReceiptIconButtons signature={signature} labelled />
                                    <TransactionActions signature={signature} labelled />
                                </div>
                            )}
                        </div>
                        {railFacts && (
                            <TransactionHeader
                                signature={signature}
                                part="rail-facts"
                                actions={
                                    <>
                                        <TransactionActions signature={signature} labelled />
                                        <RawDownload signature={signature} />
                                        <ReceiptIconButtons signature={signature} labelled download={false} />
                                    </>
                                }
                            />
                        )}
                        {isLg && (
                            // The list sticks 24px from the top, under the room its summary takes once the card has gone.
                            <div className="sticky top-[calc(var(--rail-sum,0px)+1.5rem)]">
                                <TransactionRailTabs signature={signature} />
                            </div>
                        )}
                    </aside>
                    <div className="flex min-w-0 flex-col">
                        {header}
                        <PageSections>
                            <Suspense fallback={<LoadingCard message="Loading transaction details" />}>
                                <DetailsSection
                                    signature={signature}
                                    summary={<SummaryCard signature={signature} autoRefresh={autoRefresh} />}
                                    rail={isLg}
                                    pairs
                                />
                            </Suspense>
                        </PageSections>
                    </div>
                </div>
            ) : (
                <>
                    {header}
                    <PageSections>
                        {signature === undefined ? (
                            <ErrorCard text={`Signature "${raw}" is not valid`} />
                        ) : clusterStatus === ClusterStatus.Failure ? (
                            <ErrorCard text="RPC is not responding. Please change your RPC url and try again." />
                        ) : (
                            <>
                                {headerVariant !== 'explorer2-page' && !isExplorer2Story(headerVariant) && (
                                    <SummaryCard signature={signature} autoRefresh={autoRefresh} />
                                )}
                                <Suspense fallback={<LoadingCard message="Loading transaction details" />}>
                                    {/* REVIEW(HOO-1701): layout 8 sets Transaction details under the tabs, and names the tabs as
                                        explorer2 names its parts. */}
                                    <DetailsSection
                                        signature={signature}
                                        clearTabs={blocks}
                                        summary={
                                            isExplorer2Story(headerVariant) ? (
                                                <SummaryCard signature={signature} autoRefresh={autoRefresh} />
                                            ) : undefined
                                        }
                                    />
                                </Suspense>
                            </>
                        )}
                    </PageSections>
                </>
            )}
        </PageLayout>
    );
}

function DetailsSection({
    signature,
    summary,
    rail = false,
    pairs = false,
    clearTabs = false,
}: SignatureProps & {
    summary?: ReactNode;
    // REVIEW(HOO-1701): layout 9 sets the tabs in the page's rail, and each instruction beside its own part of the log.
    rail?: boolean;
    pairs?: boolean;
    clearTabs?: boolean;
}) {
    const details = useTransactionDetails(signature);
    const fetchDetails = useFetchTransactionDetails();
    const status = useTransactionStatus(signature);
    const transactionWithMeta = details?.data?.transactionWithMeta;
    const transaction = transactionWithMeta?.transaction;
    const message = transaction?.message;
    const { status: clusterStatus } = useCluster();
    const { isXxl } = useBreakpoint();
    // REVIEW(HOO-1701): the design menu's Hide unchanged folds the accounts and tokens whose balance did not change.
    const foldUnchanged = useAtomValue(foldUnchangedAtom);
    const tabs = useTransactionTabs({ explorer2: summary !== undefined, pairs, signature });
    const refreshDetails = () => fetchDetails(signature);

    const logsPanelRef = useRef<HTMLDivElement>(null);

    // Sync the sticky logs panel with the active instruction as the page scrolls.
    // Manual interaction (wheel, scrollbar, keyboard) takes over for 2s before auto-sync resumes.
    useLogsPanelScrollSync({ enabled: isXxl && !pairs, panelRef: logsPanelRef, watchValue: transactionWithMeta });

    useEffect(() => {
        if (!details && clusterStatus === ClusterStatus.Connected && status?.status === FetchStatus.Fetched) {
            fetchDetails(signature);
        }
    }, [signature, clusterStatus, status]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!status?.data?.info) {
        return null;
    } else if (!details || details.status === FetchStatus.Fetching) {
        return <LoadingCard />;
    } else if (details.status === FetchStatus.FetchFailed) {
        return <ErrorCard retry={refreshDetails} text="Failed to fetch details" />;
    } else if (!transactionWithMeta || !message) {
        return <ErrorCard text="Details are not available" />;
    }

    return (
        <>
            {!rail && (
                <BaseNavigationTabs
                    scrollSpy
                    tabs={tabs}
                    buildHref={path => `#${path}`}
                    // REVIEW(HOO-1701): layout 10's hero light shows through the bar until it sticks.
                    ground={clearTabs ? 'clear' : 'page'}
                />
            )}
            {summary}
            <Suspense fallback={<LoadingCard message="Loading accounts" />}>
                <AccountsCard signature={signature} fold={foldUnchanged} />
            </Suspense>
            <TokenBalancesCard signature={signature} fold={foldUnchanged} />
            {pairs ? (
                <>
                    <InstructionLogPairs signature={signature} />
                    <CUProfilingSection signature={signature} />
                </>
            ) : (
                <div className="flex flex-col space-y-9 pb-10 xxl:relative xxl:left-1/2 xxl:w-screen xxl:-translate-x-1/2 xxl:flex-row xxl:items-start xxl:gap-6 xxl:space-y-0 xxl:px-6">
                    <div className="xxl:min-w-0 xxl:flex-[1_1_0%] xxl:overflow-hidden">
                        <InstructionsSection signature={signature} />
                    </div>
                    <div
                        ref={logsPanelRef}
                        className="scrollbar-hide xxl:sticky xxl:top-[70px] xxl:max-h-[calc(100vh-90px)] xxl:min-w-0 xxl:flex-[1_1_0%] xxl:overflow-y-auto xxl:rounded-b-lg"
                        id="logs"
                    >
                        <ProgramLogSection signature={signature} />
                        <CUProfilingSection signature={signature} />
                    </div>
                </div>
            )}
        </>
    );
}

/**
 * The page's tabs: the token balances only when a token balance changed, and from `xxl` the logs under the
 * instructions' tab, as they stand beside them. REVIEW(HOO-1701): `explorer2` names them as explorer2 names its parts,
 * with a Summary tab first for the head; `pairs` keeps the logs under the instructions' tab at every width.
 */
function useTransactionTabs({
    signature,
    explorer2,
    pairs = false,
}: {
    signature: string;
    explorer2: boolean;
    pairs?: boolean;
}): NavigationTab[] {
    const details = useTransactionDetails(signature);
    const { isXxl } = useBreakpoint();
    const transactionWithMeta = details?.data?.transactionWithMeta;
    const meta = transactionWithMeta?.meta;
    const accountKeys = transactionWithMeta?.transaction.message.accountKeys;
    const hasTokens = Boolean(
        meta?.preTokenBalances &&
        meta.postTokenBalances &&
        accountKeys &&
        generateTokenBalanceRows(meta.preTokenBalances, meta.postTokenBalances, accountKeys).length > 0,
    );
    return useMemo(() => {
        const baseTabs = hasTokens ? ALL_TRANSACTION_TABS : ALL_TRANSACTION_TABS.filter(t => t.path !== 'tokens');
        const shownTabs = explorer2
            ? [
                  { path: 'overview', title: 'Summary' },
                  ...baseTabs.map(t => ({ ...t, title: EXPLORER2_TAB_TITLES.get(t.path) ?? t.title })),
              ]
            : baseTabs;
        return isXxl || pairs
            ? shownTabs
                  .filter(t => t.path !== 'logs')
                  .map(t =>
                      t.path === 'programs'
                          ? { path: 'programs', title: explorer2 ? 'Instructions and logs' : 'Programs & Logs' }
                          : t,
                  )
            : shownTabs;
    }, [hasTokens, isXxl, explorer2, pairs]);
}

// REVIEW(HOO-1701): layout 9's rail of tabs, from `lg`.
function TransactionRailTabs({ signature }: SignatureProps) {
    return (
        <RailTabs
            tabs={useTransactionTabs({ explorer2: true, pairs: true, signature })}
            summary={<TransactionHeader signature={signature} part="rail-summary" />}
        />
    );
}

// REVIEW(HOO-1701): the rail of layouts 2 and 12: 2's is 40px narrower, and its top padding (4px over the page's own 12px,
// or 20px from `lg`) as wide as the page's sides.
const railGridVariants = cva('grid gap-x-6', {
    variants: {
        rail: {
            narrow: 'lg:grid-cols-[15.5rem_minmax(0,1fr)] xl:grid-cols-[19.5rem_minmax(0,1fr)]',
            wide: 'lg:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)]',
        },
    },
});
const railAsideVariants = cva('flex min-w-0 flex-col gap-6', {
    variants: { rail: { narrow: 'pt-1', wide: 'pt-6' } },
});
