import { PublicKey } from '@solana/web3.js';
import { render, screen } from '@testing-library/react';

import { ProgramsAndAction } from '../ProgramsAndAction';

vi.mock('@providers/cluster', () => ({ useCluster: () => ({ cluster: 0, genesisHash: undefined }) }));
vi.mock('@utils/url', () => ({ useClusterPath: ({ pathname }: { pathname: string }) => pathname }));

const PROGRAMS = [{ programId: new PublicKey(new Uint8Array(32).fill(1)), programName: 'Jupiter' }];

describe('ProgramsAndAction', () => {
    it('should mark the programs, so that an answer can take their place', () => {
        const { container } = render(
            <ProgramsAndAction programs={PROGRAMS} action={<section aria-label="Explanation" />} />,
        );

        // The swap is CSS (`:has`), which jsdom does not apply; the marker it keys on is what can be checked here.
        // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- see above
        expect(container.querySelector('[data-programs]')).toHaveTextContent('Programs: Jupiter');
        expect(screen.getByRole('region', { name: 'Explanation' })).toBeInTheDocument();
    });

    it('should render no programs line for a transaction without programs', () => {
        render(<ProgramsAndAction programs={[]} action={<button type="button">Explain</button>} />);

        expect(screen.queryByText('Programs:', { exact: false })).toBeNull();
        expect(screen.getByRole('button', { name: 'Explain' })).toBeInTheDocument();
    });
});
