import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { entrypointUiAssets } from "../support/entrypoint-ui.js";
import { postJson } from "../support/loopback.js";
import {
  callDeepLinkTool,
  callFixtureTool,
  createAppNavigationTracker,
  createEntrypointHost,
  DEEP_LINK_TOOL_NAME,
  DEEP_LINK_PATTERNS,
  ENTRYPOINT_TOOL_NAME,
  isValidDeepLinkPattern,
  listFixtureTools,
  matchesDeepLinkUrl,
  OPENAI_ALIAS_META_KEYS,
  OPENAI_FIXTURE_UI_URI,
  OPENAI_UI_META_KEY,
  startEntrypointFixture,
  type EntrypointFixture,
} from "../support/openai-entrypoint.js";

const running: EntrypointFixture[] = [];
beforeAll(async () => {
  await entrypointUiAssets();
}, 15_000);

afterEach(async () => {
  await Promise.all(running.splice(0).map((fixture) => fixture.close()));
});

async function fixture(): Promise<EntrypointFixture> {
  const started = await startEntrypointFixture();
  running.push(started);
  return started;
}

function structured(json: unknown): Record<string, unknown> {
  const result = (json as { result?: { structuredContent?: unknown } }).result;
  return (result?.structuredContent ?? {}) as Record<string, unknown>;
}

function errorOf(json: unknown): { code?: number; message?: string } {
  return ((json as { error?: { code?: number; message?: string } }).error ??
    {}) as { code?: number; message?: string };
}

