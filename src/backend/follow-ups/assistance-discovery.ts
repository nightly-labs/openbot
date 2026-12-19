import type { FollowUpItem } from "@openbot/contracts/team-protocol/follow-ups-v1";
import {
  type AssistanceChoice,
  type AssistanceIssue,
  reserveBlocksReview,
} from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import { Effect, Result } from "effect";
import type { Assistance } from "./assistance";
import { confirmedPlans, conflictSource } from "./assistance-events";
import {
  chatEvidence,
  closesPlan,
  evidenceKey,
  linkedPlan,
  mailVersion,
  matchingDecision,
  type Opportunity,
  planDecisionKey,
  relevantPlans,
  safeOfferText,
  separateReferences,
  supersededSource,
  supersedes,
  supportedOffer,
  withdrawsApproval,
} from "./assistance-evidence";
import {
  type AssistanceReview,
  assistanceChoice,
  assistancePrompt,
  conflictReview,
  decodeAssistanceReview,
  estimateMicros,
} from "./assistance-review";
import { type AssistanceState, fingerprint, remember, resetAt } from "./assistance-store";
import { HOUR, iso, MINUTE } from "./policy";
import { mergeReview, prompt, type ReviewInput, resolveReviewIds } from "./review";
import { deferSignals, type MailCheck, reviewSchedule, signalKey } from "./sources";
import type { FollowUpState } from "./store";

type Incoming = Extract<MailCheck, { kind: "pending" }>;
interface Discovery {
  memberId: string;
  input: ReviewInput;
  initial: FollowUpState;
  current(): FollowUpState | null;
  consume(state: FollowUpState): FollowUpState;
  mail: Incoming | null;
  keys: ReadonlySet<string>;
}

function priorityPlans(state: FollowUpState, sources: ReviewInput["sources"]) {
  const relevant = new Map<string, { score: number; item: FollowUpItem }>();
  for (const entry of sources)
    for (const match of relevantPlans(state, entry)) {
      const score = Math.max(match.score, relevant.get(match.item.id)?.score ?? 0);
      relevant.set(match.item.id, { item: match.item, score });
    }
  const ranked = [...relevant.values()].sort(
    (a, b) => b.score - a.score || b.item.sourceAt.localeCompare(a.item.sourceAt),
  );
  const ambiguous = ranked.length > 3 && ranked[2]?.score === ranked[3]?.score;
  return { open: ranked.slice(0, 3).map(({ item }) => item), ambiguous };
}

function localChanges(assistance: Assistance, task: Discovery, saved: AssistanceState) {
  const { memberId, initial: state, input, mail } = task;
  const { agent, now } = input;
  const versions = input.sources.map((entry) => evidenceKey(entry, mail, state.settings.timezone));
  const seen = new Set(saved.processed.map((entry) => entry.hash));
  const repeated = new Set<ReviewInput["sources"][number]>();
  for (const [index, entry] of input.sources.entries()) {
    const key = versions[index];
    if (!key || seen.has(key)) repeated.add(entry);
    else seen.add(key);
  }
  const first = input.sources[0];
  const withdrawn = new Set<string>();
  const empty = {
    facts: saved.facts,
    withdrawn,
    versions,
    sources: [],
    open: [],
    ambiguous: false,
    opportunity: null,
  };
  if (!first || (mail && repeated.has(first))) return empty;
  if (mail) {
    const plan = linkedPlan(state, first, mail);
    const decisionKey = plan && planDecisionKey(plan);
    const body = first.text.slice(first.text.indexOf("\n") + 1);
    const previous = plan && saved.offers.find((offer) => offer.plan?.id === plan.id);
    const closed = plan && (closesPlan(body) || (previous && withdrawsApproval(body)));
    let opportunity =
      closed || previous || (decisionKey && seen.has(decisionKey)) ? null : matchingDecision(first, mail, plan);
    if (opportunity?.plan) {
      const id = opportunity.plan.messageId;
      const text = id && assistance.texts(memberId, agent.id, [id]).get(id);
      opportunity =
        text?.includes(opportunity.plan.evidence) && !supersedes(text)
          ? { ...opportunity, planHash: fingerprint(text) }
          : null;
    }
    if (closed && plan) {
      for (const offer of saved.offers) if (offer.plan?.id === plan.id) withdrawn.add(offer.id);
      if (decisionKey) versions.push(decisionKey);
    }
    const { ambiguous } = priorityPlans(state, [first]);
    return {
      ...empty,
      sources: [first],
      opportunity,
      open: opportunity?.plan ? [opportunity.plan] : [],
      ambiguous,
    };
  }
  const earlier = assistance.events(memberId, agent.id, saved);
  const capture = state.settings.topics.includes("commitment");
  const checked = chatEvidence(input.sources, earlier, input.settings.timezone, now, repeated);
  if (!checked.sources.length) return empty;
  const selected = priorityPlans(state, checked.sources);
  const corrections = checked.sources.filter(({ text }) => supersedes(text));
  const affected = new Set<string>();
  for (const entry of corrections) {
    for (const { item, score } of relevantPlans(state, entry)) {
      if (score < 2) continue;
      affected.add(item.id);
      if (item.topic === "waiting") versions.push(planDecisionKey(item));
    }
  }
  for (const offer of saved.offers) {
    if ((offer.plan && affected.has(offer.plan.id)) || offer.sources.some(checked.invalidates)) withdrawn.add(offer.id);
  }
  const relevant = selected.open.length > 0;
  const eligible = checked.review || relevant || input.settings.topics.includes("idea") || !!input.settings.focus;
  const pair = checked.opportunity.conflict;
  const opportunity = (pair ? capture : eligible) ? checked.opportunity : null;
  const sources =
    pair && !eligible
      ? checked.sources.filter(({ signal }) => conflictSource(pair, signal.messageId))
      : checked.sources;
  return { ...selected, versions, sources, facts: capture ? checked.facts : [], withdrawn, opportunity };
}

