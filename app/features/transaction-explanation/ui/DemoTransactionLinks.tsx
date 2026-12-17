// REVIEW(HOO-1701): links to the transactions that have a hand-written answer. Remove before the external PR.
import { useClusterPath } from '@utils/url';
import Link from 'next/link';

import type { DemoTransaction } from '../model/demo-explanations';

export function DemoTransactionLinks({ transactions }: { transactions: DemoTransaction[] }) {
    return (
        <div className="flex flex-col gap-1 text-sm">
            <span className="text-outer-space-300">See a demo answer on one of these transactions:</span>
            <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
                {transactions.map(transaction => (
                    <li key={transaction.signature}>
                        <DemoLink {...transaction} />
                    </li>
                ))}
            </ul>
        </div>
    );
}

function DemoLink({ signature, label }: DemoTransaction) {
    const path = useClusterPath({ pathname: `/tx/${signature}` });
    return <Link href={path}>{label}</Link>;
}
