import { PublicKey } from '@solana/web3.js';
import { render, screen } from '@testing-library/react';
import { BigNumber } from 'bignumber.js';

import { OutcomeValue } from '../OutcomeValue';

const PAYER = new PublicKey('9noXzpXnkyEcKF3AeXqUHTdR59V5uvrRBUZ9bwfQwxNq');
const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

vi.mock('@/app/providers/accounts/tokens', async importOriginal => ({
    ...(await importOriginal<typeof import('@/app/providers/accounts/tokens')>()),
    useScaledUiAmountMultiplier: () => ({ multiplier: '2', status: 'known' }),
}));
vi.mock('@components/common/Address', () => ({ Address: () => <span>address</span> }));

describe('OutcomeValue', () => {
    it('should multiply a token amount by the scaled UI amount multiplier of its mint', () => {
        const { container } = render(
            <OutcomeValue
                feePayer={PAYER}
                outcome={{
                    instructions: [],
                    kind: 'balance-change',
                    paid: [{ delta: new BigNumber('-1.5'), kind: 'token', mint: MINT }],
                    received: [],
                    subject: PAYER,
                }}
            />,
        );

        expect(container).toHaveTextContent('Paid -3 address');
    });

    it('should state the paid amounts, then the received amounts', () => {
        const { container } = render(
            <OutcomeValue
                feePayer={PAYER}
                outcome={{
                    instructions: [],
                    kind: 'balance-change',
                    paid: [{ delta: new BigNumber(-42_665), kind: 'sol' }],
                    received: [{ delta: new BigNumber('135'), kind: 'token', mint: MINT }],
                    subject: PAYER,
                }}
            />,
        );

        expect(container).toHaveTextContent('Paid -◎0.000042665, received +270 address');
    });

    it('should start the sentence with Received when the subject paid nothing', () => {
        const { container } = render(
            <OutcomeValue
                feePayer={PAYER}
                outcome={{
                    instructions: [],
                    kind: 'balance-change',
                    paid: [],
                    received: [{ delta: new BigNumber(1_000_000_000), kind: 'sol' }],
                    subject: PAYER,
                }}
            />,
        );

        expect(container.textContent).toBe('Received +◎1');
    });

    it('should link the number of the failed instruction to its card', () => {
        render(
            <OutcomeValue
                feePayer={PAYER}
                outcome={{
                    cause: { code: 6001, index: 2, instruction: undefined, kind: 'program-error-code' },
                    kind: 'failed',
                }}
            />,
        );

        expect(screen.getByRole('link', { name: '#3' })).toHaveAttribute('href', '#ix-3');
    });
});
