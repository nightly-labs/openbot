import { mkdir, readFile, writeFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { dirname, join } from "node:path";
import type {
  BackendConnectionMode,
  BackendConnectionState,
  DiscoveredBackendEntry,
  SetBackendConnectionInput,
} from "@openbot/contracts/ipc";
import { isMobileConnectDevelopmentHost } from "@openbot/contracts/mobile-connect";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";

const logger = createOpenBotLogger("backend-connection");
const BACKEND_PROFILE_FILE = "openbot-backend-profile-v1.json";
const PROBE_TIMEOUT_MS = 900;
const DISCOVERY_PORTS = [6743, 5643, 4533, 3100] as const;

interface StoredBackendProfile {
  version: 1;
  mode: BackendConnectionMode;
  selectedUrl: string | null;
  customUrls: string[];
}

const DEFAULT_PROFILE: StoredBackendProfile = {
  version: 1,
  mode: "auto",
  selectedUrl: null,
  customUrls: [],
};

export function normalizeBackendUrl(value: string): string {
  const url = new URL(value.trim());
  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && isMobileConnectDevelopmentHost(url.hostname))) ||
    (url.pathname !== "/" && url.pathname !== "") ||
    url.search !== "" ||
    url.hash !== ""
  ) {
    throw new Error("Backend URL must be HTTPS or a local HTTP development origin (e.g. http://192.168.x.x:5643).");
  }
  return url.origin;
}

export function inferSignalUrl(apiUrl: string): string {
  const url = new URL(apiUrl);
  const protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${url.host}/v1/signal`;
}

function profilePath(userDataPath: string): string {
  return join(userDataPath, BACKEND_PROFILE_FILE);
}

export async function readBackendProfile(userDataPath: string): Promise<StoredBackendProfile> {
  try {
    const raw = await readFile(profilePath(userDataPath), "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!isDynamicRecord(parsed) || parsed.version !== 1) return { ...DEFAULT_PROFILE };
    const mode: BackendConnectionMode = parsed.mode === "manual" ? "manual" : "auto";
    let selectedUrl: string | null = null;
    if (isString(parsed.selectedUrl)) {
      try {
        selectedUrl = normalizeBackendUrl(parsed.selectedUrl);
      } catch {
        selectedUrl = null;
      }
    }
    const customUrls: string[] = [];
    if (Array.isArray(parsed.customUrls)) {
      for (const item of parsed.customUrls) {
        if (!isString(item)) continue;
        try {
          const normalized = normalizeBackendUrl(item);
          if (!customUrls.includes(normalized)) customUrls.push(normalized);
        } catch {
          // Ignore malformed custom backend entries on disk.
        }
      }
    }
    return { version: 1, mode, selectedUrl, customUrls };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

async function writeBackendProfile(userDataPath: string, profile: StoredBackendProfile): Promise<void> {
  const file = profilePath(userDataPath);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(profile, null, 2)}\n`, "utf8");
}

function lanIpv4Addresses(): string[] {
  const interfaces = networkInterfaces();
  const primary: string[] = [];
  const secondary: string[] = [];
  const other: string[] = [];
  for (const [name, entries] of Object.entries(interfaces)) {
    if (!entries) continue;
    const isVirtual = /vEthernet|VMware|VirtualBox|WSL|Loopback/i.test(name);
    const isPrimaryLan = /^(?:Wi-Fi|Ethernet)$/i.test(name);
    for (const entry of entries) {
      if (entry.family !== "IPv4" || entry.internal) continue;
      if (!isMobileConnectDevelopmentHost(entry.address)) continue;
      if (isVirtual) {
        if (!other.includes(entry.address)) other.push(entry.address);
      } else if (isPrimaryLan) {
        if (!primary.includes(entry.address)) primary.push(entry.address);
      } else if (!secondary.includes(entry.address)) {
        secondary.push(entry.address);
      }
    }
  }
  return [...primary, ...secondary, ...other];
}

export function buildCandidateBackendUrls(
  profile: StoredBackendProfile,
  activeApiUrl?: string | null,
  envApiUrl?: string,
): string[] {
  const candidates: string[] = [];
  const push = (raw: string | null | undefined) => {
    if (!raw?.trim()) return;
    try {
      const origin = normalizeBackendUrl(raw);
      if (!candidates.includes(origin)) candidates.push(origin);
    } catch {
      // Skip invalid URLs.
    }
  };
  push(activeApiUrl);
  push(profile.selectedUrl);
  for (const url of profile.customUrls) push(url);
  push(envApiUrl);
  const ips = lanIpv4Addresses();
  for (const port of DISCOVERY_PORTS) {
    for (const ip of ips) push(`http://${ip}:${port}`);
    push(`http://localhost:${port}`);
    push(`http://127.0.0.1:${port}`);
  }
  return candidates;
}

function backendLabel(apiUrl: string): string {
  const url = new URL(apiUrl);
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
    return `Local (${url.host})`;
  }
  return `LAN (${url.host})`;
}

