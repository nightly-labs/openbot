import type {
  AccountDeletionStatus,
  AccountSession,
  AppAppearancePreference,
  AppInfo,
  ApprovalAutomationPreference,
  AppSetupState,
  AppThemePalette,
  CentralAuthState,
  MobileConnectedDevice,
  NotificationOpenedEvent,
  UpdateStatus,
  WorkflowNotificationOpenedEvent,
} from "@openbot/contracts/ipc";
import { describe, expect, it } from "vitest";
import {
  decodeAccountDeletionStatus,
  decodeAccountSessions,
  decodeAnalyticsPreference,
  decodeAppAppearancePreference,
  decodeAppBehaviorPreference,
  decodeAppInfo,
  decodeAppLanguagePreference,
  decodeApprovalAutomationPreference,
  decodeAppSetupState,
  decodeBillingPlanChangePreview,
  decodeBillingState,
  decodeCentralAuthState,
  decodeChatWindowTargets,
  decodeCustomAgentResult,
  decodeCustomAgents,
  decodeCustomAgentUsage,
  decodeCustomServerCheckoutResult,
  decodeDetectedModelServers,
  decodeDiscoverModelsResult,
  decodeFollowUpsOpenedEvent,
  decodeHostedServer,
  decodeHostedServerLatency,
  decodeInstalledFonts,
  decodeLicenseReminderClaim,
  decodeMobileConnectedDevices,
  decodeMobileConnectTicket,
  decodeNotificationOpenedEvent,
  decodeNotificationPreference,
  decodePendingEmailLink,
  decodePendingMarketplaceListing,
  decodeProviderDetectionSettings,
  decodeSentMessageStats,
  decodeTelemetryPreference,
  decodeUpdatePreference,
  decodeUpdateStatus,
  decodeVoiceServerProbe,
  decodeVoiceServerSettings,
  decodeWindowFrameState,
  decodeWorkflowNotificationOpenedEvent,
} from "./app-decoding";

const omarchyPalette = {
  id: "omarchy",
  name: "Omarchy",
  scheme: "dark",
  colors: {
    canvas: "#1a1b26",
    frame: "#13141c",
    sidebar: "#13141c",
    surface: "#24283b",
    text: "#a9b1d6",
    textMuted: "#565f89",
    border: "#414868",
    accent: "#7aa2f7",
    accentForeground: "#1a1b26",
    success: "#9ece6a",
    warning: "#e0af68",
    danger: "#f7768e",
  },
} satisfies AppThemePalette;

const updateStatus = {
  phase: "downloading",
  currentVersion: "1.0.0",
  availableVersion: "1.1.0",
  progress: 40,
  checkedAt: "2026-09-23T10:00:00.000Z",
  message: null,
  errorCode: null,
} satisfies UpdateStatus;

const detectedServer = {
  id: "ollama",
  name: "Ollama",
  baseUrl: "http://127.0.0.1:11434/v1",
  models: [{ id: "qwen3" }],
};

const customAgent = {
  id: "goose",
  name: "Goose",
  command: "goose",
  args: ["acp"],
  envNames: ["OPENAI_API_KEY"],
  usagePrompt: null,
  resolvedCommand: "/opt/homebrew/bin/goose",
};

const codeSent = {
  status: "code_sent",
  challengeId: "challenge-1",
  email: "user@example.com",
  expiresAt: 2,
  resendAvailableAt: 1,
} satisfies CentralAuthState;

const voiceServer = {
  address: "http://studio.local:8000/v1",
  hasApiKey: true,
  routes: {
    dictation: true,
    speech: false,
    transcriptionModel: "Systran/faster-whisper-large-v3",
    speechModel: null,
    voice: null,
  },
};

