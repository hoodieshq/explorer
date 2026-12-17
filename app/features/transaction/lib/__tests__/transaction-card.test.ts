// REVIEW(HOO-1701): goes with the explorer2 Pro layouts' transaction card.
import { PublicKey } from '@solana/web3.js';
import { BigNumber } from 'bignumber.js';
import { describe, expect, it } from 'vitest';

import { getCardDetails, getTransactionCardContent } from '../transaction-card';

const SENDER = new PublicKey('9noXzpXnkyEcKF3AeXqUHTdR59V5uvrRBUZ9bwfQwxNq');
const RECIPIENT = new PublicKey('2wEXMEr6ChyG3gUtn8D7rT1ah4ydnJCMd7EN4SLDkHu4');
const SYSTEM = { programId: new PublicKey('11111111111111111111111111111111'), programName: 'System Program' };
const SOL = (lamports: number) => ({ delta: new BigNumber(lamports), kind: 'sol' as const });

describe('getTransactionCardContent', () => {
    it('should lead a transfer with its amount and its recipient', () => {
        const content = getTransactionCardContent({
            instructionCount: 2,
            outcome: {
                kind: 'sent',
                paid: SOL(-5),
                recipient: { address: RECIPIENT, kind: 'account' },
                sender: { address: SENDER, kind: 'account' },
            },
            programs: [SYSTEM],
        });
        expect(content.label).toEqual(['Sent', 'to 2wEX…kHu4']);
        expect(content.figure).toEqual({ change: SOL(-5), kind: 'amount' });
        expect(content.failed).toBe(false);
    });

    it('should lead a swap with what arrived and say what it cost under it', () => {
        const content = getTransactionCardContent({
            instructionCount: 1,
            outcome: { kind: 'swapped', paid: [SOL(-5)], received: [SOL(7)] },
            programs: [SYSTEM],
        });
        expect(content.label).toEqual(['Swapped', 'on System Program']);
        expect(content.where).toBe('on System Program');
        expect(content.figure).toEqual({ change: SOL(7), kind: 'amount' });
        expect(content.sub).toEqual({ change: SOL(-5), kind: 'amount', prefix: 'for ' });
    });

    it('should lead a failure with the word and say which instruction stopped it', () => {
        const content = getTransactionCardContent({
            instructionCount: 4,
            outcome: {
                attempt: undefined,
                cause: { code: 6001, index: 2, instruction: undefined, kind: 'program-error-code' },
                kind: 'failed',
            },
            programs: [SYSTEM],
        });
        expect(content.figure).toEqual({ kind: 'word', text: 'Failed' });
        expect(content.sub).toEqual({ kind: 'text', text: 'Stopped at instruction 3 of 4. Nothing moved.' });
        expect(content.failed).toBe(true);
    });

    it('should say only that nothing moved when the failure names no instruction', () => {
        const content = getTransactionCardContent({
            instructionCount: 1,
            outcome: {
                attempt: undefined,
                cause: { account: undefined, kind: 'transaction-error', name: 'AccountInUse' },
                kind: 'failed',
            },
            programs: [],
        });
        expect(content.label).toEqual(['Transaction', undefined]);
        expect(content.sub).toEqual({ kind: 'text', text: 'Nothing moved.' });
    });
});

describe('getCardDetails', () => {
    const SIGNATURE = '4zEvY79dYfsknCKNePDT8bPHi5Q2mRfV6euuF7Nt48tCP2ooxiJR46mCqhbgWxr2Dj1mDkLvhMiu5bKd4KcNCrQ6';
    const SIGNER = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';

    it('should list a transfer as a receipt, with whom it went to and the pages its rows open', () => {
        const rows = getCardDetails({
            blockTime: 1_700_000_000,
            fee: 5000,
            outcome: {
                kind: 'sent',
                paid: SOL(-5),
                recipient: { address: RECIPIENT, kind: 'account' },
                sender: { address: new PublicKey(SIGNER), kind: 'account' },
            },
            programs: [SYSTEM],
            signature: SIGNATURE,
            signer: SIGNER,
            slot: 1234567,
        });
        expect(rows.map(row => [row.label, row.value])).toEqual([
            ['Signature', '4zEv…CrQ6'],
            ['From', 'Es9v…wNYB'],
            ['To', '2wEX…kHu4'],
            ['Fee', '0.000005 SOL'],
            ['Slot', '1,234,567'],
            ['Time', 'Nov 14, 2023 at 22:13:20 UTC'],
            ['Program', 'System Program'],
            ['Status', 'Success'],
        ]);
        expect(rows.at(0)?.copy).toBe(SIGNATURE);
        expect(rows.at(1)?.href).toBe(`/address/${SIGNER}`);
        expect(rows.at(4)?.href).toBe('/block/1234567');
    });

    it('should leave out what a failed transaction does not say', () => {
        const rows = getCardDetails({
            blockTime: undefined,
            fee: undefined,
            outcome: {
                attempt: undefined,
                cause: { code: 6001, index: 0, instruction: undefined, kind: 'program-error-code' },
                kind: 'failed',
            },
            programs: [],
            signature: SIGNATURE,
            signer: undefined,
            slot: undefined,
        });
        expect(rows.map(row => [row.label, row.value])).toEqual([
            ['Signature', '4zEv…CrQ6'],
            ['Status', 'Failed'],
        ]);
    });
});
