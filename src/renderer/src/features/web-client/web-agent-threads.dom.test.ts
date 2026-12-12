import { AGENT_TASKS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import { AGENT_THREAD_BRANCHES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-branches-v1";
import { AGENT_THREAD_QUEUE_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-queue-v1";
import { AGENT_THREAD_REQUESTS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-requests-v1";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { createRoot, createStore } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { createWebAgentThreads } from "./web-agent-threads";

describe("createWebAgentThreads", () => {
  it("loads tasks, branches, thread requests, and thread queues in parallel", async () => {
    const started: string[] = [];
    const gates: Array<() => void> = [];
    const request: TeamApiRequest = (method, path, decode) => {
      started.push(`${method} ${path}`);
      return new Promise((resolve) => {
        gates.push(() => {
          if (path.includes("branches")) resolve(decode({ agentId: "a1", branches: [] }));
          else if (path.includes("requests")) resolve(decode({ agentId: "a1", threads: [] }));
          else if (path.includes("queue")) resolve(decode({ agentId: "a1", threads: [] }));
          else resolve(decode({ agentId: "a1", tasks: [], limit: 4 }));
        });
      });
    };

    let dispose = () => {};
    let loadPromise!: Promise<boolean>;

    createRoot((cleanup) => {
      dispose = cleanup;
      const [state] = createStore<{
        selectedId: string | null;
        host: { hostId: string } | null;
        capabilities: string[];
      }>({
        selectedId: null,
        host: { hostId: "h1" },
        capabilities: [
          AGENT_TASKS_CAPABILITY,
          AGENT_THREAD_BRANCHES_CAPABILITY,
          AGENT_THREAD_REQUESTS_CAPABILITY,
          AGENT_THREAD_QUEUE_CAPABILITY,
        ],
      });
      const threads = createWebAgentThreads({
        workspace: {
          state,
          onHostEvent: () => () => {},
          onHostResync: () => () => {},
        },
        hostId: "h1",
        request: () => request,
      });
      loadPromise = threads.tasks.loadTasks("a1");
    });

    await vi.waitFor(() => expect(started).toHaveLength(4));
    for (const release of gates) release();
    await expect(loadPromise).resolves.toBe(true);
    dispose();
  });
});
