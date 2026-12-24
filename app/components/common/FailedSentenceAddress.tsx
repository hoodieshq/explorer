import type { ComponentProps } from 'react';

import { InlineAddress } from './InlineAddress';

/** An address in a sentence that states a failure: it takes the colour of the sentence. */
export function FailedSentenceAddress(props: ComponentProps<typeof InlineAddress>) {
    return (
        // No wrap after the address, because it separates the address from the punctuation that follows.
        <span className="whitespace-nowrap">
            <InlineAddress {...props} tone="inherit" />
        </span>
    );
}
