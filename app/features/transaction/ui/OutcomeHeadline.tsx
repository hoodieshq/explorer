import { Address } from '@components/common/Address';
import { Tooltip, TooltipContent, TooltipTrigger } from '@components/shared/ui/tooltip';
import { useTokenInfos } from '@entities/token-info';
import { useCluster } from '@providers/cluster';
import type { PublicKey } from '@solana/web3.js';
import { LAMPORTS_PER_SOL } from '@utils/index';
import { programLabel } from '@utils/tx';
import { useClusterPath } from '@utils/url';
import { cva } from 'class-variance-authority';
import Link from 'next/link';
import React from 'react';

import { getAmountMultiplier, useScaledUiAmountMultiplier } from '@/app/providers/accounts/tokens';

import { isNft } from '../lib/balance-change';
import {
    type BalanceChange,
    type FailureCause,
    formatOutcomeAmount,
    getFlows,
    type InvokedProgram,
    type KnownAction,
    type OutcomeSummary,
    type Recipient,
} from '../lib/outcome-summary';
import { shortAddress } from '../lib/transaction-card';

type ShownOutcome = Exclude<OutcomeSummary, { kind: 'unknown' }>;

/**
 * The page title: a verb, the amounts of the signer and, for a transfer to one account, its recipient. `plain` sets
 * the addresses and tokens in it in the sentence's face and ink, still links, marked by a 1px underline. With `parties`
 * `apart` a transfer's title leaves its recipient to `SentParties`.
 */
export function OutcomeHeadline({
    outcome,
    plain = false,
    parties = 'title',
}: {
    outcome: ShownOutcome;
    plain?: boolean;
    parties?: 'title' | 'apart';
}) {
    // A headline inside an `InkAddresses` keeps its addresses in the ink around it too.
    const inherited = React.useContext(PlainAddresses);
    return (
        <PlainAddresses.Provider value={plain || inherited}>
            <HeadlineWords outcome={outcome} parties={parties} />
        </PlainAddresses.Provider>
    );
}

/**
 * REVIEW(HOO-1701): sets every address of the headlines and lines inside it in the ink around them, not the page's link
 * green, for a coloured ground (layout 8's tinted head).
 */
export function InkAddresses({ children }: { children: React.ReactNode }) {
    return <PlainAddresses.Provider value>{children}</PlainAddresses.Provider>;
}

/**
 * Whom a transfer went from and to: an account by its address, or how many accounts, a link to the section that lists
 * their balance changes (the accounts' for SOL, the tokens' for a token). With no recipient it says only the sender.
 */
export function SentParties({
    outcome,
    plain = false,
}: {
    outcome: Extract<ShownOutcome, { kind: 'sent' }>;
    /** REVIEW(HOO-1701): the addresses in the line's own ink, as `OutcomeHeadline`'s `plain` sets them on a fill. */
    plain?: boolean;
}) {
    const inherited = React.useContext(PlainAddresses);
    const section = outcome.paid.kind === 'sol' ? ACCOUNTS_SECTION : TOKENS_SECTION;
    return (
        <PlainAddresses.Provider value={plain || inherited}>
            from{NBSP}
            <Party party={outcome.sender} section={section} />
            {outcome.recipient && (
                <>
                    {` to${NBSP}`}
                    <Party party={outcome.recipient} section={section} />
                </>
            )}
        </PlainAddresses.Provider>
    );
}

function Party({ party, section }: { party: Recipient; section: string }) {
    if (party.kind === 'account') return <AddressLink address={party.address.toBase58()} />;
    return (
        <AccountsLink addresses={party.addresses} section={section}>
            {`${party.addresses.length} accounts`}
        </AccountsLink>
    );
}

/**
 * A count of accounts: a hover or the keyboard's focus lists them, a click goes to the section with their balance
 * changes.
 */
