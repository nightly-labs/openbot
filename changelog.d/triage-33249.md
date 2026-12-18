### Fixed

- A Claude agent gets the tools of an MCP app back sooner after the app was offline. OpenBot tries to connect again on your next message, and waits at most 1 minute between two tries. Before, the wait grew to 30 minutes, so the tools could stay missing in the chat long after the app was back online.
