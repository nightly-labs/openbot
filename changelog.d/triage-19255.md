### Fixed

- When the prompt injection guardrail of an OpenRouter account blocks a request, the chat now says so, names the
  matched patterns, and tells you to change the guardrail on openrouter.ai and start a new chat. Before, it said
  only that the model service refused the request and told you to select a different model, which did not help.
