import { gen } from '@__fixtures__/gen';
import { makeBlockTransaction } from '@entities/block-data/__fixtures__/block-builders';
import { address } from '@solana/kit';
import { SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system';
import { Cluster } from '@utils/cluster';

import { getRequestedComputeUnits } from '../compute-units-schedule';

describe('getRequestedComputeUnits', () => {
    it.each([
        { epoch: 841n, expected: 200_000 },
        { epoch: 842n, expected: 3_000 },
    ])('should apply the devnet builtin gate to a system-only transaction at epoch $epoch', ({ epoch, expected }) => {
        const { parsedTransaction } = makeBlockTransaction({
            message: {
                instructions: [{ programAddressIndex: 1 }],
                staticAccounts: [address(gen.address(1)), SYSTEM_PROGRAM_ADDRESS],
                version: 'legacy',
            },
        });

        expect(getRequestedComputeUnits(parsedTransaction, { cluster: Cluster.Devnet, epoch }).value).toBe(expected);
    });
});
