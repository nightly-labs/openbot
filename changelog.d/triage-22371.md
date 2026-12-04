### Fixed

- When a custom provider such as 1min.AI refuses the effort of a model with a message such as "reasoning_effort is
  supported only for OpenAI reasoning models", the chat now tells you to edit the efforts of the model in Server
  settings > Providers, or to select No reasoning. Before, it showed only "Internal error" and the text of the provider.
