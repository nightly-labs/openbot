import type { McpSignInPageSource, McpSignInRelaySource } from "@openbot/ui/features/settings/McpSignInPage";
import { useText } from "@openbot/ui/text";
import { createEffect, createStore } from "solid-js";
import type { McpPanelSignInApp } from "./McpSignInAppSection";
import {
  isMcpKeyOnly,
  isMcpSignInCancelled,
  isMcpSignInOnHost,
  type McpServerConfig,
  type McpSignInState,
  type McpTestResult,
  type McpTestState,
  mcpConfigChanged,
  mcpFailureKind,
  mcpSignInAddress,
  mcpTestMessage,
} from "./mcp-servers";

export interface McpServerTools {
  servers: () => readonly McpServerConfig[];
  signIns: () => Record<string, McpSignInState>;
  signInChecks: ReturnType<typeof createMcpSignInChecks>;
  save: (config: McpServerConfig) => Promise<McpServerConfig>;
  test: (config: McpServerConfig) => Promise<McpTestResult>;
  setEnabled: (id: string, enabled: boolean) => Promise<void>;
  toolRuntimeNote: () => string | null;
  signIn: () => McpServerSignIn | undefined;
  signInRequest: () => string | null;
  endSignInRequest: () => void;
}

export interface McpServerSignIn {
  start: (config: McpServerConfig) => Promise<McpTestResult>;
  cancel: (url: string) => Promise<void>;
  signOut: (id: string) => Promise<void>;
  copyLink?: (() => Promise<void>) | undefined;
  pasteAddress?: ((address: string) => Promise<void>) | undefined;
  relay?: McpServerRelay | undefined;
  hostTab?: McpServerHostTab | undefined;
  app?: McpPanelSignInApp | undefined;
}

interface McpServerRelay {
  hostName: string;
  page: (url: string) => McpSignInRelaySource | undefined;
  open: (url: string) => Promise<void>;
  paste: (url: string, address: string) => Promise<void>;
}

interface McpServerHostTab {
  hostName: string;
  page: (url: string) => McpSignInPageSource | undefined;
}

export type SettledTest = Exclude<McpTestState, { status: "testing" } | { status: "signing-in" }>;

export function createMcpSignInChecks(
  host: () => string | undefined,
  servers: McpServerTools["servers"],
  signIns: McpServerTools["signIns"],
) {
  type Check = { hostId: string; config: McpServerConfig; run: number; confirmed: boolean };
  const [checks, setChecks] = createStore<Record<string, Check>>({});
  let run = 0;
  const unsigned = (id: string) => {
    const state = signIns()[id];
    return state !== undefined && !state.signedIn && !state.needsSignIn;
  };
  const matches = (check: Check, current: McpServerConfig) =>
    check.hostId === host() && !mcpConfigChanged({ ...current, enabled: check.config.enabled }, check.config);
  const noSignInNeeded = (current: McpServerConfig) => {
    const check = checks[current.id];
    return check?.confirmed === true && matches(check, current) && unsigned(current.id);
  };
  function clear(id: string) {
    setChecks((draft) => {
      delete draft[id];
    });
  }
  createEffect(
    () =>
      Object.entries(checks).filter(([id, check]) => {
        const current = servers().find((row) => row.id === id);
        return !current || !matches(check, current) || (check.confirmed && !unsigned(id));
      }),
    (expired) => {
      for (const [id] of expired) clear(id);
    },
  );
  function begin(config: McpServerConfig, pending: "testing" | "signing-in") {
    const hostId = host();
    if (!hostId || config.transport !== "http" || (pending === "testing" && !checks[config.id])) return;
    const { id } = config;
    const mine = ++run;
    const confirmed = noSignInNeeded(config);
    setChecks((draft) => {
      draft[id] = { hostId, config, run: mine, confirmed };
    });
    return (result: SettledTest | null) => {
      const check = checks[id];
      if (check?.run !== mine) return;
      const current = servers().find((row) => row.id === id);
      const passed = result?.status === "passed" && (pending === "signing-in" || confirmed);
      if (!passed || !current || !matches(check, current) || !unsigned(id)) return clear(id);
      setChecks((draft) => {
        draft[id] = { hostId, config, run: mine, confirmed: true };
      });
    };
  }
  return { noSignInNeeded, begin, clear };
}

export function useMcpRuns(tools: () => McpServerTools) {
  const { t, sourceText, errorMessage } = useText();

  function failureText(error: string): string {
    return tools().signIn() && isMcpSignInOnHost(error) ? t("error.backend.mcpSignInRequired") : sourceText(error);
  }

  function settled(result: McpTestResult): SettledTest {
    if (result.error) {
      const address = mcpSignInAddress(result.error);
      return {
        status: "failed",
        error: failureText(result.error),
        kind: mcpFailureKind(result.error),
        ...(address ? { address } : {}),
        ...(isMcpKeyOnly(result.error) ? { keyOnly: true as const } : {}),
      };
    }
    return { status: "passed", toolCount: result.toolCount };
  }

  function thrown(error: unknown): SettledTest {
    if (!(error instanceof Error)) return { status: "failed", error: t("mcp.panel.noAnswer"), kind: "other" };
    return {
      status: "failed",
      error: errorMessage(error, t("mcp.panel.noAnswer")),
      kind: mcpFailureKind(error.message),
    };
  }

  async function runTest(config: McpServerConfig): Promise<SettledTest> {
    try {
      return settled(await tools().test(config));
    } catch (error) {
      return thrown(error);
    }
  }

  async function runSignIn(config: McpServerConfig): Promise<SettledTest | null> {
    const signIn = tools().signIn();
    if (!signIn) return null;
    try {
      const result = await signIn.start(config);
      return result.error && isMcpSignInCancelled(result.error) ? null : settled(result);
    } catch (error) {
      return thrown(error);
    }
  }

  const canSignIn = (config: McpServerConfig) => Boolean(tools().signIn()) && config.transport === "http";

  const testMessage = (test: McpTestState) => mcpTestMessage(test, t);

  return { runTest, runSignIn, canSignIn, testMessage };
}

export function mcpTestTone(test: McpTestState): "danger" | "success" | "muted" {
  if (test.status === "failed") return "danger";
  return test.status === "passed" ? "success" : "muted";
}

export function asksForSignIn(test: McpTestState): boolean {
  return test.status === "failed" && test.kind === "sign-in";
}

export function asksForSignInApp(test: McpTestState | null | undefined): boolean {
  return test?.status === "failed" && test.kind === "sign-in-app";
}

export function takesKeyOnly(test: McpTestState | null | undefined): boolean {
  return test?.status === "failed" && test.keyOnly === true;
}
