import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createOpenBotLogger } from "@openbot/logging";

const NAME = "hosted-display-egl-e2e";
const ROOT = resolve(import.meta.dirname, "..", "..");
const OUT = join(ROOT, ".openbot-build", NAME);
const HOSTING = join(ROOT, "scripts", "hosting");
const DEADLINE_MS = 30_000;
const POLL_MS = 50;
const UNSET = "<unset>";
const VENDOR_LINE =
  "MESA_EGL_VENDORS=(/usr/share/glvnd/egl_vendor.d/50_mesa.json /etc/glvnd/egl_vendor.d/50_mesa.json)";
const logger = createOpenBotLogger(NAME);

const record = (who: string) =>
  `printf '%s egl=%s marker=%s\\n' ${who} "\${__EGL_VENDOR_LIBRARY_FILENAMES-${UNSET}}" "\${OPENBOT_DISPLAY_EGL_VENDOR-${UNSET}}" >>"$E2E_LOG"`;

const FAKES: Record<string, string> = {
  "dbus-run-session": '#!/bin/bash\n[ "$1" = -- ] && shift\nexec "$@"\n',
  "gnome-keyring-daemon": "#!/bin/bash\ncat >/dev/null\n",
  findmnt: "#!/bin/bash\necho ext4\n",
  xdpyinfo: "#!/bin/bash\nexit 0\n",
  "xvfb-run": [
    "#!/bin/bash",
    record("xvfb-run"),
    "while [ $# -gt 0 ]; do case $1 in -a) shift ;; -f | -s) shift 2 ;; *) break ;; esac; done",
    'export DISPLAY=:99 XAUTHORITY="$HOME/.Xauthority"',
    '"$@"',
    "",
  ].join("\n"),
};

function replaceOnce(text: string, from: string, to: string, file: string): string {
  assert.equal(text.split(from).length, 2, `${file} does not have exactly one ${from}.`);
  return text.replace(from, to);
}

interface LauncherCase {
  name: string;
  mode: "self" | "hosted";
  mesaFile: boolean;
  adminValue: string | null;
}

interface LauncherResult {
  name: string;
  lines: string[];
  pidFileWritten: boolean;
}

