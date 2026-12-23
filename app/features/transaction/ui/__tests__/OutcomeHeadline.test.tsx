import { PublicKey } from '@solana/web3.js';
import { fireEvent, render, screen } from '@testing-library/react';
import { BigNumber } from 'bignumber.js';

import type { KnownAction } from '../../lib/outcome-summary';
import { OutcomeDetail, OutcomeHeadline, ProgramList, SentParties } from '../OutcomeHeadline';

const SIGNER = new PublicKey('9noXzpXnkyEcKF3AeXqUHTdR59V5uvrRBUZ9bwfQwxNq');
const OTHER = new PublicKey('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU');
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const UNLISTED_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYb';
const NFT = '6K7ygtqiCEXeemP7z4bU1yLy8m7TsCxQWBzaZ1a7Uw5H';

const TOKEN_INFO: Record<string, { name: string; symbol: string }> = {
    [NFT]: { name: 'Barrel #12870', symbol: 'BARREL' },
    [USDC]: { name: 'USD Coin', symbol: 'USDC' },
};

vi.mock('@/app/providers/accounts/tokens', async importOriginal => ({
    ...(await importOriginal<typeof import('@/app/providers/accounts/tokens')>()),
    useScaledUiAmountMultiplier: (mint: string) =>
        mint === UNLISTED_MINT ? { multiplier: '2', status: 'known' } : { multiplier: '1', status: 'known' },
}));
vi.mock('@providers/cluster', () => ({ useCluster: () => ({ cluster: 0, genesisHash: undefined }) }));
vi.mock('@utils/url', () => ({ useClusterPath: ({ pathname }: { pathname: string }) => pathname }));
vi.mock('@entities/token-info', () => ({
    useTokenInfo: () => ({ tokenInfo: undefined }),
    useTokenInfos: ({ mints }: { mints: string[] }) => ({
        tokenInfos: new Map(mints.flatMap(mint => (TOKEN_INFO[mint] ? [[mint, TOKEN_INFO[mint]]] : []))),
    }),
}));

const sol = (lamports: number) => ({ delta: new BigNumber(lamports), kind: 'sol' as const });
const token = (mint: string, amount: string, decimals = 6) => ({
    decimals,
    delta: new BigNumber(amount),
    kind: 'token' as const,
    mint,
});

