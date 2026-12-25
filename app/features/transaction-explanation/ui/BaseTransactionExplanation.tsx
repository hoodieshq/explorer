import { FailedSentenceAddress } from '@components/common/FailedSentenceAddress';
import { InlineAddress } from '@components/common/InlineAddress';
import { Button } from '@components/shared/ui/button';
import { formatUiAmount } from '@entities/token-amount';
import { PublicKey } from '@solana/web3.js';
import { pluralUnits } from '@utils/index';
import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { cn } from '@/app/components/shared/utils';
import { SOL_SYMBOL } from '@/app/shared/lib/sol-symbol';
import { ROW_PADDING } from '@/app/shared/ui/spacing';
import getInstructionCardScrollAnchorId from '@/app/utils/get-instruction-card-scroll-anchor-id';

import type { UnavailableReason } from '../api/fetch-explanation';
import type { Explanation, Segment } from '../model/explanation';
import type { ExplanationState } from '../model/use-transaction-explanation';
import { ExplainIcon } from './ExplainIcon';
import { ExplanationTokenAmount } from './ExplanationTokenAmount';

const panelVariants = cva('grid transition-[grid-template-rows,margin,opacity] duration-200 ease-in-out', {
    variants: {
        open: {
            // The negative margin cancels one `gap-3` of the OverviewCard, so a closed panel takes no space.
            false: '-mt-3 grid-rows-[0fr] opacity-0',
            true: 'grid-rows-[1fr] opacity-100',
        },
    },
});

type Props = {
    state: ExplanationState;
    isOpen: boolean;
    panelId: string;
    instructionCount: number | undefined;
    onRetry: () => void;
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

// A second request can give another answer. A rejected answer stays in the browser cache, so a retry reads it again.
const RETRYABLE_REASONS: readonly UnavailableReason[] = ['error', 'paused', 'rate-limited'];

export function BaseTransactionExplanation({ state, isOpen, panelId, instructionCount, onRetry }: Props) {
    return (
        <div id={panelId} className={panelVariants({ open: isOpen })}>
            <div
                className="min-h-0 overflow-hidden"
                aria-live="polite"
                inert={!isOpen}
                data-testid="transaction-explanation-panel"
            >
                {state.status !== 'idle' && state.status !== 'waiting' && (
                    <section
                        aria-label="Explanation"
                        className={cn(
                            // The padding and the gaps are those of the intent list, which ends the same Summary card.
                            'flex flex-col gap-2.5 rounded-lg border border-solid border-[#7d55d9] bg-outer-space-900',
                            ROW_PADDING,
                        )}
                    >
                        <Content state={state} instructionCount={instructionCount} onRetry={onRetry} />
                    </section>
                )}
            </div>
        </div>
    );
}

type ContentProps = Pick<Props, 'instructionCount' | 'onRetry'> & {
    state: Exclude<ExplanationState, { status: 'idle' | 'waiting' }>;
};

function Content({ state, instructionCount, onRetry }: ContentProps) {
    switch (state.status) {
        case 'loading':
            return (
                <StatusRow
                    text={
                        instructionCount === undefined
                            ? 'Reading the transaction…'
                            : `Reading ${pluralUnits(instructionCount, 'instruction')}…`
                    }
                />
            );
        case 'unavailable':
            return (
                <StatusRow text={REASON_TEXT[state.reason]}>
                    {RETRYABLE_REASONS.includes(state.reason) && (
                        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                            Retry
                        </Button>
                    )}
                </StatusRow>
            );
        case 'ready':
            return <ExplanationText explanation={state.explanation} />;
    }
}

function StatusRow({ text, children }: { text: string; children?: ReactNode }) {
    return (
        // The height of a `sm` button, so the text does not move when the button disappears
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm text-white">
                <ExplainIcon size={14} className="shrink-0 text-[#a98bf0]" />
                {text}
            </span>
            {children}
        </div>
    );
}

const KIND_TITLE: Record<Explanation['kind'], string | undefined> = {
    deploy: 'Program deploy',
    mint: 'Mint',
    // The page title already says "Transaction", so an unnamed kind gets no title of its own.
    other: undefined,
    stake: 'Stake',
    swap: 'Swap',
    transfer: 'Transfer',
    vote: 'Vote',
};

function ExplanationText({ explanation }: { explanation: Explanation }) {
    const { failure, headline, note, steps } = explanation;
    const title = KIND_TITLE[explanation.kind];
    return (
        <>
            {title && <div className="text-sm font-medium text-white">{title}</div>}
            {/* The title names all of the text, so the gaps inside the text are smaller than the gap under the title. */}
            <div className="flex flex-col gap-2 text-sm leading-normal text-white [overflow-wrap:anywhere]">
                <div>
                    <Segments segments={headline} />
                </div>
                {failure && (
                    <div className="text-destructive">
                        <Segments segments={failure} isFailure />
                    </div>
                )}
                {steps.length > 0 && (
                    <ul className="m-0 flex list-disc flex-col gap-2 pl-4">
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
                    <div>
                        <Segments segments={note} />
                    </div>
                )}
            </div>
            <p className="m-0 text-xs text-outer-space-300">
                AI-generated from on-chain data. Check it against the details below.
            </p>
        </>
    );
}

function Segments({ segments, isFailure = false }: { segments: Segment[]; isFailure?: boolean }) {
    const SentenceAddress = isFailure ? FailedSentenceAddress : InlineAddress;
    return segments.map((segment, index) => {
        // The segments of one sentence never reorder, and two segments can hold the same value.
        if (segment.type === 'text') return <span key={index}>{segment.text}</span>;
        if (segment.type === 'address')
            return <SentenceAddress key={index} pubkey={new PublicKey(segment.address)} link fetchTokenLabelInfo />;
        const { amount } = segment;
        return (
            // The quotes show where the amount starts, so text of the model such as `1/` does not read as a part of it.
            <span key={index}>
                “
                {amount.asset === 'sol' ? (
                    <>
                        <span className="font-mono">{formatUiAmount(amount.amount)}</span> {SOL_SYMBOL}
                    </>
                ) : (
                    <ExplanationTokenAmount amount={amount.amount} mint={amount.mint} isInFailure={isFailure} />
                )}
                ”
            </span>
        );
    });
}
