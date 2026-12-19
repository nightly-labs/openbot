import {
  CONVERSATION_PLAN_ITEM_TYPE,
  type ConversationMessage,
  type ConversationPlan,
  type ConversationPlanStep,
  isPlanStoppedNotice,
} from "@openbot/contracts/ipc";
import {
  compactionContinuationPrompt,
  finishCheckContinuationPrompt,
  nextStepContinuationPrompt,
  planContinuationPrompt,
  providerExitContinuationPrompt,
} from "./delivery-content";

export interface PlanContinuationOptions {
  limit: number;
}

type ContinuationKind = "plan" | "nextStep" | "finishCheck" | "compaction" | "providerExit";

export type FinishCheckMode = "no" | "allowed" | "only";

export interface FinishCheckPending {
  kind: "check";
  continuations: number;
  earlierGaps: readonly string[];
}

const STOPPED = { kind: "stopped" } as const;

const LIMIT_REACHED = { kind: "limitReached" } as const;

const IDLE_TURN_LIMIT = 2;

const ORIGIN_COUNTS_KEPT = 200;
const NEXT_STEP_ANSWER_MAX = 400;
const CONTINUE_VERB = "(?:continue|keep going|go on|carry on|move on)";
const WORK_PARTS =
  "(?:steps|work|items|parts|ones|tasks|files|tests|changes|fixes|edits|checks|pages|sections|list|plan)";
const REST_OF_WORK = String.raw`(?:\s+(?:with|to|on)\s+(?:the\s+)?(?:next(?:\s+(?:steps?|ones?|parts?|phases?|items?))?|rest(?:\s+of\s+(?:it|them|the\s+${WORK_PARTS}))?|remaining(?:\s+${WORK_PARTS})?|steps?\s+\d+))?`;
const ASKS_TO_CONTINUE = new RegExp(
  String.raw`^(?:[^?？]*[.!]\s+)?(?:(?:(?:shall|should|can|may)\s+i|(?:do\s+you\s+)?want\s+me\s+to|would\s+you\s+like\s+me\s+to|ok(?:ay)?\s+(?:if\s+i|to))\s+)?${CONTINUE_VERB}${REST_OF_WORK}\s*\?+$`,
  "i",
);
const SENTENCE_CHAR = String.raw`(?:[^.!?\n]|\.(?=\S))`;
const NOT_WAITING = String.raw`(?!${SENTENCE_CHAR}*\b(?:(?:if|when|once|after|unless|until|as\s+soon\s+as)\s+(?:you|your)|get\s+back|once\s+approved|(?:your|the\s+user['’]s)\s+(?:approval|confirmation|permission)|later|tomorrow|next\s+(?:week|month|time)|back\s+in)\b)`;
const NAMES_NEXT_STEP = new RegExp(
  String.raw`(?:\blet me now\b|\bnow let me\b|\bi['’]ll now\b|\bi will now\b|\bnow i(?:['’]ll| will)\b|\bnext,?\s+i(?:['’]ll| will)\b)(?!\s+(?:wait|hold|pause|stop)\b)${NOT_WAITING}[^.!?\n]{0,100}[.:…]?\s*$`,
  "i",
);

const WORK_VERB = String.raw`(?:run|re-?run|check|test|fix|update|edit|write|create|add|build|install|open|read|look|search|inspect|review|verify|start|try|apply|implement|rename|move|refactor|debug|finish|continue|configure|set\s+up|generate|download|compile|patch|query|consult(?!\s+with\b)|fetch|retrieve|pull|call(?!\s+back\b|\s+(?:it|this|that)\s+(?!now\b)[a-z]))`;
const WORK_GERUND = String.raw`(?:(?:re-?)?running(?!\s+(?:late|low|out|behind|into)\b)|checking(?!\s+with\b)|testing|fixing|updating|editing|writing(?!\s+to\b)|creating|adding|building|installing|opening|reading|looking\s+(?:at|into|up|through|for(?!\s+your\b))|searching|inspecting|reviewing|verifying|trying(?!\s+(?:my|our)\b)|applying|implementing|refactoring|debugging|configuring|generating|downloading|compiling|patching|querying|consulting(?!\s+with\b)|fetching|retrieving|pulling)`;
const SENTENCE_START = String.raw`(?:^|[.!:…–—]\s+|\s-\s+|\n\s*)`;
const ANNOUNCES_WORK = new RegExp(
  String.raw`${SENTENCE_START}(?:(?:ok(?:ay)?|now|next|first|then|so)[,:]?\s+)*(?:let\s+me|i['’]ll|i\s+will|i['’]m\s+going\s+to|i\s+am\s+going\s+to)\s+(?:(?:now|first|next|then|also|quickly)\s+)?${WORK_VERB}\b(?!\s+you\b)${NOT_WAITING}${SENTENCE_CHAR}{0,120}[.:…]?\s*$`,
  "i",
);
const ACTION_GERUND = String.raw`(?:${WORK_GERUND}|calling(?!\s+(?:it|this|that)\s+(?!now\b)[a-z])|asking(?!\s+(?:you|your)\b)|retrying|starting(?!\s+to\b)|saving)`;
const ACTION_OBJECT =
  "(?:it|them|that|this|those|these|the|a|an|for|to|up|out|in|on|into|over|back|all|each|every|my|our)";