async function runLauncher(testCase: LauncherCase): Promise<LauncherResult> {
  const base = mkdtempSync(join(tmpdir(), `${NAME}-`));
  const install = join(base, "install");
  const home = join(base, "home");
  const runtime = join(base, "run");
  const bin = join(base, "bin");
  const log = join(base, "log");
  const mesa = join(base, "egl_vendor.d", "50_mesa.json");
  const displayManager = join(base, "display-manager.service");
  for (const directory of [join(install, "hosted"), join(install, "app", "resources", "hosting"), home, runtime, bin]) {
    mkdirSync(directory, { recursive: true });
  }
  writeFileSync(log, "");
  for (const [name, body] of Object.entries(FAKES)) writeFileSync(join(bin, name), body, { mode: 0o755 });
  if (testCase.mesaFile) {
    mkdirSync(join(base, "egl_vendor.d"));
    writeFileSync(mesa, '{"file_format_version":"1.0.0","ICD":{"library_path":"libEGL_mesa.so.0"}}\n');
  }
  if (testCase.mode === "self") {
    writeFileSync(join(install, "hosted", "mode"), "self\n");
  } else {
    writeFileSync(displayManager, "");
    mkdirSync(join(home, ".config", "openbot-hosted"), { recursive: true });
    writeFileSync(join(home, ".config", "openbot-hosted", "env"), "OPENBOT_HOSTED_HOST_ID=e2e\n");
  }

  let launcher = readFileSync(join(HOSTING, "openbot-hosted-server"), "utf8");
  launcher = replaceOnce(
    launcher,
    VENDOR_LINE,
    `MESA_EGL_VENDORS=(${join(base, "missing", "50_mesa.json")} ${mesa})`,
    "openbot-hosted-server",
  );
  launcher = replaceOnce(
    launcher,
    "/etc/systemd/system/display-manager.service",
    displayManager,
    "openbot-hosted-server",
  );
  launcher = launcher.replaceAll("/opt/OpenBot", install).replaceAll("/srv/openbot-hosted", join(base, "srv"));
  const launcherPath = join(base, "openbot-hosted-server");
  writeFileSync(launcherPath, launcher, { mode: 0o755 });

  writeFileSync(join(install, "app", "openbot"), `#!/bin/bash\n${record("openbot")}\n`, { mode: 0o755 });
  const desktop = readFileSync(join(HOSTING, "openbot-desktop"), "utf8");
  writeFileSync(
    join(install, "app", "resources", "hosting", "openbot-desktop"),
    replaceOnce(
      desktop,
      "unset OPENBOT_DISPLAY_EGL_VENDOR\n",
      `unset OPENBOT_DISPLAY_EGL_VENDOR\n${record("desktop")}\nexit 0\n`,
      "openbot-desktop",
    ),
  );
  chmodSync(join(install, "app", "resources", "hosting", "openbot-desktop"), 0o755);

  const env: Record<string, string> = {
    PATH: `${bin}:${process.env.PATH ?? "/usr/bin:/bin"}`,
    HOME: home,
    XDG_RUNTIME_DIR: runtime,
    E2E_LOG: log,
    LANG: "C.UTF-8",
  };
  if (testCase.adminValue !== null) env.__EGL_VENDOR_LIBRARY_FILENAMES = testCase.adminValue;

  const child = spawn("bash", [launcherPath], { env, detached: true, stdio: ["ignore", "ignore", "pipe"] });
  const stderr: string[] = [];
  child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk.toString()));
  const wanted = testCase.mode === "self" ? ["openbot", "desktop"] : ["openbot"];
  const deadline = Date.now() + DEADLINE_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const exited = new Promise<number | null>((resolveExit) => child.once("exit", resolveExit));
    const status = await Promise.race([
      exited,
      new Promise<"timeout">((resolveTimeout) => {
        timer = setTimeout(() => resolveTimeout("timeout"), DEADLINE_MS);
      }),
    ]);
    assert.notEqual(status, "timeout", `${testCase.name}: the launcher did not end. ${stderr.join("")}`);
    let lines = readFileSync(log, "utf8").trim().split("\n");
    while (!wanted.every((who) => lines.some((line) => line.startsWith(`${who} `)))) {
      assert.ok(Date.now() < deadline, `${testCase.name}: no record from ${wanted.join(", ")}. ${stderr.join("")}`);
      await delay(POLL_MS);
      lines = readFileSync(log, "utf8").trim().split("\n");
    }
    return { name: testCase.name, lines, pidFileWritten: existsSync(join(runtime, "openbot.pid")) };
  } finally {
    clearTimeout(timer);
    try {
      if (child.pid !== undefined) process.kill(-child.pid, "SIGKILL");
    } catch {}
    rmSync(base, { recursive: true, force: true });
  }
}

interface CliResult {
  name: string;
  exitCode: number | null;
  stderr: string;
}

async function runCliStatus(name: string, activeState: string, subState: string): Promise<CliResult> {
  const base = mkdtempSync(join(tmpdir(), `${NAME}-cli-`));
  const bin = join(base, "bin");
  const install = join(base, "install");
  mkdirSync(bin, { recursive: true });
  mkdirSync(join(install, "hosted"), { recursive: true });
  writeFileSync(
    join(bin, "systemctl"),
    [
      "#!/bin/bash",
      "case $1 in",
      "  is-active) exit 3 ;;",
      `  show) case $2 in --property=ActiveState) echo ${activeState} ;; --property=SubState) echo ${subState} ;; *) echo ;; esac ;;`,
      "  *) exit 0 ;;",
      "esac",
      "",
    ].join("\n"),
    { mode: 0o755 },
  );
  writeFileSync(
    join(base, "openbot"),
    replaceOnce(
      readFileSync(join(HOSTING, "openbot"), "utf8"),
      "SOCKET=/run/openbot/control.sock",
      `SOCKET=${join(base, "missing", "control.sock")}`,
      "openbot",
    ),
    { mode: 0o755 },
  );
  writeFileSync(
    join(base, "openbot-hosted-update"),
    replaceOnce(
      readFileSync(join(HOSTING, "openbot-hosted-update"), "utf8"),
      "INSTALL=/opt/OpenBot",
      `INSTALL=${install}`,
      "openbot-hosted-update",
    ),
  );
  const child = spawn("bash", [join(base, "openbot"), "status"], {
    env: { PATH: `${bin}:${process.env.PATH ?? "/usr/bin:/bin"}`, HOME: base, LANG: "C.UTF-8" },
    stdio: ["ignore", "ignore", "pipe"],
  });
  const stderr: string[] = [];
  child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk.toString()));
  try {
    const exitCode = await new Promise<number | null>((resolveExit) => child.once("exit", resolveExit));
    return { name, exitCode, stderr: stderr.join("") };
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}

