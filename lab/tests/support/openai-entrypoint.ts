import { isIP } from "node:net";
import { postJson, startHttpFixture } from "./loopback.js";
import { entrypointHostHtml, entrypointUiAssets } from "./entrypoint-ui.js";

/**
 * OpenAI global/thread and deepLink entrypoint local fixture.
 *
 * Official facts (coordinator-verified 2026-10-15, from the
 * `openai/mcp-extensions` `docs/spec.md`): a tool advertises entrypoints as
 * `_meta["openai/ui"].entrypoints` with entries like `{"type":"global"}` and
 * `{"type":"thread"}`; the file entrypoint is a separate contract. Opening an
 * global/thread entry uses ordinary `tools/call` with `arguments: {}`. The
 * dedicated 0.3.0 deepLink tool requires the full URL in `arguments.url`.
 * The host decides whether to show a global or thread entrypoint.
 *
 * The tool schema has optional context fields and `additionalProperties:false`.
 * The same handler returns useful initial content and `structuredContent` when
 * opened with `{}`, and a contextualized result once the user supplies a
 * scenario. Missing business context is never fabricated: the initial result
 * asks the user to choose.
 *
 * The host helper below is a local host fixture. Its `surfacesEntrypoints`
 * boolean is local configuration used to exercise the no-entrypoint fallback.
 * This is a source-contract fixture and makes no named-host claim.
 */

export const OPENAI_FIXTURE_UI_URI =
  "ui://mcp-app-production-fieldlab/entrypoint/v1.html";

export const ENTRYPOINT_TYPES = ["global", "thread"] as const;
export type EntrypointType = (typeof ENTRYPOINT_TYPES)[number];

/** Entrypoints are declared under `_meta["openai/ui"].entrypoints`. */
export const OPENAI_UI_META_KEY = "openai/ui";

/** Existing repository aliases, reused verbatim. */
export const OPENAI_ALIAS_META_KEYS = {
  outputTemplate: "openai/outputTemplate",
  toolInvocationInvoking: "openai/toolInvocation/invoking",
  toolInvocationInvoked: "openai/toolInvocation/invoked",
} as const;

export const ENTRYPOINT_TOOL_NAME = "inspect_boundary";
export const DEEP_LINK_TOOL_NAME = "open_boundary_link";
export const DEEP_LINK_PATTERNS = [
  "https://docs.example.com/items/*",
  "https://*.example.com/doc/*",
] as const;
export const DEEP_LINK_FIXTURE_URL =
  "https://docs.example.com/items/42?tab=boundary";
export const ENTRYPOINT_SCENARIOS = [
  "resource-delivery",
  "optional-capability",
] as const;
export type EntrypointScenario = (typeof ENTRYPOINT_SCENARIOS)[number];

/**
 * The fixture accepts an HTTP(S) FQDN, optional leading *. and a trailing
 * path wildcard in patterns. URL normalizes IDNs, case and default ports.
 */
