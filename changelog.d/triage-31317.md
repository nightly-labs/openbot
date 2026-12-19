### Fixed

- An OpenCode agent with a DeepSeek or Gemini model no longer stops with "OpenCode stopped
  responding" after 6 minutes while the model provider still prepares the answer. OpenBot now waits
  as long as OpenCode does for these models, so OpenCode can send the request again itself first.