describe('OutcomeHeadline', () => {
    describe('with an action the Explorer names', () => {
        const SENDER = { address: SIGNER, kind: 'account' as const };
        const action = (words: string, rest: Partial<KnownAction> = {}): KnownAction => ({
            amounts: [],
            price: [],
            tail: undefined,
            words,
            ...rest,
        });

        it('should lead the title with the action in place of the verb of the balances', () => {
            const paid = sol(-1_288_000_000);
            const { container } = render(
                <OutcomeHeadline
                    outcome={{
                        action: action('Staked', { amounts: [paid] }),
                        kind: 'sent',
                        paid,
                        recipient: { address: OTHER, kind: 'account' },
                        sender: SENDER,
                    }}
                />,
            );

            // No recipient after the amount: the stake account is not someone the SOL was sent to.
            expect(container).toHaveTextContent('Staked 1.288 SOL', { normalizeWhitespace: true });
            expect(container).not.toHaveTextContent('to');
        });

        it('should state what was given for what, and close with the tail', () => {
            const traded = action('Staked', { amounts: [sol(-100_000_000)], price: [token(USDC, '0.08615')] });
            const withdrawn = action('Withdrew', { amounts: [sol(10_000_000)], tail: 'from stake' });
            const swapped = { kind: 'swapped' as const, paid: [], received: [] };

            const { container: tradedTitle } = render(<OutcomeHeadline outcome={{ ...swapped, action: traded }} />);
            const { container: withdrawnTitle } = render(
                <OutcomeHeadline outcome={{ ...swapped, action: withdrawn }} />,
            );

            expect(tradedTitle).toHaveTextContent('Staked 0.1 SOL for 0.08615 USDC');
            expect(withdrawnTitle).toHaveTextContent('Withdrew 0.01 SOL from stake');
        });

        it('should name an NFT among the amounts', () => {
            const minted = action('Minted', { amounts: [token(NFT, '1', 0)], price: [sol(-4_400_000_000)] });
            const { container } = render(
                <OutcomeHeadline
                    outcome={{ action: minted, item: token(NFT, '1', 0), kind: 'bought', price: sol(-4_400_000_000) }}
                />,
            );

            expect(container).toHaveTextContent('Minted Barrel #12870 for 4.4 SOL');
        });

        it('should put the balances under a title that has no amounts, in plain paid and received', () => {
            const outcome = {
                action: action('Listed an NFT for sale'),
                item: token(NFT, '-1', 0),
                kind: 'sold' as const,
                price: sol(2_039_280),
            };

            const { container: title } = render(<OutcomeHeadline outcome={outcome} />);
            const { container: detail } = render(<OutcomeDetail outcome={outcome} />);

            expect(title.textContent).toBe('Listed an NFT for sale');
            expect(detail).toHaveTextContent('The signer paid Barrel #12870 and received 0.002039 SOL');
        });

        it('should add no line under a title that states its amounts', () => {
            const received = [sol(10_000_000)];
            const { container } = render(
                <OutcomeDetail
                    outcome={{ action: action('Withdrew', { amounts: received }), kind: 'received', received }}
                />,
            );

            expect(container).toBeEmptyDOMElement();
        });
    });

    it('should say a Jito tip was paid beside the fee', () => {
        const { container } = render(
            <OutcomeDetail outcome={{ kind: 'signed', tip: new BigNumber(10_000), tokenHolders: [] }} />,
        );

        expect(container).toHaveTextContent('The signer paid only the fee and a Jito tip of 0.00001 SOL');
    });

    it('should state a swap with amounts and token symbols, and no sign', () => {
        const { container } = render(
            <OutcomeHeadline
                outcome={{ kind: 'swapped', paid: [sol(-500_000_000)], received: [token(USDC, '78.6712')] }}
            />,
        );

        expect(container).toHaveTextContent('Swapped 0.5 SOL for 78.67 USDC');
    });

    it('should join three amounts with commas and a final and', () => {
        const { container } = render(
            <OutcomeHeadline
                outcome={{ kind: 'deposited', paid: [sol(-1_000_000_000), token(USDC, '-2'), token(NFT, '-3')] }}
            />,
        );

        expect(container).toHaveTextContent('Deposited 1 SOL, 2 USDC and 3 BARREL');
    });

    it('should multiply a token amount by the scaled UI amount multiplier of its mint, and show the mint while it has no symbol', () => {
        const { container } = render(
            <OutcomeHeadline outcome={{ kind: 'received', received: [token(UNLISTED_MINT, '1.5')] }} />,
        );

        expect(container).toHaveTextContent('Received 3 Es9v…wNYb');
    });

    it('should name the NFT that was bought', () => {
        const { container } = render(
            <OutcomeHeadline outcome={{ item: token(NFT, '1', 0), kind: 'bought', price: sol(-4_400_000_000) }} />,
        );

        expect(container).toHaveTextContent('Bought Barrel #12870 for 4.4 SOL');
    });

    it('should count the recipients in the title, or name the one recipient there', () => {
        const { container: toMany } = render(
            <OutcomeHeadline
                outcome={{
                    kind: 'sent',
                    paid: sol(-3_000_000_000),
                    recipient: { addresses: [SIGNER, OTHER], kind: 'accounts' },
                    sender: { address: SIGNER, kind: 'account' },
                }}
            />,
        );
        const { container: toOne } = render(
            <OutcomeHeadline
                outcome={{
                    kind: 'sent',
                    paid: sol(-3_000_000_000),
                    recipient: { address: OTHER, kind: 'account' },
                    sender: { address: SIGNER, kind: 'account' },
                }}
            />,
        );

        expect(toMany).toHaveTextContent('Sent 3 SOL to 2 accounts');
        // No-break spaces keep "3 SOL" and "to 7xKX…gAsU" whole when the title wraps.
        expect(toOne.textContent).toBe('Sent 3\u00A0SOL to\u00A07xKX…gAsU');
    });

    // REVIEW(HOO-1701): the explorer2 page layout's headline.
    it('should link the recipient in the ink of the sentence when plain', () => {
        const { container } = render(
            <OutcomeHeadline
                outcome={{
                    kind: 'sent',
                    paid: sol(-3_000_000_000),
                    recipient: { address: OTHER, kind: 'account' },
                    sender: { address: SIGNER, kind: 'account' },
                }}
                plain
            />,
        );

        expect(container.textContent).toBe('Sent 3\u00A0SOL to\u00A07xKX…gAsU');
        const link = screen.getByRole('link', { name: '7xKX…gAsU' });
        expect(link).toHaveAttribute('href', expect.stringContaining(`/address/${OTHER.toBase58()}`));
        expect(link).toHaveClass('text-inherit', 'underline');
        expect(link).not.toHaveClass('font-mono');
    });

    it('should say nothing about the error in the title of a failed transaction', () => {
        const { container } = render(
            <OutcomeHeadline
                outcome={{
                    attempt: undefined,
                    cause: { code: 6001, index: 2, instruction: undefined, kind: 'program-error-code' },
                    kind: 'failed',
                }}
            />,
        );

        expect(container.textContent).toBe('Transaction failed');
    });
});

