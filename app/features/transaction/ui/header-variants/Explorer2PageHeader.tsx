'use client';

// REVIEW(HOO-1701): the explorer2 page layout, explorer2 Pro's page top in explorer2's own type and colours; remove with
// that layout if it loses.
import { Timestamp } from '@components/shared/ui/timestamp';
import { cn } from '@components/shared/utils';
import { useClusterPath } from '@utils/url';
import { cva } from 'class-variance-authority';
import Link from 'next/link';
import { type ReactNode, useEffect, useState } from 'react';

import type { InvokedProgram, OutcomeSummary } from '../../lib/outcome-summary';
import { OutcomeDetail, OutcomeHeadline } from '../OutcomeHeadline';
import { X2_FONTS } from './explorer2-fonts';
import { X2, X2_STATE } from './explorer2-look';
import type { HeaderFactsData } from './HeaderFacts';
import { ProgramsAndMemo } from './VariantHeaders';
import { X2Icon } from './X2Icon';

/**
 * explorer2 Pro's page top, as explorer2 draws it. From `xl` the transaction card stands in a 22rem column on the left;
 * the right column holds the head, one sheet parted by hairlines (the headline, the status with the receipt's buttons
 * and Inspect, then the signature, time and slot in tiles), the failure card when the transaction failed, the memo,
 * and the Transaction details fold (`summary`). Below `xl` the whole top is one 40rem column, centred, the card leading it.
 * The programs and the Explain button, which explorer2 has not, close the head's first cell.
 */
export function Explorer2PageHeader({
    outcome,
    programs,
    facts,
    action,
    actions,
    settled,
    card,
    failure,
    summary,
}: {
    outcome: Exclude<OutcomeSummary, { kind: 'unknown' }>;
    programs: InvokedProgram[];
    facts: HeaderFactsData;
    action: ReactNode;
    actions?: ReactNode;
    /** How settled it is, after the status: "finalized", or a count of confirmations. */
    settled: string;
    card?: ReactNode;
    /** explorer2's failure card, for a transaction that failed. */
    failure?: ReactNode;
    /** The Transaction details fold, the last card of the top. */
    summary?: ReactNode;
}) {
    const { signature, slot, blockTime, failed, memos } = facts;
    return (
        <header className={cn(X2_FONTS, X2.root, pageLayoutVariants({ card: card !== undefined }))}>
            {card && (
                <div className="flex flex-col items-center xl:items-stretch">
                    <div className="w-full max-w-[22rem]">{card}</div>
                </div>
            )}
            <div className="flex min-w-0 flex-col gap-4 xl:gap-6">
                {/* One sheet: its ground stops inside the frame, so the 1px gaps between the cells draw the hairlines. */}
                <div
                    className={cn(
                        X2.frame,
                        'grid grid-cols-1 gap-px overflow-hidden bg-[rgba(255,255,255,0.08)] bg-clip-padding sm:grid-cols-2',
                    )}
                >
                    <div className={cn(X2.ground, 'flex flex-col gap-3 px-4 py-5 sm:col-span-2 md:p-6')}>
                        <h1 className={cn(X2.display, X2.h1)}>
                            <OutcomeHeadline outcome={outcome} plain />
                        </h1>
                        {/* explorer2 says why a transaction failed in its own card; the line under the title stays for the rest. */}
                        {!failed && <OutcomeDetail outcome={outcome} />}
                        <div className="flex flex-wrap items-center gap-2">
                            <StatusMark failed={failed} settled={settled} />
                            {actions}
                        </div>
                        <div className="mt-1">
                            <ProgramsAndMemo programs={programs} action={action} memos={[]} frame="bare" look="x2" />
                        </div>
                    </div>
                    <Fact k="Signature" className="sm:row-span-2">
                        <CopyableValue value={signature} what="Signature" />
                    </Fact>
                    <Fact k="Time">
                        {blockTime === undefined ? 'Unavailable' : <Timestamp unixTimestamp={blockTime} />}
                    </Fact>
                    <Fact k="Slot" className="relative">
                        {slot === undefined ? '—' : <SlotLink slot={slot} />}
                    </Fact>
                </div>
                {failure}
                {memos.length > 0 && (
                    <div className={cn(X2.frame, 'flex')}>
                        <Fact k={memos.length === 1 ? 'Memo' : 'Memos'} className="flex-1">
                            {memos.map((memo, index) => (
                                // A memo list never reorders, and two memos can hold the same text.
                                <span key={index} className="block whitespace-pre-line">
                                    {memo}
                                </span>
                            ))}
                        </Fact>
                    </div>
                )}
                {summary}
            </div>
        </header>
    );
}

