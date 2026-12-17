import { useCluster } from '@providers/cluster';
import type { TransactionSignature } from '@solana/web3.js';
import { Cluster, clusterName } from '@utils/cluster';
import { useCallback } from 'react';

import { formatUsdValue, PriceStatus, USD_FALLBACK, useTokenPrice } from '@/app/entities/token-price';
import { getReceiptAmount, getReceiptMint } from '@/app/entities/token-receipt';
import { Logger } from '@/app/shared/lib/logger';
import { NATIVE_MINT_ADDRESS } from '@/app/shared/model/token-program';

import { generateReceiptCsv } from '../lib/generate-receipt-csv';
import { generateReceiptPdf, loadPdfDeps } from '../lib/generate-receipt-pdf';
import type { FormattedReceipt } from '../types';

type Params = {
    receipt: FormattedReceipt;
    signature: TransactionSignature;
    transactionPath: string;
    /** The receipt page the PDF links to; the current page when it is the receipt page itself. */
    receiptPath?: string;
};

/** The CSV and PDF downloads of a receipt, priced in USD once the token price loads. */
export function useReceiptDownloads({ receipt, signature, transactionPath, receiptPath }: Params) {
    const { cluster } = useCluster();
    const priceResult = useTokenPrice(getReceiptMint(receipt) ?? NATIVE_MINT_ADDRESS);
    const isPriceLoading = priceResult?.status === PriceStatus.Loading;
    const amount = getReceiptAmount(receipt);
    const usdValue =
        priceResult?.price != undefined ? formatUsdValue(amount, priceResult.price, USD_FALLBACK) : undefined;

    const downloadCsv = useCallback(async () => {
        try {
            await generateReceiptCsv(receipt, signature, usdValue);
        } catch (error) {
            Logger.error(new Error('CSV generation failed', { cause: error }), {
                sentry: true,
                sentryExtras: { format: 'csv' },
            });
            throw error;
        }
    }, [receipt, signature, usdValue]);

    const downloadPdf = useCallback(async () => {
        try {
            const deps = await loadPdfDeps(error => Logger.error(error, { sentry: true }));
            await generateReceiptPdf(deps, receipt, {
                clusterLabel: clusterName(cluster),
                receiptUrl: receiptPath === undefined ? window.location.href : window.location.origin + receiptPath,
                signature,
                transactionUrl: window.location.origin + transactionPath,
                usdUnavailableNote:
                    cluster === Cluster.Mainnet ? undefined : 'USD conversion is only available on Mainnet',
                usdValue,
            });
        } catch (error) {
            Logger.error(new Error('PDF generation failed', { cause: error }), {
                sentry: true,
                sentryExtras: { format: 'pdf' },
            });
            throw error;
        }
    }, [receipt, signature, transactionPath, receiptPath, usdValue, cluster]);

    return { downloadCsv, downloadPdf, isPriceLoading };
}
