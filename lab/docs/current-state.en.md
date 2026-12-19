<!-- docs-pair: current-state; locale: en; mirror: docs/current-state.md -->

# Current state

[简体中文](./current-state.md)

Updated: 2026-12-19

## Classification

Continuing authority: this subtree is maintained inside the MCP Boundary repository. The root `AGENTS.md` owns the repository contract, `src/skills/mcp-boundary/` is the one active distributed skill, and method/protocol profiles are read from the local `guide/` subtree. The rows below record this subtree's historical standalone source and the method baseline its evidence was assessed against.

- Status: `public-source`
- Version: `0.1.0-private.0`
- Current source: `https://github.com/IndelibleVivi/mcp-boundary/tree/main/lab`
- Historical source repository: `https://github.com/IndelibleVivi/mcp-app-production-fieldlab`
- Visibility: public
- Package publication: disabled by `package.json` `private: true`
- Functional license: `SUL-1.0` (source-available; use-restricted)
- Documentation license: `CC-BY-NC-SA-4.0`
- License map: `LICENSING.md`
- GitHub Release: none
- Assessed method baseline: MCP Server Engineering Field Guide `2.0.1`, pinned to commit `dcb2c61a060948f92d35918af43919bdfde8b01a`
- Founding observation: Refrain commit `3e25c4b61eacaad502b4942e285855a7c38871ca`

The historical Field Guide pin records the release this Lab's selected profiles were assessed against; it is not a live method authority. A public source repository is not a companion release, and `FIELDLAB-REGISTER.json` now also records the continuing authority for this subtree.

## Implemented source surfaces

- one deterministic, read-only `inspect_boundary` tool;
- one explicit-version, self-contained MCP App resource whose build closure rejects static/dynamic chunk escape and unsafe asset paths;
- separate model/component-shared output and component-only metadata;
- one canonical declarative evidence policy, scenario prerequisite graph/ceiling validation, and exact scenario-aware receipt validation;
- capability-gated message/download probes: discovery preserves `pending`/terminal distinctions, in-flight actions are disabled with `aria-busy`, and bridge dispositions do not invent an unobserved host cause;
- receipt/scenario schemas preserving exact method rungs, subject identities, evidence references, distinct capability dispositions, and `not_proven`;
- seven boundary scenarios from local resource delivery through owner acceptance;
- declared local-host profiles and an observation ledger that explicitly sets `namedHostSimulation: false`;
- clean-package and isolated-runtime commands;
- layered `SUL-1.0` / `CC-BY-NC-SA-4.0` licensing with private-source/third-party exclusions propagated into runtime candidates;
- Chinese-default plus English-mirror documentation, `DOCS-REGISTER.json`, and a documentation validator limited to structure/shared facts;
- credential-free, read-only root CI workflow source with one Lab runtime-lane entry; its observed remote result is recorded below;
- operator runbooks and a pinned, public-safe Refrain mechanism case study.

## 2026-12 0.4.0 local dependency & fixture update

The 2026-12-18 update for `0.4.0` upgraded `@modelcontextprotocol/sdk` to `1.32.3`, `zod` to `4.6.7`, `vite` to `7.3.8` and `vitest` to `5.1.2` on `skybridge` `1.4.0` and `@modelcontextprotocol/ext-apps` `1.7.5`. Following `npm audit fix`, the December 19 audit reported zero critical or high findings. Two moderate `minimatch` advisories affect three packages (`skybridge` → `@oclif/core` → `minimatch`).

On 2026-12-19 the local lane passed `2` generated-schema checks, `7` scenario validations, `106` unit tests, the production build (resource `662556` bytes, SHA-256 `7dbd402419eda705d670d83880f21ef47169248dcbe4b825fd881c0e075f1d57`), five HTTP loopback fixtures, `5/5` Chromium host tests and `test:entrypoint-view`. The SDK bridge rendered both the empty-argument opening with a user context action and a single-call `deepLink` target. Events checks covered routing, pagination, replay gaps and explicit tool execution.

On macOS with Node `26.7.0` and bundled Chromium, `npm run validate:runtime-lane` verified the four-receipt chain on the implementation revision below. Node `22.23.1` and `24.0.0` each passed 34 focused wire, Events and entrypoint tests plus `test:entrypoint-view`.

- current candidate source revision: `5b067bf963370434505be291ea27d94f2b09427b`
- current candidate file count: `43`
- current bundle digest: `sha256:17543d67fec162b6c0342cba4aed0e03d4ec5cc62e972c903222edc3447fda36`
- remote CI execution: `not_verified`