export async function probeBackend(apiUrl: string): Promise<DiscoveredBackendEntry> {
  const startedAt = Date.now();
  const signalUrl = inferSignalUrl(apiUrl);
  const label = backendLabel(apiUrl);
  try {
    const response = await fetch(`${apiUrl}/health/ready`, {
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return { apiUrl, signalUrl, status: "offline", label, latencyMs: null };
    const body = (await response.json()) as { service?: unknown; status?: unknown };
    if (body?.service !== "openbot-auth-api" || body?.status !== "ready") {
      return { apiUrl, signalUrl, status: "offline", label, latencyMs: null };
    }
    return {
      apiUrl,
      signalUrl,
      status: "online",
      label,
      latencyMs: Math.max(1, Date.now() - startedAt),
    };
  } catch {
    return { apiUrl, signalUrl, status: "offline", label, latencyMs: null };
  }
}

async function discoverCandidateEntries(
  profile: StoredBackendProfile,
  activeApiUrl: string | null,
  envApiUrl?: string,
): Promise<DiscoveredBackendEntry[]> {
  const urls = buildCandidateBackendUrls(profile, activeApiUrl, envApiUrl);
  return Promise.all(urls.map((url) => probeBackend(url)));
}

function applyBackendEnv(apiUrl: string): void {
  process.env.OPENBOT_AUTH_API_URL = apiUrl;
  process.env.REMOTE_SIGNAL_URL = inferSignalUrl(apiUrl);
}

/**
 * Resolves the target OpenBot backend at startup BEFORE services/CSP initialize.
 * Honors explicit manual selection in the saved profile first, or auto-discovers
 * an available local/LAN backend when mode is "auto".
 */
export async function resolveBackendAtStartup(userDataPath: string, isPackaged: boolean): Promise<void> {
  if (isPackaged && !process.env.OPENBOT_AUTH_API_URL) return;
  const profile = await readBackendProfile(userDataPath);
  if (profile.mode === "manual" && profile.selectedUrl) {
    applyBackendEnv(profile.selectedUrl);
    logger.info("Using manually selected backend.", { apiUrl: profile.selectedUrl });
    return;
  }

  const envUrl = process.env.OPENBOT_AUTH_API_URL;
  if (envUrl) {
    try {
      const normalizedEnv = normalizeBackendUrl(envUrl);
      const envProbe = await probeBackend(normalizedEnv);
      if (envProbe.status === "online") {
        applyBackendEnv(normalizedEnv);
        return;
      }
    } catch {
      // Fall through to discovery when env URL is invalid or offline.
    }
  }

  const entries = await discoverCandidateEntries(profile, null, envUrl);
  const firstOnline = entries.find((entry) => entry.status === "online");
  if (firstOnline) {
    applyBackendEnv(firstOnline.apiUrl);
    logger.info("Auto-discovered active backend.", {
      apiUrl: firstOnline.apiUrl,
      signalUrl: firstOnline.signalUrl,
    });
  }
}

export class BackendConnectionService {
  readonly #userDataPath: string;
  readonly #relaunch: () => void;

  constructor(userDataPath: string, relaunch: () => void) {
    this.#userDataPath = userDataPath;
    this.#relaunch = relaunch;
  }

  async getState(discover = false): Promise<BackendConnectionState> {
    const profile = await readBackendProfile(this.#userDataPath);
    const activeApiUrl = process.env.OPENBOT_AUTH_API_URL ?? profile.selectedUrl ?? "http://127.0.0.1:3100";
    const activeSignalUrl = process.env.REMOTE_SIGNAL_URL ?? inferSignalUrl(activeApiUrl);
    const candidates = discover
      ? await discoverCandidateEntries(profile, activeApiUrl, process.env.OPENBOT_AUTH_API_URL)
      : await Promise.all(
          buildCandidateBackendUrls(profile, activeApiUrl, process.env.OPENBOT_AUTH_API_URL)
            .slice(0, 6)
            .map((url) => probeBackend(url)),
        );
    return {
      mode: profile.mode,
      selectedUrl: profile.selectedUrl,
      activeApiUrl,
      activeSignalUrl,
      candidates,
      customUrls: profile.customUrls,
    };
  }

  async update(input: SetBackendConnectionInput): Promise<BackendConnectionState> {
    const current = await readBackendProfile(this.#userDataPath);
    const customUrls = [...current.customUrls];
    if (input.addCustomUrl) {
      const normalized = normalizeBackendUrl(input.addCustomUrl);
      if (!customUrls.includes(normalized)) customUrls.push(normalized);
    }
    if (input.removeCustomUrl) {
      const normalized = normalizeBackendUrl(input.removeCustomUrl);
      const index = customUrls.indexOf(normalized);
      if (index >= 0) customUrls.splice(index, 1);
    }
    const selectedUrl =
      input.selectedUrl === undefined
        ? current.selectedUrl
        : input.selectedUrl === null
          ? null
          : normalizeBackendUrl(input.selectedUrl);
    const next: StoredBackendProfile = {
      version: 1,
      mode: input.mode,
      selectedUrl,
      customUrls,
    };
    await writeBackendProfile(this.#userDataPath, next);
    const state = await this.getState(true);
    if (input.relaunch) {
      setTimeout(() => this.#relaunch(), 150);
    }
    return state;
  }
}
