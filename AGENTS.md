# MCP Boundary — Repository Contract

Root repository for the portable `mcp-boundary` Skill & plugin (`src/` -> generated `plugins/mcp-boundary/`), plus continuing `guide/` and `lab/` subtrees.

## Source, Generated & Subtree Boundaries

- **Skill & Plugin source:** `src/skills/mcp-boundary/` and `src/plugin/plugin.json` (portable Agent Plugins 1.0.0 inline OpenAI object). Regenerate `plugins/mcp-boundary/` only via `python3 scripts/build_plugin.py --write`—never hand-edit generated output.
- **Plugin shape invariant:** Keep `mcp-boundary` skills-only (no `interface.screenshots`, no MCP server, and no hooks unless explicitly requested by Faye).
- **Continuing subtrees:**
  - `guide/` — provenance (`provenance/UPSTREAMS.lock.json`, `provenance/SOURCES.json`), `tools/guide-validation/`, `evaluations/`, `brand/` & `site/` & `previews/` (Offset+Porcelain identity). **`guide/skill/mcp-server-engineering/` is frozen historical reference—never execute it.**
  - `lab/` — MCP runtime lab (also governed by `lab/AGENTS.md`).
- **CI & publishing:** Only root `.github/workflows/validate.yml` and `.github/workflows/pages.yml` (`pages.yml` publishes `site/` only) are active; nested workflows under `guide/` and `lab/` are retired.
- **Licensing:** `LICENSING.md` (SUL-1.0 for code + CC BY-NC-SA 4.0 for docs). Keep private data, credentials, and raw local transcripts out of Git.

## Verification

```bash
python3 scripts/build_plugin.py --check
python3 -m unittest discover -s tests -p 'test*.py'
python3 tests/static_check.py
skill-validate src/skills/mcp-boundary
skill-validate plugins/mcp-boundary/skills/mcp-boundary
python3 scripts/package_plugin.py
python3 scripts/check_plugin_archive.py
```

- When touching `guide/`, run `guide/` validators (including `VERSION-REGISTER.json` checks).
- When touching `lab/`, run `cd lab && npm ci && npm run check && npm run validate:runtime-lane`.
- In CI, `validate_skill_schema.py` provides the additional schema gate.
