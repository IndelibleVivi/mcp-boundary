---
profile_id: async-selection-2026-10-15
profile_version: 3
assessed_at: 2026-12-18
language: en
language_peer: async-selection-2026-10-15.zh-CN.md
---

# Tasks, Events and Code Mode selection

Base: `2026-07-28` / explicit host compatibility. Extension/spec: `Tasks Beta; Events Beta (SEP-3415 Final); SEP-3392 observed 2026-12-18`. First assessed: `2026-10-15`. Reassessed: `2026-12-18`.

Choose by the work's initiator. Ordinary calls serve short work; negotiated Tasks continue initiated operations; negotiated `io.modelcontextprotocol/events` (`SEP-3415`) subscribes to upstream events by poll, push or webhook; consider Code Mode for substantial composition. Do not add a resident service to distribute the skill.

Maturity stage remains separate from the selected protocol revision: both Tasks and Events are **Beta** under SEP-3392. A Final SEP fixes the accepted design record; Beta still requires checking actual host/client support in the extension client matrix rather than inferring universal availability from the identifier.

## Integration

Both Tasks and Events sit outside the July core (`2026-07-28`+). For **Tasks**, server discovery and per-request client capabilities opt into `io.modelcontextprotocol/tasks`. Never return `resultType: "task"` without client support. Persist the task before responding; retain identity across restart; use `tasks/get`, `tasks/update` for outstanding input, and cooperative `tasks/cancel`. Cancellation does not undo completed effects.

For **Events (`SEP-3415`)**, servers advertise `capabilities.extensions["io.modelcontextprotocol/events"]` (with optional `listChanged`) in `server/discover`; unadvertised servers answer `events/*` with `-32601`. `events/list` returns `{ name, delivery, inputSchema, payloadSchema }` (`delivery` is a non-empty subset of `"poll" | "push" | "webhook"`, with additive schema evolution). `events/poll` starts from `cursor: null` ("start from now", returning empty `events[]` and fresh `cursor`), `events/stream` pushes over an active stream, and `events/subscribe` registers TTL-scoped HTTPS webhooks with `whsec_` secrets. Five general-purpose error codes carry typed `data`: `-32023` `NotFound`, `-32024` `Forbidden`, `-32025` `ResourceExhausted`, `-32026` `Unsupported` (`schema_changed`), and `-32027` `CallbackEndpointError`. Event delivery never authorizes subsequent tool side effects.

## Positive example and counterexample

Clients wait for the server advertisement before calling `events/*`. Core `clientCapabilities` is required on every request. Its Events key is optional. On Streamable HTTP, mirror the revision and method in `MCP-Protocol-Version` and `Mcp-Method`. Send `Mcp-Name` for poll, stream, subscribe and unsubscribe using `params.name`. Omit it for `events/list`. A missing or mismatched routing header yields HTTP 400 with `-32020`.

The Lab checks `server/discover`, `events/list`, `events/poll`, disabled support (HTTP 404, `-32601`), invalid arguments (`-32602`) and unknown names (`-32023`). Polling filters by event name and resource. Save the new cursor even on an empty page. Drain pages while `hasMore` is true. A `maxAgeMs` cutoff or restart can create a gap. Treat `truncated: true` as a signal to reconcile state and resume with the new cursor. The local echo handler records zero calls during delivery and one after an explicit `tools/call`.

See the Cloudflare profile for Code Mode selection and its nested-upstream exclusion. Measure completed tasks, rework and unnecessary operations.

Run the local positive/counterexample lane from the repository root; inspect its [fixture source](../../lab/tests/support/experimental-events.ts) and [runner](../../lab/scripts/run-lab-fixtures.ts).

```bash
cd lab
npm run test:fixtures
npm test -- tests/unit/experimental-events.test.ts
```

## Evidence ceiling

This profile and its Lab fixture verify the local `events/list` and `events/poll` wire contract, not a named-host push/webhook consumer, HMAC webhook verification or a real Tasks host.

Sources:

- <https://modelcontextprotocol.io/seps/3392-extension-lifecycle>
- <https://modelcontextprotocol.io/extensions/tasks/overview>
- <https://modelcontextprotocol.io/extensions/events/overview>
- <https://modelcontextprotocol.io/seps/3415-events-extension>
- <https://github.com/modelcontextprotocol/ext-events/blob/main/specification/beta/events/events.mdx>
- <https://modelcontextprotocol.io/extensions/client-matrix>
