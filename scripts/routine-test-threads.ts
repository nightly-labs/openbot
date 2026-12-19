import { Effect } from "effect";
import type { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { AgentRoutineStore } from "../src/backend/agent-routine-store";
import type { AgentStore } from "../src/backend/agent-store";
import { AgentTasks } from "../src/backend/agent-tasks/agent-tasks";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import type { MailboxStore } from "../src/backend/mailbox-store";

export function routineTestThreads(store: AgentStore, mailbox: MailboxStore, conversation: ConversationRuntime) {
  const routines = new AgentRoutineStore(store.database);
  const tasks = new AgentTasks({
    store: new AgentThreadStore(store.database),
    mailbox,
    conversation,
    hooks: {
      emit: () => {},
      agent: (agentId) => store.list().find((agent) => agent.id === agentId),
      defaultTaskLimit: () => 4,
      hold: () => null,
      queued: () => {},
      messagedTask: () => {},
      reportShown: () => Effect.void,
      turnActive: () => false,
      backgroundWork: () => false,
      waitsForUser: () => false,
      activeRoutineIds: (agentId) => new Set(routines.openRuns(agentId).map((run) => run.routineId)),
      archived: () => Effect.void,
      turnAnswer: () => null,
      closeTask: () => Effect.void,
      fork: (work) => {
        Effect.runFork(work);
      },
    },
  });
  return tasks.routineThread.bind(tasks);
}
