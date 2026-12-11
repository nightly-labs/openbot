import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/messaging";

export const messages = {
  "status.messaging.working": "En cours…",
  "status.messaging.queued": "En attente de la fin d’une demande précédente. La réponse arrivera ici.",
  "status.messaging.busy": "Trop de demandes sont en attente. Réessayez plus tard.",
  "status.messaging.requestRefused":
    "Un message de {name} n’a pas atteint l’agent, car trop de demandes étaient en attente. Renvoyez-le quand l’agent sera libre.",
  "status.messaging.failed": "OpenBot n’a pas pu terminer cette demande. L’hôte OpenBot dispose des détails.",
  "status.messaging.noAnswer": "OpenBot a terminé sans réponse écrite.",
  "status.messaging.noAgent": "Aucun agent ne peut encore répondre ici. Ajoutez l’Orchestrateur Slack dans OpenBot.",
  "status.messaging.delegated": "Un coéquipier s’en occupe. La réponse arrivera ici.",
  "status.messaging.delegatedBehindOtherWork":
    "Un coéquipier s’en occupera dès qu’il aura fini sa tâche en cours. La réponse arrivera ici.",
  "status.messaging.delegatedTo": "Le coéquipier {agent} s’en occupe. La réponse arrivera ici.",
  "status.messaging.delegatedToBusy":
    "Le coéquipier {agent} s’en occupera dès la fin de sa tâche en cours. La réponse arrivera ici.",
  "status.messaging.stopped": "Arrêté.",
  "status.messaging.stop": "Arrêter",
  "status.messaging.approvalTitle": "OpenBot demande une approbation pour continuer.",
  "status.messaging.approvalTitleTeammate": "Le coéquipier {agent} demande une approbation pour continuer.",
  "status.messaging.approvalCommand": "Exécuter une commande",
  "status.messaging.approvalFileChange": "Modifier des fichiers",
  "status.messaging.approvalPermissions": "Obtenir plus d’autorisations",
  "status.messaging.approve": "Approuver",
  "status.messaging.deny": "Refuser",
  "status.messaging.approvedBy": "Approuvé par {user}.",
  "status.messaging.deniedBy": "Refusé par {user}.",
  "status.messaging.answeredOnHost": "Réponse donnée sur l’hôte OpenBot.",
  "status.messaging.requestInactive": "Cette demande n’est plus active.",
  "status.messaging.onlyRequester": "Seul {user} peut faire cela. L’hôte OpenBot peut aussi répondre.",
  "status.messaging.hostOnly": "Seul l’hôte OpenBot peut répondre à cette demande.",
  "status.messaging.filesSkipped": "Certains fichiers n’ont pas été envoyés : {names}.",
  "status.messaging.orchestratorName": "Orchestrateur Slack",
  "status.messaging.orchestratorTitle": "Répond dans Slack et consulte l’équipe",
  "status.messaging.discordNoAgent":
    "Aucun agent ne peut encore répondre ici. Ajoutez l’Orchestrateur Discord dans OpenBot.",
  "status.messaging.discordOrchestratorName": "Orchestrateur Discord",
  "status.messaging.discordOrchestratorTitle": "Répond dans Discord et consulte l’équipe",
  "status.messaging.integrationsSection": "Intégrations",
  "status.messaging.signInReceived": "OpenBot a reçu l’installation Slack. Vous pouvez fermer cet onglet.",
  "status.messaging.signInUnknown": "OpenBot n’a pas lancé cette installation Slack. Relancez-la dans OpenBot.",
  "status.messaging.telegramNoAgent":
    "Aucun agent ne peut encore répondre ici. Dans OpenBot, ouvrez Marketplace > Apps > Telegram et cliquez sur Ajouter un agent.",
  "status.messaging.telegramLinked":
    "OpenBot est connecté à cette discussion. Mentionnez {bot} ou répondez à un message d’OpenBot pour solliciter les agents.",
  "status.messaging.telegramNotLinked":
    "OpenBot n’est pas connecté à cette discussion. Pour le connecter, ouvrez l’app OpenBot, allez dans Marketplace → Apps → Telegram. Sur un ordinateur, sélectionnez d’abord « Connecter Telegram », ou « Associer une discussion » si vous avez déjà des discussions associées. Ensuite, sélectionnez « Ajouter à un groupe » ou « Discuter en privé ».",
  "status.messaging.telegramLinkTaken":
    "Un autre compte OpenBot est connecté à cette discussion. Pour la connecter à votre OpenBot, déconnectez-la d’abord dans l’autre compte : Marketplace → Apps → Telegram → « Déconnecter ».",
  "status.messaging.telegramLinkLimit":
    "Ce serveur OpenBot a atteint le nombre maximal de discussions Telegram. Pour connecter cette discussion, déconnectez-en une autre dans OpenBot : Marketplace → Apps → Telegram.",
  "status.messaging.telegramLinkExpired":
    "Ce lien a expiré ou a déjà été utilisé. Dans OpenBot, allez dans Marketplace → Apps → Telegram. Sur un ordinateur, sélectionnez d’abord « Connecter Telegram », ou « Associer une discussion » si vous avez déjà des discussions associées. Ensuite, sélectionnez à nouveau « Discuter en privé » ou « Ajouter à un groupe ».",
  "status.messaging.telegramLinkFailed":
    "OpenBot n’a pas pu connecter cette discussion. Attendez quelques minutes. Ensuite, dans OpenBot, allez dans Marketplace → Apps → Telegram. Sur un ordinateur, sélectionnez d’abord « Connecter Telegram », ou « Associer une discussion » si vous avez déjà des discussions associées. Puis sélectionnez à nouveau « Ajouter à un groupe » ou « Discuter en privé ».",
  "status.messaging.telegramLinkRefusedGroup":
    "OpenBot n’a pas pu connecter ce groupe. Causes possibles : le lien a expiré, le serveur OpenBot a atteint le nombre maximal de discussions, ou un autre compte OpenBot est connecté à ce groupe. Dans OpenBot, allez dans Marketplace → Apps → Telegram. Sur un ordinateur, sélectionnez d’abord « Connecter Telegram », ou « Associer une discussion » si vous avez déjà des discussions associées. Ensuite, sélectionnez à nouveau « Ajouter à un groupe ».",
  "status.messaging.telegramOrchestratorName": "Orchestrateur Telegram",
  "status.messaging.telegramOrchestratorTitle": "Répond dans Telegram et consulte l’équipe",
  "status.messaging.whatsappNoAgent":
    "Aucun agent ne peut encore répondre ici. Ajoutez l’Orchestrateur WhatsApp dans OpenBot.",
  "status.messaging.whatsappApprovalMenu": "Répondez 1 pour approuver ou 2 pour refuser.",
  "status.messaging.whatsappStopMenu": "Répondez « stop » pour arrêter.",
  "status.messaging.whatsappPairingCode":
    "Ce numéro répond uniquement aux personnes autorisées par son propriétaire. Donnez ce code au propriétaire : {code}",
  "status.messaging.whatsappPairingApproved": "Vous pouvez maintenant envoyer des demandes à ce numéro.",
  "status.messaging.whatsappOwnChat": "Message à vous-même",
  "status.messaging.whatsappWelcomeOwn":
    "👋 *OpenBot est connecté*\n\nÉcrivez ici pour poser vos questions à vos agents. Le WhatsApp Orchestrator répond, ou confie le travail au bon agent.\n\nEnvoyez *stop* pour arrêter une demande.",
  "status.messaging.whatsappWelcomeDedicated":
    "👋 *OpenBot est connecté*\n\nLes personnes que vous autorisez dans OpenBot peuvent maintenant écrire à ce numéro. Une nouvelle personne reçoit un code : approuvez-le dans OpenBot, sous Demandes.\n\nEnvoyez *stop* pour arrêter une demande.",
  "status.messaging.whatsappOtherOpenBot":
    "Un autre OpenBot est associé à ce numéro WhatsApp, vous pouvez donc recevoir deux réponses. Pour corriger cela, ouvrez Appareils connectés dans WhatsApp sur votre téléphone et déconnectez l’OpenBot que vous n’utilisez pas.",
  "status.messaging.whatsappPaused":
    "OpenBot ne répond plus ici pendant 10 minutes : trop de messages sont arrivés en peu de temps. Si un autre OpenBot est associé à ce numéro, ouvrez Appareils connectés dans WhatsApp sur votre téléphone et déconnectez l’OpenBot que vous n’utilisez pas.",
  "status.messaging.whatsappNotDelivered": "WhatsApp n’a pas accepté cette réponse, la personne ne l’a donc pas reçue.",
  "status.messaging.whatsappPartlyDelivered":
    "WhatsApp n’a pas accepté toute cette réponse, la personne n’en a donc reçu qu’une partie.",
  "status.messaging.whatsappOrchestratorName": "Orchestrateur WhatsApp",
  "status.messaging.whatsappOrchestratorTitle": "Répond dans WhatsApp et consulte l’équipe",
} as const satisfies PartialTranslation<typeof source>;