function parseDeepLink(value: string, kind: "pattern" | "target") {
  if (typeof value !== "string" || value !== value.trim()) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return null;
  // URL repairs missing slashes and strips empty credentials and ports.
  const authority = /^https?:\/\/([^/?#]+)/i.exec(value)?.[1];
  if (!authority || authority.includes("@") || authority.endsWith(":"))
    return null;
  if (kind === "pattern" && /[?#]/.test(value)) return null;

  const url = URL.parse(value);
  if (!url || url.port === "0") return null;
  const wildcard = kind === "pattern" && url.hostname.startsWith("*.");
  const host = url.hostname.slice(wildcard ? 2 : 0).replace(/\.$/, "");
  if (host.endsWith(".localhost") || isIP(host) || host.length > 253)
    return null;
  const labels = host.split(".");
  const validLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (labels.length < 2 || !labels.every((label) => validLabel.test(label)))
    return null;

  const { protocol, port, pathname } = url;
  if (kind === "pattern" && pathname.slice(0, -1).includes("*")) return null;
  return { protocol, port, host, wildcard, pathname };
}

export function isValidDeepLinkPattern(pattern: string): boolean {
  return parseDeepLink(pattern, "pattern") !== null;
}

export function matchesDeepLinkUrl(
  rawUrl: string,
  patterns: readonly string[],
): boolean {
  const target = parseDeepLink(rawUrl, "target");
  if (!target) return false;
  return patterns.some((pattern) => {
    const candidate = parseDeepLink(pattern, "pattern");
    if (
      !candidate ||
      target.protocol !== candidate.protocol ||
      target.port !== candidate.port
    )
      return false;
    const hostMatches = candidate.wildcard
      ? target.host.endsWith("." + candidate.host)
      : target.host === candidate.host;
    if (!hostMatches) return false;
    return candidate.pathname.endsWith("*")
      ? target.pathname.startsWith(candidate.pathname.slice(0, -1))
      : target.pathname === candidate.pathname;
  });
}

export function deepLinkToolMeta(
  patterns: readonly string[] = DEEP_LINK_PATTERNS,
  uiUri: string = OPENAI_FIXTURE_UI_URI,
): Record<string, unknown> {
  return {
    ui: { resourceUri: uiUri },
    [OPENAI_UI_META_KEY]: {
      entrypoints: [{ type: "deepLink", patterns: [...patterns] }],
    },
  };
}

export function deepLinkToolInputSchema(): Record<string, unknown> {
  return {
    type: "object",
    properties: {
      url: { type: "string" },
    },
    required: ["url"],
    additionalProperties: false,
  };
}

export function entrypointToolMeta(
  uiUri: string = OPENAI_FIXTURE_UI_URI,
): Record<string, unknown> {
  return {
    [OPENAI_ALIAS_META_KEYS.outputTemplate]: uiUri,
    ui: { resourceUri: uiUri },
    [OPENAI_UI_META_KEY]: {
      entrypoints: ENTRYPOINT_TYPES.map((type) => ({ type })),
    },
  };
}

export function entrypointToolInputSchema(): Record<string, unknown> {
  return {
    type: "object",
    properties: {
      scenario: { type: "string", enum: [...ENTRYPOINT_SCENARIOS] },
      probeId: { type: "string" },
    },
    additionalProperties: false,
  };
}

export interface EntrypointFixture {
  readonly endpoint: string;
  readonly origin: string;
  readonly state: { toolCalls: number; resourceReads: number };
  close(): Promise<void>;
}

export async function startEntrypointFixture(
  uiUri: string = OPENAI_FIXTURE_UI_URI,
): Promise<EntrypointFixture> {
  const assets = await entrypointUiAssets();
  const state = { toolCalls: 0, resourceReads: 0 };
  const fixture = await startHttpFixture(async (request) => {
    if (request.path === "/app" && request.method === "GET") {
      return {
        headers: { "content-type": "text/html; charset=utf-8" },
        body: assets.app,
      };
    }
    if (request.path === "/deep-link" && request.method === "GET") {
      const opened = await callDeepLinkTool(`${fixture.origin}/mcp`, {
        url: DEEP_LINK_FIXTURE_URL,
      });
      if (opened.json.error) {
        throw new Error(`Deep-link fixture rejected its target URL`);
      }
      return {
        headers: { "content-type": "text/html; charset=utf-8" },
        body: entrypointHostHtml(opened.json.result, assets.hostScript),
      };
    }
    if (request.path === "/" && request.method === "GET") {
      const initial = await callFixtureTool(`${fixture.origin}/mcp`, {});
      return {
        headers: { "content-type": "text/html; charset=utf-8" },
        body: entrypointHostHtml(initial.json.result, assets.hostScript),
      };
    }
    if (request.path !== "/mcp" || request.method !== "POST") {
      return { status: 404, body: JSON.stringify({ error: "not_found" }) };
    }
    try {
      const parsed = JSON.parse(request.body) as { method?: string };
      if (parsed?.method === "tools/call") state.toolCalls += 1;
      if (parsed?.method === "resources/read") state.resourceReads += 1;
    } catch {
      /* Dispatch owns the JSON-RPC parse error. */
    }
    return dispatch(request.body, uiUri, assets.app);
  });
  return {
    endpoint: `${fixture.origin}/mcp`,
    origin: fixture.origin,
    state,
    close: () => fixture.close(),
  };
}

interface EntrypointRequest {
  id?: unknown;
  method?: unknown;
  params?: { name?: unknown; arguments?: unknown; uri?: unknown };
}

function dispatch(rawBody: string, uiUri: string, html: string) {
  let parsed: EntrypointRequest;
  try {
    parsed = JSON.parse(rawBody) as EntrypointRequest;
  } catch {
    return jsonRpcError(null, -32700, "parse_error");
  }
  const id = parsed.id ?? null;
  switch (parsed.method) {
    case "resources/read":
      if (parsed.params?.uri !== uiUri)
        return jsonRpcError(id, -32602, "unknown_resource");
      return jsonRpcResult(id, {
        resultType: "complete",
        contents: [
          { uri: uiUri, mimeType: "text/html;profile=mcp-app", text: html },
        ],
      });
    case "tools/list":
      return jsonRpcResult(id, {
        resultType: "complete",
        tools: [
          {
            name: ENTRYPOINT_TOOL_NAME,
            description: "Return one deterministic MCP App boundary specimen.",
            inputSchema: entrypointToolInputSchema(),
            _meta: entrypointToolMeta(uiUri),
          },
          {
            name: DEEP_LINK_TOOL_NAME,
            description: "Open a matching HTTP/HTTPS boundary link in Desktop.",
            inputSchema: deepLinkToolInputSchema(),
            _meta: deepLinkToolMeta(DEEP_LINK_PATTERNS, uiUri),
          },
        ],
      });
    case "tools/call":
      return callTool(id, parsed.params, uiUri);
    default:
      return jsonRpcError(id, -32601, "method_not_found");
  }
}

function callTool(
  id: unknown,
  params: EntrypointRequest["params"],
  uiUri: string,
) {
  if (params?.name === DEEP_LINK_TOOL_NAME) {
    const args = params.arguments;
    if (!isPlainObject(args)) {
      return jsonRpcError(id, -32602, "arguments_must_be_an_object");
    }
    const record = args as Record<string, unknown>;
    if (Object.keys(record).some((key) => key !== "url")) {
      return jsonRpcError(id, -32602, "unexpected_deep_link_argument");
    }
    if (typeof record.url !== "string" || record.url.length === 0) {
      return jsonRpcError(id, -32602, "invalid_deep_link_url");
    }
    if (!matchesDeepLinkUrl(record.url, DEEP_LINK_PATTERNS)) {
      return jsonRpcError(id, -32602, "unmatched_deep_link_url");
    }
    const parsed = new URL(record.url);
    return jsonRpcResult(id, {
      resultType: "complete",
      content: [
        {
          type: "text",
          text: `Opened deep-link boundary target ${parsed.pathname}.`,
        },
      ],
      structuredContent: {
        format: "deep-link-opened@1",
        url: record.url,
        pathname: parsed.pathname,
      },
      _meta: { ui: { resourceUri: uiUri } },
    });
  }
  if (params?.name !== ENTRYPOINT_TOOL_NAME) {
    return jsonRpcError(id, -32602, "unknown_tool");
  }
  const args = params.arguments;
  if (!isPlainObject(args)) {
    return jsonRpcError(id, -32602, "arguments_must_be_an_object");
  }
  const record = args as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key !== "scenario" && key !== "probeId") {
      return jsonRpcError(id, -32602, `unexpected_argument:${key}`);
    }
  }
  const scenario = record.scenario;
  if (scenario !== undefined && !isScenario(scenario)) {
    return jsonRpcError(id, -32602, "invalid_scenario");
  }
  const probeId = record.probeId;
  if (probeId !== undefined && typeof probeId !== "string") {
    return jsonRpcError(id, -32602, "invalid_probeId");
  }

  if (scenario === undefined) {
    // Initial open with {}: return useful UI data and ask the user to choose.
    return jsonRpcResult(id, {
      resultType: "complete",
      content: [
        {
          type: "text",
          text: "Choose a scenario to inspect a boundary.",
        },
      ],
      structuredContent: {
        format: "entrypoint-initial@1",
        ui: { resourceUri: uiUri },
        needs: "scenario",
        options: [...ENTRYPOINT_SCENARIOS],
        probeId: null,
      },
      _meta: { ui: { resourceUri: uiUri } },
    });
  }

  return jsonRpcResult(id, {
    resultType: "complete",
    content: [
      {
        type: "text",
        text: `Boundary specimen ${probeId ?? "unset"} is ready for ${scenario}.`,
      },
    ],
    structuredContent: {
      format: "fieldlab-boundary-result@1",
      scenario,
      probeId: probeId ?? null,
      evidenceCeiling: "process",
    },
    _meta: { ui: { resourceUri: uiUri } },
  });
}

function isScenario(value: unknown): value is EntrypointScenario {
  return (
    typeof value === "string" &&
    (ENTRYPOINT_SCENARIOS as readonly string[]).includes(value)
  );
}

function isPlainObject(value: unknown): boolean {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function jsonRpcResult(id: unknown, result: unknown) {
  return { status: 200, body: JSON.stringify({ jsonrpc: "2.0", id, result }) };
}

function jsonRpcError(id: unknown, code: number, message: string) {
  return {
    status: 200,
    body: JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }),
  };
}

export interface EntrypointCallResult {
  readonly status: number;
  readonly json: {
    readonly result?: Record<string, unknown>;
    readonly error?: { readonly code: number; readonly message: string };
  };
}

export async function callFixtureTool(
  endpoint: string,
  argumentsInput: Record<string, unknown>,
): Promise<EntrypointCallResult> {
  const response = await postJson(endpoint, {
    jsonrpc: "2.0",
    id: 2,
    method: "tools/call",
    params: { name: ENTRYPOINT_TOOL_NAME, arguments: argumentsInput },
  });
  return {
    status: response.status,
    json: response.json as EntrypointCallResult["json"],
  };
}

export async function callDeepLinkTool(
  endpoint: string,
  argumentsInput: Record<string, unknown>,
): Promise<EntrypointCallResult> {
  const response = await postJson(endpoint, {
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: DEEP_LINK_TOOL_NAME, arguments: argumentsInput },
  });
  return {
    status: response.status,
    json: response.json as EntrypointCallResult["json"],
  };
}