const STATES_WORK = new RegExp(
  String.raw`${SENTENCE_START}(?:(?:ok(?:ay)?|now|so)[,:]?\s+)*(?:(?:i['’]m|i\s+am)\s+(?:now\s+)?${WORK_GERUND}\b(?!\s+you\b)${NOT_WAITING}${SENTENCE_CHAR}{0,120}[.:…]?|${ACTION_GERUND}\b${NOT_WAITING}${SENTENCE_CHAR}{0,120}(?:…|\.{3}))\s*$`,
  "i",
);
const STATE_WORD =
  "(?:works?|worked|pass(?:es|ed)?|fails?|failed|is|are|was|were|be|been|succeed(?:s|ed)?|runs?|ran|loads?|loaded|shows?|showed|looks?|looked|returns?|returned|takes?|took|keeps?|kept|crash(?:es|ed)?|fix(?:es|ed)|solve[sd]?|resolve[sd]?|help(?:s|ed)|makes?|made|breaks?|broke|needs?|needed|gets?|got|causes?|caused|lets|allows?|allowed|stops?|stopped|gave|threw|hit|printed|produced|came|went|said|told|seems?|feels?|stays?|does|did|has|have|had|can|could|will|would|should|no|not|never|(?:does|did|is|are|was|were|can|won|has|have)n['’]t)";
const ACTION_WORD = String.raw`\s+(?!${STATE_WORD}(?![\w'’]))(?![^\s!?,;]*[^\s.!?,;s]s\s+(?!now\b)[^\s.!?,;])(?:[^\s.!?,;]|\.(?=\S))+`;
const DOES_WORK_NOW = new RegExp(
  String.raw`${SENTENCE_START}(?:(?:ok(?:ay)?|now|so)[,:]?\s+)*(?:(?!running\s+(?:on|in)\b)${ACTION_GERUND}\s+(?:now|${ACTION_OBJECT}\b${NOT_WAITING}(?:${ACTION_WORD}){0,6}\s+now)|(?:retrying|starting|restarting|trying\s+again)\s+(?:with|by)\b${NOT_WAITING}(?:${ACTION_WORD}){1,3})[\s.!…]*$`,
  "i",
);

const PT_WORK_VERBS = [
  "ver",
  "olhar",
  "dar uma olhada",
  "rodar",
  "executar",
  "verificar",
  "checar",
  "conferir",
  "testar",
  "corrigir",
  "consertar",
  "atualizar",
  "editar",
  "escrever",
  "criar",
  "adicionar",
  "compilar",
  "instalar",
  "abrir",
  "ler",
  "procurar",
  "buscar",
  "pesquisar",
  "inspecionar",
  "revisar",
  "analisar",
  "investigar",
  "consultar",
  "acessar",
  "baixar",
  "carregar",
  "listar",
  "obter",
  "puxar",
  "aplicar",
  "implementar",
  "renomear",
  "mover",
  "refatorar",
  "depurar",
  "validar",
  "tentar",
  "iniciar",
  "começar",
  "continuar",
  "terminar",
  "finalizar",
  "configurar",
  "gerar",
];
const ptPattern = (verbs: readonly string[]) =>
  `(?:${verbs.map((verb) => verb.replaceAll(" ", "\\s+")).join("|")})(?!\\p{L})`;
