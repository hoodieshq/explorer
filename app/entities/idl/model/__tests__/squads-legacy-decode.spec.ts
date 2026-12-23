import { IdlStandard } from '@explorer/idl-decode';
import { decodeAccountWithIdl } from '@explorer/idl-decode/codama';
import { describe, expect, it } from 'vitest';

import { fromBase64 } from '@/app/shared/lib/bytes';

import squadsV3Account from '../../mocks/accounts/squads-v3-multisig-7ZyDFzet6sKgZLN4D89JLfo7chu2n7nYdkFt5RCFk8Sf.json';
import squadsV4Account from '../../mocks/accounts/squads-v4-multisig-7qipzLR9j1JcvdxE1XJEFgvoyFmgBpgw5hMdHBMPcJtM.json';
import squadsV3Idl from '../../mocks/anchor/anchor-legacy-squads-v3-SMPLecH534NA9acpos4G6x7uf3LWbCAwZQE9e8ZekMu.json';
import squadsV4Idl from '../../mocks/anchor/anchor-legacy-squads-v4-SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf.json';
import { normalizeAnchorIdl } from '../normalize-anchor-idl';

// Both IDLs are the programs' own on-chain Anchor PDAs — legacy (pre-0.30, no `metadata.spec`), so they
// ride the normalizeAnchorIdl → decodeAccountWithIdl path a modern IDL never touches. Each account is a
// real mainnet multisig snapshot; the expected members/keys + threshold are its live on-chain state.

function decodeMultisig(idl: unknown, programAddress: string, accountData: string) {
    const root = normalizeAnchorIdl(idl, programAddress);
    expect(root).toBeDefined();

    const decode = decodeAccountWithIdl(
        root as unknown as Parameters<typeof decodeAccountWithIdl>[0],
        fromBase64(accountData),
    );
    if (decode.kind !== IdlStandard.Codama) throw new Error('expected the codama arm');
    return decode.decoded.data;
}

describe('Squads legacy multisig decoding through the Codama pipeline', () => {
    it('should decode a real Squads v4 multisig: members + threshold', () => {
        const data = decodeMultisig(squadsV4Idl, squadsV4Account.program, squadsV4Account.data) as {
            members: { key: unknown; permissions: { mask: number } }[];
            threshold: number;
        };

        expect(data.threshold).toBe(4);
        expect(data.members.map(member => String(member.key))).toEqual([
            'prpHJmuXnqdaz92tBVdwsqmqyhqPLuq5Km35a5QWco3',
            '7CZffT9hnZtCz1paZiP6pb7GgsFLAN9rAejxuk2MBoKc',
            '9jZyScVnafYtT8RLCxKJXQPYfvPXrGfTBM6ruGZXH5bR',
            '9m11XZCWVmcU2ZHoG7VfaPxHBZoJSCRK3MPkTa3BSGRT',
            'DMzKQsLNyyxz5Qy6XTpUrmvKS9jYxHF1izM2fAsbVuuc',
            'F9zc8HRzUgVu76hizRD8PL3svtpuk22Ei7FLYvHWAxpG',
            'FDwWm1wxofzbDHgWcDjYU5ojEFYEgsQWLycqSaefXgoC',
        ]);
        expect(data.members.map(member => member.permissions.mask)).toEqual([1, 7, 7, 7, 7, 7, 7]);
    });

    it('should decode a real Squads v3 multisig: keys + threshold', () => {
        const data = decodeMultisig(squadsV3Idl, squadsV3Account.program, squadsV3Account.data) as {
            keys: unknown[];
            threshold: number;
        };

        expect(data.threshold).toBe(4);
        expect(data.keys.map(String)).toEqual([
            '3ZR4gMzciDHZudi5e1evdESKZuCQEE9QNHLkMoRsfDxQ',
            '89FnbsKH8n6FXCghGUijxh3snqx3e6VXJ7q1fQAHWkQQ',
            '8orpmxSAiVjHWBL3JDvdQtQUT4yYMDkPA72vW2cTVjiP',
            'CHRDWWqUs6LyeeoD7pJb3iRfnvYeMfwMUtf2N7zWk7uh',
            'Dg5NLa5JuwfRMkuwZEguD9RpVrcQD3536GxogUv7pLNV',
            'EhJqf1p39c8NnH5iuZAJyw778LQua1AhZWxarT5SF8sT',
            'GGG2JyBtwbPAsYwUQED8GBbj9UMi7NQa3uwN3DmyGNtz',
        ]);
    });
});
