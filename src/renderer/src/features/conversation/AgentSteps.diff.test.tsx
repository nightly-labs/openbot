import { AgentStepsDisclosure } from "@openbot/ui/features/conversation/AgentSteps";
import { setShowFileChanges } from "@openbot/ui/features/conversation/file-change-preference";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => setShowFileChanges(true));

it("hides file changes when the setting is off", () => {
  render(() => (
    <AgentStepsDisclosure
      defaultOpen={false}
      showFileChanges={false}
      steps={[
        {
          id: "step-1",
          kind: "progress",
          text: "Editing src/app.ts",
          fileChange: {
            path: "src/app.ts",
            patch: "--- a/src/app.ts\n+++ b/src/app.ts\n@@\n-old line\n+new line",
            added: 1,
            removed: 1,
          },
        },
      ]}
    />
  ));

  expect(screen.queryByText("src/app.ts")).toBeNull();
  expect(screen.queryByText("old line")).toBeNull();
});

it("shows the edited file and its diff inside the step", async () => {
  render(() => (
    <AgentStepsDisclosure
      defaultOpen={false}
      steps={[
        {
          id: "step-1",
          kind: "progress",
          text: "Editing src/app.ts",
          fileChange: {
            path: "src/app.ts",
            patch: "--- a/src/app.ts\n+++ b/src/app.ts\n@@\n-old line\n+new line",
            added: 1,
            removed: 1,
          },
        },
      ]}
    />
  ));

  expect(screen.getByText("src/app.ts")).toBeTruthy();
  expect(screen.getByText("+1")).toBeTruthy();
  expect(screen.getByText("−1")).toBeTruthy();
  expect(screen.getByText("old line")).toBeTruthy();
  expect(screen.getByText("new line")).toBeTruthy();

  const toggle = screen.getByRole("button", { name: /File changes/u });
  fireEvent.click(toggle);

  await vi.waitFor(() => expect(toggle.getAttribute("aria-expanded")).toBe("false"));
  expect(screen.queryByText("old line")).toBeNull();
});

it("follows the file changes setting", async () => {
  setShowFileChanges(false);
  render(() => (
    <AgentStepsDisclosure
      defaultOpen={false}
      steps={[
        {
          id: "step-1",
          kind: "progress",
          text: "Editing src/app.ts",
          fileChange: {
            path: "src/app.ts",
            patch: "--- a/src/app.ts\n+++ b/src/app.ts\n@@\n-old line\n+new line",
            added: 1,
            removed: 1,
          },
        },
      ]}
    />
  ));

  expect(screen.queryByText("src/app.ts")).toBeNull();

  setShowFileChanges(true);
  await vi.waitFor(() => expect(screen.getByText("src/app.ts")).toBeTruthy());
});
