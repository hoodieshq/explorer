import { cva } from 'class-variance-authority';

const memoLineVariants = cva('min-w-0 break-words', {
    defaultVariants: { clamp: false },
    variants: {
        clamp: {
            // In a row: two lines at most, so one long memo cannot stretch the list.
            false: 'whitespace-pre-wrap',
            true: 'line-clamp-2',
        },
    },
});

/** A transaction's memos, one per line. `clamp` cuts each to two lines and puts the full text in a tooltip. */
export function MemoLines({ memos, clamp = false }: { memos: string[]; clamp?: boolean }) {
    return (
        <div className="flex min-w-0 flex-col gap-1">
            {memos.map((memo, index) => (
                // Index key: two memos in one transaction can carry the same text.
                <span key={index} className={memoLineVariants({ clamp })} title={clamp ? memo : undefined}>
                    {memo}
                </span>
            ))}
        </div>
    );
}
