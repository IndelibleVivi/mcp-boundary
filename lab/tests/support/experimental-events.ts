import { randomUUID } from "node:crypto";
import { postJson } from "./loopback.js";
import { buildWireRequest, startWireFixture } from "./wire-2026-07-28.js";

/**
 * Beta Events (`SEP-3415`, `io.modelcontextprotocol/events`) local HTTP fixture.
 *
 * Official facts (assessed 2026-12-18 against Final `SEP-3415` and
 * `ext-events` Beta specification for MCP `2026-07-28`):
 * - Server advertises `capabilities.extensions["io.modelcontextprotocol/events"]`
 *   in `server/discover`. Servers not offering Events reply to `events/*` with
 *   JSON-RPC `-32601` (Method not found).
 * - `events/list` returns `resultType: "complete"` and event descriptors with
 *   non-empty `delivery` modes (`"poll" | "push" | "webhook"`), `inputSchema`,
 *   and `payloadSchema`.
 * - `events/poll` with `cursor: null` starts from "now" (`events: []` plus a
 *   fresh opaque `cursor`). Subsequent polls with that `cursor` return matching
 *   `EventOccurrence` items (`{ eventId, name, timestamp, data }`), updated
 *   `cursor`, `truncated`, `hasMore`, and `nextPollMs`.
 * - Error codes: `-32602` (`InvalidParams`) and `-32023` (`NotFound` with
 *   `data: { kind: "event" }`).
 * - Security invariant: delivering an event occurrence never executes tool side
 *   effects on the server without explicit downstream authorization.
 *
 * This is a local surrogate, not push (`events/stream`), signed webhook
 * (`events/subscribe`), or named-host consumer evidence.
 */

export const MCP_TASKS_EXTENSION_ID = "io.modelcontextprotocol/tasks";
export const MCP_EVENTS_EXTENSION_ID = "io.modelcontextprotocol/events";
export const EVENTS_LIST_METHOD = "events/list";
export const EVENTS_POLL_METHOD = "events/poll";
export const EVENTS_SAMPLE_NAME = "document.updated";

export const EVENTS_ERROR_CODES = {
  methodNotFound: -32601,
  invalidParams: -32602,
  notFound: -32023,
  forbidden: -32024,
  resourceExhausted: -32025,
  unsupported: -32026,
  callbackEndpointError: -32027,
} as const;

export interface EventsCapabilities {
  readonly status: "disabled" | "beta";
  readonly extensionId: typeof MCP_EVENTS_EXTENSION_ID;
  readonly spec: "SEP-3415";
  readonly deliveryModes: readonly ("poll" | "push" | "webhook")[];
  readonly consumer: null;
  readonly pushStream: "not_implemented";
  readonly webhookDelivery: "not_implemented";
  readonly signatures: "not_implemented";
}

export interface EmittedEvent {
  readonly eventId: string;
  readonly name: string;
  readonly timestamp: string;
  readonly data: {
    readonly resource: string;
    readonly version: number;
  };
}

export interface EventsFixtureOptions {
  readonly enabled: boolean;
}

export interface EventsHttpFixture {
  readonly endpoint: string;
  readonly capabilities: EventsCapabilities;
  readonly notes: readonly string[];
  readonly notProven: readonly string[];
  readonly state: {
    readonly emitted: EmittedEvent[];
    readonly executedToolEffects: string[];
  };
  emit(event: Omit<EmittedEvent, "timestamp"> & { timestamp?: string }): void;
  close(): Promise<void>;
}

export const EVENTS_FIXTURE_NOTES: readonly string[] = [
  "Events (`io.modelcontextprotocol/events`) is a Beta SEP-3415 extension on MCP 2026-07-28, outside the core spec.",
  "Local fixture exercises server/discover negotiation, events/list, and stateless events/poll with opaque cursors.",
  "Push streams (events/stream), webhook callbacks (events/subscribe), and HMAC signatures are not implemented here.",
  "No named-host event consumer was exercised.",
  "Tasks remain a separate negotiated extension (io.modelcontextprotocol/tasks).",
  "Event delivery never grants implicit authorization for tool side effects.",
];

export const EVENTS_FIXTURE_NOT_PROVEN: readonly string[] = [
  "named-host event consumer behavior",
  "push stream (events/stream) delivery",
  "webhook callback (events/subscribe) and whsec_ signature verification",
];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function jsonRpcResult(id: unknown, result: unknown) {
  return { status: 200, body: JSON.stringify({ jsonrpc: "2.0", id, result }) };
}

function jsonRpcError(
  id: unknown,
  code: number,
  message: string,
  data?: unknown,
) {
  return {
    status: 200,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      error: data === undefined ? { code, message } : { code, message, data },
    }),
  };
}

