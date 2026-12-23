import type { TransactionWithMeta } from '@entities/transaction-data';
import { JITO_TIP_ACCOUNTS } from '@shared/lib/jito-tip-accounts';
import { PublicKey, StakeProgram, SystemProgram } from '@solana/web3.js';
import { BigNumber } from 'bignumber.js';
import { describe, expect, it } from 'vitest';

import type { BalanceChange } from '../balance-change';
import { type Flows, getKnownAction } from '../known-actions';
import { getOutcomeSummary } from '../outcome-summary';

const PAYER = new PublicKey('9noXzpXnkyEcKF3AeXqUHTdR59V5uvrRBUZ9bwfQwxNq');
const STAKE_ACCOUNT = new PublicKey('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU');
const STRANGER = new PublicKey('2wEXKMnw3BPxdjAasaVLVaJByRMQjV9Q7Z3XyfEJAKaa');
const [TIP_ACCOUNT = ''] = JITO_TIP_ACCOUNTS;
const KAMINO = new PublicKey('KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD');
const RAYDIUM = new PublicKey('CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK');
const SQUADS = new PublicKey('SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf');
const UNLISTED = new PublicKey('whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc');
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const POSITION_NFT = '6K7ygtqiCEXeemP7z4bU1yLy8m7TsCxQWBzaZ1a7Uw5H';

const sol = (lamports: number): BalanceChange => ({ delta: new BigNumber(lamports), kind: 'sol' });
const usdc = (amount: number): BalanceChange => ({
    decimals: 6,
    delta: new BigNumber(amount),
    kind: 'token',
    mint: USDC,
});
const nft = (delta: number): BalanceChange => ({
    decimals: 0,
    delta: new BigNumber(delta),
    kind: 'token',
    mint: POSITION_NFT,
});
const NOTHING: Flows = { paid: [], received: [] };
const paid = (...changes: BalanceChange[]): Flows => ({ paid: changes, received: [] });
const received = (...changes: BalanceChange[]): Flows => ({ paid: [], received: changes });

const DELEGATE = parsed('stake', 'delegate', { stakeAccount: STAKE_ACCOUNT.toBase58() }, StakeProgram.programId);
const CREATE_STAKE_ACCOUNT = parsed('system', 'createAccountWithSeed', { newAccount: STAKE_ACCOUNT.toBase58() });
const CLOSE_ACCOUNT = parsed('spl-token', 'closeAccount', { destination: PAYER.toBase58() });

