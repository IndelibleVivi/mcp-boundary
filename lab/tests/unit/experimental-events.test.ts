import { afterEach, describe, expect, it } from "vitest";
import {
  callEventsRpc,
  EVENTS_ERROR_CODES,
  EVENTS_FIXTURE_NOTES,
  EVENTS_FIXTURE_NOT_PROVEN,
  EVENTS_LIST_METHOD,
  EVENTS_POLL_METHOD,
  EVENTS_SAMPLE_NAME,
  MCP_EVENTS_EXTENSION_ID,
  MCP_TASKS_EXTENSION_ID,
  startEventsFixture,
  type EventsHttpFixture,
} from "../support/experimental-events.js";

import { startHttpFixture } from "../support/loopback.js";
import {
  buildWireRequest,
  callWire,
  WIRE_TOOL_NAME,
} from "../support/wire-2026-07-28.js";

const subscription = {
  name: EVENTS_SAMPLE_NAME,
  arguments: { resource: "doc:42" },
};

async function poll(
  server: EventsHttpFixture,
  options: Record<string, unknown> = {},
) {
  const response = await callEventsRpc(server.endpoint, EVENTS_POLL_METHOD, {
    ...subscription,
    ...options,
  });
  expect(response.status).toBe(200);
  return (
    response.json as {
      result: {
        events: Array<{ eventId: string }>;
        cursor: string;
        truncated: boolean;
        hasMore: boolean;
      };
    }
  ).result;
}

const running: EventsHttpFixture[] = [];

afterEach(async () => {
  await Promise.all(running.splice(0).map((fixture) => fixture.close()));
});

async function fixture(enabled: boolean): Promise<EventsHttpFixture> {
  const server = await startEventsFixture({ enabled });
  running.push(server);
  return server;
}

