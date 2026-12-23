import type { ProgramIdlNames } from '@entities/idl';
import type { NamedInstruction, TransactionWithMeta } from '@entities/transaction-data';
import { ComputeBudgetProgram, PublicKey, SystemProgram } from '@solana/web3.js';
import { BigNumber } from 'bignumber.js';
import { describe, expect, it } from 'vitest';

import {
    formatOutcomeAmount,
    getInvokedPrograms,
    getOutcomeSummary,
    type OutcomeSummary,
    toOutcomeClass,
} from '../outcome-summary';

const PAYER = new PublicKey('9noXzpXnkyEcKF3AeXqUHTdR59V5uvrRBUZ9bwfQwxNq');
const SECOND_SIGNER = new PublicKey('GsbwXfJraMomNxBcpR3DBr9yoWR2PmN93PEaYJz7MSTN');
const OTHER = new PublicKey('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU');
const RECIPIENT = new PublicKey('2wEXKMnw3BPxdjAasaVLVaJByRMQjV9Q7Z3XyfEJAKaa');
const TOKEN_ACCOUNT_A = new PublicKey('4fYNw3dojWmQ4dXtSGE9epjRGy9pFSx62YypT7avPYvA');
const TOKEN_ACCOUNT_B = new PublicKey('5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1');
const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const OTHER_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYb';
const NFT_MINT = '6K7ygtqiCEXeemP7z4bU1yLy8m7TsCxQWBzaZ1a7Uw5H';
const AMM = new PublicKey('pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA');
const CALLED = new PublicKey('whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc');
const FEE = 5000;

const BUY: NamedInstruction = { data: undefined, name: 'Buy', programId: AMM, programName: 'Pump.fun AMM' };
const UNNAMED: NamedInstruction = { data: undefined, name: undefined, programId: CALLED, programName: undefined };
const SET_LIMIT: NamedInstruction = {
    data: undefined,
    name: 'Set Compute Unit Limit',
    programId: ComputeBudgetProgram.programId,
    programName: 'Compute Budget Program',
};
const NO_IDL_NAMES = new Map<string, ProgramIdlNames>();

