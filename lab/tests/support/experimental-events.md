# Beta Events fixture (`SEP-3415`, local loopback)

This directory models the `io.modelcontextprotocol/events` (`SEP-3415` Final, Beta maturity) `events/list` and stateless `events/poll` surface over local loopback HTTP. This fixture is **not** full runtime integration: no production server, host harness, packaged candidate, or named host consumes these events.

## What the fixture does

- `server/discover` advertises `capabilities.extensions["io.modelcontextprotocol/events"]` with `listChanged: false` on the enabled fixture. Clients include core `clientCapabilities` and may omit the Events key.
- The disabled fixture returns HTTP 404 with JSON-RPC `-32601` for valid `events/*` requests. The shared wire fixture checks `MCP-Protocol-Version`, `Mcp-Method` and request metadata before dispatch. `Mcp-Name` mirrors `params.name` on polls and is absent on list requests. Missing or mismatched routing headers return HTTP 400 with `-32020`.
- `events/list` returns `resultType: "complete"` and event descriptors with `delivery: ["poll"]`, `inputSchema`, and `payloadSchema`.
- An absent or null cursor starts at the current position. Polls filter by name and resource. `maxEvents` limits each page. An age cutoff (`maxAgeMs`) or a cursor from an earlier process yields a gap page with `truncated: true` and a fresh cursor. Resume with that cursor immediately when `hasMore` is true.
- Invalid subscription arguments, poll limits or malformed cursors return `-32602`. Unknown event names return `-32023` with `data.kind: "event"`.
- Polls leave the shared echo handler’s execution log empty. An explicit `tools/call` records one invocation as a positive control.

## What is not verified

- **No real consumer was exercised.** Only local loopback JSON-RPC polls ran in tests.
- **Push and webhook delivery are not implemented.** `events/stream` and `events/subscribe` (plus `whsec_` signatures) remain unexercised here.
- **Event payloads do not grant tool authorization.** Downstream actions still require explicit capability checks.

These limits are declared in `EVENTS_FIXTURE_NOTES` and `EVENTS_FIXTURE_NOT_PROVEN` so a reader cannot mistake a green local test for named-host event delivery.

## Adjacent guidance that stays separate

- Tasks remain a separate negotiated extension (`io.modelcontextprotocol/tasks`), outside the 2026-07-28 core.
- Code Mode is optional and not universal.

## Specification reference

See [SEP-3415](https://modelcontextprotocol.io/seps/3415-events-extension) and the [Beta Events specification](https://github.com/modelcontextprotocol/ext-events/blob/main/specification/beta/events/events.mdx).
