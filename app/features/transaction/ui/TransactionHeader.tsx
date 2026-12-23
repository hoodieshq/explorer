import { Skeleton } from '@components/shared/ui/skeleton';
import { getTransactionMemos } from '@entities/transaction-data';
import { FetchStatus } from '@providers/cache';
import { useTransactionDetails, useTransactionStatus } from '@providers/transactions';
import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

import { PageHeader } from '@/app/shared/ui/page-layout';

import { getCardDetails, getTransactionCardContent } from '../lib/transaction-card';
import {
    hasRail,
    isExplorer2Pro,
    isExplorer2Story,
    useHeaderCard,
    useHeaderMemo,
    useHeaderVariant,
} from '../model/header-variant';
import { useOutcomeSummary } from '../model/use-outcome-summary';
import { FailureCard, FailureCost } from './header-variants/FailureCard';
import type { HeaderFactsData } from './header-variants/HeaderFacts';
import { RailLine } from './header-variants/RailTabs';
import {
    Explorer2BlocksHeader,
    Explorer2Header,
    Explorer2ProHeader,
    Explorer2SideHeader,
    Explorer2SplitHeader,
    FramedHeader,
    MiddleHeader,
    ProgramsAndMemo,
    RailFacts,
} from './header-variants/VariantHeaders';
import { FailureSentence, OutcomeDetail, OutcomeHeadline, SentParties } from './OutcomeHeadline';
import { TransactionSignalsNotes } from './TransactionSignalsNotes';

// REVIEW(HOO-1701): loaded only when the explorer2 page layout is picked, with the explorer2 faces it brings. The layout
// is picked in the browser, so it skips the server; that also gives it a Suspense boundary of its own, so its loading
// does not blank the page around it.
const Explorer2PageHeader = dynamic(
    () => import('./header-variants/Explorer2PageHeader').then(module => module.Explorer2PageHeader),
    { ssr: false },
);

// REVIEW(HOO-1701): explorer2's card brings explorer2's faces with it, so it too loads in the browser only, when an
// explorer2 Pro layout shows it.
const TransactionCard2 = dynamic(
    () => import('./header-variants/TransactionCard2').then(module => module.TransactionCard2),
    { ssr: false },
);

// REVIEW(HOO-1701): layout 13, in the browser only: its switcher reaches into the navigation bar.
const TopBlockStudy = dynamic(() => import('./header-variants/TopBlockStudy').then(module => module.TopBlockStudy), {
    ssr: false,
});

// REVIEW(HOO-1701): layout 11, in the browser only, as the explorer2 page layout.
const TronHeader = dynamic(() => import('./header-variants/TronHeader').then(module => module.TronHeader), {
    ssr: false,
});

const EYEBROW = 'Transaction';

/**
 * The page title says what the transaction did. Under it: the recipient or the failure, the programs it called,
 * and the `action` (the Explain button, which opens its answer in place) on a line of its own; the memo, when there
 * is one, closes the header.
 */