describe('getOutcomeSummary', () => {
    describe('kind', () => {
        it('should be failed for a failed transaction that moved a token balance of the fee payer', () => {
            const transactionWithMeta = transaction({
                tokens: [{ account: TOKEN_ACCOUNT_A, owner: PAYER, post: '0', pre: '5' }],
            });

            const outcome = getOutcomeSummary({
                err: { InstructionError: [1, 'InvalidArgument'] },
                idlNames: NO_IDL_NAMES,
                instructions: [SET_LIMIT, BUY],
                transactionWithMeta,
            });

            expect(outcome).toEqual({
                attempt: undefined,
                cause: {
                    index: 1,
                    instruction: BUY,
                    kind: 'builtin-instruction-error',
                    message: 'invalid program argument',
                },
                kind: 'failed',
            });
        });

        it('should be unknown for a successful transaction with no details', () => {
            expect(outcomeOf({ transactionWithMeta: undefined })).toEqual({ kind: 'unknown' });
        });

        it('should be signed for a transaction that changed no balance of a signer beyond the fee', () => {
            expect(outcomeOf({ instructions: [], transactionWithMeta: transaction() })).toEqual({
                kind: 'signed',
                tokenHolders: [],
            });
        });

        it('should state the instruction number and the code of a failed transaction with no details', () => {
            const outcome = outcomeOf({
                err: { InstructionError: [2, { Custom: 6040 }] },
                instructions: [],
                transactionWithMeta: undefined,
            });

            expect(outcome).toEqual({
                attempt: undefined,
                cause: { code: 6040, index: 2, instruction: undefined, kind: 'program-error-code' },
                kind: 'failed',
            });
        });
    });

    describe('failed cause', () => {
        it('should name an error that is not an instruction error', () => {
            expect(causeOf({ err: 'AccountInUse' })).toEqual({
                account: undefined,
                kind: 'transaction-error',
                name: 'AccountInUse',
            });
            expect(causeOf({ err: { DuplicateInstruction: 2 } })).toMatchObject({ name: 'DuplicateInstruction: 2' });
            expect(causeOf({ err: { InstructionError: [0] } as never })).toMatchObject({
                kind: 'transaction-error',
                name: 'InstructionError',
            });
        });

        it('should hold the account of InsufficientFundsForRent, as an index when no details exist', () => {
            const err = { InsufficientFundsForRent: { account_index: 1 } };

            expect(causeOf({ err, transactionWithMeta: transaction() })).toEqual({
                account: { address: OTHER, kind: 'address' },
                kind: 'transaction-error',
                name: 'InsufficientFundsForRent',
            });
            expect(causeOf({ err, transactionWithMeta: undefined })).toMatchObject({
                account: { index: 1, kind: 'index' },
            });
        });

        it('should hold no account when the account index is not an unsigned integer', () => {
            expect(causeOf({ err: { InsufficientFundsForRent: { account_index: null } } })).toEqual({
                account: undefined,
                kind: 'transaction-error',
                name: 'InsufficientFundsForRent',
            });
            expect(causeOf({ err: { InsufficientFundsForRent: { account_index: -1 } } })).toMatchObject({
                account: undefined,
            });
        });

        it('should state the error name of a built-in instruction error that has no message', () => {
            const cause = causeOf({ err: { InstructionError: [0, 'BuiltinProgramsMustConsumeComputeUnits'] } });

            expect(cause).toMatchObject({
                kind: 'builtin-instruction-error',
                message: 'BuiltinProgramsMustConsumeComputeUnits',
            });
        });

        it('should take the name and the message from the AnchorError line of the same code', () => {
            const cause = causeOf({
                err: { InstructionError: [0, { Custom: 6040 }] },
                transactionWithMeta: transaction({ logs: [ANCHOR_ERROR_6040] }),
            });

            expect(cause).toEqual({
                index: 0,
                instruction: BUY,
                kind: 'program-error-named',
                message: 'buy: slippage - would buy less tokens than expected min_base_amount_out.',
                name: 'BuySlippageBelowMinBaseAmountOut',
            });
        });

        it('should ignore an AnchorError line of another code', () => {
            const cause = causeOf({
                err: { InstructionError: [0, { Custom: 7 }] },
                transactionWithMeta: transaction({ logs: [ANCHOR_ERROR_6040] }),
            });

            expect(cause).toMatchObject({ code: 7, kind: 'program-error-code' });
        });

        it('should name a custom code from the IDL of the failed program, not of the top-level program', () => {
            const cause = causeOf({
                err: { InstructionError: [0, { Custom: 6001 }] },
                idlNames: new Map([
                    [AMM.toBase58(), errorNames({ 6001: 'SlippageExceeded' })],
                    [CALLED.toBase58(), errorNames({ 6001: 'InvalidTick' })],
                ]),
                transactionWithMeta: transaction({
                    logs: [
                        `Program ${AMM.toBase58()} invoke [1]`,
                        `Program ${CALLED.toBase58()} invoke [2]`,
                        `Program ${CALLED.toBase58()} failed: custom program error: 0x1771`,
                        `Program ${AMM.toBase58()} failed: custom program error: 0x1771`,
                    ],
                }),
            });

            expect(cause).toMatchObject({ kind: 'program-error-named', message: undefined, name: 'InvalidTick' });
        });

        it('should keep the code when no log line names the failed program', () => {
            const cause = causeOf({
                err: { InstructionError: [0, { Custom: 6001 }] },
                idlNames: new Map([[AMM.toBase58(), errorNames({ 6001: 'SlippageExceeded' })]]),
                transactionWithMeta: transaction({ logs: [`Program ${AMM.toBase58()} invoke [1]`] }),
            });

            expect(cause).toMatchObject({ code: 6001, kind: 'program-error-code' });
        });
    });

    describe('balance change', () => {
        it.each(['legacy', 0, 1] as const)(
            'should be swapped for SOL paid beyond the fee and a token received at version %s',
            version => {
                const outcome = outcomeOf({
                    transactionWithMeta: transaction({
                        lamports: [{ post: 1_000_000_000 - 42_665 - FEE, pre: 1_000_000_000 }],
                        tokens: [{ account: TOKEN_ACCOUNT_A, owner: PAYER, post: '270.363287' }],
                        version,
                    }),
                });

                expect(outcome).toEqual({
                    kind: 'swapped',
                    paid: [{ delta: new BigNumber(-42_665), kind: 'sol' }],
                    received: [{ decimals: 6, delta: new BigNumber('270.363287'), kind: 'token', mint: MINT }],
                });
            },
        );

        it('should sum two token accounts of one mint into one sent amount', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    tokens: [
                        { account: TOKEN_ACCOUNT_A, owner: PAYER, post: '5', pre: '10' },
                        { account: TOKEN_ACCOUNT_B, owner: PAYER, post: '1', pre: '3' },
                    ],
                }),
            });

            expect(outcome).toMatchObject({ kind: 'sent', paid: { delta: new BigNumber(-7), mint: MINT } });
        });

        it('should be signed for a move between two token accounts of the fee payer', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    tokens: [
                        { account: TOKEN_ACCOUNT_A, owner: PAYER, post: '0', pre: '3' },
                        { account: TOKEN_ACCOUNT_B, owner: PAYER, post: '3', pre: '0' },
                    ],
                }),
            });

            expect(outcome).toEqual({ kind: 'signed', tokenHolders: [] });
        });

        it('should tell the outcome of the second signer when the fee payer paid the fee only', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    lamports: [
                        { post: 1_000_000_000 - FEE, pre: 1_000_000_000 },
                        { post: 2_000_000, pre: 2_000_000 },
                    ],
                    signers: [PAYER, SECOND_SIGNER],
                    tokens: [{ account: TOKEN_ACCOUNT_A, owner: SECOND_SIGNER, post: '0', pre: '10' }],
                }),
            });

            expect(outcome).toMatchObject({ kind: 'sent', paid: { delta: new BigNumber(-10), mint: MINT } });
        });

        it('should count a closed token account by the owner of its pre balance', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    tokens: [{ account: TOKEN_ACCOUNT_A, owner: PAYER, pre: '4' }],
                }),
            });

            expect(outcome).toMatchObject({ kind: 'sent', paid: { delta: new BigNumber(-4), mint: MINT } });
        });

        it('should be signed when only accounts that no signer owns changed', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    lamports: [
                        { post: 1_000_000_000 - FEE, pre: 1_000_000_000 },
                        { post: 2_000_000, pre: 1_000_000 },
                    ],
                    tokens: [
                        { account: TOKEN_ACCOUNT_A, owner: OTHER, post: '9', pre: '1' },
                        { account: TOKEN_ACCOUNT_B, owner: undefined, post: '9', pre: '1' },
                    ],
                }),
            });

            expect(outcome).toEqual({ kind: 'signed', tokenHolders: [OTHER] });
        });

        it('should name every holder whose tokens a program moved, not only one side of the trade', () => {
            const vault = new PublicKey('A9PzVmoBvTMLSh8VcaPQfYc3qwH63pmLuMxRmWraqGYk');
            const pool = new PublicKey('GX1trQsnakqpgSS7m6KPdYDwNtc8gz2pobLwdR24VnzA');
            const poolAccountA = new PublicKey('F6iWqisguZYprVwp916BgGR7d5ahP6Ev5E213k8y3MEb');
            const poolAccountB = new PublicKey('7bxbfwXi1CY7zWUXW35PBMZjhPD27SarVuHaehMzR2Fn');
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    tokens: [
                        { account: TOKEN_ACCOUNT_A, owner: vault, post: '0', pre: '3' },
                        { account: TOKEN_ACCOUNT_B, mint: OTHER_MINT, owner: vault, post: '5', pre: '0' },
                        { account: poolAccountA, owner: pool, post: '3', pre: '0' },
                        { account: poolAccountB, mint: OTHER_MINT, owner: pool, post: '0', pre: '5' },
                    ],
                }),
            });

            expect(outcome).toEqual({ kind: 'signed', tokenHolders: [vault, pool] });
        });

        it('should be sent with the one account that got the SOL', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    lamports: [
                        { post: 1_000_000_000 - 300_000_000 - FEE, pre: 1_000_000_000 },
                        { post: 300_000_000, pre: 0 },
                    ],
                }),
            });

            expect(outcome).toEqual({
                kind: 'sent',
                paid: { delta: new BigNumber(-300_000_000), kind: 'sol' },
                recipient: { address: OTHER, kind: 'account' },
                sender: { address: PAYER, kind: 'account' },
            });
        });

        it('should be sent with the accounts that got the SOL', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    lamports: [
                        { post: 1_000_000_000 - 300_000_000 - FEE, pre: 1_000_000_000 },
                        { post: 100_000_000, pre: 0 },
                        { post: 200_000_000, pre: 0 },
                    ],
                    tokens: [{ account: TOKEN_ACCOUNT_A, owner: undefined }],
                }),
            });

            expect(outcome).toMatchObject({
                kind: 'sent',
                recipient: { addresses: [OTHER, TOKEN_ACCOUNT_A], kind: 'accounts' },
            });
        });

        it('should be sent with the accounts the SOL came from, the signer first', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    lamports: [
                        { post: 1_000_000_000 - 100_000_000 - FEE, pre: 1_000_000_000 },
                        { post: 1_000_000_000 - 200_000_000, pre: 1_000_000_000 },
                        { post: 300_000_000, pre: 0 },
                    ],
                    signers: [PAYER, SECOND_SIGNER],
                }),
            });

            expect(outcome).toMatchObject({
                kind: 'sent',
                recipient: { address: OTHER, kind: 'account' },
                sender: { addresses: [PAYER, SECOND_SIGNER], kind: 'accounts' },
            });
        });

        it('should be sent with the owner that got the token, not its token account', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    tokens: [
                        { account: TOKEN_ACCOUNT_A, owner: PAYER, post: '0', pre: '3' },
                        { account: TOKEN_ACCOUNT_B, owner: OTHER, post: '3', pre: '0' },
                    ],
                }),
            });

            expect(outcome).toMatchObject({ kind: 'sent', recipient: { address: OTHER, kind: 'account' } });
        });

        it('should name a recipient whose wallet is not among the account keys', () => {
            const wallet = new PublicKey('B2v68t8MXb9zUms1VQKuCcvjrjKDK6fLd8ZngqmBGy1M');
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    tokens: [
                        { account: TOKEN_ACCOUNT_A, owner: PAYER, post: '0', pre: '3' },
                        { account: TOKEN_ACCOUNT_B, owner: wallet, post: '3', pre: '0' },
                    ],
                }),
            });

            expect(outcome).toMatchObject({ kind: 'sent', recipient: { address: wallet, kind: 'account' } });
        });

        it('should be received for a signer that only gained', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    tokens: [{ account: TOKEN_ACCOUNT_A, owner: PAYER, post: '3', pre: '1' }],
                }),
            });

            expect(outcome).toEqual({
                kind: 'received',
                received: [{ decimals: 6, delta: new BigNumber(2), kind: 'token', mint: MINT }],
            });
        });

        it('should be deposited for a signer that paid two assets and gained nothing', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    tokens: [
                        { account: TOKEN_ACCOUNT_A, owner: PAYER, post: '1', pre: '3' },
                        { account: TOKEN_ACCOUNT_B, mint: OTHER_MINT, owner: PAYER, post: '1', pre: '5' },
                    ],
                }),
            });

            expect(outcome).toMatchObject({
                kind: 'deposited',
                paid: [{ mint: MINT }, { mint: OTHER_MINT }],
            });
        });

        it('should be bought for one NFT got for one other asset, and sold the other way round', () => {
            const nft = { decimals: 0, mint: NFT_MINT };
            const spent = { post: 1_000_000_000 - 400_000_000 - FEE, pre: 1_000_000_000 };
            const earned = { post: 1_000_000_000 + 400_000_000 - FEE, pre: 1_000_000_000 };

            const bought = outcomeOf({
                transactionWithMeta: transaction({
                    lamports: [spent],
                    tokens: [{ account: TOKEN_ACCOUNT_A, owner: PAYER, post: '1', ...nft }],
                }),
            });
            const sold = outcomeOf({
                transactionWithMeta: transaction({
                    lamports: [earned],
                    tokens: [{ account: TOKEN_ACCOUNT_A, owner: PAYER, post: '0', pre: '1', ...nft }],
                }),
            });

            expect(bought).toMatchObject({ item: { mint: NFT_MINT }, kind: 'bought', price: { kind: 'sol' } });
            expect(sold).toMatchObject({ item: { mint: NFT_MINT }, kind: 'sold', price: { kind: 'sol' } });
        });

        it('should take out the rent of an account the transaction created', () => {
            const rent = (128 + 165) * 6960;
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    created: [{ lamports: rent, newAccount: OTHER, source: PAYER, space: 165 }],
                    lamports: [
                        { post: 1_000_000_000 - rent - FEE, pre: 1_000_000_000 },
                        { post: rent, pre: 0 },
                    ],
                }),
            });

            expect(outcome).toEqual({ kind: 'signed', tokenHolders: [] });
        });

        it("should keep the SOL in an account made from the payer's address and a seed as the payer's", () => {
            const funded = 2_039_280;
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    created: [{ base: PAYER, lamports: funded, newAccount: OTHER, source: PAYER, space: 0 }],
                    lamports: [
                        { post: 1_000_000_000 - funded - FEE, pre: 1_000_000_000 },
                        { post: funded, pre: 0 },
                    ],
                    tokens: [
                        { account: TOKEN_ACCOUNT_A, owner: PAYER, post: '4', pre: '10' },
                        { account: TOKEN_ACCOUNT_B, owner: RECIPIENT, post: '6' },
                    ],
                }),
            });

            expect(outcome).toMatchObject({
                kind: 'sent',
                paid: { kind: 'token', mint: MINT },
                recipient: { address: RECIPIENT, kind: 'account' },
            });
        });

        it("should take out all the SOL a program's new account got, a top-up for a later resize included", () => {
            const created = 1_747_520;
            const topUp = 2_205_760;
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    created: [
                        { lamports: created, newAccount: OTHER, owner: CALLED, source: PAYER, space: 216, topUp },
                    ],
                    lamports: [
                        { post: 1_000_000_000 - created - topUp - FEE, pre: 1_000_000_000 },
                        { post: created + topUp, pre: 0 },
                    ],
                }),
            });

            expect(outcome).toEqual({ kind: 'signed', tokenHolders: [] });
        });

        it('should be deposited when two assets bought only a position NFT', () => {
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    lamports: [{ post: 1_000_000_000 - 500_000_000 - FEE, pre: 1_000_000_000 }],
                    tokens: [
                        { account: TOKEN_ACCOUNT_A, owner: PAYER, post: '4', pre: '10' },
                        { account: TOKEN_ACCOUNT_B, decimals: 0, mint: NFT_MINT, owner: PAYER, post: '1' },
                    ],
                }),
            });

            expect(outcome).toMatchObject({
                kind: 'deposited',
                paid: [{ kind: 'sol' }, { kind: 'token', mint: MINT }],
            });
        });

        it('should keep the lamports beyond the rent as sent to the created account', () => {
            const rent = (128 + 200) * 6960;
            const stake = 10_000_000_000;
            const outcome = outcomeOf({
                transactionWithMeta: transaction({
                    created: [{ lamports: rent + stake, newAccount: OTHER, source: PAYER, space: 200 }],
                    lamports: [
                        { post: 20_000_000_000 - rent - stake - FEE, pre: 20_000_000_000 },
                        { post: rent + stake, pre: 0 },
                    ],
                }),
            });

            expect(outcome).toEqual({
                kind: 'sent',
                paid: { delta: new BigNumber(-stake), kind: 'sol' },
                recipient: { address: OTHER, kind: 'account' },
                sender: { address: PAYER, kind: 'account' },
            });
        });
    });
});

