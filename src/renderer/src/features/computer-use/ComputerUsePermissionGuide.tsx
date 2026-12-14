import { ArrowUp, Monitor } from "@openbot/ui";
import { createSignal, onSettled, Show } from "solid-js";
import { computerUsePort } from "./computer-use-port";

export function ComputerUsePermissionGuide() {
  const [icon, setIcon] = createSignal<string | null>(null);
  onSettled(() => {
    void computerUsePort()
      .computerUse.getPermissionApp()
      .then((app) => setIcon(app?.iconDataUrl ?? null))
      .catch(() => undefined);
  });

  return (
    <div class="computer-use-guide" aria-hidden="true">
      <div class="computer-use-guide-target" />
      <div class="computer-use-guide-path">
        <div class="computer-use-guide-trail" />
        <div class="computer-use-guide-flight">
          <div class="computer-use-guide-icon">
            <Show when={icon()} fallback={<Monitor />}>
              {(source) => <img src={source()} alt="" />}
            </Show>
          </div>
        </div>
        <ArrowUp />
      </div>
    </div>
  );
}
