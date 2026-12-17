### Fixed

- GPT live voice now works when Codex on the server uses a custom model provider that signs in with ChatGPT. Before, the call answered once and then stopped with "Sign in to Codex with your ChatGPT account to use live voice", although ChatGPT was connected. Live voice now uses the ChatGPT sign-in for the call. A provider that sets its own realtime address keeps it. The server must also be on this version.
- When live voice is refused but ChatGPT is connected, the app shows the real reason and no longer asks you to sign in. The server log keeps the reason.