function AccountsLink({
    addresses,
    section,
    children,
}: {
    addresses: PublicKey[];
    section: string;
    children: React.ReactNode;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <a href={`#${section}`} onClick={event => goToSection(event, section)}>
                    {children}
                </a>
            </TooltipTrigger>
            {/* The label stands in for the copy of the list a tooltip keeps for screen readers, whose links and buttons
                the Tab key would stop at unseen. */}
            <TooltipContent
                aria-label={addresses.map(address => address.toBase58()).join(', ')}
                // Under the words and close to them, from their left edge, as the navbar's cluster dropdown opens.
                look="menu"
                side="bottom"
                align="start"
                sideOffset={4}
                collisionPadding={16}
            >
                <ul className="m-0 flex max-h-60 list-none flex-col gap-0.5 overflow-y-auto p-0">
                    {addresses.map(address => (
                        <li key={address.toBase58()} className="px-3 py-1.5">
                            {/* Shortened by its fallback, not to the room it has: an address cut to its room opens a
                                tooltip of its own, which would close this one. */}
                            <Address
                                pubkey={address}
                                fallbackText={shortAddress(address.toBase58())}
                                link
                                noNicknameEditing
                            />
                        </li>
                    ))}
                </ul>
            </TooltipContent>
        </Tooltip>
    );
}

const ACCOUNTS_SECTION = 'accounts';
const TOKENS_SECTION = 'tokens';

function HeadlineWords({ outcome, parties }: { outcome: ShownOutcome; parties: 'title' | 'apart' }) {
    if (outcome.kind !== 'failed' && outcome.action) return <ActionWords action={outcome.action} />;
    switch (outcome.kind) {
        case 'failed':
            return <>{outcome.attempt ?? 'Transaction'} failed</>;
        case 'swapped':
            return (
                <>
                    Swapped <AmountList changes={outcome.paid} /> for <AmountList changes={outcome.received} />
                </>
            );
        case 'bought':
            return (
                <>
                    Bought <TokenLabel mint={outcome.item.mint} preferName /> for <Amount change={outcome.price} />
                </>
            );
        case 'sold':
            return (
                <>
                    Sold <TokenLabel mint={outcome.item.mint} preferName /> for <Amount change={outcome.price} />
                </>
            );
        case 'deposited':
            return (
                <>
                    Deposited <AmountList changes={outcome.paid} />
                </>
            );
        case 'sent':
            return (
                <>
                    Sent <Amount change={outcome.paid} />
                    {parties === 'title' &&
                        outcome.recipient?.kind === 'accounts' &&
                        ` to ${outcome.recipient.addresses.length} accounts`}
                    {parties === 'title' && outcome.recipient?.kind === 'account' && (
                        <>
                            {` to${NBSP}`}
                            <AddressLink address={outcome.recipient.address.toBase58()} />
                        </>
                    )}
                </>
            );
        case 'received':
            return (
                <>
                    Received <AmountList changes={outcome.received} />
                </>
            );
        case 'signed':
            return <>Signed a transaction</>;
    }
}

/** An action the Explorer names itself: "Staked 1 SOL for 0.9 JitoSOL", "Upgraded a program". */
function ActionWords({ action: { words, amounts, price, tail } }: { action: KnownAction }) {
    return (
        <>
            {words}
            {amounts.length > 0 && ' '}
            <AssetList changes={amounts} />
            {price.length > 0 && ' for '}
            <AssetList changes={price} />
            {tail !== undefined && ` ${tail}`}
        </>
    );
}

/** Amounts, with an NFT among them by its name: "1 Mad Lad #1" would read as a count. */
function AssetList({ changes }: { changes: BalanceChange[] }) {
    return changes.map((change, index) => (
        <React.Fragment key={change.kind === 'sol' ? 'sol' : change.mint}>
            {listSeparator(index, changes.length)}
            {isNft(change) ? <TokenLabel mint={change.mint} preferName /> : <Amount change={change} />}
        </React.Fragment>
    ));
}

/**
 * The line under the title: why the transaction failed; what the signer paid or got, when the title names the action
 * without its amounts; or, when the signer paid only the fee, whose tokens changed instead.
 */
