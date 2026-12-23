import { Tooltip, TooltipContent, TooltipTrigger } from '@components/shared/ui/tooltip';
import type { ReactNode } from 'react';
import { AlertTriangle } from 'react-feather';

import { Alert } from '@/app/shared/ui/Alert';

import type { ControlGrant, ProgramClaim, TransactionSignals } from '../lib/transaction-signals';
import { AddressLink, Amount, AmountList, TokenLabel } from './OutcomeHeadline';

/**
 * Under the outcome: the program's own word for what it did, quoted so it never reads as the Explorer's; a note when
 * the balances contradict that word; a warning when another account got control of the signer's assets, or the
 * transaction involves a flagged account.
 */
export function TransactionSignalsNotes({ signals }: { signals: TransactionSignals }) {
    const { claim, flagged, grants } = signals;
    if (!claim && flagged.length === 0 && grants.length === 0) return undefined;

    const warnings: ReactNode[] = [
        ...flagged.map(address => (
            <>
                This transaction involves <AddressLink address={address.toBase58()} />, an account flagged in a known
                scam or hack.
            </>
        )),
        ...grants.map(grant => <GrantSentence key={grant.to} grant={grant} />),
    ];
    const shown = warnings.slice(0, SHOWN_WARNINGS);
    const hiddenCount = warnings.length - shown.length;

    return (
        <div className="flex flex-col items-start gap-2">
            {claim && <ClaimSentence claim={claim} />}
            {shown.length > 0 && (
                <Alert variant="warning" appearance="outlined" className="!mb-0" icon={<AlertTriangle size={16} />}>
                    <div className="flex flex-col gap-1">
                        {/* The list never reorders, and two warnings can name the same account. */}
                        {shown.map((warning, index) => (
                            <span key={index}>{warning}</span>
                        ))}
                        {hiddenCount > 0 && <span>{`And ${hiddenCount} more like this.`}</span>}
                    </div>
                </Alert>
            )}
        </div>
    );
}

const SHOWN_WARNINGS = 3;

const CLAIM_NOTE = 'Unverified. The program logged this name for the instruction';

function ClaimSentence({ claim }: { claim: ProgramClaim }) {
    if (claim.kind === 'quote') {
        return (
            // Set as the line under the title, which it follows; the program's word in the title's ink, so it is read
            // before the words around it.
            <p className="m-0 text-lg text-outer-space-300">
                The program calls this{' '}
                <Tooltip>
                    <TooltipTrigger asChild>
                        {/* A button, so the keyboard and a tap reach the note; dotted under, as a word with a note is. */}
                        <button
                            type="button"
                            className="cursor-help border-0 bg-transparent p-0 text-left text-white underline decoration-outer-space-500 decoration-dotted underline-offset-4"
                            data-testid="claim-name"
                        >
                            “{claim.name}”
                        </button>
                    </TooltipTrigger>
                    <TooltipContent look="menu" side="bottom" align="start" sideOffset={4} collisionPadding={16}>
                        <p className="m-0 max-w-64 px-3 py-1.5 text-sm text-outer-space-300">{CLAIM_NOTE}</p>
                    </TooltipContent>
                </Tooltip>
            </p>
        );
    }
    return (
        <p className="m-0 text-lg text-destructive-200" data-testid="claim-contradiction">
            {claim.name === undefined
                ? 'The program describes this as money coming in'
                : `The program calls this “${claim.name}”`}
            , but the signer only paid <AmountList changes={claim.paid} />
        </p>
    );
}

function GrantSentence({ grant }: { grant: ControlGrant }) {
    const to = <AddressLink address={grant.to} />;
    switch (grant.kind) {
        case 'spend':
            return (
                <>
                    This transaction lets {to} spend{' '}
                    {grant.amount ? (
                        <>
                            up to <Amount change={grant.amount} />
                        </>
                    ) : (
                        <>
                            any amount of <TokenLabel mint={grant.mint} />
                        </>
                    )}{' '}
                    from the signer’s account.
                </>
            );
        case 'token-account':
            return (
                <>
                    This transaction gave {to} control of a token account with <Amount change={grant.amount} />.
                </>
            );
        case 'wallet':
            return (
                <>
                    This transaction gave the program {to} control of the wallet <AddressLink address={grant.wallet} />.
                </>
            );
    }
}
