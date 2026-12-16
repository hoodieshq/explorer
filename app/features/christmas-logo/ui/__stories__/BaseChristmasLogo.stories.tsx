import type { Meta, StoryObj } from '@storybook-config/types';

import { BaseChristmasLogo } from '../BaseChristmasLogo';

const meta: Meta<typeof BaseChristmasLogo> = {
    args: { className: 'h-28 w-auto' },
    component: BaseChristmasLogo,
    tags: ['autodocs', 'test'],
    title: 'Features/ChristmasLogo/BaseChristmasLogo',
};

export default meta;
type Story = StoryObj<typeof meta>;

export const HatOnA: Story = {};
export const Tree: Story = { args: { tree: true } };
