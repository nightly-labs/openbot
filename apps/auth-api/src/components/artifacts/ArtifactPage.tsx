import { AppLogo } from "@openbot/brand";
import { Link } from "@tanstack/solid-router";
import { Show } from "solid-js";
import type { HostedArtifact } from "../../lib/hosted-artifact";
import type { ArtifactPageText } from "../transactional/page-text";
import { TransactionalPage } from "../transactional/TransactionalPage";
import { ButtonLink } from "../ui/button";

const ARTIFACT_SANDBOX =
  "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-downloads";

type ActiveArtifact = Extract<HostedArtifact, { state: "active" }>;

export interface ArtifactPageProps {
  artifact: HostedArtifact;
  lang: string;
  text: ArtifactPageText;
}

export function ArtifactPage(props: ArtifactPageProps) {
  const active = () => (props.artifact.state === "active" ? props.artifact : undefined);
  return (
    <Show
      when={active()}
      fallback={<ArtifactUnavailable gone={props.artifact.state === "gone"} lang={props.lang} text={props.text} />}
    >
      {(artifact) => <ArtifactFrame artifact={artifact()} lang={props.lang} text={props.text} />}
    </Show>
  );
}

function ArtifactFrame(props: { artifact: ActiveArtifact; lang: string; text: ArtifactPageText }) {
  return (
    <div class="artifact-page" lang={props.lang}>
      <header class="artifact-bar">
        <Link class="artifact-bar-home" to="/" aria-label={props.text.home}>
          <AppLogo variant="production" class="artifact-bar-logo" />
        </Link>
        <span class="artifact-bar-divider" aria-hidden="true" />
        <div class="artifact-bar-heading">
          <h1 class="artifact-bar-title">{props.text.title}</h1>
        </div>
        <div class="artifact-bar-actions">
          <a class="artifact-bar-link" href={props.artifact.url} target="_blank" rel="noopener noreferrer">
            {props.text.openInNewTab}
          </a>
          <Link class="artifact-bar-link artifact-bar-brand" to="/">
            {props.text.madeWith}
          </Link>
        </div>
      </header>
      <iframe
        class="artifact-frame"
        src={props.artifact.url}
        title={props.text.title}
        sandbox={ARTIFACT_SANDBOX}
        referrerpolicy="no-referrer"
      />
    </div>
  );
}

function ArtifactUnavailable(props: { gone: boolean; lang: string; text: ArtifactPageText }) {
  return (
    <TransactionalPage titleId="artifact-unavailable-title" lang={props.lang}>
      <h1 id="artifact-unavailable-title">{props.text.unavailableTitle}</h1>
      <p class="join-card-copy">{props.gone ? props.text.goneBody : props.text.missingBody}</p>
      <div class="join-card-actions join-card-actions-single">
        <ButtonLink to="/" variant="primary" size="lg" icon="open">
          {props.text.home}
        </ButtonLink>
      </div>
    </TransactionalPage>
  );
}
