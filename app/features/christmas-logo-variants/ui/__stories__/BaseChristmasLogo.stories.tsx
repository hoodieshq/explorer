import type { Meta, StoryObj } from '@storybook-config/types';

import { BaseChristmasLogo } from '../BaseChristmasLogo';

const meta: Meta<typeof BaseChristmasLogo> = {
    argTypes: {
        phase: { control: 'inline-radio', options: ['still', 'in', 'out'] },
        variant: { control: 'inline-radio', options: ['hat', 'tree-lights', 'scarf', 'cycle'] },
    },
    args: { className: 'h-28 w-auto' },
    component: BaseChristmasLogo,
    tags: ['autodocs', 'test'],
    title: 'Features/ChristmasLogoVariants/BaseChristmasLogo',
};

export default meta;
type Story = StoryObj<typeof meta>;

export const HatOnA: Story = { args: { variant: 'hat' } };
export const Scarf: Story = { args: { variant: 'scarf' } };
export const TreeWithLights: Story = { args: { variant: 'tree-lights' } };
export const Cycle: Story = { args: { phase: 'in', variant: 'cycle' } };
