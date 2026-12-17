import { gen } from '@__fixtures__/gen';
import { SIGNATURE_SCHEME } from '@explorer/parsers/transaction';
import { signature } from '@solana/kit';
import { describe, expect, it } from 'vitest';

import { getSignatureSchemeLabel, getSignerSignatureInfo } from '../signature-scheme';

describe('getSignerSignatureInfo', () => {
    it('should name an Ed25519 signature and add nothing else', () => {
        const info = getSignerSignatureInfo({
            scheme: SIGNATURE_SCHEME.ed25519,
            signature: signature(gen.signature(1)),
        });

        expect(info).toEqual({ label: 'Ed25519', scheme: SIGNATURE_SCHEME.ed25519 });
    });

    it('should read the bump, the public key, its SHA-256 and the signature size of an ML-DSA-44 signature', () => {
        const publicKey = new Uint8Array(1312).fill(7);
        const info = getSignerSignatureInfo({
            bump: 254,
            mlDsaPublicKey: publicKey,
            scheme: SIGNATURE_SCHEME.mlDsa44,
            signature: new Uint8Array(2420).fill(8),
        });

        expect(info).toEqual({
            bump: 254,
            label: 'ML-DSA-44',
            publicKey,
            // Python: hashlib.sha256(bytes([7]) * 1312).hexdigest()
            publicKeyHash: '435a04f4eebae13d5f684ac705cb77009866b9fc0e4ddac53ad9f4677a450363',
            scheme: SIGNATURE_SCHEME.mlDsa44,
            signatureBytes: 2420,
        });
    });

    it('should label every scheme', () => {
        expect(Object.values(SIGNATURE_SCHEME).map(getSignatureSchemeLabel)).toEqual(['Ed25519', 'ML-DSA-44']);
    });
});
