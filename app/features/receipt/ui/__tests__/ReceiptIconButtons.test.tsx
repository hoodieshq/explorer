import { useTransactionDetails } from '@providers/transactions';
import { render, screen } from '@testing-library/react';

import { useReceiptResult } from '../../model/use-receipt-result';
import { ReceiptIconButtons } from '../ReceiptIconButtons';

vi.mock('@providers/transactions', () => ({ useTransactionDetails: vi.fn() }));
vi.mock('@utils/url', () => ({ useClusterPath: ({ pathname }: { pathname: string }) => pathname }));
vi.mock('@/app/shared/lib/analytics', async importOriginal => ({
    ...(await importOriginal<typeof import('@/app/shared/lib/analytics')>()),
    receiptAnalytics: { trackButtonClicked: vi.fn(), trackDownload: vi.fn() },
}));
vi.mock('../../env', () => ({ isReceiptEnabled: true }));
vi.mock('../../model/use-receipt-result', () => ({ useReceiptResult: vi.fn() }));
vi.mock('../../model/use-receipt-downloads', () => ({
    useReceiptDownloads: () => ({ downloadCsv: vi.fn(), downloadPdf: vi.fn(), isPriceLoading: false }),
}));
vi.mock('@/app/components/shared/ui/sonner/use-toast', () => ({ useToast: () => ({ custom: vi.fn() }) }));

const SIGNATURE = '4LXpF3MCdp69iFmD27Sn812UNpqFPHM4qXH7Y12E964p9GHXvwMe1XEmyasogVT2N4XEctdQQLf1sHY6Gvsa5sFX';

describe('ReceiptIconButtons', () => {
    beforeEach(() => {
        vi.mocked(useTransactionDetails).mockReturnValue(undefined);
    });

    it('should offer to open and to download the receipt of a transaction that has one', () => {
        vi.mocked(useReceiptResult).mockReturnValue({
            data: { kind: 'ok', receipt: {} },
        } as unknown as ReturnType<typeof useReceiptResult>);
        render(<ReceiptIconButtons signature={SIGNATURE} />);

        expect(screen.getByRole('link', { name: 'View receipt' })).toHaveAttribute('href', `/tx/${SIGNATURE}`);
        expect(screen.getByRole('button', { name: 'Download receipt' })).toBeInTheDocument();
    });

    it('should render nothing for a transaction without a receipt', () => {
        vi.mocked(useReceiptResult).mockReturnValue({
            data: { kind: 'unavailable', reason: 'no-transfers' },
        } as unknown as ReturnType<typeof useReceiptResult>);
        render(<ReceiptIconButtons signature={SIGNATURE} />);

        expect(screen.queryByRole('link', { name: 'View receipt' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Download receipt' })).toBeNull();
    });
});
