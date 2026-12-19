---
profile_id: openai-entrypoints-2026-10-15
profile_version: 3
assessed_at: 2026-12-18
language: en
language_peer: openai-entrypoints-2026-10-15.zh-CN.md
---

# OpenAI native entrypoints

Base: `2026-07-28` / explicit host compatibility. Extension/spec: `OpenAI MCP Extensions 0.3.0 (0.2.2 on 2026-12-10; 0.3.0 on 2026-12-15)`. First assessed: `2026-10-15`. Reassessed: `2026-12-18`.

Use for an App opened from navigation, a thread tab, a matching HTTP/HTTPS link or a file. The upstream matrix describes expected platform support. Web means Work browser and excludes classic ChatGPT. At assessment, global/thread entries span Desktop, Work browser, iOS and Android; file handlers, `deepLink` URL entrypoints, Desktop annotations, extended sandbox permissions (`localNetwork`, `loopbackNetwork`), `openai/files/open` and Desktop WebMCP list Desktop only. This is documentation, not a host test by this repository.

## Integration

Register global/thread/file/`deepLink` entries in tool `_meta["openai/ui"].entrypoints` alongside shared `_meta.ui.resourceUri`. Global/thread opens send `{}`. Both schema and handler must accept it and return a useful initial view. Let the user select context before validating and executing dependent actions; never fabricate identity or grants. Render the initial tool result without a gratuitous duplicate call.

A `deepLink` entrypoint matches HTTP/HTTPS URL patterns (FQDN or leading `*.` only; Desktop ignores IP addresses and `localhost`) and invokes the tool with `DeepLinkInput` (`{ url: string }`); verified origins publish `/.well-known/openai-deep-link-association.json`, and Desktop prompts for an unverified match when the user has no saved viewer. File entries likewise have a separate file argument contract. App-relative deep links (`{codex|chatgpt}://plugins/.../app/{tool}?path=...`) deliver initial URLs in `hostContext["openai/deepLink"].url`, then update via `openai/notifications/navigate` on Desktop/Web (avoid double-handling deprecated compatibility `ui/notifications/host-context-changed` there) and via `ui/notifications/host-context-changed` on iOS/Android. Hosts without native entries must still complete the promised function through ordinary tool calls with useful model-visible results.

## Adjacent host capabilities

Desktop adds `document.modelContext` WebMCP (ChatGPT excludes SDK `App.registerTool()`), `localNetwork`/`loopbackNetwork` sandbox permissions paired with `connectDomains`, `openai/files/open` gated by `hostCapabilities.experimental["openai/files"]`, and standard Browser Annotation API support. Desktop and Web also support `openai/occludingRects`, `document.title` / `<link rel="icon">` tab overrides, `openai/description` on attachments, and `openai/title` on embedded resources. Work browser mentions support connected hosted-app resource search without Desktop file grants; `0.3.0` requires `capabilities.extensions["openai/mentions"]` with MCP resource links only.

As of `0.2.2` and `0.3.0`, iOS and Android support resource links in `ui/message`, named context groups (`_meta["openai/group"].title`) and settings actions (`OpenAISettingsGroup`). Use `content` for explicit attachments and `structuredContent` for background state; each `ui/update-model-context` replaces that instance's prior context. Forms adopt `OpenAIResourceFormField` / `resource_input`, `x-openai-thumbnail`, `x-openai-groups`, `x-openai-accept-options-property`, and `requestFormInput` / `request_form_input` on `2026-07-28`+ (`zod ^4.6.6` in TypeScript; `pip`, quick actions and `preferredModelDisplayMode` removed). Request strings for exact large integers and decimal text. These are documented capabilities, not local or named-host observations.

## Positive example and counterexample

The Lab opens with empty arguments, then accepts user context; ordinary calls work without entrypoint capabilities. It also validates `deepLink` URL patterns and `DeepLinkInput`, checks canonical hostnames and effective ports, rejects `localhost`/IP/non-HTTP patterns, and exercises Desktop/Web `openai/notifications/navigate` deduplication against deprecated host-context updates. Compare a schema requiring context to isolate why model-mediated use succeeds while direct opening fails. Invalid input remains rejected.

Packaging separately uses portable root `plugin.json`, with OpenAI presentation in `extensions.com.openai.interface`. The inline object replaces the compatibility overlay as a whole. Generate root and `.codex-plugin/plugin.json` from one author source; verify icons, prompts, identity and ZIP consistency. The fixed `skills/` directory discovers skills without adding MCP runtime.

Run the local positive/counterexample lane from the repository root; inspect its [fixture source](../../lab/tests/support/openai-entrypoint.ts) and [runner](../../lab/scripts/run-lab-fixtures.ts).

```bash
cd lab
npm run test:fixtures
```

An additional local browser check uses the installed MCP Apps SDK bridge to render the independent resource, verifying one initial call and the next call after user selection. A second page opens a `deepLink` with one tool call and checks the visible target against the full URL returned through the bridge. The sandbox retains `allow-scripts`; the action button calls through the bridge instead of relying on native form submission. Requires installed bundled Playwright Chromium:

```bash
npm run test:entrypoint-view
```

## Evidence ceiling

Local calls and archive checks do not establish sidebar admission, domain-verification fetch, host rendering, installation or activation. Record public listing and candidate source versions separately.

Sources:

- <https://github.com/openai/mcp-extensions/blob/main/CHANGELOG.md>
- <https://github.com/openai/mcp-extensions/blob/main/docs/spec.md>
- <https://developers.openai.com/plugins/build/plugins>
