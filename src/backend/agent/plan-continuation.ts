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

const WORK_VERB = String.raw`(?:run|re-?run|check|test|fix|update|edit|write|create|add|build|install|open|read|look|search|inspect|review|verify|start|try|apply|implement|rename|move|refactor|debug|finish|continue|configure|set\s+up|generate|download|compile|patch|query|consult(?!\s+with\b)|fetch|retrieve|pull)`;
const WORK_GERUND = String.raw`(?:(?:re-?)?running(?!\s+(?:late|low|out|behind|into)\b)|checking(?!\s+with\b)|testing|fixing|updating|editing|writing(?!\s+to\b)|creating|adding|building|installing|opening|reading|looking\s+(?:at|into|up|through|for(?!\s+your\b))|searching|inspecting|reviewing|verifying|trying(?!\s+(?:my|our)\b)|applying|implementing|refactoring|debugging|configuring|generating|downloading|compiling|patching|querying|consulting(?!\s+with\b)|fetching|retrieving|pulling)`;
const SENTENCE_START = String.raw`(?:^|[.!:…–—]\s+|\s-\s+|\n\s*)`;
const ANNOUNCES_WORK = new RegExp(
  String.raw`${SENTENCE_START}(?:(?:ok(?:ay)?|now|next|first|then|so)[,:]?\s+)*(?:let\s+me|i['’]ll|i\s+will|i['’]m\s+going\s+to|i\s+am\s+going\s+to)\s+(?:(?:now|first|next|then|also|quickly)\s+)?${WORK_VERB}\b(?!\s+you\b)${NOT_WAITING}${SENTENCE_CHAR}{0,120}[.:…]?\s*$`,
  "i",
);
const STATES_WORK = new RegExp(
  String.raw`${SENTENCE_START}(?:(?:ok(?:ay)?|now|so)[,:]?\s+)*(?:(?:i['’]m|i\s+am)\s+(?:now\s+)?${WORK_GERUND}\b(?!\s+you\b)${NOT_WAITING}${SENTENCE_CHAR}{0,120}[.:…]?|${WORK_GERUND}\b${NOT_WAITING}${SENTENCE_CHAR}{0,120}(?:…|\.{3}))\s*$`,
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

function stoppedBeforeNextStep(answer: string | undefined): boolean {
  if (asksToContinue(answer)) return true;
  const text = answer?.trim() ?? "";
  if (text.length === 0 || text.length > NEXT_STEP_ANSWER_MAX) return false;
  if (NAMES_NEXT_STEP.test(text.slice(-160))) return true;
  const plain = text
    .replace(/[*_`>#]/g, "")
    .trimEnd()
    .replace(NOTHING_FROM_USER, "");
  return ANNOUNCES_WORK.test(plain) || STATES_WORK.test(plain) || PT_ANNOUNCES_WORK.test(plain);
}

const PROMISES_WORK =
  /(?:^|[^\p{L}'’])(?<!(?:^|[^\p{L}])(?:não|nao|nunca)\s+)(?:i['’]ll|i\s+will|let\s+me|i['’]m\s+going\s+to|i\s+am\s+going\s+to|(?:eu\s+)?vou|(?:eu\s+)?irei|deix[ae](?:-me|\s+eu))\s+(?!(?:not|never|know|wait|hold|pause|stop|be\s+here|aguardar|esperar|ficar\s+(?:aguardando|esperando|no\s+aguardo))(?!\p{L}))\p{L}/iu;

export function promisesWork(answer: string | undefined): boolean {
  const text = answer?.trim() ?? "";
  if (text.length === 0 || text.length > NEXT_STEP_ANSWER_MAX || waitsForUser(answer)) return false;
  const plain = text
    .replace(/[*_`>#]/g, "")
    .trimEnd()
    .replace(NOTHING_FROM_USER, "");
  const lastSentence = plain.split(/(?<=[.!…])\s+|\n+/u).at(-1) ?? "";
  return PROMISES_WORK.test(lastSentence);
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
  origin?: string | undefined;
}

function laneKey(agentId: string, taskId: string | null): string {
  return taskId === null ? agentId : `${agentId}\u0000${taskId}`;
}

const stepKey = (step: ConversationPlanStep) => JSON.stringify([step.text, step.status]);

function openSteps(plan: ConversationPlan, earlierSteps: ReadonlySet<string>): ConversationPlanStep[] {
  return plan.steps.filter((step) => step.status !== "completed" && !earlierSteps.has(stepKey(step)));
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

  constructor(options: PlanContinuationOptions) {
    this.#limit = options.limit;
  }

  get limit(): number {
    return this.#limit;
  }

  consider(input: {
    agentId: string;
    taskId: string | null;
    deliveryIds: readonly string[];
    plan: ConversationPlan | null;
    earlierPlan: ConversationPlan | null;
    answer: string | undefined;
    finishCheck?: FinishCheckMode;
    nextStep?: boolean;
    origin?: string | undefined;
    worked: boolean;
  }): ({ kind: ContinuationKind } & ContinuationCount) | typeof STOPPED | FinishCheckPending | null {
    const key = laneKey(input.agentId, input.taskId);
    const previous = this.#chains.get(key);
    this.#chains.delete(key);
    const chained =
      previous !== undefined &&
      input.deliveryIds.length > 0 &&
      input.deliveryIds.some((deliveryId) => previous.deliveryIds.has(deliveryId));
    const plan = input.plan ?? (chained ? previous.plan : null);
    const earlierSteps = chained
      ? previous.earlierSteps
      : new Set(
          (input.earlierPlan?.steps ?? []).filter((step) => step.status !== "completed").map((step) => stepKey(step)),
        );
    const count = chained ? previous.count : this.#originCount(key, input.origin);
    const open = plan ? openSteps(plan, earlierSteps) : [];
    const openSignature = JSON.stringify(open.map(stepKey));
    const answer = input.answer?.trim() ?? "";
    const stepsMoved = chained && previous.openSteps !== openSignature;
    const progressed = stepsMoved || (input.worked && !(chained && answer.length > 0 && previous.answer === answer));
    const idleTurns = progressed ? 0 : (chained ? previous.idleTurns : 0) + 1;
    const mayRepeat = idleTurns <= IDLE_TURN_LIMIT;
    const earlierGaps = chained ? previous.earlierGaps : [];
    const mode = input.finishCheck ?? "no";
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
        origin: input.origin,
      });
      return { kind: "check", continuations: count, earlierGaps };
    };
    if (
      chained &&
      previous.kind === "finishCheck" &&
      !input.worked &&
      open.length === 0 &&
      answer.length > 0 &&
      !stoppedBeforeNextStep(input.answer)
    )
      return checkAtLimit();
    if (count >= this.#limit) return chained && open.length > 0 ? STOPPED : checkAtLimit();
    let kind: ContinuationKind;
    if (open.length > 0 && mode !== "only") {
      if (chained && previous.kind !== "nextStep" && previous.kind !== "finishCheck" && !progressed) return STOPPED;
      kind = "plan";
    } else if (mode !== "only" && input.nextStep !== false && mayRepeat && stoppedBeforeNextStep(input.answer))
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
        origin: input.origin,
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
      origin: input.origin,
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
    deliveryIds: readonly string[];
    plan: ConversationPlan | null;
    earlierPlan: ConversationPlan | null;
  }): ({ kind: ContinuationKind } & ContinuationCount) | null {
    return this.#afterFailure("compaction", input);
  }

  afterProviderExit(input: {
    agentId: string;
    taskId: string | null;
    deliveryIds: readonly string[];
    plan: ConversationPlan | null;
    earlierPlan: ConversationPlan | null;
  }): ({ kind: ContinuationKind } & ContinuationCount) | null {
    return this.#afterFailure("providerExit", input);
  }

  #afterFailure(
    kind: "compaction" | "providerExit",
    input: {
      agentId: string;
      taskId: string | null;
      deliveryIds: readonly string[];
      plan: ConversationPlan | null;
      earlierPlan: ConversationPlan | null;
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
    const earlierSteps = chained
      ? previous.earlierSteps
      : new Set(
          (input.earlierPlan?.steps ?? []).filter((step) => step.status !== "completed").map((step) => stepKey(step)),
        );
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
    if (chain.kind === "compaction") return compactionContinuationPrompt();
    if (chain.kind === "providerExit") return providerExitContinuationPrompt();
    if (chain.kind === "finishCheck" && chain.gap !== null)
      return finishCheckContinuationPrompt(chain.gap, chain.shown);
    return chain.kind === "plan" && chain.plan
      ? planContinuationPrompt(openSteps(chain.plan, chain.earlierSteps), chain.shown)
      : nextStepContinuationPrompt(chain.shown);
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
  }
}