export function TransactionHeader({
    signature,
    action,
    actions,
    inspect,
    summary,
    part,
}: {
    signature: string;
    /**
     * REVIEW(HOO-1701): layout 9 sets the card alone in the page's rail, apart from the head, and the record in two
     * lines over the rail's tabs once the card has gone. Layout 12 also sets the head's facts and buttons in the rail.
     */
    part?: 'card' | 'rail-summary' | 'rail-facts' | undefined;
    action?: ReactNode;
    // REVIEW(HOO-1701): View receipt and Download, shown by the middle and explorer2 Pro layouts.
    actions?: ReactNode;
    // REVIEW(HOO-1701): layout 10's Inspect, beside Explain it.
    inspect?: ReactNode;
    // REVIEW(HOO-1701): the Summary card, which the explorer2 page layout sets in its own top.
    summary?: ReactNode;
}) {
    const status = useTransactionStatus(signature);
    const info = status?.data?.info ?? undefined;
    const details = useTransactionDetails(signature);
    const { outcome, programs, signals } = useOutcomeSummary({ details, info, signature });
    // REVIEW(HOO-1701): the header layout picked in the design menu; keep one before the external PR.
    const variant = useHeaderVariant();
    const showCard = useHeaderCard();
    const showMemo = useHeaderMemo();

    if (part !== undefined && outcome.kind === 'unknown') return undefined;

    if (outcome.kind === 'unknown') {
        const isStatusLoading = !status || status.status === FetchStatus.Fetching;
        const isDetailsLoading = details?.status !== FetchStatus.Fetched && details?.status !== FetchStatus.FetchFailed;
        // Only the framed layout names the page above its title, so only its skeleton does: nothing jumps on load.
        if (isStatusLoading || (info && isDetailsLoading)) {
            return <HeaderSkeleton eyebrow={variant === 'framed' ? EYEBROW : undefined} />;
        }
        // Nothing to state: the transaction is missing or its details are empty, and the cards below say so.
        return <PageHeader eyebrow={EYEBROW}>{action}</PageHeader>;
    }

    const transactionWithMeta = details?.data?.transactionWithMeta;
    // REVIEW(HOO-1701): the design menu can hide the memo, to see a layout as a transaction without one.
    const memos = showMemo && transactionWithMeta ? getTransactionMemos(transactionWithMeta.transaction) : [];

    if (variant === 'framed') {
        return <FramedHeader outcome={outcome} programs={programs} action={action} memos={memos} />;
    }

    if (variant !== 'current') {
        const facts: HeaderFactsData = {
            blockTime: transactionWithMeta?.blockTime ?? undefined,
            failed: Boolean(info?.result.err),
            fee: transactionWithMeta?.meta?.fee,
            memos,
            signature,
            slot: info?.slot,
        };
        const instructionCount = transactionWithMeta?.transaction.message.instructions.length ?? 0;
        const signer = transactionWithMeta?.transaction.message.accountKeys.at(0)?.pubkey.toBase58();
        // explorer2's latest card, for both explorer2 Pro layouts.
        const card = showCard ? (
            <TransactionCard2
                content={getTransactionCardContent({ instructionCount, outcome, programs })}
                blockTime={facts.blockTime}
                signer={signer}
                // Tron's card is explorer2's own, with the coin and the amount in its middle.
                story={isExplorer2Story(variant) && variant !== 'explorer2-tron'}
                shape={variant === 'explorer2-pro-story' ? 'landscape' : 'portrait'}
                // Layout 3's card is smaller; its corners keep their type.
                corners={variant === 'explorer2-tron' ? 'fixed' : 'scale'}
                unitPlace={variant === 'explorer2-tron' ? 'below' : 'beside'}
                smallText={variant === 'explorer2-pro-story' ? 'floor' : 'scale'}
                // Layout 2's card tells whom from and to under its line, as the head's title did.
                lede={
                    variant === 'explorer2-pro-wide' && outcome.kind === 'sent' ? (
                        <SentParties outcome={outcome} plain />
                    ) : undefined
                }
                settled={describeSettled(info?.confirmations)}
                details={getCardDetails({
                    blockTime: facts.blockTime,
                    fee: facts.fee,
                    outcome,
                    programs,
                    signature,
                    signer,
                    slot: facts.slot,
                })}
            />
        ) : undefined;
        if (part === 'card') return card;
        if (part === 'rail-facts') {
            return (
                <RailFacts
                    outcome={outcome}
                    facts={facts}
                    settled={describeSettled(info?.confirmations)}
                    actions={actions}
                />
            );
        }
        if (part === 'rail-summary') {
            return (
                <RailLine
                    outcome={outcome}
                    failed={facts.failed}
                    settled={describeSettled(info?.confirmations)}
                    blockTime={facts.blockTime}
                />
            );
        }
        if (variant === 'explorer2-page') {
            return (
                <Explorer2PageHeader
                    outcome={outcome}
                    programs={programs}
                    facts={facts}
                    action={action}
                    actions={actions}
                    settled={describeSettled(info?.confirmations)}
                    card={card}
                    failure={
                        outcome.kind === 'failed' ? (
                            <FailureCard cause={outcome.cause} fee={facts.fee} instructionCount={instructionCount} />
                        ) : undefined
                    }
                    summary={summary}
                />
            );
        }
        if (variant === 'explorer2-tron') {
            return (
                <TronHeader
                    outcome={outcome}
                    failed={facts.failed}
                    settled={describeSettled(info?.confirmations)}
                    memos={memos}
                    card={card}
                    action={action}
                    actions={actions}
                    inspect={inspect}
                    id="overview"
                    headline={outcome.kind === 'failed' ? <FailureSentence cause={outcome.cause} /> : undefined}
                    failure={
                        outcome.kind === 'failed' ? (
                            <FailureCost cause={outcome.cause} fee={facts.fee} instructionCount={instructionCount} />
                        ) : undefined
                    }
                />
            );
        }
        if (variant === 'explorer2-blocks' || variant === 'explorer2-study') {
            const failed = outcome.kind === 'failed';
            // Layout 13 studies layouts of 10's block, with all it says.
            const Block = variant === 'explorer2-study' ? TopBlockStudy : Explorer2BlocksHeader;
            return (
                <Block
                    outcome={outcome}
                    programs={programs}
                    // The second block takes in what explorer2's card says beyond the facts: who signed it and to whom.
                    facts={{
                        ...facts,
                        from: transactionWithMeta?.transaction.message.accountKeys.at(0)?.pubkey,
                        instructionCount,
                        to:
                            outcome.kind === 'sent' && outcome.recipient?.kind === 'account'
                                ? outcome.recipient.address
                                : undefined,
                    }}
                    action={action}
                    actions={actions}
                    inspect={inspect}
                    settled={describeSettled(info?.confirmations)}
                    id="overview"
                    notes={<TransactionSignalsNotes signals={signals} />}
                    failure={
                        failed ? (
                            <FailureCard
                                cause={outcome.cause}
                                fee={facts.fee}
                                instructionCount={instructionCount}
                                look="hero"
                            />
                        ) : undefined
                    }
                />
            );
        }
        if (isExplorer2Pro(variant)) {
            // Layouts 7, 8 and 9 give the programs, Explain and the failure a block of their own; 8 lets the card tell
            // what happened. 9 sets the card in the page's rail, so its head goes without one; 12 sets the head there too.
            const programsBlock = variant !== 'explorer2-pro';
            const wide = hasRail(variant);
            // REVIEW(HOO-1701): a failure's reason is the title, as every compared layout sets it; only layout 1, whose
            // card holds the title, keeps it in a block of its own.
            const failureInBlock = programsBlock && outcome.kind === 'failed' && variant === 'explorer2-pro-story';
            return (
                <Explorer2ProHeader
                    outcome={outcome}
                    programs={programs}
                    facts={facts}
                    // A failure's block takes Explain with it.
                    action={failureInBlock ? undefined : action}
                    actions={actions}
                    settled={describeSettled(info?.confirmations)}
                    card={wide ? undefined : card}
                    programsBlock={programsBlock}
                    headlineInCard={variant === 'explorer2-pro-story'}
                    statusInCard={isExplorer2Story(variant) && card !== undefined}
                    head={variant !== 'explorer2-pro-rail'}
                    headCell={variant !== 'explorer2-pro-wide'}
                    id={isExplorer2Story(variant) ? 'overview' : undefined}
                    failure={
                        failureInBlock && outcome.kind === 'failed' ? (
                            <FailureCard
                                cause={outcome.cause}
                                fee={facts.fee}
                                instructionCount={instructionCount}
                                look="pro"
                                action={action}
                            />
                        ) : undefined
                    }
                />
            );
        }
        if (variant === 'explorer2-split') {
            return <Explorer2SplitHeader outcome={outcome} programs={programs} facts={facts} action={action} />;
        }
        if (variant === 'explorer2-side') {
            return <Explorer2SideHeader outcome={outcome} programs={programs} facts={facts} action={action} />;
        }
        return variant === 'explorer2' ? (
            <Explorer2Header outcome={outcome} programs={programs} facts={facts} action={action} />
        ) : (
            <MiddleHeader outcome={outcome} programs={programs} facts={facts} action={action} actions={actions} />
        );
    }

    return (
        // The title says what the transaction did, so it needs no "Transaction" label above it.
        // The page opens on the title, with no label above, so it gets more room than the header's 24px, growing with
        // the window: 32px on a phone, 56px from `sm`, 64px from `md`, 72px from `lg`, 80px from `xl`.
        <PageHeader
            title={<OutcomeHeadline outcome={outcome} />}
            size="lg"
            leading="snug"
            className="pt-8 sm:pt-14 md:pt-16 lg:pt-[4.5rem] xl:pt-20"
        >
            <OutcomeDetail outcome={outcome} />
            <TransactionSignalsNotes signals={signals} />
            {/* REVIEW(HOO-1701): the programs and the memo in a frame, as in the framed layout. With the header's 6px
                gap, under the outcome 24px on a phone, 36px from `sm`, 40px from `md`, 44px from `lg`, 48px from `xl`. */}
            <div className="mt-[1.125rem] sm:mt-[1.875rem] md:mt-[2.125rem] lg:mt-[2.375rem] xl:mt-[2.625rem]">
                <ProgramsAndMemo programs={programs} action={action} memos={memos} frame="box" />
            </div>
        </PageHeader>
    );
}

function HeaderSkeleton({ eyebrow }: { eyebrow: string | undefined }) {
    return (
        <PageHeader eyebrow={eyebrow} aria-busy="true" aria-label="Loading the transaction">
            <Skeleton className="my-1 h-8 w-3/4 max-w-xl md:h-9 lg:h-12" />
            <Skeleton className="mt-1.5 h-4 w-64 max-w-full" />
        </PageHeader>
    );
}

// REVIEW(HOO-1701): explorer2 Pro's word after the status, the Summary's Confirmation row in short.
function describeSettled(confirmations: number | 'max' | null | undefined): string {
    if (confirmations === 'max') return 'finalized';
    const count = confirmations ?? 0;
    return `${count} confirmation${count === 1 ? '' : 's'}`;
}
