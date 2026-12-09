export type TokenBalanceEntry = {
    accountIndex: number;
    mint: string;
    owner?: string | undefined;
    uiTokenAmount: { uiAmountString?: string | undefined };
};

export type TokenBalanceDelta = {
    accountIndex: number;
    mint: string;
    owner?: string | undefined;
    /** The balance after the transaction, as a UI amount. */
    balance: string;
    /** The signed change of the balance, as a UI amount. */
    delta: string;
};

/** The change of each token account between the two balance lists of a transaction, by account index. */
export function getTokenBalanceDeltas(
    preTokenBalances: readonly TokenBalanceEntry[],
    postTokenBalances: readonly TokenBalanceEntry[],
): TokenBalanceDelta[] {
    const preBalances = new Map(preTokenBalances.map(balance => [balance.accountIndex, balance]));
    const postBalances = new Map(postTokenBalances.map(balance => [balance.accountIndex, balance]));

    // An account closed in the transaction has no post balance. Its post balance is zero.
    for (const [accountIndex, { mint }] of preBalances) {
        if (!postBalances.has(accountIndex)) {
            postBalances.set(accountIndex, { accountIndex, mint, uiTokenAmount: { uiAmountString: '0' } });
        }
    }

    const deltas: TokenBalanceDelta[] = [];
    for (const { accountIndex, mint, owner, uiTokenAmount } of postBalances.values()) {
        const balance = uiTokenAmount.uiAmountString;
        if (!balance) continue;

        const preBalance = preBalances.get(accountIndex);
        if (!preBalance) {
            deltas.push({ accountIndex, balance, delta: balance, mint, owner });
            continue;
        }

        const preAmount = preBalance.uiTokenAmount.uiAmountString;
        if (!preAmount) continue;

        if (preBalance.mint !== mint) {
            deltas.push({ accountIndex, balance: '0', delta: `-${preAmount}`, mint: preBalance.mint, owner });
            deltas.push({ accountIndex, balance, delta: balance, mint, owner });
            continue;
        }
        deltas.push({ accountIndex, balance, delta: subtractDecimals(balance, preAmount), mint, owner });
    }

    return deltas.sort((a, b) => a.accountIndex - b.accountIndex);
}

/** `a - b` for two decimal strings, exact for any number of digits. */
function subtractDecimals(a: string, b: string): string {
    const scale = Math.max(fractionDigits(a), fractionDigits(b));
    return formatDecimal(toScaledInteger(a, scale) - toScaledInteger(b, scale), scale);
}

/** `value / 10^scale` as a decimal string with no trailing zero. Exact for any size, and signed. */
export function formatDecimal(value: bigint, scale: number): string {
    const digits = (value < 0n ? -value : value).toString().padStart(scale + 1, '0');
    const whole = digits.slice(0, digits.length - scale);
    let fraction = digits.slice(digits.length - scale);
    while (fraction.endsWith('0')) fraction = fraction.slice(0, -1);
    return `${value < 0n ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
}

function fractionDigits(decimal: string): number {
    const point = decimal.indexOf('.');
    return point === -1 ? 0 : decimal.length - point - 1;
}

function toScaledInteger(decimal: string, scale: number): bigint {
    const [whole = '0', fraction = ''] = decimal.split('.');
    return BigInt(`${whole}${fraction.padEnd(scale, '0')}`);
}