const PT_WORK_VERB = ptPattern(PT_WORK_VERBS);
const PT_WORK_GERUND = ptPattern(
  PT_WORK_VERBS.filter((verb) => verb !== "ver").map((verb) => verb.replace(/r(?=\s|$)/, "ndo")),
);
const PT_NOT_WAITING = String.raw`(?!${SENTENCE_CHAR}*(?:\b(?:se|quando|assim\s+que|depois\s+que|logo\s+que|caso)\s+(?:você|voce|vc|o\s+senhor|a\s+senhora)|\b(?:se|caso|quando)\s+(?:quiser|queira|preferir|prefira|desejar|deseje|puder|possa|achar|ache|precisar|precise)(?!\p{L})|\b(?:sua|tua)\s+(?:aprovação|aprovacao|confirmação|confirmacao|autorização|autorizacao|permissão|permissao|resposta)|\bmais\s+tarde|\bem\s+breve|\bdaqui\s+a\s+pouco|\bdepois(?=\s*[.!…]*\s*$)|\bamanh|\bpróxima\s+(?:semana|vez)|\bdepois\s+(?:te|lhe)\s+(?:aviso|falo)|\b(?:te|lhe)\s+(?:retorno|dou\s+(?:um\s+)?retorno)|\b(?:retorno|volto)\s+(?:em|mais|depois)))`;
const PT_ANNOUNCES_WORK = new RegExp(
  String.raw`${SENTENCE_START}(?:(?:ok(?:ay)?|certo|beleza|agora|então|primeiro|em\s+seguida)[,:]?\s+)*(?:(?:(?:eu\s+)?(?:vou|irei)\s+(?:agora\s+|já\s+|primeiro\s+)?|deix[ae](?:-me|\s+eu)\s+)${PT_WORK_VERB}${PT_NOT_WAITING}${SENTENCE_CHAR}{0,120}[.:…]?|(?:eu\s+)?(?:estou|tô)\s+(?:agora\s+)?${PT_WORK_GERUND}${PT_NOT_WAITING}${SENTENCE_CHAR}{0,120}[.:…]?|${PT_WORK_GERUND}${PT_NOT_WAITING}${SENTENCE_CHAR}{0,120}(?:…|\.{3}))\s*$`,
  "iu",
);

const NOTHING_FROM_USER =
  /(?:(?<=[.!…])\s+|\s*\n\s*)(?:nothing\s+(?:else\s+)?(?:(?:needed|required)\s+)?(?:from\s+you|for\s+you\s+to\s+do)|no\s+action\s+(?:needed|required)\s+from\s+you|(?:de\s+(?:você|voce|vc)|da\s+sua\s+parte)[,:]?\s+nada|nada\s+(?:de\s+(?:você|voce|vc)|da\s+sua\s+parte|para\s+(?:você|voce|vc)\s+fazer)|(?:você|voce|vc)\s+não\s+precisa\s+fazer\s+nada)[.!]?\s*$/iu;

const WAITS_FOR_USER =
  /\b(?:i['\u2019]ll|i will|i['\u2019]m going to|let me)\s+(?:now\s+)?(?:wait|hold|pause|stop)\b|\bwaiting\s+(?:for|on)\s+(?:you|your)\b/i;

