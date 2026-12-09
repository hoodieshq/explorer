import { Address } from '@components/common/Address';
import { Button } from '@components/shared/ui/button';
import { PublicKey } from '@solana/web3.js';
import type { ReactNode } from 'react';
import { Zap } from 'react-feather';

import { Card } from '@/app/shared/ui/Card';
import getInstructionCardScrollAnchorId from '@/app/utils/get-instruction-card-scroll-anchor-id';

import type { ExplanationResult, UnavailableReason } from '../api/fetch-explanation';
import type { Explanation, Segment } from '../model/explanation';

export type ExplanationCardState =
    { status: 'idle' } | { status: 'waiting' } | { status: 'loading' } | ExplanationResult;

export type Vote = 'up' | 'down';

type Props = {
    state: ExplanationCardState;
    /** The count of top-level instructions, shown while the model reads them. */
    instructionCount: number | undefined;
    vote: Vote | undefined;
    onExplain: () => void;
    onVote: (vote: Vote) => void;
};

const REASON_TEXT: Record<UnavailableReason, string> = {
    error: 'The explanation did not load.',
    outdated: 'This page is out of date. Reload the page to explain this transaction.',
    paused: 'Explanations are paused. Try again later.',
    'rate-limited': 'Too many requests. Try again in a minute.',
    refused: 'The Explorer could not verify this browser, so it cannot explain the transaction.',
    rejected: 'The Explorer could not explain this transaction.',
    'too-large': 'This transaction is too large to explain.',
};

export function BaseTransactionExplanation({ state, instructionCount, vote, onExplain, onVote }: Props) {
    return (
        <Card ui="dashkit" marginBottom="none">
            <div className="flex flex-col gap-3 p-4" aria-live="polite">
                <Content
                    state={state}
                    instructionCount={instructionCount}
                    vote={vote}
                    onExplain={onExplain}
                    onVote={onVote}
                />
            </div>
        </Card>
    );
}

function Content({ state, instructionCount, vote, onExplain, onVote }: Props) {
    switch (state.status) {
        case 'idle':
        case 'waiting':
            return (
                <StatusRow
                    text={
                        state.status === 'waiting'
                            ? 'The Explorer can explain this transaction when it is finalized.'
                            : 'Explain this transaction in plain English'
                    }
                >
                    <ExplainButton label="Explain" disabled={state.status === 'waiting'} onClick={onExplain} />
                </StatusRow>
            );
        case 'loading':
            return (
                <StatusRow
                    text={
                        instructionCount === undefined
                            ? 'Reading the transaction…'
                            : `Reading ${instructionCount} instruction${instructionCount === 1 ? '' : 's'}…`
                    }
                />
            );
        case 'unavailable':
            return (
                <StatusRow text={REASON_TEXT[state.reason]}>
                    {state.reason === 'error' && <ExplainButton label="Retry" onClick={onExplain} />}
                </StatusRow>
            );
        case 'ready':
            return <ExplanationText explanation={state.explanation} vote={vote} onVote={onVote} />;
    }
}

function StatusRow({ text, children }: { text: string; children?: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-white">
                <Zap size={14} aria-hidden />
                {text}
            </span>
            {children}
        </div>
    );
}

// A button, not a link: a crawler that follows every href must not start a model call.
function ExplainButton({ label, disabled, onClick }: { label: string; disabled?: boolean; onClick: () => void }) {
    return (
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onClick}>
            {label}
        </Button>
    );
}

const KIND_TITLE: Record<Explanation['kind'], string> = {
    deploy: 'Program deploy',
    mint: 'Mint',
    other: 'Transaction',
    stake: 'Stake',
    swap: 'Swap',
    transfer: 'Transfer',
    vote: 'Vote',
};

function ExplanationText({
    explanation,
    vote,
    onVote,
}: {
    explanation: Explanation;
    vote: Vote | undefined;
    onVote: (vote: Vote) => void;
}) {
    const { failure, headline, note, steps } = explanation;
    return (
        <>
            <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-outer-space-300">
                    {KIND_TITLE[explanation.kind]}
                </div>
                <p className="m-0 text-base text-white">
                    <Segments segments={headline} />
                </p>
            </div>
            {failure && (
                <p className="m-0 text-red-400">
                    <Segments segments={failure} />
                </p>
            )}
            {steps.length > 0 && (
                <ul className="m-0 flex list-disc flex-col gap-1 pl-4">
                    {steps.map((step, index) => (
                        // The steps of one answer never reorder, and two steps can hold the same text.
                        <li key={index}>
                            <Segments segments={step.segments} />{' '}
                            {step.instructions.map(number => (
                                <a
                                    key={number}
                                    className="ml-1"
                                    href={`#${getInstructionCardScrollAnchorId([number])}`}
                                >
                                    #{number}
                                </a>
                            ))}
                        </li>
                    ))}
                </ul>
            )}
            {note && (
                <p className="m-0 text-sm text-outer-space-300">
                    <Segments segments={note} />
                </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-outer-space-300">
                <span>AI-generated from on-chain data. Check it against the details below.</span>
                <span className="flex gap-1">
                    <VoteButton label="Good explanation" pressed={vote === 'up'} onClick={() => onVote('up')}>
                        👍
                    </VoteButton>
                    <VoteButton label="Bad explanation" pressed={vote === 'down'} onClick={() => onVote('down')}>
                        👎
                    </VoteButton>
                </span>
            </div>
        </>
    );
}

function VoteButton({
    label,
    pressed,
    onClick,
    children,
}: {
    label: string;
    pressed: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <Button type="button" variant="ghost" size="sm" aria-label={label} aria-pressed={pressed} onClick={onClick}>
            {children}
        </Button>
    );
}

function Segments({ segments }: { segments: Segment[] }) {
    return segments.map((segment, index) => {
        // The segments of one sentence never reorder, and two segments can hold the same value.
        if (segment.type === 'text') return <span key={index}>{segment.text}</span>;
        if (segment.type === 'address') return <InlineAddress key={index} address={segment.address} />;
        const { amount } = segment;
        return (
            <span key={index}>
                <strong className="font-semibold text-white">{amount.amount}</strong>{' '}
                {amount.asset === 'sol' ? 'SOL' : <InlineAddress address={amount.mint} fetchTokenLabelInfo />}
            </span>
        );
    });
}

function InlineAddress({ address, fetchTokenLabelInfo }: { address: string; fetchTokenLabelInfo?: boolean }) {
    return (
        <span className="inline-block max-w-full align-bottom">
            <Address pubkey={new PublicKey(address)} link fetchTokenLabelInfo={fetchTokenLabelInfo} />
        </span>
    );
}
