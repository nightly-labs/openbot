import type {
  AcpRegistryEntry,
  AcpRegistryInstallInput,
  AcpRegistryOperation,
  CustomAgentResult,
} from "@openbot/contracts/ipc";
import { suggestedRegistryAgentId } from "@openbot/contracts/ipc";
import {
  Button,
  Field,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  SettingsSection,
  Spinner,
  Text,
} from "@openbot/ui";
import { createEffect, createStore, For, Show } from "solid-js";
import { useText } from "../../text";

export interface AcpRegistrySettingsApi {
  search(query: string): Promise<AcpRegistryEntry[]>;
  status(): Promise<AcpRegistryOperation[]>;
  install(input: AcpRegistryInstallInput): Promise<CustomAgentResult>;
  cancel(registryId: string): Promise<void>;
  remove(registryId: string): Promise<void>;
}

export function AcpRegistrySettings(props: {
  api: AcpRegistrySettingsApi;
  takenAgentIds?: readonly string[] | undefined;
}) {
  const { t, errorMessage } = useText();
  const [state, setState] = createStore<{
    query: string;
    entries: AcpRegistryEntry[];
    opened: boolean;
    loading: boolean;
    busy: string | null;
    error: string | null;
    failed: { registryId: string; message: string } | null;
  }>({
    query: "",
    entries: [],
    opened: false,
    loading: false,
    busy: null,
    error: null,
    failed: null,
  });
  function fail(registryId: string, message: string) {
    setState((s) => {
      s.failed = { registryId, message };
    });
  }
  const rejectedAgentIds = new Set<string>();
  function takenAgentIds() {
    return new Set([
      ...(props.takenAgentIds ?? []),
      ...rejectedAgentIds,
      ...state.entries.flatMap((entry) => (entry.customAgentId ? [entry.customAgentId] : [])),
    ]);
  }
  createEffect(
    () => state.busy,
    (id) => {
      if (!id) return;
      let disposed = false;
      let reading = false;
      let watched = false;
      const timer = setInterval(async () => {
        if (reading) return;
        reading = true;
        try {
          const operations = await props.api.status();
          const operation = operations.find((item) => item.registryId === id);
          if (operation?.state === "installing") watched = true;
          else if (!disposed) {
            setState((s) => {
              s.busy = null;
            });
            if (watched && operation?.state === "failed")
              fail(id, errorMessage(operation.message, t("customProvider.registry.installFailed")));
            await search();
          }
        } catch (error) {
          if (!disposed)
            setState((s) => {
              s.error = errorMessage(error, t("customProvider.registry.statusFailed"));
            });
        } finally {
          reading = false;
        }
      }, 1000);
      return () => {
        disposed = true;
        clearInterval(timer);
      };
    },
  );
  async function search() {
    setState((s) => {
      s.loading = true;
      s.error = null;
      s.opened = true;
    });
    try {
      const entries = await props.api.search(state.query);
      const operations = await props.api.status();
      setState((s) => {
        s.entries = entries;
        s.busy = operations.find((item) => item.state === "installing")?.registryId ?? null;
      });
    } catch (error) {
      setState((s) => {
        s.error = errorMessage(error, t("customProvider.registry.searchFailed"));
      });
    } finally {
      setState((s) => {
        s.loading = false;
      });
    }
  }
  async function install(entry: AcpRegistryEntry) {
    const customAgentId = entry.customAgentId ?? suggestedRegistryAgentId(entry, takenAgentIds());
    setState((s) => {
      s.busy = entry.id;
      s.failed = null;
    });
    try {
      await props.api.install({ registryId: entry.id, customAgentId });
      await search();
    } catch (error) {
      const message = errorMessage(
        error,
        t(entry.installedVersion ? "customProvider.registry.updateFailed" : "customProvider.registry.installFailed"),
      );
      if (!entry.customAgentId && message === t("error.provider.registryBindingChanged"))
        rejectedAgentIds.add(customAgentId);
      fail(entry.id, message);
    } finally {
      setState((s) => {
        s.busy = null;
      });
    }
  }
  async function remove(id: string) {
    setState((s) => {
      s.busy = id;
      s.failed = null;
    });
    try {
      await props.api.remove(id);
      await search();
    } catch (error) {
      fail(id, errorMessage(error, t("customProvider.registry.removeFailed")));
    } finally {
      setState((s) => {
        s.busy = null;
      });
    }
  }
  async function cancel(id: string) {
    try {
      await props.api.cancel(id);
      await search();
    } catch (error) {
      fail(id, errorMessage(error, t("customProvider.registry.cancelFailed")));
    }
  }
  return (
    <SettingsSection title={t("customProvider.registry.title")} description={t("customProvider.registry.description")}>
      <form
        class="acp-registry-form"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <Field label={t("customProvider.registry.search")}>
          <Input
            value={state.query}
            onValueChange={(query) =>
              setState((s) => {
                s.query = query;
              })
            }
          />
        </Field>
        <Button type="submit" disabled={state.loading}>
          {t("customProvider.registry.search")}
        </Button>
      </form>
      <Show when={state.error}>{(error) => <Text role="alert">{error()}</Text>}</Show>
      <Show when={state.opened && !state.loading && state.entries.length === 0}>
        <Text>{t("customProvider.registry.empty")}</Text>
      </Show>
      <ItemGroup>
        <For each={state.entries}>
          {(entry) => (
            <Item class="acp-registry-entry">
              <ItemContent>
                <ItemTitle>{entry.name}</ItemTitle>
                <ItemDescription>{entry.description}</ItemDescription>
                <Text tone="muted">{entry.version}</Text>
                <Show when={state.failed?.registryId === entry.id && state.failed.message}>
                  {(message) => (
                    <Text tone="danger" role="alert">
                      {message()}
                    </Text>
                  )}
                </Show>
              </ItemContent>
              <ItemActions>
                <Show
                  when={state.busy === entry.id}
                  fallback={
                    <>
                      <Button
                        disabled={
                          state.busy !== null ||
                          entry.installedVersion === entry.version ||
                          entry.distributions.length === 0
                        }
                        onClick={() => void install(entry)}
                      >
                        {t(
                          entry.installedVersion ? "customProvider.registry.update" : "customProvider.registry.install",
                        )}
                      </Button>
                      <Show when={entry.installedVersion}>
                        <Button
                          variant="destructive-ghost"
                          disabled={state.busy !== null}
                          onClick={() => void remove(entry.id)}
                        >
                          {t("customProvider.registry.remove")}
                        </Button>
                      </Show>
                    </>
                  }
                >
                  <Spinner size="sm" />
                  <Button variant="ghost" onClick={() => void cancel(entry.id)}>
                    {t("common.cancel")}
                  </Button>
                </Show>
              </ItemActions>
            </Item>
          )}
        </For>
      </ItemGroup>
    </SettingsSection>
  );
}
