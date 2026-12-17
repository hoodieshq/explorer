import { Badge } from '@components/shared/ui/badge';

import { getSignatureSchemeLabel, type SignatureScheme } from '../lib/signature-scheme';

export function SignatureSchemeBadge({ scheme }: { scheme: SignatureScheme }) {
    return (
        <Badge ui="dashkit" variant="gray">
            {getSignatureSchemeLabel(scheme)}
        </Badge>
    );
}
