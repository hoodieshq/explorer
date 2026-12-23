import { codamaScalarTypeLabels } from '@entities/instruction-card';
import { IdlStandard } from '@explorer/idl-decode';
import { decodeAccountWithIdl } from '@explorer/idl-decode/codama';
import { describe, expect, it } from 'vitest';

import { fromBase64 } from '@/app/shared/lib/bytes';

import squadsV3Account from '../../mocks/accounts/squads-v3-multisig-7ZyDFzet6sKgZLN4D89JLfo7chu2n7nYdkFt5RCFk8Sf.json';
import squadsV4Account from '../../mocks/accounts/squads-v4-multisig-7qipzLR9j1JcvdxE1XJEFgvoyFmgBpgw5hMdHBMPcJtM.json';
import squadsV3Idl from '../../mocks/anchor/anchor-legacy-squads-v3-SMPLecH534NA9acpos4G6x7uf3LWbCAwZQE9e8ZekMu.json';
import squadsV4Idl from '../../mocks/anchor/anchor-legacy-squads-v4-SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf.json';
import { normalizeAnchorIdl } from '../normalize-anchor-idl';

function hexToBytes(hex: string): Uint8Array {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return bytes;
}

function decodeAccount(idl: unknown, programAddress: string, accountData: Uint8Array) {
    const root = normalizeAnchorIdl(idl, programAddress);
    expect(root).toBeDefined();
    const decode = decodeAccountWithIdl(root as unknown as Parameters<typeof decodeAccountWithIdl>[0], accountData);
    if (decode.kind !== IdlStandard.Codama) throw new Error('expected the codama arm');
    return { decode, root };
}

// codamaScalarTypeLabels is the production half of the IDL-tab type vocabulary: it turns a Codama decode's
// scalar leaves into path-keyed labels (u64, PublicKey, bool, …) that parseCodamaArgs overlays. The
// integration suites assert field names/values, never these labels, so this exercises every scalarTypeLabel
// arm directly — a regression (e.g. the bytes arm dropped, collapsing to a two-element tuple) fails here.
describe('codamaScalarTypeLabels', () => {
    it('should label a real Squads v4 multisig: PublicKey, number widths, and nested leaves', () => {
        const { decode } = decodeAccount(squadsV4Idl, squadsV4Account.program, fromBase64(squadsV4Account.data));
        const labels = codamaScalarTypeLabels(decode);

        expect(labels.get('threshold')).toBe('u16');
        expect(labels.get('timeLock')).toBe('u32');
        expect(labels.get('transactionIndex')).toBe('u64');
        expect(labels.get('bump')).toBe('u8');
        expect(labels.get('createKey')).toBe('PublicKey');
        expect(labels.get('members.0.key')).toBe('PublicKey');
        expect(labels.get('members.0.permissions.mask')).toBe('u8');
    });

    it('should label a real Squads v3 multisig, including the bool field', () => {
        const { decode } = decodeAccount(squadsV3Idl, squadsV3Account.program, fromBase64(squadsV3Account.data));
        const labels = codamaScalarTypeLabels(decode);

        expect(labels.get('threshold')).toBe('u16');
        expect(labels.get('allowExternalExecute')).toBe('bool');
        expect(labels.get('keys.0')).toBe('PublicKey');
    });

    it('should label the string and bytes arms from a synthetic legacy account', () => {
        const legacyBlobIdl = {
            accounts: [
                {
                    name: 'Blob',
                    type: {
                        fields: [
                            { name: 'count', type: 'u64' },
                            { name: 'label', type: 'string' },
                            { name: 'payload', type: 'bytes' },
                            { name: 'flag', type: 'bool' },
                        ],
                        kind: 'struct',
                    },
                },
            ],
            instructions: [],
            name: 'blob_program',
            version: '0.1.0',
        };
        const programAddress = 'devi51mZmdwUJGU9hjN27vEz64Gps7uUefqxg27EAtH';

        const root = normalizeAnchorIdl(legacyBlobIdl, programAddress);
        const accountNode = (root as any).program.accounts.find((a: any) => a.name === 'blob');
        const discriminator = hexToBytes(accountNode.data.fields[0].defaultValue.data);
        const count = new Uint8Array(8);
        new DataView(count.buffer).setBigUint64(0, 42n, true);
        const data = new Uint8Array([
            ...discriminator,
            ...count,
            2,
            0,
            0,
            0,
            0x61,
            0x62, // string "ab" (4-byte LE length + utf8)
            3,
            0,
            0,
            0,
            1,
            2,
            3, // bytes [1,2,3] (4-byte LE length + data)
            1, // bool true
        ]);

        const decode = decodeAccountWithIdl(root as unknown as Parameters<typeof decodeAccountWithIdl>[0], data);
        if (decode.kind !== IdlStandard.Codama) throw new Error('expected the codama arm');
        const labels = codamaScalarTypeLabels(decode);

        expect(labels.get('count')).toBe('u64');
        expect(labels.get('label')).toBe('string');
        expect(labels.get('payload')).toBe('bytes');
        expect(labels.get('flag')).toBe('bool');
    });
});