export function OutcomeDetail({ outcome }: { outcome: ShownOutcome }) {
    if (outcome.kind === 'failed') {
        return (
            <div className="text-lg text-red-400">
                <FailureSentence cause={outcome.cause} /> Only the fee was charged
            </div>
        );
    }
    if (outcome.kind === 'signed') {
        if (outcome.tokenHolders.length === 0 && outcome.tip === undefined) return undefined;
        // A line under the title ends without a period, as a title does: one stands only between two sentences.
        return (
            <div className="text-lg text-outer-space-300">
                {outcome.tip === undefined ? (
                    'The signer paid only the fee'
                ) : (
                    <>
                        The signer paid only the fee and a Jito tip of{NBSP}
                        <Amount change={{ delta: outcome.tip, kind: 'sol' }} />
                    </>
                )}
                {outcome.tokenHolders.length > 0 && (
                    <>
                        {'. '}
                        <TokenHolders holders={outcome.tokenHolders} />
                    </>
                )}
            </div>
        );
    }
    const places = outcome.action?.places ?? [];
    const where = places.length > 0 && (
        // The accounts the action names, set as a transfer's parties are: "from stake account A to B".
        <div className="text-lg text-outer-space-300" data-testid="action-places">
            {places.map(({ words, address }, index) => (
                <React.Fragment key={address}>
                    {index > 0 && ' '}
                    {words}
                    {NBSP}
                    <AddressLink address={address} />
                </React.Fragment>
            ))}
        </div>
    );
    if (outcome.action?.amounts.length === 0) {
        // In plain "paid" and "received": the verb of the balances ("Sold", "Swapped") would name a second action.
        const { paid, received } = getFlows(outcome);
        return (
            <>
                {where}
                <div className="text-lg text-outer-space-300">
                    The signer{paid.length > 0 && ' paid '}
                    <AssetList changes={paid} />
                    {paid.length > 0 && received.length > 0 && ' and'}
                    {received.length > 0 && ' received '}
                    <AssetList changes={received} />
                </div>
            </>
        );
    }
    if (where) return where;
    // Whom the signer got it from or sold it to, as a transfer's line says its parties: the accounts whose balances
    // moved the other way, and the program it went through. Neither says what the payment was for.
    const from = outcome.kind === 'received' || outcome.kind === 'bought' ? outcome.source : undefined;
    const to = outcome.kind === 'sold' ? outcome.recipient : undefined;
    const via =
        outcome.kind === 'received' || outcome.kind === 'bought' || outcome.kind === 'sold' ? outcome.via : undefined;
    if (from || to || via) {
        // The section that lists what moved: the item's when one was traded, else what was received.
        const moved =
            outcome.kind === 'received' ? outcome.received.at(0) : 'item' in outcome ? outcome.item : undefined;
        const section = moved?.kind === 'sol' ? ACCOUNTS_SECTION : TOKENS_SECTION;
        const party = from ?? to;
        return (
            <div className="text-lg text-outer-space-300" data-testid="outcome-parties">
                {party && (
                    <>
                        {from ? 'from' : 'to'}
                        {NBSP}
                        <Party party={party} section={section} />
                    </>
                )}
                {via && (
                    <>
                        {party && ' '}via{NBSP}
                        <ProgramLink {...via} />
                    </>
                )}
            </div>
        );
    }
    return undefined;
}

const LISTED_PROGRAM_COUNT = 3;

const programListVariants = cva('min-w-0', {
    variants: {
        look: { inline: 'text-outer-space-300', value: 'text-white' },
        // REVIEW(HOO-1701): `lg` is a failure's line under the title in layout 13.4.
        size: { lg: 'text-lg', sm: 'text-sm' },
    },
});
// One phrase of a list kept on one line, unless it alone is wider than the line.
const WHOLE = 'inline-block max-w-full';
// Ties an amount to its asset and a preposition to its address, so a line breaks between phrases, not inside one.
const NBSP = '\u00A0';
const NAMED_HOLDER_COUNT = 2;