const valid: [string, (value: unknown) => unknown, unknown][] = [
  ["server latency null", decodeHostedServerLatency, null],
  ["server latency 1", decodeHostedServerLatency, 1],
  ["server latency 6000", decodeHostedServerLatency, 6000],
  ["an opened custom server checkout", decodeCustomServerCheckoutResult, { opened: true }],
  ["a custom server checkout with no link", decodeCustomServerCheckoutResult, { opened: false }],
  [
    "app behavior with a quit guard",
    decodeAppBehaviorPreference,
    {
      launchAtLogin: true,
      keepRunningInBackground: false,
      showInDock: true,
      keepAwake: null,
      keepAwakeOnBattery: null,
      quitGuard: "always",
      useGpu: false,
      useGpuAtStart: true,
    },
  ],
  [
    "app behavior with no quit guard",
    decodeAppBehaviorPreference,
    {
      launchAtLogin: true,
      keepRunningInBackground: false,
      showInDock: true,
      keepAwake: null,
      keepAwakeOnBattery: null,
      quitGuard: null,
      useGpu: null,
      useGpuAtStart: null,
    },
  ],
  ["a voice server", decodeVoiceServerSettings, voiceServer],
  ["no voice server", decodeVoiceServerSettings, null],
  [
    "a voice server test that found models",
    decodeVoiceServerProbe,
    { ok: true, models: { transcription: ["whisper-1"], speech: ["kokoro"], voices: ["af_heart"] } },
  ],
  [
    "a voice server test that failed",
    decodeVoiceServerProbe,
    { ok: false, field: "apiKey", message: "studio.local:8000 refused the API key." },
  ],
  [
    "app info",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "darwin", variant: "dev" } satisfies AppInfo,
  ],
  [
    "app info with Meet enabled",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "darwin", variant: "dev", meetEnabled: true } satisfies AppInfo,
  ],
  [
    "app info with an install ID",
    decodeAppInfo,
    {
      name: "OpenBot",
      version: "1.0.0",
      platform: "darwin",
      variant: "production",
      analyticsInstallId: "install-0b5c7c9e-8d55-4a3f-9d0e-2f7c1a6b4e21",
    } satisfies AppInfo,
  ],
  [
    "app info drawn on the CPU",
    decodeAppInfo,
    {
      name: "OpenBot",
      version: "1.0.0",
      platform: "linux",
      variant: "production",
      softwareRendering: true,
    } satisfies AppInfo,
  ],
  [
    "app info on a Mac set to a 24-hour clock",
    decodeAppInfo,
    {
      name: "OpenBot",
      version: "1.0.0",
      platform: "darwin",
      variant: "production",
      hourCycle: "h23",
    } satisfies AppInfo,
  ],
  [
    "app info on an X11 desktop with no compositor",
    decodeAppInfo,
    {
      name: "OpenBot",
      version: "1.0.0",
      platform: "linux",
      variant: "production",
      aboveAppsSupport: "no-compositor",
    } satisfies AppInfo,
  ],
  [
    "app info on a server with no Dynamic Island",
    decodeAppInfo,
    {
      name: "OpenBot",
      version: "1.0.0",
      platform: "linux",
      variant: "production",
      dynamicIslandUnavailable: true,
    } satisfies AppInfo,
  ],
  [
    "app info with all telemetry off",
    decodeAppInfo,
    {
      name: "OpenBot",
      version: "1.0.0",
      platform: "darwin",
      variant: "production",
      telemetryOff: true,
    } satisfies AppInfo,
  ],
  ["sent message stats", decodeSentMessageStats, { firstSentAt: "2026-11-01T09:30:00.000Z", sentCount: 12 }],
  ["sent message stats before the first message", decodeSentMessageStats, { firstSentAt: null, sentCount: 0 }],
  ["the first license reminder claim", decodeLicenseReminderClaim, true],
  ["a repeated license reminder claim", decodeLicenseReminderClaim, false],
  [
    "setup state",
    decodeAppSetupState,
    { completed: true, preferredProvider: "codex", preferredModel: null } satisfies AppSetupState,
  ],
  ["analytics preference", decodeAnalyticsPreference, { enabled: false }],
  ["telemetry preference", decodeTelemetryPreference, { off: true }],
  [
    "approval automation",
    decodeApprovalAutomationPreference,
    {
      defaultAutoApprove: true,
      autoApproveOverrides: { "agent-1": false },
    } satisfies ApprovalAutomationPreference,
  ],
  ["language preference", decodeAppLanguagePreference, { language: "fr" }],
  [
    "appearance preference",
    decodeAppAppearancePreference,
    {
      appearance: "light",
      transparentWindow: true,
      palette: null,
      palettes: [],
      chatBackgroundLight: null,
      chatBackgroundDark: null,
      interfaceFont: null,
      codeFont: null,
    } satisfies AppAppearancePreference,
  ],
  [
    "appearance preference with a theme palette",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: "omarchy",
      palettes: [omarchyPalette],
      chatBackgroundLight: null,
      chatBackgroundDark: null,
      interfaceFont: null,
      codeFont: null,
    },
  ],
  [
    "appearance preference with a chat background for each scheme",
    decodeAppAppearancePreference,
    {
      appearance: "system",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: "#f1f2ff",
      chatBackgroundDark: "#162232",
      interfaceFont: null,
      codeFont: null,
    } satisfies AppAppearancePreference,
  ],
  [
    "appearance preference with an interface font and a code font",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: null,
      chatBackgroundDark: null,
      interfaceFont: "Noto Sans Arabic",
      codeFont: "JetBrains Mono",
    } satisfies AppAppearancePreference,
  ],
  ["installed fonts", decodeInstalledFonts, ["Al Bayan", "DejaVu Sans", "Noto Kufi Arabic"]],
  ["signed out", decodeCentralAuthState, { status: "signed_out" } satisfies CentralAuthState],
  [
    "signed out after a keyring change",
    decodeCentralAuthState,
    { status: "signed_out", reason: "keyring_changed" } satisfies CentralAuthState,
  ],
  ["code sent", decodeCentralAuthState, codeSent],
  [
    "code sent with every option",
    decodeCentralAuthState,
    {
      ...codeSent,
      developmentCode: "123456",
      issue: { code: "rate_limited", message: "Wait.", retryAfterSeconds: 30 },
    } satisfies CentralAuthState,
  ],
  [
    "signed in",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null },
    } satisfies CentralAuthState,
  ],
  [
    "signed in with personal follow-up settings",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: {
        id: "user-1",
        email: "user@example.com",
        name: null,
        avatarUrl: null,
        followUpPreferences: {
          revision: 1,
          enabled: false,
          alerts: false,
          topics: ["waiting"],
          timezone: "UTC",
          startHour: 8,
          endHour: 18,
        },
      },
    } satisfies CentralAuthState,
  ],
  [
    "signed in with an analytics answer",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, analyticsEnabled: true },
    } satisfies CentralAuthState,
  ],
  [
    "signed in with a chat color",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, chatColor: "#3b82f6" },
    } satisfies CentralAuthState,
  ],
  [
    "signed in with no chat color",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, chatColor: null },
    } satisfies CentralAuthState,
  ],
  [
    "account error",
    decodeCentralAuthState,
    { status: "error", issue: { code: "offline", message: "No network." } } satisfies CentralAuthState,
  ],
  [
    "account error with an email suggestion",
    decodeCentralAuthState,
    {
      status: "error",
      issue: { code: "invalid_email", message: "Enter a valid email address.", suggestion: "ada@gmail.com" },
    } satisfies CentralAuthState,
  ],
  [
    "account error with a human check link",
    decodeCentralAuthState,
    {
      status: "error",
      issue: {
        code: "rate_limited",
        message: "Wait.",
        retryAfterSeconds: 3_600,
        humanCheckUrl: "https://openbot.run/human-check#t=token",
      },
    } satisfies CentralAuthState,
  ],
  ["Mobile Connect ticket", decodeMobileConnectTicket, { qrData: "openbot://mobile-connect", expiresAt: 1 }],
  [
    "connected devices",
    decodeMobileConnectedDevices,
    [
      { sessionId: "session-1", name: "Phone", platform: "ios", connectedAt: 1, lastActiveAt: 2, via: "link" },
      {
        sessionId: "session-2",
        name: "Phone",
        platform: "ios",
        connectedAt: 1,
        lastActiveAt: 2,
        via: "link",
        connectLinkHostId: "studio",
      },
    ] satisfies MobileConnectedDevice[],
  ],
  [
    "account sessions",
    decodeAccountSessions,
    [
      { sessionId: "session-1", name: "Mac", kind: "desktop", current: true, connectedAt: 1, lastActiveAt: 2 },
      {
        sessionId: "session-2",
        name: "Team server",
        kind: "desktop",
        current: false,
        connectedAt: 1,
        lastActiveAt: 2,
        hostedServer: true,
        revocable: false,
      },
    ] satisfies AccountSession[],
  ],
  [
    "an account deletion that is not scheduled",
    decodeAccountDeletionStatus,
    { scheduledAt: null, blockers: { paidPlans: 1, sharedServers: 0 } } satisfies AccountDeletionStatus,
  ],
  [
    "a scheduled account deletion",
    decodeAccountDeletionStatus,
    { scheduledAt: 1_800_000_000_000, blockers: { paidPlans: 0, sharedServers: 0 } } satisfies AccountDeletionStatus,
  ],
  ["update status", decodeUpdateStatus, updateStatus],
  ["host-managed update status", decodeUpdateStatus, { ...updateStatus, managedByHost: true } satisfies UpdateStatus],
  [
    "update status with a staged release",
    decodeUpdateStatus,
    { ...updateStatus, phase: "up-to-date", stagedVersion: "0.68.0" } satisfies UpdateStatus,
  ],
  [
    "update status below the minimum version",
    decodeUpdateStatus,
    { ...updateStatus, phase: "downloading", requiredVersion: "0.70.0" } satisfies UpdateStatus,
  ],
  [
    "update preference",
    decodeUpdatePreference,
    { autoDownload: true, allowRemoteUpdates: true, autoInstall: false, earlyAccess: true },
  ],
  ["notification preference", decodeNotificationPreference, { desktopNotifications: true, messagePreview: false }],
  [
    "opened notification",
    decodeNotificationOpenedEvent,
    { serverId: "local", agentId: "agent-1", threadId: null } satisfies NotificationOpenedEvent,
  ],
  [
    "opened channel notification",
    decodeNotificationOpenedEvent,
    { serverId: "local", agentId: "agent-1", threadId: null, channelId: "channel-1" } satisfies NotificationOpenedEvent,
  ],
  [
    "opened workflow notification",
    decodeWorkflowNotificationOpenedEvent,
    { serverId: "local", workflowId: "workflow-1" } satisfies WorkflowNotificationOpenedEvent,
  ],
  ["opened follow-ups", decodeFollowUpsOpenedEvent, { serverId: "local" }],
  ["chat windows", decodeChatWindowTargets, [{ serverId: "local", agentId: "agent-1" }]],
  ["window frame state", decodeWindowFrameState, { buttons: true, maximized: false }],
  ["detected model servers", decodeDetectedModelServers, [detectedServer]],
  ["custom agents", decodeCustomAgents, [customAgent, { ...customAgent, id: "qwen", resolvedCommand: null }]],
  ["a custom agent with a usage prompt", decodeCustomAgents, [{ ...customAgent, usagePrompt: "/usage" }]],
  [
    "a registry install result with no usage prompt",
    decodeCustomAgentResult,
    {
      agents: [Object.fromEntries(Object.entries(customAgent).filter(([key]) => key !== "usagePrompt"))],
      restart: "not-running",
    },
  ],
  ["custom agent usage", decodeCustomAgentUsage, [{ id: "devin", text: "Plan: Pro\n42% left" }]],
  ["a model list", decodeDiscoverModelsResult, { models: [{ id: "qwen3" }] }],
  [
    "detection settings",
    decodeProviderDetectionSettings,
    { enabled: true, addresses: ["http://192.168.1.20:11434/v1"], folders: ["~/bin"], hiddenIds: [] },
  ],
];

