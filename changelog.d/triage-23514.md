### Fixed

- When ChatGPT refuses a message with "your prompt was flagged as potentially violating our usage policy",
  OpenBot now says in plain words that ChatGPT blocked the message under its safety rules. When the agent
  did not start work on the message, OpenBot also removes it from the agent's chat history, so the next
  messages are not refused again for it. Before, the chat showed only the ChatGPT text, and the next
  messages could be refused again for the same content.
