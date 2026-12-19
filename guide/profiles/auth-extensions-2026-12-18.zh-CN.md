---
profile_id: auth-extensions-2026-12-18
profile_version: 1
assessed_at: 2026-12-18
language: zh-CN
language_peer: auth-extensions-2026-12-18.md
---

# 授权扩展（ext-auth）

Base: `2026-07-28` / explicit client & AS support. Extension/spec: `io.modelcontextprotocol/oauth-client-credentials` and `io.modelcontextprotocol/enterprise-managed-authorization` (`ext-auth` Stable). Assessed: `2026-12-18`.

适用于交互式 OAuth 2.0 authorization code 流程与调用方或组织权限边界不匹配的场景。核心 OAuth 对应人类用户交互授权；Client Credentials 服务于无人值守的机器调用方；Enterprise-Managed Authorization 将员工接入策略集中交由企业 IdP 管控。两项扩展均非默认开启，要求使用前须对照客户端支持矩阵确认宿主与授权服务器实际支持。

## 接法

| 场景 | 扩展标识符 | 核心边界 |
| --- | --- | --- |
| 守护进程、CI/CD 或服务端间调用 | `io.modelcontextprotocol/oauth-client-credentials` | 最小化机器 scope；不得冒用人类用户权限 |
| 企业 SSO 与集中式 IdP 策略 | `io.modelcontextprotocol/enterprise-managed-authorization` | IdP 签发 `ID-JAG`；AS 校验 JWKS 与 audience；MCP server 仍须逐效果校验权限 |

对于 **OAuth Client Credentials**，client 在逐请求 `_meta["io.modelcontextprotocol/clientCapabilities"].extensions` 中声明 `io.modelcontextprotocol/oauth-client-credentials`，并以 `grant_type=client_credentials` 申请绑定 `resource` 的访问令牌。优先使用 RFC 7523 JWT Bearer assertions（按 RFC 10070 将 `aud` 严格设为授权服务器 `issuer`，不得设为 token endpoint URL），避免长期有效的静态 `client_secret`。

对于 **Enterprise-Managed Authorization**，client 通过 RFC 8693 Token Exchange 将企业 SSO Identity Assertion（`requested_token_type=urn:ietf:params:oauth:token-type:id-jag`、`audience=<MCP AS issuer>`、可选 `resource`）向 IdP 换取 `ID-JAG`，再以 `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer` 向 MCP Authorization Server 换取 MCP 访问令牌，跳过对用户的 MCP AS 重定向授权。MCP AS 校验 IdP JWKS 签名与 claims（以 `sub` 为主稳定标识），而 MCP Resource Server 在执行任何副作用前仍必须校验逐工具与逐资源权限。

## 正向例子与反例

验证机器令牌严格绑定目标 `resource` 与只读 scope（只读工具成功、写入返回 `Forbidden` 或 scope 不足），并验证直接拿原始 SSO ID token 访问 MCP server 或将跨 `aud`/`resource` 的 `ID-JAG` 呈递给错误服务时均被拒绝。

## 证据边界

本地令牌交换或 AS 单元测试仅验证校验逻辑本身，不证明真实企业 IdP 策略、Okta/Entra 租户行为或具名宿主客户端支持。

官方来源:

- <https://modelcontextprotocol.io/extensions/auth/overview>
- <https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials>
- <https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization>
- <https://modelcontextprotocol.io/extensions/client-matrix>
