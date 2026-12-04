### Added

- GreenTick in Marketplace › Apps. Sign in with a GreenTick account to list WhatsApp
  Business accounts and templates, read an open chat, and send a message or broadcast
  you asked to send.
```

In the pull request, say the app is a hosted connector: tool calls go to the user's GreenTick account, then to WhatsApp through Meta. OpenBot stores the OAuth tokens. The listing has no local executable, telemetry, background process, or credential file.

Run this in the OpenBot checkout and commit the generated files. Do not edit them by hand.

```
bun run marketplace:build:plugins
bun run marketplace:build:plugins -- --check
