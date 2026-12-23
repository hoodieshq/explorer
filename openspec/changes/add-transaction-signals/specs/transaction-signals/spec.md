## ADDED Requirements

### Requirement: The name of an action SHALL be quoted as the program's word

The transaction header SHALL show the name that a program gives its action as a quotation attributed to the program, and SHALL NOT use it as the title.

#### Scenario: Unknown program with a named action

- **WHEN** the signer paid 0.5 USDC and the program names its instruction `Make Purchase`
- **THEN** the title SHALL state the payment, and a line under it SHALL state that the program calls this “Make Purchase”

#### Scenario: Name with a link

- **WHEN** the name of the instruction holds `usdc-refund.com`
- **THEN** the header SHALL NOT show the name

### Requirement: A name that promises money SHALL be set against what the signer paid

The header SHALL state the contradiction when the one action of a successful transaction is named as incoming money and the signer only paid.

#### Scenario: Claim that only cost the signer

- **WHEN** the only action is named `Claim Reward` and the only balance change of the signer is a loss of 500 USDC
- **THEN** the header SHALL state the name and that the signer only paid 500 USDC

#### Scenario: Claim that paid out

- **WHEN** the only action is named `Claim Reward` and the signer received tokens
- **THEN** the header SHALL quote the name and state no contradiction

### Requirement: Control handed to another account SHALL raise a warning

The header SHALL warn when, at the end of a successful transaction, another account can spend the signer's tokens, owns a token account the signer had before it, or is the program that owns the signer's wallet.

#### Scenario: Approval left in force

- **WHEN** the signer approves a delegate for 7 USDC and the delegate spends nothing in the transaction
- **THEN** the header SHALL warn that the delegate can spend up to 7 USDC

#### Scenario: Approval spent in the same transaction

- **WHEN** the signer approves a delegate and the delegate transfers the whole amount in the same transaction
- **THEN** the header SHALL show no warning

#### Scenario: Flagged account

- **WHEN** an account of the transaction that is not a known program is in `FLAGGED_ACCOUNTS_WARNING`
- **THEN** the header SHALL warn that the transaction involves that account
