import type { BackendConnectionMode, BackendConnectionState } from "@openbot/contracts/ipc";
import {
  Badge,
  Button,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsSection,
  toast,
} from "@openbot/ui";
import { createSignal, For, Show } from "solid-js";
import { settingsPort } from "./settings-port";

const MODE_OPTIONS: readonly BackendConnectionMode[] = ["auto", "manual"];

function modeLabel(mode: BackendConnectionMode | undefined): string {
  return mode === "manual" ? "Manual backend" : "Auto-discover";
}

export function BackendConnectionSection(props: { selectMount: HTMLElement | undefined }) {
  const [state, setState] = createSignal<BackendConnectionState | null>(null);
  const [customUrl, setCustomUrl] = createSignal("");
  const [busy, setBusy] = createSignal(false);

  const loadState = async (discover: boolean) => {
    const port = settingsPort();
    if (typeof port.getBackendConnection !== "function") return;
    setBusy(true);
    try {
      const next = discover ? await port.discoverBackends() : await port.getBackendConnection();
      setState(next);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not check OpenBot backends.");
    } finally {
      setBusy(false);
    }
  };

  queueMicrotask(() => {
    void loadState(false);
  });

  const applyConnection = async (input: Parameters<ReturnType<typeof settingsPort>["setBackendConnection"]>[0]) => {
    setBusy(true);
    try {
      const next = await settingsPort().setBackendConnection(input);
      setState(next);
      if (input.relaunch) {
        toast.success("Restarting OpenBot to switch backend...");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update backend connection.");
      setBusy(false);
    }
  };

  return (
    <Show when={typeof window !== "undefined" && typeof window.openbot?.getBackendConnection === "function"}>
      <SettingsSection title="OpenBot Backend Connection">
        <ItemGroup class="settings-modal-card">
          <Item class="settings-modal-row">
            <ItemContent>
              <ItemTitle>Active Backend</ItemTitle>
              <ItemDescription>
                {state()?.activeApiUrl ?? "Loading..."}
                <Show when={state()?.activeSignalUrl}>
                  {(signal) => ` · Signal: ${signal()}`}
                </Show>
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button size="sm" variant="outline" disabled={busy()} onClick={() => void loadState(true)}>
                {busy() ? "Scanning..." : "Discover Backends"}
              </Button>
            </ItemActions>
          </Item>

          <Item class="settings-modal-row">
            <ItemContent>
              <ItemTitle>Discovery Mode</ItemTitle>
              <ItemDescription>
                Automatically pick a healthy backend on startup, or lock to a selected IP:Port backend.
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Select<BackendConnectionMode>
                class="settings-modal-select"
                options={[...MODE_OPTIONS]}
                value={state()?.mode ?? "auto"}
                disabled={busy() || !state()}
                onChange={(value) => {
                  const current = state();
                  if (!value || !current || value === current.mode) return;
                  if (value === "auto") {
                    void applyConnection({ mode: "auto", selectedUrl: null, relaunch: true });
                  } else {
                    void applyConnection({
                      mode: "manual",
                      selectedUrl: current.selectedUrl ?? current.activeApiUrl,
                      relaunch: false,
                    });
                  }
                }}
                placement="bottom-end"
                itemComponent={(selectProps) => (
                  <SelectItem item={selectProps.item}>{modeLabel(selectProps.item.rawValue)}</SelectItem>
                )}
              >
                <SelectTrigger size="sm" aria-label="Backend discovery mode">
                  <SelectValue<BackendConnectionMode>>
                    {(selected) => modeLabel(selected.selectedOption())}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent mount={props.selectMount} />
              </Select>
            </ItemActions>
          </Item>

          <Item class="settings-modal-row">
            <ItemContent>
              <ItemTitle>Custom Backend URL</ItemTitle>
              <ItemDescription>Connect via IP:Port (for example http://192.168.88.173:5643) or localhost.</ItemDescription>
              <div style={{ display: "flex", gap: "8px", "margin-top": "8px", "align-items": "center" }}>
                <Input
                  size="sm"
                  value={customUrl()}
                  onValueChange={setCustomUrl}
                  placeholder="http://192.168.88.173:5643"
                  style={{ flex: "1", "min-width": "220px" }}
                />
                <Button
                  size="sm"
                  disabled={busy() || customUrl().trim() === ""}
                  onClick={() => {
                    const url = customUrl().trim();
                    if (!url) return;
                    void applyConnection({
                      mode: "manual",
                      selectedUrl: url,
                      addCustomUrl: url,
                      relaunch: true,
                    });
                  }}
                >
                  Connect & Restart
                </Button>
              </div>
            </ItemContent>
          </Item>

          <Show when={(state()?.candidates.length ?? 0) > 0}>
            <For each={state()?.candidates ?? []}>
              {(candidate) => {
                const isActive = () => state()?.activeApiUrl === candidate.apiUrl;
                return (
                  <Item class="settings-modal-row">
                    <ItemContent>
                      <ItemTitle>
                        {candidate.label}{" "}
                        <Badge variant={candidate.status === "online" ? "secondary" : "outline"}>
                          {candidate.status === "online"
                            ? `Online${candidate.latencyMs !== null ? ` (${candidate.latencyMs}ms)` : ""}`
                            : "Offline"}
                        </Badge>
                      </ItemTitle>
                      <ItemDescription>{candidate.apiUrl}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Button
                        size="sm"
                        variant={isActive() ? "secondary" : "outline"}
                        disabled={busy() || isActive()}
                        onClick={() =>
                          void applyConnection({
                            mode: "manual",
                            selectedUrl: candidate.apiUrl,
                            relaunch: true,
                          })
                        }
                      >
                        {isActive() ? "Connected" : "Connect"}
                      </Button>
                    </ItemActions>
                  </Item>
                );
              }}
            </For>
          </Show>
        </ItemGroup>
      </SettingsSection>
    </Show>
  );
}
