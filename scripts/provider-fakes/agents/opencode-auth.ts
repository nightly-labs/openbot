import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { logEntry } from "../acp-agent";

interface ImportedCredential {
  id: string;
  integrationID: string;
  label: string;
  value: unknown;
}

const argv = process.argv.slice(2);
const [standalone, auth, command, integration, credentialId] = argv;
const input = command === "import" ? readFileSync(0, "utf8") : "";
logEntry({ event: "auth", argv, inputHasKey: input.includes(process.env.FAKE_SAVED_KEY ?? "\0") });
if (standalone !== "--standalone" || auth !== "auth") process.exit(2);

const database = new DatabaseSync(join(process.env.XDG_DATA_HOME ?? "", "opencode", "opencode.db"));
if (command === "import") {
  const insert = database.prepare(
    "INSERT OR IGNORE INTO credential (id, integration_id, label, value, active, time_created) VALUES (?, ?, ?, ?, 0, ?)",
  );
  const entries: ImportedCredential[] = JSON.parse(input);
  for (const entry of entries)
    insert.run(entry.id, entry.integrationID, entry.label, JSON.stringify(entry.value), Date.now());
} else if (command === "switch" && integration && credentialId) {
  database
    .prepare("UPDATE credential SET active = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE integration_id = ?")
    .run(credentialId, integration);
} else if (command === "logout" && integration && credentialId) {
  const removed = database.prepare("SELECT active FROM credential WHERE id = ?").get(credentialId);
  database.prepare("DELETE FROM credential WHERE id = ?").run(credentialId);
  if (removed?.active)
    database
      .prepare(
        "UPDATE credential SET active = 1 WHERE id = (SELECT id FROM credential WHERE integration_id = ? ORDER BY time_created DESC, id DESC LIMIT 1)",
      )
      .run(integration);
} else {
  process.exit(2);
}
database.close();
