import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  BROWSER_TAKEOVER_REASONS,
  isNearRecipient,
  isNearRuleDomain,
  NEAR_WALLET_LIMITS,
  VAULT_PASSWORD_LIMIT,
  VAULT_TEXT_LIMIT,
  type VaultContactFields,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TWO_STEP_KEY_LIMIT } from "@openbot/contracts/two-step-code";
import { UI_BLOCK_LIMITS, UI_VAULT_REQUEST_KINDS } from "@openbot/contracts/ui-blocks";
import { z } from "zod";
import { advertisedJsonSchema } from "./agent/advertised-json-schema";
import {
  BROWSER_FILL_FIELDS_MAX_FIELDS,
  BROWSER_FILL_FIELDS_MAX_TEXT_BYTES,
  BROWSER_FILL_FIELDS_MAX_TIMEOUT_MS,
} from "./browser-fill-fields";
import { BROWSER_ELEMENT_REF, repairBrowserStep, repairBrowserToolInput } from "./browser-tool-input";
import { PASSWORD_MANAGER_BRAND_NAMES } from "./password-vault";
import { isUltrafastEnabled } from "./ultrafast/ultrafast-types";

export const OPENBOT_BROWSER_NAMESPACE = "openbot_browser";

const identifier = z.string().min(1).max(INPUT_LIMITS.identifier);
const requiredString = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => value.trim().length > 0);
const tabId = requiredString(INPUT_LIMITS.identifier);
const revision = z.number().int().nonnegative();
const elementRef = identifier
  .regex(BROWSER_ELEMENT_REF, 'Copy the full ref from the element line, for example "2:main:17" with revision 2.')
  .describe("Full ref like 2:main:7");
const timeout = z.number().int().min(0).max(30_000).optional();
const image = z.enum(["auto", "always", "never"]).optional();
const nonBlankString = (max: number) => z.string().max(max).trim().min(1);
const modifiers = z
  .array(z.enum(["Alt", "Control", "Meta", "Shift"]))
  .min(1)
  .max(4)
  .optional();

const MAX_TARGET_NTH = 50;

const nth = z
  .number()
  .int()
  .min(0)
  .max(MAX_TARGET_NTH - 1)
  .exactOptional();

const browserTargetSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ref"), ref: elementRef, revision }),
  z.object({
    kind: z.literal("role"),
    role: nonBlankString(64),
    name: nonBlankString(500).exactOptional(),
    exact: z.boolean().exactOptional(),
    nth,
  }),
  z.object({ kind: z.literal("text"), text: nonBlankString(500), exact: z.boolean().exactOptional(), nth }),
  z.object({ kind: z.literal("css"), selector: nonBlankString(2_000), nth }),
  z.object({
    kind: z.literal("point"),
    x: z.number().min(0).max(INPUT_LIMITS.browserCoordinate),
    y: z.number().min(0).max(INPUT_LIMITS.browserCoordinate),
  }),
]);

const vaultText = z.string().max(VAULT_TEXT_LIMIT).optional();

const vaultContactShape = {
  fullName: vaultText.describe("Contact: the full name."),
  address: vaultText.describe("Contact: the street address."),
  address2: vaultText.describe("Contact: the apartment, suite or floor."),
  city: vaultText.describe("Contact: the city."),
  region: vaultText.describe("Contact: the state, province or region."),
  postalCode: vaultText.describe("Contact: the postal code."),
  country: z
    .string()
    .regex(/^[A-Za-z]{2}$|^$/u)
    .optional()
    .describe("Contact: the ISO 3166-1 alpha-2 country code, such as US or DE."),
  phone: vaultText.describe("Contact: the phone number."),
  email: vaultText.describe("Contact: the email address."),
} satisfies { [Key in Exclude<keyof VaultContactFields, "label">]: z.ZodType };

function browserTool<const Name extends string, Shape extends z.ZodRawShape>(definition: {
  name: Name;
  description: string;
  shape: Shape;
}) {
  const schema = z.strictObject(definition.shape);
  return {
    ...definition,
    schema,
    parse(value: unknown) {
      const result = schema.safeParse(value);
      if (!result.success) throw new Error(`Invalid browser tool arguments: ${z.prettifyError(result.error)}`);
      return { tool: definition.name, args: result.data };
    },
  };
}

