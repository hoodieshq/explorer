'use client';

// REVIEW(HOO-1701): the design menu's switch between the header layouts; remove before the external PR.
import { useClusterPath } from '@utils/url';
import { useAtom } from 'jotai';
import { usePathname, useRouter } from 'next/navigation';

import {
    type DesignMenuOption,
    DesignMenuOptions,
    DesignMenuSection,
    DesignMenuSwitch,
} from '@/app/shared/ui/design-menu';

import {
    hasExplorer2Card,
    headerCardAtom,
    headerMemoAtom,
    type HeaderVariant,
    headerVariantAtom,
    LAYOUTS,
    topStudyAtom,
} from '../../model/header-variant';

// A transaction that landed, with a memo, and one that failed, both on mainnet.
const SAMPLES = {
    failed: '67BkFSVbZ27icB4PnEKxJ2LQjTXUwRCsW3xmggzuvK6MwsKmeCTcUUhrzZnqekLFnpHmMWjmdzjwFQ9FfonksHCf',
    success: '4zEvY79dYfsknCKNePDT8bPHi5Q2mRfV6euuF7Nt48tCP2ooxiJR46mCqhbgWxr2Dj1mDkLvhMiu5bKd4KcNCrQ6',
} as const;

type Sample = keyof typeof SAMPLES | 'other';

// A layout, or one of layout 13's by the number it was reviewed under: the menu lists the same layouts, under the same
// numbers, as the pill after the logo, and sets aside the rest.
type Layout = HeaderVariant | `${HeaderVariant}:${number}`;

const LAYOUT_OPTIONS: readonly DesignMenuOption<Layout>[] = LAYOUTS.map(layout => ({
    hidden: layout.hidden,
    label: `${layout.number}. ${layout.name}`,
    value: layout.study === undefined ? layout.variant : `${layout.variant}:${layout.study}`,
}));

const SAMPLE_OPTIONS = [
    { label: 'Success', value: 'success' },
    { label: 'Failed', value: 'failed' },
] as const satisfies readonly { label: string; value: Sample }[];

export function HeaderVariantSection() {
    const [variant, setVariant] = useAtom(headerVariantAtom);
    const [study, setStudy] = useAtom(topStudyAtom);
    const layout: Layout = variant === 'explorer2-study' ? `${variant}:${study}` : variant;
    const pickLayout = (value: Layout) => {
        const [picked, number] = value.split(':');
        setVariant(picked as HeaderVariant);
        if (number !== undefined) setStudy(Number(number));
    };
    const [card, setCard] = useAtom(headerCardAtom);
    const [memo, setMemo] = useAtom(headerMemoAtom);
    const router = useRouter();
    const pathname = usePathname();
    const successPath = useClusterPath({ pathname: `/tx/${SAMPLES.success}` });
    const failedPath = useClusterPath({ pathname: `/tx/${SAMPLES.failed}` });
    const sample: Sample = pathname.endsWith(SAMPLES.success)
        ? 'success'
        : pathname.endsWith(SAMPLES.failed)
          ? 'failed'
          : 'other';
    return (
        <>
            <DesignMenuSection title="Transaction header">
                <DesignMenuOptions<Layout>
                    layout="pairs"
                    options={LAYOUT_OPTIONS}
                    value={layout}
                    onChange={pickLayout}
                />
                {hasExplorer2Card(variant) && (
                    <DesignMenuSwitch label="Card" checked={card} onCheckedChange={setCard} />
                )}
                <DesignMenuSwitch label="Memo" checked={memo} onCheckedChange={setMemo} />
            </DesignMenuSection>
            <DesignMenuSection title="Transaction">
                <DesignMenuOptions<Sample>
                    layout="pairs"
                    options={SAMPLE_OPTIONS}
                    value={sample}
                    onChange={value => router.push(value === 'failed' ? failedPath : successPath)}
                />
            </DesignMenuSection>
        </>
    );
}