const malformed: [string, (value: unknown) => unknown, unknown][] = [
  ["server latency 0", decodeHostedServerLatency, 0],
  ["server latency 1.5", decodeHostedServerLatency, 1.5],
  ["server latency 6001", decodeHostedServerLatency, 6001],
  ["server latency 10", decodeHostedServerLatency, "10"],
  ["server latency Number.NaN", decodeHostedServerLatency, Number.NaN],
  ["a custom server checkout without a result", decodeCustomServerCheckoutResult, {}],
  ["a custom server checkout with a text result", decodeCustomServerCheckoutResult, { opened: "yes" }],
  [
    "an unknown quit guard",
    decodeAppBehaviorPreference,
    {
      launchAtLogin: true,
      keepRunningInBackground: false,
      showInDock: true,
      keepAwake: null,
      keepAwakeOnBattery: null,
      quitGuard: "sometimes",
    },
  ],
  [
    "a missing quit guard",
    decodeAppBehaviorPreference,
    {
      launchAtLogin: true,
      keepRunningInBackground: false,
      showInDock: true,
      keepAwake: null,
      keepAwakeOnBattery: null,
    },
  ],
  [
    "a Dock choice that is not a switch",
    decodeAppBehaviorPreference,
    {
      launchAtLogin: true,
      keepRunningInBackground: true,
      showInDock: "hidden",
      keepAwake: null,
      keepAwakeOnBattery: null,
      quitGuard: null,
      useGpu: null,
      useGpuAtStart: null,
    },
  ],
  [
    "a GPU choice that is not a switch",
    decodeAppBehaviorPreference,
    {
      launchAtLogin: true,
      keepRunningInBackground: false,
      showInDock: true,
      keepAwake: null,
      keepAwakeOnBattery: null,
      quitGuard: null,
      useGpu: "off",
      useGpuAtStart: true,
    },
  ],
  ["sent message stats with a negative count", decodeSentMessageStats, { firstSentAt: null, sentCount: -1 }],
  ["a license reminder claim with a text answer", decodeLicenseReminderClaim, "false"],
  [
    "app info with an install ID that is not text",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "darwin", variant: "production", analyticsInstallId: 1 },
  ],
  [
    "app info with invalid Meet availability",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "darwin", variant: "dev", meetEnabled: "false" },
  ],
  [
    "app info with a software rendering flag that is not a boolean",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "linux", variant: "production", softwareRendering: "yes" },
  ],
  [
    "app info with an unknown hour cycle",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "darwin", variant: "production", hourCycle: "h24" },
  ],
  [
    "app info with an unknown agent dock screen support",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "linux", variant: "production", aboveAppsSupport: "no-composer" },
  ],
  [
    "app info with a Dynamic Island availability that is not a boolean",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "linux", variant: "production", dynamicIslandUnavailable: "yes" },
  ],
  ["a voice server with its key", decodeVoiceServerSettings, { ...voiceServer, apiKey: "sk-secret" }],
  [
    "a voice server that dictates with no model",
    decodeVoiceServerSettings,
    { ...voiceServer, routes: { ...voiceServer.routes, transcriptionModel: null } },
  ],
  [
    "a voice server that speaks with no voice",
    decodeVoiceServerSettings,
    { ...voiceServer, routes: { ...voiceServer.routes, speech: true, speechModel: "kokoro", voice: null } },
  ],
  ["a voice server test with an unknown field", decodeVoiceServerProbe, { ok: false, field: "model", message: "" }],
  [
    "a voice server test with an empty model",
    decodeVoiceServerProbe,
    { ok: true, models: { transcription: [""], speech: [], voices: [] } },
  ],
  [
    "app info on an unknown platform",
    decodeAppInfo,
    { name: "OpenBot", version: "1", platform: "aix", variant: "dev" },
  ],
  [
    "setup state with an unknown provider",
    decodeAppSetupState,
    { completed: true, preferredProvider: "other", preferredModel: null },
  ],
  ["analytics preference without a switch", decodeAnalyticsPreference, {}],
  ["telemetry preference without a switch", decodeTelemetryPreference, {}],
  ["telemetry preference with a string switch", decodeTelemetryPreference, { off: "true" }],
  [
    "app info with a telemetry switch that is not true",
    decodeAppInfo,
    { name: "OpenBot", version: "1", platform: "darwin", variant: "production", telemetryOff: false },
  ],
  ["approval automation without overrides", decodeApprovalAutomationPreference, { defaultAutoApprove: true }],
  ["language preference with an unknown tag", decodeAppLanguagePreference, { language: "xx" }],
  ["appearance preference with no transparent window", decodeAppAppearancePreference, { appearance: "dark" }],
  [
    "appearance preference with a string transparent window",
    decodeAppAppearancePreference,
    { appearance: "dark", transparentWindow: "true" },
  ],
  [
    "appearance preference with no theme palettes",
    decodeAppAppearancePreference,
    { appearance: "dark", transparentWindow: false, palette: null },
  ],
  [
    "a theme palette id with a path",
    decodeAppAppearancePreference,
    { appearance: "dark", transparentWindow: false, palette: "../omarchy", palettes: [] },
  ],
  [
    "a theme palette color that is not hex",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [{ ...omarchyPalette, colors: { ...omarchyPalette.colors, accent: "red; background: url(x)" } }],
    },
  ],
  [
    "a theme palette with a missing color",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [{ ...omarchyPalette, colors: { canvas: "#1a1b26" } }],
    },
  ],
  [
    "appearance preference with no chat background",
    decodeAppAppearancePreference,
    { appearance: "dark", transparentWindow: false, palette: null, palettes: [] },
  ],
  [
    "appearance preference with no font",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: null,
      chatBackgroundDark: null,
    },
  ],
  [
    "a font name that ends the CSS string",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: null,
      chatBackgroundDark: null,
      interfaceFont: 'Arial"; background: url(x)',
      codeFont: null,
    },
  ],
  ["an installed font with a semicolon", decodeInstalledFonts, ["Arial", "Menlo; color: red"]],
  ["installed fonts that are not a list", decodeInstalledFonts, "Arial"],
  [
    "a chat background that is not a hex color",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: null,
      chatBackgroundDark: "red; background: url(x)",
    },
  ],
  [
    "a chat background with an alpha channel",
    decodeAppAppearancePreference,
    {
      appearance: "light",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: "#f1f2ff00",
      chatBackgroundDark: null,
    },
  ],
  ["an unknown account status", decodeCentralAuthState, { status: "banned" }],
  ["signed out with an unknown reason", decodeCentralAuthState, { status: "signed_out", reason: "expired" }],
  ["signed in without a user", decodeCentralAuthState, { status: "signed_in" }],
  ["code sent with a text expiry", decodeCentralAuthState, { ...codeSent, expiresAt: "soon" }],
  ["Mobile Connect ticket without data", decodeMobileConnectTicket, { expiresAt: 1 }],
  [
    "an invalid phone link host",
    decodeMobileConnectedDevices,
    [
      {
        sessionId: "s",
        name: "n",
        platform: "ios",
        connectedAt: 1,
        lastActiveAt: 2,
        via: "link",
        connectLinkHostId: false,
      },
    ],
  ],
  ["a device on an unknown platform", decodeMobileConnectedDevices, [{ sessionId: "s", name: "n", platform: "tv" }]],
  ["account sessions that are not a list", decodeAccountSessions, { sessionId: "s" }],
  [
    "an account session with a text revocable",
    decodeAccountSessions,
    [{ sessionId: "s", name: "n", kind: "desktop", current: false, connectedAt: 1, lastActiveAt: 2, revocable: "no" }],
  ],
  ["update status in an unknown phase", decodeUpdateStatus, { ...updateStatus, phase: "done" }],
  ["update status with an unknown failure", decodeUpdateStatus, { ...updateStatus, errorCode: "boom" }],
  ["update status with a staged release that is not text", decodeUpdateStatus, { ...updateStatus, stagedVersion: 68 }],
  [
    "update status with a minimum version that is not text",
    decodeUpdateStatus,
    { ...updateStatus, requiredVersion: 70 },
  ],
  ["update preference without a switch", decodeUpdatePreference, null],
  ["notification preference without a switch", decodeNotificationPreference, { desktopNotifications: "yes" }],
  ["opened notification without an agent", decodeNotificationOpenedEvent, { serverId: "local", threadId: null }],
  [
    "opened notification with a non-string channel",
    decodeNotificationOpenedEvent,
    { serverId: "local", agentId: "agent-1", threadId: null, channelId: 7 },
  ],
  ["opened follow-ups without a server", decodeFollowUpsOpenedEvent, {}],
  ["opened workflow notification without a workflow", decodeWorkflowNotificationOpenedEvent, { serverId: "local" }],
  ["a chat window without an agent", decodeChatWindowTargets, [{ serverId: "local" }]],
  ["chat windows that are not a list", decodeChatWindowTargets, { serverId: "local", agentId: "agent-1" }],
  ["a window frame state without buttons", decodeWindowFrameState, { maximized: true }],
  ["a window frame state with a text value", decodeWindowFrameState, { buttons: "yes", maximized: false }],
  ["a detected server with a key", decodeDetectedModelServers, [{ ...detectedServer, apiKey: "sk-x" }]],
  ["a detected server with headers", decodeDetectedModelServers, [{ ...detectedServer, headers: [] }]],
  ["a custom agent with its environment", decodeCustomAgents, [{ ...customAgent, env: [] }]],
  ["a custom agent with its ciphertext", decodeCustomAgents, [{ ...customAgent, secret: "c2VhbGVk" }]],
  ["a custom agent with a value", decodeCustomAgents, [{ ...customAgent, value: "sk-x" }]],
  ["a custom agent with a two-line usage prompt", decodeCustomAgents, [{ ...customAgent, usagePrompt: "/usage\nrm" }]],
  ["custom agent usage of an invalid id", decodeCustomAgentUsage, [{ id: "Not An Id", text: "42%" }]],
  ["custom agent usage with no text", decodeCustomAgentUsage, [{ id: "devin", text: null }]],
  ["an account deletion with no blockers", decodeAccountDeletionStatus, { scheduledAt: null }],
  [
    "an account deletion with a negative blocker count",
    decodeAccountDeletionStatus,
    { scheduledAt: null, blockers: { paidPlans: -1, sharedServers: 0 } },
  ],
  [
    "an account deletion with a text date",
    decodeAccountDeletionStatus,
    { scheduledAt: "2027-01-07", blockers: { paidPlans: 0, sharedServers: 0 } },
  ],
  [
    "personal follow-up settings with server data",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: {
        id: "user-1",
        email: "user@example.com",
        name: null,
        avatarUrl: null,
        followUpPreferences: {
          revision: 1,
          enabled: true,
          alerts: false,
          topics: ["waiting"],
          timezone: "UTC",
          startHour: 8,
          endHour: 18,
          focus: "server only",
        },
      },
    },
  ],
  [
    "an account analytics answer that is not a yes or a no",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, analyticsEnabled: "yes" },
    },
  ],
  [
    "an account chat color that is not a lower-case hex color",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, chatColor: "#3B82F6" },
    },
  ],
  [
    "an account chat color that is a CSS expression",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, chatColor: "red;x:url(a)" },
    },
  ],
  [
    "a human check link that is not a web address",
    decodeCentralAuthState,
    { status: "error", issue: { code: "rate_limited", message: "Wait.", humanCheckUrl: "javascript:alert(1)" } },
  ],
  ["a model list with an empty id", decodeDiscoverModelsResult, { models: [{ id: "" }] }],
  [
    "detection settings without a switch",
    decodeProviderDetectionSettings,
    { addresses: [], folders: [], hiddenIds: [] },
  ],
];

