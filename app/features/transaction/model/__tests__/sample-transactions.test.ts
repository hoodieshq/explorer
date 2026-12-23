// REVIEW(HOO-1701): goes with the sample transactions.
import { getBase58Encoder } from '@solana/kit';

import { SAMPLE_TRANSACTIONS } from '../sample-transactions';

describe('SAMPLE_TRANSACTIONS', () => {
    it('should name each type once, by a signature of its own', () => {
        expect(new Set(SAMPLE_TRANSACTIONS.map(({ name }) => name)).size).toBe(SAMPLE_TRANSACTIONS.length);
        expect(new Set(SAMPLE_TRANSACTIONS.map(({ signature }) => signature)).size).toBe(SAMPLE_TRANSACTIONS.length);
    });

    it('should list only well-formed signatures', () => {
        expect(SAMPLE_TRANSACTIONS.map(({ signature }) => getBase58Encoder().encode(signature).length)).toEqual(
            SAMPLE_TRANSACTIONS.map(() => 64),
        );
    });
});