describe('getKnownAction', () => {
    it('should name a delegation of new stake by what was staked', () => {
        const action = getKnownAction(transaction([CREATE_STAKE_ACCOUNT, DELEGATE]), paid(sol(-1_288_000_000)));

        expect(action).toEqual({ amounts: [sol(-1_288_000_000)], price: [], tail: undefined, words: 'Staked' });
    });

    it('should name a delegation that moved no SOL without an amount', () => {
        expect(getKnownAction(transaction([DELEGATE]), NOTHING)?.words).toBe('Delegated a stake account');
    });

    it('should not name SOL that left a stake account for someone else a withdrawal', () => {
        const withdraw = parsed('stake', 'withdraw', {}, StakeProgram.programId);

        expect(getKnownAction(transaction([withdraw]), paid(sol(-5)))).toBeUndefined();
        expect(getKnownAction(transaction([withdraw]), received(sol(5)))).toMatchObject({
            tail: 'from stake',
            words: 'Withdrew',
        });
    });

    it('should read the instruction of a listed program from the name it logs', () => {
        const deposit = transaction([called(KAMINO), called(KAMINO)], {
            logs: [
                `Program ${KAMINO.toBase58()} invoke [1]`,
                'Program log: Instruction: RefreshReserve',
                `Program ${KAMINO.toBase58()} success`,
                `Program ${KAMINO.toBase58()} invoke [1]`,
                'Program log: Instruction: DepositReserveLiquidityAndObligationCollateralV2',
            ],
        });

        expect(getKnownAction(deposit, paid(usdc(-100)))).toMatchObject({ amounts: [usdc(-100)], words: 'Deposited' });
    });

    it('should leave out the position NFT a pool hands over for liquidity', () => {
        const open = transaction([called(RAYDIUM)], {
            logs: [`Program ${RAYDIUM.toBase58()} invoke [1]`, 'Program log: Instruction: OpenPositionWithToken22Nft'],
        });

        const action = getKnownAction(open, { paid: [usdc(-755)], received: [nft(1)] });

        expect(action).toEqual({ amounts: [usdc(-755)], price: [], tail: 'to a liquidity pool', words: 'Added' });
    });

    it('should count token accounts closed with nothing else done', () => {
        const action = getKnownAction(
            transaction([CLOSE_ACCOUNT, CLOSE_ACCOUNT, CLOSE_ACCOUNT]),
            received(sol(6_000_000)),
        );

        expect(action).toEqual({ amounts: [], price: [], tail: undefined, words: 'Closed 3 token accounts' });
    });

    it('should name a memo only when nothing else was done', () => {
        const memo = { parsed: 'hello', program: 'spl-memo', programId: SystemProgram.programId };

        expect(getKnownAction(transaction([memo]), NOTHING)?.words).toBe('Wrote a memo');
        expect(getKnownAction(transaction([memo, CLOSE_ACCOUNT]), NOTHING)?.words).toBe('Closed a token account');
    });

    describe('places', () => {
        const stakeAccount = STAKE_ACCOUNT.toBase58();
        const withdrawTo = (destination: PublicKey) =>
            parsed('stake', 'withdraw', { destination: destination.toBase58(), stakeAccount }, StakeProgram.programId);

        it('should say the stake account a withdrawal came from, and not the wallet of the signer', () => {
            const action = getKnownAction(transaction([withdrawTo(PAYER)]), received(sol(5)));

            expect(action?.places).toEqual([{ address: stakeAccount, words: 'from stake account' }]);
        });

        it('should say where a withdrawal went when it is not the wallet of the signer', () => {
            const action = getKnownAction(transaction([withdrawTo(STRANGER)]), received(sol(5)));

            expect(action?.places).toEqual([
                { address: stakeAccount, words: 'from stake account' },
                { address: STRANGER.toBase58(), words: 'to' },
            ]);
        });

        it('should say the validator of a delegation', () => {
            const delegate = parsed(
                'stake',
                'delegate',
                { stakeAccount, voteAccount: STRANGER.toBase58() },
                StakeProgram.programId,
            );

            expect(getKnownAction(transaction([delegate]), NOTHING)?.places).toEqual([
                { address: STRANGER.toBase58(), words: 'to validator' },
            ]);
        });

        it('should say no place when the action is repeated', () => {
            const deactivate = parsed('stake', 'deactivate', { stakeAccount }, StakeProgram.programId);

            expect(getKnownAction(transaction([deactivate]), NOTHING)?.places).toEqual([
                { address: stakeAccount, words: 'stake account' },
            ]);
            expect(getKnownAction(transaction([deactivate, deactivate]), NOTHING)?.places).toBeUndefined();
        });
    });

    describe('doubt', () => {
        it.each([
            ['a call of a program that is not listed', [DELEGATE, called(UNLISTED)]],
            ['an instruction of a listed program that is not listed', [called(KAMINO)]],
            ['two different actions', [DELEGATE, parsed('stake', 'deactivate', {}, StakeProgram.programId)]],
            ['a transfer to an account the action does not use', [DELEGATE, transfer(STRANGER.toBase58())]],
            ['a token transfer', [DELEGATE, parsed('spl-token', 'transfer', {})]],
        ])('should name nothing beside %s', (_, instructions) => {
            expect(getKnownAction(transaction(instructions), paid(sol(-1)))).toBeUndefined();
        });

        it('should name nothing when a closed token account comes with a payment', () => {
            expect(getKnownAction(transaction([CLOSE_ACCOUNT]), paid(sol(-1)))).toBeUndefined();
        });

        it('should name nothing when a listed program logs no instruction name', () => {
            expect(getKnownAction(transaction([called(SQUADS)]), NOTHING)).toBeUndefined();
        });

        it('should name nothing when an action with no plural is repeated', () => {
            const invoke = `Program ${SQUADS.toBase58()} invoke [1]`;
            const approve = 'Program log: Instruction: ProposalApprove';

            const once = transaction([called(SQUADS)], { logs: [invoke, approve] });
            const twice = transaction([called(SQUADS), called(SQUADS)], { logs: [invoke, approve, invoke, approve] });

            expect(getKnownAction(once, NOTHING)?.words).toBe('Approved a multisig proposal');
            expect(getKnownAction(twice, NOTHING)).toBeUndefined();
        });
    });

    describe('transfers beside an action', () => {
        it('should keep the action beside a Jito tip', () => {
            const tipped = transaction([DELEGATE, transfer(TIP_ACCOUNT)]);

            expect(getKnownAction(tipped, paid(sol(-1)))?.words).toBe('Staked');
        });

        it('should keep the action beside SOL sent to an account it uses', () => {
            const funded = transaction([transfer(STAKE_ACCOUNT.toBase58()), DELEGATE]);

            expect(getKnownAction(funded, paid(sol(-1)))?.words).toBe('Staked');
        });
    });
});

