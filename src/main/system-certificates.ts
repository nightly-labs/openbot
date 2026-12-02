import { X509Certificate } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { getCACertificates, setDefaultCACertificates } from "node:tls";
import { Effect, Schema } from "effect";

export function trustSystemCertificates(): void {
  const system = getCACertificates("system");
  if (system.length === 0) return;
  setDefaultCACertificates(anchoredCertificates([...getCACertificates("default"), ...system]));
}

function anchoredCertificates(pems: readonly string[]): string[] {
  const entries = currentUniqueCertificates(pems).map((pem) => ({ pem, certificate: readCertificate(pem) }));
  const anchored = new Set(entries.filter(({ certificate }) => certificate === null || isSelfIssued(certificate)));
  const issuers = [...anchored].flatMap(({ certificate }) => (certificate === null ? [] : [certificate]));
  let grew = true;
  while (grew) {
    grew = false;
    for (const entry of entries) {
      const { certificate } = entry;
      if (anchored.has(entry) || certificate === null || !issuers.some((issuer) => certificate.checkIssued(issuer)))
        continue;
      anchored.add(entry);
      issuers.push(certificate);
      grew = true;
    }
  }
  return entries.filter((entry) => anchored.has(entry)).map(({ pem }) => pem);
}

function isSelfIssued(certificate: X509Certificate): boolean {
  return certificate.subject === certificate.issuer || certificate.checkIssued(certificate);
}

function currentUniqueCertificates(pems: readonly string[]): string[] {
  const now = Date.now();
  const seen = new Set<string>();
  return pems.filter((pem) => {
    const certificate = readCertificate(pem);
    if (certificate === null) return true;
    if (certificate.validToDate.getTime() <= now || seen.has(certificate.fingerprint256)) return false;
    seen.add(certificate.fingerprint256);
    return true;
  });
}

function readCertificate(pem: string): X509Certificate | null {
  try {
    return new X509Certificate(pem);
  } catch {
    return null;
  }
}

export const AGENT_CERTIFICATES_FILE = "agent-certificates.pem";

const USER_CERTIFICATE_VARIABLES = ["SSL_CERT_FILE", "SSL_CERT_DIR"] as const;

class AgentCertificatesFailed extends Schema.TaggedError<AgentCertificatesFailed>()("AgentCertificatesFailed", {
  cause: Schema.Defect(),
}) {}

export const agentCertificateEnvironment = Effect.fn("SystemCertificates.agentEnvironment")(function* (
  file: string,
  inherited: NodeJS.ProcessEnv = process.env,
) {
  if (USER_CERTIFICATE_VARIABLES.some((name) => inherited[name])) return {};
  const roots = yield* Effect.try({
    try: () => {
      const bundled = new Set(getCACertificates("bundled").map(fingerprint));
      const system = currentUniqueCertificates(getCACertificates("system"));
      if (system.every((pem) => bundled.has(fingerprint(pem)))) return null;
      const unique = new Map<string, string>();
      for (const pem of currentUniqueCertificates([...getCACertificates("default"), ...system]))
        unique.set(fingerprint(pem), pem.trim());
      return `${[...unique.values()].join("\n")}\n`;
    },
    catch: (cause) => new AgentCertificatesFailed({ cause }),
  });
  if (roots === null) return {};
  const current = yield* Effect.promise(() => readFile(file, "utf8").catch(() => null));
  if (current !== roots)
    yield* Effect.tryPromise({
      try: async () => {
        const temporary = `${file}.${process.pid}.tmp`;
        await writeFile(temporary, roots);
        await rename(temporary, file).catch(async (error: unknown) => {
          await rm(temporary, { force: true });
          throw error;
        });
      },
      catch: (cause) => new AgentCertificatesFailed({ cause }),
    });
  return { SSL_CERT_FILE: file };
});

const fingerprint = (pem: string) => new X509Certificate(pem).fingerprint256;