describe('SentParties', () => {
    it('should leave the recipient out of the title when the parties stand apart', () => {
        const { container } = render(
            <OutcomeHeadline
                outcome={{
                    kind: 'sent',
                    paid: sol(-3_000_000_000),
                    recipient: { address: OTHER, kind: 'account' },
                    sender: { address: SIGNER, kind: 'account' },
                }}
                parties="apart"
            />,
        );

        expect(container.textContent).toBe('Sent 3\u00A0SOL');
    });

    it('should name the sender and the recipient', () => {
        const { container } = render(
            <SentParties
                outcome={{
                    kind: 'sent',
                    paid: sol(-3_000_000_000),
                    recipient: { address: OTHER, kind: 'account' },
                    sender: { address: SIGNER, kind: 'account' },
                }}
            />,
        );

        expect(container.textContent).toBe('from\u00A09noX…wxNq to\u00A07xKX…gAsU');
    });

    it('should count the senders of a token, a link to the token balances', () => {
        render(
            <SentParties
                outcome={{
                    kind: 'sent',
                    paid: token(USDC, '-3'),
                    recipient: undefined,
                    sender: { addresses: [SIGNER, OTHER], kind: 'accounts' },
                }}
            />,
        );

        expect(screen.getByRole('link', { name: '2 accounts' })).toHaveAttribute('href', '#tokens');
    });

    it('should count the senders of SOL, a link to the accounts', () => {
        render(
            <SentParties
                outcome={{
                    kind: 'sent',
                    paid: sol(-3_000_000_000),
                    recipient: { address: OTHER, kind: 'account' },
                    sender: { addresses: [SIGNER, OTHER, new PublicKey(USDC)], kind: 'accounts' },
                }}
            />,
        );

        expect(screen.getByRole('link', { name: '3 accounts' })).toHaveAttribute('href', '#accounts');
    });

    it('should list the counted accounts, linked, once the count is focused', async () => {
        render(
            <SentParties
                outcome={{
                    kind: 'sent',
                    paid: sol(-3_000_000_000),
                    recipient: { addresses: [SIGNER, OTHER], kind: 'accounts' },
                    sender: { address: SIGNER, kind: 'account' },
                }}
            />,
        );
        expect(screen.queryByRole('link', { name: '7xKX…gAsU' })).not.toBeInTheDocument();

        fireEvent.focus(screen.getByRole('link', { name: '2 accounts' }));

        expect(await screen.findByRole('link', { name: '7xKX…gAsU' })).toHaveAttribute(
            'href',
            `/address/${OTHER.toBase58()}`,
        );
    });
});

describe('OutcomeDetail', () => {
    it('should state the failed instruction, its error and the fee', () => {
        const { container } = render(
            <OutcomeDetail
                outcome={{
                    attempt: undefined,
                    cause: { code: 6001, index: 2, instruction: undefined, kind: 'program-error-code' },
                    kind: 'failed',
                }}
            />,
        );

        expect(container).toHaveTextContent('Instruction 3: custom error 6001. Only the fee was charged');
    });

    it('should not repeat the full stop of an error message', () => {
        const { container } = render(
            <OutcomeDetail
                outcome={{
                    attempt: undefined,
                    cause: {
                        index: 0,
                        instruction: undefined,
                        kind: 'program-error-named',
                        message: 'Slippage tolerance exceeded.',
                        name: 'SlippageToleranceExceeded',
                    },
                    kind: 'failed',
                }}
            />,
        );

        expect(container).toHaveTextContent(
            'Instruction 1: SlippageToleranceExceeded. Slippage tolerance exceeded. Only the fee was charged',
        );
    });

    it('should leave the one recipient of a transfer to the title', () => {
        const { container } = render(
            <OutcomeDetail
                outcome={{
                    kind: 'sent',
                    paid: sol(-1),
                    recipient: { address: OTHER, kind: 'account' },
                    sender: { address: SIGNER, kind: 'account' },
                }}
            />,
        );

        expect(container).toBeEmptyDOMElement();
    });

    it('should render nothing for a swap', () => {
        const { container } = render(<OutcomeDetail outcome={{ kind: 'swapped', paid: [], received: [] }} />);

        expect(container).toBeEmptyDOMElement();
    });
});