const legacyActionFields = {
  ref: identifier.optional(),
  text: z.string().max(INPUT_LIMITS.browserActionText).optional(),
  submit: z.boolean().optional(),
  key: z.string().max(128).optional(),
  deltaY: z.number().optional(),
};
const legacyActionSchema = z.discriminatedUnion("type", [
  z.object({ ...legacyActionFields, type: z.literal("click"), ref: tabId }),
  z.object({
    ...legacyActionFields,
    type: z.literal("type"),
    ref: tabId,
    text: requiredString(INPUT_LIMITS.browserActionText),
  }),
  z.object({ ...legacyActionFields, type: z.literal("key"), key: requiredString(32) }),
  z.object({ ...legacyActionFields, type: z.literal("scroll"), deltaY: z.number() }),
  z.object({ ...legacyActionFields, type: z.literal("back") }),
  z.object({ ...legacyActionFields, type: z.literal("forward") }),
  z.object({ ...legacyActionFields, type: z.literal("reload") }),
]);

const ACTION_RESULT = "Returns a status; pass snapshot: true for a snapshot.";
const actionSnapshot = z.boolean().optional();
const targetAction = { tabId, target: browserTargetSchema, timeoutMs: timeout, snapshot: actionSnapshot };

const navigateFields = {
  url: requiredString(INPUT_LIMITS.browserUrl).optional(),
  direction: z.enum(["back", "forward", "reload"]).optional(),
  timeoutMs: timeout,
};
const clickFields = {
  target: browserTargetSchema,
  timeoutMs: timeout,
  button: z.enum(["left", "middle", "right"]).optional(),
  clickCount: z.number().int().min(1).max(2).optional(),
  modifiers,
};
const typeFields = {
  target: browserTargetSchema.optional(),
  timeoutMs: timeout,
  text: z.string().max(INPUT_LIMITS.browserActionText),
  mode: z.enum(["replace", "append"]).optional(),
  submit: z.boolean().optional(),
};
const pressFields = { key: requiredString(128), target: browserTargetSchema.optional(), timeoutMs: timeout };
const hoverFields = { target: browserTargetSchema, timeoutMs: timeout };
const scrollFields = {
  target: browserTargetSchema.optional(),
  deltaX: z.number().min(-100_000).max(100_000).optional(),
  deltaY: z.number().min(-100_000).max(100_000).optional(),
  timeoutMs: timeout,
};
const selectOptionFields = { ...hoverFields, values: z.array(z.string().max(1_000)).min(1).max(100) };
const setCheckedFields = { ...hoverFields, checked: z.boolean() };
const waitForFields = {
  target: browserTargetSchema.optional(),
  text: requiredString(2_000).optional(),
  url: requiredString(INPUT_LIMITS.browserUrl).optional(),
  state: z.enum(["load", "domcontentloaded", "dom-quiet"]).optional(),
  timeoutMs: timeout,
};
const evaluateFields = {
  expression: z
    .string()
    .min(1)
    .max(64_000)
    .refine((value) => value.trim().length > 0, {
      message: "expression must not be blank",
    }),
  awaitPromise: z.boolean().optional(),
  timeoutMs: timeout,
};

export const BROWSER_SCRIPT_MAX_STEPS = 200;
export const BROWSER_SCRIPT_MAX_SLEEP_MS = 25_000;
const BROWSER_SCRIPT_MAX_CHARS = 20_000;
export const BROWSER_SCRIPT_DEFAULT_TIMEOUT_MS = 60_000;
export const BROWSER_SCRIPT_EVALUATE_MAX_BYTES = 1024 * 1024;
const BROWSER_SCRIPT_MAX_TIMEOUT_MS = 120_000;

const browserStepSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("navigate"), ...navigateFields }),
  z.strictObject({ action: z.literal("click"), ...clickFields }),
  z.strictObject({ action: z.literal("type"), ...typeFields }),
  z.strictObject({ action: z.literal("press"), ...pressFields }),
  z.strictObject({ action: z.literal("hover"), ...hoverFields }),
  z.strictObject({ action: z.literal("scroll"), ...scrollFields }),
  z.strictObject({ action: z.literal("select_option"), ...selectOptionFields }),
  z.strictObject({ action: z.literal("set_checked"), ...setCheckedFields }),
  z.strictObject({ action: z.literal("wait_for"), ...waitForFields }),
  z.strictObject({ action: z.literal("evaluate"), ...evaluateFields }),
  z.strictObject({ action: z.literal("snapshot") }),
  z.strictObject({ action: z.literal("sleep"), ms: z.number().int().min(0).max(BROWSER_SCRIPT_MAX_SLEEP_MS) }),
]);

export type BrowserStep = z.infer<typeof browserStepSchema>;

export function parseBrowserStep(value: unknown): BrowserStep {
  const result = browserStepSchema.safeParse(isDynamicRecord(value) ? repairBrowserStep(value) : value);
  if (!result.success) throw new Error(`Invalid browser step: ${z.prettifyError(result.error)}`);
  return result.data;
}

