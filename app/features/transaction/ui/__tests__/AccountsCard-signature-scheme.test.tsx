import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';

vi.mock('next/navigation');

import { MOCK_RAW_V2_ML_DSA_TX, MOCK_RAW_V2_TX } from '../__fixtures__/transaction';
import { accountsCardWithProviders } from '../__fixtures__/withTransactionProviders';

const FEE_PAYER_ROW = 0;
// Python: hashlib.sha256(bytes([7]) * 1312).hexdigest(), the public key of `createV2TransactionBytes`.
const ML_DSA_PUBLIC_KEY_SHA256 = '435a04f4eebae13d5f684ac705cb77009866b9fc0e4ddac53ad9f4677a450363';

describe('transaction::AccountsCard signature schemes', () => {
    test('should badge an ML-DSA-44 fee payer of a v2 transaction and show its typed signature on expand', async () => {
        render(accountsCardWithProviders(MOCK_RAW_V2_ML_DSA_TX));

        expect(await screen.findByText('ML-DSA-44')).toBeInTheDocument();

        await expandRow(FEE_PAYER_ROW);

        expect(await screen.findByText('Bump')).toBeInTheDocument();
        expect(screen.getByText('254')).toBeInTheDocument();
        expect(screen.getByText(ML_DSA_PUBLIC_KEY_SHA256)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '1,312 byte(s)' })).toBeInTheDocument();
        expect(screen.getByText('2,420 byte(s)')).toBeInTheDocument();
    });

    test('should badge an Ed25519 signer of a v2 transaction with no typed-signature rows', async () => {
        render(accountsCardWithProviders(MOCK_RAW_V2_TX));

        expect(await screen.findByText('Ed25519')).toBeInTheDocument();

        await expandRow(FEE_PAYER_ROW);

        expect(screen.queryByText('Bump')).not.toBeInTheDocument();
        expect(screen.queryByText('Signature Scheme')).not.toBeInTheDocument();
    });

    test('should show no scheme badge for a transaction without a raw v2 parse', async () => {
        render(accountsCardWithProviders());

        await screen.findAllByText('Signer', { exact: true });

        expect(screen.queryByText('Ed25519')).not.toBeInTheDocument();
        expect(screen.queryByText('ML-DSA-44')).not.toBeInTheDocument();
    });
});

async function expandRow(index: number) {
    const expand = screen.getAllByRole('button', { name: 'Expand account details' })[index];
    assert.isDefined(expand);
    await userEvent.click(expand);
}
