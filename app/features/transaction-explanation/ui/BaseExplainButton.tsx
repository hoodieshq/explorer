import { InfoTooltip } from '@components/common/InfoTooltip';
import { Button } from '@components/shared/ui/button';
import { cva } from 'class-variance-authority';
import { ChevronDown } from 'react-feather';

import type { ExplanationState } from '../model/use-transaction-explanation';
import { ExplainIcon } from './ExplainIcon';

const chevronVariants = cva('transition-transform duration-200 ease-in-out', {
    variants: { open: { false: '', true: 'rotate-180' } },
});

type Props = {
    state: ExplanationState;
    isOpen: boolean;
    panelId: string;
    onToggle: () => void;
};

export function BaseExplainButton({ state, isOpen, panelId, onToggle }: Props) {
    const isWaiting = state.status === 'waiting';
    const hasPanel = !isWaiting && state.status !== 'idle';
    return (
        <InfoTooltip
            text={isWaiting ? 'The Explorer can explain this transaction when it is finalized.' : ''}
            withHelpIcon={false}
        >
            <Button
                type="button"
                variant="violet-glow"
                size="sm"
                aria-controls={panelId}
                aria-expanded={isOpen}
                disabled={isWaiting}
                onClick={onToggle}
            >
                <ExplainIcon className="text-[#a98bf0]" />
                Explain
                {hasPanel && <ChevronDown aria-hidden className={chevronVariants({ open: isOpen })} />}
            </Button>
        </InfoTooltip>
    );
}