describe("app decoding", () => {
  it.each(valid)("keeps %s unchanged", (_name, decode, value) => {
    expect(decode(value)).toEqual(value);
  });

  it.each(malformed)("rejects %s", (_name, decode, value) => {
    expect(() => decode(value)).toThrow(/^Invalid /);
  });
});

const AGENT_ID = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("pending Marketplace listing", () => {
  it.each([
    ["an agent", { kind: "agent", id: AGENT_ID }],
    ["a curated agent", { kind: "agent", id: "openbot-curated-agent-copy-editor" }],
    ["a skill", { kind: "skill", id: "release-notes" }],
  ])("keeps %s", (_name, value) => {
    expect(decodePendingMarketplaceListing(value)).toEqual(value);
  });

  it("drops a field main did not name", () => {
    expect(decodePendingMarketplaceListing({ kind: "skill", id: "release-notes", install: true })).toEqual({
      kind: "skill",
      id: "release-notes",
    });
  });

  it.each([
    ["no link", null],
    ["a bare slug", "release-notes"],
    ["an unknown kind", { kind: "plugin", id: "release-notes" }],
    ["an agent id in upper case", { kind: "agent", id: AGENT_ID.toUpperCase() }],
    ["an agent with a path", { kind: "agent", id: "../account" }],
    ["an agent with a dot", { kind: "agent", id: "agent.md" }],
    ["an agent id over 128 characters", { kind: "agent", id: "a".repeat(129) }],
    ["a skill with a path", { kind: "skill", id: "../account" }],
    ["a skill with a dot", { kind: "skill", id: "notes.md" }],
    ["a skill slug over 64 characters", { kind: "skill", id: "a".repeat(65) }],
    ["an empty id", { kind: "skill", id: "" }],
    ["an id that is not text", { kind: "agent", id: 42 }],
  ])("refuses %s", (_name, value) => {
    expect(decodePendingMarketplaceListing(value)).toBeNull();
  });
});

