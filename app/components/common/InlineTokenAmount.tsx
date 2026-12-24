import { formatUiAmount } from '@entities/token-amount';
import { getAmountMultiplier, useScaledUiAmountMultiplier } from '@providers/accounts/tokens';
import { PublicKey } from '@solana/web3.js';
import type { BigNumber } from 'bignumber.js';

import { FailedSentenceAddress } from './FailedSentenceAddress';
import { InlineAddress } from './InlineAddress';

type Props = {
    mint: string;
    /** Applies the scaled UI amount multiplier of the mint, which is `undefined` while it is not known. */
    toAmount: (multiplier: string | undefined) => BigNumber.Value;
    isInFailure?: boolean;
};

/** A token amount in a sentence, then its token. */
export function InlineTokenAmount({ mint, toAmount, isInFailure = false }: Props) {
    const multiplier = getAmountMultiplier(useScaledUiAmountMultiplier(mint));
    const TokenAddress = isInFailure ? FailedSentenceAddress : InlineAddress;

    return (
        <>
            <span className="font-mono">{formatUiAmount(toAmount(multiplier))}</span>{' '}
            <TokenAddress pubkey={new PublicKey(mint)} link fetchTokenLabelInfo />
        </>
    );
}
