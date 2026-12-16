import { Button, Plus, RefreshCw, TriangleAlert } from "@openbot/ui";
import { Show } from "solid-js";
import { useText } from "../../text";
import { nextWorkflowAfterDelete } from "./WorkflowsEmpty";

export function WorkflowOpenFailed(props: {
  workflows: readonly { id: string; title: string }[];
  failedId: string;
  onRetry: () => void;
  onOpen: (workflowId: string) => void;
  onCreate: () => void;
}) {
  const { t } = useText();
  const next = () => nextWorkflowAfterDelete(props.workflows, props.failedId);
  return (
    <main class="window-page workflows-notice">
      <div class="wfn-failed" role="alert">
        <TriangleAlert class="wfn-failed-icon" aria-hidden="true" />
        <p class="wfn-failed-title">{t("workflow.canvas.failed.title")}</p>
        <p class="wfn-failed-body">{t("workflow.canvas.failed.body")}</p>
        <div class="wfn-failed-actions">
          <Button type="button" size="sm" variant="secondary" onClick={() => props.onRetry()}>
            <RefreshCw aria-hidden="true" />
            {t("common.tryAgain")}
          </Button>
          <Show
            when={next()}
            fallback={
              <Button type="button" size="sm" variant="ghost" onClick={() => props.onCreate()}>
                <Plus aria-hidden="true" />
                {t("workflow.canvas.switcher.new")}
              </Button>
            }
          >
            {(next) => (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                class="wfn-failed-open"
                onClick={() => props.onOpen(next().id)}
              >
                <span class="wfn-none-open-name">{t("workflow.canvas.none.open", { name: next().title })}</span>
              </Button>
            )}
          </Show>
        </div>
      </div>
    </main>
  );
}
