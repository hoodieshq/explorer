# Proposal: State what the program claims, and check the claim against the balances

## Why

The author of a program writes its instruction names, and anyone can deploy a program. A header that repeats such a name as its own statement lends the Explorer's authority to it: a program can call an instruction `Claim Reward` and take tokens. Without the name, the header of a transaction that moved no balance states only that it was signed.

The header therefore keeps the balances as its title and adds three levels under it:

1. **Quiet.** The name of the action is quoted as the program's word. A name that holds a link, bait or characters outside printable ASCII is not shown.
2. **Note.** The name promises money and the signer only paid: the header states both.
3. **Warning.** Another account got control of the signer's assets, or the transaction involves an account of `FLAGGED_ACCOUNTS_WARNING` that is not a known program. The programs of that list are ones whose upgrade key leaked after most of their trades.

Alternatives considered:

- **The program's name for the action as the title.** Rejected: the title is read as the Explorer's statement.
- **A "suspected fraud" label.** Rejected: a name and a balance do not prove intent, and a wrong label accuses an honest program. The note states the two facts.
- **A "verified, no fraud" mark.** Rejected: the rules are public, so an author can avoid them. The absence of a note is not a proof of safety.
- **A language model that judges the text.** Rejected: the text of the program is part of the model's input, and the balances need no model.
- **A note when the name promises a payment and the signer received money.** Rejected: 14 of 871 sampled transactions matched, and the ones read were ordinary trades.

### Measured

`getTransactionSignals` over 18,214 non-vote transactions of 56 mainnet blocks from one week, with no IDL names: 2,677 quotes, no note, 8 warnings of an approval left in force and no flagged account. No sampled transaction is a known fraud, so the share of fraud that the rules catch is unknown.

## What Changes

- `app/features/transaction/lib/transaction-signals.ts` returns the claim, the grants of control and the flagged accounts.
- `TransactionSignalsNotes` renders them under the title.

## Impact

- The rules do not compare the name of a program with the names of known programs, so a program that names itself after another is not marked.
- The amounts show the token symbol that `useTokenInfos` returns, which can come from on-chain metadata. A token that copies the symbol of another is not marked here.
- A grant is read from instructions the RPC parses. An approval through a program that keeps its own delegates is not seen.
