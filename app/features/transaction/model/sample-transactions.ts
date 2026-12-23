// REVIEW(HOO-1701): one mainnet transaction of each type the header is reviewed on, most of them out of 50 blocks sampled
// from 2023 to 2026; the arrow keys step through them and the design menu lists them. Remove before the external PR.
export type SampleTransaction = { name: string; signature: string };

type SampleGroup = { title: string; samples: readonly SampleTransaction[] };

export const SAMPLE_GROUPS: readonly SampleGroup[] = [
    {
        samples: [
            {
                name: 'Token transfer',
                signature: '4zEvY79dYfsknCKNePDT8bPHi5Q2mRfV6euuF7Nt48tCP2ooxiJR46mCqhbgWxr2Dj1mDkLvhMiu5bKd4KcNCrQ6',
            },
            {
                name: 'SOL transfer',
                signature: '3UVmyuN5ZSDb7bAV8RvFAU1YSZevwKtCWcsh8tQqusCFZHWtk3vF9DjBjJ6vvBoYciVCMfHtF2bAT7deXHt7HdKc',
            },
            {
                name: 'Two recipients',
                signature: 'pA6dKZbuMogGrtVwUDtQsccvfuoTqU8qUAugcMSp2q1oz98VD86W4iRZk83G3W5YpRGDrHdNDC6kmZpUifgsVwM',
            },
            {
                // It opens a stake account and withdraws it all to someone else: nothing is staked.
                name: 'Sent via stake',
                signature: '3BR4f679uTx6NAtDvLfHZimkQ2mp3Y5xn6hB4pvH8pZcKDCZSuxubmKgRYFdEuzKHfX6mbmRw6FGDyH15ew9EkVP',
            },
            {
                name: 'Close accounts',
                signature: '3FTca346q3fNRE11GbtZVyrUN1kSpsm2XuMR2m28UzN4pgC8HtUJAJSxyu6ymmSsWbubRyQPq5N2f5um8sB6pZxj',
            },
            {
                name: 'Token vesting',
                signature: '354inhFtcn5V2Tz9U69rCkxdDb3Gjba1NEWgqnCBEdaEE9b5n1bTtDYy9uysXGXkaFHxHoqveU27ThaQnHpngBJ1',
            },
        ],
        title: 'Transfers',
    },
    {
        samples: [
            {
                name: 'Swap',
                signature: '2UeemPhfqNcYETeRTmR5nTFfFactwdiEbnj2y3qEtoXnbV4YPjYyXzQfcrdHQhBvhXZRaKWWEvVs62yDuP5baAoL',
            },
            {
                name: 'Swap, two paid',
                signature: '2hoy3EuhqPJSuuNSF2uXHtFbaNwFYuPh2Gb5XQmSDNdwcy1uxzjy6tNvmxFcL8Zqs4PYqWeQJJk31CmV3RWaMTJx',
            },
            {
                name: 'Launchpad buy',
                signature: '3pyZgnCZeRzkzyNqQPJEs7jaDyVaAfHk9QdwTUrhmbyvJL7WyyoXx73qyLNhVWsnFg6KKjM4uZY93FgXxeLuRSkY',
            },
            {
                name: 'DCA order',
                signature: '5BhXbxd9pVpJq4TnbFqRv7YGdAFMuTosn9L8FTmava9bszX91V1JeByDRUk5LaXXctGu51zBG94quWj2G8VRqJuW',
            },
            {
                name: 'Perps position',
                signature: '5AjZXmKM7MCshH84tww41pdm2EaPvLgRqwGJaRWhmg1En9vTRdCTuvZeEePfdf8b1CdnDD94Zd6JaCFCQfHDQ42H',
            },
            {
                name: 'Add liquidity',
                signature: '5LXxQU2oCuVq9FXKF11rf1Eb8oiYHgKYbnJwZE72keTRgSaeA7maKZ66iXxiQNJUUpa1uDs1ZM2WP5LMxnx51P3N',
            },
            {
                name: 'Remove liquidity',
                signature: '2z7GxVhJD78Tzy5uxugaXT782dhG3muRLizA5Rk6CpAHh12UCGeoFDuvkQftEY6q81cDMrzfY55mKeARQgTPu9ke',
            },
        ],
        title: 'Trading',
    },
    {
        samples: [
            {
                name: 'Stake SOL',
                signature: '2W3ZDozm2abvkCFcmLRi4Uik8CYjUjketEeU3dEZUQDKxkJgAYMwwurrkUh9JHrzkPf5L1t4cfjU1xdUtxiCJJBn',
            },
            {
                name: 'Withdraw stake',
                signature: 'VQ16qANDcis1SvcFvh7sNSzbUqcML85WqmYke8RtE6Aj3nLcoPsEdk5XczZuSChZpFz4bDicJqs96KgRPUUNvFE',
            },
            {
                name: 'Liquid staking',
                signature: '53iE3ouxuX7nCoqoXBtF8mSHSRvtvAaqZM46fybhfSdAhUU7TKVuj8v4Wf5DGDmrvqfVPZCUJ8a2BznC6QE8YAcg',
            },
            {
                name: 'Lending deposit',
                signature: 'Wa25RwnsE4Ker5iPBbT5wXLM3hQZTDP8GD9krHStvqdL3JGqjsYBsJ1o53U1ssdevq6Ywk2pMCdyE2NpPK7te23',
            },
            {
                name: 'Mining reward',
                signature: '573WMaujhKPabo9AiSukQSrjHqoKQGEonYPSK9koTEzLTV3hKbs5Ld8YZbzymXARvo7tqL2P4hC4THJXraXcwjqV',
            },
        ],
        title: 'Staking and lending',
    },
    {
        samples: [
            {
                name: 'NFT purchase',
                signature: '4oBnEqT2DwGEV6oR3c1vDxMDTzQ1Tzjp8975tmJ7XfgcixGmDscfC4eN1hXmZ9GkbTHE6E8Gb3E61iBQEr4mevo2',
            },
            {
                name: 'NFT sale',
                signature: '2AGyZaoRjgwzN3nYgLWELw7rYwe2YZW6HikeECbtJ9GLnW4b8Akka5szqaAGXPsNFnjmw7fcKyNrTC5txQa2dBEb',
            },
            {
                name: 'NFT mint',
                signature: '42v5qkK3JN6UadXQAhxhjvyHCogVxvbfHiYC41zYFage9Mne4BV9vUkfFkxsMwXiPeAzfCEmEts4gJbHoqLATSuy',
            },
            {
                name: 'Compressed NFT',
                signature: '66M988S6FkPBjyD1PjBRfwqtqDg6DCV7fNNm3p17PyG5tx2thJQtabVMpMfpEBE2Xr4jMFBJzNCEJCCN6XgQgc21',
            },
        ],
        title: 'NFTs',
    },
    {
        samples: [
            {
                name: 'Game move',
                signature: '2rTRHXWjEgVJPCehbTkDque2i59M3AdD2UUUYcQY4mKJNSffLvVu2ZF8zcZtizhVJJ39ACEreSFV2ouf5iyVwsVr',
            },
            {
                name: 'Game crafting',
                signature: 'dLBopLaRGWsc5CgBNKHvxHuG2WPdGMNZD1o6g7emP8kMnZqo8tHHYsFZvzWqLgXGUF2oCT4rHSwmM2UEDwbYb5S',
            },
            {
                name: 'DAO vote',
                signature: '4W41388PV5w6idmv3ENs34t3wMFmiqz9bbjcsxhjrLt6BKKc2vLsitUDpanLtuEidBYWkGqREhZQ5sEPjv5Qg3GD',
            },
            {
                name: 'Multisig approval',
                signature: '4B7q2TWSmJzRzEkoLjvP6p3tTZ6M7wee4rDy7qpngctTenxAag55EaMp9Uj6G4xs8cW3MTDu1JgKWQPmAgwsUjpe',
            },
            {
                name: 'Domain transfer',
                signature: '3c1jS8jb2oX6XzGbvpbhymuQmDtg3WyPcJ2RpZzaVNWWi5h5AzJb2aRTRd9w2xHUKjUdrMyLEuPBMMPpkLqF95PR',
            },
        ],
        title: 'Games and governance',
    },
    {
        samples: [
            {
                name: 'Memo only',
                signature: 'yuAYkxQry4sJEHTK5cyGUozPtdefGFwoBvbdPmoXEyCh1r7S2XmRpVNrhZZed2cEBFhw1RmRBqsDMibbhovoYVH',
            },
            {
                name: 'Oracle update',
                signature: '3uLoakfx4FrcVRLdhW25PWAGKMK27Bi8mcSJkD26v4Dj9rCfZJThKBf99mjx9Zd7FKFAjMw4SEPi4VYRbcfVfttd',
            },
            {
                name: 'Program upgrade',
                signature: '5DnaeYpy6terEQi2PSskKrNfhrDVjdi9fSyjjwmHAH3C7cz2UxgdZAnEBMdRfpe7gZGsg17rVqqQwAiZi1urWnEn',
            },
            {
                // Version 1 with a heap size, which gives Transaction details its longest list.
                name: 'Trading bot',
                signature: '5UAXS3R4SwuRdo1wcUKXtyp9AcAH4xBse3ARk5eua7Q3HJ3s4crC3mVdRLAhvmuNix2wkxexyVBVWKGsauqLBcbd',
            },
        ],
        title: 'System and bots',
    },
    {
        samples: [
            {
                name: 'Slippage',
                signature: '3W9oKZpoRsUqHsc6vmdNHFtyqYLysbt8TcQCsvRpuuftm9QCCnot76YDcMudr2LGx6V5c9gwFQBkE1KR6CY3vDZH',
            },
            {
                name: 'Unnamed code',
                signature: 'fSYvpkcYABKopuWjFL1fM172QwQxf5rT8nL6Q4FbFj4RwyGFE2akAJv5mdPMig3H68eG68rjLR8J6un5kk9NNCt',
            },
            {
                name: 'Out of compute',
                signature: 'woHiatPcXzGtuCPHMnWGEjatN1TrYCQnDgNuP2Hk35dT4Prh9mPgVaQPNPP5imb19nSVzEkeH1uu8khD8wJN8Q4',
            },
            {
                name: 'Not enough rent',
                signature: '4NoEVe4d9V68qy6wj43WFzv5UgqpWSLp6yZK8DRmqKPxfevfH9nd4BduoVxgZUaeqSu9K8rHBQzVhJWveyRUMruF',
            },
        ],
        title: 'Failed',
    },
];

export const SAMPLE_TRANSACTIONS: readonly SampleTransaction[] = SAMPLE_GROUPS.flatMap(({ samples }) => samples);