describe("pending email link", () => {
  const link = { serverId: AGENT_ID, accountId: "mailbox-1", messageId: "<order-42@acme.test>" };

  it("keeps a link and drops a field main did not name", () => {
    expect(decodePendingEmailLink(link)).toEqual(link);
    expect(decodePendingEmailLink({ ...link, open: true })).toEqual(link);
  });

  it.each([
    ["no link", null],
    ["a link as text", "openbot://email/server/mailbox?message=order-42%40acme.test"],
    ["a server id with a path", { ...link, serverId: "../account" }],
    ["a mailbox id with a slash", { ...link, accountId: "mailbox/1" }],
    ["a message id without angle brackets", { ...link, messageId: "order-42@acme.test" }],
    ["a message id with a space", { ...link, messageId: "<order 42@acme.test>" }],
    ["a message id over 998 characters", { ...link, messageId: `<${"a".repeat(999)}>` }],
    ["a mailbox id that is not text", { ...link, accountId: 42 }],
  ])("refuses %s", (_name, value) => {
    expect(decodePendingEmailLink(value)).toBeNull();
  });
});

describe("server storage", () => {
  const server = {
    deletionScheduledAt: null,
    serverId: "server-1",
    name: "Server",
    size: "small",
    plan: "starter",
    interval: "month",
    currency: "eur",
    state: "running",
    error: null,
    createdAt: "2026-11-11T12:00:00.000Z",
    updatedAt: "2026-11-11T12:00:00.000Z",
  };
  const plan = {
    subscriptionId: "sub_1",
    serverId: "server-1",
    serverName: "Server",
    plan: "starter",
    interval: "month",
    currency: "eur",
    amount: 900,
    status: "active",
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
  };
  const state = (storageGb?: unknown) => ({
    available: true,
    hasCustomer: true,
    servers: [storageGb === undefined ? plan : { ...plan, storageGb }],
  });

  it("keeps the storage of a hosted server and of a plan", () => {
    expect(decodeHostedServer({ ...server, storageGb: 25 })).toEqual({ ...server, storageGb: 25 });
    expect(decodeBillingState(state(25))).toEqual(state(25));
  });

  it("keeps a server and a plan from an account server that sends no storage", () => {
    expect(decodeHostedServer(server)).toEqual(server);
    expect(decodeBillingState(state())).toEqual(state());
  });

  it.each([
    ["zero", 0],
    ["a negative number", -25],
    ["a fraction", 25.5],
    ["text", "25"],
    ["null", null],
    ["a number that is not safe", 2 ** 60],
  ])("leaves out a storage that is %s", (_name, storageGb) => {
    expect(decodeHostedServer({ ...server, storageGb })).toEqual(server);
    expect(decodeBillingState(state(storageGb))).toEqual(state());
  });

  it("keeps the plan options and a scheduled plan, and leaves out the ones it does not know", () => {
    const options = [
      { plan: "starter", amount: 900 },
      { plan: "standard", amount: null },
      { plan: "mega", amount: 100 },
      { plan: "pro", amount: -1 },
    ];
    expect(
      decodeBillingState({
        available: true,
        hasCustomer: true,
        servers: [{ ...plan, planOptions: options, scheduledPlan: "pro" }],
      }),
    ).toEqual({
      available: true,
      hasCustomer: true,
      servers: [
        {
          ...plan,
          planOptions: [
            { plan: "starter", amount: 900 },
            { plan: "standard", amount: null },
          ],
          scheduledPlan: "pro",
        },
      ],
    });
    expect(
      decodeBillingState({ available: true, hasCustomer: true, servers: [{ ...plan, scheduledPlan: "<b>" }] }),
    ).toEqual(state());
  });

  it("keeps a known move state and drops any other", () => {
    for (const move of ["pending", "requested"]) {
      expect(decodeBillingState({ available: true, hasCustomer: true, servers: [{ ...plan, move }] })).toEqual({
        available: true,
        hasCustomer: true,
        servers: [{ ...plan, move }],
      });
    }
    for (const move of ["now", true, 1, null]) {
      expect(decodeBillingState({ available: true, hasCustomer: true, servers: [{ ...plan, move }] })).toEqual(state());
    }
  });
});

