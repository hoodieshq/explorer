import { Copyable } from '@components/common/Copyable';

import { KeyValue, TextValue } from '@/app/shared/ui/key-value';
import { OverviewCard } from '@/app/shared/ui/OverviewCard';

// REVIEW(HOO-3039): design B of the transaction page. Keep or delete with the switch before the external PR.

/**
 * Every memo of the transaction in a card of its own with no title, right under Summary: one row per memo, in full,
 * with the inline copy icon Summary uses, numbered when there are several.
 */
export function BaseMemoCard({ memos }: { memos: string[] }) {
    return (
        <OverviewCard id="memo">
            {memos.map((memo, index) => (
                <KeyValue
                    // Index key: two memos in one transaction can carry the same text.
                    key={index}
                    label={memos.length > 1 ? `Memo ${index + 1}` : 'Memo'}
                >
                    {/* The same inline copy icon as Signature and Fee payer in Summary, laid out like their row. */}
                    <div className="flex w-full min-w-0 items-start">
                        <Copyable text={memo}>
                            <TextValue mono={false} preserveWhitespace>
                                {memo}
                            </TextValue>
                        </Copyable>
                    </div>
                </KeyValue>
            ))}
        </OverviewCard>
    );
}
