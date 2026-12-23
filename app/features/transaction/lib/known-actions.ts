import type { TransactionWithMeta } from '@entities/transaction-data';
import { JITO_TIP_ACCOUNTS } from '@shared/lib/jito-tip-accounts';
import type { ParsedInstruction } from '@solana/web3.js';

import { type BalanceChange, isNft } from './balance-change';

/**
 * What the transaction did, in the Explorer's own words: `words` open the title, `amounts` and `price` follow them
 * ("Staked 1 SOL for 0.9 JitoSOL"), `tail` closes it ("… from stake"). With no amounts the words are the whole title
 * and the balances go to the line under it. `places` are the accounts the action names itself, for the line under the
 * title ("from stake account A to B"); none when the instruction does not say them.
 */
export type KnownAction = {
    words: string;
    amounts: BalanceChange[];
    price: BalanceChange[];
    tail: string | undefined;
    places?: ActionPlace[] | undefined;
};

/** An account of the action after the words that say what it is to it: "from stake account", "to validator". */
export type ActionPlace = { words: string; address: string };

/** What the signer gave and got, beyond the fee and a tip. */
export type Flows = { paid: BalanceChange[]; received: BalanceChange[] };

/**
 * The action of a transaction, when the Explorer can name it itself. Only the programs and instructions listed below
 * are named: each was read against real transactions, and its name is the Explorer's, not the program's. The author of
 * a program writes its instruction names, so the name of an unlisted one never reaches the title.
 *
 * Any doubt returns nothing, and the title stays built from the balances: a call that is not listed, two different
 * actions, a transfer to an account the action does not use, or balances that moved the other way.
 */
export function getKnownAction(transactionWithMeta: TransactionWithMeta, flows: Flows): KnownAction | undefined {
    const calls = readCalls(transactionWithMeta);
    const transfers = calls.filter(({ key }) => TRANSFERS.has(key));
    const listed = calls.flatMap(call => (TRANSFERS.has(call.key) ? [] : [{ call, entry: findEntry(call) }]));

    const level = Math.max(0, ...listed.map(({ entry }) => entry?.level ?? 0));
    if (level === 0 || listed.some(({ entry }) => entry === undefined)) return undefined;

    // Calls of a lower level serve the action: an account opened for it, fees collected along with a withdrawal.
    const acting = listed.filter(({ entry }) => entry?.level === level);
    const entry = acting.at(0)?.entry;
    if (!entry || acting.some(other => other.entry !== entry)) return undefined;

    // SOL sent to an account of a main action funds it, as a new stake account is funded before it is delegated.
    // Beside a lesser action a transfer is the point of the transaction, and the balances name it.
    const used = new Set(level === MAIN ? acting.flatMap(({ call }) => call.accounts) : []);
    const isPartOfAction = ({ destination }: Call) =>
        destination !== undefined && (TIP_ACCOUNTS.has(destination) || used.has(destination));
    if (!transfers.every(isPartOfAction)) return undefined;

    for (const wording of entry.wordings) {
        const action = wording(flows, acting.length);
        if (!action) continue;
        // Two calls would name two sets of accounts, so only a single call says where.
        const only = acting.length === 1 ? acting.at(0)?.call : undefined;
        const signer = transactionWithMeta.transaction.message.accountKeys.at(0)?.pubkey.toBase58();
        const places = only && entry.places ? entry.places(only.info, signer) : [];
        return places.length > 0 ? { ...action, places } : action;
    }
    return undefined;
}

/** The accounts an instruction names, read from its parsed fields; `signer` pays the fee. */
type Places = (info: Record<string, unknown>, signer: string | undefined) => ActionPlace[];

/** One place a field that holds an address, and none where the field is missing. */
function place(words: string, address: unknown): ActionPlace[] {
    return typeof address === 'string' ? [{ address, words }] : [];
}

type Wording = (flows: Flows, count: number) => KnownAction | undefined;