export const BROWSER_TOOL_DEFINITIONS = [
  browserTool({
    name: "open",
    description: "Open an HTTP(S) URL in a new persistent private-browser tab; returns its first snapshot.",
    shape: {
      url: requiredString(INPUT_LIMITS.browserUrl),
      browser: z.literal("chrome").optional(),
    },
  }),
  browserTool({
    name: "list_tabs",
    description:
      "List agent tabs, popup openerTabId and blocked popups. After a sign-in click, check new tabs. Snapshot the popup and continue there. Verify sign-in on return.",
    shape: {},
  }),
  browserTool({
    name: "status",
    description: "Get tabs, active control state, environments, recordings, and diagnostic error counts.",
    shape: {},
  }),
  browserTool({
    name: "snapshot",
    description:
      'Read the semantic page and get element refs. An adaptive image comes separately when useful. Output is bounded, viewport text first; truncated is true when content was left out. Scroll or wait for text to read more. Element line: ref, role, "name", <tag>, value=, description=, states. diagnostics and actions list only new entries. A repeat read in this turn can return diff instead of elements: added and changed are new lines, removed lists gone refs, other refs stay. Each textChanges item replaces removed with added after before. No text and no textChanges: the text did not change. A ref is valid until a navigation or until it changes. full: true gives a full snapshot.',
    shape: { tabId, image, full: z.boolean().optional() },
  }),
  browserTool({
    name: "submit_secret",
    description:
      "Fill a saved password or authenticator code with loginId from list_logins. Otherwise request secure input. Use otp for email or SMS. Select a method first and check a fresh snapshot. Never pass a secret. The user authorizes one submission to the shown origin. Use takeover for unclear methods or (without loginId) code lengths, recovery or nonnumeric codes, passkeys or bank approval. Use fill_card for cards.",
    shape: {
      tabId,
      method: z
        .enum(["password", "otp", "authenticator"])
        .describe(
          "Selects the card: password for an account password; otp for a numeric email/SMS code; authenticator for a numeric authenticator-app code. Generic 2FA labels or masked inputs do not establish the method.",
        ),
      targets: z
        .array(browserTargetSchema)
        .min(1)
        .max(12)
        .describe(
          "Active step only: one password/whole-code field (+ sign-up confirm field, or with loginId its code fields), or each single-digit field in order. Fresh refs; no username field.",
        ),
      digits: z
        .number()
        .int()
        .min(0)
        .max(12)
        .default(6)
        .describe(
          "For codes, the length from the page or the count of single-digit fields, 4–12; do not assume six. Omit it with loginId and one code field: the saved code sets it. For a password alone, omit it.",
        ),
      submission: z
        .enum(["click", "enter", "on_input"])
        .describe(
          "Use click with submitTarget when the page has a Continue, Verify, Next, or Sign in button, even if disabled before entry. OpenBot fills the fields then clicks that button. Use enter only for a form submitted by Enter. on_input ONLY fills fields; use it only when the site explicitly submits on the final digit without a button. It does not find or click a button.",
        ),
      submitTarget: browserTargetSchema
        .optional()
        .describe(
          "Required with click: the active step’s Continue, Verify, Next, or Sign in button from the same fresh snapshot. A currently disabled button can become enabled after entry.",
        ),
      loginId: z
        .string()
        .min(1)
        .max(INPUT_LIMITS.vaultLoginId)
        .optional()
        .describe(
          "For password or authenticator: the id of a saved login from list_logins. OpenBot fills its password or current code without asking the user.",
        ),
      username: z
        .string()
        .max(VAULT_TEXT_LIMIT)
        .optional()
        .describe(
          "For password without loginId: the username or email of this sign-in, as typed on the page. When the user saves the password to the Vault from the card, the login gets this username.",
        ),
    },
  }),
  browserTool({
    name: "list_logins",
    description: `List saved logins from ${PASSWORD_MANAGER_BRAND_NAMES.join(", ")} and OpenBot Vault for this tab. Type the matching username. Pass id as loginId to submit_secret via tool_call. No secrets.`,
    shape: { tabId },
  }),
  browserTool({
    name: "list_vault_items",
    description:
      "List what the user saved in the OpenBot Vault, not a password manager. A login shows id, website, username and hasTwoStepKey; its secrets and notes are never returned, so sign in with list_logins and submit_secret. A card shows id, label, nameOnCard, brand, last4, expiry and hasSecurityCode; its number and security code are never returned, so fill card fields with fill_card. A contact shows every field: type them with fill_fields, type, or select_option. addedBy, when present, names the agent that added the item.",
    shape: {},
  }),
  browserTool({
    name: "save_vault_item",
    description:
      "Add contact info or a login to the OpenBot Vault, or change a saved item. Without id, the item is new; a login needs website, username and password, and a saved login for that site and username gets it. With an id from list_vault_items (not list_logins), a login changes its username, password and twoStepKey, and a card only fields that are not secret. An omitted field keeps its value. Returns status, id, kind and name. Do not repeat a secret. A password or twoStepKey needs a request of a person in your OpenBot chat.",
    shape: {
      kind: z.enum(["contact", "login", "card"]),
      id: identifier.optional().describe("The item to change. Omit it to add a contact or a login."),
      label: vaultText.describe("Contact or card: a short name, such as Home or Work card."),
      ...vaultContactShape,
      website: vaultText.describe("New login: the website URL."),
      username: vaultText.describe("Login: the username or email."),
      password: z.string().max(VAULT_PASSWORD_LIMIT).optional().describe("Login: the password."),
      twoStepKey: z
        .string()
        .max(TWO_STEP_KEY_LIMIT)
        .optional()
        .describe(
          "Login: the authenticator setup key or otpauth:// link that a site shows with its 2FA QR code. Empty removes it.",
        ),
      nameOnCard: vaultText.describe("Card: the name on the card."),
      expMonth: z.number().int().min(1).max(12).optional().describe("Card: the expiry month."),
      expYear: z.number().int().min(2000).max(2099).optional().describe("Card: the four-digit expiry year."),
      billingContactId: identifier
        .nullable()
        .optional()
        .describe("Card: the id of the contact for the billing address, or null for none."),
    },
  }),
  browserTool({
    name: "request_vault_item",
    description:
      'Ask for a login, card or contact missing from list_vault_items and wait. A chat card opens the Vault form with your fields. You never see the password, card number or security code. Result JSON: {"status":"saved","id","kind","name"}, {"status":"skipped","next"}, or {"status":"expired"}. Follow next. After Skip, do not reopen unless asked. Only the owner or an admin can save. Not in a Slack, Discord or Telegram chat.',
    shape: {
      kind: z.enum(UI_VAULT_REQUEST_KINDS),
      title: requiredString(UI_BLOCK_LIMITS.title).describe(
        "What the item is for, in the user's language, such as Card for the flight to Lisbon.",
      ),
      label: vaultText.describe("Contact or card: a short name, such as Home or Work card."),
      ...vaultContactShape,
      website: vaultText.describe("Login: the website URL."),
      username: vaultText.describe("Login: the username or email."),
      nameOnCard: vaultText.describe("Card: the name on the card."),
      expMonth: z.number().int().min(1).max(12).optional().describe("Card: the expiry month."),
      expYear: z.number().int().min(2000).max(2099).optional().describe("Card: the four-digit expiry year."),
    },
  }),
  browserTool({
    name: "delete_vault_item",
    description:
      "Delete a login, card or contact from the OpenBot Vault by its id from list_vault_items (not from list_logins). A card that uses a deleted contact for billing keeps no billing address. This cannot be undone: ask first unless you added the item or the user asked for the delete.",
    shape: { id: identifier },
  }),
  browserTool({
    name: "fill_card",
    description:
      "Type a saved card from list_vault_items into card fields from one fresh snapshot: the number, and any of the security code, a single expiry field or month and year fields (inputs or native selects), and the name on the card. Fields can be on the HTTPS page or in an HTTPS payment frame. You never see the number or the security code: snapshots hide them. Does not submit. The first fill of a card on a site waits for the server owner's approval. Returns the filled field names and a fresh snapshot. Screenshots, evaluate and recording are unavailable until the page navigates.",
    shape: {
      tabId,
      cardId: identifier,
      targets: z
        .strictObject({
          number: browserTargetSchema,
          securityCode: browserTargetSchema.optional(),
          expiry: browserTargetSchema.optional().describe("One field for month and year, such as MM/YY."),
          expMonth: browserTargetSchema.optional(),
          expYear: browserTargetSchema.optional(),
          nameOnCard: browserTargetSchema.optional(),
        })
        .refine((targets) => !(targets.expiry && (targets.expMonth || targets.expYear)), {
          message: "Use expiry, or expMonth and expYear, not both.",
        }),
      timeoutMs: timeout,
    },
  }),
  browserTool({
    name: "request_link_payment",
    description:
      "Pay with the user's Link account (link.com). The user approves this one payment in Link; the call waits up to 5 minutes. On approval it returns a cardId of a one-time card for fill_card. Call it once per purchase, with the final total.",
    shape: {
      amount: z
        .number()
        .int()
        .positive()
        .max(100_000_000)
        .describe("The total in the smallest currency unit, such as cents."),
      currency: z
        .string()
        .regex(/^[A-Za-z]{3}$/)
        .optional()
        .describe("ISO 4217 code. Default: the currency of the Link card."),
      merchantName: requiredString(200),
      merchantUrl: requiredString(2048).refine((value) => URL.canParse(value) && new URL(value).protocol === "https:", {
        message: "Use the https address of the merchant's site.",
      }),
      context: z
        .string()
        .trim()
        .min(100)
        .max(2000)
        .describe("What you buy, the quantity, and why. The user reads it in Link."),
    },
  }),
  browserTool({
    name: "request_near_payment",
    description:
      "Pay with the user's NEAR Intents wallet, for a site or service that takes crypto. The owner approves the payment in the chat, unless a rule of the owner allows this recipient for this domain; the call waits for the answer. Call it once per payment. Never call it again after status uncertain: OpenBot finishes that payment.",
    shape: {
      domain: z
        .string()
        .refine(isNearRuleDomain, { message: "Use the lowercase host name of the site, such as api.example.com." })
        .describe("The host name of the site or service that asks for the payment."),
      recipient: z
        .string()
        .refine(isNearRecipient, { message: "Use a NEAR account id, or chain:address." })
        .describe("The NEAR account that the site gives, or chain:address for another chain, such as base:0xab…"),
      asset: requiredString(NEAR_WALLET_LIMITS.asset).describe("The token symbol, such as USDC, or its asset id."),
      amount: z
        .string()
        .max(NEAR_WALLET_LIMITS.amount)
        .regex(/^(0|[1-9]\d*)(\.\d+)?$/u)
        .describe("The amount in whole tokens, as decimal text, such as 1.5."),
      reason: z
        .string()
        .trim()
        .min(10)
        .max(NEAR_WALLET_LIMITS.reason)
        .describe("What the payment buys. The owner reads it."),
    },
  }),
  browserTool({
    name: "request_takeover",
    description:
      "For a signed-out site, check list_logins and use submit_secret first. Ask the user to take over a tab for unclear OAuth account selection, unsolved CAPTCHA, passkeys, a payment step that you cannot complete, or when secure password/code handoff or card fill is unavailable.",
    shape: {
      tabId,
      reason: z
        .enum(BROWSER_TAKEOVER_REASONS)
        .optional()
        .describe("sign-in-blocked: the site refused the sign-in from the browser's network address."),
    },
  }),
  browserTool({
    name: "navigate",
    description:
      "Navigate to an HTTP(S) URL, history entry, or reload, wait for the page to settle, and return a fresh snapshot.",
    shape: { tabId, ...navigateFields },
  }),
  browserTool({
    name: "click",
    description: `Click a unique semantic, CSS, ref, or coordinate target using trusted CDP input. ${ACTION_RESULT}`,
    shape: { tabId, ...clickFields, snapshot: actionSnapshot },
  }),
  browserTool({
    name: "type",
    description: `Type in a unique target via trusted CDP input. ${ACTION_RESULT} Omit target for keystrokes at focus. For a canvas grid, focus the cell first. Tab advances a column and newline commits a row. Check focus for the destination. Mode requires a target.`,
    shape: { tabId, ...typeFields, snapshot: actionSnapshot },
  }),
  browserTool({
    name: "fill_fields",
    description:
      "Replace 1 to 16 already inspected ordinary main-frame text fields from one fresh snapshot, with at most 16 KiB combined UTF-8 text. Performs one queued operation and returns one final snapshot. Does not submit. Refuses known password, code, and payment fields: use fill_card for card fields. Partial results report confirmed and uncertain zero-based indices. Read the page before continuing; never automatically retry or undo a partial fill.",
    shape: {
      tabId,
      revision,
      fields: z
        .array(z.strictObject({ ref: identifier, text: z.string().max(BROWSER_FILL_FIELDS_MAX_TEXT_BYTES) }))
        .min(1)
        .max(BROWSER_FILL_FIELDS_MAX_FIELDS)
        .refine((fields) => new Set(fields.map((field) => field.ref)).size === fields.length, "Duplicate field refs.")
        .refine(
          (fields) =>
            fields.reduce((bytes, field) => bytes + new TextEncoder().encode(field.text).byteLength, 0) <=
            BROWSER_FILL_FIELDS_MAX_TEXT_BYTES,
          "Combined field text exceeds 16 KiB UTF-8.",
        ),
      timeoutMs: z.number().int().min(1).max(BROWSER_FILL_FIELDS_MAX_TIMEOUT_MS).optional(),
    },
  }),
  browserTool({
    name: "press",
    description: `Press a key or shortcut such as Enter, Control+A, or Meta+Shift+P. ${ACTION_RESULT}`,
    shape: { tabId, ...pressFields, snapshot: actionSnapshot },
  }),
  browserTool({
    name: "hover",
    description: `Hover a unique target with trusted CDP pointer input. ${ACTION_RESULT}`,
    shape: { tabId, ...hoverFields, snapshot: actionSnapshot },
  }),
  browserTool({
    name: "scroll",
    description: `Scroll the page or a target container by X/Y pixels. ${ACTION_RESULT}`,
    shape: { tabId, ...scrollFields, snapshot: actionSnapshot },
  }),
  browserTool({
    name: "select_option",
    description: `Select one or more native select options by value or label. ${ACTION_RESULT}`,
    shape: { tabId, ...selectOptionFields, snapshot: actionSnapshot },
  }),
  browserTool({
    name: "set_checked",
    description: `Set a checkbox or radio target to the requested checked state. ${ACTION_RESULT}`,
    shape: { tabId, ...setCheckedFields, snapshot: actionSnapshot },
  }),
  browserTool({
    name: "drag",
    description: `Drag from one unique target to another with trusted CDP pointer input. ${ACTION_RESULT}`,
    shape: {
      tabId,
      source: browserTargetSchema,
      target: browserTargetSchema,
      timeoutMs: timeout,
      snapshot: actionSnapshot,
    },
  }),
  browserTool({
    name: "upload_files",
    description: `Set local files on a file input or the file chooser a clicked target opens. ${ACTION_RESULT}`,
    shape: {
      ...targetAction,
      paths: z.array(z.string().min(1).max(INPUT_LIMITS.path)).min(1).max(INPUT_LIMITS.attachments),
    },
  }),
  browserTool({
    name: "wait_for",
    description:
      "Wait for a URL, text, semantic target, load state, or DOM quiet condition, then return a fresh snapshot.",
    shape: { tabId, ...waitForFields },
  }),
  browserTool({
    name: "evaluate",
    description:
      "Evaluate JavaScript in the main frame's own page context, with the same access to page scripts, DOM and cookies as the page itself. Prefer snapshots and semantic actions; use this for inspection or unsupported interactions. Returns only a JSON-serializable value up to 64 KB.",
    shape: { tabId, ...evaluateFields },
  }),
  browserTool({
    name: "set_environment",
    description:
      "Set a memory-bounded viewport, color scheme, and reduced-motion emulation without changing browser identity or user agent.",
    shape: {
      tabId,
      preset: z.enum(["fill", "desktop", "tablet", "mobile", "custom"]).optional(),
      width: z.number().int().min(320).max(INPUT_LIMITS.browserDimension).optional(),
      height: z.number().int().min(240).max(INPUT_LIMITS.browserDimension).optional(),
      deviceScaleFactor: z.number().min(0.5).max(4).optional(),
      colorScheme: z.enum(["light", "dark", "system"]).optional(),
      reducedMotion: z.boolean().optional(),
    },
  }),
  browserTool({
    name: "recording_start",
    description:
      "Start a sandboxed video-only WebM recording of a tab. It stops automatically after 5 minutes or 100 MB.",
    shape: { tabId },
  }),
  browserTool({
    name: "recording_stop",
    description: "Stop a tab recording and return the saved Downloads path and artifact metadata.",
    shape: { tabId },
  }),
  browserTool({
    name: "act",
    description:
      "Legacy compatibility tool. Prefer the specialized tools. Click, type, press, scroll, navigate history, or reload.",
    shape: {
      tabId,
      revision,
      action: legacyActionSchema,
    },
  }),
  browserTool({
    name: "screenshot",
    description:
      "Capture the visible page as an image; with a ref, only that element, which costs less context. save: true also writes a PNG to your workspace and returns its path.",
    shape: { tabId, ref: identifier.optional(), save: z.boolean().optional() },
  }),
  browserTool({
    name: "run_script",
    description:
      "Run a short JavaScript program that drives one tab in one call and returns a final snapshot. Use it for a known sequence, such as typing a search, pressing Enter, and waiting for results, or a loop, such as paging. It runs in a sandbox, not in the page, with no network, files, require, or process. It can await these helpers: navigate(url), click(target, options?), type(target, text, options?), press(key, target?), hover(target), scroll(deltaY, target?), selectOption(target, values), setChecked(target, checked), waitFor(text, condition, or page function), sleep(ms), evaluate(expression or function) (runs in the page; returns JSON), snapshot(), and step({ action, ...fields }) with action as a helper in snake_case. A target is a CSS selector string, role(role, name?), text(text), or a target object; .nth(i), from 0, picks one of several matches, as in text('Delete').nth(1). A failed helper throws; try/catch works. Steps before a failure stay done. log(...values) adds to a short log. Return a JSON value. At most 200 steps and timeoutMs (default 60 s) per call.",
    shape: {
      tabId,
      script: requiredString(BROWSER_SCRIPT_MAX_CHARS).describe(
        "JavaScript source text. It runs in the browser sandbox, not in your own code: navigate, click, evaluate, and the other helpers exist only in this text.",
      ),
      finalSnapshot: z.boolean().optional(),
      timeoutMs: z.number().int().min(1_000).max(BROWSER_SCRIPT_MAX_TIMEOUT_MS).optional(),
    },
  }),
  browserTool({
    name: "handle_dialog",
    description:
      "Answer the dialog that your action opened. accept: true is OK, false is Cancel. Returns the next dialog or the page status.",
    shape: { tabId, dialogId: identifier, accept: z.boolean() },
  }),
  browserTool({
    name: "close_tab",
    description: "Close a browser tab.",
    shape: { tabId },
  }),
  browserTool({
    name: "run_goal",
    description:
      'PRIMARY browser interaction tool when Ultrafast is enabled. Use this FIRST for clicking, typing, selecting, scrolling, filtering, form filling, and multi-page flows inside an existing tab — bundle consecutive steps across page transitions into ONE call with a visible final stop condition. Pass optional startUrl to navigate and act in one call without a preliminary snapshot, expectVisible to deterministically gate DONE until target text/selectors render, and extract to return sanitized DOM/text/links/tables immediately on DONE (avoiding follow-up snapshot/evaluate calls). Real UI actions: never use run_goal to submit irreversible actions (purchase, payment, posting, deletion) unless the user approved. Do NOT use run_goal for passwords/login/payment secrets, CAPTCHA, SVG/canvas charts, or arbitrary JS — read results from finalSnapshot/extracted. Writing goals in the page/user language (including Chinese/Cantonese) works well; no need to translate to English. Budget reference: ~0.25-0.45s/action, ~0.2s/scroll, 3-7s per unquoted text field (0ms when quoted); stepsExecuted counts executed actions only (excludes WAIT and terminal DONE; WAIT caps at 8 consecutive / 20 total). Return notes: finalSnapshot.controls includes value/checked/selected/expanded/href and finalSnapshot.signals lists active tabs and alerts; urlChanged/titleChanged compare start vs end only (check executedActions/sideEffectSummary for intermediate URLs); filter timings by kind ("action"|"wait"|"terminal") and check textSource ("literal"|"helper").',
    shape: {
      tabId,
      goal: z
        .string()
        .trim()
        .min(1)
        .max(2_000)
        .describe(
          'Ordered interaction steps (max 2000 chars, may span multiple pages in the same tab) plus a visible final stop condition (for data lookup, e.g. "stop once the showtimes list appears", then read finalSnapshot/extracted yourself). ALWAYS wrap exact text to type in double quotes (e.g. enter "Chan Tai Man", "Tokyo"); unquoted text invokes the text helper (+3-7s per field). When multiple controls share a name, specify position and control type (e.g. "the top filter dropdown labeled 类别"), and prefer direct links over sibling "menu" buttons. For delayed/loading content ("Loading..."), explicitly instruct to keep waiting with WAIT until the expected content appears (or pass expectVisible), or the model may return model_blocked early. Do not include "report/summarize" instructions.',
        ),
      startUrl: z
        .string()
        .trim()
        .url()
        .optional()
        .describe("Optional URL to navigate the tab to before running the goal, avoiding a separate navigate call."),
      scrollToText: z
        .string()
        .trim()
        .min(1)
        .max(200)
        .optional()
        .describe(
          "Optional text (e.g. a target control label, tab name, or section title) to deterministically scroll into view (instant scrollIntoView) before the first decision, avoiding repeated SCROLL_DOWN/SCROLL_UP steps on very long pages.",
        ),
      maxSteps: z
        .number()
        .int()
        .min(1)
        .max(60)
        .optional()
        .describe(
          "Maximum executed browser actions (excludes WAIT and DONE). Defaults to 30, max 60. Raise if >20 actions are expected.",
        ),
      timeoutMs: z
        .number()
        .int()
        .min(1_000)
        .max(120_000)
        .optional()
        .describe(
          "Overall run timeout in milliseconds. Defaults to 45000, max 120000. Raise if >20 actions or multiple unquoted text inputs (3-7s each) are expected.",
        ),
      detailLevel: z
        .enum(["summary", "full"])
        .optional()
        .describe(
          'Response verbosity: "summary" (default: finalSnapshot.visibleText truncated to 3000 chars, up to 15 controls, omits per-step topCandidates; top-level topCandidates appears only on blocked, max 3) or "full" (visibleText up to 6000 chars, up to 30 controls, and per-step topCandidates max 3). Use "full" on long pages when you need more text or controls.',
        ),
      followNewTab: z
        .boolean()
        .optional()
        .describe(
          "When true, if a click opens a new tab (e.g. target=_blank), automatically switch to that tab and continue the goal instead of stopping.",
        ),
      expectVisible: z
        .object({
          text: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
          selectors: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
        })
        .optional()
        .describe(
          "Optional deterministic stop guard: DONE is only accepted once all listed text substrings and CSS selectors are visible; otherwise the runner waits with backoff before continuing.",
        ),
      expectHidden: z
        .object({
          text: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
          selectors: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
        })
        .optional()
        .describe(
          "Optional deterministic wait-until-gone guard (e.g. loading spinners or overlays): waits with backoff before clicking/typing and before DONE until none of the listed text substrings or selectors are visible.",
        ),
      extract: z
        .object({
          selectors: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
          containsText: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
          mode: z.enum(["clean_html", "text", "links", "tables"]).optional(),
          maxChars: z.number().int().min(200).max(12_000).optional(),
        })
        .optional()
        .describe(
          'Optional read-only DOM extraction executed automatically on DONE (sanitized and scrubbed). Provide CSS selectors or containsText keywords (containsText returns the smallest matching container, so pick a keyword inside the desired content block or use a CSS selector), plus mode ("clean_html" default, "text", "links", or "tables") and maxChars (default 4000, max 12000).',
        ),
      extractOnBlocked: z
        .boolean()
        .optional()
        .describe(
          "When true (and extract is set), also run extract on non-secret blocked outcomes (e.g. timeout, max_steps_reached, low_confidence) so already-visible data is returned without an extra snapshot.",
        ),
      stages: z
        .array(
          z.object({
            goal: z.string().trim().min(1).max(2_000),
            scrollToText: z.string().trim().min(1).max(200).optional(),
            expectVisible: z
              .object({
                text: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
                selectors: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
              })
              .optional(),
            expectHidden: z
              .object({
                text: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
                selectors: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
              })
              .optional(),
            extract: z
              .object({
                selectors: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
                containsText: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
                mode: z.enum(["clean_html", "text", "links", "tables"]).optional(),
                maxChars: z.number().int().min(200).max(12_000).optional(),
              })
              .optional(),
          }),
        )
        .min(1)
        .max(8)
        .optional()
        .describe(
          "Optional multi-stage pipeline executed sequentially in one call (each stage can have its own goal, scrollToText, expectVisible, expectHidden, and extract). Stops on the first blocked stage and returns per-stage stageResults.",
        ),
    },
  }),
] as const;