describe('getInvokedPrograms', () => {
    it('should list each program once, in call order, without Compute Budget', () => {
        expect(getInvokedPrograms([SET_LIMIT, BUY, UNNAMED, BUY])).toEqual([
            { programId: AMM, programName: 'Pump.fun AMM' },
            { programId: CALLED, programName: undefined },
        ]);
    });

    it('should keep Compute Budget when it is the only program', () => {
        expect(getInvokedPrograms([SET_LIMIT])).toEqual([
            { programId: ComputeBudgetProgram.programId, programName: 'Compute Budget Program' },
        ]);
    });

    it('should take the program name from a later instruction of the same program', () => {
        const unnamedBuy = { ...BUY, programName: undefined };

        expect(getInvokedPrograms([unnamedBuy, BUY])).toEqual([{ programId: AMM, programName: 'Pump.fun AMM' }]);
    });
});

describe('formatOutcomeAmount', () => {
    it.each([
        ['0.000005', '0.000005'],
        ['-0.0577341', '0.05773'],
        ['4.65', '4.65'],
        ['78.6712', '78.67'],
        ['2724.4', '2,724'],
        ['215448.72', '215,449'],
    ])('should state %s as %s', (amount, text) => {
        expect(formatOutcomeAmount(new BigNumber(amount))).toBe(text);
    });
});

