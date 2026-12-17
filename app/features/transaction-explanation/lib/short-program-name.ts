// Names a reader knows by a shorter one, after "Program" is dropped.
const SHORTER = new Map([
    ['Associated Token', 'ATA'],
    ['Compute Budget', 'Compute'],
    ['Jupiter Aggregator v6', 'Jupiter'],
]);

/**
 * A program's name, short enough to stand beside an instruction number: "Token Program" reads "Token", and a program
 * with no name reads as the start of its address, "Ai79…".
 */
export function shortProgramName(name: string | undefined, address: string): string {
    if (!name) return `${address.slice(0, 4)}…`;
    const short =
        name
            .split(' ')
            .filter(word => word !== 'Program')
            .join(' ') || name;
    return SHORTER.get(short) ?? short;
}
