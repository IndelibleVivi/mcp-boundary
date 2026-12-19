---
profile_id: auth-extensions-2026-12-18
profile_version: 1
assessed_at: 2026-12-18
language: en
language_peer: auth-extensions-2026-12-18.zh-CN.md
---

# Authorization extensions (ext-auth)

Base: `2026-07-28` / explicit client & AS support. Extension/spec: `io.modelcontextprotocol/oauth-client-credentials` and `io.modelcontextprotocol/enterprise-managed-authorization` (`ext-auth` Stable). Assessed: `2026-12-18`.

Use when core interactive OAuth 2.0 authorization code flow does not match the caller or organizational authority boundary. Core OAuth fits human user consent; Client Credentials serves unattended machine callers; Enterprise-Managed Authorization routes workforce admission through a central corporate IdP. Neither extension is active by default—check actual host and authorization-server support in the client matrix before requiring them.

## Integration

| Scenario | Extension ID | Core boundary |
| --- | --- | --- |
| Daemon, CI/CD, or server-to-server | `io.modelcontextprotocol/oauth-client-credentials` | Bounded machine scopes; never impersonate human authority |
| Workforce SSO and central IdP policy | `io.modelcontextprotocol/enterprise-managed-authorization` | IdP grants `ID-JAG`; AS verifies JWKS/audience; MCP server still checks per-effect scope |

For **OAuth Client Credentials**, declare `io.modelcontextprotocol/oauth-client-credentials` in per-request `_meta["io.modelcontextprotocol/clientCapabilities"].extensions` and request `resource`-bound tokens with `grant_type=client_credentials`. Prefer RFC 7523 JWT Bearer assertions with `aud` set strictly to the authorization server `issuer` (per RFC 10070, not the token endpoint URL) over long-lived `client_secret` strings.

For **Enterprise-Managed Authorization**, the client exchanges an IdP SSO Identity Assertion via RFC 8693 (`requested_token_type=urn:ietf:params:oauth:token-type:id-jag`, `audience=<MCP AS issuer>`, optional `resource`) for an `ID-JAG`, then presents it to the MCP Authorization Server with `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer` instead of redirecting the user to the MCP AS consent UI. The MCP AS validates the IdP JWKS signature and claims (`sub` as primary identifier), and the MCP Resource Server still enforces per-tool and per-resource grants before any side effect.

## Positive example and counterexample

Exercise machine token acquisition with narrow `resource` and read-only scope (`tools/call` succeeds for read, fails with `Forbidden` / insufficient scope on write), and reject `ID-JAG` tokens minted for a different `aud`/`resource` or using a raw SSO ID token directly against the MCP server.

## Evidence ceiling

Local token-exchange or AS unit checks verify validator rules only; they do not establish live corporate IdP policy enforcement, Okta/Entra tenant behavior, or named-host support.

Sources:

- <https://modelcontextprotocol.io/extensions/auth/overview>
- <https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials>
- <https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization>
- <https://modelcontextprotocol.io/extensions/client-matrix>
