// REVIEW(HOO-1701): the facts of the explorer2 and middle header layouts; remove with the losing variants.
import { Address } from '@components/common/Address';
import { Signature } from '@components/common/Signature';
import { Slot } from '@components/common/Slot';
import { SolBalance } from '@components/common/SolBalance';
import { Badge } from '@components/shared/ui/badge';
import { Timestamp } from '@components/shared/ui/timestamp';
import type { PublicKey } from '@solana/web3.js';
import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { Card } from '@/app/shared/ui/Card';

import { MemoLines } from '../HeaderMemos';

export type HeaderFactsData = {
    signature: string;
    slot: number | undefined;
    blockTime: number | undefined;
    fee: number | undefined;
    failed: boolean;
    /** The top-level memos, the same ones the account history shows. */
    memos: string[];
    /** REVIEW(HOO-1701): who signed it and, for a transfer to one account, to whom, as explorer2's card says them. */
    from?: PublicKey | undefined;
    to?: PublicKey | undefined;
    /** REVIEW(HOO-1701): how many instructions it has, for layout 13's failure line. */
    instructionCount?: number | undefined;
};

/**
 * The signature, time, fee and slot in cells parted by hairlines, laid out by `factsVariants`. The memos, when there
 * are any, close the block in a row of their own. `sheet` sits at the foot of a framed header and draws only the line
 * above it; `box` is a block of its own, framed and rounded as the page's cards. `column` is a card with the Summary
 * card's fill, padding and labels, every fact a row of it with the label beside the value. `card` fills a card of its
 * own, edge to edge. With `withFee` off the fee is left to Transaction details, and the others share its room.
 */
export function HeaderFacts({
    facts,
    frame,
    withFee = true,
}: {
    facts: HeaderFactsData;
    frame: 'sheet' | 'box' | 'side' | 'column' | 'card';
    withFee?: boolean;
}) {
    const { signature, slot, blockTime, fee, memos, from, to } = facts;
    const parties = from && to ? 'both' : from || to ? 'one' : 'none';
    const list = (
        <ul className={factsVariants({ fee: withFee, frame, memo: memos.length > 0, parties })}>
            {/* The split card's labels follow the Summary card, which names this field Signature. */}
            <Fact label={frame === 'column' ? 'Signature' : 'Transaction'} area="sig" frame={frame}>
                <Signature signature={signature} alignItems="start" noTruncate />
            </Fact>
            <Fact label="Time" area="time" frame={frame}>
                {blockTime === undefined ? 'Unavailable' : <Timestamp unixTimestamp={blockTime} />}
            </Fact>
            {withFee && (
                <Fact label="Fee" area="fee" frame={frame}>
                    {fee === undefined ? '—' : <SolBalance lamports={fee} />}
                </Fact>
            )}
            <Fact label="Slot" area="slot" frame={frame}>
                {slot === undefined ? '—' : <Slot slot={slot} link />}
            </Fact>
            {from && (
                <Fact label="From" area="from" frame={frame}>
                    <Address pubkey={from} link />
                </Fact>
            )}
            {to && (
                <Fact label="To" area={from ? 'to' : 'from'} frame={frame}>
                    <Address pubkey={to} link />
                </Fact>
            )}
            {memos.length > 0 && (
                <Fact label={memos.length === 1 ? 'Memo' : 'Memos'} area="memo" frame={frame}>
                    <MemoLines memos={memos} />
                </Fact>
            )}
        </ul>
    );
    if (frame !== 'column') return list;
    return (
        <Card ui="dashkit" marginBottom="none">
            {list}
        </Card>
    );
}

/**
 * How the transaction ended. `large` makes the badge half as big again, a little less on a phone: a dashkit badge
 * sizes itself from the font around it, so the wrapper sets that font. `control` matches the buttons beside it.
 */