/** Level 0 only sets the transaction up. Of the others the highest present is the action; the lower ones serve it. */
type Entry = { level: 0 | 1 | 2 | 3; wordings: Wording[]; places?: Places };

const MAIN = 3;

type Call = {
    key: string;
    program: string;
    accounts: string[];
    destination: string | undefined;
    info: Record<string, unknown>;
};

const TIP_ACCOUNTS = new Set(JITO_TIP_ACCOUNTS);
const TRANSFERS = new Set(['system:transfer', 'system:transferWithSeed']);

function findEntry({ key, program }: Call): Entry | undefined {
    return SETUP_PROGRAMS.has(program) ? SETUP : ACTIONS.get(key);
}

/**
 * The top-level calls, each keyed by its program and instruction. The RPC parses the built-in programs and names them
 * itself (`stake:delegate`). Another program is keyed by its address and the name it logs as it starts, the way an
 * Anchor program does; a call that logs none has an empty name and matches nothing.
 */
function readCalls({ meta, transaction }: TransactionWithMeta): Call[] {
    const logs = meta?.logMessages ?? [];
    const callCounts = new Map<string, number>();
    return transaction.message.instructions.map((instruction): Call => {
        const address = instruction.programId.toBase58();
        if ('parsed' in instruction) return readParsedCall(instruction, address);

        const call = callCounts.get(address) ?? 0;
        callCounts.set(address, call + 1);
        const invoke = `Program ${address} invoke [1]`;
        const logged = logs.flatMap((line, index) => (line === invoke ? [logs.at(index + 1) ?? ''] : [])).at(call);
        const name = logged?.startsWith(LOGGED_NAME) ? logged.slice(LOGGED_NAME.length) : '';
        return {
            accounts: instruction.accounts.map(account => account.toBase58()),
            destination: undefined,
            info: {},
            key: `${address}:${name}`,
            program: address,
        };
    });
}

const LOGGED_NAME = 'Program log: Instruction: ';

function readParsedCall({ parsed, program }: ParsedInstruction, address: string): Call {
    // A memo is parsed to its text, every other instruction to its type and its fields.
    if (typeof parsed !== 'object' || parsed === null) {
        return { accounts: [], destination: undefined, info: {}, key: `${program}:memo`, program: address };
    }
    const info: Record<string, unknown> = typeof parsed.info === 'object' && parsed.info !== null ? parsed.info : {};
    const { destination } = info;
    return {
        accounts: Object.values(info).filter(value => typeof value === 'string'),
        destination: typeof destination === 'string' ? destination : undefined,
        info,
        key: `${program}:${String(parsed.type)}`,
        program: address,
    };
}

function money(changes: BalanceChange[]): BalanceChange[] {
    return changes.filter(change => !isNft(change));
}

/** The signer only gave: "Staked 1 SOL". An NFT that came back is the receipt of a position, not a purchase. */
function pays(words: string, tail?: string): Wording {
    return ({ paid, received }) => {
        const amounts = money(paid);
        return amounts.length > 0 && money(received).length === 0 ? { amounts, price: [], tail, words } : undefined;
    };
}

/** The signer only got: "Withdrew 1 SOL from stake". */
function gets(words: string, tail?: string): Wording {
    return ({ paid, received }) => {
        const amounts = money(received);
        return amounts.length > 0 && money(paid).length === 0 ? { amounts, price: [], tail, words } : undefined;
    };
}

/** The signer gave one thing for another: "Staked 1 SOL for 0.9 JitoSOL". */
function trades(words: string): Wording {
    return ({ paid, received }) => {
        const amounts = money(paid);
        const price = money(received);
        return amounts.length > 0 && price.length > 0 ? { amounts, price, tail: undefined, words } : undefined;
    };
}

/** The signer got one new NFT, for a price or for nothing: "Minted Mad Lad #1 for 6.9 SOL". */
function mints(words: string): Wording {
    return ({ paid, received }) => {
        const [item, ...others] = received;
        if (!item || others.length > 0 || !isNft(item) || paid.some(isNft)) return undefined;
        return { amounts: [item], price: paid, tail: undefined, words };
    };
}

