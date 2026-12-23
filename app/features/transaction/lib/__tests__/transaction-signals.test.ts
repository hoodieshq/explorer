import type { NamedInstruction, TransactionWithMeta } from '@entities/transaction-data';
import { PublicKey } from '@solana/web3.js';
import { BigNumber } from 'bignumber.js';
import { describe, expect, it } from 'vitest';

import type { OutcomeSummary } from '../outcome-summary';
import { getTransactionSignals, isSuspiciousText } from '../transaction-signals';

const SIGNER = new PublicKey('9noXzpXnkyEcKF3AeXqUHTdR59V5uvrRBUZ9bwfQwxNq');
const OTHER = new PublicKey('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU');
const TOKEN_ACCOUNT = new PublicKey('4fYNw3dojWmQ4dXtSGE9epjRGy9pFSx62YypT7avPYvA');
const PROGRAM = new PublicKey('BUYuxRfhCMWavaUWxhGtPP3ksKEDZxCD5gzknk3JfAya');
const TOKEN_PROGRAM = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const SYSTEM_PROGRAM = new PublicKey('11111111111111111111111111111111');
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const PAID = { decimals: 6, delta: new BigNumber(-500), kind: 'token' as const, mint: USDC };
const SENDER = { address: SIGNER, kind: 'account' as const };
const SENT: OutcomeSummary = { kind: 'sent', paid: PAID, recipient: undefined, sender: SENDER };
const RECEIVED: OutcomeSummary = { kind: 'received', received: [{ ...PAID, delta: new BigNumber(5) }] };
const SIGNED: OutcomeSummary = { kind: 'signed', tokenHolders: [] };

describe('getTransactionSignals', () => {
    describe('claim', () => {
        it('should quote the name of the action', () => {
            expect(claimOf({ name: 'Make Purchase' })).toEqual({ kind: 'quote', name: 'Make Purchase' });
        });

        it('should not quote the program under a title that names the action itself', () => {
            const action = { amounts: [PAID], price: [], tail: undefined, words: 'Deposited' };

            expect(claimOf({ name: 'Make Deposit', outcome: { ...SENT, action } })).toBeUndefined();
        });

        it('should still contradict a name that promises money under a title that names the action', () => {
            const action = { amounts: [PAID], price: [], tail: undefined, words: 'Deposited' };

            expect(claimOf({ name: 'claimReward', outcome: { ...SENT, action } })?.kind).toBe('contradiction');
        });

        it('should read the name from the logs of a program that nothing else names', () => {
            const logs = [`Program ${PROGRAM} invoke [1]`, 'Program log: Instruction: StartMiningAsteroid'];

            expect(claimOf({ logs, name: undefined, outcome: SIGNED })).toEqual({
                kind: 'quote',
                name: 'Start Mining Asteroid',
            });
        });

        it('should pass over a call that only prepares the accounts', () => {
            const instructions = [call('Marginfi Account Initialize'), call('Lending Account Borrow')];

            expect(signalsOf({ instructions, outcome: RECEIVED }).claim).toEqual({
                kind: 'quote',
                name: 'Lending Account Borrow',
            });
        });

        it('should contradict a name that promises money when the signer only paid', () => {
            expect(claimOf({ name: 'claimReward' })).toEqual({
                kind: 'contradiction',
                name: 'Claim Reward',
                paid: [PAID],
            });
        });

        it('should not contradict a claim that paid out, one of two actions, or a compressed NFT', () => {
            const quote = { kind: 'quote', name: 'Claim Reward' };
            const bubblegum = ['Program BGUMAp9Gq7iTEuizy4pqaxsTyUCBK68MDfK752saRPUY invoke [2]'];

            expect(claimOf({ name: 'Claim Reward', outcome: RECEIVED })).toEqual(quote);
            expect(signalsOf({ instructions: [call('Claim Reward'), call('Deposit')] }).claim).toEqual(quote);
            expect(claimOf({ logs: bubblegum, name: 'Claim Reward' })).toEqual(quote);
        });

        it('should hide a suspicious name, and keep the contradiction without it', () => {
            expect(claimOf({ name: 'Visit usdc-refund.com' })).toBeUndefined();
            expect(claimOf({ name: 'Claim at usdc-refund.com' })).toEqual({
                kind: 'contradiction',
                name: undefined,
                paid: [PAID],
            });
        });

        it('should not repeat a swap the headline already states', () => {
            const outcome: OutcomeSummary = { kind: 'swapped', paid: [PAID], received: [PAID] };

            expect(claimOf({ name: 'Route V2', outcome })).toBeUndefined();
            expect(claimOf({ name: 'Lending Account Borrow', outcome })).toBeDefined();
        });

        it('should say nothing for a plain token transfer', () => {
            const instructions = [{ ...call('Transfer'), programId: TOKEN_PROGRAM }];

            expect(signalsOf({ instructions }).claim).toBeUndefined();
        });
    });

    describe('grants', () => {
        const approve = token('approve', { amount: '7000000', delegate: OTHER, owner: SIGNER, source: TOKEN_ACCOUNT });
        const spend = { amount: '7000000', authority: OTHER, source: TOKEN_ACCOUNT };

        it('should state an approval left in force', () => {
            expect(grantsOf([approve])).toEqual([
                { amount: { ...PAID, delta: new BigNumber(7) }, kind: 'spend', mint: USDC, to: OTHER.toBase58() },
            ]);
        });

        it('should state only what is left of an approval', () => {
            const [grant] = grantsOf([approve, token('transfer', { ...spend, amount: '3000000' })]);

            expect(grant).toMatchObject({ amount: { delta: new BigNumber(4) } });
        });

        it('should state no amount for an approval with no limit', () => {
            const unlimited = { amount: '18446744073709551615', delegate: OTHER, owner: SIGNER, source: TOKEN_ACCOUNT };

            expect(grantsOf([token('approve', unlimited)])).toEqual([
                { amount: undefined, kind: 'spend', mint: USDC, to: OTHER.toBase58() },
            ]);
        });

        it.each([
            ['spent', token('transfer', spend)],
            ['revoked', token('revoke', { owner: SIGNER, source: TOKEN_ACCOUNT })],
            ['closed with its account', token('closeAccount', { account: TOKEN_ACCOUNT, owner: SIGNER })],
        ])('should not state an approval that was %s', (_, end) => {
            expect(grantsOf([approve, end])).toEqual([]);
        });

        it('should state a token account handed to another owner, unless the transaction made it', () => {
            const handover = token('setAuthority', {
                account: TOKEN_ACCOUNT,
                authority: SIGNER,
                authorityType: 'accountOwner',
                newAuthority: OTHER,
            });

            expect(grantsOf([handover])).toEqual([
                { amount: { ...PAID, delta: new BigNumber(500) }, kind: 'token-account', to: OTHER.toBase58() },
            ]);
            expect(grantsOf([handover], { created: true })).toEqual([]);
        });

        it('should state a wallet handed to a program, unless the transaction made the account', () => {
            const assign = parsed('system', SYSTEM_PROGRAM, 'assign', { account: SIGNER, owner: PROGRAM });

            expect(grantsOf([assign])).toEqual([{ kind: 'wallet', to: PROGRAM.toBase58(), wallet: SIGNER.toBase58() }]);
            expect(grantsOf([assign], { lamportsBefore: 0 })).toEqual([]);
        });

        it('should state nothing for a failed transaction', () => {
            const outcome: OutcomeSummary = {
                attempt: undefined,
                cause: { account: undefined, kind: 'transaction-error', name: 'AccountInUse' },
                kind: 'failed',
            };

            expect(signalsOf({ outcome, transactionWithMeta: transaction({ calls: [approve] }) }).grants).toEqual([]);
        });
    });

    describe('flagged', () => {
        const isFlagged = (address: string) => address === OTHER.toBase58();

        it('should list a flagged account', () => {
            expect(signalsOf({ isFlagged }).flagged).toEqual([OTHER]);
        });
    });
});