function missingExcerpt(assistance: Assistance, task: Discovery, request: NonNullable<AssistanceReview["need"]>) {
  if (!/^t[123]$/u.test(request.plan)) return null;
  const plan = task.input.open[Number(request.plan[1]) - 1];
  if (!plan?.messageId) return null;
  const text = assistance.texts(task.memberId, task.input.agent.id, [plan.messageId]).get(plan.messageId);
  if (!text?.includes(plan.evidence) || text.trim() === plan.evidence.trim()) return null;
  const start = Math.max(0, text.indexOf(plan.evidence) - 180);
  return text.slice(start, start + 640);
}

const runReview = Effect.fn("Assistance.review")(function* (
  assistance: Assistance,
  task: Discovery,
  saved: AssistanceState,
  opportunity: Opportunity,
  choice: AssistanceChoice,
  key: string,
  detail?: string,
) {
  const { options, store, host } = assistance;
  const { memberId, input } = task;
  const model = options.assistance;
  const investigation = !!detail;
  if (!model?.available(input.agent, choice.model)) return "provider" as const;
  if (!options.spare(input.agent.id)) return "capacity" as const;
  if (reserveBlocksReview(choice.remainingPercent, saved.settings.reservePercent)) return "reserve" as const;
  const stopped = saved.stopped.includes(opportunity.kind);
  const pair = stopped ? null : conflictReview(input, opportunity, options.redact);
  const body = stopped
    ? prompt(input, options.redact, "Leave the draft null.")
    : (pair?.body ??
      assistancePrompt(input, options.redact, {
        ...opportunity,
        ...(detail ? { detail } : {}),
        allowInvestigation: !investigation && !!input.open.length && opportunity.kind !== "nextStep",
      }));
  if (Buffer.byteLength(body) > 32000) return "failed" as const;
  if (!input.current()) return null;
  const estimate = estimateMicros(choice, body, investigation);
  if (saved.processed.some((entry) => entry.hash === key)) return null;
  if (!saved.providerKey) return null;
  const issue = store.budgetIssue(saved, store.account(saved.providerKey, host.now()), estimate);
  if (issue) return issue;
  let reservation: ReturnType<typeof store.reserve> | "reserve" | undefined;
  const start = () => {
    if (reservation !== undefined || !input.current()) return null;
    const latest = model.describe(input.agent);
    if (!latest || latest.model !== choice.model) return null;
    reservation = reserveBlocksReview(latest.remainingPercent, saved.settings.reservePercent)
      ? "reserve"
      : store.reserve(memberId, host.now(), choice.selection, key, estimate, investigation);
    return reservation && typeof reservation !== "string" ? reservation.id : null;
  };
  const response = yield* Effect.result(
    assistance
      .generate(memberId, task.initial.revision, choice.selection, model, {
        agent: input.agent,
        model: choice.model,
        start,
        investigation,
        prompt: body,
        current: input.current,
      })
      .pipe(
        Effect.flatMap((answer) => decodeAssistanceReview(answer, pair?.quotes ?? null)),
        Effect.ensuring(
          Effect.sync(() => {
            if (reservation && typeof reservation !== "string") assistance.settle(reservation, model);
          }),
        ),
      ),
  );
  if (reservation === undefined) {
    if (!input.current()) return null;
    return options.spare(input.agent.id) ? ("provider" as const) : ("capacity" as const);
  }
  if (!reservation || typeof reservation === "string") return reservation;
  return Result.isSuccess(response) ? response.success : ("failed" as const);
});

