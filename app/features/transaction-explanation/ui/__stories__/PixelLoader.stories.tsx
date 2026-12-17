import type { Meta, StoryObj } from '@storybook-config/types';

import { PixelLoader } from '../PixelLoader';

const meta: Meta<typeof PixelLoader> = {
    component: PixelLoader,
    tags: ['autodocs'],
    title: 'Features/TransactionExplanation/PixelLoader',
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Accent: Story = { args: { tone: 'accent' } };

export const Violet: Story = { args: { tone: 'violet' } };