/**
 * The programs the transaction called, three by name and a count of the others; a count is never of one, which the
 * list names instead. `inline` leads with "Programs:" in grey; `value` is the bare list in white, for a place whose own
 * label names it. A name, with its comma, moves to the next line whole and breaks between its words only when it is
 * wider than the line.
 */
export function ProgramList({
    programs,
    look = 'inline',
    size = 'sm',
}: {
    programs: InvokedProgram[];
    look?: 'inline' | 'value';
    size?: 'sm' | 'lg';
}) {
    // "and 1 more" takes the room of the name it hides, so the list cuts only when it hides two or more.
    const shown = programs.length > LISTED_PROGRAM_COUNT + 1 ? LISTED_PROGRAM_COUNT : programs.length;
    const otherCount = programs.length - shown;

    return (
        <div className={programListVariants({ look, size })}>
            {look === 'inline' && 'Programs: '}
            {programs.slice(0, shown).map(({ programId, programName }, index) => (
                <React.Fragment key={programId.toBase58()}>
                    {index > 0 && ' '}
                    <span className={WHOLE}>
                        <ProgramLink programId={programId} programName={programName} />
                        {index < shown - 1 && ','}
                    </span>
                </React.Fragment>
            ))}
            {otherCount > 0 && (
                <>
                    {' '}
                    <span className={WHOLE}>
                        and <SectionLink section={PROGRAMS_SECTION}>{`${otherCount} more`}</SectionLink>
                    </span>
                </>
            )}
        </div>
    );
}

/** A link to a section of the page: "N more" to the list of programs (`InstructionsSection`). */
function SectionLink({ section, children }: { section: string; children: React.ReactNode }) {
    return (
        <a href={`#${section}`} onClick={event => goToSection(event, section)}>
            {children}
        </a>
    );
}

// The tabs' own link scrolls to a section clear of their sticky bar, so a click goes through it when the bar shows one;
// else the anchor does.
function goToSection(event: React.MouseEvent, section: string) {
    const tab = document.querySelector<HTMLAnchorElement>(`a[role="tab"][href="#${section}"]`);
    if (!tab) return;
    event.preventDefault();
    tab.click();
}

const PROGRAMS_SECTION = 'programs';

/** Why the transaction failed, as one sentence: the instruction and its error, or the transaction's own error. */
export function FailureSentence({ cause }: { cause: FailureCause }) {
    if (cause.kind === 'transaction-error') {
        return (
            <>
                {cause.name}
                {cause.account?.kind === 'address' && (
                    <>
                        {NBSP}
                        <AddressLink address={cause.account.address.toBase58()} />
                    </>
                )}
                {cause.account?.kind === 'index' && `, account #${cause.account.index + 1}`}.
            </>
        );
    }
    return <>{endSentence(`Instruction ${cause.index + 1}: ${getFailureText(cause)}`)}</>;
}

function getFailureText(cause: Exclude<FailureCause, { kind: 'transaction-error' }>): string {
    switch (cause.kind) {
        case 'builtin-instruction-error':
            return cause.message;
        case 'program-error-named':
            return cause.message === undefined ? cause.name : `${cause.name}. ${cause.message}`;
        case 'program-error-code':
            return `custom error ${cause.code}`;
    }
}

function endSentence(text: string): string {
    return ['.', '!', '?'].some(mark => text.endsWith(mark)) ? text : `${text}.`;
}

export function AmountList({ changes }: { changes: BalanceChange[] }) {
    return changes.map((change, index) => (
        <React.Fragment key={change.kind === 'sol' ? 'sol' : change.mint}>
            {listSeparator(index, changes.length)}
            <Amount change={change} />
        </React.Fragment>
    ));
}

function listSeparator(index: number, count: number): string {
    if (index === 0) return '';
    return index === count - 1 ? ' and ' : ', ';
}

export function Amount({ change }: { change: BalanceChange }) {
    if (change.kind === 'sol')
        return <>{`${formatOutcomeAmount(change.delta.dividedBy(LAMPORTS_PER_SOL))}${NBSP}SOL`}</>;
    return <TokenAmount mint={change.mint} delta={change.delta} />;
}

