// REVIEW(HOO-1701): layout 11, after explorer2's Tron direction (project/directions/tron and the tx-header concepts'
// Fragment 5); remove with the layout if it loses.
import { cn } from '@components/shared/utils';
import type { ReactNode } from 'react';

import { Card } from '@/app/shared/ui/Card';

import type { OutcomeSummary } from '../../lib/outcome-summary';
import { HeaderMemos } from '../HeaderMemos';
import { OutcomeHeadline } from '../OutcomeHeadline';
import { StatusTag } from './HeaderFacts';
import { HERO_CALLS } from './VariantHeaders';

/**
 * explorer2's Tron stage with only the end of its chain: the status, what the transaction did in giant display type and
 * a lede on the left; on the right explorer2's card of the result, which turns over to the parameters. A violet haze
 * stands behind the card; Tron's floor of hairlines is left out. The stage
 * reaches both edges of the window and up to the navigation bar; its content keeps the page's column. Under `lg` it
 * stacks: the words, then the card. A failure's reason is the headline, as the card says what failed, and its cost the lede; Explain details and the page's buttons
 * follow it, and an answer opens under them. Where the money went follows the stage, then the memo, each a card of its
 * own.
 */
export function TronHeader({
    outcome,
    failed,
    settled,
    memos,
    card,
    headline,
    failure,
    action,
    actions,
    inspect,
    funds,
    id,
}: {
    outcome: Exclude<OutcomeSummary, { kind: 'unknown' }>;
    failed: boolean;
    /** How settled the transaction is, after the status: "finalized", or how many confirmations it has. */
    settled: string;
    memos: string[];
    /** explorer2's card of the result. */
    card: ReactNode;
    /** A failure's reason, which takes the headline's place: the card already says what failed. */
    headline?: ReactNode;
    /** What a failure cost and where it stopped, as the lede under its reason. */
    failure?: ReactNode;
    action: ReactNode;
    actions?: ReactNode;
    inspect?: ReactNode;
    /** Where the money went: the accounts whose balance changed and the transfers, right under the stage. */
    funds?: ReactNode;
    /** The Summary tab's anchor. */
    id?: string | undefined;
}) {
    return (
        <header id={id} className="mb-6 flex flex-col gap-6">
            {/* As wide as the window, and up through the page's top padding (PageLayout's pt-3, lg:pt-5) to the bar. */}
            <div className="relative isolate -mt-3 ml-[calc(50%-50vw)] mr-[calc(50%-50vw)] overflow-clip px-[calc(50vw-50%)] lg:-mt-5">
                {/* A hairline at the column's foot, where the stage meets the page under it. */}
                <div className="grid gap-x-11 gap-y-10 border-0 border-b border-solid border-outer-space-800 pb-12 pt-8 md:pb-[4.5rem] md:pt-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <div className="flex min-w-0 flex-col items-start lg:self-end">
                        {/* The page's own status badge, rounded as the buttons and the card around it, not Tron's square. */}
                        <StatusTag failed={failed} size="control" settled={settled} />
                        <h1 className="m-0 mt-7 text-4xl font-medium leading-[1.05] tracking-[-0.04em] text-white [text-wrap:balance] md:text-5xl xl:text-[3.5rem]">
                            {headline ?? <OutcomeHeadline outcome={outcome} />}
                        </h1>
                        {/* A failure's cost is explorer2's lede, 17/28, muted. A success has none: the programs are left to
                            Explain details and the page under the hero. */}
                        {failure && (
                            <div className="mt-7 max-w-lg text-[1.0625rem] leading-7 text-outer-space-300">
                                {failure}
                            </div>
                        )}
                        <div className={cn(HERO_CALLS, 'mt-8')}>
                            {action}
                            <div
                                className={cn('flex flex-wrap items-center gap-2', action && 'col-start-2 row-start-1')}
                            >
                                {inspect}
                                {actions}
                            </div>
                        </div>
                    </div>
                    {/* The card keeps its top when an answer lengthens the words beside it. Stacked, it stands at the left edge,
                        as Tron's does. */}
                    <div className="relative w-full max-w-[20rem] lg:self-start">
                        {/* Tron's violet haze, behind the card; the stage clips it at the window's edges. */}
                        <div
                            aria-hidden
                            className="pointer-events-none absolute -inset-x-[60%] -inset-y-[40%] -z-10"
                            style={{
                                background:
                                    'radial-gradient(ellipse 50% 50% at 50% 50%, rgb(98 54 245 / 0.18), transparent 72%)',
                            }}
                        />
                        {card}
                    </div>
                </div>
            </div>
            {funds}
            {memos.length > 0 && (
                <Card ui="dashkit" marginBottom="none">
                    <HeaderMemos memos={memos} label="pro" className="px-4 py-3.5 md:px-6" />
                </Card>
            )}
        </header>
    );
}
