# OpenAI native entrypoints

Use for a user opening an App directly from navigation, a thread tab, a matching HTTP/HTTPS link or a file. First assessed 2026-10-15; reassessed 2026-12-18 against OpenAI MCP Extensions `0.3.0` (`0.2.2` on 2026-12-10, `0.3.0` on 2026-12-15); this is host guidance, not the shared MCP Apps contract.

## Choose the surface and invocation

The advertised platform matrix's Web means Work browser and excludes classic ChatGPT. At the assessed source, global/thread entries span Desktop, Work browser, iOS and Android; file handlers, `deepLink` URL entrypoints, Desktop annotations, extended sandbox permissions (`localNetwork`, `loopbackNetwork`), `openai/files/open`, and Desktop WebMCP remain Desktop-only. This is documented expected support, not a runtime receipt. Recheck the exact host/version and capability before promising an entrypoint.

A tool registers entrypoints under `_meta["openai/ui"].entrypoints`, alongside the shared `_meta.ui.resourceUri`. Global and thread opens deliver `{}` arguments. Required model-filled context can therefore break direct opens. Provide an initial view that explains the available action and lets the user select or enter context. Keep context-dependent fields optional at open; validate them when the user invokes the dependent action. Never fill missing identity or grants with defaults.

```json
{
  "name": "open_workspace",
  "title": "Workspace inspector",
  "inputSchema": {
    "type": "object",
    "properties": {
      "context": {"type": "string"},
      "url": {"type": "string"}
    },
    "additionalProperties": false
  },
  "_meta": {
    "ui": {"resourceUri": "ui://boundary/workspace"},
    "openai/ui": {
      "entrypoints": [
        {"type": "global"},
        {"type": "thread"},
        {"type": "deepLink", "patterns": ["https://docs.example.com/items/*"]}
      ]
    }
  }
}
```

A `type: "deepLink"` entrypoint opens matching HTTP or HTTPS links clicked in Desktop local threads and passes `DeepLinkInput` (`{ url: string }`). Every pattern MUST use `http` or `https` with a fully qualified hostname or leading `*.` wildcard; Desktop ignores IP addresses, `localhost`, and other hostname wildcards. Keep `url` optional if shared on a global/thread tool, or register a dedicated `deepLink` tool that requires `url` and validates scheme, normalized hostname, effective port and path before executing effects. Preserve the full input URL, including query and fragment. Sites can authorize matching apps without an approval prompt via `https://<domain>/.well-known/openai-deep-link-association.json` (`targets: [{ mcpUrl } | { appId }]`). Desktop can also reuse a saved viewer. Otherwise an unverified match prompts for `Allow once` or `Always allow`. A file entrypoint likewise has a separate file argument contract; do not impose the empty-object rule on it.

App-relative deep links use `{codex|chatgpt}://plugins/{pluginId}[@{marketplace}]/app/{toolName}?path={encodedAppRelativePath}` (decoded `path` begins with `/` and omits `#` fragments). Read the opening URL from `hostContext["openai/deepLink"].url`. For subsequent link clicks on Desktop and Web, handle `openai/notifications/navigate` (`params.url`); on iOS and Android, handle `ui/notifications/host-context-changed` updating `openai/deepLink`. Because Desktop and Web still emit the deprecated compatibility host-context update alongside `openai/notifications/navigate`, branch or deduplicate carefully so one link never navigates twice.

Return useful initial `content`/`structuredContent` for `{}` and render that result without an automatic duplicate call. Context selection performs the next validated action. If the host has no native entrypoints, a normal tool call must still achieve the promised result. Keep model-visible text sufficient to continue when UI capability is absent.

## Verify the path

Check empty arguments at the schema and handler, render/select/continue in the local fixture, verify that `DeepLinkInput` opens the requested target on the first render with a single call, check URL pattern boundaries and deduplicate navigation updates, and call the same ordinary tool with explicit context and with no entrypoint metadata. Assert malformed input still fails. A local opening flow proves those mechanisms; it does not prove sidebar admission, domain-verification fetch, real host rendering, file grants or policy. Collect an exact host observation only under authorization.

## Select adjacent host capabilities

Desktop WebMCP uses `document.modelContext`; feature-detect that API when app-local tools are required, because ChatGPT does not support MCP Apps SDK `App.registerTool()`. Keep server tools as the ordinary path for server effects. Extended sandbox permissions (`localNetwork`, `loopbackNetwork`) belong under `_meta["openai/ui"].permissions` paired with explicit `_meta.ui.csp.connectDomains`; do not treat sandbox permission as application auth. Desktop apps can also request `openai/files/open` only when `hostCapabilities.experimental["openai/files"]` is advertised, and fullscreen apps on Desktop and Web can read `openai/occludingRects` to keep controls clear of the floating composer. Desktop and Web also honor `document.title` and `<link rel="icon">` for tab identity, while file viewer tabs default to filename.

For model context, `content` represents what the user explicitly attaches (`openai/description` supported below title on Desktop/Web) and `structuredContent` supplies background state (`openai/title` supported on embedded resources). Optional content-block `_meta["openai/group"].title` groups visible attachments (supported across Desktop, Web, iOS and Android as of `0.2.2`); this metadata is excluded from model input. Each `ui/update-model-context` replaces the context from that app instance, so preserve the intended full selection rather than treating updates as append-only. Desktop MCP Apps also support element and text annotations via the Browser Annotation API (`custom controls/surfaces` unavailable).

`ui/message` supports `active`/`new` conversation targets and editable drafts (`send: false`) across Desktop, Web, iOS and Android, including resource links and named context groups on mobile as of `0.2.2` (keep checking host capability rather than assuming older `0.2.1` iOS limits). Advertise composer `@mentions` on `capabilities.extensions["openai/mentions"]: { searchTool, searchHint? }` (preferring it over deprecated `_meta["openai/extensions"]["mentions/search"]`); mention search accepts only MCP resource links, and TypeScript search handlers must be registered before connecting.

For extended forms (`0.3.0`), use `OpenAIResourceFormField` / `resource_input` for resource/local file selection (returning Desktop local file/folder URIs without uploading files), `x-openai-thumbnail` (replacing deprecated `x-openai-preview`) with HTTPS URL or base64 data URI, `x-openai-groups` for stepped sections, `x-openai-accept-options-property` for custom submit actions, and `OpenAISettingsGroup` for settings layouts. On MCP `2026-07-28` and later, use `requestFormInput` / `request_form_input` rather than renamed `createElicitInputLegacy` / `elicit_form_legacy`; the TypeScript SDK requires `zod ^4.6.6`, and `pip`, quick actions and `preferredModelDisplayMode` were removed in `0.3.0`. Numeric answers are JSON numbers; request a string for exact large integers or decimal text. Verify the specific capability and host before claiming these paths work.

## Package separately from App capabilities

A pure-skill plugin needs no MCP server to adopt the portable root `plugin.json` format. Keep portable identity at the root and presentation under `extensions.com.openai.interface`. New portable hosts use the inline OpenAI object as a whole; they do not merge missing properties from the optional `.codex-plugin/plugin.json` overlay. Generate that legacy compatibility projection from the same author source so icons, prompts and identity cannot diverge. Discover skills in the fixed `skills/` directory. Do not add hooks, authentication or runtime wiring for a packaging migration.

Sources: [CHANGELOG (`0.3.0` / `0.2.2`)](https://github.com/openai/mcp-extensions/blob/main/CHANGELOG.md), [OpenAI MCP Extensions](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md), [portable packaging and overlay precedence](https://developers.openai.com/plugins/build/plugins).
