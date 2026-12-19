import {
  CREDIT_MEDIA_KINDS,
  type CreditMediaGenerationKind,
  type CreditMediaModel,
  type CreditMediaPrice,
  creditMediaPrice,
} from "@openbot/contracts/credit-media";
import { creditModelMakerNamed } from "@openbot/contracts/credits";
import { CreditIcon } from "@openbot/ui/features/credits/CreditIcon";
import { MakerLogo } from "@openbot/ui/features/credits/MakerLogo";
import { ChevronDown, CreditCard, Gift, Search } from "@openbot/ui/icons";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { landingAnalytics } from "../../lib/analytics";
import { CREDITS_ROUTE } from "../../lib/credits-page";
import { matchesMarketplaceQuery } from "../../lib/marketplace-routes";
import { LandingFooter } from "../landing/LandingFooter";
import { SiteHeader } from "../landing/SiteHeader";
import { CREDITS_AMOUNT_SLOT, CREDITS_QUERY_SLOT, type CreditsPageText } from "./credits-page-text";
import "./CreditsPage.css";

type CreditsFilter = "all" | CreditMediaGenerationKind | "welcome";

interface CreditsPriceProps {
  text: CreditsPageText;
  format: (value: number) => string;
}

function resolutionRank(resolution: string): number {
  const value = Number.parseFloat(resolution);
  if (!Number.isFinite(value)) return Number.MAX_SAFE_INTEGER;
  return resolution.endsWith("K") ? value * 1000 : value;
}

function priceColumns(models: readonly CreditMediaModel[]): (string | null)[] {
  const resolutions = [...new Set(models.flatMap((model) => model.resolutions))].sort(
    (left, right) => resolutionRank(left) - resolutionRank(right),
  );
  return models.some((model) => model.resolutions.length === 0) ? [null, ...resolutions] : resolutions;
}

function cellPrice(model: CreditMediaModel, column: string | null): CreditMediaPrice | null {
  if (column === null) return model.resolutions.length === 0 ? creditMediaPrice(model, null) : null;
  return model.resolutions.includes(column) ? creditMediaPrice(model, column) : null;
}

function priceUnit(kind: CreditMediaGenerationKind, price: CreditMediaPrice, text: CreditsPageText): string {
  if (price.unit === "second") return text.perSecond;
  return kind === "image" ? text.perImage : text.perGeneration;
}

function CreditsGuide(props: { text: CreditsPageText }) {
  return (
    <details class="credits-guide">
      <summary>
        {props.text.details}
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div class="credits-guide-body">
        <section>
          <h2>
            <Gift size={18} aria-hidden="true" />
            {props.text.welcome}
          </h2>
          <p>{props.text.welcomeBody}</p>
        </section>
        <section>
          <h2>
            <CreditCard size={18} aria-hidden="true" />
            {props.text.license}
          </h2>
          <p>{props.text.licenseBody}</p>
        </section>
        <section>
          <h2>
            <MakerLogo maker="google" />
            {props.text.googleApps}
          </h2>
          <p>{props.text.googleAppsBody}</p>
        </section>
      </div>
    </details>
  );
}

function CreditsModelIdentity(props: { model: CreditMediaModel; text: CreditsPageText }) {
  return (
    <div class="credits-model">
      <span class="credits-logo" aria-hidden="true">
        <Show when={creditModelMakerNamed(props.model.maker)} fallback={props.model.maker.slice(0, 1)}>
          {(maker) => <MakerLogo maker={maker()} />}
        </Show>
      </span>
      <div class="credits-model-body">
        <span class="credits-model-name">{props.model.name}</span>
        <span class="credits-model-maker">
          {props.model.maker}
          <Show when={props.model.variant}>{(variant) => <span class="credits-model-variant">{variant()}</span>}</Show>
          <Show when={props.model.welcome}>
            <span class="credits-model-welcome" title={props.text.welcome}>
              <Gift size={15} aria-hidden="true" />
              <span class="landing-visually-hidden">{props.text.welcome}</span>
            </span>
          </Show>
        </span>
      </div>
    </div>
  );
}

function CreditsPriceCell(
  props: CreditsPriceProps & { model: CreditMediaModel; column: string | null; showUnit: boolean },
) {
  const price = createMemo(() => cellPrice(props.model, props.column));
  return (
    <td class="credits-cell" data-available={price() ? "" : undefined}>
      <Show
        when={price()}
        fallback={
          <>
            <span class="credits-cell-none" aria-hidden="true">
              –
            </span>
            <span class="landing-visually-hidden">{props.text.notAvailable}</span>
          </>
        }
      >
        {(available) => (
          <>
            <span class="credits-cell-resolution" aria-hidden="true">
              {props.column ?? props.text.oneSize}
            </span>
            <span class="credits-cell-amount">
              <CreditIcon />
              {props.format(available().credits)}
              <span class="landing-visually-hidden">{props.text.credits}</span>
            </span>
            <Show when={props.showUnit}>
              <span class="credits-cell-unit">{priceUnit(props.model.kind, available(), props.text)}</span>
            </Show>
            <Show when={props.model.audio && available().silentCredits}>
              {(silent) => (
                <span class="credits-cell-silent">
                  {props.text.withoutSound.replace(CREDITS_AMOUNT_SLOT, props.format(silent()))}
                </span>
              )}
            </Show>
          </>
        )}
      </Show>
    </td>
  );
}

