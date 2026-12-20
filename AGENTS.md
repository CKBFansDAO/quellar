# Quellar agent notes

## Commands

```bash
pnpm typecheck
pnpm build
pnpm dev --host 127.0.0.1 --port 5173
```

## Product and architecture references

- Product requirements: `docs/prd.md`
- Frontend architecture decisions and migration-engine boundary: `docs/frontend-architecture.md`
- Selected visual direction: Clarity Pastel in `design/v1/`
- Do not copy implementation or visuals from the old Omiga codebase; use it only as product knowledge.

## Commit messages

- Use Conventional Commits prefixes for commit titles: `feat:`, `fix:`, `refactor:`, `docs:`, `style:`, `chore:`, `perf:`, `test:` (English, imperative, no trailing period).

## Implementation rules

- Use CCC capabilities directly where available: wallet connector, signer, client, script metadata, transaction serialization and RPC.
- CKBadger is presentation/index metadata only. Transaction construction must re-read live cells through CCC / CKB node RPC.
- Unknown typed cells default to read-only exclusion; never silently migrate them.
- User-facing copy is bilingual (zh/en) through `src/lib/i18n.tsx` — never hard-code UI strings in components; add keys to both dictionaries. Data-layer generated strings also go through `t()` at generation time. Historical receipts keep the language they were recorded in. Docs may be English or Chinese depending on existing file language.
