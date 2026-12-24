# Quellar

**[中文文档 → README.zh-CN.md](README.zh-CN.md)**

A backend-free CKB asset overview and lock migration tool. Connect your wallet, see every asset across all your CKB addresses, and migrate assets from any lock to a new one — e.g. from deprecated PW Lock / legacy Omnilock EVM to modern Omnilock, or to a quantum-resistant SPHINCS+ lock — with full conservation proofs before you sign.

![Asset overview](docs/images/overview-en.png)

## What it does

- **Asset overview** — total/free/occupied capacity, xUDT & sUDT token balances, mNFT collections, Spore/DOB objects, and everything else that occupies your cells, clearly labeled as migratable, pending, or read-only.
- **Multi-address wallets** — EVM wallets map to several CKB addresses (Omnilock, legacy Omnilock EVM, PW Lock). All of them are listed with balances; pick any as the migration source.
- **Verifiable migration** — every migration transaction is fully constructed in your browser and displayed before signing: inputs, outputs, capacity balance equation (`in = out + fee`), per-asset conservation rows, cell deps, witness sizes, and the raw transaction. After signing, the raw transaction must be byte-identical to what you reviewed, and witnesses may only gain the lock signature — any other change (including cobuild actions or `input_type`/`output_type`) aborts before broadcast.
- **Execution tracking** — after broadcast, the transaction is tracked live (tx pool → proposed → confirmed / rejected) and a persistent local receipt keeps the full record, including what was deliberately excluded and why.

## Safety model

- **No backend.** Everything runs in your browser. No keys, no uploads — receipts live in your browser's local storage only.
- **Indexing is not construction.** [CKBadger](https://github.com/janx/ckbadger) is used for display names and aggregation only; transaction construction always re-reads live cells through CCC / CKB node RPC.
- **Unknown typed cells are never silently migrated.** Anything the engine cannot apply a conservation rule to (DAO, identity assets, contract/Type ID cells, unparsable or non-standard protocols) is explicitly listed as excluded — never dropped, never guessed.

## Current migration scope

| Asset | Status |
|---|---|
| Plain CKB capacity | ✅ merged to target |
| Standard 16-byte UDT (xUDT / sUDT) | ✅ migrated with amount conservation |
| Transferable mNFT | ✅ per-item configure/state checks |
| Spore / DOB + clusters (V1 & V2) | ✅ with cobuild actions; V2 witness verified on-chain |
| NervosDAO | 🔒 read-only (two-phase withdrawal; not supported in the current version) |
| DID / identity assets | 🔒 read-only by design |
| Source locks | Any lock the connected wallet controls (verified on testnet: PW Lock, legacy Omnilock EVM, Secp256k1 Blake160, SPHINCS+ via a Khie post-quantum account). Read-only preview is available for PW Lock / Omnilock EVM only; every transaction must pass a node dry-run before broadcast |

Verified on testnet with real signed transactions, e.g. a single transaction migrating plain CKB + a V2 spore + its cluster ([`0x43aa917c…`](https://explorer.ckbccc.com/testnet/tx/0x43aa917c83b94243a57abc110d15549d14f2fe4f44eb2fd4614209a716504db9)) and a legacy Omnilock migration ([`0xc2c9aa80…`](https://explorer.ckbccc.com/testnet/tx/0xc2c9aa801b195973361e4818591586aae9451f51ba4c18f18e23847e21d69ed5)). See [`docs/frontend-architecture.md`](docs/frontend-architecture.md) for the full boundary list.

## Development

```bash
pnpm install
pnpm dev        # local dev server
pnpm typecheck  # strict TS check
pnpm build      # production build
```

Stack: React 19 + TypeScript + Vite, [`@ckb-ccc/connector-react`](https://github.com/ckb-devrel/ccc) for wallet connection, signing, and chain access. No state beyond the browser.

## Project layout

```
src/
  App.tsx             # shell: wallet, address selector, overview
  MigrationPanel.tsx  # plan builder UI, execution timeline, receipts
  TxActivity.tsx      # local receipt list with live chain tracking
  lib/
    migration.ts      # migration engine: classification, construction, conservation
    model.ts          # shared types, formatting and explorer links
    overview.ts       # overview orchestration (CKBadger first, node fallback)
    nodeOverview.ts   # node-RPC fallback overview + lock identification
    ckbadger.ts       # CKBadger presentation indexing
    sphincs.ts        # SPHINCS+ deployments & lock identification (until CCC ships KnownScript)
    receipts.ts       # local receipt persistence + chain status polling
    i18n.tsx          # bilingual zh/en dictionaries (no hard-coded UI strings)
docs/
  prd.md                  # product requirements
  frontend-architecture.md# architecture decisions & migration boundaries
design/                 # visual direction exploration (Clarity Pastel)
```

## License

MIT
