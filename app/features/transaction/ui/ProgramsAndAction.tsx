import { cn } from '@components/shared/utils';
import type { ReactNode } from 'react';

import type { InvokedProgram } from '../lib/outcome-summary';
import { ProgramList } from './OutcomeHeadline';

type Props = {
    programs: InvokedProgram[];
    action: ReactNode;
    className?: string;
};

/**
 * The programs with the Explain button after them, under the title. The answer to Explain renders as a section and
 * takes the programs' place; Collapse removes the section, which brings the programs back.
 */
export function ProgramsAndAction({ programs, action, className }: Props) {
    return (
        <div className={cn(CONTAINER, className)}>
            {/* The programs keep the button's height, as the Explanation title in their place does, so neither moves. */}
            {programs.length > 0 && (
                <div data-programs className="flex min-h-7 min-w-0 items-center">
                    <ProgramList programs={programs} />
                </div>
            )}
            {action}
        </div>
    );
}

// The header gets the answer as an opaque node, so the swap reads the DOM: a section among the children means an answer.
const CONTAINER = [
    'flex flex-wrap items-center gap-x-3 gap-y-2 empty:hidden',
    '[&:has(>section)>[data-programs]]:hidden [&>section]:w-full',
].join(' ');
