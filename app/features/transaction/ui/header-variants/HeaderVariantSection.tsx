'use client';

// REVIEW(HOO-1701): the design menu's switches of the header's review and its sample transactions; remove before the
// external PR.
import { useBuildClusterPath } from '@utils/url';
import { useAtom } from 'jotai';
import { usePathname, useRouter } from 'next/navigation';

import {
    type DesignMenuOption,
    DesignMenuOptions,
    DesignMenuSection,
    DesignMenuSwitch,
} from '@/app/shared/ui/design-menu';

import {
    balanceBlocksAtom,
    foldUnchangedAtom,
    hasExplorer2Card,
    headerCardAtom,
    headerMemoAtom,
    type HeaderVariant,
    headerVariantAtom,
    LAYOUTS,
    pixelLettersAtom,
    topStudyAtom,
    type WaveLook,
    waveLookAtom,
} from '../../model/header-variant';
import { SAMPLE_GROUPS } from '../../model/sample-transactions';

// A layout, or one of layout 13's by the number it was reviewed under: the menu lists the same layouts, under the same
// numbers a link names them by, and sets aside the rest.
type Layout = HeaderVariant | `${HeaderVariant}:${number}`;

const LAYOUT_OPTIONS: readonly DesignMenuOption<Layout>[] = LAYOUTS.map(layout => ({
    hidden: layout.hidden,
    label: String(layout.number),
    value: layout.study === undefined ? layout.variant : `${layout.variant}:${layout.study}`,
}));

const SAMPLE_OPTIONS = SAMPLE_GROUPS.map(({ title, samples }) => ({
    options: samples.map(({ name, signature }) => ({ label: name, value: signature })),
    title,
}));

const WAVE_OPTIONS: readonly DesignMenuOption<WaveLook>[] = [
    { label: 'Noise', value: 'noise' },
    { label: 'Wave', value: 'smooth' },
    { label: 'Pixels', value: 'pixels' },
];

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
    const [fold, setFold] = useAtom(foldUnchangedAtom);
    const [blocks, setBlocks] = useAtom(balanceBlocksAtom);
    const [letters, setLetters] = useAtom(pixelLettersAtom);
    const [wave, setWave] = useAtom(waveLookAtom);
    const router = useRouter();
    const buildPath = useBuildClusterPath();
    const shown = usePathname().split('/').at(2) ?? '';
    return (
        <>
            <DesignMenuSection title="Transaction header">
                <DesignMenuOptions<Layout>
                    layout="numbers"
                    options={LAYOUT_OPTIONS}
                    value={layout}
                    onChange={pickLayout}
                />
                {hasExplorer2Card(variant) && (
                    <DesignMenuSwitch label="Card" checked={card} onCheckedChange={setCard} />
                )}
                <DesignMenuSwitch label="Memo" checked={memo} onCheckedChange={setMemo} />
            </DesignMenuSection>
            <DesignMenuSection title="Explain it motion">
                <DesignMenuSwitch label="Letters fall as pixels" checked={letters} onCheckedChange={setLetters} />
                <DesignMenuOptions<WaveLook> options={WAVE_OPTIONS} value={wave} onChange={setWave} />
            </DesignMenuSection>
            <DesignMenuSection title="Balances">
                <DesignMenuSwitch label="Hide unchanged" checked={fold} onCheckedChange={setFold} />
                <DesignMenuSwitch label="Changes on top" checked={blocks} onCheckedChange={setBlocks} />
            </DesignMenuSection>
            {SAMPLE_OPTIONS.map(({ title, options }) => (
                <DesignMenuSection key={title} title={title}>
                    <DesignMenuOptions
                        layout="pairs"
                        options={options}
                        value={shown}
                        onChange={signature => router.push(buildPath(`/tx/${signature}`), { scroll: false })}
                    />
                </DesignMenuSection>
            ))}
        </>
    );
}