describe('failed attempt', () => {
    const failed = (input: Parameters<typeof transaction>[0]) =>
        outcomeOf({ err: { InstructionError: [0, { Custom: 1 }] }, transactionWithMeta: transaction(input) });

    it('should name a failure a swap when a trading venue was called at any depth', () => {
        expect(failed({ logs: [`Program ${CALLED.toBase58()} invoke [2]`] })).toMatchObject({ attempt: 'Swap' });
    });

    it('should name a failure by its first call that is not set-up', () => {
        expect(failed({ topLevel: { program: 'spl-token', type: 'transferChecked' } })).toMatchObject({
            attempt: 'Transfer',
        });
        expect(failed({ topLevel: { program: 'system', type: 'advanceNonce' } })).toMatchObject({
            attempt: undefined,
        });
    });
});

describe('toOutcomeClass', () => {
    const sol = { delta: new BigNumber(-1), kind: 'sol' as const };
    const nft = { decimals: 0, delta: new BigNumber(1), kind: 'token' as const, mint: NFT_MINT };

    it.each<[string, OutcomeSummary]>([
        [
            'transaction-error',
            {
                attempt: undefined,
                cause: { account: undefined, kind: 'transaction-error', name: 'AccountInUse' },
                kind: 'failed',
            },
        ],
        [
            'program-error-code',
            {
                attempt: undefined,
                cause: { code: 7, index: 0, instruction: undefined, kind: 'program-error-code' },
                kind: 'failed',
            },
        ],
        ['swapped', { kind: 'swapped', paid: [sol], received: [sol] }],
        ['bought', { item: nft, kind: 'bought', price: sol }],
        ['sent', { kind: 'sent', paid: sol, recipient: undefined, sender: { address: PAYER, kind: 'account' } }],
        ['signed', { kind: 'signed', tokenHolders: [] }],
        ['unknown', { kind: 'unknown' }],
    ])('should be %s', (outcomeClass, outcome) => {
        expect(toOutcomeClass(outcome)).toBe(outcomeClass);
    });
});

