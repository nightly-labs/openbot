import { join, resolve } from "node:path";
import { unstable_dev } from "wrangler";

const [config, state] = process.argv.slice(2);
if (!config || !state) throw new Error("Usage: node auth-event-push-object-host.ts <wrangler config> <state dir>");

const worker = await unstable_dev(join(resolve(import.meta.dirname), "auth-event-push-object-worker.ts"), {
  config,
  persistTo: state,
  local: true,
  logLevel: "error",
  experimental: { disableExperimentalWarning: true },
});
process.stdout.write(`READY ${worker.port}\n`);

const stop = () => {
  worker.stop().then(
    () => process.exit(0),
    () => process.exit(1),
  );
};
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
