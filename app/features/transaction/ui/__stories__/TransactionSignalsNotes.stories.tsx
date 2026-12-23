import { PublicKey } from '@solana/web3.js';
import { nextjsParameters } from '@storybook-config/decorators';
import type { Meta, StoryObj } from '@storybook-config/types';
import { BigNumber } from 'bignumber.js';

import { withTransactionProviders } from '../__fixtures__/withTransactionProviders';
import { TransactionSignalsNotes } from '../TransactionSignalsNotes';

const OTHER = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const usdc = (amount: number) => ({ decimals: 6, delta: new BigNumber(amount), kind: 'token' as const, mint: USDC });

const meta: Meta<typeof TransactionSignalsNotes> = {
    component: TransactionSignalsNotes,
    decorators: [
        Story => {
            const Wrapper = withTransactionProviders({}, {}, {});
            return (
                <Wrapper>
                    <Story />
                </Wrapper>
            );
        },
    ],
    parameters: { ...nextjsParameters },
    tags: ['autodocs', 'test'],
    title: 'Features/Transaction/TransactionSignalsNotes',
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Quote: Story = {
    args: { signals: { claim: { kind: 'quote', name: 'Make Purchase' }, flagged: [], grants: [] } },
};

export const Contradiction: Story = {
    args: {
        signals: {
            claim: { kind: 'contradiction', name: 'Claim Reward', paid: [usdc(-500)] },
            flagged: [],
            grants: [],
        },
    },
};

export const ContradictionWithHiddenName: Story = {
    args: {
        signals: { claim: { kind: 'contradiction', name: undefined, paid: [usdc(-500)] }, flagged: [], grants: [] },
    },
};

export const Warning: Story = {
    args: {
        signals: {
            claim: { kind: 'quote', name: 'Claim Reward' },
            flagged: [new PublicKey(OTHER)],
            grants: [{ amount: undefined, kind: 'spend', mint: USDC, to: OTHER }],
        },
    },
};
