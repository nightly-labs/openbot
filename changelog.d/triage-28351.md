### Fixed

- An OpenCode agent that does some steps and then ends its turn with no answer, or with only blank text,
  now gets the same check as ChatGPT, Claude and Pi agents. The chat shows "OpenCode did some steps but
  did not answer", or the agent continues by itself. Before, the chat showed no reply and no notice, so
  your question looked ignored. When your agent runs on a server, the server must also be on this version.
