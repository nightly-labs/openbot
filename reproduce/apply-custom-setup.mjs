#!/usr/bin/env node
/**
 * Reproducible Setup & Patch Helper for OpenBot v0.83.0 Self-Hosted LAN + Unified Model Router
 *
 * Supports two workflows on any new PC:
 *   1. Direct Clone of Private Repo (already patched):
 *      node reproduce/apply-custom-setup.mjs
 *      -> Auto-detects LAN IP & OpenCode CLI path and generates .env from .env.example
 *
 *   2. Fresh Clone of Official Upstream (https://github.com/nightly-labs/openbot.git @ v0.83.0):
 *      node path/to/reproduce/apply-custom-setup.mjs --target C:\path\to\openbot
 *      -> Verifies & applies reproduce/openbot-v0.83.0-custom.patch cleanly, then generates .env
 */

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, networkInterfaces, platform } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  let targetDir = resolve(__dirname, "..");
  let patchPath = join(__dirname, "openbot-v0.83.0-custom.patch");
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === "--target" && argv[i + 1]) {
      targetDir = resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i] === "--patch" && argv[i + 1]) {
      patchPath = resolve(argv[i + 1]);
      i += 1;
    }
  }
  return { targetDir, patchPath };
}

function detectPrimaryLanIp() {
  const nets = networkInterfaces();
  const candidates = [];
  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family !== "IPv4" || addr.internal) continue;
      const ip = addr.address;
      if (ip.startsWith("169.254.") || ip.startsWith("192.168.56.")) continue;
      let score = 10;
      if (/wi-?fi|wlan|ethernet|en0|eth0/iu.test(name)) score += 30;
      if (/vethernet|wsl|docker|vmware|vbox|hyper-v|loopback/iu.test(name)) score -= 25;
      if (ip.startsWith("192.168.") || ip.startsWith("10.")) score += 10;
      candidates.push({ name, ip, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.ip ?? "127.0.0.1";
}

function detectOpenCodeBinary() {
  const home = homedir();
  const ext = platform() === "win32" ? ".exe" : "";
  const candidates = [
    join(home, ".bun", "bin", `opencode2${ext}`),
    join(home, ".bun", "bin", `opencode${ext}`),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return "";
}

const { targetDir, patchPath } = parseArgs(process.argv);

if (!existsSync(join(targetDir, "package.json"))) {
  console.error(`Error: target directory does not look like an OpenBot repository: ${targetDir}`);
  process.exit(1);
}

// Step 1: Apply patch if targetDir is an unmodified upstream OpenBot v0.83.0 checkout
const markerFile = join(targetDir, "docker-compose.jevonian.yml");
if (!existsSync(markerFile)) {
  if (!existsSync(patchPath)) {
    console.error(`Error: patch file not found at ${patchPath}`);
    process.exit(1);
  }
  console.log(`[1/3] Checking patch compatibility against ${targetDir}...`);
  execFileSync("git", ["apply", "--binary", "--whitespace=nowarn", "--check", patchPath], {
    cwd: targetDir,
    stdio: "inherit",
  });
  console.log(`[1/3] Applying openbot-v0.83.0-custom.patch...`);
  execFileSync("git", ["apply", "--binary", "--whitespace=nowarn", patchPath], {
    cwd: targetDir,
    stdio: "inherit",
  });
  console.log(`[1/3] Patch applied cleanly.`);
} else {
  console.log(`[1/3] Custom setup files already present in ${targetDir} (skipping git apply).`);
}

// Step 2: Generate .env from .env.example if .env does not exist
const envExamplePath = join(targetDir, ".env.example");
const envPath = join(targetDir, ".env");
const lanIp = detectPrimaryLanIp();
const openCodeBin = detectOpenCodeBinary();

if (!existsSync(envPath) && existsSync(envExamplePath)) {
  let content = readFileSync(envExamplePath, "utf8");
  content = content.replace(/^OPENBOT_LAN_IP=.*$/mu, `OPENBOT_LAN_IP=${lanIp}`);
  if (openCodeBin) {
    content = content.replace(/^OPENBOT_OPENCODE_PATH=.*$/mu, `OPENBOT_OPENCODE_PATH=${openCodeBin}`);
  }
  writeFileSync(envPath, content, "utf8");
  console.log(`[2/3] Created .env with detected OPENBOT_LAN_IP=${lanIp}`);
} else if (existsSync(envPath)) {
  console.log(`[2/3] Keeping existing .env at ${envPath} (detected LAN IP: ${lanIp})`);
} else if (existsSync(envExamplePath)) {
  copyFileSync(envExamplePath, envPath);
}

console.log(`[3/3] Setup ready!`);
console.log(`  - Local Web UI (Stack 1):        http://localhost:4633/app  (API/Signal :4533)`);
console.log(`  - LAN Web UI (Stack 2):          http://${lanIp}:5644/app  (API/Signal :5643)`);
console.log(`  - Model Router Web UI (Stack 3): http://${lanIp}:6744/app  (API/Signal :6743, Router :8787)`);
console.log(`  See README.md for Docker Compose & Electron Host launch commands.`);