/** The whole title, with no amounts in it. Without `many` a transaction that repeats the action is not named. */
function says(one: string, many?: (count: number) => string): Wording {
    return (_, count) => {
        const words = count === 1 ? one : many?.(count);
        return words === undefined ? undefined : { amounts: [], price: [], tail: undefined, words };
    };
}

/** Not when the signer paid: the payment is then what the transaction was for. */
const unpaid =
    (wording: Wording): Wording =>
    (flows, count) =>
        money(flows.paid).length === 0 ? wording(flows, count) : undefined;

const onlyTokens =
    (wording: Wording): Wording =>
    (flows, count) => {
        const action = wording(flows, count);
        return action?.amounts.every(({ kind }) => kind === 'token') ? action : undefined;
    };

const SETUP: Entry = { level: 0, wordings: [] };
const alone = (...wordings: Wording[]): Entry => ({ level: 1, wordings });
const minor = (...wordings: Wording[]): Entry => ({ level: 2, wordings });
const main = (...wordings: Wording[]): Entry => ({ level: MAIN, wordings });

function program(id: string, entries: Record<string, Entry>): [string, Entry][] {
    return Object.entries(entries).map(([name, entry]) => [`${id}:${name}`, entry]);
}

// Programs that never act for the signer, whatever the instruction: limits, a token account to receive in.
const SETUP_PROGRAMS = new Set([
    'ComputeBudget111111111111111111111111111111',
    'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
]);

const BURNED = main(onlyTokens(pays('Burned')));
const MINTED = main(onlyTokens(gets('Minted')));

const DEPOSITED = main(pays('Deposited'));
const BORROWED = main(gets('Borrowed'));
const REPAID = main(pays('Repaid'));
const WITHDREW = main(gets('Withdrew'));

const ADDED_LIQUIDITY = main(pays('Added', 'to a liquidity pool'));
const REMOVED_LIQUIDITY = main(gets('Withdrew', 'from a liquidity pool'));
const COLLECTED_POOL_FEES = minor(gets('Collected', 'in pool fees'));

const CLOSED_LIMIT_ORDER = main(says('Closed a limit order'));

const MINTED_COMPRESSED_NFT = main(says('Minted a compressed NFT', count => `Minted ${count} compressed NFTs`));
const TRANSFERRED_COMPRESSED_NFT = main(
    says('Transferred a compressed NFT', count => `Transferred ${count} compressed NFTs`),
);

const LISTED_NFT = main(says('Listed an NFT for sale', count => `Listed ${count} NFTs for sale`));
const CANCELLED_LISTING = main(says('Cancelled an NFT listing', count => `Cancelled ${count} NFT listings`));
const MINTED_NFT = main(mints('Minted'));