export async function startEventsFixture(
  options: EventsFixtureOptions,
): Promise<EventsHttpFixture> {
  const emitted: EmittedEvent[] = [];
  const generation = randomUUID().replaceAll("-", "");
  const capabilities: EventsCapabilities = {
    status: options.enabled ? "beta" : "disabled",
    extensionId: MCP_EVENTS_EXTENSION_ID,
    spec: "SEP-3415",
    deliveryModes: options.enabled ? ["poll"] : [],
    consumer: null,
    pushStream: "not_implemented",
    webhookDelivery: "not_implemented",
    signatures: "not_implemented",
  };

  const fixture = await startWireFixture({
    capabilities: options.enabled
      ? { [MCP_EVENTS_EXTENSION_ID]: { listChanged: false } }
      : {},
    handle(method, id, params) {
      if (options.enabled) return handleEvents(method, id, params);
    },
  });

  function handleEvents(
    method: string,
    id: unknown,
    params: Record<string, unknown>,
  ) {
    if (method === EVENTS_LIST_METHOD) {
      return jsonRpcResult(id, {
        resultType: "complete",
        events: [
          {
            name: EVENTS_SAMPLE_NAME,
            title: "Document Updated",
            description: "Emitted when a watched document version changes.",
            delivery: ["poll"],
            inputSchema: {
              type: "object",
              properties: {
                resource: { type: "string", minLength: 1 },
              },
              required: ["resource"],
              additionalProperties: false,
            },
            payloadSchema: {
              type: "object",
              properties: {
                resource: { type: "string" },
                version: { type: "integer" },
              },
              required: ["resource", "version"],
              additionalProperties: false,
            },
          },
        ],
      });
    }

    if (method === EVENTS_POLL_METHOD) {
      const name = params.name;
      if (typeof name !== "string" || name.length === 0) {
        return jsonRpcError(
          id,
          EVENTS_ERROR_CODES.invalidParams,
          "Invalid event name",
        );
      }
      if (name !== EVENTS_SAMPLE_NAME) {
        return jsonRpcError(
          id,
          EVENTS_ERROR_CODES.notFound,
          "Unknown event type",
          {
            kind: "event",
          },
        );
      }
      const args = params.arguments;
      if (
        !isPlainObject(args) ||
        typeof args.resource !== "string" ||
        args.resource.length === 0 ||
        Object.keys(args).some((key) => key !== "resource")
      ) {
        return jsonRpcError(
          id,
          EVENTS_ERROR_CODES.invalidParams,
          "Invalid subscription arguments",
        );
      }

      const { cursor, maxAgeMs, maxEvents = 50 } = params;
      if (
        typeof maxEvents !== "number" ||
        !Number.isSafeInteger(maxEvents) ||
        maxEvents < 1 ||
        (maxAgeMs !== undefined &&
          (typeof maxAgeMs !== "number" ||
            !Number.isSafeInteger(maxAgeMs) ||
            maxAgeMs < 0))
      ) {
        return jsonRpcError(
          id,
          EVENTS_ERROR_CODES.invalidParams,
          "Invalid poll limits",
        );
      }

      const batch: EmittedEvent[] = [];
      function page(offset: number, truncated: boolean, hasMore: boolean) {
        return jsonRpcResult(id, {
          resultType: "complete",
          events: batch,
          cursor: generation + ":" + offset,
          truncated,
          hasMore,
          nextPollMs: 5000,
        });
      }

      if (cursor == null) return page(emitted.length, false, false);
      // The previous fixture issued process-local seq:N cursors with no generation.
      const parsed =
        typeof cursor === "string" && /^(seq|[0-9a-f]{32}):(\d+)$/.exec(cursor);
      if (!parsed || !Number.isSafeInteger(Number(parsed[2]))) {
        return jsonRpcError(
          id,
          EVENTS_ERROR_CODES.invalidParams,
          "Invalid cursor",
        );
      }
      if (parsed[1] !== generation) return page(emitted.length, true, false);
      const offset = Number(parsed[2]);
      if (offset > emitted.length) {
        return jsonRpcError(
          id,
          EVENTS_ERROR_CODES.invalidParams,
          "Invalid cursor position",
        );
      }

      const floor = maxAgeMs === undefined ? -Infinity : Date.now() - maxAgeMs;
      let truncated = false;
      for (let i = offset; i < emitted.length; i++) {
        const event = emitted[i]!;
        if (event.name !== name || event.data.resource !== args.resource)
          continue;
        if (Date.parse(event.timestamp) < floor) {
          // Report a gap on its own page, including out-of-order timestamps.
          if (batch.length > 0) return page(i, false, true);
          truncated = true;
          continue;
        }
        if (truncated || batch.length === maxEvents)
          return page(i, truncated, true);
        batch.push(event);
      }
      return page(emitted.length, truncated, false);
    }
  }

  return {
    endpoint: fixture.endpoint,
    capabilities,
    notes: EVENTS_FIXTURE_NOTES,
    notProven: EVENTS_FIXTURE_NOT_PROVEN,
    state: {
      emitted,
      executedToolEffects: fixture.state.executed,
    },
    emit(event) {
      if (!options.enabled) {
        throw new Error("Events extension is not enabled.");
      }
      const timestamp = event.timestamp ?? new Date().toISOString();
      if (!Number.isFinite(Date.parse(timestamp)))
        throw new Error("Invalid event timestamp");
      emitted.push({ ...event, timestamp });
    },
    close: () => fixture.close(),
  };
}

export async function callEventsRpc(
  endpoint: string,
  method: string,
  params: Record<string, unknown> = {},
  options: { includeExtensionCapability?: boolean; id?: number } = {},
) {
  const { body, headers } = buildWireRequest({
    method,
    id: options.id ?? 1,
    params,
    clientCapabilities:
      options.includeExtensionCapability === false
        ? {}
        : { extensions: { [MCP_EVENTS_EXTENSION_ID]: {} } },
  });
  return postJson(endpoint, body, headers);
}
