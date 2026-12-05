### Fixed

- When ChatGPT refuses a message with "your prompt was flagged as potentially violating our usage policy",
  OpenBot now says in plain words that ChatGPT blocked the message under its safety rules, and removes the
  refused message from the agent's chat history. Before, the chat showed only the ChatGPT text, and the next
  messages could be refused again for the same content.