const ACTIONS = new Map<string, Entry>([
    ...program('system', {
        advanceNonce: SETUP,
        allocate: SETUP,
        allocateWithSeed: SETUP,
        assign: SETUP,
        assignWithSeed: SETUP,
        createAccount: SETUP,
        createAccountWithSeed: SETUP,
    }),
    ...program('spl-token', {
        burn: BURNED,
        burnChecked: BURNED,
        closeAccount: minor(unpaid(says('Closed a token account', count => `Closed ${count} token accounts`))),
        initializeAccount: SETUP,
        initializeAccount2: SETUP,
        initializeAccount3: SETUP,
        mintTo: MINTED,
        mintToChecked: MINTED,
        syncNative: SETUP,
    }),
    ...program('spl-memo', {
        memo: alone(says('Wrote a memo', count => `Wrote ${count} memos`)),
    }),
    ...program('stake', {
        deactivate: {
            ...main(says('Deactivated a stake account', count => `Deactivated ${count} stake accounts`)),
            places: ({ stakeAccount }) => place('stake account', stakeAccount),
        },
        delegate: {
            ...main(
                pays('Staked'),
                says('Delegated a stake account', count => `Delegated ${count} stake accounts`),
            ),
            places: ({ voteAccount }) => place('to validator', voteAccount),
        },
        initialize: SETUP,
        initializeChecked: SETUP,
        // SOL that leaves the stake account for someone else is a transfer, which the balances name.
        withdraw: {
            ...main(gets('Withdrew', 'from stake')),
            // The signer's own wallet needs no naming: the title says the signer got it.
            places: ({ stakeAccount, destination }, signer) => [
                ...place('from stake account', stakeAccount),
                ...(destination === signer ? [] : place('to', destination)),
            ],
        },
    }),
    ...program('bpf-upgradeable-loader', {
        deployWithMaxDataLen: main(says('Deployed a program')),
        initializeBuffer: SETUP,
        upgrade: {
            ...main(says('Upgraded a program')),
            places: ({ programAccount }) => place('program', programAccount),
        },
        write: main(says('Uploaded program code')),
    }),
    // SPL Stake Pool: liquid staking, as Jito and other pools run it.
    ...program('SPoo1Ku8WFXoNDMHPsrGSTSG1Y47rzgn41SLUNakuHy', {
        DepositSol: main(trades('Staked')),
    }),
    // Kamino Lend
    ...program('KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD', {
        BorrowObligationLiquidity: BORROWED,
        BorrowObligationLiquidityV2: BORROWED,
        DepositReserveLiquidityAndObligationCollateral: DEPOSITED,
        DepositReserveLiquidityAndObligationCollateralV2: DEPOSITED,
        RefreshObligation: SETUP,
        RefreshObligationFarmsForReserve: SETUP,
        RefreshReserve: SETUP,
        RefreshReservesBatch: SETUP,
        RepayObligationLiquidity: REPAID,
        RepayObligationLiquidityV2: REPAID,
        WithdrawObligationCollateralAndRedeemReserveCollateral: WITHDREW,
        WithdrawObligationCollateralAndRedeemReserveCollateralV2: WITHDREW,
    }),
    // marginfi v2
    ...program('MFv2hWf31Z9kbCa1snEPYctwafyhdvnV7FZnsebVacA', {
        LendingAccountBorrow: BORROWED,
        LendingAccountDeposit: DEPOSITED,
        LendingAccountRepay: REPAID,
        LendingAccountWithdraw: WITHDREW,
    }),
    // Drift
    ...program('dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH', {
        Deposit: DEPOSITED,
        Withdraw: WITHDREW,
    }),
    // Raydium concentrated liquidity
    ...program('CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK', {
        // An order that was filled and one that was cancelled close the same way.
        CloseLimitOrder: CLOSED_LIMIT_ORDER,
        ClosePosition: SETUP,
        DecreaseLimitOrder: CLOSED_LIMIT_ORDER,
        DecreaseLiquidityV2: REMOVED_LIQUIDITY,
        IncreaseLiquidityV2: ADDED_LIQUIDITY,
        OpenLimitOrder: main(says('Opened a limit order')),
        OpenPositionV2: ADDED_LIQUIDITY,
        OpenPositionWithToken22Nft: ADDED_LIQUIDITY,
    }),
    // Orca Whirlpools
    ...program('whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc', {
        ClosePosition: SETUP,
        ClosePositionWithTokenExtensions: SETUP,
        CollectFees: COLLECTED_POOL_FEES,
        CollectFeesV2: COLLECTED_POOL_FEES,
        CollectReward: COLLECTED_POOL_FEES,
        CollectRewardV2: COLLECTED_POOL_FEES,
        DecreaseLiquidity: REMOVED_LIQUIDITY,
        DecreaseLiquidityV2: REMOVED_LIQUIDITY,
        IncreaseLiquidity: ADDED_LIQUIDITY,
        IncreaseLiquidityV2: ADDED_LIQUIDITY,
        OpenPosition: SETUP,
        OpenPositionWithMetadata: SETUP,
        OpenPositionWithTokenExtensions: SETUP,
        UpdateFeesAndRewards: SETUP,
    }),
    // Meteora DLMM
    ...program('LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo', {
        AddLiquidityByStrategy: ADDED_LIQUIDITY,
        AddLiquidityByStrategy2: ADDED_LIQUIDITY,
        AddLiquidityOneSide: ADDED_LIQUIDITY,
        ClaimFee: COLLECTED_POOL_FEES,
        ClaimFee2: COLLECTED_POOL_FEES,
        ClosePosition: SETUP,
        ClosePosition2: SETUP,
        ClosePositionIfEmpty: SETUP,
        InitializeBinArray: SETUP,
        InitializePosition: SETUP,
        InitializePosition2: SETUP,
        InitializePositionPda: SETUP,
        RemoveLiquidity2: REMOVED_LIQUIDITY,
        RemoveLiquidityByRange: REMOVED_LIQUIDITY,
        RemoveLiquidityByRange2: REMOVED_LIQUIDITY,
    }),
    // Bubblegum: compressed NFTs
    ...program('BGUMAp9Gq7iTEuizy4pqaxsTyUCBK68MDfK752saRPUY', {
        MintToCollectionV1: MINTED_COMPRESSED_NFT,
        MintV1: MINTED_COMPRESSED_NFT,
        MintV2: MINTED_COMPRESSED_NFT,
        Transfer: TRANSFERRED_COMPRESSED_NFT,
        TransferV2: TRANSFERRED_COMPRESSED_NFT,
    }),
    // Magic Eden v2. A buy with no sale executed is a bid, which this table does not name.
    ...program('M2mx93ekt1fmXSVkTrUL9xVFHkmME8HTUi5Cyc5aF7K', {
        CancelSell: CANCELLED_LISTING,
        CoreCancelSell: CANCELLED_LISTING,
        CoreSell: LISTED_NFT,
        Mip1CancelSell: CANCELLED_LISTING,
        Mip1Sell: LISTED_NFT,
        Sell: LISTED_NFT,
    }),
    // Tensor marketplace
    ...program('TCMPhJdwDryooaGtiocG1u3xcYbRpiJzb283XfCZsDp', {
        List: LISTED_NFT,
        ListCore: LISTED_NFT,
    }),
    // Magic Eden Launchpad and Metaplex Candy Guard
    ...program('CMZYPASGWeTz7RNGHaRJfCq2XQ5pYK6nDvVQxzkH51zb', { MintNftMip1: MINTED_NFT }),
    ...program('Guard1JwRhJkVH6XZhzoYxeBVQe872VH6QggF4BWmS9g', { MintV2: MINTED_NFT }),
    // Jupiter DCA
    ...program('DCA265Vj8a9CEuX1eb1LWRnDT7uK6q1xMipnNyatn23M', {
        OpenDcaV2: main(says('Opened a DCA order')),
    }),
    // Jupiter governance: the vote record is made by the governor, the vote is cast by the locker.
    ...program('GovaE4iu227srtG2s3tZzB4RmWBzw8sTwrCLZz7kN7rY', { NewVote: SETUP }),
    ...program('voTpe3tHQ7AjQHMapgSue2HJFAh2cGsdokqN3XqmVSj', {
        CastVote: main(says('Voted on a proposal', count => `Voted on ${count} proposals`)),
    }),
    // Squads v4
    ...program('SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf', {
        ProposalApprove: main(says('Approved a multisig proposal')),
    }),
    // Streamflow
    ...program('strmRqUCoQUgGUan5YhzUZa6KqdzwX5L6FpUxfmKg5m', {
        Create: main(says('Created a token stream')),
        Withdraw: main(gets('Withdrew', 'from a token stream')),
    }),
    // Pyth push oracle
    ...program('pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT', {
        UpdatePriceFeed: main(says('Updated a price feed', count => `Updated ${count} price feeds`)),
    }),
]);
