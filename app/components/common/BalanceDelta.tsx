import { SolBalance } from '@components/common/SolBalance';
import { toBigNumber } from '@entities/account';
import type { BigNumber } from 'bignumber.js';
import type BN from 'bn.js';

import { Badge } from '@/app/components/shared/ui/badge';

type DeltaValue = BigNumber | BN;

export function BalanceDelta({
    delta,
    isSol = false,
    unit,
}: {
    delta: DeltaValue;
    isSol?: boolean;
    /** A token's symbol after its amount. */
    unit?: string | undefined;
}) {
    const deltaValue = toBigNumber(delta);

    if (deltaValue.gt(0)) {
        return (
            <Badge ui="dashkit" variant="success" className="font-mono">
                <BalanceDeltaText delta={deltaValue} isSol={isSol} unit={unit} />
            </Badge>
        );
    } else if (deltaValue.lt(0)) {
        return (
            <Badge ui="dashkit" variant="warning" className="font-mono">
                <BalanceDeltaText delta={deltaValue} isSol={isSol} unit={unit} />
            </Badge>
        );
    }

    return (
        <Badge ui="dashkit" variant="default" className="bg-outer-space-800 font-mono text-outer-space-300">
            +0
        </Badge>
    );
}

export function BalanceDeltaText({
    delta,
    isSol = false,
    unit,
}: {
    delta: BigNumber;
    isSol?: boolean;
    unit?: string | undefined;
}) {
    const absValue = delta.abs();

    return (
        <>
            {delta.lt(0) ? '-' : '+'}
            {isSol ? <SolBalance lamports={BigInt(absValue.toString())} /> : absValue.toString()}
            {!isSol && unit && ` ${unit}`}
        </>
    );
}
