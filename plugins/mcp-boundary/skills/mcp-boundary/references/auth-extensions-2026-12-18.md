# Authorization extensions (`ext-auth`)

Use when interactive end-user OAuth 2.0 authorization code flow does not match the caller or organizational boundary. First assessed 2026-12-18 against official `ext-auth` Stable specifications on MCP `2026-07-28`.

## Choose by authority owner

| Caller and authority boundary | Choose | Required verification |
| --- | --- | --- |
| Human user authorizes each server interactively | Core MCP OAuth 2.0 (no auth extension) | PKCE, `resource` binding, CIMD/AS discovery |
| Unattended daemon, CI/CD job, or server-to-server caller | `io.modelcontextprotocol/oauth-client-credentials` | Bounded machine scopes, key rotation / RFC 7523 JWT assertions |
| Enterprise workforce governed by central corporate IdP | `io.modelcontextprotocol/enterprise-managed-authorization` | IdP policy -> `ID-JAG` token exchange -> AS validation & claim mapping |

Both extensions are **Stable** in `modelcontextprotocol/ext-auth` for `2026-07-28`, yet remain **explicit opt-in** per client and server—never active by default. Check the [MCP extension support matrix](https://modelcontextprotocol.io/extensions/client-matrix) before assuming any named host implements either flow.

## OAuth Client Credentials (`io.modelcontextprotocol/oauth-client-credentials`)

Machine-to-machine integrations have no browser or human consent step. Clients declare support under per-request `_meta["io.modelcontextprotocol/clientCapabilities"].extensions["io.modelcontextprotocol/oauth-client-credentials"]: {}` and obtain `resource`-bound access tokens using `grant_type=client_credentials`.

Prefer RFC 7523 JWT Bearer assertions (`urn:ietf:params:oauth:client-assertion-type:jwt-bearer`) over static `client_secret` values: set `aud` solely to the authorization server's `issuer` identifier per RFC 10070 (do not use the token endpoint URL), sign short-lived assertions with the client's registered key, and keep machine scopes narrow. Never check secrets into version control, and never let a service principal inherit or impersonate interactive user permissions without explicit audited delegation.

## Enterprise-Managed Authorization (`io.modelcontextprotocol/enterprise-managed-authorization`)

Enterprise deployments centralize server admission and revocation in the corporate IdP instead of per-user, per-server consent screens. The client declares `io.modelcontextprotocol/enterprise-managed-authorization`, authenticates the user via enterprise SSO to obtain an Identity Assertion (OIDC ID token or SAML assertion), performs an RFC 8693 Token Exchange (`requested_token_type=urn:ietf:params:oauth:token-type:id-jag`, `audience=<MCP AS issuer>`, optional `resource=<MCP Server URI>`) at the IdP token endpoint, and exchanges that **ID-JAG** at the MCP Authorization Server using `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer`—skipping interactive redirects to the MCP AS authorization endpoint.

Enforcement boundaries remain distinct:

1. **IdP (`ID-JAG` issuer):** owns organizational access policy, conditional access, and immediate employee offboarding/revocation.
2. **MCP Authorization Server:** validates the `ID-JAG` signature against IdP JWKS (`iss`, `aud`, `exp`), binds `resource`, and maps `sub` (primary stable key; `email` only as fallback linking) to scoped MCP access tokens.
3. **MCP Resource Server:** still validates bearer token audience, scopes, and per-tool/per-item authorization before any side effect. Passing SSO or holding an enterprise token does not authorize arbitrary tool arguments or bypass effect ownership checks.

Sources: [Authorization Extensions overview](https://modelcontextprotocol.io/extensions/auth/overview), [OAuth Client Credentials](https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials), [Enterprise-Managed Authorization](https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization), [Client support matrix](https://modelcontextprotocol.io/extensions/client-matrix).
