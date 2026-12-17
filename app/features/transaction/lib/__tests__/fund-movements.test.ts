// REVIEW(HOO-1701): goes with layout 11's highlight of where the money went.
import type { TransactionWithMeta } from '@entities/transaction-data';
import { PublicKey, SystemProgram } from '@solana/web3.js';
import { describe, expect, it } from 'vitest';

import { getFundMovements } from '../fund-movements';

const PAYER = new PublicKey('9noXzpXnkyEcKF3AeXqUHTdR59V5uvrRBUZ9bwfQwxNq');
const RECIPIENT = new PublicKey('2wEXKMnw3BPxdjAasaVLVaJByRMQjV9Q7Z3XyfEJAKaa');
const UNTOUCHED = new PublicKey('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU');
const TOKEN_ACCOUNT_A = new PublicKey('4fYNw3dojWmQ4dXtSGE9epjRGy9pFSx62YypT7avPYvA');
const TOKEN_ACCOUNT_B = new PublicKey('5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1');
const TOKEN_PROGRAM = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

describe('getFundMovements', () => {
    it('should list nothing for a transaction with no details', () => {
        expect(getFundMovements(undefined)).toEqual({ accounts: [], transfers: [] });
    });

    it('should list each account whose SOL changed with its balance after, and skip the untouched ones', () => {
        const { accounts } = getFundMovements(transaction());

        expect(
            accounts.map(account => [
                account.kind,
                account.address.toBase58(),
                String(account.delta),
                String(account.balance),
            ]),
        ).toEqual([
            ['sol', PAYER.toBase58(), '-1005000', '8995000'],
            ['sol', RECIPIENT.toBase58(), '1000000', '1000000'],
            ['token', PAYER.toBase58(), '-2.5', '7.5'],
            ['token', RECIPIENT.toBase58(), '2.5', '2.5'],
        ]);
    });

    it('should list the transfers in the order they ran, inner ones after their instruction', () => {
        const { transfers } = getFundMovements(transaction());

        expect(transfers.map(t => [t.kind, t.from.toBase58(), t.to.toBase58(), String(t.amount)])).toEqual([
            ['sol', PAYER.toBase58(), RECIPIENT.toBase58(), '1000000'],
            ['token', PAYER.toBase58(), RECIPIENT.toBase58(), '2.5'],
        ]);
    });

    it('should name a token transfer by its holders and take the mint and decimals from the balances', () => {
        const [, tokenTransfer] = getFundMovements(transaction()).transfers;

        expect(tokenTransfer).toMatchObject({ kind: 'token', mint: MINT });
    });

    it('should read the UI amount of a checked token transfer', () => {
        const { transfers } = getFundMovements(transaction({ checked: true }));

        expect(transfers.at(1)).toMatchObject({ kind: 'token', mint: MINT });
        expect(String(transfers.at(1)?.amount)).toBe('2.5');
    });
});

function transaction({ checked = false }: { checked?: boolean } = {}): TransactionWithMeta {
    const tokenBalance = (accountIndex: number, owner: PublicKey, uiAmountString: string) => ({
        accountIndex,
        mint: MINT,
        owner: owner.toBase58(),
        uiTokenAmount: { amount: '0', decimals: 6, uiAmount: null, uiAmountString },
    });
    const tokenTransfer = checked
        ? {
              info: {
                  destination: TOKEN_ACCOUNT_B.toBase58(),
                  mint: MINT,
                  source: TOKEN_ACCOUNT_A.toBase58(),
                  tokenAmount: { amount: '2500000', decimals: 6, uiAmountString: '2.5' },
              },
              type: 'transferChecked',
          }
        : {
              info: { amount: '2500000', destination: TOKEN_ACCOUNT_B.toBase58(), source: TOKEN_ACCOUNT_A.toBase58() },
              type: 'transfer',
          };
    return {
        meta: {
            err: null,
            fee: 5000,
            innerInstructions: [
                { index: 1, instructions: [{ parsed: tokenTransfer, program: 'spl-token', programId: TOKEN_PROGRAM }] },
            ],
            logMessages: [],
            postBalances: [8_995_000, 1_000_000, 50, 2_039_280, 2_039_280],
            postTokenBalances: [tokenBalance(3, PAYER, '7.5'), tokenBalance(4, RECIPIENT, '2.5')],
            preBalances: [10_000_000, 0, 50, 2_039_280, 2_039_280],
            preTokenBalances: [tokenBalance(3, PAYER, '10')],
        },
        slot: 1,
        transaction: {
            message: {
                accountKeys: [PAYER, RECIPIENT, UNTOUCHED, TOKEN_ACCOUNT_A, TOKEN_ACCOUNT_B].map((pubkey, index) => ({
                    pubkey,
                    signer: index === 0,
                    writable: true,
                })),
                instructions: [
                    {
                        parsed: {
                            info: {
                                destination: RECIPIENT.toBase58(),
                                lamports: 1_000_000,
                                source: PAYER.toBase58(),
                            },
                            type: 'transfer',
                        },
                        program: 'system',
                        programId: SystemProgram.programId,
                    },
                    { accounts: [], data: '', programId: new PublicKey('pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA') },
                ],
                recentBlockhash: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',
            },
            signatures: ['sig'],
        },
        version: 0,
    };
}
