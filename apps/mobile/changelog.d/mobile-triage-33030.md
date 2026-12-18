### Fixed

- Show the answer of a Gemini or other ACP agent in the chat as a normal reply when the server cannot
  save the agent's history after the turn. Before, the chat showed "The agent stopped before it could
  answer" with no cause, and each next message could fail the same way. The server must also be on
  the new version.