export const discoverAssistance = Effect.fn("Assistance.discover")(function* (assistance: Assistance, task: Discovery) {
  const { host, store, options } = assistance;
  const { memberId, initial, input, current, mail, consume } = task;
  const { agent } = input;
  assistance.reconcileUsage(memberId);
  const saved = assistance.current(memberId, initial);
  if (!saved || saved.settings.agentId !== agent.id) return;
  const now = host.now();
  const choice = options.assistance && assistanceChoice(agent, options.assistance);
  const defer = (issue: AssistanceIssue) => {
    const latest = current();
    if (!latest) return;
    const record = assistance.current(memberId, latest);
    if (!record || record.settings.selection !== saved.settings.selection) return;
    const retryAt =
      issue === "limit" || issue === "usage"
        ? issue === "usage" && record.unsettled.length
          ? iso(Math.min(Date.parse(resetAt(record.usage)), host.now() + 15 * MINUTE))
          : resetAt(record.usage)
        : iso(host.now() + (issue === "capacity" ? MINUTE : issue === "reserve" ? 5 * MINUTE : HOUR));
    const pending = latest.pending.map((signal) =>
      task.keys.has(signalKey(signal)) ? { ...signal, retryAt } : signal,
    );
    store.write(memberId, { ...record, issue });
    host.save(memberId, { ...latest, pending, reviewAt: reviewSchedule(pending, iso(host.now())).next }, false);
  };
  if (!choice || choice.selection !== saved.settings.selection) return defer("model");
  const local = localChanges(assistance, task, saved);
  const known = new Set(initial.pending.map(signalKey));
  const opportunity = local.opportunity;
  const original = opportunity?.plan?.messageId;
  const updatedChat = (state: FollowUpState) => {
    if (mail) return false;
    const ids = state.pending
      .filter((signal) => signal.agentId === agent.id && !signal.mail && !known.has(signalKey(signal)))
      .map((signal) => signal.messageId);
    if (!ids.length) return false;
    if (opportunity?.kind !== "nextStep") return true;
    const messages = assistance.texts(memberId, agent.id, ids);
    return ids.some((id) => {
      const text = messages.get(id);
      return (
        !text ||
        text.length > 1800 ||
        supersedes(text) ||
        local.sources.some((source) => source.truncated || !separateReferences(source.text, text)) ||
        local.open.some((item) => !separateReferences(item.evidence, text))
      );
    });
  };
  const fresh = () => {
    const state = current();
    const recipient = options.agent(agent.id);
    if (
      !state ||
      !recipient ||
      (original &&
        fingerprint(assistance.texts(memberId, agent.id, [original]).get(original)) !== opportunity?.planHash) ||
      !options.assistance ||
      assistanceChoice(recipient, options.assistance)?.selection !== choice.selection ||
      updatedChat(state) ||
      local.open.some(
        (item) =>
          !state.items.some(
            (entry) =>
              entry.item.id === item.id && entry.item.updatedAt === item.updatedAt && entry.item.state === "open",
          ),
      )
    )
      return null;
    const record = assistance.current(memberId, state);
    return record?.settings.selection === choice.selection ? { state, record } : null;
  };
  const reviewed: ReviewInput = { ...input, sources: local.sources, open: local.open, current: () => !!fresh() };
  let result: AssistanceReview | null = null;
  let issue: AssistanceIssue | null = null;
  const conflict = opportunity?.conflict;
  const work = fingerprint(
    "review",
    choice.selection,
    local.versions,
    local.open.map((item) => [item.id, item.updatedAt]),
    conflict ? [conflict.previous.fact.hash, conflict.current.fact.id] : opportunity?.earlier,
  );
  const unrelated = conflict && local.sources.some(({ signal }) => !conflictSource(conflict, signal.messageId));
  const mailReview = mail && input.sources[0]?.signal.mailReview;
  const mailKey = mail && fingerprint(work, mailVersion(mail, options.redact), input.settings);
  if (opportunity && (opportunity.kind === "nextStep" || unrelated || !saved.stopped.includes(opportunity.kind))) {
    const request = { ...task, input: reviewed };
    let answer = mailReview
      ? mailReview.key === mailKey
        ? yield* decodeAssistanceReview(mailReview.answer, null).pipe(Effect.orElseSucceed(() => null))
        : null
      : yield* runReview(assistance, request, saved, opportunity, choice, work);
    if (answer && typeof answer !== "string" && answer.need) {
      const active = fresh()?.record;
      const excerpt =
        opportunity.kind !== "nextStep" &&
        active &&
        !active.stopped.includes(opportunity.kind) &&
        missingExcerpt(assistance, request, answer.need);
      const refreshed = options.assistance && assistanceChoice(agent, options.assistance);
      answer =
        excerpt && refreshed?.selection === choice.selection
          ? yield* runReview(
              assistance,
              request,
              active,
              opportunity,
              refreshed,
              fingerprint("investigation", work),
              excerpt,
            )
          : null;
      if (answer && typeof answer !== "string" && answer.need) answer = null;
      if (typeof answer === "string" && answer !== "failed") {
        issue = answer;
        answer = null;
      }
    }
    if (answer === "failed") issue = "provider";
    else if (typeof answer === "string") return defer(answer);
    else result = answer;
  }
  if (mail && mailKey && !mailReview && (result?.offer || result?.items.length) && options.sources && fresh()) {
    const ref = input.sources[0]?.signal.mail;
    if (!ref) return;
    const confirmed = yield* Effect.result(options.sources.readMail(ref, true));
    if (Result.isFailure(confirmed)) {
      const latest = fresh();
      if (!latest) return;
      const answer = JSON.stringify(result, (_, value: unknown) =>
        typeof value === "string" ? options.redact(value) : value,
      );
      const delayed = deferSignals(latest.state, task.keys, host.now(), "mail");
      const pending = delayed.pending.map((signal) =>
        task.keys.has(signalKey(signal)) ? { ...signal, mailReview: { key: mailKey, answer } } : signal,
      );
      store.transaction(() => {
        store.write(memberId, { ...latest.record, issue: "mail" });
        host.save(memberId, { ...delayed, pending }, false);
      });
      return;
    }
    if (
      confirmed.success.kind !== "pending" ||
      mailVersion(confirmed.success, options.redact) !== mailVersion(mail, options.redact)
    )
      result = null;
  }
  const done = fresh();
  if (!done) {
    const latest = current();
    if (latest)
      host.save(memberId, { ...latest, reviewAt: latest.pending.length ? iso(host.now() + MINUTE) : null }, false);
    return;
  }
  const { record } = done;
  let state = done.state;
  if (result && (!mail || opportunity?.replyOwed)) {
    const changes = resolveReviewIds(reviewed, result);
    const currentFinding = (finding: { source: number }) =>
      !supersededSource(reviewed.sources, finding.source) &&
      reviewed.sources[finding.source]?.signal.messageId !== opportunity?.conflict?.current.fact.id &&
      reviewed.sources[finding.source]?.signal.messageId !== opportunity?.conflict?.previous.fact.id;
    const safe = {
      items: changes.items.filter(
        (finding) =>
          (!local.ambiguous || !finding.replaces) &&
          currentFinding(finding) &&
          (!mail || safeOfferText([finding.title, finding.reason, finding.draft].join("\n"))),
      ),
      resolved: local.ambiguous ? [] : changes.resolved.filter(currentFinding),
    };
    state = { ...state, items: mergeReview(reviewed, safe, state, host.now(), options.redact) };
  }
  let offer =
    result?.offer && opportunity && !local.ambiguous
      ? supportedOffer(result.offer, opportunity, reviewed, state, record, host.now(), options.redact)
      : null;
  if (offer && mail) {
    offer = {
      ...offer,
      sources: offer.sources.map((row) => (row.messageId ? row : { ...row, hash: mailVersion(mail, options.redact) })),
    };
  }
  const useful = !!offer || state.items !== done.state.items;
  const offers = record.offers.filter(
    (row) => !local.withdrawn.has(row.id) && (!offer?.plan || row.plan?.id !== offer.plan.id),
  );
  const count = (value: number) => (!opportunity ? value : useful ? 0 : Math.min(3, value + 1));
  const next = remember(
    {
      ...record,
      issue,
      lastCheckedAt: iso(host.now()),
      facts: offer && conflict ? confirmedPlans(local.facts, conflict) : local.facts,
      offers: offer ? [offer, ...offers].slice(0, 20) : offers,
      quietChat: mail ? record.quietChat : count(record.quietChat),
      quietMail: mail ? count(record.quietMail) : record.quietMail,
    },
    now,
    [
      ...local.versions,
      ...(offer ? [offer.id] : []),
      ...(offer && opportunity?.plan ? [planDecisionKey(opportunity.plan)] : []),
    ],
  );
  store.transaction(() => {
    store.write(memberId, next);
    host.save(memberId, consume(state), false);
  });
});
