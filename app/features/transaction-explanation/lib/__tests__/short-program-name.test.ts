import { shortProgramName } from '../short-program-name';

const ADDRESS = 'Ai79nstcyrAqNLjQCyf1oVtURp7NWBfB9ikUC1U2QRBm';

describe('shortProgramName', () => {
    it.each([
        ['Token Program', 'Token'],
        ['Token-2022 Program', 'Token-2022'],
        ['Orca Swap Program v2', 'Orca Swap v2'],
        ['Compute Budget Program', 'Compute'],
        ['Associated Token Program', 'ATA'],
        ['Raydium AMM Program', 'Raydium AMM'],
    ])('should shorten "%s" to "%s"', (name, short) => {
        expect(shortProgramName(name, ADDRESS)).toBe(short);
    });

    it('should read a program with no name as the start of its address', () => {
        expect(shortProgramName(undefined, ADDRESS)).toBe('Ai79…');
    });
});