export function StatusTag({
    failed,
    size = 'default',
    settled,
    tone = 'soft',
}: {
    failed: boolean;
    size?: 'default' | 'large' | 'control';
    /** `solid` fills the control badge, so it holds on a coloured ground such as layout 10's hero. */
    tone?: 'soft' | 'solid';
    /** How settled it is, after the status in a lighter weight, as explorer2 Pro says it: "Success, finalized". */
    settled?: string;
}) {
    const label = failed ? 'Error' : 'Success';
    // A failure is red, the colour the page writes failures in. The soft tone has no red, so an Error badge takes the
    // original tone's danger, unless it is solid.
    const variant = failed ? 'danger' : 'success';
    if (size === 'control') {
        return (
            <Badge size="control" tone={failed && tone === 'soft' ? 'original' : tone} variant={variant}>
                {/* One piece, so the badge's gap does not open before the comma. */}
                <span>
                    {label}
                    {settled && <span className="font-normal">, {settled}</span>}
                </span>
            </Badge>
        );
    }
    return (
        <span className={statusSizeVariants({ size })}>
            <Badge ui="dashkit" tone={failed ? 'original' : 'soft'} variant={variant}>
                {label}
            </Badge>
        </span>
    );
}

const statusSizeVariants = cva('inline-flex', {
    variants: { size: { default: '', large: 'text-[1.25rem] md:text-[1.5rem]' } },
});

type Area = 'sig' | 'time' | 'fee' | 'slot' | 'memo' | 'from' | 'to';

function Fact({
    label,
    area,
    frame,
    children,
}: {
    label: string;
    area: Area;
    frame: 'sheet' | 'box' | 'side' | 'column' | 'card';
    children: ReactNode;
}) {
    const summary = frame === 'column';
    const inline = summary;
    return (
        <li className={factVariants({ area, frame, inline })}>
            <span className={factLabelVariants({ inline, summary })}>{label}</span>
            <span className={factValueVariants({ area })}>{children}</span>
        </li>
    );
}

// A phone gives the signature and the time a row each; from `sm` the time, fee and slot share a row; from `md` all
// four do. From `lg`, `side` hands every fact to the sheet's grid, which places them; `column` keeps every fact a row
// at every width, inside the Card that frames it.
const factsVariants = cva('m-0 grid list-none border-solid border-outer-space-800 p-0', {
    compoundVariants: [
        {
            class: [
                "[grid-template-areas:'sig_sig'_'time_time'_'fee_slot'] grid-cols-2",
                "sm:[grid-template-areas:'sig_sig_sig'_'time_fee_slot'] sm:grid-cols-3",
                "md:[grid-template-areas:'sig_time_fee_slot'] md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]",
            ].join(' '),
            fee: true,
            frame: ['box', 'sheet', 'side', 'card'],
            memo: false,
        },
        {
            class: [
                "[grid-template-areas:'sig_sig'_'time_time'_'fee_slot'_'memo_memo'] grid-cols-2",
                "sm:[grid-template-areas:'sig_sig_sig'_'time_fee_slot'_'memo_memo_memo'] sm:grid-cols-3",
                "md:[grid-template-areas:'sig_time_fee_slot'_'memo_memo_memo_memo']",
                'md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]',
            ].join(' '),
            fee: true,
            frame: ['box', 'sheet', 'side', 'card'],
            memo: true,
        },
        // With no fee the time and the slot share a row under the signature, and from `md` all three do. Who signed it
        // and to whom take a row under them, the signature running down beside both rows.
        {
            class: 'grid-cols-2 md:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))]',
            fee: false,
            frame: 'card',
        },
        {
            class: "[grid-template-areas:'sig_sig'_'time_slot'] md:[grid-template-areas:'sig_time_slot']",
            fee: false,
            frame: 'card',
            parties: 'none',
        },
        {
            class: [
                "[grid-template-areas:'sig_sig'_'time_slot'_'from_from']",
                "md:[grid-template-areas:'sig_time_slot'_'sig_from_from']",
            ].join(' '),
            fee: false,
            frame: 'card',
            parties: 'one',
        },
        {
            class: [
                "[grid-template-areas:'sig_sig'_'time_slot'_'from_to']",
                "md:[grid-template-areas:'sig_time_slot'_'sig_from_to']",
            ].join(' '),
            fee: false,
            frame: 'card',
            parties: 'both',
        },
    ],
    variants: {
        fee: { false: '', true: '' },
        frame: {
            box: 'rounded-lg border',
            card: 'border-0',
            column: "grid-cols-1 border-0 [grid-template-areas:'sig'_'time'_'fee'_'slot']",
            sheet: 'border-0 border-t',
            // From `lg` the cells join the sheet's own grid, which places them by their area names.
            side: 'border-0 border-t [grid-area:facts] lg:contents',
        },
        memo: { false: '', true: '' },
        parties: { both: '', none: '', one: '' },
    },
});

