import { normalizeAnchorIdl } from '@entities/idl/model/normalize-anchor-idl';
import { PublicKey } from '@solana/web3.js';
import { render, screen } from '@testing-library/react';
import type { RootNode } from 'codama';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Account } from '@/app/providers/accounts';
import { Logger } from '@/app/shared/lib/logger';

import { CodamaAccountCard } from '../CodamaAccountCard';

const PROGRAM_ADDRESS = 'devi51mZmdwUJGU9hjN27vEz64Gps7uUefqxg27EAtH';

// A minimal legacy Anchor IDL converted to the Codama root node the card receives at runtime.
const legacyCounterIdl = {
    accounts: [
        {
            name: 'Counter',
            type: {
                fields: [{ name: 'count', type: 'u64' }],
                kind: 'struct',
            },
        },
    ],
    instructions: [],
    name: 'counter_program',
    version: '0.1.0',
};

const root = normalizeAnchorIdl(legacyCounterIdl, PROGRAM_ADDRESS) as RootNode;

function hexToBytes(hex: string): Uint8Array {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return bytes;
}

function counterAccountData(count: bigint): Uint8Array {
    const accountNode = (root as any).program.accounts.find((a: any) => a.name === 'counter');
    const discriminator = hexToBytes(accountNode.data.fields[0].defaultValue.data);
    const countBytes = new Uint8Array(8);
    new DataView(countBytes.buffer).setBigUint64(0, count, true);
    return new Uint8Array([...discriminator, ...countBytes]);
}

// Correct Counter discriminator with a truncated u64 body: identification matches the account, but the
// codec throws decoding the body, so decode reports an error (not a plain discriminator miss).
function counterUndecodableBody(): Uint8Array {
    const accountNode = (root as any).program.accounts.find((a: any) => a.name === 'counter');
    const discriminator = hexToBytes(accountNode.data.fields[0].defaultValue.data);
    return new Uint8Array([...discriminator, 0, 0, 0]);
}

function accountWith(raw: Uint8Array | undefined, lamports: number | undefined): Account {
    return {
        data: { raw },
        executable: false,
        lamports,
        owner: new PublicKey(PROGRAM_ADDRESS),
        pubkey: PublicKey.default,
    } as Account;
}

describe('CodamaAccountCard', () => {
    afterEach(() => vi.restoreAllMocks());

    it('should render the decoded rows and a program-qualified title', () => {
        render(<CodamaAccountCard account={accountWith(counterAccountData(42n), 1)} idls={[root]} />);

        expect(screen.getByText('42')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'CounterProgram: Counter' })).toBeInTheDocument();
        expect(
            screen.queryByText('Failed to decode account data according to the program interface'),
        ).not.toBeInTheDocument();
    });

    it('should render nothing when lamports is undefined', () => {
        const { container } = render(
            <CodamaAccountCard account={accountWith(counterAccountData(42n), undefined)} idls={[root]} />,
        );

        expect(container).toBeEmptyDOMElement();
    });

    it('should show the decode error when the account bytes match no account type', () => {
        const unmatched = new Uint8Array(48); // zeroed discriminator → no match

        render(<CodamaAccountCard account={accountWith(unmatched, 1)} idls={[root]} />);

        expect(
            screen.getByText('Failed to decode account data according to the program interface'),
        ).toBeInTheDocument();
    });

    it('should report a decode failure to Sentry when the body is undecodable', () => {
        const errorSpy = vi.spyOn(Logger, 'error').mockImplementation(() => {});

        render(<CodamaAccountCard account={accountWith(counterUndecodableBody(), 1)} idls={[root]} />);

        expect(
            screen.getByText('Failed to decode account data according to the program interface'),
        ).toBeInTheDocument();
        expect(errorSpy).toHaveBeenCalledTimes(1);
        expect(errorSpy).toHaveBeenCalledWith(expect.any(Error), expect.objectContaining({ sentry: 'always' }));
    });

    it('should fall through to the next IDL when an earlier one cannot decode the account', () => {
        const otherRoot = normalizeAnchorIdl(
            { accounts: [], instructions: [], name: 'other_program', version: '0.1.0' },
            PublicKey.unique().toBase58(),
        ) as RootNode;

        render(<CodamaAccountCard account={accountWith(counterAccountData(42n), 1)} idls={[otherRoot, root]} />);

        expect(screen.getByText('42')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'CounterProgram: Counter' })).toBeInTheDocument();
    });
});
