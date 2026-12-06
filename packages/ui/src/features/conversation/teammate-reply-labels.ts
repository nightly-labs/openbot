import type { AppTextKey, AppTranslate } from "@openbot/i18n";

const LABEL_KEYS: ReadonlyMap<string, AppTextKey> = new Map([
  ["status", "chat.teammateReply.status"],
  ["result", "chat.teammateReply.result"],
  ["evidence", "chat.teammateReply.evidence"],
  ["unblock", "chat.teammateReply.unblock"],
  ["next", "chat.teammateReply.next"],
]);

const STATUS_KEYS: ReadonlyMap<string, AppTextKey> = new Map([
  ["done", "chat.teammateReply.done"],
  ["partial", "chat.teammateReply.partial"],
  ["blocked", "chat.teammateReply.blocked"],
  ["paused", "chat.teammateReply.paused"],
]);

const LABEL_LINE = /^( {0,3}[*_]*)(Status|Result|Evidence|Unblock|Next)([*_]*:[*_]*)([^\n]*)$/u;
const STATUS_VALUE = /^(\s*[*_`]*)(done|partial|blocked|paused)\b/iu;
const STATUS_LINE = /^ {0,3}[*_]*Status[*_]*:[*_]*[ \t]*[*_`]*(?:[Dd]one|[Pp]artial|[Bb]locked|[Pp]aused)\b/mu;
const FENCE = /^\s*(?:```|~~~)/u;

export function localizeTeammateReply(body: string, t: AppTranslate): string {
  if (!STATUS_LINE.test(body)) return body;
  let fenced = false;
  return body
    .split("\n")
    .map((line) => {
      if (FENCE.test(line)) fenced = !fenced;
      return fenced ? line : localizedLabelLine(line, t);
    })
    .join("\n");
}

function localizedLabelLine(line: string, t: AppTranslate): string {
  const [, lead = "", name = "", colon = "", rest = ""] = LABEL_LINE.exec(line) ?? [];
  const label = name.toLowerCase();
  const key = LABEL_KEYS.get(label);
  if (!key) return line;
  return `${lead}${t(key)}${colon}${label === "status" ? localizedStatus(rest, t) : rest}`;
}

function localizedStatus(value: string, t: AppTranslate): string {
  return value.replace(STATUS_VALUE, (match, lead: string, status: string) => {
    const key = STATUS_KEYS.get(status.toLowerCase());
    return key ? `${lead}${t(key)}` : match;
  });
}
