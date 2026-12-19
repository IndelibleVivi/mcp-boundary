import { chromium, expect, type Browser, type Page } from "@playwright/test";
import {
  DEEP_LINK_FIXTURE_URL,
  listFixtureTools,
  startEntrypointFixture,
  OPENAI_FIXTURE_UI_URI,
} from "../tests/support/openai-entrypoint.js";
import { postJson } from "../tests/support/loopback.js";

const server = await startEntrypointFixture();
let browser: Browser | undefined;
const failures: string[] = [];
try {
  browser = await chromium.launch({ headless: true });
  await verifyUiResourceContract();
  await runEntrypointFlow(await newLocalPage(browser));
  await runDeepLinkFlow(await newLocalPage(browser));
  if (failures.length) throw new Error(failures.join("\n"));
  console.log(
    JSON.stringify({
      status: "verified",
      boundary: "local browser + installed MCP Apps SDK bridge",
      initialCalls: 1,
      contextCalls: 1,
      deepLinkFirstScreenCalls: 1,
      deepLinkTarget: DEEP_LINK_FIXTURE_URL,
      exactResourceBytes: true,
      notProven: ["named-host admission", "OpenAI platform rendering"],
    }),
  );
} finally {
  await browser?.close();
  await server.close();
}

async function verifyUiResourceContract() {
  const { tools } = await listFixtureTools(server.endpoint);
  if (tools.length !== 2) throw new Error("Expected two fixture tools");
  for (const tool of tools) {
    const ui = (tool._meta as { ui?: { resourceUri?: unknown } } | undefined)
      ?.ui;
    if (ui?.resourceUri !== OPENAI_FIXTURE_UI_URI) {
      throw new Error(
        `Tool ${String(tool.name)} does not advertise the UI resource`,
      );
    }
  }
  const resource = await postJson(server.endpoint, {
    jsonrpc: "2.0",
    id: 1,
    method: "resources/read",
    params: { uri: OPENAI_FIXTURE_UI_URI },
  });
  const contents = (
    resource.json as {
      result: { contents: Array<{ text: string; mimeType: string }> };
    }
  ).result.contents;
  if (
    contents.length !== 1 ||
    contents[0]?.mimeType !== "text/html;profile=mcp-app"
  )
    throw new Error("UI resource mismatch");
  const served = await (await fetch(`${server.origin}/app`)).text();
  if (served !== contents[0].text)
    throw new Error("Browser view differs from MCP resource bytes");
}

async function newLocalPage(activeBrowser: Browser): Promise<Page> {
  const page = await activeBrowser.newPage();
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text());
  });
  await page.route("**/*", async (route) => {
    if (
      route
        .request()
        .url()
        .startsWith(server.origin + "/")
    )
      await route.continue();
    else {
      failures.push(`Unexpected external request: ${route.request().url()}`);
      await route.abort();
    }
  });
  return page;
}

async function runEntrypointFlow(page: Page) {
  const callsBefore = server.state.toolCalls;
  await page.goto(server.origin);
  const app = page.frameLocator("iframe");
  await expect(app.getByRole("status")).toHaveText(
    "Choose a scenario to inspect a boundary.",
  );
  if (server.state.toolCalls - callsBefore !== 1)
    throw new Error("Initial rendering repeated the tool call");
  await app.getByLabel("Scenario").selectOption("optional-capability");
  await app.getByLabel("Probe ID").fill("from-user");
  await app.getByRole("button", { name: "Inspect boundary" }).click();
  await expect(app.getByRole("status")).toHaveText(
    "Ready: optional-capability",
  );
  await expect(app.locator("#result")).toContainText('"probeId": "from-user"');
  if (server.state.toolCalls - callsBefore !== 2)
    throw new Error("Context action did not use one tool call");
}

async function runDeepLinkFlow(page: Page) {
  const callsBefore = server.state.toolCalls;
  const target = `${server.origin}/deep-link`;
  await page.goto(target);
  const app = page.frameLocator("iframe");
  await expect(app.getByRole("status")).toHaveText(
    `Deep link opened: ${DEEP_LINK_FIXTURE_URL}`,
  );
  await expect(app.locator("form")).toBeHidden();
  await expect(app.locator("#result")).toContainText(
    `"url": "${DEEP_LINK_FIXTURE_URL}"`,
  );
  await expect(app.locator("#result")).toContainText('"pathname": "/items/42"');
  if (server.state.toolCalls - callsBefore !== 1)
    throw new Error("Deep-link first render did not use exactly one tool call");
  if (page.url() !== target)
    throw new Error("Deep-link view triggered an external navigation");
}
