### Fixed

- A custom provider on Amazon Bedrock Mantle now sends the OpenAI GPT models to the Responses API, so
  agents with tools work on these models. When an endpoint accepts tools for a model only through the
  Responses API, OpenBot now tells you to select a different model or endpoint, not to change the
  reasoning effort.
