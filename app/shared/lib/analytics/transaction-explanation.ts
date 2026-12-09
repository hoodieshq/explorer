import { trackEvent } from './track-event';

export enum TransactionExplanationEvent {
    Failed = 'txexp_failed',
    Feedback = 'txexp_feedback',
    Requested = 'txexp_requested',
    Shown = 'txexp_shown',
}

export const transactionExplanationAnalytics = {
    trackFailed(signature: string, reason: string): void {
        trackEvent(TransactionExplanationEvent.Failed, { reason, signature });
    },

    trackFeedback(signature: string, vote: 'up' | 'down'): void {
        trackEvent(TransactionExplanationEvent.Feedback, { signature, vote });
    },

    trackRequested(signature: string): void {
        trackEvent(TransactionExplanationEvent.Requested, { signature });
    },

    trackShown(signature: string, kind: string): void {
        trackEvent(TransactionExplanationEvent.Shown, { kind, signature });
    },
};
