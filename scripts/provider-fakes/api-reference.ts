import assert from "node:assert/strict";
import { automaticApiReference, referenceBlock } from "../../src/backend/agent/api-reference";
import type { AgentClient } from "../../src/backend/agent-client";
import { runCauseEffect } from "../../src/backend/effect-boundary";

export const telegramPage =
  "<strong>Bot API 10.5</strong><h4><a></a>Workspace</h4><p>Build workspace parameters with workspace_mode.</p>";
export const referenceTask = "Write code for Telegram Bot API 10.5. Build the workspace parameters.";

export async function referenceRequest(client: AgentClient) {
  const requests: string[] = [];
  const lookup = (text: string) =>
    runCauseEffect(
      automaticApiReference(client, text, async (url) => {
        requests.push(url);
        return new Response(telegramPage);
      }),
    );
  const result = await lookup(referenceTask);
  assert.ok(result, client.provider);
  assert.ok(result.text.includes("workspace_mode"), client.provider);
  assert.equal(await lookup(`${referenceTask} Work offline.`), null);
  assert.deepEqual(requests, ["https://core.telegram.org/bots/api"]);
  return { text: referenceTask, openBotApiReference: referenceBlock(result) };
}
