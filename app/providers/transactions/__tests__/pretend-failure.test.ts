// REVIEW(HOO-1701): goes with `pretend-failure`.
import type { TransactionWithMeta } from '@entities/transaction-data';
import { PublicKey } from '@solana/web3.js';

import { getPretendFailure, pretendFailed } from '../pretend-failure';

const COMPUTE_BUDGET = 'ComputeBudget111111111111111111111111111111';
const JUPITER = 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4';
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

describe('getPretendFailure', () => {
    it('should fail the last instruction that is not setup, with the first of its own error codes', () => {
        expect(getPretendFailure('any', transaction([COMPUTE_BUDGET, JUPITER, COMPUTE_BUDGET]))).toMatchObject({
            code: 6000,
            index: 1,
        });
    });

    it('should fail the swap, not the token account closed after it', () => {
        expect(getPretendFailure('any', transaction([JUPITER, TOKEN]))).toMatchObject({ code: 6000, index: 0 });
    });

    it('should fail a native program with its own code', () => {
        expect(getPretendFailure('any', transaction([TOKEN]))).toMatchObject({ code: 1, index: 0 });
    });

    it('should leave a transaction that failed on chain, or is not loaded, as it is', () => {
        const failed = transaction([JUPITER], { err: { InstructionError: [0, { Custom: 1 }] } });
        expect(getPretendFailure('any', failed)).toBeUndefined();
        expect(getPretendFailure('any', undefined)).toBeUndefined();
    });
});

describe('pretendFailed', () => {
    it('should cut the logs at the failure and give back only the compute of the top-level instructions', () => {
        const landed = transaction([COMPUTE_BUDGET, JUPITER], {
            computeUnitsConsumed: 90_150,
            logMessages: [
                `Program ${COMPUTE_BUDGET} invoke [1]`,
                `Program ${COMPUTE_BUDGET} success`,
                `Program ${JUPITER} invoke [1]`,
                `Program ${TOKEN} invoke [2]`,
                `Program ${TOKEN} consumed 4000 of 150000 compute units`,
                `Program ${TOKEN} success`,
                `Program ${JUPITER} consumed 90000 of 199850 compute units`,
                `Program ${JUPITER} success`,
            ],
        });
        const failure = getPretendFailure('any', landed);
        const meta = failure && pretendFailed(landed, failure).meta;

        expect(meta?.computeUnitsConsumed).toBe(5_150);
        expect(meta?.logMessages?.slice(-2)).toEqual([
            `Program ${JUPITER} consumed 5000 of 199850 compute units`,
            `Program ${JUPITER} failed: custom program error: 0x1770`,
        ]);
    });
});

function transaction(programs: string[], meta: object = {}): TransactionWithMeta {
    return {
        meta: { err: undefined, fee: 5000, logMessages: [], postBalances: [1], preBalances: [2], ...meta },
        transaction: { message: { instructions: programs.map(id => ({ programId: new PublicKey(id) })) } },
    } as unknown as TransactionWithMeta;
}