describe("OpenAI entrypoint local fixture (ordinary tools/call)", () => {
  it("serves the exact advertised UI resource rather than the neutral specimen", async () => {
    const server = await fixture();
    const read = await postJson(server.endpoint, {
      jsonrpc: "2.0",
      id: 1,
      method: "resources/read",
      params: { uri: OPENAI_FIXTURE_UI_URI },
    });
    const result = read.json as {
      result: {
        contents: Array<{ uri: string; mimeType: string; text: string }>;
      };
    };
    expect(result.result.contents).toHaveLength(1);
    const resource = result.result.contents[0]!;
    expect(resource.uri).toBe(OPENAI_FIXTURE_UI_URI);
    expect(resource.mimeType).toBe("text/html;profile=mcp-app");
    expect(resource.text).toBe(
      await (await fetch(`${server.origin}/app`)).text(),
    );
    const { tools } = await listFixtureTools(server.endpoint);
    expect(tools).toHaveLength(2);
    for (const tool of tools) {
      expect((tool._meta as Record<string, unknown>).ui).toEqual({
        resourceUri: OPENAI_FIXTURE_UI_URI,
      });
    }
    const missing = await postJson(server.endpoint, {
      jsonrpc: "2.0",
      id: 2,
      method: "resources/read",
      params: { uri: "ui://missing/view" },
    });
    expect(errorOf(missing.json).code).toBe(-32602);
  });
  it("advertises entrypoints and an optional, strict input schema", async () => {
    const server = await fixture();
    const { tools } = await listFixtureTools(server.endpoint);
    const tool = tools.find((entry) => entry.name === ENTRYPOINT_TOOL_NAME)!;
    const meta = tool._meta as Record<string, unknown>;
    expect(meta[OPENAI_ALIAS_META_KEYS.outputTemplate]).toBe(
      OPENAI_FIXTURE_UI_URI,
    );
    expect(meta.ui).toEqual({ resourceUri: OPENAI_FIXTURE_UI_URI });
    expect(meta[OPENAI_UI_META_KEY]).toEqual({
      entrypoints: [{ type: "global" }, { type: "thread" }],
    });

    const schema = tool.inputSchema as Record<string, unknown>;
    expect(schema.additionalProperties).toBe(false);
    expect(Object.keys(schema.properties as object).sort()).toEqual([
      "probeId",
      "scenario",
    ]);
    expect(schema.required).toBeUndefined();
  });

  it("opens with {} to useful initial data, then adds user context", async () => {
    const server = await fixture();
    const host = createEntrypointHost({ entrypoints: true });
    expect(host.visibleEntrypoints(entrypointMeta())).toEqual([
      { type: "global" },
      { type: "thread" },
    ]);

    const initial = await host.openFromEntrypoint(server.endpoint);
    expect(initial.json.error).toBeUndefined();
    const initialData = structured(initial.json);
    expect(initialData.format).toBe("entrypoint-initial@1");
    expect(initialData.needs).toBe("scenario");
    expect(initialData.options).toEqual([
      "resource-delivery",
      "optional-capability",
    ]);
    // No scenario or probe id is fabricated for the user.
    expect(initialData.scenario).toBeUndefined();
    expect(initialData.probeId).toBeNull();

    const contextual = await host.callWithContext(server.endpoint, {
      scenario: "optional-capability",
      probeId: "probe-1",
    });
    const contextualData = structured(contextual.json);
    expect(contextualData.format).toBe("fieldlab-boundary-result@1");
    expect(contextualData.scenario).toBe("optional-capability");
    expect(contextualData.probeId).toBe("probe-1");
    expect(contextualData.evidenceCeiling).toBe("process");
  });

  it("falls back to a normal tools/call on a host without entrypoints", async () => {
    const server = await fixture();
    const host = createEntrypointHost({ entrypoints: false });
    expect(host.surfacesEntrypoints).toBe(false);
    expect(host.visibleEntrypoints(entrypointMeta())).toEqual([]);
    await expect(host.openFromEntrypoint(server.endpoint)).rejects.toThrow();

    const fallback = await host.callWithContext(server.endpoint, {
      scenario: "resource-delivery",
      probeId: "fallback-1",
    });
    expect(structured(fallback.json).probeId).toBe("fallback-1");
  });

  it("keeps global/thread selection in the host, not in the tool metadata", async () => {
    const server = await fixture();
    const threadOnly = createEntrypointHost({
      entrypoints: true,
      kinds: ["thread"],
    });
    expect(threadOnly.visibleEntrypoints(entrypointMeta())).toEqual([
      { type: "thread" },
    ]);
    // The server still declares both entrypoints; selection is a host choice.
    const { tools } = await listFixtureTools(server.endpoint);
    const meta = tools[0]?._meta as Record<string, unknown>;
    expect(
      (meta[OPENAI_UI_META_KEY] as { entrypoints: unknown }).entrypoints,
    ).toEqual([{ type: "global" }, { type: "thread" }]);
  });

  it("rejects unknown fields and wrong types without coercing input", async () => {
    const server = await fixture();
    const extra = await callFixtureTool(server.endpoint, {
      scenario: "resource-delivery",
      extra: "x",
    });
    expect(errorOf(extra.json).message).toBe("unexpected_argument:extra");

    const wrongScenario = await callFixtureTool(server.endpoint, {
      scenario: 5,
    });
    expect(errorOf(wrongScenario.json).message).toBe("invalid_scenario");

    const unknownScenario = await callFixtureTool(server.endpoint, {
      scenario: "not-a-scenario",
    });
    expect(errorOf(unknownScenario.json).message).toBe("invalid_scenario");

    const wrongProbe = await callFixtureTool(server.endpoint, {
      scenario: "resource-delivery",
      probeId: 7,
    });
    expect(errorOf(wrongProbe.json).message).toBe("invalid_probeId");

    const notObject = await callFixtureTool(
      server.endpoint,
      [] as unknown as Record<string, unknown>,
    );
    expect(errorOf(notObject.json).message).toBe("arguments_must_be_an_object");
  });

  it("validates 0.3.0 deepLink patterns, accepts DeepLinkInput, and deduplicates navigation", async () => {
    expect(isValidDeepLinkPattern("https://docs.example.com/items/*")).toBe(
      true,
    );
    expect(isValidDeepLinkPattern("https://*.example.com/doc/*")).toBe(true);
    expect(isValidDeepLinkPattern("http://localhost:3000/items/*")).toBe(false);
    expect(isValidDeepLinkPattern("https://127.0.0.1/items/*")).toBe(false);
    expect(isValidDeepLinkPattern("ftp://docs.example.com/items/*")).toBe(
      false,
    );
    expect(isValidDeepLinkPattern("https://example.*/items/*")).toBe(false);

    const server = await fixture();
    const { tools } = await listFixtureTools(server.endpoint);
    const deepLinkTool = tools.find(
      (entry) => entry.name === DEEP_LINK_TOOL_NAME,
    )!;
    expect((deepLinkTool._meta as Record<string, unknown>).ui).toEqual({
      resourceUri: OPENAI_FIXTURE_UI_URI,
    });
    const deepLinkSchema = deepLinkTool.inputSchema as Record<string, unknown>;
    expect(deepLinkSchema.additionalProperties).toBe(false);
    expect(deepLinkSchema.required).toEqual(["url"]);
    expect(
      (deepLinkTool._meta as Record<string, unknown>)[OPENAI_UI_META_KEY],
    ).toEqual({
      entrypoints: [
        {
          type: "deepLink",
          patterns: [
            "https://docs.example.com/items/*",
            "https://*.example.com/doc/*",
          ],
        },
      ],
    });

    const opened = await callDeepLinkTool(server.endpoint, {
      url: "https://docs.example.com/items/42?tab=boundary",
    });
    expect(opened.json.error).toBeUndefined();
    expect(structured(opened.json)).toEqual({
      format: "deep-link-opened@1",
      url: "https://docs.example.com/items/42?tab=boundary",
      pathname: "/items/42",
    });
    expect(
      (
        opened.json.result as {
          _meta?: unknown;
        }
      )._meta,
    ).toEqual({ ui: { resourceUri: OPENAI_FIXTURE_UI_URI } });

    const rejectedLocalhost = await callDeepLinkTool(server.endpoint, {
      url: "http://localhost/items/42",
    });
    expect(errorOf(rejectedLocalhost.json).message).toBe(
      "unmatched_deep_link_url",
    );

    const tracker = createAppNavigationTracker("/items/0");
    expect(
      tracker.receive({
        kind: "openai/notifications/navigate",
        url: "/items/42",
      }),
    ).toBe(true);
    // Deprecated compatibility notification for the same link must not navigate twice.
    expect(
      tracker.receive({
        kind: "host-context-changed",
        url: "/items/42",
      }),
    ).toBe(false);
    expect(tracker.history).toEqual(["/items/0", "/items/42"]);
    expect(tracker.currentPath).toBe("/items/42");
  });

  it("normalizes deep-link scheme/host case, IDN, trailing dots, and ports", () => {
    const docsPattern = ["https://docs.example.com/items/*"];
    expect(
      matchesDeepLinkUrl("https://DOCS.EXAMPLE.COM/items/42", docsPattern),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://docs.example.com/items/42", [
        "HTTPS://DOCS.EXAMPLE.COM/items/*",
      ]),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://docs.example.com./items/42", docsPattern),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://bücher.example/items/1", [
        "https://xn--bcher-kva.example/items/*",
      ]),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://xn--bcher-kva.example/items/1", [
        "https://bücher.example/items/*",
      ]),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://www.xn--r8jz45g.xn--zckzah/doc/1", [
        "https://*.例え.テスト/doc/*",
      ]),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://docs.example.com:443/items/42", docsPattern),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl(
        "https://docs.example.com:8443/items/42",
        DEEP_LINK_PATTERNS,
      ),
    ).toBe(false);

    const explicitPort = ["https://docs.example.com:8443/items/*"];
    expect(
      matchesDeepLinkUrl(
        "https://docs.example.com:8443/items/42",
        explicitPort,
      ),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://docs.example.com:8443/items/42", docsPattern),
    ).toBe(false);
    expect(
      matchesDeepLinkUrl("https://docs.example.com/items/42", explicitPort),
    ).toBe(false);
    expect(
      matchesDeepLinkUrl(
        "https://docs.example.com:9443/items/42",
        explicitPort,
      ),
    ).toBe(false);
    expect(
      matchesDeepLinkUrl("https://www.example.com:8443/doc/1", [
        "https://*.example.com:8443/doc/*",
      ]),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("http://docs.example.com:80/items/42", [
        "http://docs.example.com/items/*",
      ]),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("http://docs.example.com:8080/items/42", [
        "http://docs.example.com/items/*",
      ]),
    ).toBe(false);
  });

  it("keeps FQDN, leading wildcard, trailing path wildcard, and path case matching", () => {
    expect(
      matchesDeepLinkUrl(
        "https://docs.example.com/items/42",
        DEEP_LINK_PATTERNS,
      ),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://www.example.com/doc/42", DEEP_LINK_PATTERNS),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://a.b.example.com/doc/42", DEEP_LINK_PATTERNS),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://example.com/doc/42", DEEP_LINK_PATTERNS),
    ).toBe(false);
    expect(
      matchesDeepLinkUrl("https://badexample.com/doc/42", DEEP_LINK_PATTERNS),
    ).toBe(false);
    expect(
      matchesDeepLinkUrl(
        "https://docs.example.com/other/42",
        DEEP_LINK_PATTERNS,
      ),
    ).toBe(false);
    expect(
      matchesDeepLinkUrl("https://docs.example.com/ITEMS/42", [
        "https://docs.example.com/items/*",
      ]),
    ).toBe(false);
    expect(
      matchesDeepLinkUrl("https://docs.example.com/Items/42", [
        "https://docs.example.com/Items/*",
      ]),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://docs.example.com/items/42", [
        "https://docs.example.com/items/42",
      ]),
    ).toBe(true);
    expect(
      matchesDeepLinkUrl("https://docs.example.com/items/43", [
        "https://docs.example.com/items/42",
      ]),
    ).toBe(false);
  });

  it("rejects localhost variants, IP literals, non-HTTP schemes, and credentials", () => {
    const rejectedUrls = [
      "http://localhost/items/42",
      "http://localhost./items/42",
      "http://LOCALHOST.:3000/items/42",
      "http://app.localhost/items/42",
      "http://app.localhost./items/42",
      "http://127.0.0.1/items/42",
      "http://127.1/items/42",
      "http://2130706433/items/42",
      "http://0x7f.0.0.1/items/42",
      "http://[::1]/items/42",
      "http://[::ffff:127.0.0.1]/items/42",
      "ftp://docs.example.com/items/42",
      "file:///items/42",
      "https://docs.example.com../items/42",
      "https://user:pass@docs.example.com/items/42",
      "https://@docs.example.com/items/42",
      "https:@docs.example.com/items/42",
      "https:docs.example.com/items/42",
      "https:///docs.example.com/items/42",
      "https://.example.com/doc/42",
      "https://*.example.com/doc/42",
      "https://bad..example.com/doc/42",
    ];
    for (const url of rejectedUrls) {
      expect(matchesDeepLinkUrl(url, DEEP_LINK_PATTERNS), url).toBe(false);
    }

    const invalidPatterns = [
      "http://localhost:3000/items/*",
      "https://localhost./items/*",
      "https://*.localhost/items/*",
      "https://app.localhost./items/*",
      "https://127.0.0.1/items/*",
      "https://127.1/items/*",
      "https://2130706433/items/*",
      "https://0x7f.0.0.1/items/*",
      "https://[::1]/items/*",
      "https://[::ffff:127.0.0.1]/items/*",
      "ftp://docs.example.com/items/*",
      "https://user:pass@docs.example.com/items/*",
      "https://@docs.example.com/items/*",
    ];
    for (const pattern of invalidPatterns) {
      expect(isValidDeepLinkPattern(pattern), pattern).toBe(false);
    }
  });

  it("rejects illegal wildcards, ports, queries, and single-label hosts", () => {
    const invalidPatterns = [
      "https://example.*/items/*",
      "https://*example.com/items/*",
      "https://foo.*.example.com/items/*",
      "https://*.*.example.com/items/*",
      "https://*.example.com/items/**",
      "https://*.example.com/items/*/tail",
      "https://*.example.com/items/*x",
      "https://docs.example.com/**",
      "https://docs.example.com/*/items",
      "https://*.com/items/*",
      "https:///docs.example.com/items/*",
      "https://docs.example.com:/items/*",
      "https://docs.example.com:abc/items/*",
      "https://docs.example.com:0/items/*",
      "https://docs.example.com:65536/items/*",
      "https://docs.example.com/items/*?tab=boundary",
      "https://docs.example.com/items/*#section",
      "https://docs.example.com../items/*",
      "https://example/items/*",
    ];
    for (const pattern of invalidPatterns) {
      expect(isValidDeepLinkPattern(pattern), pattern).toBe(false);
    }

    const validPatterns = [
      "https://docs.example.com/items/*",
      "https://*.example.com/doc/*",
      "https://docs.example.com/items/42",
      "https://docs.example.com",
      "http://docs.example.com:8080/items/*",
      "https://docs.example.com:8443/items/*",
      "HTTPS://DOCS.EXAMPLE.COM/items/*",
      "https://例え.テスト/items/*",
      "https://*.例え.テスト/doc/*",
      "https://docs.example.com/items*",
    ];
    for (const pattern of validPatterns) {
      expect(isValidDeepLinkPattern(pattern), pattern).toBe(true);
    }
  });
});

function entrypointMeta(): Record<string, unknown> {
  return {
    ui: { resourceUri: OPENAI_FIXTURE_UI_URI },
    [OPENAI_UI_META_KEY]: {
      entrypoints: [{ type: "global" }, { type: "thread" }],
    },
  };
}
