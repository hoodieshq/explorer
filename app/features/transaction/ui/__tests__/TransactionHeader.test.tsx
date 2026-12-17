import { FetchStatus } from '@providers/cache';
import type { ParsedTransactionWithMeta } from '@solana/web3.js';
import { PublicKey } from '@solana/web3.js';
import { mockParsedTransactionDetails, mockTransactionStatus } from '@storybook-config/__fixtures__/transactions';
import { act, render, screen, waitFor, within } from '@testing-library/react';

import { swrWrapper } from '@/app/__tests__/swr-hook';

import {
    DEFAULT_SIGNATURE,
    FEE_PAYER,
    MOCK_FAILED_STATUS,
    MOCK_FAILED_TX,
    MOCK_PARSED_TX,
    MOCK_STATUS,
    RECIPIENT,
    TOKEN_ACCOUNT,
    TOKEN_MINT,
} from '../__fixtures__/transaction';
import { withTransactionProviders } from '../__fixtures__/withTransactionProviders';
import { TransactionHeader } from '../TransactionHeader';

vi.mock('next/navigation', () => import('@/app/__tests__/next-navigation'));

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), gtag: vi.fn() }));

const UNNAMED_PROGRAM = new PublicKey('pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA');
const CALLED_PROGRAM = 'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc';
const BASE_TX = MOCK_PARSED_TX.data?.transactionWithMeta as ParsedTransactionWithMeta;
const MEMO_PROGRAM = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
const UNNAMED_INSTRUCTION = { accounts: [], data: '3Bxs4h24hBtQy9rw', programId: UNNAMED_PROGRAM };

beforeEach(() => {
    vi.stubGlobal('fetch', mocks.fetch);
    vi.stubGlobal('gtag', mocks.gtag);
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_ANALYTICS_ID', 'G-TEST');
    mocks.fetch.mockResolvedValue({ json: async () => ({ idls: {} }), ok: true });
});

afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('TransactionHeader', () => {
    it('should title a failed transaction by what it set out to do and state the failed instruction and its error under the title', async () => {
        renderHeader({ parsed: MOCK_FAILED_TX, status: MOCK_FAILED_STATUS });

        expect(await findTitle('Transfer failed')).toBeInTheDocument();
        expect(header()).toHaveTextContent('Instruction 1: generic instruction error. Only the fee was charged.');
    });

    it('should state the error from the status alone while the details fetch is open', async () => {
        renderHeader({ parsed: { status: FetchStatus.Fetching }, status: MOCK_FAILED_STATUS });

        expect(await findTitle('Transaction failed')).toBeInTheDocument();
        expect(header()).toHaveTextContent('Instruction 1: generic instruction error.');
    });

    it('should show a skeleton and no title for a successful transaction while the details fetch is open', async () => {
        renderHeader({ parsed: { status: FetchStatus.Fetching } });

        expect(await screen.findByRole('banner', { busy: true })).toBeInTheDocument();
        expect(screen.queryByRole('heading')).not.toBeInTheDocument();
        expect(mocks.gtag).not.toHaveBeenCalled();
    });

    it('should state the SOL that the fee payer sent beyond the fee, its recipient and the programs', async () => {
        renderHeader();

        const short = `${RECIPIENT.toBase58().slice(0, 4)}…${RECIPIENT.toBase58().slice(-4)}`;
        expect(await findTitle(`Sent 0.000005 SOL to ${short}`)).toBeInTheDocument();
        expect(within(header()).getByText('Programs')).toBeInTheDocument();
        expect(within(header()).getByRole('link', { name: 'System Program' })).toBeInTheDocument();
        expect(linkTargets(header())).toContainEqual(expect.stringContaining(`/address/${RECIPIENT.toBase58()}`));
    });

    it('should tell the outcome of a signer that is not the fee payer, with the link of the mint', async () => {
        renderHeader({
            parsed: transaction({
                accountKeys: [
                    { pubkey: FEE_PAYER, signer: true },
                    { pubkey: RECIPIENT, signer: true },
                    { pubkey: TOKEN_ACCOUNT, signer: false },
                ],
                postBalances: [999_995_000, 5, 5],
                preBalances: [1_000_000_000, 5, 5],
            }),
        });

        expect(await findTitle(name => name.startsWith('Received 1 '))).toBeInTheDocument();
        expect(linkTargets(header())).toContainEqual(expect.stringContaining(`/address/${TOKEN_MINT.toBase58()}`));
    });

    it('should title a transaction that moved nothing as signed, and link a program that no name source names', async () => {
        renderHeader({
            parsed: transaction({
                accountKeys: [...BASE_TX.transaction.message.accountKeys, { pubkey: UNNAMED_PROGRAM, signer: false }],
                instructions: [UNNAMED_INSTRUCTION],
                postBalances: [999_995_000, 0, 0, 1, 1],
                preBalances: [1_000_000_000, 0, 0, 1, 1],
            }),
        });

        expect(await findTitle('Signed a transaction')).toBeInTheDocument();
        expect(linkTargets(header())).toContainEqual(expect.stringContaining(`/address/${UNNAMED_PROGRAM.toBase58()}`));
        await waitFor(() =>
            expect(mocks.gtag).toHaveBeenCalledWith(
                'event',
                'tx_outcome_viewed',
                expect.objectContaining({ outcome_class: 'signed' }),
            ),
        );
    });

    it('should show the markup of an AnchorError message as characters', async () => {
        const err = { InstructionError: [0, { Custom: 6040 }] };
        renderHeader({
            parsed: transaction({
                err,
                logMessages: [
                    'Program log: AnchorError occurred. Error Code: Slippage. Error Number: 6040. Error Message: <a href="https://example.com">claim</a>.',
                ],
            }),
            status: mockTransactionStatus({ err }),
        });

        await findTitle('Transfer failed');
        expect(header()).toHaveTextContent('Slippage. <a href="https://example.com">claim</a>.');
        expect(linkTargets(header())).not.toContain('https://example.com');
    });

    it('should link the account of an InsufficientFundsForRent error', async () => {
        const err = { InsufficientFundsForRent: { account_index: 1 } };
        renderHeader({ parsed: transaction({ err }), status: mockTransactionStatus({ err }) });

        await findTitle('Transfer failed');
        expect(header()).toHaveTextContent('InsufficientFundsForRent');
        expect(linkTargets(header())).toContainEqual(expect.stringContaining(`/address/${RECIPIENT.toBase58()}`));
    });

    it('should render the action under the title', async () => {
        renderHeader({ action: <button type="button">Explain</button> });

        await findTitle(name => name.startsWith('Sent 0.000005 SOL to '));
        expect(within(header()).getByRole('button', { name: 'Explain' })).toBeInTheDocument();
    });

    it('should close the header with the memo of the transaction', async () => {
        renderHeader({
            parsed: transaction({
                instructions: [
                    ...BASE_TX.transaction.message.instructions,
                    { parsed: 'PAYOUT-EX-1', program: 'spl-memo', programId: MEMO_PROGRAM },
                ],
            }),
        });

        await findTitle(name => name.startsWith('Sent 0.000005 SOL to '));
        expect(within(header()).getByText('Memo')).toBeInTheDocument();
        expect(within(header()).getByText('PAYOUT-EX-1')).toBeInTheDocument();
    });

    it('should show no memo for a transaction without one', async () => {
        renderHeader();

        await findTitle(name => name.startsWith('Sent 0.000005 SOL to '));
        expect(within(header()).queryByText('Memo')).toBeNull();
    });

    describe('GA4 event', () => {
        it('should send one event with the class and the version, and none when the details load again', async () => {
            const { parsedEntries, rerender } = renderHeader({ parsed: MOCK_FAILED_TX, status: MOCK_FAILED_STATUS });

            await waitFor(() => expect(mocks.gtag).toHaveBeenCalledTimes(1));
            expect(mocks.gtag).toHaveBeenCalledWith('event', 'tx_outcome_viewed', {
                outcome_class: 'builtin-instruction-error',
                transaction_version: 'legacy',
            });

            parsedEntries[DEFAULT_SIGNATURE] = { status: FetchStatus.Fetching };
            rerender(<TransactionHeader signature={DEFAULT_SIGNATURE} />);
            parsedEntries[DEFAULT_SIGNATURE] = MOCK_FAILED_TX;
            rerender(<TransactionHeader signature={DEFAULT_SIGNATURE} />);

            expect(await findTitle('Transfer failed')).toBeInTheDocument();
            expect(mocks.gtag).toHaveBeenCalledTimes(1);
        });

        it('should send the class unknown when the details hold no transaction', async () => {
            renderHeader({ parsed: mockParsedTransactionDetails() });

            await waitFor(() =>
                expect(mocks.gtag).toHaveBeenCalledWith('event', 'tx_outcome_viewed', {
                    outcome_class: 'unknown',
                    transaction_version: undefined,
                }),
            );
            expect(screen.queryByRole('heading')).not.toBeInTheDocument();
        });

        it('should send no event for a signature that has no status', async () => {
            renderHeader({
                parsed: mockParsedTransactionDetails(),
                status: { data: { info: null, signature: DEFAULT_SIGNATURE }, status: FetchStatus.Fetched },
            });

            expect(await screen.findByRole('banner', { busy: false })).toBeInTheDocument();
            expect(screen.queryByRole('heading')).not.toBeInTheDocument();
            expect(mocks.gtag).not.toHaveBeenCalled();
        });

        it('should wait for the IDL of a called program that failed, then send the class of the named error', async () => {
            const respondFor = deferIdlResponses();
            const err = { InstructionError: [0, { Custom: 6001 }] };
            renderHeader({
                parsed: transaction({
                    accountKeys: [
                        ...BASE_TX.transaction.message.accountKeys,
                        { pubkey: UNNAMED_PROGRAM, signer: false },
                    ],
                    err,
                    instructions: [UNNAMED_INSTRUCTION],
                    logMessages: [
                        `Program ${UNNAMED_PROGRAM.toBase58()} invoke [1]`,
                        `Program ${CALLED_PROGRAM} invoke [2]`,
                        `Program ${CALLED_PROGRAM} failed: custom program error: 0x1771`,
                        `Program ${UNNAMED_PROGRAM.toBase58()} failed: custom program error: 0x1771`,
                    ],
                }),
                status: mockTransactionStatus({ err }),
            });

            await findTitle('Swap failed');
            expect(header()).toHaveTextContent('custom error 6001');
            await respondFor(UNNAMED_PROGRAM.toBase58(), {});
            expect(mocks.gtag).not.toHaveBeenCalled();

            await respondFor(CALLED_PROGRAM, { anchor: { errors: [{ code: 6001, name: 'InvalidTick' }] } });

            await waitFor(() => expect(mocks.gtag).toHaveBeenCalledTimes(1));
            expect(mocks.gtag).toHaveBeenCalledWith(
                'event',
                'tx_outcome_viewed',
                expect.objectContaining({ outcome_class: 'program-error-named' }),
            );
            await waitFor(() => expect(header()).toHaveTextContent('InvalidTick'));
        });

        it('should send the class of the custom code when the IDL fetch fails', async () => {
            mocks.fetch.mockResolvedValue({ ok: false, status: 502 });
            const err = { InstructionError: [0, { Custom: 6001 }] };
            renderHeader({
                parsed: transaction({
                    accountKeys: [
                        ...BASE_TX.transaction.message.accountKeys,
                        { pubkey: UNNAMED_PROGRAM, signer: false },
                    ],
                    err,
                    instructions: [UNNAMED_INSTRUCTION],
                    logMessages: [
                        `Program ${UNNAMED_PROGRAM.toBase58()} invoke [1]`,
                        `Program ${UNNAMED_PROGRAM.toBase58()} failed: custom program error: 0x1771`,
                    ],
                }),
                status: mockTransactionStatus({ err }),
            });

            await waitFor(() => expect(mocks.gtag).toHaveBeenCalledTimes(1));
            expect(mocks.gtag).toHaveBeenCalledWith(
                'event',
                'tx_outcome_viewed',
                expect.objectContaining({ outcome_class: 'program-error-code' }),
            );
        });

        it('should send the event without waiting for the IDL names of the instructions', async () => {
            deferIdlResponses();
            renderHeader({
                parsed: transaction({
                    accountKeys: [
                        ...BASE_TX.transaction.message.accountKeys,
                        { pubkey: UNNAMED_PROGRAM, signer: false },
                    ],
                    instructions: [UNNAMED_INSTRUCTION],
                    postBalances: [999_995_000, 0, 0, 1, 1],
                    preBalances: [1_000_000_000, 0, 0, 1, 1],
                }),
            });

            await waitFor(() =>
                expect(mocks.gtag).toHaveBeenCalledWith(
                    'event',
                    'tx_outcome_viewed',
                    expect.objectContaining({ outcome_class: 'signed' }),
                ),
            );
        });
    });
});

