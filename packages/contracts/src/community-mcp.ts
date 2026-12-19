import type { CommunityListing } from "./community-marketplace";
import type { McpServerConfig } from "./ipc-mcp-servers";

export type CommunityApp = Extract<CommunityListing, { kind: "app" }>;

function suffix(listing: CommunityApp) {
  return ` · ${listing.id.slice(0, 8)}`;
}

export function connectedCommunityApp(
  listing: CommunityApp,
  servers: readonly McpServerConfig[],
): McpServerConfig | undefined {
  return servers.find(
    (server) =>
      server.transport === "http" && server.url === listing.payload.url && server.name.endsWith(suffix(listing)),
  );
}

export function communityAppConfig(listing: CommunityApp, servers: readonly McpServerConfig[]): McpServerConfig {
  const taken = new Set(servers.map((server) => server.name.toLowerCase()));
  const marker = suffix(listing);
  let name = listing.name + marker;
  for (let count = 2; taken.has(name.toLowerCase()); count++) name = `${listing.name} ${count}${marker}`;
  return {
    id: "",
    name,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: listing.payload.url,
    headers: [],
  };
}
