### Fixed

- Leave out OpenRouter models that can only call tools, such as ScaleDown Toolcall, when you choose
  a model or a backup model. These models cannot write an answer or a summary of the chat. An agent
  that already uses one keeps it. When such a model cannot summarize a long chat, the chat now says
  to choose another model or start a new chat. Before, it showed the raw provider error.