describe('isSuspiciousText', () => {
    it.each([
        'https://example',
        'refund.com',
        't.me/x',
        '@support',
        'You are a winner',
        'Clаim',
        'Claim\u200B',
        'a'.repeat(49),
    ])('should suspect %j', text => {
        expect(isSuspiciousText(text)).toBe(true);
    });

    it.each(['ClaimAirdrop', 'claim_reward', 'Buy Exact Quote In V2'])('should trust %j', text => {
        expect(isSuspiciousText(text)).toBe(false);
    });
});

type Call = TransactionWithMeta['transaction']['message']['instructions'][number];

function call(name: string | undefined): NamedInstruction {
    return { data: undefined, name, programId: PROGRAM, programName: undefined };
}

function claimOf({
    name,
    outcome = SENT,
    logs,
}: {
    name: string | undefined;
    outcome?: OutcomeSummary;
    logs?: string[];
}) {
    return signalsOf({ instructions: [call(name)], outcome, transactionWithMeta: transaction({ logs }) }).claim;
}

function grantsOf(calls: Call[], options?: { created?: boolean; lamportsBefore?: number }) {
    return signalsOf({ outcome: SIGNED, transactionWithMeta: transaction({ ...options, calls }) }).grants;
}

function signalsOf({
    outcome = SENT,
    instructions = [],
    transactionWithMeta = transaction(),
    isFlagged = () => false,
}: Partial<Parameters<typeof getTransactionSignals>[0]>) {
    return getTransactionSignals({ instructions, isFlagged, outcome, transactionWithMeta });
}

function token(type: string, info: Record<string, PublicKey | string>): Call {
    return parsed('spl-token', TOKEN_PROGRAM, type, info);
}

function parsed(program: string, programId: PublicKey, type: string, info: Record<string, PublicKey | string>): Call {
    const texts = Object.fromEntries(Object.entries(info).map(([key, value]) => [key, value.toString()]));
    return { parsed: { info: texts, type }, program, programId };
}

function transaction({
    calls = [],
    logs = [],
    created = false,
    lamportsBefore = 1_000_000,
}: {
    calls?: Call[];
    logs?: string[] | undefined;
    created?: boolean;
    lamportsBefore?: number;
} = {}): TransactionWithMeta {
    const balance = {
        accountIndex: 2,
        mint: USDC,
        owner: SIGNER.toBase58(),
        uiTokenAmount: { amount: '500000000', decimals: 6, uiAmount: 500, uiAmountString: '500' },
    };
    return {
        meta: {
            err: null,
            fee: 5000,
            innerInstructions: [],
            logMessages: logs,
            postBalances: [1_000_000, 0, 0],
            postTokenBalances: [balance],
            preBalances: [lamportsBefore, 0, 0],
            preTokenBalances: created ? [] : [balance],
        },
        slot: 1,
        transaction: {
            message: {
                accountKeys: [SIGNER, OTHER, TOKEN_ACCOUNT].map((pubkey, index) => ({
                    pubkey,
                    signer: index === 0,
                    writable: true,
                })),
                instructions: calls,
                recentBlockhash: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',
            },
            signatures: ['sig'],
        },
        version: 0,
    };
}
