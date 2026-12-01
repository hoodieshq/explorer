/**
 * The label of one memo in a phone layout, where each memo is a row of its own: `Memo` when the
 * transaction has one, `Memo 1`, `Memo 2`, … when it has several.
 */
export function memoLabel(index: number, count: number): string {
    return count > 1 ? `Memo ${index + 1}` : 'Memo';
}
