import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "Download gestopt. Probeer het opnieuw.",
  "status.provider.downloadFailed": "Download mislukt. Probeer het opnieuw.",
  "status.provider.updateWaiting": "De update start als de huidige beurt klaar is.",
  "status.provider.confirmContinue": "Doorgaan",
  "status.provider.confirmCancel": "Annuleren",
  "status.provider.retryUnreachable":
    "{provider} kan geen verbinding maken met zijn server. Poging {attempt} van {maxAttempts}.",
  "status.provider.retryServerError":
    "De server van {provider} is bezet of heeft een fout. Poging {attempt} van {maxAttempts}.",
  "status.provider.retryUnreachableAgain":
    "{provider} kan geen verbinding maken met zijn server en probeert het opnieuw.",
  "status.provider.retryServerErrorAgain":
    "De server van {provider} is bezet of heeft een fout. {provider} probeert het opnieuw.",
  "status.provider.retryEmptyAnswer":
    "Het model stuurde {provider} een leeg antwoord. Poging {attempt} van {maxAttempts}.",
  "status.provider.retryEmptyAnswerAgain":
    "Het model stuurde {provider} een leeg antwoord. {provider} probeert het opnieuw.",
  "status.provider.modelRetryUnreachable":
    "{provider} kan geen verbinding maken met de modelaanbieder. Nieuwe poging: {attempt}.",
  "status.provider.modelRetryServerError":
    "De modelaanbieder is bezet of heeft een fout. {provider} probeert het opnieuw: poging {attempt}.",
  "status.provider.modelRetryOutOfMemory":
    "De modelserver heeft niet genoeg geheugen voor deze chat. {provider} probeert het opnieuw: poging {attempt}. Een nieuwe chat heeft minder geheugen nodig.",
  "status.provider.modelRetryRateLimited":
    "De modelaanbieder beperkt het aantal verzoeken. {provider} probeert het opnieuw: poging {attempt}.",
  "status.provider.endpointRetryNotFound":
    "OpenBot kan {host}, het adres van “{provider}”, niet vinden. Nieuwe poging: {attempt}.",
  "status.provider.endpointRetryRefused":
    "“{provider}” op {host} accepteert de verbinding niet. OpenBot probeert het opnieuw: poging {attempt}.",
  "status.provider.endpointRetryCertificate":
    "Het beveiligingscertificaat van “{provider}” op {host} wordt niet vertrouwd. OpenBot probeert het opnieuw: poging {attempt}.",
  "status.provider.endpointRetryUnreachable":
    "OpenBot kan geen verbinding maken met “{provider}” op {host}. Nieuwe poging: {attempt}.",
  "status.provider.modelRetryRecovered": "De modelaanbieder antwoordt weer.",
  "status.provider.modelAttemptRetried": "Het model stopte voordat het klaar was. {provider} probeerde het opnieuw.",
  "status.provider.retryRecovered": "{provider} krijgt weer antwoorden van zijn server.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude antwoordde op de standaardsnelheid. Met een Claude-abonnement gebruikt de snelle modus gebruikstegoed. Schakel het in je Claude-account in.",
  "status.provider.claudeFastModeNotOnPlan":
    "Claude antwoordde op de standaardsnelheid. Je Claude-abonnement bevat de snelle modus niet.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude antwoordde op de standaardsnelheid. De snelle modus werkt alleen met een Anthropic-API-sleutel of een Claude-abonnement, niet met Bedrock, Vertex, Foundry of een gateway.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude antwoordde op de standaardsnelheid. Dit model kan de snelle modus niet gebruiken in je account.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude antwoordde op de standaardsnelheid. De snelle modus is uitgeschakeld in de instellingen van Claude Code of door je organisatie.",
  "status.provider.claudeFastModeUnavailable":
    "Claude antwoordde op de standaardsnelheid. Claude Code kon de snelle modus niet gebruiken voor deze beurt.",
  "status.provider.claudeOwnApiKey":
    "Claude Code is ingesteld om een Anthropic API-sleutel te gebruiken. Anthropic rekent elke aanvraag af op het API-tegoed van de sleutel, niet op je Claude-abonnement. Verwijder de sleutel uit de Claude Code-instellingen of de omgevingsvariabelen om je abonnement te gebruiken, en start OpenBot daarna opnieuw.",
  "status.provider.accountRemovesAfterTurn":
    "OpenBot verwijdert dit account als de lopende beurten eindigen. De agents gebruiken dan andere accounts.",
} as const satisfies PartialTranslation<typeof source>;