describe('ProgramList', () => {
    it('should name three programs and count the others', () => {
        const programs = ['Jupiter', 'Token Program', 'System Program', 'Orca', 'Raydium'].map((programName, i) => ({
            programId: new PublicKey(new Uint8Array(32).fill(i + 1)),
            programName,
        }));

        const { container } = render(<ProgramList programs={programs} />);

        expect(container).toHaveTextContent('Programs: Jupiter, Token Program, System Program and 2 more');
        expect(screen.getByRole('link', { name: '2 more' })).toHaveAttribute('href', '#programs');
    });

    it('should name a fourth program rather than count one other', () => {
        const programs = ['Jupiter', 'Token Program', 'System Program', 'Orca'].map((programName, i) => ({
            programId: new PublicKey(new Uint8Array(32).fill(i + 1)),
            programName,
        }));

        const { container } = render(<ProgramList programs={programs} />);

        expect(container).toHaveTextContent('Programs: Jupiter, Token Program, System Program, Orca');
        expect(container).not.toHaveTextContent('more');
    });

    it('should leave the label out of the value look, whose place names it', () => {
        const programs = [{ programId: new PublicKey(new Uint8Array(32).fill(1)), programName: 'Jupiter' }];

        const { container } = render(<ProgramList programs={programs} look="value" />);

        expect(container).toHaveTextContent('Jupiter');
        expect(container).not.toHaveTextContent('Programs');
    });
});

describe('OutcomeDetail of a transaction where the signer paid only the fee', () => {
    const VAULT = new PublicKey('A9PzVmoBvTMLSh8VcaPQfYc3qwH63pmLuMxRmWraqGYk');
    const POOL = new PublicKey('GX1trQsnakqpgSS7m6KPdYDwNtc8gz2pobLwdR24VnzA');

    it('should say nothing when no tokens changed', () => {
        const { container } = render(<OutcomeDetail outcome={{ kind: 'signed', tokenHolders: [] }} />);

        expect(container).toBeEmptyDOMElement();
    });

    it('should name both sides whose tokens changed', () => {
        const { container } = render(<OutcomeDetail outcome={{ kind: 'signed', tokenHolders: [VAULT, POOL] }} />);

        expect(container).toHaveTextContent('The signer paid only the fee. Tokens of A9Pz…qGYk and GX1t…VnzA changed');
    });

    it('should count the holders when there are more than two', () => {
        const { container } = render(
            <OutcomeDetail outcome={{ kind: 'signed', tokenHolders: [VAULT, POOL, OTHER] }} />,
        );

        expect(container).toHaveTextContent('The signer paid only the fee. Tokens of 3 other accounts changed');
    });
});

describe('OutcomeHeadline address hover', () => {
    it('should mark every place on the page that shows the hovered recipient, and unmark it on leave', () => {
        render(
            <>
                <OutcomeHeadline
                    outcome={{
                        kind: 'sent',
                        paid: sol(-1),
                        recipient: { address: OTHER, kind: 'account' },
                        sender: { address: SIGNER, kind: 'account' },
                    }}
                />
                <span data-address={OTHER.toBase58()}>card row</span>
            </>,
        );
        const recipient = screen.getByTitle(OTHER.toBase58());
        const cardRow = screen.getByText('card row');

        fireEvent.mouseEnter(recipient);
        expect(recipient).toHaveClass('address-highlight');
        expect(cardRow).toHaveClass('address-highlight');

        fireEvent.mouseLeave(recipient);
        expect(recipient).not.toHaveClass('address-highlight');
        expect(cardRow).not.toHaveClass('address-highlight');
    });
});
