// REVIEW(HOO-1701): the Summary card's Inspect, moved into the explorer2 Pro header; remove with that layout if it loses.
import { Button } from '@components/shared/ui/button';
import { FetchStatus } from '@providers/cache';
import { useClusterPath } from '@utils/url';
import { cva } from 'class-variance-authority';
import Link from 'next/link';
import { Download, ZoomIn } from 'react-feather';

import { useRawTransactionDetails } from '@/app/providers/transactions/raw';
import { DownloadDropdown } from '@/app/shared/components/DownloadDropdown';

/**
 * Inspect for the whole transaction, as an icon button beside the receipt's, at their size. The raw message's download
 * stays on the inspector page; the Summary card's own refresh is left out. `ghost` drops the frame, as explorer2's
 * buttons beside the status.
 */
export function TransactionActions({
    signature,
    variant = 'outline',
    labelled = false,
}: {
    signature: string;
    /** REVIEW(HOO-1701): `ink` on layout 8's bright head. */
    variant?: 'outline' | 'ghost' | 'ink' | 'rim-outline';
    /** Layout 8 names the button beside its icon. */
    labelled?: Labelled;
}) {
    const inspectPath = useClusterPath({ pathname: `/tx/${signature}/inspect` });
    return (
        <Button variant={variant} size={labelled ? 'sm' : 'icon'} asChild>
            <Link
                href={inspectPath}
                aria-label={labelled ? undefined : 'Inspect'}
                title={labelled === true ? undefined : 'Inspect'}
            >
                <ZoomIn aria-hidden />
                {labelled && <span className={labelVariants({ labelled })}>Inspect</span>}
            </Link>
        </Button>
    );
}

/**
 * REVIEW(HOO-1701): layout 10's download: the transaction's raw message, in hex, base58 or base64, as the Summary card
 * offers it. The Transaction details card under the tabs fetches it; the button waits for it.
 */
export function RawDownload({
    signature,
    labelled = true,
    variant = 'outline',
}: {
    signature: string;
    labelled?: Exclude<Labelled, false>;
    /** `ink` on layout 8's bright head. */
    variant?: 'outline' | 'ink' | 'rim-outline';
}) {
    const raw = useRawTransactionDetails(signature);
    const data = raw?.data?.raw?.messageBytes;
    return (
        <DownloadDropdown
            filename={signature}
            data={data}
            error={raw?.status === FetchStatus.FetchFailed ? new Error('Failed to fetch raw transaction') : undefined}
        >
            <Button
                variant={variant}
                size="sm"
                disabled={data === undefined}
                title={labelled === true ? undefined : 'Raw'}
            >
                <Download aria-hidden />
                <span className={labelVariants({ labelled })}>Raw</span>
            </Button>
        </DownloadDropdown>
    );
}

/**
 * REVIEW(HOO-1701): whether a button names itself beside its icon: `true` always, `md` from `md` only, an icon alone on a
 * phone (13.18), its name then left to screen readers and the tooltip.
 */
export type Labelled = boolean | 'md';

export const labelVariants = cva('', { variants: { labelled: { false: '', md: 'max-md:sr-only', true: '' } } });
