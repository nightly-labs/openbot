import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/messaging";

export const messages = {
  "status.messaging.working": "Mee bezig…",
  "status.messaging.queued": "Even wachten tot een eerder verzoek klaar is. Het antwoord komt hier.",
  "status.messaging.busy": "Er wachten te veel verzoeken. Probeer het later opnieuw.",
  "status.messaging.requestRefused":
    "Een bericht van {name} heeft de agent niet bereikt, omdat er te veel verzoeken wachtten. Stuur het opnieuw als de agent vrij is.",
  "status.messaging.failed": "OpenBot kon dit verzoek niet afronden. De OpenBot-host heeft de details.",
  "status.messaging.stalled":
    "De agent liet lange tijd geen voortgang zien, dus OpenBot heeft dit verzoek beëindigd. Stuur het bericht opnieuw.",
  "status.messaging.noAnswer": "OpenBot is klaar zonder geschreven antwoord.",
  "status.messaging.answerNotPosted":
    "De agent is klaar, maar OpenBot kon niet bevestigen dat het antwoord hier is geplaatst. Zie je het niet, stuur je bericht dan opnieuw.",
  "status.messaging.answerNotConfirmed":
    "OpenBot kon niet bevestigen dat dit antwoord is geplaatst, dus de persoon heeft het misschien niet gekregen.",
  "status.messaging.noAgent": "Er kan hier nog geen agent antwoorden. Voeg de Slack-orchestrator toe in OpenBot.",
  "status.messaging.delegated": "Een teamgenoot is ermee bezig. Het antwoord komt hier.",
  "status.messaging.delegatedBehindOtherWork":
    "Een teamgenoot begint eraan zodra het huidige werk klaar is. Het antwoord komt hier.",
  "status.messaging.delegatedTo": "Teamgenoot {agent} is ermee bezig. Het antwoord komt hier.",
  "status.messaging.delegatedToBusy":
    "Teamgenoot {agent} begint eraan zodra het huidige werk klaar is. Het antwoord komt hier.",
  "status.messaging.stopped": "Gestopt.",
  "status.messaging.stop": "Stop",
  "status.messaging.approvalTitle": "OpenBot vraagt om goedkeuring om door te gaan.",
  "status.messaging.approvalTitleTeammate": "Teamgenoot {agent} vraagt om goedkeuring om door te gaan.",
  "status.messaging.approvalCommand": "Een opdracht uitvoeren",
  "status.messaging.approvalFileChange": "Bestanden wijzigen",
  "status.messaging.approvalPermissions": "Meer machtigingen krijgen",
  "status.messaging.approve": "Goedkeuren",
  "status.messaging.deny": "Weigeren",
  "status.messaging.approvedBy": "Goedgekeurd door {user}.",
  "status.messaging.deniedBy": "Geweigerd door {user}.",
  "status.messaging.answeredOnHost": "Beantwoord op de OpenBot-host.",
  "status.messaging.requestInactive": "Dit verzoek is niet meer actief.",
  "status.messaging.onlyRequester": "Alleen {user} kan dit doen. De OpenBot-host kan ook antwoorden.",
  "status.messaging.hostOnly": "Alleen de OpenBot-host kan dit verzoek beantwoorden.",
  "status.messaging.filesSkipped": "Sommige bestanden zijn niet verstuurd: {names}.",
  "status.messaging.orchestratorName": "Slack-orchestrator",
  "status.messaging.orchestratorTitle": "Antwoordt in Slack en vraagt het team",
  "status.messaging.discordNoAgent":
    "Er kan hier nog geen agent antwoorden. Voeg de Discord-orchestrator toe in OpenBot.",
  "status.messaging.discordOrchestratorName": "Discord-orchestrator",
  "status.messaging.discordOrchestratorTitle": "Antwoordt in Discord en vraagt het team",
  "status.messaging.integrationsSection": "Integraties",
  "status.messaging.signInReceived": "OpenBot heeft de Slack-installatie ontvangen. Je kunt dit tabblad sluiten.",
  "status.messaging.signInUnknown": "OpenBot heeft deze Slack-installatie niet gestart. Start hem opnieuw in OpenBot.",
  "status.messaging.telegramNoAgent":
    "Er kan hier nog geen agent antwoorden. Open in OpenBot Marktplaats > Apps > Telegram en klik op Agent toevoegen.",
  "status.messaging.telegramLinked":
    "OpenBot is verbonden met deze chat. Noem {bot} of reageer op een bericht van OpenBot om de agents iets te vragen.",
  "status.messaging.telegramNotLinked":
    "OpenBot is niet verbonden met deze chat. Open de OpenBot-app, ga naar Marktplaats → Apps → Telegram en kies 'Toevoegen aan een groep' of 'Open een directe chat' om te verbinden.",
  "status.messaging.telegramLinkTaken":
    "Een ander OpenBot-account is verbonden met deze chat. Om hem met jouw OpenBot te verbinden, verbreek je eerst de verbinding in het andere account: Marktplaats → Apps → Telegram → 'Verbreken'.",
  "status.messaging.telegramLinkLimit":
    "Deze OpenBot-server heeft het maximale aantal Telegram-chats. Om deze chat te verbinden, verbreek je in OpenBot de verbinding met een andere chat: Marktplaats → Apps → Telegram.",
  "status.messaging.telegramLinkExpired":
    "Deze link is verlopen of al gebruikt. Ga in OpenBot naar Marktplaats → Apps → Telegram en kies opnieuw 'Open een directe chat' of 'Toevoegen aan een groep'.",
  "status.messaging.telegramLinkFailed":
    "OpenBot kon deze chat niet verbinden. Wacht een paar minuten. Ga dan in OpenBot naar Marktplaats → Apps → Telegram en kies opnieuw 'Toevoegen aan een groep' of 'Open een directe chat'.",
  "status.messaging.telegramLinkRefusedGroup":
    "OpenBot kon deze groep niet verbinden. Mogelijke oorzaken: de link is verlopen, de OpenBot-server heeft het maximale aantal chats, of een ander OpenBot-account is verbonden met deze groep. Ga in OpenBot naar Marktplaats → Apps → Telegram en kies opnieuw 'Toevoegen aan een groep'.",
  "status.messaging.telegramOrchestratorName": "Telegram-orchestrator",
  "status.messaging.telegramOrchestratorTitle": "Antwoordt in Telegram en vraagt het team",
  "status.messaging.whatsappNoAgent":
    "Er kan hier nog geen agent antwoorden. Voeg de WhatsApp-orchestrator toe in OpenBot.",
  "status.messaging.whatsappApprovalMenu": "Antwoord 1 om goed te keuren of 2 om te weigeren.",
  "status.messaging.whatsappStopMenu": "Antwoord “stop” om te stoppen.",
  "status.messaging.whatsappPairingCode":
    "Dit nummer antwoordt alleen mensen die de eigenaar heeft toegestaan. Geef de eigenaar deze code: {code}",
  "status.messaging.whatsappPairingApproved": "Je kunt nu verzoeken naar dit nummer sturen.",
  "status.messaging.whatsappOwnChat": "Bericht aan jezelf",
  "status.messaging.whatsappWelcomeOwn":
    "👋 *OpenBot is verbonden*\n\nSchrijf hier om je agents iets te vragen. De WhatsApp Orchestrator antwoordt, of geeft het werk aan de juiste agent.\n\nStuur *stop* om een verzoek te stoppen.",
  "status.messaging.whatsappWelcomeDedicated":
    "👋 *OpenBot is verbonden*\n\nDe mensen die je in OpenBot toestaat, kunnen nu naar dit nummer schrijven. Een nieuw persoon krijgt een code: keur die goed in OpenBot onder Verzoeken.\n\nStuur *stop* om een verzoek te stoppen.",
  "status.messaging.whatsappOtherOpenBot":
    "Er is nog een OpenBot aan dit WhatsApp-nummer gekoppeld, dus je kunt twee antwoorden krijgen. Open om dit op te lossen Gekoppelde apparaten in WhatsApp op je telefoon en log uit bij de OpenBot die je niet gebruikt.",
  "status.messaging.whatsappPaused":
    "OpenBot antwoordt hier 10 minuten niet: er kwamen te veel berichten in korte tijd. Als er nog een OpenBot aan dit nummer is gekoppeld, open dan Gekoppelde apparaten in WhatsApp op je telefoon en log uit bij de OpenBot die je niet gebruikt.",
  "status.messaging.whatsappNotDelivered":
    "WhatsApp heeft dit antwoord niet geaccepteerd, dus de persoon heeft het niet ontvangen.",
  "status.messaging.whatsappPartlyDelivered":
    "WhatsApp heeft dit antwoord niet volledig geaccepteerd, dus de persoon heeft maar een deel ontvangen.",
  "status.messaging.whatsappOrchestratorName": "WhatsApp-orchestrator",
  "status.messaging.whatsappOrchestratorTitle": "Antwoordt in WhatsApp en vraagt het team",
} as const satisfies PartialTranslation<typeof source>;
