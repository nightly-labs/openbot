### Fixed

- A Grok agent with connected MCP apps now lists those servers in its instructions and tells the model to find their tools with `search_tool` and run them with `use_tool`. Before, Grok could miss connected Marketplace app tools and say that it could not complete the task.