const factValueVariants = cva('min-w-0 text-sm text-white', {
    variants: {
        area: {
            // Top-aligned pieces keep the line at 20px: on the baseline the mono figures push it to 21px, and the slot's
            // cell would stand 1px taller than the memo's beside it.
            fee: 'break-all [&_*]:align-top',
            from: '',
            memo: '',
            sig: 'break-all',
            slot: 'break-all [&_*]:align-top',
            time: 'break-all',
            to: '',
        },
    },
});

// `summary` is the Summary card's label: sentence case, the size of the value, beside it (`inline`) in a column
// narrower than the Summary's, as wide as its longest label, Signature.
const factLabelVariants = cva('text-outer-space-300', {
    variants: {
        inline: { false: '', true: 'w-16 shrink-0' },
        summary: {
            false: 'text-xs uppercase',
            true: 'text-sm leading-5',
        },
    },
});

// Each cell draws the hairline to the cell above it or, in the row, to its left; the frame draws the outer edge. In the
// side column every cell draws the column's left edge, and every cell under the first the line above it. A `column`
// card's cells are the Summary card's rows: its padding, and the line above every row under the first.
const factVariants = cva('flex min-w-0 border-0 border-solid border-outer-space-800', {
    compoundVariants: [
        { area: 'fee', class: 'border-t sm:border-l md:border-t-0', frame: ['box', 'sheet', 'side', 'card'] },
        { area: 'memo', class: 'border-t', frame: ['box', 'sheet', 'side', 'card'] },
        { area: 'slot', class: 'border-l border-t md:border-t-0', frame: ['box', 'sheet', 'side', 'card'] },
        { area: 'time', class: 'border-t md:border-l md:border-t-0', frame: ['box', 'sheet', 'side', 'card'] },
        { area: 'from', class: 'border-t md:border-l', frame: 'card' },
        { area: 'to', class: 'border-l border-t', frame: 'card' },
        { area: 'sig', class: 'lg:border-l', frame: 'side' },
        { area: ['time', 'fee', 'slot'], class: 'lg:border-l lg:border-t', frame: 'side' },
        { area: ['time', 'fee', 'slot', 'memo'], class: 'border-t border-outer-space-850', frame: 'column' },
    ],
    variants: {
        area: {
            fee: '[grid-area:fee]',
            from: '[grid-area:from]',
            memo: '[grid-area:memo]',
            sig: '[grid-area:sig]',
            slot: '[grid-area:slot]',
            time: '[grid-area:time]',
            to: '[grid-area:to]',
        },
        frame: {
            box: 'p-4 md:px-6',
            card: 'p-4 md:px-6',
            column: 'px-3 py-2.5',
            sheet: 'p-4 md:px-6',
            side: 'p-4 md:px-6',
        },
        // The label beside the value, as in a Summary row. Top, not baseline: a wrapped value such as the time is a
        // flex box whose baseline is its last line, and both sides share a 20px line, so their first lines match.
        inline: { false: 'flex-col gap-1', true: 'flex-row items-start gap-6' },
    },
});
