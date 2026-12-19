import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { archiveParts, archiveScript, B2_HOST, newArchiveKey, PARALLEL_PARTS, uploadedParts } from "./pool-archive";

const logger = createOpenBotLogger("pool-archive-upload-e2e");
const output = resolve(import.meta.dirname, "../../.openbot-build/pool-archive-upload-e2e");
const partSize = 256 * 1024;
const payload = Buffer.concat([randomBytes(40 * partSize + 123), Buffer.alloc(8 * partSize)]);
const cases = [
  "reuse",
  "retry",
  "close",
  "zstd",
  "lost-reply",
  "large-estimate",
  "forbidden",
  "checksum",
  "missing",
  "foreign",
  "export-failure",
  "compression-failure",
] as const;
type Scenario = (typeof cases)[number];

async function run(directory: string, scenario: Scenario) {
  const compressed = scenario === "zstd" || scenario === "lost-reply" || scenario === "compression-failure";
  const accepted = new Map<number, Buffer>();
  const firstReply = Promise.withResolvers<Response>();
  let firstBody: Buffer | undefined;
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
      if (n === 2 && scenario === "lost-reply") {
        if (attempt === 1) {
          firstBody = body;
          return firstReply.promise;
        }
        firstReply.resolve(new Response(null, { status: 503 }));
      }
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
    const script = archiveScript(directory, compressed)
      .replace(B2_HOST, host)
      .replace("/var/tmp/openbot-archive.", "./openbot-archive.");
    const origin = scenario === "foreign" ? "invalid.invalid" : host;
    const estimate = 200 * 1024 ** 3;
    const layout = scenario === "large-estimate" ? archiveParts(estimate) : undefined;
    if (layout) {
      assert.ok(layout.count <= 10_000);
      assert.ok(layout.count * layout.partBytes >= estimate);
    }
    const urls = Array.from(
      { length: scenario === "missing" ? 1 : (layout?.count ?? Math.ceil(payload.length / partSize) + 3) },
      (_, index) => `https://${origin}/${index + 1}?signature=test-only-sentinel`,
    );
    const keys = newArchiveKey();
    const child = spawn("bash", ["-c", script, "archive", keys.recipient, String(layout?.partBytes ?? partSize)], {
      cwd: directory,
      env: {
        PATH: scenario === "compression-failure" ? `${directory}:${process.env.PATH}` : process.env.PATH,
        SSL_CERT_FILE: cert,
        SCENARIO: scenario,
      },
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
    const success = ["reuse", "retry", "close", "zstd", "lost-reply", "large-estimate"].includes(scenario);
    if (success) {
      assert.equal(exit, 0, `${scenario} failed`);
      if (layout) assert.equal(upload.parts.length, 1);
      else assert.ok(upload.parts.length > PARALLEL_PARTS);
      assert.equal(upload.parts.length, accepted.size);
      const chunks = upload.parts.map((part, index) => {
        const bytes = accepted.get(index + 1);
        assert.ok(bytes);
        assert.equal(part.number, index + 1);
        assert.equal(part.size, bytes.length);
        assert.equal(part.md5, createHash("md5").update(bytes).digest("hex"));
        assert.equal(part.etag, part.md5);
        const retry = (scenario === "retry" || scenario === "lost-reply") && part.number === 2;
        assert.equal(attempts.get(part.number), retry ? 2 : 1);
        if (retry && scenario === "lost-reply") assert.ok(firstBody?.equals(bytes));
        return bytes;
      });
      const encrypted = Buffer.concat(chunks);
      assert.equal(upload.bytes, encrypted.length);
      assert.equal(upload.sha256, createHash("sha256").update(encrypted).digest("hex"));
      const identity = join(directory, "identity");
      writeFileSync(identity, `${keys.identity}\n`, { mode: 0o600 });
      const maxBuffer = 2 * payload.length;
      const tar = execFileSync("age", ["-d", "-i", identity], { input: encrypted, maxBuffer });
      assert.equal(tar.subarray(0, 4).toString("hex") === "28b52ffd", compressed);
      if (compressed) assert.ok(upload.bytes < payload.length);
      const options = compressed ? ["--zstd"] : [];
      const restored = execFileSync("tar", [...options, "-xOf", "-", "payload"], { input: tar, maxBuffer });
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
    firstReply.resolve(new Response(null, { status: 503 }));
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
  writeFileSync(join(directory, "zstd"), "#!/bin/sh\ncat\nexit 1\n", { mode: 0o700 });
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
