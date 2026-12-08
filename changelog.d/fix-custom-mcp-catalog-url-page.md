### Fixed

- A custom MCP server that you add on the address of a Marketplace app, such as
  `https://mcp.context7.com/mcp` of Context7, stays a custom server when the app does not take it as
  an account. After Save, OpenBot opens the page of the saved server, the server stays in the Apps
  list, and Edit changes its headers. A custom server with a header that the app does not use, such
  as your own `Authorization` header on the Linear address, also stays a custom server. Before,
  OpenBot showed "This plugin is not in the OpenBot catalog." and the app hid the server.