function lastLine(answer: string | undefined): string {
  return (answer?.trimEnd().split("\n").at(-1) ?? "").replace(/[*_`>#]/g, "").trim();
}

function asksToContinue(answer: string | undefined): boolean {
  return ASKS_TO_CONTINUE.test(lastLine(answer));
}

export function waitsForUser(answer: string | undefined): boolean {
  const line = lastLine(answer);
  return (/[?？]/.test(line) && !ASKS_TO_CONTINUE.test(line)) || WAITS_FOR_USER.test(line);
}

const FUTURE_CHECK_IN =
  /\b(?:i['’]ll|i will)\s+check (?:in|back)(?: with you)? (?=before\b|after\b|later\b|tomorrow\b|tonight\b|closer to\b|at \d|in \d)/gi;

function nextStepTiming(answer: string | undefined): "now" | "unclear" | null {
  if (asksToContinue(answer)) return "now";
  const text = answer?.trim() ?? "";
  if (text.length === 0 || text.length > NEXT_STEP_ANSWER_MAX) return null;
  const immediate = text.replace(FUTURE_CHECK_IN, "");
  if (NAMES_NEXT_STEP.test(immediate.slice(-160))) return "now";
  const plain = immediate
    .replace(/[*_`>#]/g, "")
    .trimEnd()
    .replace(NOTHING_FROM_USER, "");
  const announcement = ANNOUNCES_WORK.exec(plain) ?? PT_ANNOUNCES_WORK.exec(plain);
  if (announcement) {
    const action = announcement[0].replace(
      /\b(?:from\s+now\s+on|a\s+partir\s+de\s+agora|de\s+agora\s+em\s+diante)\b/gi,
      "",
    );
    const futureAfterResult =
      (announcement.index > 0 || action !== announcement[0]) &&
      /\b(?:i(?:['’]ll|\s+will)|vou|irei)\b/i.test(action) &&
      !/\b(?:now|agora|já)(?!\p{L})/iu.test(action);
    return futureAfterResult ? "unclear" : "now";
  }
  return STATES_WORK.test(plain) || DOES_WORK_NOW.test(plain) ? "now" : null;
}

const PROMISES_WORK =
  /(?:^|[^\p{L}'’])(?<!(?:^|[^\p{L}])(?:não|nao|nunca)\s+)(?:i['’]ll|i\s+will|let\s+me|i['’]m\s+going\s+to|i\s+am\s+going\s+to|(?:eu\s+)?vou|(?:eu\s+)?irei|deix[ae](?:-me|\s+eu))\s+(?!(?:not|never|know|wait|hold|pause|stop|be\s+here|aguardar|esperar|ficar\s+(?:aguardando|esperando|no\s+aguardo))(?!\p{L}))\p{L}/iu;

const REPORTS_BLOCK =
  /\b(?:i(?:['’]m| am| remain) (?:still )?(?:blocked|stuck|unable to)|i (?:hit|ran into) (?:a |an )?(?:block(?:er)?|wall|roadblock)|i (?:can(?:not|['’]t)|could(?: not|n['’]t)) (?:access|reach|open|sign in|log in|continue|proceed|complete|finish)|(?:status\s*:\s*|^)blocked|(?:please|can you|could you|you (?:need|have) to|i need you to) (?:take over|sign in|log in))\b/imu;

const UNDONE_WORK_ANSWER_MAX = 1200;
const LIST_ITEM = /^\s*(?:[-*+•]|\d+[.)])\s+/u;
const WORK_DONE_VERB =
  "(?:applied|apply|changed|change|made|make|fixed|fix|run|ran|started|start|implemented|implement|edited|edit|updated|update|written|write|created|create|sent|send|done|do|executed|execute|touched|touch|finished|finish)";
const ADMITS_WORK_NOT_DONE = new RegExp(
  String.raw`(?:^|[^\p{L}'’])(?:i\s+(?:have|had|did)\s+not|i\s+(?:haven['’]?t|hadn['’]?t|didn['’]?t))\s+(?:yet\s+|actually\s+|really\s+)?${WORK_DONE_VERB}(?!\p{L})|(?:^|[^\p{L}])(?:not|nothing)\s+(?:(?:has|have|was|were)\s+)?(?:been\s+)?(?:applied|changed|fixed|implemented|done|sent|started|edited|updated)\s+yet(?!\p{L})|(?:^|[^\p{L}])(?:ainda\s+)?(?:não|nao)\s+(?:fiz|apliquei|corrigi|executei|rodei|enviei|alterei|implementei|mudei|editei|atualizei|criei|terminei|comecei)(?!\p{L})|(?:^|[^\p{L}])ainda\s+(?:não|nao)\s+(?:foi|foram|está|esta|estão|estao)\s+(?:feit|aplicad|corrigid|enviad|alterad|implementad)`,
  "iu",
);

const TALKS_ABOUT_WORK =
  /(?:i['’]ll|i\s+will|let\s+me|i['’]m\s+going\s+to|i\s+am\s+going\s+to)\s+(?:now\s+|first\s+|quickly\s+)?(?:explain|walk\s+you|summari[sz]e|recap|clarify|break\s+(?:it\s+|this\s+)?down|describe|outline|show\s+you|answer|be\s+(?:honest|brief|clear|direct))(?!\p{L})/iu;
const STILL_OPEN = /(?:^|[^\p{L}])(?:yet|ainda)(?!\p{L})/iu;

interface ClosingParts {
  earlier: string[];
  closing: string[];
  asksBeforeList: boolean;
}

function closingParts(plain: string): ClosingParts {
  const lines = plain.split("\n");
  const blank = (line: string | undefined) => (line ?? "").trim().length === 0;
  let end = lines.length;
  while (end > 0 && (LIST_ITEM.test(lines[end - 1] ?? "") || blank(lines[end - 1]))) end -= 1;
  let start = end;
  while (start > 0 && !blank(lines[start - 1])) start -= 1;
  const items = lines
    .slice(end)
    .filter((line) => LIST_ITEM.test(line))
    .map((line) => line.replace(LIST_ITEM, ""));
  const intro = lines[end - 1];
  const introduced =
    intro !== undefined && items[0] !== undefined ? [`${intro.replace(/:\s*$/u, "")} ${items[0]}`] : [];
  const sentences = lines
    .slice(start, end)
    .join("\n")
    .split(/(?<=[.!…])\s+|\n+/u)
    .filter((sentence) => !blank(sentence));
  return {
    earlier: sentences.slice(0, -1),
    closing: [...sentences.slice(-1), ...items, ...introduced],
    asksBeforeList: items.length > 0 && /[?？]/u.test(intro ?? ""),
  };
}

export function leavesWorkUndone(answer: string | undefined): boolean {
  const text = answer?.trim() ?? "";
  if (text.length === 0 || text.length > UNDONE_WORK_ANSWER_MAX) return false;
  const plain = text
    .replace(/^(\s*)\*\s+/gmu, "$1- ")
    .replace(/[*_`>#]/g, "")
    .replace(FUTURE_CHECK_IN, "")
    .trimEnd()
    .replace(NOTHING_FROM_USER, "");
  if (REPORTS_BLOCK.test(plain)) return true;
  if (waitsForUser(answer)) return false;
  const { earlier, closing, asksBeforeList } = closingParts(plain);
  if (asksBeforeList) return false;
  const admitsOpenWork = (sentence: string) => ADMITS_WORK_NOT_DONE.test(sentence) && STILL_OPEN.test(sentence);
  return (
    closing.some((sentence) => PROMISES_WORK.test(sentence) || admitsOpenWork(sentence)) ||
    earlier.some(
      (sentence) => (PROMISES_WORK.test(sentence) && !TALKS_ABOUT_WORK.test(sentence)) || admitsOpenWork(sentence),
    )
  );
}

interface ContinuationCount {
  current: number;
  limit: number;
  last: boolean;
}

interface Chain {
  deliveryIds: ReadonlySet<string>;
  count: number;
  kind: ContinuationKind;
  shown: ContinuationCount;
  idleTurns: number;
  answer: string;
  gap: string | null;
  earlierGaps: readonly string[];
  final?: true;
  failureContinued: boolean;
  plan: ConversationPlan | null;
  openSteps: string;
  earlierSteps: ReadonlySet<string>;
  steeredSteps: ReadonlySet<string>;
  evidence: ReadonlySet<string>;
  origin?: string | undefined;
  briefedThread?: true;
}

function laneKey(agentId: string, taskId: string | null): string {
  return taskId === null ? agentId : `${agentId}\u0000${taskId}`;
}

const stepKey = (step: ConversationPlanStep) => JSON.stringify([step.text, step.status]);

const openStepKeys = (plan: ConversationPlan | null | undefined): string[] =>
  (plan?.steps ?? []).filter((step) => step.status !== "completed").map(stepKey);

function openSteps(plan: ConversationPlan, earlierSteps: ReadonlySet<string>): ConversationPlanStep[] {
  return plan.steps.filter((step) => step.status !== "completed" && !earlierSteps.has(stepKey(step)));
}

export type TurnPlanMark = "cleared" | "untracked";

const NO_OPEN_STEPS: ConversationPlan = { explanation: null, steps: [] };

export function continuationPlan(
  plan: ConversationPlan | null,
  mark: TurnPlanMark | undefined,
): ConversationPlan | null {
  return mark === "untracked" || (mark === "cleared" && plan === null) ? NO_OPEN_STEPS : plan;
}

export function usedToolsInRecentRequests(messages: readonly ConversationMessage[]): boolean {
  let userRequests = 0;
  let newerIsUser = false;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    const fromUser = message?.author === "user";
    if (fromUser && !newerIsUser) {
      userRequests += 1;
      if (userRequests === 2) return false;
    }
    newerIsUser = fromUser;
    if (message?.trace?.steps.some((step) => step.kind === "tool")) return true;
  }
  return false;
}

export function earlierPlanOf(messages: readonly ConversationMessage[], turnId: string): ConversationPlan | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message === undefined || message.turnId === turnId) continue;
    if (isPlanStoppedNotice(message)) return null;
    if (message.itemType === CONVERSATION_PLAN_ITEM_TYPE) return message.plan ?? null;
  }
  return null;
}

export class PlanContinuation {
  readonly #limit: number;
  readonly #chains = new Map<string, Chain>();
  readonly #originCounts = new Map<string, number>();
  readonly #steeredPlans = new Map<string, ConversationPlan | null>();

  constructor(options: PlanContinuationOptions) {
    this.#limit = options.limit;
  }

  get limit(): number {
    return this.#limit;
  }

  noteSteer(turnId: string, deliveryId: string, plan: ConversationPlan | null): void {
    this.#steeredPlans.set(`${turnId}\u0000${deliveryId}`, plan);
    const oldest = this.#steeredPlans.keys().next().value;
    if (this.#steeredPlans.size > ORIGIN_COUNTS_KEPT && oldest !== undefined) this.#steeredPlans.delete(oldest);
  }

  #steeredStepKeys(
    turnId: string | undefined,
    deliveryIds: readonly string[],
    previous: Chain | undefined,
  ): ReadonlySet<string> {
    const keys = new Set(previous?.steeredSteps ?? []);
    if (turnId === undefined) return keys;
    for (const deliveryId of deliveryIds) {
      const steerKey = `${turnId}\u0000${deliveryId}`;
      if (!this.#steeredPlans.has(steerKey)) continue;
      const plan = this.#steeredPlans.get(steerKey) ?? previous?.plan;
      this.#steeredPlans.delete(steerKey);
      for (const key of openStepKeys(plan)) keys.add(key);
    }
    return keys;
  }

  consider(input: {
    agentId: string;
    taskId: string | null;
    turnId?: string;
    deliveryIds: readonly string[];
    plan: ConversationPlan | null;
    earlierPlan: ConversationPlan | null;
    answer: string | undefined;
    finishCheck?: FinishCheckMode;
    nextStep?: boolean;
    origin?: string | undefined;
    worked: boolean;
    evidence?: readonly (string | null)[];
    briefedThread?: boolean;
  }): ({ kind: ContinuationKind } & ContinuationCount) | typeof STOPPED | FinishCheckPending | null {
    const key = laneKey(input.agentId, input.taskId);
    const previous = this.#chains.get(key);
    this.#chains.delete(key);
    const chained =
      previous !== undefined &&
      input.deliveryIds.length > 0 &&
      input.deliveryIds.some((deliveryId) => previous.deliveryIds.has(deliveryId));
    const plan = input.plan ?? (chained ? previous.plan : null);
    const steeredSteps = this.#steeredStepKeys(input.turnId, input.deliveryIds, chained ? previous : undefined);
    const earlierSteps = new Set([
      ...(chained ? previous.earlierSteps : openStepKeys(input.earlierPlan)),
      ...steeredSteps,
    ]);
    const count = chained ? previous.count : this.#originCount(key, input.origin);
    const open = plan ? openSteps(plan, earlierSteps) : [];
    const mode = input.finishCheck ?? "no";
    if (open.length === 0 && openStepKeys(plan).some((step) => steeredSteps.has(step)))
      return mode === "only" ? null : STOPPED;
    const openSignature = JSON.stringify(open.map(stepKey));
    const answer = input.answer?.trim() ?? "";
    const earlierEvidence = chained ? previous.evidence : new Set<string>();
    const turnEvidence = input.evidence ?? [];
    const repeatsEvidence =
      chained &&
      previous.kind === "finishCheck" &&
      turnEvidence.length > 0 &&
      turnEvidence.every((key) => key !== null && earlierEvidence.has(key));
    const worked = input.worked && !repeatsEvidence;
    const evidence = new Set([...earlierEvidence, ...turnEvidence.filter((key) => key !== null)]);
    const stepsMoved = chained && previous.openSteps !== openSignature;
    const progressed = stepsMoved || (worked && !(chained && answer.length > 0 && previous.answer === answer));
    const idleTurns = progressed ? 0 : (chained ? previous.idleTurns : 0) + 1;
    const mayRepeat = idleTurns <= IDLE_TURN_LIMIT;
    const earlierGaps = chained ? previous.earlierGaps : [];
    const briefed = input.briefedThread === true ? { briefedThread: true as const } : {};
    const checkAtLimit = (): FinishCheckPending | null => {
      if (!chained || mode === "no") return null;
      this.#keep(key, {
        deliveryIds: new Set(input.deliveryIds),
        count,
        kind: "finishCheck",
        shown: previous.shown,
        idleTurns,
        answer,
        gap: null,
        earlierGaps,
        final: true,
        failureContinued: previous.failureContinued,
        plan,
        openSteps: openSignature,
        earlierSteps,
        steeredSteps,
        evidence,
        origin: input.origin,
        ...briefed,
      });
      return { kind: "check", continuations: count, earlierGaps };
    };
    const timing = nextStepTiming(input.answer);
    if (
      chained &&
      previous.kind === "finishCheck" &&
      !worked &&
      open.length === 0 &&
      answer.length > 0 &&
      timing === null
    )
      return checkAtLimit();
    if (count >= this.#limit) return chained && open.length > 0 ? STOPPED : checkAtLimit();
    let kind: ContinuationKind;
    if (open.length > 0 && mode !== "only") {
      if (chained && previous.kind !== "nextStep" && previous.kind !== "finishCheck" && !progressed) return STOPPED;
      kind = "plan";
    } else if (
      mode !== "only" &&
      input.nextStep !== false &&
      mayRepeat &&
      (timing === "now" || (timing === "unclear" && mode === "no"))
    )
      kind = "nextStep";
    else if (mode !== "no" && mayRepeat) {
      this.#keep(key, {
        deliveryIds: new Set(input.deliveryIds),
        count,
        kind: "finishCheck",
        shown: this.#shown(count, idleTurns),
        idleTurns,
        answer,
        gap: null,
        earlierGaps,
        failureContinued: chained ? previous.failureContinued : false,
        plan,
        openSteps: openSignature,
        earlierSteps,
        steeredSteps,
        evidence,
        origin: input.origin,
        ...briefed,
      });
      return { kind: "check", continuations: count, earlierGaps };
    } else return checkAtLimit();
    const shown = this.#shown(count, kind === "plan" ? 0 : idleTurns);
    this.#keep(key, {
      deliveryIds: new Set(input.deliveryIds),
      count: count + 1,
      kind,
      shown,
      idleTurns,
      answer,
      gap: null,
      earlierGaps,
      failureContinued: chained ? previous.failureContinued : false,
      plan,
      openSteps: openSignature,
      earlierSteps,
      steeredSteps,
      evidence,
      origin: input.origin,
      ...briefed,
    });
    return { kind, ...shown };
  }

  #originCount(key: string, origin: string | undefined): number {
    return origin === undefined ? 0 : (this.#originCounts.get(`${key}\u0000${origin}`) ?? 0);
  }

  #keep(key: string, chain: Chain): void {
    this.#chains.set(key, chain);
    if (chain.origin === undefined) return;
    const originKey = `${key}\u0000${chain.origin}`;
    this.#originCounts.delete(originKey);
    this.#originCounts.set(originKey, chain.count);
    const oldest = this.#originCounts.keys().next().value;
    if (this.#originCounts.size > ORIGIN_COUNTS_KEPT && oldest !== undefined) this.#originCounts.delete(oldest);
  }

  afterFinishCheck(
    agentId: string,
    taskId: string | null,
    gap: string,
  ): ({ kind: ContinuationKind } & ContinuationCount) | typeof LIMIT_REACHED | null {
    const key = laneKey(agentId, taskId);
    const chain = this.#chains.get(key);
    if (chain?.kind !== "finishCheck" || chain.gap !== null || chain.final) {
      this.#chains.delete(key);
      return chain?.final ? LIMIT_REACHED : null;
    }
    const shown = this.#shown(chain.count, chain.idleTurns);
    this.#keep(key, {
      ...chain,
      count: chain.count + 1,
      gap,
      earlierGaps: [...chain.earlierGaps, gap],
      shown,
    });
    return { kind: "finishCheck", ...shown };
  }

  waitsForCheck(agentId: string, taskId: string | null): boolean {
    const chain = this.#chains.get(laneKey(agentId, taskId));
    return chain?.kind === "finishCheck" && chain.gap === null;
  }

  afterFailedCompaction(input: {
    agentId: string;
    taskId: string | null;
    turnId?: string;
    deliveryIds: readonly string[];
    plan: ConversationPlan | null;
    earlierPlan: ConversationPlan | null;
    briefedThread?: boolean;
  }): ({ kind: ContinuationKind } & ContinuationCount) | null {
    return this.#afterFailure("compaction", input);
  }

  afterProviderExit(input: {
    agentId: string;
    taskId: string | null;
    turnId?: string;
    deliveryIds: readonly string[];
    plan: ConversationPlan | null;
    earlierPlan: ConversationPlan | null;
    briefedThread?: boolean;
  }): ({ kind: ContinuationKind } & ContinuationCount) | null {
    return this.#afterFailure("providerExit", input);
  }

  #afterFailure(
    kind: "compaction" | "providerExit",
    input: {
      agentId: string;
      taskId: string | null;
      turnId?: string;
      deliveryIds: readonly string[];
      plan: ConversationPlan | null;
      earlierPlan: ConversationPlan | null;
      briefedThread?: boolean;
    },
  ): ({ kind: ContinuationKind } & ContinuationCount) | null {
    const key = laneKey(input.agentId, input.taskId);
    const previous = this.#chains.get(key);
    this.#chains.delete(key);
    const chained =
      previous !== undefined && input.deliveryIds.some((deliveryId) => previous.deliveryIds.has(deliveryId));
    const count = chained ? previous.count : 0;
    if (count >= this.#limit || (chained && previous.failureContinued)) return null;
    const plan = input.plan ?? (chained ? previous.plan : null);
    const steeredSteps = this.#steeredStepKeys(input.turnId, input.deliveryIds, chained ? previous : undefined);
    const earlierSteps = new Set([
      ...(chained ? previous.earlierSteps : openStepKeys(input.earlierPlan)),
      ...steeredSteps,
    ]);
    const shown = { current: 1, limit: 1, last: true };
    this.#chains.set(key, {
      deliveryIds: new Set(input.deliveryIds),
      count: count + 1,
      kind,
      shown,
      idleTurns: chained ? previous.idleTurns : 0,
      answer: chained ? previous.answer : "",
      gap: null,
      earlierGaps: chained ? previous.earlierGaps : [],
      failureContinued: true,
      plan,
      openSteps: JSON.stringify((plan ? openSteps(plan, earlierSteps) : []).map(stepKey)),
      earlierSteps,
      steeredSteps,
      evidence: chained ? previous.evidence : new Set(),
      ...(input.briefedThread === true ? { briefedThread: true as const } : {}),
    });
    return { kind, ...shown };
  }

  claim(agentId: string, taskId: string | null, deliveryId: string, othersQueued: boolean): string | null {
    const key = laneKey(agentId, taskId);
    const chain = this.#chains.get(key);
    if (!chain?.deliveryIds.has(deliveryId) || othersQueued) {
      this.#chains.delete(key);
      return null;
    }
    const briefed = chain.briefedThread === true;
    if (chain.kind === "compaction") return compactionContinuationPrompt(briefed);
    if (chain.kind === "providerExit") return providerExitContinuationPrompt();
    if (chain.kind === "finishCheck" && chain.gap !== null)
      return finishCheckContinuationPrompt(chain.gap, chain.shown, briefed);
    return chain.kind === "plan" && chain.plan
      ? planContinuationPrompt(openSteps(chain.plan, chain.earlierSteps), chain.shown, briefed)
      : nextStepContinuationPrompt(chain.shown, briefed);
  }

  #shown(count: number, idleTurns: number): ContinuationCount {
    const current = count + 1;
    return { current, limit: this.#limit, last: current >= this.#limit || idleTurns >= IDLE_TURN_LIMIT };
  }

  cancel(agentId: string, taskId?: string | null): void {
    if (taskId !== undefined) {
      this.#chains.delete(laneKey(agentId, taskId));
      return;
    }
    for (const key of [...this.#chains.keys()])
      if (key === agentId || key.startsWith(`${agentId}\u0000`)) this.#chains.delete(key);
  }

  dispose(): void {
    this.#chains.clear();
    this.#originCounts.clear();
    this.#steeredPlans.clear();
  }
}
