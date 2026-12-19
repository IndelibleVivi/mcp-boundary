---
profile_id: async-selection-2026-10-15
profile_version: 3
assessed_at: 2026-12-18
language: zh-CN
language_peer: async-selection-2026-10-15.md
---

# Tasks、Events 与 Code Mode 选型

Base: `2026-07-28` / explicit host compatibility. Extension/spec: `Tasks Beta; Events Beta (SEP-3415 Final); SEP-3392 observed 2026-12-18`. First assessed: `2026-10-15`. Reassessed: `2026-12-18`.

先按工作由谁发起选路径。短操作用普通调用；已发起的长工作用协商后的 Tasks；订阅上游系统变化并按 poll、push 或 webhook 投递用协商后的 `io.modelcontextprotocol/events`（`SEP-3415`）；大量工具组合才评估 Code Mode。不要为分发 skill 增加常驻服务。

成熟度与所选协议 revision 分开记录：Tasks 与 Events 在 SEP-3392 下同属 **Beta**。Final SEP 固定了被接受的设计记录；Beta 仍须对照扩展客户端支持矩阵确认宿主能力，不能仅由 identifier 字符串推导通用可用性。

## 接法

Tasks 与 Events 均位于七月核心（`2026-07-28` 及以上）之外。**Tasks** 要求 server discovery 与 client 逐请求能力均 opt in `io.modelcontextprotocol/tasks`；未声明支持的 client 不应收到 `resultType: "task"`。先持久创建 task 再返回 task identity；`tasks/get` 查询、`tasks/update` 补充 outstanding input、`tasks/cancel` 协作取消；重启后能恢复 identity；取消不撤回已完成 effect。

**Events（`SEP-3415`）**由 server 在 `server/discover` 声明 `capabilities.extensions["io.modelcontextprotocol/events"]`（可选 `listChanged`）；未声明时对 `events/*` 返回 `-32601`。`events/list` 返回 `{ name, delivery, inputSchema, payloadSchema }`（`delivery` 为 `"poll" | "push" | "webhook"` 的非空子集，schema 仅作增量演进）。`events/poll` 以 `cursor: null` 启动（“从此刻开始”，返回空 `events[]` 与新 `cursor`），`events/stream` 走长连接推送，`events/subscribe` 注册带 TTL 与 `whsec_` 签名的 HTTPS webhook。规范同时引入五个通用错误码：`NotFound`（`-32023`）、`Forbidden`（`-32024`）、`ResourceExhausted`（`-32025`）、`Unsupported`（`-32026`，含 `schema_changed`）与 `CallbackEndpointError`（`-32027`）。收到事件载荷绝不等于授权执行后续工具副作用。

## 正向例子与反例

客户端应在服务端声明支持后再调用 `events/*`。每次请求都要带核心 `clientCapabilities`，其中的 Events 键可选。Streamable HTTP 用 `MCP-Protocol-Version` 和 `Mcp-Method` 镜像版本与方法。poll、stream、subscribe、unsubscribe 还要将 `params.name` 写入 `Mcp-Name`，`events/list` 省略此头。必需路由头缺失或不一致时返回 HTTP 400 与 `-32020`。

Lab 验证 `server/discover`、`events/list` 和 `events/poll`，覆盖扩展关闭（HTTP 404 与 `-32601`）、无效参数（`-32602`）和未知事件名（`-32023`）。轮询同时过滤事件名与资源。空页也要保存新游标，`hasMore` 为真时立即续取。`maxAgeMs` 截止点或重启都可能造成回放缺口。收到 `truncated: true` 后按需核对权威状态，使用新游标继续。事件投递过程中本地 echo handler 记录零次调用，显式发起 `tools/call` 后记录一次。

Code Mode 的采用条件与不支持 nested upstream 的限制见 Cloudflare profile。一次任务能否完成、返工和多余操作才是指标。

从仓库根目录运行本地正向／反例；可检查[fixture 源码](../../lab/tests/support/experimental-events.ts)及[执行入口](../../lab/scripts/run-lab-fixtures.ts)。

```bash
cd lab
npm run test:fixtures
npm test -- tests/unit/experimental-events.test.ts
```

## 证据边界

此配置和 Lab fixture 仅验证本地 `events/list` 与 `events/poll` 契约，不代表已验证具名宿主的 push/webhook 消费者、HMAC 签名校验或真实 Tasks 宿主。

官方来源:

- <https://modelcontextprotocol.io/seps/3392-extension-lifecycle>
- <https://modelcontextprotocol.io/extensions/tasks/overview>
- <https://modelcontextprotocol.io/extensions/events/overview>
- <https://modelcontextprotocol.io/seps/3415-events-extension>
- <https://github.com/modelcontextprotocol/ext-events/blob/main/specification/beta/events/events.mdx>
- <https://modelcontextprotocol.io/extensions/client-matrix>
