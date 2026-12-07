### Fixed

- The test of an HTTP MCP server now offers Sign in when the server publishes its sign-in data only at the address of its path, such as the WHOOP server of MissingMCP. Before, the test said "The server answered 401. Check the API key or other credentials." and the server had no key to enter.
