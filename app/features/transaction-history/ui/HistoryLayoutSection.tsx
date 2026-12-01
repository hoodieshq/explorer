'use client';

import { useAtom } from 'jotai';

import { DesignMenuOptions, DesignMenuSection } from '@/app/shared/ui/design-menu';

import { memoPlacementAtom } from '../model/memo-placement';

// REVIEW(HOO-3039): the design menu's section for this task; remove with the menu before the external PR.

/** Design menu section: the Memo column, or the memo under the standard time component. */
export function HistoryLayoutSection() {
    const [placement, setPlacement] = useAtom(memoPlacementAtom);
    return (
        <DesignMenuSection title="History memo">
            <DesignMenuOptions
                options={[
                    { label: 'Column', value: 'column' },
                    { label: 'Under time', value: 'time' },
                ]}
                value={placement}
                onChange={setPlacement}
            />
        </DesignMenuSection>
    );
}