const ANCHOR_ERROR_6040 =
    'Program log: AnchorError thrown in programs/pump-amm/src/instructions/buy.rs:258. Error Code: BuySlippageBelowMinBaseAmountOut. Error Number: 6040. Error Message: buy: slippage - would buy less tokens than expected min_base_amount_out.';

function outcomeOf(input: Partial<Parameters<typeof getOutcomeSummary>[0]>): OutcomeSummary {
    return getOutcomeSummary({
        err: null,
        idlNames: NO_IDL_NAMES,
        instructions: [BUY],
        transactionWithMeta: undefined,
        ...input,
    });
}

function causeOf(input: Partial<Parameters<typeof getOutcomeSummary>[0]>) {
    const outcome = outcomeOf({ transactionWithMeta: transaction(), ...input });
    if (outcome.kind !== 'failed') throw new Error(`expected a failed outcome, got ${outcome.kind}`);
    return outcome.cause;
}

function errorNames(namesByCode: Record<number, string>): ProgramIdlNames {
    return { programName: undefined, resolveErrorName: code => namesByCode[code], resolveInstructionName: undefined };
}

type TokenAccountFixture = {
    account: PublicKey;
    owner: PublicKey | undefined;
    pre?: string;
    post?: string;
    mint?: string;
    decimals?: number;
};

