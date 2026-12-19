---
profile_id: openai-entrypoints-2026-10-15
profile_version: 3
assessed_at: 2026-12-18
language: zh-CN
language_peer: openai-entrypoints-2026-10-15.md
---

# OpenAI 原生入口

Base: `2026-07-28` / explicit host compatibility. Extension/spec: `OpenAI MCP Extensions 0.3.0 (0.2.2 on 2026-12-10; 0.3.0 on 2026-12-15)`. First assessed: `2026-10-15`. Reassessed: `2026-12-18`.

适用于用户从导航、thread、匹配的 HTTP/HTTPS 链接或文件直接打开 App。上游支持表描述预期平台能力；其中 Web 指 Work browser，排除 classic ChatGPT。观察日的 global/thread 入口覆盖 Desktop、Work browser、iOS 与 Android；file handler、`deepLink` URL 入口、Desktop annotations、扩展沙箱权限（`localNetwork`、`loopbackNetwork`）、`openai/files/open` 与 Desktop WebMCP 仅列 Desktop；这属于上游文档能力说明，不是本仓库的宿主实测。

## 接法

在 tool 的 `_meta["openai/ui"].entrypoints` 注册 global/thread/file/`deepLink`，保留 shared `_meta.ui.resourceUri`。global/thread 首次调用 arguments 为 `{}`；input schema 和 handler 都须接受，并返回有意义的初始视图。让用户接着选择 context，再验证和执行依赖该 context 的动作；不要虚构缺失身份或权限。首屏使用初始 tool result，避免无故重复调用。

`deepLink` 入口匹配 HTTP/HTTPS URL pattern（仅限 FQDN 或前导 `*.` 通配；Desktop 会忽略 IP 地址与 `localhost`），并以 `DeepLinkInput`（`{ url: string }`）调用工具；已验证域名通过 `/.well-known/openai-deep-link-association.json` 免确认打开，未验证链接在没有已保存查看器时触发 Desktop 审批弹窗。file 入口同样另有 file argument contract。应用内相对 deep link（`{codex|chatgpt}://plugins/.../app/{tool}?path=...`）在初始化时通过 `hostContext["openai/deepLink"].url` 传入，后续跳转在 Desktop/Web 改走 `openai/notifications/navigate`（避免同时响应废弃兼容的 `ui/notifications/host-context-changed` 导致重复导航），在 iOS/Android 通过 `ui/notifications/host-context-changed` 更新。没有原生入口的宿主仍应通过普通 tool call 完成承诺功能，并保留可供模型使用的结果。

## 相邻宿主能力

Desktop 侧提供 `document.modelContext` WebMCP（ChatGPT 不支持 SDK `App.registerTool()`）、需配合 `connectDomains` 声明的 `localNetwork`/`loopbackNetwork` 沙箱权限、受 `hostCapabilities.experimental["openai/files"]` 门控的 `openai/files/open`，以及标准 Browser Annotation API 批注支持。Desktop 与 Web 还支持 `openai/occludingRects`、由 `document.title` / `<link rel="icon">` 覆盖标签页标题与图标、附件 `openai/description` 以及嵌入式资源 `openai/title`。Work browser mentions 支持已连接 hosted app 的资源搜索，不授予 Desktop 文件权限；`0.3.0` 要求通过 `capabilities.extensions["openai/mentions"]` 声明且只接受 MCP resource links。

自 `0.2.2` 与 `0.3.0` 起，iOS 与 Android 已支持 `ui/message` 中的 resource links、命名上下文分组（`_meta["openai/group"].title`）以及 settings tool actions（`OpenAISettingsGroup`）。显式附件使用 `content`，背景状态使用 `structuredContent`；每次 `ui/update-model-context` 整体替换该 app instance 的旧 context。表单采用 `OpenAIResourceFormField` / `resource_input`、`x-openai-thumbnail`、`x-openai-groups`、`x-openai-accept-options-property`，在 `2026-07-28` 及以上版本改用 `requestFormInput` / `request_form_input`（TS 依赖 `zod ^4.6.6`；已移除 `pip`、quick actions 与 `preferredModelDisplayMode`）。精确大整数或小数文本仍应请求 string。这些是文档能力说明，不是本地或 named-host 实测。

## 正向例子与反例

Lab 的空参数 open 返回初始状态，随后用户提交 context；同一 handler 在没有入口能力时也可由普通工具调用。同时校验 `deepLink` URL pattern 与 `DeepLinkInput`（规范化主机名并核对有效端口，拒绝 `localhost`/IP/非 HTTP pattern），并验证 Desktop/Web 收到 `openai/notifications/navigate` 与废弃兼容 host-context 更新时的单次导航去重。对照 required context 的旧 schema，可以定位“模型调用正常、直接打开失败”的差别。无效输入继续拒绝。

包装另走 portable root `plugin.json`，OpenAI 展示信息放 `extensions.com.openai.interface`。该 inline object 整体替代兼容 overlay，不做逐字段 merge。由一份作者源生成根清单和 `.codex-plugin/plugin.json`，检查 icons/prompts/identity 与 ZIP 一致。固定 `skills/` 目录发现 skill，无需引入 MCP runtime。

从仓库根目录运行本地正向／反例；可检查[fixture 源码](../../lab/tests/support/openai-entrypoint.ts)及[执行入口](../../lab/scripts/run-lab-fixtures.ts)。

```bash
cd lab
npm run test:fixtures
```

额外的本地浏览器检查使用已安装的 MCP Apps SDK bridge 渲染独立 resource，验证首屏仅调用一次以及用户选择后的下一次调用。另开一页通过 `deepLink` 触发单次工具调用，核对首屏展示的目标与 bridge 返回的完整 URL 一致。sandbox 保留 `allow-scripts`；操作按钮通过 bridge 发起工具调用，避免依赖 native form submission。需要已安装的 bundled Playwright Chromium：

```bash
npm run test:entrypoint-view
```

## 证据边界

本地调用与拆包校验不证明真实 sidebar admission、域名验证抓取、host rendering、安装或激活。当前 public listing 与候选源码版本分别记录。

官方来源:

- <https://github.com/openai/mcp-extensions/blob/main/CHANGELOG.md>
- <https://github.com/openai/mcp-extensions/blob/main/docs/spec.md>
- <https://developers.openai.com/plugins/build/plugins>