function renderHeader({
    parsed = MOCK_PARSED_TX,
    status = MOCK_STATUS,
    action,
}: { parsed?: typeof MOCK_PARSED_TX; status?: typeof MOCK_STATUS; action?: React.ReactNode } = {}) {
    const parsedEntries = { [DEFAULT_SIGNATURE]: parsed };
    const Providers = withTransactionProviders(parsedEntries, { [DEFAULT_SIGNATURE]: status });
    const Swr = swrWrapper({ dedupingInterval: 0, shouldRetryOnError: false });

    const view = render(<TransactionHeader signature={DEFAULT_SIGNATURE} action={action} />, {
        wrapper: ({ children }) => (
            <Swr>
                <Providers>{children}</Providers>
            </Swr>
        ),
    });
    return { ...view, parsedEntries };
}

function deferIdlResponses(): (programAddress: string, idls: unknown) => Promise<void> {
    const respondByProgram = new Map<string, (response: unknown) => void>();
    mocks.fetch.mockImplementation((url: string) => {
        const programAddress = new URL(url, 'http://localhost').searchParams.get('programAddress') ?? '';
        return new Promise(resolve => respondByProgram.set(programAddress, resolve));
    });

    return async (programAddress, idls) => {
        await waitFor(() => expect(respondByProgram.has(programAddress)).toBe(true));
        await act(async () => respondByProgram.get(programAddress)?.({ json: async () => ({ idls }), ok: true }));
    };
}

