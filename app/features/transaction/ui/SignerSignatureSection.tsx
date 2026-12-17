import { RawDataField } from '@components/shared/RawDataField';
import { Button } from '@components/shared/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@components/shared/ui/popover';
import { getSignerSignatureInfo } from '@entities/signature-scheme';
import { SIGNATURE_SCHEME, type TypedSignature } from '@explorer/parsers/transaction';
import { useMemo } from 'react';
import { Code } from 'react-feather';

import { DetailRow } from './AccountExpandedLayout';

type Props = {
    address: string;
    typedSignature: TypedSignature;
};

/**
 * What a v2 signer's typed signature carries. An Ed25519 signer needs no rows beyond its scheme badge; an
 * ML-DSA-44 signer's address is derived from `sha256(pk)` and the bump, both read from the transaction.
 */
export function SignerSignatureSection({ address, typedSignature }: Props) {
    const info = useMemo(() => getSignerSignatureInfo(typedSignature), [typedSignature]);
    if (info.scheme !== SIGNATURE_SCHEME.mlDsa44) return undefined;

    return (
        <div className="flex flex-col gap-1.5">
            <DetailRow label="Signature Scheme">{info.label}</DetailRow>
            <DetailRow label="Bump">{info.bump}</DetailRow>
            <DetailRow label="Public Key SHA-256">
                <span className="break-all font-mono">{info.publicKeyHash}</span>
            </DetailRow>
            <DetailRow label="Public Key">
                <Popover>
                    <PopoverTrigger asChild>
                        <Button variant="ghost" className="h-auto !items-baseline !p-0 !text-sm">
                            <Code size={11} />
                            <span>{info.publicKey.length.toLocaleString('en-US')} byte(s)</span>
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="mx-4 w-auto !rounded-lg border-none p-0" align="end">
                        <RawDataField data={info.publicKey} filename={`${address}-ml-dsa-44-public-key`} />
                    </PopoverContent>
                </Popover>
            </DetailRow>
            <DetailRow label="Signature Size">{info.signatureBytes.toLocaleString('en-US')} byte(s)</DetailRow>
        </div>
    );
}