describe('getOutcomeSummary with a Jito tip', () => {
    const TIP = 10_000;
    const FEE = 5000;

    it('should not read a tip as a transfer', () => {
        const tipped = transaction([transfer(TIP_ACCOUNT, TIP)], {
            balances: [
                { post: 1_000_000 - FEE - TIP, pre: 1_000_000 },
                { post: TIP, pre: 0 },
            ],
            keys: [PAYER, new PublicKey(TIP_ACCOUNT)],
        });

        const outcome = getOutcomeSummary({
            err: null,
            idlNames: new Map(),
            instructions: [],
            transactionWithMeta: tipped,
        });

        expect(outcome).toEqual({ kind: 'signed', tip: new BigNumber(TIP), tokenHolders: [] });
    });

    it('should not name a failed transaction by its tip', () => {
        const tipped = transaction([transfer(TIP_ACCOUNT, TIP), DELEGATE]);

        const outcome = getOutcomeSummary({
            err: { InstructionError: [1, 'InvalidArgument'] },
            idlNames: new Map(),
            instructions: [],
            transactionWithMeta: tipped,
        });

        expect(outcome).toMatchObject({ attempt: 'Stake', kind: 'failed' });
    });

    it('should carry the action of a staking transaction beside its balances', () => {
        const STAKED = 1_288_000_000;
        const staked = transaction([DELEGATE], {
            balances: [
                { post: 2_000_000_000 - FEE - STAKED, pre: 2_000_000_000 },
                { post: STAKED, pre: 0 },
            ],
            keys: [PAYER, STAKE_ACCOUNT],
        });

        const outcome = getOutcomeSummary({
            err: null,
            idlNames: new Map(),
            instructions: [],
            transactionWithMeta: staked,
        });

        expect(outcome).toMatchObject({ action: { words: 'Staked' }, kind: 'sent' });
    });
});

type Instruction = TransactionWithMeta['transaction']['message']['instructions'][number];

function parsed(program: string, type: string, info: Record<string, unknown>, programId = SystemProgram.programId) {
    return { parsed: { info, type }, program, programId };
}

function transfer(destination: string, lamports = 1000) {
    return parsed('system', 'transfer', { destination, lamports, source: PAYER.toBase58() });
}

function called(programId: PublicKey) {
    return { accounts: [], data: '', programId };
}

function transaction(
    instructions: Instruction[],
    {
        logs = [],
        keys = [PAYER],
        balances = [{ post: 995_000, pre: 1_000_000 }],
    }: { logs?: string[]; keys?: PublicKey[]; balances?: { pre: number; post: number }[] } = {},
): TransactionWithMeta {
    return {
        meta: {
            err: null,
            fee: 5000,
            innerInstructions: [],
            logMessages: logs,
            postBalances: balances.map(({ post }) => post),
            postTokenBalances: [],
            preBalances: balances.map(({ pre }) => pre),
            preTokenBalances: [],
        },
        transaction: {
            message: {
                accountKeys: keys.map((pubkey, index) => ({ pubkey, signer: index === 0, writable: true })),
                instructions,
            },
            signatures: [],
        },
        version: 0,
    } as unknown as TransactionWithMeta;
}
