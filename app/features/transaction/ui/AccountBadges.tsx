import { Badge } from '@components/shared/ui/badge';
import { SignatureSchemeBadge } from '@entities/signature-scheme';
import type { TransactionAccount, TypedSignature } from '@explorer/parsers/transaction';

type Props = {
    account: TransactionAccount;
    index: number;
    isProgram: boolean;
    /** The signer's typed signature. Passed for v2 transactions only, whose signers can use different schemes. */
    typedSignature?: TypedSignature | undefined;
};

export function AccountBadges({ account, index, isProgram, typedSignature }: Props) {
    return (
        <>
            {index === 0 && (
                <Badge ui="dashkit" variant="success">
                    Fee Payer
                </Badge>
            )}
            {account.signer && (
                <Badge ui="dashkit" variant="info">
                    Signer
                </Badge>
            )}
            {account.signer && typedSignature && <SignatureSchemeBadge scheme={typedSignature.scheme} />}
            {account.writable && (
                <Badge ui="dashkit" variant="danger">
                    Writable
                </Badge>
            )}
            {isProgram && (
                <Badge ui="dashkit" variant="warning">
                    Program
                </Badge>
            )}
            {account.source === 'lookupTable' && (
                <Badge ui="dashkit" variant="gray">
                    Address Table Lookup
                </Badge>
            )}
        </>
    );
}
