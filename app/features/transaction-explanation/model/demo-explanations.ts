// REVIEW(HOO-1701): hand-written answers for the design review, shown when the model call fails (no provider
// key outside the preview). Remove this file and its callers before the external PR.
import type { Explanation, Segment } from './explanation';

export type DemoTransaction = { signature: string; label: string };

export const DEMO_TRANSACTIONS: DemoTransaction[] = [
    {
        label: 'USDC transfer',
        signature: '4LXpF3MCdp69iFmD27Sn812UNpqFPHM4qXH7Y12E964p9GHXvwMe1XEmyasogVT2N4XEctdQQLf1sHY6Gvsa5sFX',
    },
    {
        label: 'Swap in one pool',
        signature: '4dqW9yYENM1s14cJBUUzBAHoyu8S6QQncBCBBJMM9nbeMNxG7G1ZAKQ5TpKuRVgpWj2AoJnj5gtoVWfrMGqjzsyB',
    },
    {
        label: 'New stake account',
        signature: '3BR4f679uTx6NAtDvLfHZimkQ2mp3Y5xn6hB4pvH8pZcKDCZSuxubmKgRYFdEuzKHfX6mbmRw6FGDyH15ew9EkVP',
    },
    {
        label: 'Failed swap',
        signature: '67BkFSVbZ27icB4PnEKxJ2LQjTXUwRCsW3xmggzuvK6MwsKmeCTcUUhrzZnqekLFnpHmMWjmdzjwFQ9FfonksHCf',
    },
    {
        label: 'Payout with a memo',
        signature: '4zEvY79dYfsknCKNePDT8bPHi5Q2mRfV6euuF7Nt48tCP2ooxiJR46mCqhbgWxr2Dj1mDkLvhMiu5bKd4KcNCrQ6',
    },
    {
        label: 'NFT sale',
        signature: '4YxNhZfTayajk4ERtdAD859M3o9oWyjXUfA5X5hg7nbykQbyiYwfaUDtEjNQXs1YssEbt4ooxhPc8uA8HeyRcMuq',
    },
];

/** `failed` asks for the answer to the failure a sample success is shown as (see `pretend-failure`). */
export function getDemoExplanation(signature: string, failed = false): Explanation | undefined {
    return (failed ? DEMO_FAILURES : DEMO_EXPLANATIONS).get(signature);
}

const text = (value: string): Segment => ({ text: value, type: 'text' });
const address = (value: string): Segment => ({ address: value, type: 'address' });
const sol = (amount: string): Segment => ({ amount: { amount, asset: 'sol' }, type: 'amount' });
const token = (amount: string, mint: string): Segment => ({ amount: { amount, asset: 'token', mint }, type: 'amount' });

// The route answers JSON, where an absent failure is `null`, and `Explanation` keeps that shape.
// eslint-disable-next-line unicorn/no-null
const NO_FAILURE = null;
// eslint-disable-next-line unicorn/no-null
const NO_NOTE = null;

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const USDT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
const WSOL = 'So11111111111111111111111111111111111111112';

// Written as the product should speak: the verb first, one fact a line, no asides a reader has to decode.
const FEE_AND_LIMIT = { segments: [text('Set the fee and compute limit')] };