/**
 * OpenAI MCP Extensions 0.3.0: Desktop and Web send `openai/notifications/navigate`
 * and still emit deprecated `ui/notifications/host-context-changed` for compatibility.
 * Apps that navigate on both without deduplication navigate twice for one link.
 */
export interface AppNavigationTracker {
  readonly history: readonly string[];
  readonly currentPath: string | null;
  receive(
    event:
      | { readonly kind: "openai/notifications/navigate"; readonly url: string }
      | { readonly kind: "host-context-changed"; readonly url: string },
  ): boolean;
}

export function createAppNavigationTracker(
  initialPath: string | null = null,
): AppNavigationTracker {
  const history: string[] = initialPath ? [initialPath] : [];
  let sawDedicatedNavigate = false;
  return {
    history,
    get currentPath() {
      return history[history.length - 1] ?? null;
    },
    receive(event) {
      if (!event.url.startsWith("/") || event.url.includes("#")) {
        return false;
      }
      if (event.kind === "openai/notifications/navigate") {
        sawDedicatedNavigate = true;
        if (history[history.length - 1] === event.url) return false;
        history.push(event.url);
        return true;
      }
      // On hosts that emit openai/notifications/navigate, ignore deprecated
      // compatibility host-context updates for the same navigation.
      if (sawDedicatedNavigate || history[history.length - 1] === event.url) {
        return false;
      }
      history.push(event.url);
      return true;
    },
  };
}

