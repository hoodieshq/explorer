'use client';

// REVIEW(HOO-1701): the receipt buttons of the middle transaction header; remove with that layout if it loses.
import { Button } from '@components/shared/ui/button';
import { useTransactionDetails } from '@providers/transactions';
import { useClusterPath } from '@utils/url';
import { cva } from 'class-variance-authority';
import Link from 'next/link';
import { Download, FileText, Table } from 'react-feather';

import { useToast } from '@/app/components/shared/ui/sonner/use-toast';
import { EReceiptDownloadFormat, receiptAnalytics } from '@/app/shared/lib/analytics';

import { isReceiptEnabled } from '../env';
import { useReceiptDownloads } from '../model/use-receipt-downloads';
import { useReceiptResult } from '../model/use-receipt-result';
import type { FormattedReceipt } from '../types';
import { DownloadReceiptItem } from './DownloadReceiptItem';
import { PopoverButton } from './PopoverButton';

/**
 * The receipt from the transaction page, as two icon buttons: one opens it, the other downloads it as CSV or PDF.
 * Nothing when the transaction has no receipt. `ghost` drops their frame, as explorer2's buttons beside the status;
 * `labelled` writes each one's name beside its icon.
 */
export function ReceiptIconButtons({
    signature,
    variant = 'outline',
    labelled = false,
    download = true,
}: {
    signature: string;
    // REVIEW(HOO-1701): `ghost` for the explorer2 page layout; `ink` on layout 8's bright head.
    variant?: 'outline' | 'ghost' | 'ink' | 'rim-outline';
    // REVIEW(HOO-1701): layout 8 names each button beside its icon; `md` from `md` only, an icon alone on a phone (13.18).
    labelled?: boolean | 'md';
    // REVIEW(HOO-1701): layout 10 downloads the transaction's raw data instead, so it leaves out the receipt's download.
    download?: boolean;
}) {
    const transactionWithMeta = useTransactionDetails(signature)?.data?.transactionWithMeta;
    const { data: receiptResult } = useReceiptResult(signature, transactionWithMeta);
    if (!isReceiptEnabled || receiptResult?.kind !== 'ok') return undefined;
    return (
        <Buttons
            receipt={receiptResult.receipt}
            signature={signature}
            variant={variant}
            labelled={labelled}
            download={download}
        />
    );
}

function Buttons({
    receipt,
    signature,
    variant,
    labelled,
    download,
}: {
    receipt: FormattedReceipt;
    signature: string;
    variant: 'outline' | 'ghost' | 'ink' | 'rim-outline';
    labelled: boolean | 'md';
    download: boolean;
}) {
    const toast = useToast();
    const transactionPath = useClusterPath({ pathname: `/tx/${signature}` });
    const receiptPath = useClusterPath({
        additionalParams: new URLSearchParams({ view: 'receipt' }),
        pathname: `/tx/${signature}`,
    });
    const { downloadCsv, downloadPdf, isPriceLoading } = useReceiptDownloads({
        receipt,
        receiptPath,
        signature,
        transactionPath,
    });

    return (
        <>
            <Button variant={variant} size={labelled ? 'sm' : 'icon'} asChild>
                <Link
                    href={receiptPath}
                    aria-label={labelled ? undefined : 'View receipt'}
                    title={labelled === true ? undefined : 'View receipt'}
                    onClick={() => receiptAnalytics.trackButtonClicked(signature)}
                >
                    <FileText aria-hidden />
                    {labelled && <span className={labelVariants({ labelled })}>Receipt</span>}
                </Link>
            </Button>
            {download && (
                <PopoverButton
                    variant={variant}
                    size={labelled ? 'sm' : 'icon'}
                    icon={<Download aria-hidden />}
                    label={labelled ? 'Download' : 'Download receipt'}
                    iconOnly={!labelled}
                    loading={isPriceLoading}
                >
                    <DownloadReceiptItem
                        icon={<Table size={16} />}
                        format={EReceiptDownloadFormat.Csv}
                        label="CSV"
                        download={downloadCsv}
                        signature={signature}
                        onError={() => toast.custom({ title: 'Failed to download receipt CSV', type: 'error' })}
                    />
                    <DownloadReceiptItem
                        icon={<FileText size={16} />}
                        format={EReceiptDownloadFormat.Pdf}
                        label="PDF"
                        download={downloadPdf}
                        signature={signature}
                        onError={() => toast.custom({ title: 'Failed to download receipt PDF', type: 'error' })}
                    />
                </PopoverButton>
            )}
        </>
    );
}

// REVIEW(HOO-1701): a name beside the icon; `md` leaves a phone the icon alone, the name to screen readers.
const labelVariants = cva('', { variants: { labelled: { false: '', md: 'max-md:sr-only', true: '' } } });