The prior 2026-11-06 CI [run 42099039334](https://github.com/IndelibleVivi/mcp-boundary/actions/runs/42099039334) verified commit `a8a4dabe3266c6b18fb1db4d8ee51e0fe8dbb827` (`43` files, bundle `sha256:284cdf4a78503c5b52aff3de90d4838c44445cdcf0b052be427d7771f78d2ad6`, resource `552146` bytes / `13e0d52a1cf4b4239459065d508ab934a939ab199d44d943c4e5e543ec13ffb8`) and remains historical `0.3.0` evidence only.

## October 2026 local protocol fixtures

On 2026-10-15, five independent, runnable local fixtures were added and wired into the new `npm run test:fixtures` (`scripts/run-lab-fixtures.ts`); `npm run check` now runs both these unit tests and the fixture runner:

- `wire-2026-07-28`: a tiny 2026-07-28 wire specimen covering per-request `_meta`, `server/discover`, agreement between `MCP-Protocol-Version` / `Mcp-Method` / `Mcp-Name` and the body, and mismatch and unsupported-version rejection;
- `skills-over-mcp`: one skill plus one supporting file, `skills/list` / `skills/get` / `resources/read`, exact per-resource `sha256:` digest and byte size, static snapshot versus live read, and a failed digest that keeps the prior snapshot while tools stay visible;
- `cloudflare-deployment-seam`: read/write business calls both use POST, authorization follows the tool effect/scope/resource rather than the HTTP verb, client and upstream credentials are independent, and a stable operation identity deduplicates a retry after the gateway blocks a result past the effect;
- `openai-entrypoint`: a global/thread entrypoint opens through an ordinary `tools/call` with `{}` and returns initial data, then context is supplied; a host without entrypoints falls back to an ordinary tool call;
- `experimental-events`: a separate local opt-in Events fixture; no real consumer, signature, or replay was verified.

On 2026-10-15, `npm run check` passed on a host with real loopback access: 84 tests, build, the SDK resource smoke, and all five fixture summaries. Separately, `npm run test:entrypoint-view` used the installed MCP Apps SDK bridge and bundled Chromium to verify the independent UI resource, empty-argument initial view, and user-selected context call without a duplicate initial call. No real OAuth library, Gateway, OpenAI importer or named host was exercised. Deduplication isolates principal/tool/resource and binds the payload; storage is confined to one proxy process, without a cross-restart or cross-proxy exactly-once guarantee.

Unified repository [validation run 38636644934](https://github.com/IndelibleVivi/mcp-boundary/actions/runs/38636644934) passed for implementation commit `ca0a118`, including the new loopback fixtures. That historical run predates the current monorepo package/runtime repair and does not verify it.

## Monorepo packaging and November 6 CI history

The Lab now resolves two roots explicitly: the enclosing MCP Boundary Git checkout for committed revision, cleanliness, and detached worktrees; and `lab/` for npm installation, build output, runtime roots, candidates, and ignored receipts. A disposable Git monorepo regression runs the real packager from nested `lab/` and verifies the clean-worktree build plus receipt placement.

The root `lab` CI job runs `npm ci`, installs bundled Playwright Chromium once, and then runs `npm run validate:runtime-lane`. That provider-neutral entry covers source/process checks, the local host matrix, standalone entrypoint view, clean package, and isolated runtime smoke in sequence.

The October 15, 2026 local run covered `2` generated-schema checks, `7` scenario validations and `84` unit tests.

On 2026-11-06, root CI [run 42099039334](https://github.com/IndelibleVivi/mcp-boundary/actions/runs/42099039334) passed the complete lane on clean source commit `a8a4dabe3266c6b18fb1db4d8ee51e0fe8dbb827`: `95` unit tests, `5` Chromium host tests, four HTTP fixtures plus the separate Events fixture, the SDK resource roundtrip, standalone entrypoint view, clean package and isolated runtime smoke. The UI check observed one initial call, one context call and exact resource bytes.

The prior 2026-11-06 candidate identities below belonged to one disposable GitHub Actions Linux runner candidate, not the December candidate or an operator production service:

- prior CI candidate source revision: `a8a4dabe3266c6b18fb1db4d8ee51e0fe8dbb827`
- prior CI candidate file count: `43`
- prior CI bundle digest: `sha256:284cdf4a78503c5b52aff3de90d4838c44445cdcf0b052be427d7771f78d2ad6`
- runner-local runtime receipt: `tmp/receipts/runtime.isolated-readback@1.json`
- proof ceiling: `activated-runtime`, limited to that disposable CI process

## Historical clean-candidate evidence

Historical clean candidate source revision: `5eba892b6be5407b0ac4aa658f398f7b2eec5373`

Historical clean candidate file count: `43`

Historical clean candidate bundle digest: `sha256:2e7dba961f82f120fdbdf68e440f5d64f7d0db89f566bf8ea0ff987026e2b014`

Fresh local verification completed on 2026-08-29 for the review-hardening source/process, declared local-browser, clean-package, and isolated-runtime boundaries. That historical package/runtime proof is pinned to clean implementation commit `5eba892b6be5407b0ac4aa658f398f7b2eec5373`. This file is the subsequent evidence-only documentation update and does not change candidate identity. Earlier `dbab424...` and `ed016da...` candidates remain historical evidence only, not proof for the current revision.

On that historical clean commit, `npm run check` covered:

- register, layered-license, and bilingual-document validation;
- `2` generated-schema checks;
- `7` scenario validations;
- TypeScript typechecking;
- `40` unit tests across `7/7` test files;
- production build;
- real MCP client discovery, tool call, and exact resource roundtrip.

The current `84`-test contract count above describes later maintained test coverage; it is not part of this 2026-08-29 historical candidate record.

The fresh MCP process receipt is local-only at `tmp/receipts/mcp-resource-roundtrip.json` and binds:

- resource: `ui://mcp-app-production-fieldlab/inspect-boundary/v1.html`
- MIME: `text/html;profile=mcp-app`
- bytes: `552146`
- SHA-256: `13e0d52a1cf4b4239459065d508ab934a939ab199d44d943c4e5e543ec13ffb8`
- MCP initialize server version: `0.1.0-private.0`
- source revision: `5eba892b6be5407b0ac4aa658f398f7b2eec5373`
- source dirty: `false`

The browser-host lane passed an exact Playwright JSON attestation for `5/5` Chromium tests covering `restricted`, `capability-success`, `capability-rejected`, pending/terminal capability semantics, keyboard reachability, busy state, and 320px/390px overflow. The host receipt joins the clean source/resource identity above exactly, sets `namedHostSimulation: false`, and has ceiling=`process`.

The current clean committed-tree candidate and isolated readback are:

- candidate: `runtime-candidates/5eba892-fieldlab-review` (ignored/local-only)
- file closure: `43` files, including candidate-owned `scenarios/`, compiled evidence policy, `LICENSE`, `LICENSE-DOCUMENTATION.md`, and `LICENSING.md`
- bundle digest: `sha256:2e7dba961f82f120fdbdf68e440f5d64f7d0db89f566bf8ea0ff987026e2b014`
- canonical SUL-1.0 SHA-256: `c6d0dde0f0463c800e542d7d64237ffef37f43b17004975a558604f17b5d1af1`
- exact read-back resource bytes: `552146`
- exact read-back resource SHA-256: `13e0d52a1cf4b4239459065d508ab934a939ab199d44d943c4e5e543ec13ffb8`
- package receipt: `tmp/receipts/package.clean-revision@1.json` (ignored/local-only)
- validated receipt: `tmp/receipts/runtime.isolated-readback@1.json` (ignored/local-only)
- proof ceiling: `activated-runtime`, limited to the disposable isolated process

The fresh run verified the candidate file/digest closure, candidate-owned full scenario set, transitive joins across the four receipts, production dependency installation, same-origin `/healthz` release identity, package-authoritative MCP version, MCP discovery/tool call/resource readback, component-only projection, and successful child stop plus temporary-projection cleanup before persisting the runtime receipt.

Before the standalone repository was consolidated, GitHub Actions [`Verify` run 33260710317](https://github.com/IndelibleVivi/mcp-app-production-fieldlab/actions/runs/33260710317) completed with `success` on commit `7305e1ddf4491dfa56fe8d653252a81bda0f6da5`. All three historical jobs—`Source and process`, `Local browser host`, and `Clean package and isolated runtime`—passed with check-run annotation count `0`. It remains evidence for that exact historical remote run, not for the current root workflow source.

| Boundary id                   | Status         | Current claim                                                                      |
| ----------------------------- | -------------- | ---------------------------------------------------------------------------------- |
| `source-checks`               | `verified`     | 2026-12-19 local verification · `106` tests and type/build/schema checks; ceiling=`process` |
| `local-protocol-fixtures`     | `verified`     | 2026-12-19 local verification · Five local loopback HTTP protocol fixtures (`SEP-3415` Events + `0.3.0` deepLink); ceiling=`process` |
| `resource-roundtrip`          | `verified`     | 2026-12-19 local verification · Exact SDK resource `662556` bytes (`7dbd402419eda705d670d83880f21ef47169248dcbe4b825fd881c0e075f1d57`); ceiling=`process` |
| `local-host-matrix`           | `verified`     | 2026-12-19 local verification · Five local Chromium host checks + entrypoint-view; ceiling=`process` |
| `clean-runtime-candidate` | `verified` | 2026-12-19 local verification · 43 files built from clean revision `5b067bf` at the `artifact` boundary |
| `isolated-runtime-readback` | `verified` | 2026-12-19 local verification · Four receipts link source, package and resource at the `activated-runtime` boundary |
| `remote-ci-execution` | `not_verified` | Prior run `42099039334` covered `a8a4dab` only |
| `operator-production-runtime` | `not_verified` | No operator service installation or production selection was attempted             |
| `tunnel`                      | `not_verified` | External gate; no credential/profile access or preflight/activation was attempted  |
| `named-host`                  | `not_verified` | External/account gate; no authenticated named-host exercise was attempted          |
| `owner-acceptance`            | `not_verified` | Owner-only gate; no owner observation was requested or recorded                    |
| `release-publication`         | `not_verified` | No GitHub Release or registry/container publication was created                    |

## Remaining gates

Run `npm run validate:runtime-lane` on a clean commit to reproduce the local checks. The `activated-runtime` evidence covers the disposable local process. Remote CI, production selection, container activation, tunnels, named hosts, owner acceptance and publication each require their own observation.
