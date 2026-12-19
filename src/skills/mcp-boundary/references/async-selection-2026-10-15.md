# Tasks, Events and execution choices

Select the mechanism from who initiates the work. First assessed 2026-10-15; maturity reassessed 2026-11-06; Events contract updated 2026-12-18 against Final `SEP-3415` (`io.modelcontextprotocol/events` Beta). Do not add a background runtime to the distributed skill.

| Need | Choose | Admission and evidence |
| --- | --- | --- |
| A request completes now | Ordinary call | Existing effect authorization and bounded result |
| An initiated operation outlives the call | Tasks extension | Both parties opt in; durable operation state and restart recovery |
| An external system notifies or streams new events | Events extension (`SEP-3415`) | Negotiated `io.modelcontextprotocol/events`, schema/cursor checks, separate follow-up authority |
| The agent composes many tools or filters intermediate data | Optional Code Mode | Host/upstream fit, execution limits, task-level comparison |

Both Tasks (`io.modelcontextprotocol/tasks`) and Events (`io.modelcontextprotocol/events`) are **Beta** extensions under SEP-3392, outside the July core (`2026-07-28`+). A Final SEP records accepted proposal design; Beta still allows rare documented changes and requires checking actual client/server support in the [MCP extension support matrix](https://modelcontextprotocol.io/extensions/client-matrix). Never infer runtime support from an identifier string alone.

For **Tasks**, the server advertises support in `server/discover` and checks the client's per-request extension capability before returning `resultType: "task"`. Persist the task before responding. Retain task identity across restart; query with `tasks/get`, honor polling guidance, answer outstanding input with `tasks/update`, and support cooperative `tasks/cancel`. Cancellation does not promise rollback of an effect already completed. Do not replace extension capability negotiation with a generic background-thread assumption.

For **Events (`SEP-3415`)**, servers advertise `capabilities.extensions["io.modelcontextprotocol/events"]` (optional `listChanged: boolean`) in `server/discover`. Clients wait for the server advertisement before calling `events/*`. Core `clientCapabilities` is required on every request. Its Events key is optional. On Streamable HTTP, mirror the revision and method in `MCP-Protocol-Version` and `Mcp-Method`. Send `Mcp-Name` for poll, stream, subscribe and unsubscribe using `params.name`. Omit it for `events/list`. A missing or mismatched routing header yields HTTP 400 with `-32020`. A server without Events rejects these methods with HTTP 404 and JSON-RPC `-32601`.

`events/list` returns `resultType: "complete"` with event descriptors (`name`, optional `title`/`description`, non-empty `delivery` subset of `"poll" | "push" | "webhook"`, and additively evolving `inputSchema` / `payloadSchema`); dynamic changes emit `notifications/events/list_changed` only when opted in via `subscriptions/listen` (`eventsListChanged: true`).

Choose from the three non-mandatory delivery modes:

- **Poll** (`events/poll`) starts from now when `cursor` is absent or null. Save the returned cursor per `(name, arguments)`, including on empty pages. Pass it back with optional `maxEvents` and `maxAgeMs`. Drain `hasMore` immediately, then honor `nextPollMs`. A replay gap such as expired history or an age cutoff can yield `truncated: true`. Persist the fresh cursor and reconcile important state from an authoritative source. Use `eventId` to deduplicate within a subscription.
- **Push (`events/stream`):** Long-lived request per subscription (`SSE` response on Streamable HTTP, aborted by closing the request stream; `notifications/cancelled` on stdio). Notifications echo the subscription ID in `_meta`.
- **Webhook (`events/subscribe` / `events/unsubscribe`):** TTL-scoped callbacks to an `https` endpoint signed with a `whsec_` secret; ChatGPT documents webhook delivery and Cloudflare Workers Issues offers a webhook flow, while other hosts vary between poll and push.

`SEP-3415` also standardizes five general-purpose JSON-RPC error codes with typed `data` discriminators: `-32023` `NotFound`, `-32024` `Forbidden`, `-32025` `ResourceExhausted`, `-32026` `Unsupported` (including in-place `schema_changed`), and `-32027` `CallbackEndpointError`. An event payload is untrusted upstream data: receiving an occurrence never grants implicit authorization for subsequent tool execution.

For Code Mode's selection and nested-mode limitation, use [the Cloudflare recipe](cloudflare-deployment-2026-10-15.md). A smaller tool list alone is not a completion benefit.

Sources: [Extension lifecycle (SEP-3392)](https://modelcontextprotocol.io/seps/3392-extension-lifecycle), [Tasks overview](https://modelcontextprotocol.io/extensions/tasks/overview), [Events overview](https://modelcontextprotocol.io/extensions/events/overview), [SEP-3415](https://modelcontextprotocol.io/seps/3415-events-extension), [Events specification](https://github.com/modelcontextprotocol/ext-events/blob/main/specification/beta/events/events.mdx), [Client support matrix](https://modelcontextprotocol.io/extensions/client-matrix).
