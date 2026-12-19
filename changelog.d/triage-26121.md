### Fixed

- A Claude agent that uses a local MCP server, such as a Playwright browser, now keeps the server and its open pages for 30 minutes between messages. Before, the server and its browser window could close a few minutes after a reply, or at once when another Claude chat finished, so a page that waited for you (for example a QR code check) was lost.