/** explorer2's status tag: the state's mark and word on its soft ground, then how settled it is, in the regular weight. */
function StatusMark({ failed, settled }: { failed: boolean; settled: string }) {
    const state = failed ? X2_STATE.failed : X2_STATE.success;
    return (
        <span
            className="inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap pl-1.5 pr-2.5 text-sm font-medium"
            style={{ background: state.soft, color: state.color }}
        >
            <X2Icon name={failed ? 'failed' : 'landed'} size={16} />
            {failed ? 'Failed' : 'Success'}
            <span className="-ml-1.5 font-normal">, {settled}</span>
        </span>
    );
}

/** A tile of the head: its name, quiet, over its value. */
function Fact({ k, className, children }: { k: string; className?: string; children: ReactNode }) {
    return (
        <dl className={cn(X2.ground, 'm-0 flex min-w-0 flex-col gap-0.5 px-4 py-3.5 md:px-6', className)}>
            <dt className={cn(X2.muted, 'text-[13px] font-normal leading-5')}>{k}</dt>
            <dd className="m-0 min-w-0 text-[15px] leading-[22px] [overflow-wrap:anywhere]">{children}</dd>
        </dl>
    );
}

/** A value set whole in mono, with the copy button on its first line. */
function CopyableValue({ value, what }: { value: string; what: string }) {
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), 1600);
        return () => window.clearTimeout(timer);
    }, [copied]);
    return (
        <span className="inline-flex min-w-0 items-start gap-0.5">
            <span className={cn(X2.mono, 'text-sm [overflow-wrap:anywhere]')}>{value}</span>
            <button
                type="button"
                className={cn(
                    X2.muted,
                    'relative -my-0.5 inline-grid size-6 shrink-0 cursor-pointer place-items-center border-0 bg-transparent p-0 hover:text-[#f2f2ee]',
                    // The icon is small to see; its press reaches 44px.
                    'after:absolute after:-inset-2.5 after:content-[""]',
                )}
                aria-label={copied ? `${what} copied` : `Copy ${what.toLowerCase()}`}
                title={copied ? 'Copied' : `Copy ${what.toLowerCase()}`}
                onClick={() => navigator.clipboard.writeText(value).then(() => setCopied(true))}
            >
                <X2Icon name={copied ? 'copied' : 'copy'} size={16} />
            </button>
        </span>
    );
}

/** The slot in mono; the whole tile takes the press, not only the number. */
function SlotLink({ slot }: { slot: number }) {
    const href = useClusterPath({ pathname: `/block/${slot}` });
    return (
        <Link
            href={href}
            className={cn(
                X2.mono,
                'text-sm text-[#f2f2ee] underline-offset-4 after:absolute after:inset-0 after:content-[""] hover:text-[#f2f2ee] hover:underline',
            )}
        >
            {slot.toLocaleString('en-US')}
        </Link>
    );
}

// explorer2's article: one 40rem column below `xl`, the card above the record; from `xl` the card's 22rem column
// beside it. Without the card the record keeps the page's width.
const pageLayoutVariants = cva('mb-6 mt-6', {
    variants: {
        card: {
            false: '',
            true: 'mx-auto grid w-full max-w-[40rem] gap-8 xl:max-w-none xl:grid-cols-[22rem_minmax(0,1fr)] xl:gap-6',
        },
    },
});