export function isBrowserToolExposed(name: string, env?: NodeJS.ProcessEnv): boolean {
  return name !== "run_goal" || isUltrafastEnabled(env);
}

export function browserDynamicTools(env?: NodeJS.ProcessEnv) {
  return [
    {
      type: "namespace" as const,
      name: OPENBOT_BROWSER_NAMESPACE,
      description: "Operate OpenBot's private, persistent native Electron/CDP browser.",
      tools: BROWSER_TOOL_DEFINITIONS.filter((definition) => isBrowserToolExposed(definition.name, env)).map(
        (definition) => ({
          type: "function" as const,
          name: definition.name,
          description: definition.description,
          inputSchema: advertisedJsonSchema(definition.schema),
        }),
      ),
    },
  ];
}

export const BROWSER_DYNAMIC_TOOLS = browserDynamicTools();

export type BrowserToolCall = ReturnType<(typeof BROWSER_TOOL_DEFINITIONS)[number]["parse"]>;
export type BrowserToolArguments<Name extends BrowserToolCall["tool"]> = Extract<
  BrowserToolCall,
  { tool: Name }
>["args"];

export function parseBrowserToolCall(tool: string, value: unknown): BrowserToolCall {
  const definition = BROWSER_TOOL_DEFINITIONS.find((candidate) => candidate.name === tool);
  if (!definition) throw new Error(`Unknown browser tool: ${tool}`);
  return definition.parse(repairBrowserToolInput(tool, value).value);
}

export function parseBrowserToolArguments(tool: "upload_files", value: unknown): BrowserToolArguments<"upload_files">;
export function parseBrowserToolArguments(tool: string, value: unknown): BrowserToolCall["args"];
export function parseBrowserToolArguments(tool: string, value: unknown): BrowserToolCall["args"] {
  return parseBrowserToolCall(tool, value).args;
}
