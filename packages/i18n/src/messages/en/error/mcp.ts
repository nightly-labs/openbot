import { defineMessages } from "../../../message";

export const messages = defineMessages("error.mcp", {
  "error.mcp.managementFailed":
    "OpenBot could not update MCP access. Check the connection name, permissions and limits, then try again.",
  "error.mcp.linkUnavailable": "This server cannot link with other servers. Publish it to your account first.",
  "error.mcp.redirectByName": "This address is not reachable by name.",
  "error.mcp.redirectNotSignIn": "This address is not part of a sign-in.",
  "error.mcp.redirectRefused": "The sign-in was refused. Go back to OpenBot and try again.",
  "error.mcp.redirectNoSignIn": "This sign-in is no longer active. Go back to OpenBot and start the sign-in again.",
  "error.mcp.redirectNotWaiting":
    "OpenBot on this computer is not waiting for this sign-in. If you started it in the OpenBot web app, in the phone app or on another computer, copy the full address of this page from the address bar and paste it in the sign-in window there. If you started it on this computer, it ended or a newer sign-in replaced it. Go back to OpenBot and start the sign-in again.",
  "error.mcp.redirectSignedIn": "OpenBot is signed in. You can close this window.",
  "error.mcp.redirectNotSaved": "The sign-in did not finish. Go back to OpenBot to see why.",
  "error.mcp.signInFileUnreadable": "The MCP sign-in file is unreadable.",
  "error.mcp.signInFileTooLarge": "The MCP sign-in file is too large.",
  "error.mcp.unsupported": "MCP servers are not supported by this server.",
  "error.mcp.signInOnHost": "Sign-in to an MCP server works only in OpenBot on the host computer.",
  "error.mcp.signInPageOnServer":
    "This sign-in page opens only on the server. Ask an owner or admin of the server to sign in.",
  "error.mcp.signInPageOnServerSwitch":
    "This sign-in page opens only on the server. Switch to this server, then choose Sign in again.",
  "error.mcp.signInAppUnsupported": "This server does not support sign-in apps. Update OpenBot on the host.",
  "error.mcp.redirectRelayed": "OpenBot sent the sign-in to the server. You can close this window.",
  "error.mcp.relayEnded": "This sign-in ended. Start it again.",
  "error.mcp.signInLinkNotReady": "The sign-in page is not open yet. Try again in a moment.",
  "error.mcp.relayNoState":
    "The server's sign-in page does not protect its return address, so OpenBot does not open it on this computer.",
  "error.mcp.relayAddressInvalid":
    "This is not the address at the end of this sign-in. Copy the full address from the browser.",
});
