import type { Meta, StoryObj } from '@storybook-config/types';
import { expect, fn, within } from 'storybook/test';

import { BaseTransactionExplanation } from '../BaseTransactionExplanation';

const meta: Meta<typeof BaseTransactionExplanation> = {
    args: { instructionCount: 7, onCollapse: fn(), onExplain: fn() },
    component: BaseTransactionExplanation,
    tags: ['autodocs', 'test'],
    title: 'Features/TransactionExplanation/BaseTransactionExplanation',
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {
    args: { state: { status: 'idle' } },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByRole('button', { name: 'Explain' })).toBeEnabled();
    },
};

export const Waiting: Story = { args: { state: { status: 'waiting' } } };

export const Loading: Story = { args: { state: { status: 'loading' } } };
export const LoadingPixels: Story = {
    args: { layout: 'disclosure', loading: 'pixels', state: { status: 'loading' }, toggle: 'violet' },
};

export const Ready: Story = {
    args: {
        state: {
            explanation: {
                failure: null,
                headline: [
                    { text: 'Swapped ', type: 'text' },
                    { amount: { amount: '0.000042665', asset: 'sol' }, type: 'amount' },
                    { text: ' for another token', type: 'text' },
                ],
                kind: 'swap',
                note: [{ text: 'A temporary token account held the SOL during the swap.', type: 'text' }],
                steps: [
                    {
                        instructions: [3, 4],
                        segments: [{ text: 'Wrapped the SOL into a new token account', type: 'text' }],
                    },
                    {
                        instructions: [7],
                        segments: [{ text: 'Closed the token account to recover its rent', type: 'text' }],
                    },
                ],
            },
            status: 'ready',
        },
    },
};

export const Failed: Story = {
    args: {
        state: {
            explanation: {
                failure: [{ text: 'The pool returned less than the minimum that the signer set.', type: 'text' }],
                headline: [{ text: 'Tried to swap SOL for a token', type: 'text' }],
                kind: 'swap',
                note: null,
                steps: [],
            },
            status: 'ready',
        },
    },
};

export const X2: Story = {
    args: {
        ...Ready.args,
        label: 'sentence',
        layout: 'disclosure',
        look: 'x2',
        programNames: ['Compute', 'Compute', 'System', 'ATA', 'Token', 'Token', 'Memo'],
    },
};

export const X2InFailure: Story = {
    args: {
        failedInstruction: 7,
        layout: 'disclosure',
        look: 'x2',
        place: 'failure',
        programNames: ['System', 'Compute', 'Compute', 'Compute', 'ATA', 'ATA', 'Ai79…', 'Token'],
        state: {
            explanation: {
                failure: [{ text: 'The pool returned less than the minimum that the signer set.', type: 'text' }],
                headline: [{ text: 'Tried to swap SOL for a token, and the swap failed', type: 'text' }],
                kind: 'swap',
                note: null,
                steps: [
                    {
                        instructions: [2, 3, 4],
                        segments: [{ text: 'Set the compute limit and the priority fee', type: 'text' }],
                    },
                    { instructions: [5, 6], segments: [{ text: 'Created a temporary token account', type: 'text' }] },
                    { instructions: [7], segments: [{ text: 'Called the pool to swap, which failed', type: 'text' }] },
                    {
                        instructions: [8],
                        segments: [{ text: 'Would have closed the temporary account', type: 'text' }],
                    },
                ],
            },
            status: 'ready',
        },
    },
};

export const Unavailable: Story = { args: { state: { reason: 'paused', status: 'unavailable' } } };

export const UnavailableWithRetry: Story = { args: { state: { reason: 'error', status: 'unavailable' } } };
