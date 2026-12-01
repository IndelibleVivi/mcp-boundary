# MCP Boundary Lab — Subtree Contract

Inherits root privacy, Git, `src/skills/mcp-boundary/` authority, and `LICENSING.md` (SUL-1.0 + CC BY-NC-SA 4.0) rules from `../AGENTS.md`. Owns the self-contained MCP inspection lab under `lab/`.

## Truth Owners

- **Runtime & View:** `src/server.ts`, `src/resource-contract.ts`, `src/self-contained-view.ts`, `src/views/inspect-boundary.tsx`.
- **Harness & Contracts:** `host-harness/`, `scenarios/`, `schemas/`, `scripts/package-runtime.mjs`.
- **Bilingual Docs:** `DOCS-REGISTER.json` tracks canonical zh-CN / en pairs; keep registered pairs synchronized when changing lab behavior or public explanations.

## Hard Invariants

1. **Self-contained view & resource boundary:** Preserve the explicit resource contract between `server.ts`, `resource-contract.ts`, and `self-contained-view.ts` so UI bundles remain inspectable without external network dependencies.
2. **External provenance boundary:** Refrain founding provenance remains external and must not be embedded or leaked into public `lab/` artifacts or copy.
3. **Retired nested CI:** Do not revive nested workflows inside `lab/`; root `.github/workflows/validate.yml` owns CI.

## Verification

```bash
cd lab && npm ci && npm run check && npm run validate:runtime-lane
```
