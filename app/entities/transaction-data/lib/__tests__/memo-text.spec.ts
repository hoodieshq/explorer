import { getBase58Decoder, getUtf8Encoder } from '@solana/kit';
import { type ParsedTransaction, PublicKey, TransactionInstruction, TransactionMessage } from '@solana/web3.js';
import { MEMO_PROGRAM_ADDRESS } from '@solana-program/memo';

import { getCompiledMessageMemos, getTransactionMemos, parseSignatureMemo, sanitizeMemo } from '../memo-text';

const SYSTEM_PROGRAM = '11111111111111111111111111111111';
const MEMO_V1 = 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo';

describe('parseSignatureMemo', () => {
    it('should return nothing for a row with no memo', () => {
        expect(parseSignatureMemo(null)).toEqual([]);
        expect(parseSignatureMemo(undefined)).toEqual([]);
        expect(parseSignatureMemo('')).toEqual([]);
    });

    it('should drop the byte-length prefix', () => {
        expect(parseSignatureMemo('[36] PAYOUT-EX-abac8c1d-0b5e-4c7a-9b2e-11')).toEqual([
            'PAYOUT-EX-abac8c1d-0b5e-4c7a-9b2e-11',
        ]);
    });

    it('should split two memos joined by the RPC', () => {
        expect(parseSignatureMemo('[4] 0xab; [4] 0xcd')).toEqual(['0xab', '0xcd']);
    });

    it('should count the prefix in bytes, not characters', () => {
        // "gm ☀️" is 5 characters and 9 bytes of UTF-8.
        expect(parseSignatureMemo('[9] gm ☀️; [2] ok')).toEqual(['gm ☀️', 'ok']);
    });

    it('should keep a memo whole when its text contains the separator', () => {
        expect(parseSignatureMemo('[12] a; [1] b c d')).toEqual(['a; [1] b c d']);
    });

    it('should drop control characters from the text', () => {
        expect(parseSignatureMemo('[25] \u0015\u0000\u0000\u0000MyFarm withdrawal 610')).toEqual([
            'MyFarm withdrawal 610',
        ]);
    });

    it('should drop a memo the RPC could not decode', () => {
        expect(parseSignatureMemo('[3] (unparseable); [2] ok')).toEqual(['ok']);
    });

    it('should drop a memo left empty after cleanup', () => {
        expect(parseSignatureMemo('[2] \u0000\u0000')).toEqual([]);
    });

    it('should read a field without prefixes as one memo', () => {
        expect(parseSignatureMemo('order 42')).toEqual(['order 42']);
    });
});

describe('getTransactionMemos', () => {
    it('should read the memo the RPC parsed', () => {
        expect(getTransactionMemos(transaction([parsed(MEMO_PROGRAM_ADDRESS, 'CTX-1')]))).toEqual(['CTX-1']);
    });

    it('should read every top-level memo in order', () => {
        const memos = getTransactionMemos(
            transaction([parsed(MEMO_V1, 'first'), transfer(), parsed(MEMO_PROGRAM_ADDRESS, 'second')]),
        );

        expect(memos).toEqual(['first', 'second']);
    });

    it('should decode a memo the RPC left as raw data', () => {
        expect(getTransactionMemos(transaction([raw(MEMO_PROGRAM_ADDRESS, utf8('stake_v2_interest:7'))]))).toEqual([
            'stake_v2_interest:7',
        ]);
    });

    it('should skip raw memo data that is not UTF-8', () => {
        expect(getTransactionMemos(transaction([raw(MEMO_PROGRAM_ADDRESS, new Uint8Array([0xff, 0xfe]))]))).toEqual([]);
    });

    it('should return nothing for a transaction without a memo', () => {
        expect(getTransactionMemos(transaction([transfer()]))).toEqual([]);
    });
});

describe('getCompiledMessageMemos', () => {
    it('should read memos of both Memo programs from the wire message', () => {
        const bytes = compiledMessage([
            memoInstruction(MEMO_V1, '\u0015\u0000MyFarm withdrawal 691'),
            memoInstruction(MEMO_PROGRAM_ADDRESS, 'PAYOUT-EX-1'),
        ]);

        expect(getCompiledMessageMemos(bytes)).toEqual(['MyFarm withdrawal 691', 'PAYOUT-EX-1']);
    });

    it('should return nothing for a message without a memo', () => {
        const bytes = compiledMessage([
            new TransactionInstruction({
                data: Buffer.from([2, 0, 0, 0]),
                keys: [],
                programId: new PublicKey(SYSTEM_PROGRAM),
            }),
        ]);

        expect(getCompiledMessageMemos(bytes)).toEqual([]);
    });
});

describe('sanitizeMemo', () => {
    it('should keep line breaks and tabs inside the text', () => {
        expect(sanitizeMemo('line one\n\tline two')).toBe('line one\n\tline two');
    });

    it('should drop bidi overrides', () => {
        expect(sanitizeMemo('pay\u202Egnp.exe')).toBe('paygnp.exe');
    });
});

function transaction(instructions: ParsedTransaction['message']['instructions']): ParsedTransaction {
    return {
        message: { accountKeys: [], instructions, recentBlockhash: '' },
        signatures: [],
    };
}

function parsed(programId: string, memo: string) {
    return { parsed: memo, program: 'spl-memo', programId: new PublicKey(programId) };
}

function raw(programId: string, data: Uint8Array) {
    return { accounts: [], data: getBase58Decoder().decode(data), programId: new PublicKey(programId) };
}

function transfer() {
    return {
        parsed: { info: {}, type: 'transfer' },
        program: 'system',
        programId: new PublicKey(SYSTEM_PROGRAM),
    };
}

function utf8(text: string): Uint8Array {
    return new Uint8Array(getUtf8Encoder().encode(text));
}

function memoInstruction(programId: string, text: string): TransactionInstruction {
    return new TransactionInstruction({
        data: Buffer.from(text, 'utf8'),
        keys: [],
        programId: new PublicKey(programId),
    });
}

function compiledMessage(instructions: TransactionInstruction[]): Uint8Array {
    return new TransactionMessage({
        instructions,
        payerKey: new PublicKey('9noXzpXnkyEcKF3AeXqUHTdR59V5uvrRBUZ9bwfQwxNq'),
        recentBlockhash: '11111111111111111111111111111111',
    })
        .compileToLegacyMessage()
        .serialize();
}
