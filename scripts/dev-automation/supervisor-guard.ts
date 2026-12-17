import { spawn } from "node:child_process";

const SUPERVISOR_GUARD_POLL_MS = 2_000;
const SUPERVISOR_GUARD_KILL_GRACE_MS = 5_000;

const guardSource = `
const supervisor = Number(process.env.OPENBOT_GUARD_SUPERVISOR_PID);
const group = Number(process.env.OPENBOT_GUARD_PROCESS_GROUP);
const pollMs = Number(process.env.OPENBOT_GUARD_POLL_MS);
const graceMs = Number(process.env.OPENBOT_GUARD_GRACE_MS);
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === "EPERM";
  }
};
const signalGroup = (signal) => {
  try {
    process.kill(-group, signal);
  } catch {}
};
const poll = setInterval(() => {
  if (!alive(-group)) process.exit(0);
  if (alive(supervisor)) return;
  clearInterval(poll);
  signalGroup("SIGTERM");
  setTimeout(() => {
    signalGroup("SIGKILL");
    process.exit(0);
  }, graceMs);
}, pollMs);
`;

export function stopGroupWhenSupervisorExits(
  groupLeaderPid: number | undefined,
  onError: (error: Error) => void,
): void {
  if (!groupLeaderPid || process.platform === "win32") return;
  const guard = spawn(process.execPath, ["-e", guardSource], {
    detached: true,
    stdio: "ignore",
    env: {
      ...process.env,
      OPENBOT_GUARD_SUPERVISOR_PID: String(process.pid),
      OPENBOT_GUARD_PROCESS_GROUP: String(groupLeaderPid),
      OPENBOT_GUARD_POLL_MS: String(SUPERVISOR_GUARD_POLL_MS),
      OPENBOT_GUARD_GRACE_MS: String(SUPERVISOR_GUARD_KILL_GRACE_MS),
    },
  });
  guard.once("error", onError);
  guard.unref();
}
