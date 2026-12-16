# Connect an app or another OpenBot host over HTTPS

Use this option when a client cannot run the [local MCP command](openbot-mcp.md).
The host that does the work owns the grant. It checks each tool call. Give each client
a separate grant with the fewest actions, agents and resources it needs. API keys and peer
credentials stay valid until you revoke them. A client can start paid work if its grant permits it.

## Set up the receiving host

1. Set `OPENBOT_MCP_PUBLIC_ORIGIN` in the OpenBot host environment. Use a canonical HTTPS
   origin such as `https://mcp.example.org`, with no path or final slash. Restart the host.
   An empty or invalid setting keeps remote access off.
2. On that computer, use a reverse proxy with a trusted TLS certificate for the origin.
   The proxy and its operator can see every request and response. Use a dedicated hostname.
   Accept only that hostname. Set the upstream `Host` header to the exact public host and
   port, with no port for HTTPS on port 443. Preserve `Origin` and `Authorization`.
   Forward to `http://127.0.0.1:28418`, or to the port in `mcp/port` of the host profile.
   Leave the listener on loopback.
3. Forward only the paths below. Keep query strings, request and response bodies,
   authorization headers and redirect locations out of logs and traces. Disable caching.
   Limit the request rate at the proxy. Use a firewall or private network to restrict
   who can reach the proxy when possible.
4. As the server owner or an admin, create a grant in Server Settings. Check that the metadata
   at `https://mcp.example.org/.well-known/oauth-protected-resource/mcp` names the correct
   host and resource. Replace the example origin throughout this guide.

| Path | Method | Purpose |
| --- | --- | --- |
| `/mcp` | POST | MCP requests with a bearer token |
| `/mcp/invite` | POST | Exchange a one-time invitation |
| `/.well-known/oauth-protected-resource/mcp` and `/.well-known/oauth-protected-resource` | GET | Find the OAuth issuer |
| `/.well-known/oauth-authorization-server` | GET | Find the authorization and token endpoints |
| `/oauth/authorize` | GET, POST | Review and approve or deny app access |
| `/oauth/token` | POST | Exchange a code using PKCE |

## Connect an app with an HTTPS key

In **MCP access**, select **New connection**. Choose the permissions and targets, then
select **Use the public HTTPS address for this key**. Leave the OAuth redirect empty.
Create the connection and copy the URL and API key into the client's secret settings.
Send the key in the `Authorization` header as a bearer token. Keep it out of URLs and logs.

The key works only at the configured public origin. A local key works only at the
loopback endpoint. Each permitted tool runs immediately. Revoke a lost key and create
a new connection. The following invitation and OAuth flows are optional alternatives.

## Let host A call host B

1. On B, create a new grant for A. Leave the HTTPS key option off and the OAuth redirect empty. Select the actions
   and targets that A may use. Create an invitation for this grant.
2. Send the full link privately to the owner of A. Anyone who has it can redeem it once
   within five minutes. Check the hostname before use. Do not paste the link in a chat
   or open it in a browser.
3. On A, redeem the link in Server Settings. A contacts B over HTTPS. On success, B
   replaces the grant's local credential with a remote credential. A saves a disabled
   HTTP MCP connection named `peer-…` for B. A needs outbound access to B. It needs no
   public origin of its own for this direction.
4. On A, open the new connection. Select which agents can use it, then enable it.
   Test the connection and check the available tools. B can return results through
   the same connection. For B to start work on A, repeat the steps with the hosts reversed.

The invitation secret is in the URL fragment. A sends it in the request body to the
same origin. It refuses redirects. If the exchange or save fails, check B's grants
and revoke the grant before creating a replacement.

## Let an OAuth app call B

1. Use a client that supports a registered public client ID, a fixed callback,
   authorization code flow with PKCE S256 and MCP resource indicators.
   On B, select **More options** and enter the app's exact OAuth redirect URI.
   Use HTTPS, or HTTP on `127.0.0.1`, `[::1]` or `localhost` for a native app.
   Include the port and path. A different port needs a new registration.
2. Give the app only the MCP URL and client ID from the configuration. The grant name
   is the client ID. Keep the one-time code private. Do not send the whole configuration
   to the app. Start the connection within five minutes.
3. On the approval page, check the HTTPS origin, client ID, redirect URI and actions.
   Enter the one-time code and select **Allow**. Use **Deny** for an unexpected request.
   Revoke the grant in OpenBot if someone else could have the code.
4. The app exchanges its authorization code within 60 seconds. Both requests must set
   `resource` to the full MCP URL, such as `https://mcp.example.org/mcp`.
   The `openbot` scope gives the app only the permissions in its grant.
   The app must keep its bearer token private. OAuth access ends 30 days after registration
   or when the owner revokes the grant, whichever comes first.

The server uses [MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization)
with pre-registration. It does not issue refresh tokens or support dynamic registration.
Use a new grant when the app needs a new sign-in.

## End access

Revoke the grant on B to stop future requests. Stop active work separately. On A, disable
or remove the outgoing connection. Revoking a grant cancels a
pending invitation or approval. A new invitation replaces any pending exchange on the
same grant. Restarting B cancels unredeemed invitations, approval codes and authorization
codes. To stop serving all remote clients, remove the public origin and restart B.
Revoke the grants too if access must stay off when you restore the origin.

## Check the connection protocol

Run `bun scripts/openbot-mcp-remote-e2e.ts` with Node.js and OpenSSL installed. The check
uses a temporary TLS certificate on loopback. It writes the results to
`.openbot-build/openbot-mcp-remote-e2e/report.json`. Check the actual proxy and the
client separately before sharing a real grant.
