import { render, screen } from '@testing-library/react';

import { BaseTransactionExplanation } from '../BaseTransactionExplanation';

vi.mock('@providers/cluster', () => ({ useCluster: () => ({ cluster: 0, genesisHash: undefined }) }));
vi.mock('@utils/url', () => ({ useClusterPath: ({ pathname }: { pathname: string }) => pathname }));
vi.mock('@entities/token-info', () => ({ useTokenInfos: () => ({ tokenInfos: new Map() }) }));

const RECIPIENT = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';

describe('BaseTransactionExplanation', () => {
    it('should keep an amount with its asset and the word before an address with it when the text wraps', () => {
        render(
            <BaseTransactionExplanation
                state={{
                    explanation: {
                        failure: null,
                        headline: [
                            { text: 'Sent ', type: 'text' },
                            { amount: { amount: '1.5', asset: 'sol' }, type: 'amount' },
                            { text: ' to ', type: 'text' },
                            { address: RECIPIENT, type: 'address' },
                        ],
                        kind: 'transfer',
                        note: null,
                        steps: [],
                    },
                    status: 'ready',
                }}
                instructionCount={1}
                onExplain={vi.fn()}
                onCollapse={vi.fn()}
            />,
        );

        // The raw text, since the default matcher would fold the no-break spaces into plain ones. The headline and the
        // block around it hold the same text.
        const [headline] = screen.getAllByText(
            (_, element) => element?.tagName === 'DIV' && element.textContent === 'Sent 1.5\u00A0SOL to\u00A07xKX…gAsU',
        );
        expect(headline).toBeInTheDocument();
    });

    describe('disclosure', () => {
        it('should open the answer under the toggle, which turns into Collapse', () => {
            const onCollapse = vi.fn();
            render(
                <BaseTransactionExplanation
                    state={{
                        explanation: {
                            failure: null,
                            headline: [{ text: 'Paid', type: 'text' }],
                            kind: 'transfer',
                            note: null,
                            steps: [],
                        },
                        status: 'ready',
                    }}
                    instructionCount={1}
                    onExplain={vi.fn()}
                    onCollapse={onCollapse}
                    layout="disclosure"
                />,
            );

            const toggle = screen.getByRole('button', { name: 'Explanation' });
            expect(toggle).toHaveAttribute('aria-expanded', 'true');
            expect(screen.getByRole('region', { name: 'Explanation' })).toHaveTextContent('Paid');
            expect(screen.getByRole('heading', { name: 'Explanation' })).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Explain' })).toBeNull();
            toggle.click();
            expect(onCollapse).toHaveBeenCalledTimes(1);
        });

        it('should show only a closed Explain toggle before a press', () => {
            const onExplain = vi.fn();
            render(
                <BaseTransactionExplanation
                    state={{ status: 'idle' }}
                    instructionCount={1}
                    onExplain={onExplain}
                    onCollapse={vi.fn()}
                    layout="disclosure"
                />,
            );

            const toggle = screen.getByRole('button', { name: 'Explain' });
            expect(toggle).toHaveAttribute('aria-expanded', 'false');
            expect(screen.queryByRole('region', { name: 'Explanation' })).toBeNull();
            toggle.click();
            expect(onExplain).toHaveBeenCalledTimes(1);
        });

        it('should keep the toggle as an open Explanation while the model reads', () => {
            render(
                <BaseTransactionExplanation
                    state={{ status: 'loading' }}
                    instructionCount={6}
                    onExplain={vi.fn()}
                    onCollapse={vi.fn()}
                    layout="disclosure"
                />,
            );

            expect(screen.getByRole('button', { name: 'Explanation' })).toHaveAttribute('aria-expanded', 'true');
            expect(screen.getByRole('heading', { name: 'Explanation' })).toBeInTheDocument();
            expect(screen.getByText('Reading 6 instructions…')).toBeInTheDocument();
        });
    });

    it('should mark the step the transaction failed at, number runs as ranges, and leave the failure to its block', () => {
        render(
            <BaseTransactionExplanation
                state={{
                    explanation: {
                        failure: [{ text: 'The pool returned less than the minimum.', type: 'text' }],
                        headline: [{ text: 'Tried to swap', type: 'text' }],
                        kind: 'swap',
                        note: null,
                        steps: [
                            { instructions: [2, 3, 4], segments: [{ text: 'Set the compute limit', type: 'text' }] },
                            { instructions: [7], segments: [{ text: 'Called the pool to swap', type: 'text' }] },
                        ],
                    },
                    status: 'ready',
                }}
                instructionCount={8}
                onExplain={vi.fn()}
                onCollapse={vi.fn()}
                layout="disclosure"
                look="x2"
                place="failure"
                failedInstruction={7}
            />,
        );

        expect(screen.getByRole('link', { name: 'Instructions 2 to 4' })).toHaveTextContent('2–4');
        const [first, failed] = screen.getAllByRole('listitem');
        expect(first).not.toHaveAttribute('aria-current');
        expect(failed).toHaveAttribute('aria-current', 'step');
        expect(failed).toHaveTextContent('Called the pool to swap (the transaction failed here)');
        expect(screen.queryByText('The pool returned less than the minimum.')).not.toBeInTheDocument();
    });
});
