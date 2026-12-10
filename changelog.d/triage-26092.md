### Fixed

- A custom provider on OpenCode whose ID is also the name of a built-in OpenCode provider, such as `minimax`, now uses the request format that OpenBot sets for it. Before, some models of that provider sent their requests in another format, and the chat showed "Provider request failed with HTTP 404".
