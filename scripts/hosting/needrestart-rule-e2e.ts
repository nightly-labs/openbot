import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";

const NAME = "needrestart-rule-e2e";
const ROOT = resolve(import.meta.dirname, "..", "..");
const OUT = join(ROOT, ".openbot-build", NAME);
const UPDATER = join(ROOT, "scripts", "hosting", "openbot-hosted-update");
const UNITS = ["openbot.service", "openbot-update.service", "ssh.service", "cron.service"];
const logger = createOpenBotLogger(NAME);

const NEEDRESTART_DECISION = `
our %nrconf = (defno => 0, override_rc => { qr(^dbus) => 0, qr(^docker) => 0 });
my $dir = shift @ARGV;
foreach my $fn (sort <$dir/*.conf>) {
  eval do { local(@ARGV, $/) = $fn; <> };
  die "Error parsing $fn: $@" if $@;
}
for my $rc (@ARGV) {
  my $restart = !$nrconf{defno};
  foreach my $re (keys %{$nrconf{override_rc}}) {
    next unless $rc =~ /$re/;
    $restart = $nrconf{override_rc}->{$re};
    last;
  }
  print "$rc=", ($restart ? "restart" : "skip"), "\\n";
}
`;

function keepRule(rule: string) {
  const script = `source "$1"; NEEDRESTART_RULE=$2; keep_openbot_through_library_updates`;
  execFileSync("bash", ["-c", script, "needrestart-rule", UPDATER, rule], { stdio: "pipe" });
}

function decisions(directory: string): Record<string, string> {
  const output = execFileSync("perl", ["-e", NEEDRESTART_DECISION, directory, ...UNITS], { encoding: "utf8" });
  const entries = output
    .trim()
    .split("\n")
    .map((line) => {
      const [unit = "", decision = ""] = line.split("=");
      return [unit, decision];
    });
  return Object.fromEntries(entries);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const work = mkdtempSync(join(tmpdir(), `${NAME}-`));
try {
  const missing = join(work, "missing", "conf.d");
  keepRule(join(missing, "50-openbot.conf"));
  assert.equal(existsSync(missing), false, "The helper made a needrestart folder on a computer without needrestart.");

  const confD = join(work, "needrestart", "conf.d");
  mkdirSync(confD, { recursive: true });
  const before = decisions(confD);
  assert.equal(before["openbot.service"], "restart", "needrestart must restart OpenBot without the rule.");

  const rule = join(confD, "50-openbot.conf");
  keepRule(rule);
  const written = readFileSync(rule, "utf8");
  const mode = (statSync(rule).mode & 0o777).toString(8);
  assert.equal(mode, "644");
  const after = decisions(confD);
  assert.deepEqual(after, {
    "openbot.service": "skip",
    "openbot-update.service": "restart",
    "ssh.service": "restart",
    "cron.service": "restart",
  });

  keepRule(rule);
  assert.equal(readFileSync(rule, "utf8"), written, "A second run changed the rule.");

  const ownerRule = "$nrconf{override_rc}{qr(^openbot\\.service$)} = 1;\n";
  writeFileSync(rule, ownerRule);
  keepRule(rule);
  assert.equal(readFileSync(rule, "utf8"), ownerRule, "The helper replaced a rule that the owner wrote.");

  const report = { missingFolderLeftAlone: true, before, after, written, mode, ownerRuleKept: true };
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`Passed. Report: ${join(OUT, "report.json")}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
