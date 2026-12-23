import { PublicKey } from '@solana/web3.js';
import { render, screen } from '@testing-library/react';
import { BigNumber } from 'bignumber.js';

import type { TransactionSignals } from '../../lib/transaction-signals';
import { TransactionSignalsNotes } from '../TransactionSignalsNotes';

const OTHER = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

vi.mock('@/app/providers/accounts/tokens', async importOriginal => ({
    ...(await importOriginal<typeof import('@/app/providers/accounts/tokens')>()),
    useScaledUiAmountMultiplier: () => ({ multiplier: '1', status: 'known' }),
}));
vi.mock('@providers/cluster', () => ({ useCluster: () => ({ cluster: 0, genesisHash: undefined }) }));
vi.mock('@utils/url', () => ({ useClusterPath: ({ pathname }: { pathname: string }) => pathname }));
vi.mock('@entities/token-info', () => ({
    useTokenInfo: () => ({ tokenInfo: undefined }),
    useTokenInfos: () => ({ tokenInfos: new Map([[USDC, { name: 'USD Coin', symbol: 'USDC' }]]) }),
}));

const usdc = (amount: number) => ({ decimals: 6, delta: new BigNumber(amount), kind: 'token' as const, mint: USDC });

describe('TransactionSignalsNotes', () => {
    it('should render nothing without signals', () => {
        const { container } = renderNotes({});

        expect(container).toBeEmptyDOMElement();
    });

    it('should quote the program and raise no alert', () => {
        const { container } = renderNotes({ claim: { kind: 'quote', name: 'Make Purchase' } });

        // The whole of it: the line ends with the quote, no full stop after it.
        expect(container.textContent).toBe('The program calls this “Make Purchase”');
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('should set what was paid against the name that promises money', () => {
        const { container } = renderNotes({
            claim: { kind: 'contradiction', name: 'Claim Reward', paid: [usdc(-500)] },
        });

        expect(container).toHaveTextContent('The program calls this “Claim Reward”, but the signer only paid 500 USDC');
    });

    it('should leave a suspicious name out of the contradiction', () => {
        const { container } = renderNotes({ claim: { kind: 'contradiction', name: undefined, paid: [usdc(-500)] } });

        expect(container).toHaveTextContent(
            'The program describes this as money coming in, but the signer only paid 500 USDC',
        );
    });

    it('should warn of control handed over', () => {
        renderNotes({
            grants: [
                { amount: usdc(7), kind: 'spend', mint: USDC, to: OTHER },
                { amount: undefined, kind: 'spend', mint: USDC, to: OTHER },
                { amount: usdc(500), kind: 'token-account', to: OTHER },
            ],
        });

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('lets 7xKX…gAsU spend up to 7 USDC from the signer’s account.');
        expect(alert).toHaveTextContent('lets 7xKX…gAsU spend any amount of USDC from the signer’s account.');
        expect(alert).toHaveTextContent('gave 7xKX…gAsU control of a token account with 500 USDC.');
    });

    it('should list three warnings and count the others', () => {
        const flagged = Array.from({ length: 5 }, () => new PublicKey(OTHER));
        renderNotes({ flagged });

        expect(screen.getAllByText('flagged in a known scam or hack', { exact: false })).toHaveLength(3);
        expect(screen.getByRole('alert')).toHaveTextContent('And 2 more like this.');
    });
});

function renderNotes(signals: Partial<TransactionSignals>) {
    return render(<TransactionSignalsNotes signals={{ claim: undefined, flagged: [], grants: [], ...signals }} />);
}