describe("plan change preview decoding", () => {
  const upgrade = {
    kind: "upgrade",
    plan: "pro",
    charge: 4000,
    credit: 2000,
    tax: 0,
    amountDue: 2000,
    nextAmount: 10000,
    periodEnd: 1_800_000_000_000,
    prorationDate: 1_790_000_000,
  };

  it("keeps an upgrade, a downgrade and a kept plan", () => {
    expect(decodeBillingPlanChangePreview(upgrade)).toEqual(upgrade);
    expect(
      decodeBillingPlanChangePreview({
        kind: "downgrade",
        plan: "starter",
        nextAmount: 3000,
        periodEnd: null,
        charge: 9,
      }),
    ).toEqual({ kind: "downgrade", plan: "starter", nextAmount: 3000, periodEnd: null });
    expect(decodeBillingPlanChangePreview({ kind: "keep", plan: "standard", nextAmount: null, periodEnd: 5 })).toEqual({
      kind: "keep",
      plan: "standard",
      nextAmount: null,
      periodEnd: 5,
    });
  });

  it.each([
    ["an unknown kind", { ...upgrade, kind: "refund" }],
    ["an unknown plan", { ...upgrade, plan: "mega" }],
    ["a negative charge", { ...upgrade, charge: -1 }],
    ["a fraction of a cent", { ...upgrade, amountDue: 10.5 }],
    ["text for the tax", { ...upgrade, tax: "0" }],
    ["no proration date", { ...upgrade, prorationDate: undefined }],
    ["a proration date that is zero", { ...upgrade, prorationDate: 0 }],
    ["a period end that is text", { ...upgrade, periodEnd: "soon" }],
  ])("refuses an upgrade with %s", (_name, value) => {
    expect(() => decodeBillingPlanChangePreview(value)).toThrow("Invalid plan change response.");
  });
});
