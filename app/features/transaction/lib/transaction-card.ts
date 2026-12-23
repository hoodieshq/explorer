// REVIEW(HOO-1701): what the explorer2 Pro layouts' transaction card says; remove with those layouts if they lose.
import { displayTimestampUtc } from '@utils/date';
import { lamportsToSolString } from '@utils/index';

import type { BalanceChange, InvokedProgram, OutcomeSummary } from './outcome-summary';

type ShownOutcome = Exclude<OutcomeSummary, { kind: 'unknown' }>;

export type TransactionCardContent = {
    /** Two short lines, top left: what it did, then to whom or on which program. */
    label: [string, string | undefined];
    /** The large figure: an amount, set with its unit, or a word. */
    figure: { kind: 'amount'; change: BalanceChange } | { kind: 'word'; text: string };
    /** One quiet line under the figure. */
    sub: { kind: 'amount'; prefix: string; change: BalanceChange } | { kind: 'text'; text: string } | undefined;
    failed: boolean;
    /** The first program it called, as "on Jupiter": the story card (layout 8) gives it a line of its own. */
    where: string | undefined;
    /** The one account a transfer went to, which the card links where it names it. */
    recipient?: string | undefined;
};

/**
 * explorer2's card, told from the outcome. A transfer, a swap or a deposit leads with the amount that moved (a swap
 * with what arrived, then what it cost). A failure leads with the word and says where it stopped.
 */
export function getTransactionCardContent({
    outcome,
    programs,
    instructionCount,
}: {
    outcome: ShownOutcome;
    programs: InvokedProgram[];
    instructionCount: number;
}): TransactionCardContent {
    const where = programs[0]
        ? `on ${programs[0].programName ?? shortAddress(programs[0].programId.toBase58())}`
        : undefined;
    return { ...describeOutcome(outcome, where, instructionCount), where };
}

function describeOutcome(
    outcome: ShownOutcome,
    where: string | undefined,
    instructionCount: number,
): Omit<TransactionCardContent, 'where'> {
    if (outcome.kind === 'failed') {
        const steps = Math.max(1, instructionCount);
        const index = 'index' in outcome.cause ? outcome.cause.index : undefined;
        return {
            failed: true,
            figure: { kind: 'word', text: outcome.attempt ? `${outcome.attempt} failed` : 'Failed' },
            label: ['Transaction', where],
            sub: {
                kind: 'text',
                text:
                    index === undefined
                        ? 'Nothing moved.'
                        : `Stopped at instruction ${index + 1} of ${steps}. Nothing moved.`,
            },
        };
    }
    const base = { failed: false };
    switch (outcome.kind) {
        case 'sent':
            return {
                ...base,
                figure: { change: outcome.paid, kind: 'amount' },
                label: ['Sent', recipientLine(outcome.recipient) ?? where],
                recipient: outcome.recipient?.kind === 'account' ? outcome.recipient.address.toBase58() : undefined,
                sub: undefined,
            };
        case 'received':
            return { ...base, ...leadWith(outcome.received, 'and '), label: ['Received', where] };
        case 'deposited':
            return { ...base, ...leadWith(outcome.paid, 'and '), label: ['Deposited', where] };
        case 'swapped': {
            const [arrived] = outcome.received;
            const [left] = outcome.paid;
            return {
                ...base,
                figure: arrived ? { change: arrived, kind: 'amount' } : { kind: 'word', text: '0' },
                label: ['Swapped', where],
                sub: left ? { change: left, kind: 'amount', prefix: 'for ' } : undefined,
            };
        }
        case 'bought':
        case 'sold':
            return {
                ...base,
                figure: { change: outcome.price, kind: 'amount' },
                label: [outcome.kind === 'bought' ? 'Bought' : 'Sold', where],
                sub: { change: outcome.item, kind: 'amount', prefix: '' },
            };
        case 'signed':
            return {
                ...base,
                figure: { kind: 'word', text: '0' },
                label: ['Signed', where],
                sub: { kind: 'text', text: 'The signer paid only the fee.' },
            };
    }
}

/** A line on the back of the card: its name, its value, the whole value to copy, and the page it opens. */
export type CardDetailRow = { label: string; value: string; copy?: string; mono?: boolean; href?: string };

/**
 * The back of explorer2's card, as a receipt: the signature, who signed it and, for a transfer to one account, to whom;
 * then the fee, the slot, the time, the programs and the status. A row leaves out what the transaction does not say.
 */
export function getCardDetails({
    outcome,
    signature,
    signer,
    fee,
    slot,
    blockTime,
    programs,
}: {
    outcome: ShownOutcome;
    signature: string;
    signer: string | undefined;
    fee: number | undefined;
    slot: number | undefined;
    blockTime: number | undefined;
    programs: InvokedProgram[];
}): CardDetailRow[] {
    const to = outcome.kind === 'sent' && outcome.recipient?.kind === 'account' ? outcome.recipient.address : undefined;
    const names = programs.map(program => program.programName ?? shortAddress(program.programId.toBase58()));
    const rows: (CardDetailRow | undefined)[] = [
        { copy: signature, label: 'Signature', mono: true, value: shortAddress(signature) },
        signer && { copy: signer, href: `/address/${signer}`, label: 'From', mono: true, value: shortAddress(signer) },
        to && {
            copy: to.toBase58(),
            href: `/address/${to.toBase58()}`,
            label: 'To',
            mono: true,
            value: shortAddress(to.toBase58()),
        },
        fee !== undefined && { copy: lamportsToSolString(fee), label: 'Fee', value: `${lamportsToSolString(fee)} SOL` },
        slot !== undefined && {
            copy: String(slot),
            href: `/block/${slot}`,
            label: 'Slot',
            value: slot.toLocaleString('en-US'),
        },
        blockTime !== undefined && {
            copy: new Date(blockTime * 1000).toISOString(),
            label: 'Time',
            value: displayTimestampUtc(blockTime * 1000, true),
        },
        names.length > 0 && { label: names.length > 1 ? 'Programs' : 'Program', value: names.join(', ') },
        { label: 'Status', value: outcome.kind === 'failed' ? 'Failed' : 'Success' },
    ].map(row => row || undefined);
    return rows.filter((row): row is CardDetailRow => row !== undefined);
}

export function shortAddress(address: string): string {
    return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

function recipientLine(recipient: Extract<ShownOutcome, { kind: 'sent' }>['recipient']): string | undefined {
    if (recipient?.kind === 'account') return `to ${shortAddress(recipient.address.toBase58())}`;
    if (recipient?.kind === 'accounts') return `to ${recipient.addresses.length} accounts`;
    return undefined;
}

function leadWith(changes: BalanceChange[], prefix: string): Pick<TransactionCardContent, 'figure' | 'sub'> {
    const [first, second] = changes;
    return {
        figure: first ? { change: first, kind: 'amount' } : { kind: 'word', text: '0' },
        sub: second ? { change: second, kind: 'amount', prefix } : undefined,
    };
}
