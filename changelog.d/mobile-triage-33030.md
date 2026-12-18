### Fixed

- Keep the answer of a Gemini or other ACP agent when OpenBot cannot save the agent's history after
  the turn. Before, the turn showed "The agent stopped before it could answer" with no cause, also on
  the phone, and each next message could fail the same way. OpenBot now tries again to save the missed
  turns with a later turn. Update the server too, when your agent runs on a joined server.