const DEMO_EXPLANATIONS = new Map<string, Explanation>([
    [
        '4zEvY79dYfsknCKNePDT8bPHi5Q2mRfV6euuF7Nt48tCP2ooxiJR46mCqhbgWxr2Dj1mDkLvhMiu5bKd4KcNCrQ6',
        {
            failure: NO_FAILURE,
            headline: [
                address('8RtuqZE7TjYMeisSLmEb4NTBSoomc3YGj4bhM1PCZ3H3'),
                text(' paid '),
                token('448.320213', USDT),
                text(' to '),
                address('2wEXKMnw3BPxdjAasaVLVaJByRMQjV9Q7Z3XyfEJAKaa'),
                text(', with a note'),
            ],
            kind: 'transfer',
            note: NO_NOTE,
            steps: [
                { ...FEE_AND_LIMIT, instructions: [1, 2] },
                { instructions: [3], segments: [text('Opened an unused account with '), sol('0.00203928')] },
                {
                    instructions: [4],
                    segments: [text("Opened the recipient's USDT account for "), sol('0.00148844')],
                },
                { instructions: [5], segments: [text('Sent '), token('448.320213', USDT)] },
                {
                    instructions: [6],
                    segments: [text('Added the note “PAYOUT-EX-abac8c1d-741d-4d1c-af22-07dece7c0518”')],
                },
            ],
        },
    ],
    [
        '4LXpF3MCdp69iFmD27Sn812UNpqFPHM4qXH7Y12E964p9GHXvwMe1XEmyasogVT2N4XEctdQQLf1sHY6Gvsa5sFX',
        {
            failure: NO_FAILURE,
            headline: [
                address('3V9bd3EN5aNuhE4RiHGbZ1eZakJ1F9cDb8V4YLjCG8cg'),
                text(' sent '),
                token('3.8', USDC),
                text(' to '),
                address('B2v68t8MXb9zUms1VQKuCcvjrjKDK6fLd8ZngqmBGy1M'),
            ],
            kind: 'transfer',
            note: NO_NOTE,
            steps: [
                { instructions: [1], segments: [text('Used a durable nonce, so it never expires')] },
                { instructions: [2], segments: [text('Sent '), token('3.8', USDC)] },
                { ...FEE_AND_LIMIT, instructions: [3, 4] },
            ],
        },
    ],
    [
        '4dqW9yYENM1s14cJBUUzBAHoyu8S6QQncBCBBJMM9nbeMNxG7G1ZAKQ5TpKuRVgpWj2AoJnj5gtoVWfrMGqjzsyB',
        {
            failure: NO_FAILURE,
            headline: [
                address('A9PzVmoBvTMLSh8VcaPQfYc3qwH63pmLuMxRmWraqGYk'),
                text(' swapped '),
                token('3.0183617', WSOL),
                text(' for '),
                token('3112.268053', '9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump'),
                text(' on Raydium'),
            ],
            kind: 'swap',
            note: NO_NOTE,
            steps: [
                { instructions: [1], segments: [text('Used a durable nonce')] },
                { ...FEE_AND_LIMIT, instructions: [2, 3, 4] },
                {
                    instructions: [5],
                    segments: [
                        text('Swapped on Raydium through '),
                        address('3URuDiCXFYJ95YVeDW8MP3b7CKTnuqArY5GTZA2JnPWQ'),
                    ],
                },
                {
                    instructions: [],
                    segments: [
                        text('The signer '),
                        address('8StkTM9BXnsWwWcbihCL8pUn9xBePvjQfXHqTkNjuyGD'),
                        text(' paid only the fee'),
                    ],
                },
            ],
        },
    ],
    [
        '3BR4f679uTx6NAtDvLfHZimkQ2mp3Y5xn6hB4pvH8pZcKDCZSuxubmKgRYFdEuzKHfX6mbmRw6FGDyH15ew9EkVP',
        {
            failure: NO_FAILURE,
            headline: [
                address('EcaDNcFmvzARwc8qr7NMpMF7wzRPeBjbSdbfn5MgjaFQ'),
                text(' sent '),
                sol('0.095314008'),
                text(' to '),
                address('4oqBZ6rREgQtPLmYwKNyki8nyLnWK4DgsH3B3bZ1rWCn'),
                text(' through a one-time stake account'),
            ],
            kind: 'stake',
            note: NO_NOTE,
            steps: [
                { instructions: [1], segments: [text('Set the compute limit')] },
                {
                    instructions: [2, 3],
                    segments: [text('Opened a stake account with '), sol('0.095314008')],
                },
                {
                    instructions: [4],
                    segments: [text('Withdrew it all to '), address('4oqBZ6rREgQtPLmYwKNyki8nyLnWK4DgsH3B3bZ1rWCn')],
                },
                {
                    instructions: [5, 6],
                    segments: [
                        text('Paid '),
                        sol('0.0002'),
                        text(' each to '),
                        address('DttWaMuVvTiduZRnguLF7jNxTgiMBZ1hyAumKUiL2KRL'),
                        text(' and '),
                        address('AStRAnpi6kFrKypragExgeRoJ1QnKH7pbSjLAKQVWUum'),
                    ],
                },
            ],
        },
    ],
    [
        '67BkFSVbZ27icB4PnEKxJ2LQjTXUwRCsW3xmggzuvK6MwsKmeCTcUUhrzZnqekLFnpHmMWjmdzjwFQ9FfonksHCf',
        {
            failure: [
                address('Ai79nstcyrAqNLjQCyf1oVtURp7NWBfB9ikUC1U2QRBm'),
                text(' returned error 4 at instruction 7. Nothing changed, only the '),
                sol('0.00001'),
                text(' fee was charged.'),
            ],
            headline: [
                address('7dCpddNZMG65RrGCf3gUcPmdmHufik4j7cYRxY5jchbB'),
                text(' tried to swap through '),
                address('Ai79nstcyrAqNLjQCyf1oVtURp7NWBfB9ikUC1U2QRBm'),
                text(' and failed'),
            ],
            kind: 'swap',
            note: NO_NOTE,
            steps: [
                { instructions: [1], segments: [text('Used a durable nonce')] },
                { ...FEE_AND_LIMIT, instructions: [2, 3, 4] },
                { instructions: [5, 6], segments: [text('Opened a temporary token account')] },
                {
                    instructions: [7],
                    segments: [text('Tried to swap through '), address('Ai79nstcyrAqNLjQCyf1oVtURp7NWBfB9ikUC1U2QRBm')],
                },
                { instructions: [8], segments: [text('Would have closed the temporary account')] },
            ],
        },
    ],
    [
        '4YxNhZfTayajk4ERtdAD859M3o9oWyjXUfA5X5hg7nbykQbyiYwfaUDtEjNQXs1YssEbt4ooxhPc8uA8HeyRcMuq',
        {
            failure: NO_FAILURE,
            headline: [
                address('Fwf2yByXZDh5vLhSd8BQ7Cw3Xj6vRkUMoMapXbE3Q8qi'),
                text(' sold an NFT on Tensor for '),
                sol('0.007'),
            ],
            kind: 'other',
            note: NO_NOTE,
            steps: [
                { ...FEE_AND_LIMIT, instructions: [1, 2] },
                {
                    instructions: [3],
                    segments: [
                        text('Accepted a bid from '),
                        address('8xmVDmMQp5zHPXvbjDam2tWm6j16enoH56N2aGrK5WSY'),
                        text(': the NFT '),
                        address('H24mKmKXYk4rQaXsqmb2R9dcMwoc36AwoPfKUUmugcSy'),
                        text(' went to the buyer'),
                    ],
                },
                {
                    instructions: [3],
                    segments: [text('The seller received '), sol('0.00706088')],
                },
            ],
        },
    ],
]);

