### Fixed

- Kimi agents keep their chats when they run on Kimi Code 2 instead of Kimi CLI. Before, each
  message to such an agent failed with "Unknown sessionId". Now OpenBot moves the old chats to Kimi
  Code with `kimi migrate --run` and opens them again. When Kimi Code cannot move a chat, the agent
  starts a new one.
- You do not need to sign in to Kimi again when your agents change to Kimi Code. When Kimi Code has no
  sign-in, OpenBot copies your Kimi sign-in to Kimi Code one time. After you sign out of Kimi Code,
  OpenBot does not copy it again.