const lineOf = (result: LauncherResult, who: string) => result.lines.filter((line) => line.startsWith(`${who} `));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const selfMesa = await runLauncher({
  name: "self, Mesa file, no value",
  mode: "self",
  mesaFile: true,
  adminValue: null,
});
const selfAdmin = await runLauncher({
  name: "self, Mesa file, value from the administrator",
  mode: "self",
  mesaFile: true,
  adminValue: "/etc/admin-egl.json",
});
const selfNoMesa = await runLauncher({ name: "self, no Mesa file", mode: "self", mesaFile: false, adminValue: null });
const hostedMesa = await runLauncher({
  name: "hosted with a desktop session, Mesa file",
  mode: "hosted",
  mesaFile: true,
  adminValue: null,
});

const mesaPattern = /^xvfb-run egl=\/.+\/egl_vendor\.d\/50_mesa\.json marker=1$/u;
assert.equal(lineOf(selfMesa, "xvfb-run").length, 2, "Both virtual displays must start.");
for (const line of lineOf(selfMesa, "xvfb-run")) assert.match(line, mesaPattern);
assert.deepEqual(lineOf(selfMesa, "openbot"), [`openbot egl=${UNSET} marker=${UNSET}`]);
assert.deepEqual(lineOf(selfMesa, "desktop"), [`desktop egl=${UNSET} marker=${UNSET}`]);
assert.ok(selfMesa.pidFileWritten, "The launcher did not write the OpenBot PID file.");

assert.deepEqual(lineOf(selfAdmin, "xvfb-run"), [
  `xvfb-run egl=/etc/admin-egl.json marker=${UNSET}`,
  `xvfb-run egl=/etc/admin-egl.json marker=${UNSET}`,
]);
assert.deepEqual(lineOf(selfAdmin, "openbot"), [`openbot egl=/etc/admin-egl.json marker=${UNSET}`]);
assert.deepEqual(lineOf(selfAdmin, "desktop"), [`desktop egl=/etc/admin-egl.json marker=${UNSET}`]);

assert.deepEqual(lineOf(selfNoMesa, "xvfb-run"), [
  `xvfb-run egl=${UNSET} marker=${UNSET}`,
  `xvfb-run egl=${UNSET} marker=${UNSET}`,
]);
assert.deepEqual(lineOf(selfNoMesa, "openbot"), [`openbot egl=${UNSET} marker=${UNSET}`]);

assert.equal(lineOf(hostedMesa, "xvfb-run").length, 1, "The hosted server with a desktop session starts one display.");
assert.match(lineOf(hostedMesa, "xvfb-run")[0] ?? "", mesaPattern);
assert.deepEqual(lineOf(hostedMesa, "openbot"), [`openbot egl=${UNSET} marker=${UNSET}`]);

const restarting = await runCliStatus("status while systemd starts OpenBot again", "activating", "auto-restart");
const stopped = await runCliStatus("status while OpenBot is stopped", "inactive", "dead");
assert.notEqual(restarting.exitCode, 0);
assert.match(restarting.stderr, /OpenBot stopped\. The service starts it again in a few seconds\./u);
assert.match(restarting.stderr, /read the log with: openbot logs/u);
assert.doesNotMatch(restarting.stderr, /Start it with: sudo openbot start/u);
assert.notEqual(stopped.exitCode, 0);
assert.match(stopped.stderr, /OpenBot is not running\. Start it with: sudo openbot start/u);

const report = { launcher: [selfMesa, selfAdmin, selfNoMesa, hostedMesa], cli: [restarting, stopped] };
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
logger.info(`The hosted display EGL E2E test passed. Report: ${join(OUT, "report.json")}`);
