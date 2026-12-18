'use client';

import { useCluster } from '@providers/cluster';
import { useTransactionDetails, useTransactionStatus } from '@providers/transactions';
import { pretendFailureAtom } from '@providers/transactions/pretend-failure';
import { Cluster } from '@utils/cluster';
import { isEnvEnabled } from '@utils/env';
import { parseInstructionError } from '@utils/program-err';
import { programLabel } from '@utils/tx';
import { useAtomValue } from 'jotai';
import { useState } from 'react';

import { transactionExplanationAnalytics } from '@/app/shared/lib/analytics';

import { type ExplanationResult, fetchExplanation } from '../api/fetch-explanation';
import { shortProgramName } from '../lib/short-program-name';
import { DEMO_TRANSACTIONS, getDemoExplanation } from '../model/demo-explanations';
import { getExplanationModel } from '../model/explanation';
import { BaseTransactionExplanation } from './BaseTransactionExplanation';
import { DemoTransactionLinks } from './DemoTransactionLinks';

/** Explains a transaction on a click, in place of its Explain button. Mount it with the signature as its `key`. */
export function TransactionExplanation({
    signature,
    layout,
    label,
    look,
    place,
    toggle,
    tint,
    loading,
    source,
    links,
}: {
    signature: string;
    // REVIEW(HOO-1701): the framed current header's disclosure; keep one layout before the external PR.
    layout?: 'inline' | 'disclosure';
    // REVIEW(HOO-1701): the Explanation label's case, as the header's labels have it.
    label?: 'caps' | 'sentence' | 'none';
    // REVIEW(HOO-1701): the answer's look (explorer2's type in layouts 7–9) and where it stands (a failure's block).
    look?: 'default' | 'x2';
    place?: 'programs' | 'failure' | 'hero';
    // REVIEW(HOO-1701): layout 10's hero makes Explain its accent call to action; 13.18 makes it purple.
    toggle?: 'outline' | 'accent' | 'details' | 'violet';
    // REVIEW(HOO-1701): every layout sets Explain in purple, as 13.18 did.
    tint?: 'default' | 'violet';
    // REVIEW(HOO-1701): layout 13 waits for the answer on one line of blinking pixels.
    loading?: 'reading' | 'pixels';
    // REVIEW(HOO-1701): layout 13 says the answer is AI-generated under it.
    source?: 'label' | 'foot';
    // REVIEW(HOO-1701): layout 13 keeps its answer's links underlined.
    links?: 'hover' | 'underlined';
}) {
    const { cluster } = useCluster();
    const info = useTransactionStatus(signature)?.data?.info;
    const transactionWithMeta = useTransactionDetails(signature)?.data?.transactionWithMeta;
    // REVIEW(HOO-1701): a sample success shown as its failure answers with the failure's demo answer, kept apart from
    // the success's.
    const pretending = useAtomValue(pretendFailureAtom) === signature;
    const [requests, setRequests] = useState<Partial<Record<'as-is' | 'failed', ExplanationResult | Loading>>>({});
    const request = pretending ? requests.failed : requests['as-is'];
    const setRequest = (value: ExplanationResult | Loading) =>
        setRequests(current => (pretending ? { ...current, failed: value } : { ...current, 'as-is': value }));
    // Collapse folds an answer away without dropping it, so Explain shows it again with no second request.
    const [isOpen, setIsOpen] = useState(false);

    // The instruction it failed at, counted from 1 as the answer's steps count them.
    const failedIndex = info?.result.err ? parseInstructionError(info.result.err)?.index : undefined;

    const model = getExplanationModel();
    const version = transactionWithMeta?.version;
    // The route refuses a request with no BotID challenge result, and the inspector reads only these versions.
    const isSupported =
        isEnvEnabled(process.env.NEXT_PUBLIC_BOTID_ENABLED) &&
        cluster === Cluster.Mainnet &&
        (version === 'legacy' || version === 0);
    if (!model || !isSupported) return undefined;

    const explain = async () => {
        setIsOpen(true);
        // An answer on its way is not asked for again: the disclosure lets a reader collapse and reopen it meanwhile.
        if (request?.status === 'ready' || request?.status === 'loading') return;
        const pretended = pretending ? getDemoExplanation(signature, true) : undefined;
        if (pretended) {
            // As long as a model's answer takes, so the failure shows the wait the success does.
            setRequest({ status: 'loading' });
            await new Promise(resolve => setTimeout(resolve, PRETEND_WAIT));
            setRequest({ explanation: pretended, status: 'ready' });
            return;
        }
        transactionExplanationAnalytics.trackRequested(signature);
        setRequest({ status: 'loading' });
        const result = await fetchExplanation(signature, model);
        if (result.status === 'ready') {
            transactionExplanationAnalytics.trackShown(signature, result.explanation.kind);
        } else {
            transactionExplanationAnalytics.trackFailed(signature, result.reason);
        }
        // REVIEW(HOO-1701): remove the demo fallback before the external PR.
        const demo = result.status === 'ready' ? undefined : getDemoExplanation(signature);
        setRequest(demo ? { explanation: demo, status: 'ready' } : result);
    };

    return (
        <BaseTransactionExplanation
            state={request && isOpen ? request : { status: info?.confirmations === 'max' ? 'idle' : 'waiting' }}
            instructionCount={transactionWithMeta?.transaction.message.instructions.length}
            onExplain={explain}
            onCollapse={() => setIsOpen(false)}
            layout={layout}
            label={label}
            look={look}
            place={place}
            toggle={toggle}
            tint={tint}
            loading={loading}
            source={source}
            links={links}
            answered={request?.status === 'ready'}
            failedInstruction={failedIndex === undefined ? undefined : failedIndex + 1}
            programNames={transactionWithMeta?.transaction.message.instructions.map(({ programId }) =>
                shortProgramName(programLabel(programId.toBase58(), cluster), programId.toBase58()),
            )}
        >
            {/* REVIEW(HOO-1701): the demo links go with the demo fallback. */}
            {request?.status === 'unavailable' && !getDemoExplanation(signature) && (
                <DemoTransactionLinks transactions={DEMO_TRANSACTIONS} />
            )}
        </BaseTransactionExplanation>
    );
}

type Loading = { status: 'loading' };

// REVIEW(HOO-1701): how long the pretended failure's answer takes to come.
const PRETEND_WAIT = 3000;
