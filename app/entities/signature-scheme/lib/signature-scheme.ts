import { isMlDsa44Signature, SIGNATURE_SCHEME, type TypedSignature } from '@explorer/parsers/transaction';

import { sha256Hex } from '@/app/shared/lib/hash';

export type SignatureScheme = TypedSignature['scheme'];

/** Display name of a SIMD-0759 signature scheme. */
export function getSignatureSchemeLabel(scheme: SignatureScheme): string {
    switch (scheme) {
        case SIGNATURE_SCHEME.ed25519:
            return 'Ed25519';
        case SIGNATURE_SCHEME.mlDsa44:
            return 'ML-DSA-44';
    }
}

/** What a v2 signer's typed signature (`scheme || bump || pk || sig` for ML-DSA-44) says about it. */
export type SignerSignatureInfo =
    | { scheme: typeof SIGNATURE_SCHEME.ed25519; label: string }
    | {
          scheme: typeof SIGNATURE_SCHEME.mlDsa44;
          label: string;
          /** The bump the signer address was derived with. */
          bump: number;
          /** The ML-DSA-44 public key, as carried in the transaction. */
          publicKey: Uint8Array;
          /** Lowercase hex SHA-256 of the public key: the seed the signer address is derived from. */
          publicKeyHash: string;
          signatureBytes: number;
      };

export function getSignerSignatureInfo(typedSignature: TypedSignature): SignerSignatureInfo {
    if (isMlDsa44Signature(typedSignature)) {
        return {
            bump: typedSignature.bump,
            label: getSignatureSchemeLabel(typedSignature.scheme),
            publicKey: typedSignature.mlDsaPublicKey,
            publicKeyHash: sha256Hex(typedSignature.mlDsaPublicKey),
            scheme: typedSignature.scheme,
            signatureBytes: typedSignature.signature.length,
        };
    }
    return { label: getSignatureSchemeLabel(typedSignature.scheme), scheme: typedSignature.scheme };
}
