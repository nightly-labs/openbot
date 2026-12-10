### Fixed

- A custom agent, such as Hermes, that does some steps and then ends its turn with no answer now gets the same check as ChatGPT, Claude and Pi agents. The chat shows "did some steps but did not answer", or the agent continues by itself. Before, the chat showed only the steps, and the agent showed as ready. When your agent runs on a server, the server must also be on this version.
