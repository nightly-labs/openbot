import { appendFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const pidFile = process.env.FAKE_MCP_PID_FILE;
if (pidFile) appendFileSync(pidFile, `${process.pid}\n`);
const server = new McpServer({ name: "fake-stdio", version: "1.0.0" });
server.tool("screenshot", async () => ({ content: [{ type: "text", text: "screen-ok" }] }));
await server.connect(new StdioServerTransport());