function TokenAmount({ mint, delta }: { mint: string; delta: BalanceChange['delta'] }) {
    const multiplier = getAmountMultiplier(useScaledUiAmountMultiplier(mint));

    return (
        <>
            {formatOutcomeAmount(delta.multipliedBy(multiplier))}
            {NBSP}
            <TokenLabel mint={mint} />
        </>
    );
}

/**
 * The token's symbol (its name for an NFT), linked to the mint. Jupiter lists most tokens; the on-chain
 * metadata names the rest, as in the Token Balances card. The short mint stands in while neither is known.
 */
export function TokenLabel({ mint, preferName }: { mint: string; preferName?: boolean }) {
    const { cluster, genesisHash } = useCluster();
    const mints = React.useMemo(() => [mint], [mint]);
    const tokenInfo = useTokenInfos({ cluster, genesisHash, includeOnChainFallback: true, mints }).tokenInfos.get(mint);
    const label = preferName ? tokenInfo?.name || tokenInfo?.symbol : tokenInfo?.symbol || tokenInfo?.name;

    return <AddressLink address={mint} label={label} />;
}

/**
 * A plain link inside a sentence: a name when one is known, else the short address. `Address` would add copy
 * and nickname buttons and a monospace name, which break the line of a heading.
 */
function TokenHolders({ holders }: { holders: PublicKey[] }) {
    const [first, second] = holders.map(holder => holder.toBase58());
    if (holders.length > NAMED_HOLDER_COUNT || !first) {
        return (
            <>
                Tokens of{' '}
                <AccountsLink addresses={holders} section={TOKENS_SECTION}>
                    {`${holders.length} other accounts`}
                </AccountsLink>{' '}
                changed
            </>
        );
    }
    return (
        <>
            {`Tokens of${NBSP}`}
            <AddressLink address={first} />
            {second && (
                <>
                    {` and${NBSP}`}
                    <AddressLink address={second} />
                </>
            )}{' '}
            changed
        </>
    );
}

// REVIEW(HOO-1701): the explorer2 page layout sets its headline as one run of text, as explorer2 does.
const PlainAddresses = React.createContext(false);

/** A hover marks every place the page shows the same address, as `Address` does in the cards below. */
export function AddressLink({ address, label }: { address: string; label?: string | undefined }) {
    const path = useClusterPath({ pathname: `/address/${address}` });
    const plain = React.useContext(PlainAddresses);
    if (plain) {
        return (
            <Link href={path} title={address} className={inkLinkVariants({ named: Boolean(label) })}>
                {label ?? `${address.slice(0, 4)}…${address.slice(-4)}`}
            </Link>
        );
    }
    const highlight = {
        'data-address': address,
        onMouseEnter: () => toggleAddressHighlight(address, true),
        onMouseLeave: () => toggleAddressHighlight(address, false),
    };
    if (label) {
        return (
            <Link href={path} {...highlight}>
                {label}
            </Link>
        );
    }
    return (
        <Link href={path} className="whitespace-nowrap font-mono" title={address} {...highlight}>
            {address.slice(0, 4)}…{address.slice(-4)}
        </Link>
    );
}

// A link in the surrounding ink, for a sentence on a fill or set as one run of text: a 1px underline, half seen, marks it
// and firms up on hover.
const inkLinkVariants = cva(
    'text-inherit underline decoration-[color-mix(in_srgb,currentColor_45%,transparent)] decoration-1 underline-offset-[3px] hover:text-inherit hover:decoration-current',
    {
        variants: { named: { false: 'whitespace-nowrap', true: '' } },
    },
);

// The same class `Address` toggles, so a match is marked alike wherever the hover starts.
function toggleAddressHighlight(address: string, on: boolean) {
    document
        .querySelectorAll(`[data-address="${address}"]`)
        .forEach(element => element.classList.toggle('address-highlight', on));
}

function ProgramLink({ programId, programName }: InvokedProgram) {
    const { cluster } = useCluster();
    const address = programId.toBase58();
    return <AddressLink address={address} label={programLabel(address, cluster) ?? programName} />;
}
