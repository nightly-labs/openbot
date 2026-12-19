import { defineMessages } from "../../../message";

export const messages = defineMessages("status.host", {
  "status.host.sessionRecovery":
    "OpenBot cannot read the saved session. The original keyring may be locked or missing. Restore access to it and restart the server before you sign in again or reset the Vault.",
  "status.host.registered": "Registered this OpenBot for WebRTC access.",
  "status.host.keyRotated": "Server key changed. Paired devices stay paired.",
  "status.host.identityUpdated": "Server identity updated.",
  "status.host.starting": "Starting the WebRTC host…",
  "status.host.ready": "This OpenBot is ready for WebRTC connections.",
  "status.host.readyEmailSubject": "Your OpenBot server is ready",
  "status.host.readyEmailTitle": "Your server is ready",
  "status.host.readyEmailInstructions":
    "Sign in to OpenBot with this email address. Then select {name} from your server list.",
  "status.host.readyEmailOpen": "Go to OpenBot",
  "status.host.readyEmailHelp": "Need help? Reply to this email.",
  "status.host.readyEmailFooter": "You received this email because you ordered a custom server.",
  "status.host.signalLost": "Other devices cannot reach this OpenBot now. It connects again.",
  "status.host.stopping": "Making this OpenBot private…",
  "status.host.private": "This OpenBot is private.",
  "status.host.removed": "This OpenBot was removed from your account. Publish it again to share it.",
});
