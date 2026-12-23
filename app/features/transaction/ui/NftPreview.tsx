import { useDasImage } from '@entities/digital-asset';
import { useClusterPath } from '@utils/url';
import Link from 'next/link';
import React from 'react';

import { getProxiedUri } from '@/app/shared/lib/metadata-proxy';

/**
 * The picture of the NFT a transaction bought or sold, beside the title: a square as tall as the title's line and the
 * line under it, 36 + 4 + 28px, 48 + 4 + 28px from `sm`. Its side is fixed, not read from the row: a side that follows
 * the row's height narrows the title, which wraps and grows the row again. It shows only once the picture is known
 * and loads, so a token with none, or a dead link, leaves the title as it was.
 */
export function NftPreview({ mint }: { mint: string }) {
    const image = useDasImage(mint);
    const path = useClusterPath({ pathname: `/address/${mint}` });
    const [failed, setFailed] = React.useState(false);
    if (!image || failed) return undefined;

    return (
        <Link
            href={path}
            aria-label="The NFT's page"
            className="relative block h-[68px] w-[68px] shrink-0 overflow-hidden rounded-lg border border-solid border-outer-space-800 sm:h-20 sm:w-20"
            data-testid="nft-preview"
        >
            {/* The author's own file, of any size and host: `next/image` needs both known ahead. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src={getProxiedUri(image)}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                onError={() => setFailed(true)}
            />
        </Link>
    );
}