describe("SEP-3415 io.modelcontextprotocol/events local loopback fixture", () => {
  it("omits the extension from server/discover and returns -32601 when disabled", async () => {
    const server = await fixture(false);
    expect(server.capabilities.deliveryModes).toEqual([]);
    expect(server.capabilities.status).toBe("disabled");

    const discover = await callEventsRpc(
      server.endpoint,
      "server/discover",
      {},
    );
    const discoverResult = (
      discover.json as {
        result: { capabilities: { extensions: Record<string, unknown> } };
      }
    ).result;
    expect(discoverResult.capabilities.extensions).toEqual({});

    const listRes = await callEventsRpc(
      server.endpoint,
      EVENTS_LIST_METHOD,
      {},
    );
    expect(listRes.status).toBe(404);
    const error = (listRes.json as { error: { code: number } }).error;
    expect(error.code).toBe(EVENTS_ERROR_CODES.methodNotFound);
    expect(() =>
      server.emit({
        eventId: "evt_0",
        name: EVENTS_SAMPLE_NAME,
        data: { resource: "doc:42", version: 1 },
      }),
    ).toThrow();
  });

  it("advertises io.modelcontextprotocol/events, lists schemas, and delivers occurrences via cursor poll", async () => {
    const server = await fixture(true);
    expect(server.capabilities.status).toBe("beta");
    expect(server.capabilities.extensionId).toBe(MCP_EVENTS_EXTENSION_ID);

    const discover = await callEventsRpc(
      server.endpoint,
      "server/discover",
      {},
    );
    const discoverResult = (
      discover.json as {
        result: { capabilities: { extensions: Record<string, unknown> } };
      }
    ).result;
    expect(
      discoverResult.capabilities.extensions[MCP_EVENTS_EXTENSION_ID],
    ).toEqual({
      listChanged: false,
    });

    const list = await callEventsRpc(server.endpoint, EVENTS_LIST_METHOD, {});
    const listResult = (
      list.json as {
        result: {
          resultType: string;
          events: Array<{ name: string; delivery: string[] }>;
        };
      }
    ).result;
    expect(listResult.resultType).toBe("complete");
    expect(listResult.events[0]?.name).toBe(EVENTS_SAMPLE_NAME);
    expect(listResult.events[0]?.delivery).toEqual(["poll"]);

    // Emit before bootstrap; cursor: null starts from now and must not replay prior events.
    server.emit({
      eventId: "evt_old",
      name: EVENTS_SAMPLE_NAME,
      data: { resource: "doc:42", version: 1 },
    });

    const bootstrap = await callEventsRpc(server.endpoint, EVENTS_POLL_METHOD, {
      name: EVENTS_SAMPLE_NAME,
      arguments: { resource: "doc:42" },
      cursor: null,
    });
    const bootResult = (
      bootstrap.json as {
        result: {
          resultType: string;
          events: unknown[];
          cursor: string;
          hasMore: boolean;
        };
      }
    ).result;
    expect(bootResult.resultType).toBe("complete");
    expect(bootResult.events).toEqual([]);
    expect(typeof bootResult.cursor).toBe("string");

    server.emit({
      eventId: "evt_new",
      name: EVENTS_SAMPLE_NAME,
      data: { resource: "doc:42", version: 2 },
    });
    server.emit({
      eventId: "evt_other",
      name: EVENTS_SAMPLE_NAME,
      data: { resource: "doc:99", version: 1 },
    });

    const poll = await callEventsRpc(server.endpoint, EVENTS_POLL_METHOD, {
      name: EVENTS_SAMPLE_NAME,
      arguments: { resource: "doc:42" },
      cursor: bootResult.cursor,
    });
    const pollResult = (
      poll.json as {
        result: {
          resultType: string;
          events: Array<{
            eventId: string;
            name: string;
            data: { resource: string; version: number };
          }>;
          cursor: string;
          truncated: boolean;
          hasMore: boolean;
          nextPollMs: number;
        };
      }
    ).result;
    expect(pollResult.resultType).toBe("complete");
    expect(pollResult.events).toHaveLength(1);
    expect(pollResult.events[0]?.eventId).toBe("evt_new");
    expect(pollResult.events[0]?.data).toEqual({
      resource: "doc:42",
      version: 2,
    });
    expect(pollResult.truncated).toBe(false);
    expect(pollResult.hasMore).toBe(false);
    expect(pollResult.nextPollMs).toBe(5000);
    // Delivering an event never executes downstream server tools automatically.
    expect(server.state.executedToolEffects).toEqual([]);
  });

  it("rejects invalid arguments with -32602 and unknown event names with -32023", async () => {
    const server = await fixture(true);
    const invalidArgs = await callEventsRpc(
      server.endpoint,
      EVENTS_POLL_METHOD,
      {
        name: EVENTS_SAMPLE_NAME,
        arguments: { wrongKey: "doc:42" },
        cursor: null,
      },
    );
    expect((invalidArgs.json as { error: { code: number } }).error.code).toBe(
      EVENTS_ERROR_CODES.invalidParams,
    );

    const unknownEvent = await callEventsRpc(
      server.endpoint,
      EVENTS_POLL_METHOD,
      {
        name: "unknown.event",
        arguments: { resource: "doc:42" },
        cursor: null,
      },
    );
    const unknownError = (
      unknownEvent.json as { error: { code: number; data?: { kind?: string } } }
    ).error;
    expect(unknownError.code).toBe(EVENTS_ERROR_CODES.notFound);
    expect(unknownError.data).toEqual({ kind: "event" });
  });

  it("sends the HTTP routing headers and can omit the client extension declaration", async () => {
    const receiver = await startHttpFixture(() => ({ body: "{}" }));
    try {
      const endpoint = receiver.origin + "/mcp";
      await callEventsRpc(endpoint, EVENTS_LIST_METHOD);
      await callEventsRpc(endpoint, EVENTS_POLL_METHOD, subscription, {
        includeExtensionCapability: false,
      });
      const [listRequest, pollRequest] = receiver.requests;
      expect(listRequest!.headers["mcp-name"]).toBeUndefined();
      expect(listRequest!.headers["mcp-method"]).toBe(EVENTS_LIST_METHOD);
      expect(pollRequest!.headers).toMatchObject({
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2026-07-28",
        "mcp-method": EVENTS_POLL_METHOD,
        "mcp-name": EVENTS_SAMPLE_NAME,
      });
      expect(
        JSON.parse(pollRequest!.body).params._meta[
          "io.modelcontextprotocol/clientCapabilities"
        ],
      ).toEqual({});
    } finally {
      await receiver.close();
    }
  });

  it("validates headers and core metadata before dispatch and counts real tool calls", async () => {
    const server = await fixture(true);
    const request = { method: EVENTS_POLL_METHOD, params: subscription, id: 1 };
    for (const override of [
      { protocolVersionHeader: null },
      { methodHeader: EVENTS_LIST_METHOD },
      { nameHeader: null },
      { nameHeader: "other" },
      {
        method: EVENTS_LIST_METHOD,
        params: {},
        nameHeader: EVENTS_SAMPLE_NAME,
      },
    ]) {
      const response = await callWire(
        server.endpoint,
        buildWireRequest({ ...request, ...override }),
      );
      expect(response).toMatchObject({
        status: 400,
        json: { error: { code: -32020 } },
      });
    }
    const missing = await callWire(
      server.endpoint,
      buildWireRequest({ ...request, clientCapabilities: null }),
    );
    expect(missing).toMatchObject({
      status: 400,
      json: { error: { code: -32602 } },
    });
    const optional = await callEventsRpc(
      server.endpoint,
      EVENTS_POLL_METHOD,
      subscription,
      { includeExtensionCapability: false },
    );
    expect(optional.json).toMatchObject({ result: { events: [] } });
    expect(server.state.executedToolEffects).toEqual([]);
    await callWire(
      server.endpoint,
      buildWireRequest({
        method: "tools/call",
        params: { name: WIRE_TOOL_NAME },
        id: 2,
      }),
    );
    expect(server.state.executedToolEffects).toEqual([WIRE_TOOL_NAME]);
  });

  it("matches name and resource and drains each page exactly once", async () => {
    const server = await fixture(true);
    const { cursor } = await poll(server);
    const data = { resource: "doc:42", version: 2 };
    server.emit({ name: "document.created", eventId: "unrelated", data });
    server.emit({ name: EVENTS_SAMPLE_NAME, eventId: "first", data });
    server.emit({ name: EVENTS_SAMPLE_NAME, eventId: "second", data });
    const first = await poll(server, { cursor, maxEvents: 1 });
    expect(first).toMatchObject({
      events: [{ eventId: "first" }],
      hasMore: true,
      truncated: false,
    });
    const second = await poll(server, { cursor: first.cursor, maxEvents: 1 });
    expect(second).toMatchObject({
      events: [{ eventId: "second" }],
      hasMore: false,
    });
    expect((await poll(server, { cursor: second.cursor })).events).toEqual([]);
  });

  it("signals an age gap with a fresh cursor and resumes at the first retained event", async () => {
    const server = await fixture(true);
    const { cursor } = await poll(server);
    const data = { resource: "doc:42", version: 2 };
    server.emit({
      name: EVENTS_SAMPLE_NAME,
      eventId: "expired",
      data,
      timestamp: "2020-01-01T00:00:00Z",
    });
    server.emit({ name: EVENTS_SAMPLE_NAME, eventId: "recent", data });
    const gap = await poll(server, { cursor, maxAgeMs: 60000 });
    expect(gap).toMatchObject({ events: [], truncated: true, hasMore: true });
    expect(gap.cursor).not.toBe(cursor);
    const next = await poll(server, { cursor: gap.cursor, maxAgeMs: 60000 });
    expect(next).toMatchObject({
      events: [{ eventId: "recent" }],
      truncated: false,
      hasMore: false,
    });
  });

  it("resets a cursor from a previous process and continues with new events", async () => {
    const previous = await fixture(true);
    const { cursor } = await poll(previous);
    const server = await fixture(true);
    const gap = await poll(server, { cursor });
    expect(gap).toMatchObject({ events: [], truncated: true, hasMore: false });
    expect(gap.cursor).not.toBe(cursor);
    server.emit({
      name: EVENTS_SAMPLE_NAME,
      eventId: "later",
      data: { resource: "doc:42", version: 3 },
    });
    expect(await poll(server, { cursor: gap.cursor })).toMatchObject({
      events: [{ eventId: "later" }],
      truncated: false,
    });
  });

  it("rejects malformed cursors and invalid poll limits", async () => {
    const server = await fixture(true);
    for (const options of [
      { cursor: "bad" },
      { cursor: 0 },
      { maxAgeMs: -1 },
      { maxEvents: 0 },
      { maxEvents: 1.5 },
    ]) {
      const response = await callEventsRpc(
        server.endpoint,
        EVENTS_POLL_METHOD,
        { ...subscription, ...options },
      );
      expect(response.json).toMatchObject({ error: { code: -32602 } });
    }
  });

  it("keeps limits explicit instead of implying named-host push/webhook delivery", () => {
    const joined = EVENTS_FIXTURE_NOTES.join(" ");
    expect(joined).toContain("Beta SEP-3415 extension");
    expect(joined).toContain("Push streams (events/stream), webhook callbacks");
    expect(joined).toContain("never grants implicit authorization");
    expect(EVENTS_FIXTURE_NOT_PROVEN).toContain(
      "named-host event consumer behavior",
    );
    expect(MCP_TASKS_EXTENSION_ID).toBe("io.modelcontextprotocol/tasks");
    expect(MCP_EVENTS_EXTENSION_ID).toBe("io.modelcontextprotocol/events");
  });
});
