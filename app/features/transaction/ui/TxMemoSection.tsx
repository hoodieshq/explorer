'use client';

import { useAtom } from 'jotai';

import { DesignMenuOptions, DesignMenuSection } from '@/app/shared/ui/design-menu';

import { txMemoPlacementAtom } from '../model/memo-placement';

// REVIEW(HOO-3039): the design menu's section for this task; remove with the menu before the external PR.

/** Design menu section: the memo as a Summary row, or in a card of its own under Summary. */
export function TxMemoSection() {
    const [placement, setPlacement] = useAtom(txMemoPlacementAtom);
    return (
        <DesignMenuSection title="Transaction memo">
            <DesignMenuOptions
                options={[
                    { label: 'In Summary', value: 'summary' },
                    { label: 'Own card', value: 'card' },
                ]}
                value={placement}
                onChange={setPlacement}
            />
        </DesignMenuSection>
    );
}