export async function listFixtureTools(
  endpoint: string,
): Promise<{ tools: Array<Record<string, unknown>> }> {
  const response = await postJson(endpoint, {
    jsonrpc: "2.0",
    id: 3,
    method: "tools/list",
    params: {},
  });
  const json = response.json as {
    result?: { tools: Array<Record<string, unknown>> };
  };
  return { tools: json.result?.tools ?? [] };
}

export interface EntrypointHostOptions {
  /** Local host fixture configuration: does this host surface entrypoint UI? */
  readonly entrypoints: boolean;
  /** Which entrypoint types this host offers. Defaults to all declared types. */
  readonly kinds?: readonly EntrypointType[];
}

export interface EntrypointHostFixture {
  readonly surfacesEntrypoints: boolean;
  readonly kinds: readonly EntrypointType[];
  /** Entrypoints this host would show for a tool, filtered from its own config. */
  visibleEntrypoints(
    toolMeta: Record<string, unknown>,
  ): Array<{ type: EntrypointType }>;
  /** Open the entrypoint: an ordinary tools/call with `{}`. */
  openFromEntrypoint(endpoint: string): Promise<EntrypointCallResult>;
  /** Ordinary tool call carrying user-supplied context. */
  callWithContext(
    endpoint: string,
    args: Record<string, unknown>,
  ): Promise<EntrypointCallResult>;
}

export function createEntrypointHost(
  options: EntrypointHostOptions,
): EntrypointHostFixture {
  const kinds = options.kinds ?? ENTRYPOINT_TYPES;
  return {
    surfacesEntrypoints: options.entrypoints,
    kinds,
    visibleEntrypoints(toolMeta) {
      if (!options.entrypoints) return [];
      const declared =
        (toolMeta[OPENAI_UI_META_KEY] as { entrypoints?: unknown })
          ?.entrypoints ?? [];
      if (!Array.isArray(declared)) return [];
      return declared
        .filter(
          (entry): entry is { type: EntrypointType } =>
            isPlainObject(entry) &&
            kinds.includes((entry as { type: EntrypointType }).type),
        )
        .map((entry) => ({ type: entry.type }));
    },
    async openFromEntrypoint(endpoint) {
      if (!options.entrypoints) {
        throw new Error(
          "This host does not surface entrypoints; use callWithContext instead.",
        );
      }
      return callFixtureTool(endpoint, {});
    },
    callWithContext(endpoint, args) {
      return callFixtureTool(endpoint, args);
    },
  };
}