type CreatedAccountFixture = {
    source: PublicKey;
    newAccount: PublicKey;
    lamports: number;
    space: number;
    /** Makes it `createAccountWithSeed` from this address. */
    base?: PublicKey;
    /** The program that owns the new account; System by default. */
    owner?: PublicKey;
    /** Lamports the payer sends to the new account after creating it, as a program does before it grows the account. */
    topUp?: number;
};

function transaction({
    signers = [PAYER],
    lamports = [{ post: 1_000_000_000 - FEE, pre: 1_000_000_000 }],
    tokens = [],
    logs = [],
    created = [],
    topLevel,
    version = 0,
}: {
    signers?: PublicKey[];
    lamports?: { pre: number; post: number }[];
    tokens?: TokenAccountFixture[];
    logs?: string[];
    created?: CreatedAccountFixture[];
    /** The first top-level call as the RPC parses it: a program and the `parsed.type`. */
    topLevel?: { program: string; type: string };
    version?: TransactionWithMeta['version'];
} = {}): TransactionWithMeta {
    const firstTokenIndex = signers.length + 1;
    const tokenBalances = (side: 'pre' | 'post') =>
        tokens.flatMap(({ owner, mint = MINT, decimals = 6, [side]: amount }, i) =>
            amount === undefined
                ? []
                : [
                      {
                          accountIndex: firstTokenIndex + i,
                          mint,
                          ...(owner && { owner: owner.toBase58() }),
                          uiTokenAmount: { amount: '0', decimals, uiAmount: null, uiAmountString: amount },
                      },
                  ],
        );

    return {
        meta: {
            err: null,
            fee: FEE,
            innerInstructions: [
                {
                    index: 0,
                    instructions: created.flatMap(({ base, lamports, newAccount, owner, source, space, topUp }) => [
                        {
                            parsed: {
                                info: {
                                    ...(base && { base: base.toBase58(), seed: '1' }),
                                    lamports,
                                    newAccount: newAccount.toBase58(),
                                    owner: (owner ?? SystemProgram.programId).toBase58(),
                                    source: source.toBase58(),
                                    space,
                                },
                                type: base ? 'createAccountWithSeed' : 'createAccount',
                            },
                            program: 'system',
                            programId: SystemProgram.programId,
                        },
                        ...(topUp === undefined
                            ? []
                            : [
                                  {
                                      parsed: {
                                          info: {
                                              destination: newAccount.toBase58(),
                                              lamports: topUp,
                                              source: source.toBase58(),
                                          },
                                          type: 'transfer',
                                      },
                                      program: 'system',
                                      programId: SystemProgram.programId,
                                  },
                              ]),
                    ]),
                },
            ],
            logMessages: logs,
            postBalances: lamports.map(({ post }) => post),
            postTokenBalances: tokenBalances('post'),
            preBalances: lamports.map(({ pre }) => pre),
            preTokenBalances: tokenBalances('pre'),
        },
        slot: 1,
        transaction: {
            message: {
                accountKeys: [
                    ...signers.map(pubkey => ({ pubkey, signer: true, writable: true })),
                    ...[OTHER, ...tokens.map(({ account }) => account)].map(pubkey => ({
                        pubkey,
                        signer: false,
                        writable: true,
                    })),
                ],
                instructions: [
                    topLevel
                        ? {
                              parsed: { info: {}, type: topLevel.type },
                              program: topLevel.program,
                              programId: SystemProgram.programId,
                          }
                        : { accounts: [], data: '', programId: SystemProgram.programId },
                ],
                recentBlockhash: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',
            },
            signatures: ['sig'],
        },
        version,
    };
}
