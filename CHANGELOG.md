# Changelog

## 0.4.1 (ChatGPT plugin directory)

- Publish [0.4.1](docs/submission/0.4.1.md) on the existing ChatGPT listing with Yifei Fang as plugin author and developer. The bundled skill and its references match GitHub `v0.4.0` byte for byte.

## 0.4.0

- Refresh extension and host recipes as assessed on `2026-12-18`: update OpenAI native entrypoints to `OpenAI MCP Extensions 0.3.0` (`0.2.2` and `0.3.0`, adding `deepLink` URL patterns, domain verification, `openai/notifications/navigate` vs mobile host-context updates, mobile `ui/message` resource-link parity, annotations, `localNetwork`/`loopbackNetwork` permissions, resource pickers, and `requestFormInput`), and update Tasks/Events selection to Final `SEP-3415` (`io.modelcontextprotocol/events` Beta with `events/list`, `events/poll`, `events/stream`, `events/subscribe`, and `-32023`..`-32027`).
- Add the new official Authorization Extensions (`ext-auth`) recipe covering Stable `io.modelcontextprotocol/oauth-client-credentials` and `io.modelcontextprotocol/enterprise-managed-authorization` (`ID-JAG` token exchange), preserving per-tool/per-resource authorization ownership.
- Upgrade the Lab to `@modelcontextprotocol/sdk` `1.32.3`, `zod` `4.6.7`, `vite` `7.3.8` and `vitest` `5.1.2`. After `npm audit fix`, two moderate `minimatch` advisories affect three packages. The audit reports zero critical or high findings.
- Validate Events routing, pagination, replay gaps and explicit tool execution on loopback. Exercise the `deepLink` opening through the local SDK bridge and check canonical hostnames and ports.
- Publish the deterministic 35-file ZIP and SHA-256 checksum in the [v0.4.0 GitHub release](https://github.com/IndelibleVivi/mcp-boundary/releases/tag/v0.4.0). Pin the bilingual installation examples to `v0.4.0`.
- Unify the Glazed Porcelain & Warm Field Note visual system across skill/plugin icons (`icon-400.png`, `composer-icon.png`, `logo.png`, `mark.svg`), `v0.4.0` social card, bilingual repository banners (`brand/exports/banner*.png`), all four `site/` routes, and `mcp-boundary-demo.html`.
- Preserve the plugin boundary: no MCP server, app connector, authentication flow, analytics, telemetry, or distributed runtime dependency.

## 0.3.0

- Add self-contained Skills distribution, Cloudflare authorization/proxy, OpenAI entrypoint, and Tasks/Events recipes while keeping one pure distributed skill.
- Refresh extension maturity and host observations, separating the Beta Skills specification from SEP lifecycle status and dated host behavior.
- Add local fixtures and independent checks for the six original core evaluation cases; no model results exist for those six.
- Preserve the October comparison as a dated three-case observation: no skill `2/3`, released `0.2.0` `3/3`, and the initial and final candidate `3/3`, without claiming incremental advantage.
- Restore the Lab source, package, browser, clean-package, and isolated-runtime validation lane as repository evidence without adding Lab runtime to the plugin.
- Adopt the portable root manifest with inline OpenAI presentation and a generated legacy compatibility projection from one author source.
- Publish `0.3.0` on the existing public plugin listing, with the OpenAI short description within 30 characters and the public support URL included.
- Preserve the plugin boundary: no MCP server, app connector, authentication flow, analytics, telemetry, or distributed runtime dependency.

## 0.2.0

- Establish MCP Boundary as one continuing project with a single distributed `$mcp-boundary` skill, the maintained Field Guide under `guide/`, and the executable Field Lab under `lab/`.
- Rework the skill around the live MCP path: active callers and entrypoints, protocol and transport ownership, capability/effect authorization, migration retirement, source/package/runtime reconciliation, named-host evidence ceilings, and a proportional stop rule.
- Move current Guide validators outside the frozen historical `mcp-server-engineering` snapshot and add repository-local skill schema validation for author and generated packages.
- Add unified provenance, licensing, CI, behavior-evaluation cases, and deterministic packaging for the 29-file pure-skill plugin.
- Replace the public website with a four-route bilingual product and engineering-library experience, with responsive interaction checks and a portable standalone build.
- Preserve the plugin boundary: no server, app connector, authentication flow, analytics, telemetry, or runtime dependency is added.
- Do not claim comparative improvement over no-skill or the historical skill; the registered behavior comparison remains unexecuted.

## 0.1.0

- Publish the initial pure-skill MCP Boundary plugin, deterministic package, source provenance, website, and bounded static fixtures.