// The title ties its phrases with no-break spaces; the checks read it with plain ones.
function findTitle(name: string | ((accessibleName: string) => boolean)): Promise<HTMLElement> {
    const matches = typeof name === 'string' ? (title: string) => title === name : name;
    return screen.findByRole('heading', { level: 1, name: title => matches(title.replaceAll('\u00A0', ' ')) });
}

function header(): HTMLElement {
    return screen.getByRole('banner');
}

function linkTargets(row: HTMLElement): (string | null)[] {
    return within(row)
        .queryAllByRole('link')
        .map(link => link.getAttribute('href'));
}

function transaction({
    accountKeys = BASE_TX.transaction.message.accountKeys,
    instructions = BASE_TX.transaction.message.instructions,
    err = null,
    logMessages = [],
    preBalances = BASE_TX.meta?.preBalances,
    postBalances = BASE_TX.meta?.postBalances,
}: {
    accountKeys?: { pubkey: PublicKey; signer: boolean }[];
    instructions?: unknown[];
    err?: unknown;
    logMessages?: string[];
    preBalances?: number[];
    postBalances?: number[];
}) {
    return mockParsedTransactionDetails({
        transactionWithMeta: {
            ...BASE_TX,
            meta: { ...BASE_TX.meta, err, logMessages, postBalances, preBalances },
            transaction: {
                ...BASE_TX.transaction,
                message: { ...BASE_TX.transaction.message, accountKeys, instructions },
            },
        } as unknown as ParsedTransactionWithMeta,
    });
}
