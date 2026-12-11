import type { McpConnectFlow } from "@openbot/contracts/mcp-connect-flows";
import { type AppTextKey, type AppTranslate, en, type Message } from "@openbot/i18n";
import type {
  MarketplacePluginDetail,
  MarketplacePluginServer,
} from "@openbot/ui/features/settings/marketplace-plugins";

const AUTH_TEXT: Readonly<Record<string, AppTextKey>> = {
  "API key": "marketplace.auth.apiKey",
  "Personal API key": "marketplace.auth.personalApiKey",
  "Get a key": "mcp.connect.getKey",
  "Create a key": "marketplace.auth.createKey",
  "Use the Composio Connect key that starts with ck_. Find it in your Composio account, in Settings > Sessions & API Key. A project key that starts with ak_ does not work here, because it needs its own session address.":
    "marketplace.plugin.composio.hint.apiKey",
  "In the RevenueCat dashboard, open API keys in your project and create a secret API key. A read-only key is enough to view data.":
    "marketplace.plugin.revenuecat.hint.apiKey",
  "In Obsidian, open Settings > Local REST API and copy the API key.": "marketplace.plugin.obsidian.hint.apiKey",
  "Create a key at app.honcho.dev.": "marketplace.plugin.honcho.hint.apiKey",
  "Create a key on the Connect page of Hindsight Cloud.": "marketplace.plugin.hindsight.hint.apiKey",
  "In Omnisend, open Store settings > API keys and create a key.": "marketplace.plugin.omnisend.hint.apiKey",
  "Figma desktop app": "marketplace.plugin.figma.auth.desktopApp",
  "MCP token": "marketplace.auth.mcpToken",
  "Get a token": "marketplace.auth.getToken",
  "OpenPanel Settings → API Clients: create a read or root client and copy its MCP token.":
    "marketplace.plugin.openpanel.hint.mcpToken",
  "In CoinMarketCap, open API > Dashboard > API Keys and copy your key.":
    "marketplace.plugin.coinmarketcap.hint.apiKey",
  "On hevy.com, open Settings > Developer and create an API key. It needs Hevy Pro.":
    "marketplace.plugin.hevy.hint.apiKey",
  "Private Integration token": "marketplace.auth.privateIntegrationToken",
  "Create a token": "marketplace.auth.createToken",
  "In your HighLevel sub-account, open Settings > Private Integrations and create a token.":
    "marketplace.plugin.highlevel.hint.token",
  "Location ID": "marketplace.auth.locationId",
  "In your HighLevel sub-account, open Settings > Business Profile and copy the Location ID.":
    "marketplace.plugin.highlevel.hint.locationId",
  "Service key": "marketplace.auth.serviceKey",
  "In HubSpot, open Development > Keys > Service keys, create a key with the CRM scopes you need, and copy it. A private app access token also works.":
    "marketplace.plugin.hubspot.hint.serviceKey",
  "Access token": "marketplace.auth.accessToken",
  "In Tessie, open Settings > Developer and create an access token.": "marketplace.plugin.tessie.hint.accessToken",
};

const englishText: Readonly<Record<string, Message>> = en;

function camelCase(value: string): string {
  return value.replace(/-([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());
}

function pluginTextBase(slug: string): string {
  return `marketplace.plugin.${camelCase(slug)}`;
}

function promptTextName(base: string, promptId: string): string {
  return `${base}.prompt.${camelCase(promptId.replace(/^prompt-/, ""))}`;
}

function isPluginCatalogText(text: string): boolean {
  return !text.includes("{");
}

export function pluginCatalogTexts(plugin: MarketplacePluginDetail): [key: string, text: string][] {
  const base = pluginTextBase(plugin.slug);
  const texts: [key: string, text: string][] = [
    [`${base}.tagline`, plugin.tagline],
    [`${base}.description`, plugin.description],
    ...plugin.apps.map((app): [string, string] => [`${base}.app`, app.description]),
    ...plugin.prompts.map((prompt): [string, string] => [promptTextName(base, prompt.id), prompt.text]),
  ];
  return texts.filter(([, text]) => isPluginCatalogText(text));
}

function isCatalogKey(key: string, text: string): key is AppTextKey {
  return isPluginCatalogText(text) && Object.hasOwn(englishText, key) && englishText[key] === text;
}

function catalogText(t: AppTranslate, key: string | undefined, text: string): string {
  return key !== undefined && isCatalogKey(key, text) ? t(key) : text;
}

function authText(t: AppTranslate, text: string): string {
  return catalogText(t, Object.hasOwn(AUTH_TEXT, text) ? AUTH_TEXT[text] : undefined, text);
}

function localizedFlow(flow: McpConnectFlow, t: AppTranslate): McpConnectFlow {
  const label = authText(t, flow.label);
  if (flow.kind === "link") return { ...flow, label };
  const docs = flow.docsLabel === undefined ? {} : { docsLabel: authText(t, flow.docsLabel) };
  if (flow.kind === "local") return { ...flow, label, ...docs };
  return {
    ...flow,
    label,
    ...docs,
    fields: flow.fields.map((field) => ({
      ...field,
      label: authText(t, field.label),
      ...(field.hint === undefined ? {} : { hint: authText(t, field.hint) }),
    })),
  };
}

function localizedServer(server: MarketplacePluginServer, t: AppTranslate): MarketplacePluginServer {
  return server.auth ? { ...server, auth: server.auth.map((flow) => localizedFlow(flow, t)) } : server;
}

export function localizedPlugin(plugin: MarketplacePluginDetail, t: AppTranslate): MarketplacePluginDetail {
  const base = pluginTextBase(plugin.slug);
  return {
    ...plugin,
    tagline: catalogText(t, `${base}.tagline`, plugin.tagline),
    description: catalogText(t, `${base}.description`, plugin.description),
    apps: plugin.apps.map((app) => ({
      ...app,
      description: catalogText(t, `${base}.app`, app.description),
      server: localizedServer(app.server, t),
    })),
    prompts: plugin.prompts.map((prompt) => ({
      ...prompt,
      text: catalogText(t, promptTextName(base, prompt.id), prompt.text),
    })),
  };
}
