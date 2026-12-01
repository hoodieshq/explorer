import type { Meta, StoryObj } from '@storybook-config/types';
import { expect, within } from 'storybook/test';

import { BaseMemoCard } from '../BaseMemoCard';

const meta = {
    component: BaseMemoCard,
    parameters: {
        docs: {
            description: {
                component: [
                    'Design B of the transaction page (REVIEW(HOO-3039)): every memo of the transaction in a card of its own with no title, 12px under the Summary card, each in full with the inline copy icon Summary uses. Line breaks in a memo are kept.',
                    '',
                    '## References',
                    '',
                    '- [OverviewCard](?path=/docs/shared-overviewcard--docs) — the same card Summary uses, here without a title, which leaves out its title row',
                    '- [KeyValue](?path=/docs/shared-keyvalue--docs) — one row per memo, labelled Memo, or Memo 1, Memo 2 when there are several',
                    '- TextValue (`@/app/shared/ui/key-value`) — the memo text in the body font, whitespace kept',
                    '- Copyable (`@components/common/Copyable`) — the inline copy icon before each memo, as on Signature and Fee payer',
                ].join('\n'),
            },
        },
    },
    tags: ['autodocs', 'test'],
    title: 'Features/Transaction/BaseMemoCard',
} satisfies Meta<typeof BaseMemoCard>;

export default meta;
type Story = StoryObj<typeof meta>;

// A payout tagged with its reference ID.
export const OneMemo: Story = {
    args: { memos: ['PAYOUT-EX-abac8c1d-0b5e-4c7a-9b2e-11f3d2c4a5b6'] },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('Memo', { selector: 'div' })).toBeVisible();
    },
};

// Two hashes anchored in one transaction: each memo gets a numbered row of its own.
export const SeveralMemos: Story = {
    args: {
        memos: [
            '0x9f2c4e1a7b3d5f8e0c6a2b4d9e1f3a5c7b9d0e2f4a6c8b1d3e5f7a9c0b2d4e6f8',
            '0x1a3c5e7f9b0d2f4a6c8e1b3d5f7a9c0e2b4d6f8a1c3e5b7d9f0a2c4e6b8d1f3a5',
        ],
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('Memo 1')).toBeVisible();
        await expect(canvas.getByText('Memo 2')).toBeVisible();
    },
};

// A memo written on several lines keeps its line breaks.
export const MultilineMemo: Story = {
    args: { memos: ['Invoice 2026-118\nDesign review, November\nPaid in full'] },
};
