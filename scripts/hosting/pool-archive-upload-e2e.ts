import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { archiveScript, B2_HOST, newArchiveKey, PARALLEL_PARTS, uploadedParts } from "./pool-archive";

const logger = createOpenBotLogger("pool-archive-upload-e2e");
const output = resolve(import.meta.dirname, "../../.openbot-build/pool-archive-upload-e2e");
const partSize = 1024 * 1024;
const payload = randomBytes(10 * partSize + 123);
const cases = ["reuse", "retry", "close", "forbidden", "checksum", "missing", "foreign", "export-failure"] as const;
type Scenario = (typeof cases)[number];

async function run(directory: string, scenario: Scenario) {
  const accepted = new Map<number, Buffer>();
  const attempts = new Map<number, number>();
  const ports = new Set<number>();
  const cert = join(directory, "cert.pem");
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    tls: { key: readFileSync(join(directory, "key.pem")), cert: readFileSync(cert) },
    async fetch(request, listener) {
      const port = listener.requestIP(request)?.port;
      if (port) ports.add(port);
      const n = Number(new URL(request.url).pathname.slice(1));
      const body = Buffer.from(await request.arrayBuffer());
      const attempt = (attempts.get(n) ?? 0) + 1;
      attempts.set(n, attempt);
      if (n === 2 && scenario === "retry" && attempt === 1) return new Response(null, { status: 503 });
      if (n === 2 && scenario === "forbidden") return new Response(null, { status: 403 });
      accepted.set(n, body);
      const md5 = createHash("md5").update(body).digest("hex");
      const etag = scenario === "checksum" && n === 2 ? "0".repeat(32) : md5;
      return new Response(null, {
        headers: { ETag: `"${etag}"`, Connection: scenario === "close" ? "close" : "keep-alive" },
      });
    },
  });
  try {
    const host = `127.0.0.1:${server.port}`;
    const script = archiveScript(directory)
      .replace(B2_HOST, host)
      .replace("/var/tmp/openbot-archive.", "./openbot-archive.");
    const origin = scenario === "foreign" ? "invalid.invalid" : host;
    const urls = Array.from(
      { length: scenario === "missing" ? 1 : 16 },
      (_, index) => `https://${origin}/${index + 1}?signature=test-only-sentinel`,
    );
    const keys = newArchiveKey();
    const child = spawn("bash", ["-c", script, "archive", keys.recipient, String(partSize)], {
      cwd: directory,
      env: { PATH: process.env.PATH, SSL_CERT_FILE: cert, SCENARIO: scenario },
      timeout: 30_000,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    const closed = once(child, "close");
    child.stdin.end(`${urls.join("\n")}\n`);
    const [exit] = await closed;
    assert.equal((stdout + stderr).includes("test-only-sentinel"), false);
    assert.equal(
      readdirSync(directory).some((name) => name.startsWith("openbot-archive.")),
      false,
    );
    const upload = uploadedParts(stdout);
    const success = scenario === "reuse" || scenario === "retry" || scenario === "close";
    if (success) {
      assert.equal(exit, 0, `${scenario} failed`);
      assert.ok(upload.parts.length > PARALLEL_PARTS);
      assert.equal(upload.parts.length, accepted.size);
      const chunks = upload.parts.map((part, index) => {
        const bytes = accepted.get(index + 1);
        assert.ok(bytes);
        assert.equal(part.number, index + 1);
        assert.equal(part.size, bytes.length);
        assert.equal(part.md5, createHash("md5").update(bytes).digest("hex"));
        assert.equal(part.etag, part.md5);
        assert.equal(attempts.get(part.number), scenario === "retry" && part.number === 2 ? 2 : 1);
        return bytes;
      });
      const encrypted = Buffer.concat(chunks);
      assert.equal(upload.bytes, encrypted.length);
      assert.equal(upload.sha256, createHash("sha256").update(encrypted).digest("hex"));
      const identity = join(directory, "identity");
      writeFileSync(identity, `${keys.identity}\n`, { mode: 0o600 });
      const maxBuffer = 2 * payload.length;
      const tar = execFileSync("age", ["-d", "-i", identity], { input: encrypted, maxBuffer });
      const restored = execFileSync("tar", ["-xOf", "-", "payload"], { input: tar, maxBuffer });
      assert.ok(payload.equals(restored));
      if (scenario === "reuse") assert.ok(ports.size > 0 && ports.size <= PARALLEL_PARTS);
      if (scenario === "close") assert.equal(ports.size, accepted.size);
    } else {
      assert.ok(typeof exit === "number" && exit !== 0);
      assert.equal(upload.parts.length, 0);
      assert.equal(upload.sha256, "");
      if (scenario === "forbidden" || scenario === "checksum") assert.equal(attempts.get(2), 1);
      if (scenario === "foreign") assert.equal(attempts.size, 0);
    }
    return {
      scenario,
      connections: ports.size,
      parts: accepted.size,
      attempts: [...attempts.values()].reduce((a, b) => a + b, 0),
      exit,
    };
  } finally {
    await server.stop(true);
  }
}

mkdirSync(output, { recursive: true });
const directory = mkdtempSync(join(output, "run-"));
try {
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-keyout",
      "key.pem",
      "-out",
      "cert.pem",
      "-subj",
      "/CN=127.0.0.1",
      "-addext",
      "subjectAltName=IP:127.0.0.1",
    ],
    { cwd: directory, stdio: "ignore" },
  );
  copyFileSync(join(import.meta.dirname, "pool-archive-upload.py"), join(directory, "pool-archive-upload.py"));
  writeFileSync(join(directory, "payload"), payload);
  writeFileSync(
    join(directory, "move-from-boat.sh"),
    'set -eu\n[ "$1" = export ] && [ "$2" = - ]\ntar -cf - payload\n[ "$SCENARIO" != export-failure ]\n',
  );
  const results = [];
  for (const name of cases) results.push(await run(directory, name));
  writeFileSync(join(output, "report.json"), `${JSON.stringify(results, null, 2)}\n`);
  logger.info("All archive upload checks passed.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