// The payout with a memo as the failure the design review shows it as: the sender's USDT account frozen, the Token
// Program refuses the transfer at instruction 5, after the two accounts the payout opens, and the memo never runs.
const DEMO_FAILURES = new Map<string, Explanation>([
    [
        '4zEvY79dYfsknCKNePDT8bPHi5Q2mRfV6euuF7Nt48tCP2ooxiJR46mCqhbgWxr2Dj1mDkLvhMiu5bKd4KcNCrQ6',
        {
            failure: [
                text(
                    "The sender's USDT account is frozen, so the Token Program refused the transfer at instruction 5. ",
                ),
                text('Nothing changed, only the '),
                sol('0.000009'),
                text(' fee was charged.'),
            ],
            headline: [
                address('8RtuqZE7TjYMeisSLmEb4NTBSoomc3YGj4bhM1PCZ3H3'),
                text(' tried to pay '),
                token('448.320213', USDT),
                text(' to '),
                address('2wEXKMnw3BPxdjAasaVLVaJByRMQjV9Q7Z3XyfEJAKaa'),
                text(' and failed'),
            ],
            kind: 'transfer',
            note: NO_NOTE,
            steps: [
                { ...FEE_AND_LIMIT, instructions: [1, 2] },
                { instructions: [3], segments: [text('Opened an unused account with '), sol('0.00203928')] },
                {
                    instructions: [4],
                    segments: [text("Opened the recipient's USDT account for "), sol('0.00148844')],
                },
                { instructions: [5], segments: [text('Tried to send '), token('448.320213', USDT)] },
                {
                    instructions: [6],
                    segments: [text('Would have added the note “PAYOUT-EX-abac8c1d-741d-4d1c-af22-07dece7c0518”')],
                },
            ],
        },
    ],
]);