function CreditsSection(
  props: CreditsPriceProps & { kind: CreditMediaGenerationKind; models: readonly CreditMediaModel[] },
) {
  const titleId = `credits-${props.kind}-title`;
  const columns = createMemo(() => priceColumns(props.models));
  const unit = createMemo(() => {
    const prices = props.models.flatMap((model) => model.prices);
    const first = prices[0];
    return first && prices.every((price) => price.unit === first.unit)
      ? priceUnit(props.kind, first, props.text)
      : null;
  });
  const showCellUnit = () => unit() === null;
  return (
    <section class="credits-section" aria-labelledby={titleId}>
      <header class="credits-section-header">
        <div class="credits-section-title">
          <h2 id={titleId}>{props.text[props.kind]}</h2>
          <span class="credits-section-count">{props.format(props.models.length)}</span>
        </div>
        <span class="credits-section-unit" id={`${titleId}-unit`}>
          {unit()}
        </span>
      </header>
      <div class="credits-table-scroll">
        <table class="credits-table" aria-labelledby={`${titleId} ${titleId}-unit`}>
          <thead>
            <tr>
              <th scope="col" class="credits-table-model">
                {props.text.model}
              </th>
              <For each={columns()}>{(column) => <th scope="col">{column ?? props.text.oneSize}</th>}</For>
            </tr>
          </thead>
          <tbody>
            <For each={props.models}>
              {(model) => (
                <tr>
                  <th scope="row" class="credits-table-model">
                    <CreditsModelIdentity model={model} text={props.text} />
                  </th>
                  <For each={columns()}>
                    {(column) => (
                      <CreditsPriceCell
                        model={model}
                        column={column}
                        text={props.text}
                        format={props.format}
                        showUnit={showCellUnit()}
                      />
                    )}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
    </section>
  );
}

function modelMatches(model: CreditMediaModel, query: string, text: CreditsPageText): boolean {
  return matchesMarketplaceQuery(
    query,
    model.name,
    model.maker,
    text[model.kind],
    model.variant ?? "",
    ...model.resolutions,
  );
}

function includesModel(filter: CreditsFilter, model: CreditMediaModel): boolean {
  if (filter === "welcome") return model.welcome === true;
  return filter === "all" || model.kind === filter;
}

function CreditsCatalog(props: CreditsPriceProps & { catalog: readonly CreditMediaModel[] }) {
  const [query, setQuery] = createSignal("");
  const [filter, setFilter] = createSignal<CreditsFilter>("all");
  const matches = createMemo(() => props.catalog.filter((model) => modelMatches(model, query(), props.text)));
  const countFor = (value: CreditsFilter) => matches().filter((model) => includesModel(value, model)).length;
  const sections = createMemo(() =>
    CREDIT_MEDIA_KINDS.map((kind) => ({
      kind,
      models: matches().filter((model) => model.kind === kind && includesModel(filter(), model)),
    })).filter((section) => section.models.length > 0),
  );
  const filters = createMemo(() => {
    const values: CreditsFilter[] = ["all", ...CREDIT_MEDIA_KINDS, "welcome"];
    return values.filter((value) => props.catalog.some((model) => includesModel(value, model)));
  });
  return (
    <>
      <div class="credits-toolbar">
        <div class="marketplace-site-search credits-search">
          <Search class="marketplace-site-search-icon" aria-hidden="true" />
          <input
            class="marketplace-site-search-input"
            type="search"
            value={query()}
            placeholder={props.text.search}
            aria-label={props.text.search}
            onInput={(event) => setQuery(event.currentTarget.value)}
          />
        </div>
        <fieldset class="plugin-filters credits-filters">
          <legend class="landing-visually-hidden">{props.text.categories}</legend>
          <For each={filters()}>
            {(value) => (
              <button
                type="button"
                class="plugin-tag-button credits-filter"
                aria-pressed={`${filter() === value}`}
                onClick={() => setFilter(value)}
              >
                <Show when={value === "welcome"}>
                  <Gift size={16} aria-hidden="true" />
                </Show>
                {props.text[value]}
                <span class="credits-filter-count">{props.format(countFor(value))}</span>
              </button>
            )}
          </For>
        </fieldset>
      </div>
      <Show
        when={sections().length > 0}
        fallback={
          <p class="credits-empty" role="status">
            {props.text.empty.replace(CREDITS_QUERY_SLOT, () => query().trim())}
          </p>
        }
      >
        <div class="credits-sections">
          <For each={sections()}>
            {(section) => (
              <CreditsSection kind={section.kind} models={section.models} text={props.text} format={props.format} />
            )}
          </For>
        </div>
      </Show>
    </>
  );
}

export function CreditsPage(props: { text: CreditsPageText; lang: string; catalog: readonly CreditMediaModel[] }) {
  onSettled(() => landingAnalytics.start(document, window.location.hostname, CREDITS_ROUTE));
  const numberFormat = createMemo(() => new Intl.NumberFormat(props.lang));
  const format = (value: number) => numberFormat().format(value);
  return (
    <div class="landing-page credits-page" lang={props.lang}>
      <SiteHeader page="content" />
      <main class="credits-main">
        <header class="compare-index-hero">
          <div class="landing-hero-grid" aria-hidden="true" />
          <h1 class="compare-index-title">{props.text.heading}</h1>
          <p class="compare-index-description">{props.text.intro}</p>
        </header>
        <CreditsGuide text={props.text} />
        <Show
          when={props.catalog.length > 0}
          fallback={
            <p class="credits-empty">
              {props.text.unavailable} <a href={CREDITS_ROUTE}>{props.text.reload}</a>
            </p>
          }
        >
          <CreditsCatalog catalog={props.catalog} text={props.text} format={format} />
        </Show>
      </main>
      <LandingFooter />
    </div>
  );
}
