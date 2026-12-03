### Fixed

- A ChatGPT agent that sends its model requests to a server other than OpenAI no longer fails on each
  turn with "The current model does not support the web_search tool". OpenBot now turns off the ChatGPT
  web search for such a server, except Azure OpenAI and a server where you set `web_search` yourself.
