### Fixed

- When the model provider of an OpenCode agent answers a request with HTTP 404, for example because
  it cannot find the model or the address, the agent now moves to its automatic backup model, as it
  does for other refused requests. Without a backup model, the chat now says in plain words that
  the provider could not find the model or the address, and tells you what to check. Before, the
  turn stopped with the raw text "Internal error: Provider request failed with HTTP 404" and the
  backup models did nothing. For an agent on a joined server, the server must also be on the new
  version.
