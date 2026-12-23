List of programs by Noah Gundotra

compr6CUsB5m2jS4Y3831ztGSTnDpnKJTKS95d64XVq
cTokenmWW8bLPjZEBAUgYy3zKxQZW6VKi7bqNFEVv3m
cmtDvXumGCrqC1Age74AVPhSRVXJMd8PJS91L8KbNCK
BGUMAp9Gq7iTEuizy4pqaxsTyUCBK68MDfK752saRPUY
waveQX2yP3H1pVU8djGvEHmYg8uamQ84AuyGtpsrXTF
ProgM6JCCvbYkfKqJYHePx4xxSUSqJp7rh8Lyv7nk7S

Squads legacy multisig fixtures (vendored from each program's on-chain Anchor IDL PDA, pre-0.30 spec):

- `anchor/anchor-legacy-squads-v3-SMPLecH534NA9acpos4G6x7uf3LWbCAwZQE9e8ZekMu.json` — `squads_mpl`
- `anchor/anchor-legacy-squads-v4-SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf.json` — `squads_multisig_program`
- `accounts/squads-v3-multisig-*.json` / `accounts/squads-v4-multisig-*.json` — real mainnet multisig account snapshots (base64), decoded in `model/__tests__/squads-legacy-decode.spec.ts`.

TODO(@hoodieshq): anchor/reference-0.30.json is a malformed copy of a GitHub example — `metadata.spec` is missing (anchor >= 0.30 always emits it). Replace it with a real IDL or add the spec field.
