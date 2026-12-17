import { cn } from '@components/shared/utils';
import { cva } from 'class-variance-authority';

/**
 * The transaction's memos under a Memo label, set as the header's other facts are; nothing when it has none. `summary`
 * sets the label as the Summary card's are: sentence case, the size of the value.
 */
export function HeaderMemos({
    memos,
    label = 'caps',
    className,
}: {
    memos: string[];
    label?: 'caps' | 'summary' | 'pro';
    className?: string;
}) {
    if (memos.length === 0) return undefined;
    return (
        <div className={cn('flex min-w-0 flex-col gap-1', className)}>
            <span className={memoLabelVariants({ label })}>{memos.length === 1 ? 'Memo' : 'Memos'}</span>
            <MemoLines memos={memos} />
        </div>
    );
}

/** One memo a line. A memo is prose: it breaks between words and keeps its own line breaks. */
export function MemoLines({ memos }: { memos: string[] }) {
    return (
        <span className="min-w-0 whitespace-pre-line text-sm text-white [overflow-wrap:anywhere]">
            {memos.map((memo, index) => (
                // A memo list never reorders, and two memos can hold the same text.
                <span key={index} className="block">
                    {memo}
                </span>
            ))}
        </span>
    );
}

const memoLabelVariants = cva('text-outer-space-300', {
    // `pro` is explorer2 Pro's tile label: two pixels under the value it names.
    variants: { label: { caps: 'text-xs uppercase', pro: 'text-[0.8125rem] leading-5', summary: 'text-sm leading-5' } },
});
