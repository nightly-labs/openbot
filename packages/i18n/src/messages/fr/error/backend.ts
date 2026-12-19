import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "Les événements ne sont pas disponibles sur cet hôte.",
  "error.backend.databaseIntegrity": "La base de données OpenBot a échoué à la vérification d’intégrité.",
  "error.backend.creditsHoldAdminOnly":
    "Seul un propriétaire ou un administrateur de ce serveur peut autoriser les agents à utiliser des crédits.",
  "error.backend.creditsHoldShort": "Il n’y a pas encore assez de crédits.",
  "error.backend.creditsHoldAgentsOff":
    "Les agents de ce serveur ne peuvent pas utiliser de crédits. Demandez à un propriétaire ou à un administrateur du serveur de l'activer.",
  "error.backend.webhookRouteLimit": "Un hôte peut avoir au plus {limit} routines webhook.",
  "error.backend.webhookSettingsInvalid": "Vérifiez les réglages du webhook et réessayez.",
  "error.backend.webhookSenderSecretInvalid":
    "Collez le secret de signature complet de l’expéditeur. Il compte de 16 à 1024 caractères, sans espace.",
  "error.backend.webhookRouteUnavailable":
    "La route publique du webhook n’est pas prête. Vérifiez la connexion à l’hôte et réessayez.",
  "error.backend.browserViewRemoteOnly": "Une vue de navigateur en direct est réservée à un hôte distant.",
  "error.backend.browserViewUnsupported": "Cet hôte distant ne prend pas en charge la vue de navigateur en direct.",
  "error.backend.browserViewLimit": "Trop de vues de navigateur sont ouvertes sur cet hôte.",
  "error.backend.browserViewEnded": "La vue en direct de cette page est terminée.",
  "error.backend.browserViewFailed": "La vue en direct de cette page a échoué.",
  "error.backend.windowTemporarilyUnavailable": "La fenêtre OpenBot est temporairement indisponible.",
  "error.backend.windowUnavailable": "La fenêtre OpenBot est indisponible.",
  "error.backend.sunshineApiHttp": "L’API Sunshine a échoué avec HTTP {status}.",
  "error.backend.sunshinePortsUnavailable":
    "Impossible de réserver une famille de ports Sunshine libre pour le Bureau à distance.",
  "error.backend.moonlightPortsUnavailable":
    "Impossible de réserver une plage de ports WebRTC Moonlight libre pour le Bureau à distance.",
  "error.backend.iceServerNoPort": "Le serveur ICE du Bureau à distance n’a pas obtenu de port.",
  "error.backend.remoteDesktopStoppedWhileStarting":
    "L’environnement du bureau à distance a été arrêté pendant son démarrage.",
  "error.backend.sunshineNotStarted": "Sunshine n’a pas démarré sur une famille de ports réservée.",
  "error.backend.moonlightNoHost": "Moonlight n’a aucun hôte local appairé.",
  "error.backend.sunshineNoDesktop": "Sunshine n’a pas publié l’application Desktop.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine a renvoyé des demandes d’appairage local ambiguës.",
  "error.backend.sunshineNoPairingRequest": "Sunshine n’a pas reçu la demande d’appairage local attendue.",
  "error.backend.moonlightPairingHttp": "L’appairage Moonlight a échoué avec HTTP {status}.",
  "error.backend.moonlightRejectedPairing": "Moonlight a refusé l’appairage avec Sunshine.",
  "error.backend.moonlightNoPin": "Moonlight n’a pas renvoyé de code PIN d’appairage.",
  "error.backend.moonlightPairingIncomplete": "L’appairage Moonlight ne s’est pas terminé.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web n’est pas une version intégrée d’OpenBot.",
  "error.backend.moonlightEmptyResponse": "Moonlight a renvoyé une réponse vide.",
  "error.backend.remoteDesktopTimeout": "La demande de bureau à distance a expiré.",
  "error.backend.moonlightApiHttp": "L’API Moonlight a échoué avec HTTP {status}.",
  "error.backend.sunshineExited": "Sunshine s’est arrêté avant que son API HTTPS sur le port {port} soit prête.",
  "error.backend.sunshineNoAnswer": "Sunshine n’a pas répondu.",
  "error.backend.sunshineTlsUnexpected": "Sunshine a renvoyé un certificat TLS inattendu.",
  "error.backend.moonlightWebExited": "Moonlight Web s’est arrêté avant que {url} soit prêt.",
  "error.backend.moonlightWebNotReady": "Moonlight Web n’est pas devenu prêt.",
  "error.backend.channelDeleteUnsupported": "Ce serveur ne prend pas en charge la suppression de canaux.",
  "error.backend.browserNavigateUnsupported":
    "Cet hôte distant ne prend pas en charge la navigation par la barre d’adresse dans un onglet existant.",
  "error.backend.browserUserControlBusy":
    "Cet onglet du navigateur attend un secret. Répondez d’abord à la demande de secret.",
  "error.backend.browserTeachBusy":
    "Une autre personne contrôle cet onglet du navigateur. Réessayez quand elle aura terminé.",
  "error.backend.browserTeachUnavailable": "Cet onglet du navigateur n’a aucun agent qui peut apprendre une tâche.",
  "error.backend.browserTeachUnsupported": "Cet hôte distant ne prend pas en charge l’enregistrement d’une tâche.",
  "error.backend.browserUserControlUnsupported":
    "Cet hôte distant ne permet pas de prendre le contrôle d’un onglet du navigateur.",
  "error.backend.browserSignInUnsupported":
    "Cet hôte distant ne peut pas recevoir une connexion depuis cet ordinateur.",
  "error.backend.browserSignInOpenFailed": "OpenBot n’a pas pu ouvrir la fenêtre de connexion.",
  "error.backend.browserSignInLoadFailed":
    "OpenBot n’a pas pu charger la page dans la fenêtre de connexion. Vérifiez la connexion internet, puis rouvrez la fenêtre de connexion.",
  "error.backend.browserSignInReadFailed": "OpenBot n’a pas pu lire la connexion dans la fenêtre.",
  "error.backend.browserSignInSitePrompt":
    "Ce site demande son propre nom d’utilisateur et son mot de passe. OpenBot ne peut pas envoyer ce type de connexion depuis cet ordinateur.",
  "error.backend.browserStopUnsupported": "Cet hôte distant ne peut pas arrêter le chargement d’une page.",
  "error.backend.browserLocationFailed": "Impossible de définir la position pour la page.",
  "error.backend.browserPermissionsUnsupported": "Cet hôte distant ne peut pas répondre aux demandes de position.",
  "error.backend.browserLocationRequired": "Envoyez la position de l’appareil pour autoriser la demande.",
  "error.backend.browserHttpSignInInactive": "Ce site ne demande plus de connexion. Rechargez la page pour réessayer.",
  "error.backend.browserHttpSignInUnsupported": "Cet hôte distant ne peut pas recevoir une connexion à un site.",
  "error.backend.browserElementNotesUnavailable":
    "Les notes sur les éléments de la page ne sont pas disponibles sur cet onglet ou cet hôte.",
  "error.backend.sharedDataLocalOnly": "Les données partagées sont gérées sur l’ordinateur qui exécute ces agents.",
  "error.backend.browserUrlProtocol": "Seules les URL de navigateur HTTP(S) sont autorisées.",
  "error.backend.sunshineNotReady": "Sunshine n’est pas devenu prêt.",
  "error.backend.sunshineNotReadyReason": "Sunshine n’est pas devenu prêt. {reason}",
  "error.backend.channelLeadModelUnavailable": "Le modèle du responsable du canal est indisponible.",
  "error.backend.contextCompactionIneffective":
    "La compaction ne réduit pas ce chat : après deux compactions, il utilise encore {percent} % de la fenêtre de contexte du modèle, donc OpenBot arrête de le compacter. Les outils et les instructions occupent la plus grande partie de la fenêtre. Désactive les serveurs MCP ou le contrôle de l'ordinateur dont cet agent n'a pas besoin, ou choisis un modèle avec une fenêtre plus grande. Puis démarre un nouveau chat.",
  "error.backend.contextCompactionStopped":
    "Deux compactages de suite de cette discussion ont échoué, donc OpenBot ne la compacte plus automatiquement. Chaque essai envoie toute la discussion au modèle et consomme la limite de votre forfait. Sélectionnez « Compacter » pour réessayer, ou démarrez une nouvelle discussion.",
  "error.backend.contextCompactionRetrying":
    "Le fournisseur n’a pas pu compacter cette discussion et réessaie. Les nouveaux messages de cette discussion attendent la fin du compactage. S’il ne se termine pas bientôt, OpenBot l’arrête et envoie vos messages.",
  "error.backend.contextCompactionFailed":
    "Le compactage de cette discussion a échoué. La discussion n’a pas changé. Les messages en attente partent maintenant vers l’agent.",
  "error.backend.contextCompactionTimedOut":
    "Le compactage de cette discussion a pris trop de temps, donc OpenBot l’a arrêté. La discussion n’a pas changé. Les messages en attente partent maintenant vers l’agent.",
  "error.backend.providerModelAtCapacity":
    "Le modèle est saturé. Le fournisseur réessaiera dans quelques minutes. Pour continuer maintenant, arrête le tour et choisis un autre modèle.",
  "error.backend.providerRetrying":
    "Le fournisseur a échoué {attempts} fois sur cette requête et réessaie. Si l'agent ne continue pas, arrête le tour.",
  "error.backend.providerRetryingLargeContext":
    "Le fournisseur a échoué {attempts} fois sur cette requête et réessaie. Ce chat utilise {percent} % de la fenêtre de contexte du modèle. Si l'agent ne continue pas, arrête le tour : OpenBot compactera alors le chat avant le prochain message.",
  "error.backend.sharedDataUnavailable": "Les données partagées sont indisponibles.",
  "error.backend.shuttingDown": "OpenBot est en cours d’arrêt.",
  "error.backend.channelUnconfirmedStart":
    "Le canal a un démarrage de tâche non confirmé. Vérifiez son résultat avant de le supprimer.",
  "error.backend.channelNotFound": "Canal introuvable.",
  "error.backend.channelMemberUnavailable": "Un membre du canal est indisponible.",
  "error.backend.channelInstructionsTooLong":
    "Raccourcissez les instructions à 2 000 caractères. Les instructions plus longues ne sont pas enregistrées.",
  "error.backend.channelWaitBeforeNewConversation":
    "Attendez la fin du travail dans ce canal, puis démarrez une nouvelle conversation.",
  "error.backend.channelWaitBeforeCompact": "Attendez la fin du travail dans ce canal, puis compactez-le.",
  "error.backend.channelWaitBeforeDeleteHistory":
    "Attendez la fin du travail dans ce canal, puis supprimez son historique.",
  "error.backend.channelCompactUnavailable":
    "Aucun membre de ce canal ne peut compacter son contexte maintenant. Un membre doit d’abord répondre dans le canal, et son fournisseur doit prendre en charge la compaction.",
  "error.backend.channelCompactNoSession":
    "Les membres de ce canal n’ont pas encore de conversation à compacter. Compactez-le après la réponse d’un membre dans le canal.",
  "error.backend.channelCompactNotSupported":
    "Aucun membre de ce canal ne peut compacter à la demande. Les membres qui le prennent en charge compactent leur contexte automatiquement quand il est presque plein.",
  "error.backend.channelCompactProviderUnavailable":
    "Le fournisseur des membres du canal ne fonctionne pas pour le moment. Actualisez les fournisseurs, puis compactez à nouveau le canal.",
  "error.backend.channelArchived": "Restaurez ce canal avant d’envoyer des messages ou de modifier des tâches.",
  "error.backend.channelArchiveRunning": "Arrêtez le travail en cours dans ce canal, puis supprimez-le.",
  "error.backend.channelReferenceUnavailable": "Le message de canal référencé est indisponible.",
  "error.backend.channelTaskNotFound": "Tâche de canal introuvable.",
  "error.backend.channelTaskComplete": "Cette tâche est déjà terminée.",
  "error.backend.channelTaskNotStopped": "Seule une tâche arrêtée ou en échec peut être annulée.",
  "error.backend.channelSelectAgent": "Sélectionnez un agent.",
  "error.backend.channelLeadRequired":
    "Choisissez un responsable de canal disponible ou attribuez cette tâche à un membre.",
  "error.backend.channelRoutingTooLong":
    "Cette demande dépasse la limite de contexte de routage. Sélectionnez un membre ou envoyez une demande plus courte.",
  "error.backend.channelTaskMemberRequired": "Choisissez un membre pour cette tâche.",
  "error.backend.channelTaskStopped": "Arrêtée. Continuez ou réassignez cette tâche.",
  "error.backend.channelSteerUnconfirmed":
    "L’agent n’a pas confirmé avoir reçu votre nouveau message. Vérifiez sa dernière réponse, puis continuez ou réassignez cette tâche.",
  "error.backend.channelRoutingUnreadable":
    "Le responsable n'a pas pu acheminer ce message. Réassignez-le à un membre.",
  "error.backend.channelRoutingFailed": "Le routage a échoué. Choisissez un membre ou réessayez.",
  "error.backend.channelLeadTimedOut":
    "Le responsable du canal n'a pas répondu à temps. Choisissez un membre ou réessayez.",
  "error.backend.channelLeadFailed":
    "Le responsable du canal n'a pas pu router ce message. Choisissez un membre ou réessayez.",
  "error.backend.channelLeadBusy":
    "Le modèle du responsable est occupé. Réessayez dans quelques minutes ou choisissez un membre.",
  "error.backend.channelLeadOffline":
    "Le modèle du responsable a perdu la connexion. Réessayez ou choisissez un membre.",
  "error.backend.channelLeadSignIn":
    "La connexion au fournisseur du responsable a expiré. Reconnectez-vous ou choisissez un membre.",
  "error.backend.channelLeadModelGone":
    "Le modèle du responsable n'est pas disponible. Choisissez un autre modèle pour le responsable ou un membre.",
  "error.backend.channelLeadRefused":
    "Le modèle du responsable a refusé cette demande. Choisissez un membre ou un autre modèle pour le responsable.",
  "error.backend.channelLeadNotPermitted":
    "Le fournisseur du responsable a refusé l'accès pour ce compte. Vérifiez le compte ou choisissez un membre.",
  "error.backend.channelLeadBilling":
    "Le compte du responsable n'a plus de crédit, ou son forfait n'inclut pas ce modèle. Vérifiez le forfait ou choisissez un membre.",
  "error.backend.channelLeadUsageLimit":
    "Le modèle du responsable a atteint sa limite d'utilisation. Choisissez un membre ou un autre modèle pour le responsable.",
  "error.backend.channelLeadBlocked":
    "Le fournisseur du responsable a bloqué cette demande. Modifiez la demande ou choisissez un membre.",
  "error.backend.channelLeadNoAnswer":
    "Le modèle du responsable n'a donné aucune réponse. Réessayez ou choisissez un membre.",
  "error.backend.channelLeadProviderError":
    "Le fournisseur du responsable a rencontré une erreur. Réessayez dans quelques minutes ou choisissez un membre.",
  "error.backend.channelLeadStopped":
    "Le modèle du responsable s'est arrêté avant de répondre. Réessayez ou choisissez un membre.",
  "error.backend.channelRequestMemberRequired": "Choisissez un membre pour cette demande.",
  "error.backend.channelDeliveryNotCreated": "La distribution dans le canal n’a pas été créée.",
  "error.backend.channelAssignmentStopped": "Cette tâche de canal a été arrêtée ou remplacée.",
  "error.backend.channelAssigneeUnavailable": "L’agent assigné est indisponible.",
  "error.backend.channelAssigneeRemoved": "Le membre assigné a été retiré.",
  "error.backend.channelAssigneeReassign": "Le membre assigné est indisponible. Réassignez cette tâche.",
  "error.backend.channelAssignmentChanged": "Cette tâche de canal a changé.",
  "error.backend.channelMemberRequired": "Sélectionnez un membre disponible de ce canal.",
  "error.backend.memoryEssentialBudget":
    "Les souvenirs essentiels dépassent la limite du prompt. Réglez une entrée sur « Rechercher au besoin », puis réessayez.",
  "error.backend.memorySelectionConflict": "Le souvenir a changé. Rechargez-le et réessayez.",
  "error.backend.memorySelectionUserControlled":
    "L’utilisateur contrôle la sélection de ce souvenir. Conservez le choix de l’utilisateur.",
  "error.backend.memorySearchQuery": "Saisissez un ou plusieurs mots de recherche, jusqu’à 256 caractères.",
  "error.backend.memoryOperationFailed": "L’opération sur le souvenir a échoué. Réessayez.",
  "error.backend.memoryGone": "Ce souvenir n’existe plus.",
  "error.backend.routineGone": "Cette routine n’existe plus.",
  "error.backend.routineCheckScriptInvalid":
    "Le script de vérification doit être le nom d’un fichier du dossier de scripts de l’agent.",
  "error.backend.routineRunGone": "Cette exécution de la routine n’existe plus.",
  "error.backend.routineRunFailedNoReason":
    "L’exécution s’est arrêtée sur une erreur, sans raison indiquée. Ouvrez l’exécution pour voir ce que l’agent a fait.",
  "error.backend.turnNotStarted": "Le fournisseur n’a pas démarré ce tour.",
  "error.backend.turnStartUnconfirmed":
    "{provider} n’a pas confirmé à temps qu’il a démarré ce message. OpenBot ne le renvoie pas, pour que le travail ne s’exécute pas deux fois. OpenBot attend jusqu’à 5 minutes que l’agent démarre.",
  "error.backend.turnStartAbandoned": "L’agent n’a pas démarré ce message en 5 minutes. Renvoyez le message.",
  "error.backend.routineResultConnectionOff":
    "Cette connexion de messagerie est désactivée ou supprimée. Choisissez un autre emplacement.",
  "error.backend.routineResultNoDelivery": "Cette exécution n’a aucune réponse à renvoyer.",
  "error.backend.channelMemoryLimit": "Un canal peut avoir jusqu’à {limit} souvenirs.",
  "error.backend.channelRoutineLimit": "Un canal peut avoir au maximum {limit} routines.",
  "error.backend.agentRoutineLimit": "Un agent peut avoir au maximum {limit} routines.",
  "error.backend.agentMemoryLimit": "Un agent peut avoir jusqu’à {limit} souvenirs.",
  "error.backend.agentMemoryLimitReached":
    "Vous avez {saved} souvenirs sur {limit}. Pour faire de la place, mettez à jour un souvenir par son memoryId avec le texte combiné de deux souvenirs liés, puis oubliez l’autre, ou oubliez un souvenir qui n’est plus vrai. Puis réessayez.",
  "error.backend.agentMemoryArchivesLeastUsed":
    "Vous avez {saved} souvenirs sur {limit}. Quand ce souvenir sera enregistré, le souvenir utilisé le moins récemment passera dans les archives. search_memories trouve aussi les souvenirs archivés et les restaure.",
  "error.backend.agentMemoryArchiveFull":
    "Cet agent a {limit} souvenirs, et aucun ne peut passer dans les archives. Supprimez ou archivez d’abord un souvenir.",
  "error.backend.agentMemoryLimitExceeded":
    "Vous avez {saved} souvenirs, et la limite est de {limit}. L’utilisateur a fixé la limite sous le nombre de souvenirs enregistrés. N’oubliez aucun souvenir pour faire de la place. Dites à l’utilisateur que ce souvenir n’a pas été enregistré.",
  "error.backend.channelHistoryArriving":
    "Un message partagé est encore en cours de réception. Reprenez quand il sera complet.",
  "error.backend.channelHistoryLeadRequired": "Choisissez un responsable de canal pour préparer l’historique partagé.",
  "error.backend.channelHistoryInvalid": "Le résumé de l’historique n’est pas valide. Reprenez pour réessayer.",
  "error.backend.channelContextTooLong":
    "Cette tâche dépasse la limite du contexte partagé. Envoyez une demande plus courte ou réattribuez-la.",
  "error.backend.draftAttachmentLimit": "Gardez au maximum {limit} pièces jointes en brouillon.",
  "error.backend.recipientRequired": "Au moins un destinataire est requis.",
  "error.backend.recipientLimit": "Un message peut avoir au maximum {limit} destinataires.",
  "error.backend.attachmentDraftGone": "Un fichier joint n’est plus disponible. Retirez-le, puis joignez-le à nouveau.",
  "error.backend.attachmentInQueueEdit": "Une pièce jointe appartient à une modification de la file d’attente.",
  "error.backend.messageEmpty": "Le message ne peut pas être vide.",
  "error.backend.attachLimit": "Joignez au maximum {limit} fichiers.",
  "error.backend.queuedMessageNotFound": "Message en file d’attente introuvable.",
  "error.backend.cancelQueuedOnly": "Seuls les messages en file d’attente peuvent être annulés.",
  "error.backend.messageBeingEdited":
    "Ce message est en cours de modification. Enregistrez ou annulez d’abord la modification.",
  "error.backend.queuedMessageUnavailable": "Ce message en file d’attente n’est plus disponible.",
  "error.backend.editedOnOtherDevice": "Ce message est en cours de modification sur un autre appareil.",
  "error.backend.editUnavailable": "Cette modification n’est plus disponible.",
  "error.backend.attachmentInOtherEdit": "Une pièce jointe appartient à une autre modification.",
  "error.backend.messageBeingSaved": "Ce message est en cours d’enregistrement. Réessayez quand il sera terminé.",
  "error.backend.editQueuedOnly": "Seuls les messages en file d’attente peuvent être modifiés.",
  "error.backend.attachmentNotInMessage": "Une pièce jointe n’appartient pas au message en file d’attente.",
  "error.backend.queueOrderStale":
    "L’ordre de la file d’attente n’est plus à jour. Actualisez la file d’attente et réessayez.",
  "error.backend.fileGone": "Le fichier n’existe pas ou a déjà été supprimé.",
  "error.backend.managedAttachmentChanged": "La pièce jointe gérée est manquante ou a changé : {name}",
  "error.backend.mailboxStateCorrupt":
    "L’état de la messagerie est corrompu ou provient d’une version plus récente d’OpenBot ; il ne sera pas écrasé.",
  "error.backend.recipientDeleting":
    "Le destinataire est en cours de suppression. Réessayez une fois la suppression terminée.",
  "error.backend.recipientHidden": "Cet agent est masqué. Restaurez-le pour envoyer des messages.",
  "error.backend.agentIdUnknown":
    "Aucun agent n’a l’identifiant {id}. Obtenez les identifiants avec openbot.list_agents, puis réessayez.",
  "error.backend.agentIdNear":
    "Aucun agent n’a l’identifiant {id}. L’agent {name} a l’identifiant {nearId}, presque identique. S’il s’agit de cet agent, réessayez avec son identifiant.",
  "error.backend.attachBetween": "Joignez entre 1 et {limit} fichiers.",
  "error.backend.attachmentNotFile": "La pièce jointe n’est pas un fichier : {path}",
  "error.backend.generatedImageTooLarge": "L’image générée dépasse la limite de 100 Mo.",
  "error.backend.generatedVideoTooLarge": "La vidéo générée dépasse la limite de 100 Mo.",
  "error.backend.videoGenerationFailed": "La génération de la vidéo a échoué.",
  "error.backend.videoGenerationNoVideo": "La génération de la vidéo n’a renvoyé aucune vidéo.",
  "error.backend.videoGenerationInterrupted": "La génération de la vidéo a été interrompue.",
  "error.backend.grokVideoNoQuota":
    "Votre compte Grok ne peut pas créer de vidéos. Générez plutôt la vidéo avec des crédits.",
  "error.backend.attachmentNotRegularFile": "Seuls les fichiers ordinaires peuvent être joints : {name}",
  "error.backend.attachmentCopyFailed": "OpenBot n’a pas pu copier {name}.",
  "error.backend.routineNameRequired": "Un nom de routine est requis.",
  "error.backend.routineNameTooLong": "Le nom de la routine est trop long.",
  "error.backend.routineInstructionRequired": "Une instruction de routine est requise.",
  "error.backend.routineInstructionTooLong": "L’instruction de la routine est trop longue.",
  "error.backend.routineScheduleInvalid": "La planification de la routine n’est pas valide.",
  "error.backend.routineIntervalTooShort":
    "Les intervalles de routine doivent être d’au moins {minutes} minutes. Utilisez {minutes} minutes ou plus, ou une planification quotidienne, hebdomadaire ou cron.",
  "error.backend.routineIntervalTooShortFixed":
    "Les intervalles de routine doivent être d’au moins {minutes} minutes. Utilisez {minutes} minutes ou plus, ou une heure fixe.",
  "error.backend.routineCronTooOften":
    "Les planifications personnalisées ne doivent pas s’exécuter plus souvent que toutes les {minutes} minutes.",
  "error.backend.routineAnchorInvalid": "Le point de départ de l’intervalle de la routine n’est pas valide.",
  "error.backend.routineNoOccurrence": "La planification n’a aucune occurrence dans les cinq prochaines années.",
  "error.backend.routineOncePassed":
    "L’heure de cette routine unique est passée. Choisissez une date ou une heure ultérieure.",
  "error.backend.routineTimezoneInvalid": "Le fuseau horaire de la routine n’est pas valide.",
  "error.backend.routineCronFields": "Les planifications personnalisées doivent utiliser cinq champs cron.",
  "error.backend.routineCronValueInvalid": "La valeur cron {field} n’est pas valide.",
  "error.backend.routineCronFieldEmpty": "Le champ cron {field} est vide.",
  "error.backend.routineDeletionBusy": "Une autre suppression de routine est déjà en cours pour cet agent.",
  "error.backend.routineWaitForAgent": "Attendez la fin de l’opération de l’agent avant d’exécuter une routine.",
  "error.backend.routineRunStarting":
    "Cette exécution de routine est encore en cours de démarrage. Réessayez après le début de son tour.",
  "error.backend.routineRunNoSession":
    "OpenBot ne peut pas interrompre l’exécution de routine active, car sa session de fournisseur est indisponible.",
  "error.backend.interruptSelf": "Un agent ne peut pas s’interrompre lui-même.",
  "error.backend.interruptOtherWork":
    "Cet agent travaille sur une tâche que votre message n’a pas lancée. Seul l’utilisateur ou l’expéditeur de cette tâche peut l’arrêter.",
  "error.backend.interruptSharedWork":
    "Le tour de cet agent traite votre message et aussi un message de l’utilisateur ou d’un autre agent. Seul l’utilisateur peut l’arrêter, avec Arrêter l’agent dans le chat de cet agent.",
  "error.backend.interruptStarting": "Cet agent démarre encore un tour. Réessayez après le début du tour.",
  "error.backend.interruptNoSession":
    "OpenBot ne peut pas interrompre cet agent, car sa session de fournisseur est indisponible.",
  "error.backend.memoryTextRequired": "Le texte du souvenir est requis.",
  "error.backend.memoryTextTooLong": "Le texte du souvenir est trop long.",
  "error.backend.mcpServerGone": "Ce serveur MCP n’existe plus.",
  "error.backend.routineFlowLinkGone": "Cette liaison n’existe plus.",
  "error.backend.routineFlowSameAgent": "Un agent ne peut pas se confier du travail à lui-même.",
  "error.backend.routineFlowIntoOwner":
    "La routine démarre avec son propre agent, donc cet agent ne peut pas reprendre le travail d’un autre.",
  "error.backend.routineFlowNotOnPath":
    "Cet agent ne fait pas encore partie de la routine. Reliez-le d’abord à la routine.",
  "error.backend.routineFlowDuplicate": "Ces agents sont déjà reliés dans cette routine.",
  "error.backend.routineFlowCycle": "Cette liaison créerait une boucle.",
  "error.backend.routineFlowLinkLimit": "Une routine peut avoir au plus {limit} liaisons.",
  "error.backend.agentWaitLimit":
    "Cet agent a déjà {count} attentes ouvertes. Fermez une attente avec openbot.close_wait avant d’en ouvrir une autre.",
  "error.backend.agentWaitGone": "Cette attente n’est pas ouverte. L’agent l’a fermée, ou quelqu’un l’a annulée.",
  "error.backend.agentWaitNoRequest": "Une attente a besoin d’un message pour continuer. Ce tour n’a pas de message.",
  "error.backend.agentWaitOwnChatOnly":
    "Ouvrez une attente dans votre propre discussion ou dans un fil secondaire. Une conversation de canal ou de messagerie ne peut pas attendre.",
  "error.backend.agentWaitNoteRequired": "Indiquez une courte note qui précise l’objet de l’attente.",
  "error.backend.agentWaitRoutineGone": "Cet agent n’a pas de routine avec cet identifiant.",
  "error.backend.agentWaitNoRoutine":
    "Seule une exécution de l’une de vos routines réveille une attente, et vous n’avez aucune routine. Créez-en une avec openbot.create_routine, puis ouvrez l’attente.",
  "error.backend.markUnreadRemoteUnsupported":
    "Marquer un message comme non lu n’est disponible que pour les agents de cet ordinateur.",
  "error.backend.messageDeleteUnsupported": "Ce serveur ne permet pas de supprimer des messages.",
  "error.backend.messageDeleteNotFound": "Ce message n’est pas dans le chat.",
  "error.backend.messageDeleteBusy": "Ce message fait partie d’un tour en cours. Supprimez-le à la fin du tour.",
  "error.backend.messageDeleteForbidden": "Vous ne pouvez supprimer que les messages que vous avez envoyés.",
  "error.backend.messagePinNotFound": "Ce message n’est pas dans la discussion.",
  "error.backend.messagePinLimit":
    "Cette discussion contient 50 messages épinglés. Désépinglez-en un avant d’en épingler un autre.",
  "error.backend.routineFlowHandoffFailed": "La routine n’a pas pu transmettre le travail à cet agent.",
  "error.backend.mcpServerLimit": "OpenBot garde jusqu’à {limit} serveurs MCP.",
  "error.backend.mcpServerNameTaken": "Un serveur MCP nommé {name} existe déjà.",
  "error.backend.mcpServerInvalid": "OpenBot ne peut pas enregistrer cette configuration de serveur MCP.",
  "error.backend.mcpHeaderNameInvalid":
    "Les noms d’en-tête ne peuvent pas contenir d’espaces ni de symboles comme : ( ) /. Utilisez un nom comme Authorization et mettez la clé ou le jeton dans Valeur.",
  "error.backend.mcpServerNoAnswer": "Le serveur n’a pas répondu en {seconds} secondes.",
  "error.backend.mcpServerNoAnswerWithOutput":
    "Le serveur n’a pas répondu en {seconds} secondes. Il a écrit : {detail}",
  "error.backend.mcpSignInNotAccepted": "Le serveur n’a pas accepté cette connexion.",
  "error.backend.mcpSignInGrantRefused":
    "Le serveur n'a pas accepté la connexion. Reconnectez-vous. Si le problème persiste, vérifiez que votre compte est sur le même site ou la même région que cette app.",
  "error.backend.mcpSignInAccountRefused":
    "Le serveur a refusé le compte avec lequel vous vous êtes connecté. Vérifiez que ce compte peut utiliser le service. Pour utiliser un autre compte, déconnectez-vous, puis reconnectez-vous.",
  "error.backend.mcpSignInClientRefused":
    "Le serveur de connexion n’a pas accepté OpenBot à la fin de la connexion. Connectez-vous à nouveau : OpenBot s’enregistre de nouveau auprès du serveur.",
  "error.backend.googleSignInNeedsAccount":
    "Connectez-vous d’abord à votre compte OpenBot. OpenBot en a besoin pour terminer une connexion à Google.",
  "error.backend.googleSignInUnavailable": "OpenBot n’a pas pu terminer la connexion à Google. Réessayez plus tard.",
  "error.backend.googleMcpDailyLimit":
    "{service} a atteint la limite du jour d’OpenBot pour ce compte Google. Le service fonctionnera de nouveau demain.",
  "error.backend.googleMcpLimited": "Google limite l’utilisation de {service} pour le moment. Réessayez plus tard.",
  "error.backend.googleAppsLimitReached":
    "{service} est arrêté : ce serveur a utilisé sa limite mensuelle de crédits pour les apps Google. Un propriétaire ou un administrateur peut modifier la limite dans Paramètres du serveur > Apps Google.",
  "error.backend.googleAppsNoCredits":
    "{service} est arrêté : ce serveur n'a pas assez de crédits pour d'autres appels aux apps Google. Un propriétaire ou un administrateur peut acheter des crédits dans Paramètres du serveur > Apps Google.",
  "error.backend.googleAppsCreditsUnavailable":
    "OpenBot ne peut pas obtenir de crédits pour les appels à {service} pour le moment. Réessayez plus tard.",
  "error.backend.googleAppsMonthlyLimit":
    "Ce serveur n’a plus d’appels payés aux applications Google ce mois-ci. Ajoutez des crédits, puis réessayez.",
  "error.backend.mcpSignInAppRefused":
    "Le serveur de connexion n’a pas accepté l’app de connexion de ce serveur. Vérifiez l’ID client et le secret client de l’app de connexion, puis reconnectez-vous.",
  "error.backend.mcpSignInAppSecretMissing":
    "Le serveur de connexion demande un secret client. Saisissez le secret client dans l’app de connexion de ce serveur, puis reconnectez-vous.",
  "error.backend.mcpCommandNotFound": "Commande introuvable : {command}",
  "error.backend.mcpProviderLimit":
    "Cet agent ne peut utiliser qu’un nombre limité de serveurs MCP. Pour utiliser ce serveur, désactivez un serveur MCP dont l’agent n’a pas besoin.",
  "error.backend.mcpRegistrationRefused":
    "Le serveur de connexion n’accepte pas encore OpenBot comme application. Votre compte n’en est pas la cause. Utilisez un autre moyen de connexion, par exemple un serveur MCP local.",
  "error.backend.mcpRegistrationUnavailable":
    "Le serveur de connexion ne peut pas enregistrer OpenBot comme application. Votre compte n’en est pas la cause. Pour vous connecter, enregistrez ce serveur dans Marketplace, Apps, puis ajoutez-lui une app de connexion.",
  "error.backend.mcpSignInAppNeeded":
    "Le serveur de connexion ne peut pas enregistrer OpenBot comme application. Votre compte n’en est pas la cause. Pour vous connecter, ouvrez ce serveur dans Marketplace, Apps, cliquez sur Tester la connexion, puis ajoutez une app de connexion.",
  "error.backend.mcpSignInAbandonedGeneric": "La connexion a été abandonnée.",
  "error.backend.mcpSignInForgotten": "La connexion MCP a été oubliée pendant son exécution.",
  "error.backend.mcpSignInAbandoned": "La connexion MCP a été abandonnée.",
  "error.backend.mcpSignInNoBrowser": "Cette connexion MCP ne peut pas ouvrir de navigateur.",
  "error.backend.mcpSignInNotWebPage": "L’adresse de connexion n’est pas une page web.",
  "error.backend.mcpSignInRequired":
    "Ce serveur demande une connexion. Choisissez « Se connecter » pour continuer dans votre navigateur.",
  "error.backend.mcpSignInOnHost":
    "Ce serveur demande une connexion. Connectez-vous-y dans OpenBot sur l’ordinateur hôte.",
  "error.backend.mcpSignInNeedsHttps":
    "Ce serveur demande une connexion, et OpenBot ne se connecte qu’en https. Remplacez l’URL par {url}.",
  "error.backend.mcpSignInOtherAddress":
    "Ce serveur ne permet la connexion qu’à {url}. Remplace l’URL par cette adresse, puis connecte-toi à nouveau.",
  "error.backend.mcpSignInCancelled": "La connexion a été annulée.",
  "error.backend.mcpSignInTimedOut": "La connexion n’a pas été terminée dans le navigateur.",
  "error.backend.mcpSignInRefused": "La page de connexion a refusé l’accès. Reconnectez-vous.",
  "error.backend.mcpSignInResponseTimedOut": "La réponse à la connexion n’est pas arrivée à temps.",
  "error.backend.mcpSignInMetadataUnreadable":
    "OpenBot n’a pas pu lire les informations de connexion de ce serveur. Vérifiez l’adresse du serveur, puis réessayez.",
  "error.backend.mcpSignInAnswerUnreadable":
    "Le serveur de connexion a envoyé une réponse qu’OpenBot ne peut pas lire. Si le service vous donne une clé d’API ou un jeton, ajoutez-le dans les paramètres de ce serveur, puis testez de nouveau la connexion.",
  "error.backend.mcpServerExited":
    "Le serveur s’est arrêté avant de répondre. Exécutez la commande dans un terminal pour voir son erreur.",
  "error.backend.mcpServerExitedWithOutput": "Le serveur s’est arrêté avant de répondre. Il a écrit : {detail}",
  "error.backend.mcpServerDownloadFailed":
    "Le serveur n’a pas démarré, car son téléchargement a échoué. Vérifiez la connexion internet, puis réessayez.",
  "error.backend.mcpServerFailedToStart": "Le serveur n’a pas démarré : {reason}",
  "error.backend.mcpServerProgramMissing":
    "OpenBot n’a pas pu démarrer le serveur MCP {name}, car son programme n’est pas installé sur l’ordinateur qui exécute OpenBot. Installez l’application qui fournit {name} sur cet ordinateur, ou désactivez {name} dans Marketplace, Apps.",
  "error.backend.mcpServerToolSchemaUnsupported":
    "{provider} ne peut pas utiliser le serveur MCP {name}, car son outil {tool} a un format d’entrée que {provider} ne prend pas en charge. Les agents {provider} fonctionnent sans {name}. Les agents avec d’autres fournisseurs peuvent toujours l’utiliser.",
  "error.backend.mcpServerToolCheckPending":
    "Les agents {provider} n’utilisent pas le serveur MCP {name} dans ce chat, car {name} n’a pas envoyé sa liste d’outils à temps. Un chat ultérieur pourra utiliser {name} quand OpenBot aura vérifié ses outils.",
  "error.backend.mcpServerStartAbandoned":
    "{provider} a cessé d’attendre avant le démarrage du serveur : ses agents n’ont donc pas les outils de ce serveur.",
  "error.backend.mcpServerStoppedDuringCall": "Le serveur MCP s’est arrêté avant de répondre à cet appel.",
  "error.backend.mcpToolSchemaRefused":
    "Son outil {tool} a un format d’entrée que ce fournisseur ne peut pas lire. Les agents des autres fournisseurs reçoivent toujours le serveur.",
  "error.backend.mcpServerSignInForProvider":
    "{provider} n’a pas pu utiliser le serveur MCP {name}, car ce serveur demande une connexion. Ouvrez {name} dans Marketplace, Apps, et choisissez Se connecter.",
  "error.backend.mcpServerKeyForProvider":
    "{provider} n’a pas pu utiliser le serveur MCP {name}, car ce serveur demande une clé. Ouvrez {name} dans Marketplace, Apps, choisissez Modifier et saisissez la bonne clé dans En-têtes.",
  "error.backend.mcpServerFailedForProvider":
    "{provider} n’a pas pu démarrer le serveur MCP {name}. Ouvrez {name} dans Marketplace, Apps, et choisissez Tester la connexion pour voir la cause.",
  "error.backend.mcpServerFailedInProvider":
    "{provider} n’a pas pu démarrer le serveur MCP {name}. Ses outils ne sont pas disponibles pour {provider}. {provider} démarre le serveur lui-même, donc le test de connexion dans OpenBot peut réussir. Commencez une nouvelle discussion pour réessayer.",
  "error.backend.mcpServerTimedOutInProvider":
    "{provider} n’a pas pu démarrer le serveur MCP {name}, car le serveur n’a pas répondu à temps. Commencez une nouvelle discussion pour réessayer.",
  "error.backend.mcpServerUnavailableInProvider":
    "{provider} n’a pas pu démarrer le serveur MCP {name}, car le serveur n’est pas disponible pour le moment. Attendez quelques minutes, puis commencez une nouvelle discussion pour réessayer.",
  "error.backend.mcpServerUnreachableInProvider":
    "{provider} n’a pas pu joindre le serveur MCP {name}. Ouvrez {name} dans Marketplace, Apps, et vérifiez que son adresse est correcte et que le serveur fonctionne. Commencez ensuite une nouvelle discussion pour réessayer.",
  "error.backend.mcpServerProgramNotFoundForProvider":
    "{provider} n’a pas pu démarrer le serveur MCP {name}, car OpenBot n’a pas trouvé son programme. Démarrez un nouveau chat pour réessayer. S’il ne démarre toujours pas, ouvrez {name} dans Marketplace, Apps, choisissez Modifier et vérifiez sa commande.",
  "error.backend.mcpServerNameConflictForProvider":
    "{provider} ne peut pas utiliser le serveur MCP {name}, car un autre serveur MCP a le même nom pour {provider}. Ouvrez {name} dans Marketplace, Apps, choisissez Modifier et donnez-lui un autre nom.",
  "error.backend.mcpServerWorkingDirectoryForProvider":
    "{provider} ne peut pas démarrer le serveur MCP {name}, car {provider} ne peut pas démarrer un serveur dans un dossier de travail. Les agents avec d’autres fournisseurs peuvent toujours utiliser {name}.",
  "error.backend.mcpServerOverLimitForProvider":
    "Les agents {provider} ne reçoivent pas le serveur MCP {name}, car ils ne peuvent utiliser qu’un nombre limité de serveurs MCP. Pour utiliser {name}, désactivez un serveur MCP dont les agents n’ont pas besoin.",
  "error.backend.mcpServerConnectionForProvider":
    "{provider} n’a pas pu utiliser le serveur MCP {name}, car OpenBot n’a pas pu préparer sa connexion. Redémarrez OpenBot, puis réessayez.",
  "error.backend.githubToolsNotStarted":
    "{provider} n’a pas pu obtenir les outils GitHub, car GitHub n’a pas répondu. Ouvrez GitHub dans Marketplace, Apps, et reconnectez-le s’il vous le demande. Commencez ensuite une nouvelle discussion pour réessayer.",
  "error.backend.computerUseNotStarted":
    "{provider} n’a pas pu démarrer Computer Use, donc les agents ne peuvent pas utiliser d’autres apps pour le moment. Commencez une nouvelle discussion pour réessayer. Si cela échoue encore, redémarrez OpenBot et vérifiez la configuration dans Réglages, Computer Use.",
  "error.backend.mcpOAuthProxyUnavailable":
    "OpenBot n’a pas pu démarrer sa connexion locale de connexion pour ce serveur. Redémarrez OpenBot, puis réessayez.",
  "error.backend.mcpOAuthSignInNeeded":
    "La connexion à ce serveur MCP a pris fin. L’utilisateur doit se reconnecter dans OpenBot.",
  "error.backend.mcpServerUnreachable": "OpenBot n’a pas pu joindre le serveur. Vérifiez l’URL et votre réseau.",
  "error.backend.mcpServerCertificateUntrusted":
    "OpenBot ne fait pas confiance au certificat de sécurité de ce serveur. Vérifiez que l’ordinateur qui exécute OpenBot lui fait confiance. Si vous l’avez approuvé après le démarrage d’OpenBot, quittez OpenBot sur cet ordinateur et rouvrez-le.",
  "error.backend.mcpLocalServerOff":
    "Aucun serveur ne répond à {address} sur cet ordinateur. Démarrez le serveur ou activez-le dans l’app qui l’exécute, puis réessayez.",
  "error.backend.mcpServerBlocked":
    "Cet ordinateur a bloqué la connexion au serveur. Vérifiez votre pare-feu ou votre logiciel de sécurité, puis réessayez.",
  "error.backend.mcpServerIncompatible":
    "Quelque chose a répondu à cette adresse, mais pas comme un serveur MCP en Streamable HTTP. Vérifiez l’URL et mettez à jour l’app qui exécute le serveur.",
  "error.backend.mcpServerKeyNotAccepted": "Le serveur n’a pas accepté la clé API. Vérifiez la clé, puis réessayez.",
  "error.backend.mcpRemoteBridge":
    "{reason} Cette commande lance la passerelle mcp-remote. Choisissez plutôt Streamable HTTP avec l’URL {url}, et OpenBot vous connecte.",
  "error.backend.oauthNotHttps":
    "Le point de terminaison OAuth {origin} n’utilise pas https : les identifiants n’ont pas été envoyés.",
  "error.backend.oauthTooManyRedirects": "Le point de terminaison OAuth a effectué trop de redirections.",
  "error.backend.oauthRedirectOrigin":
    "Le point de terminaison OAuth a redirigé vers {origin} : les identifiants n’ont pas été transmis.",
  "error.backend.oauthTimedOut": "Le point de terminaison OAuth {origin} n’a pas répondu à temps.",
  "error.backend.oauthResponseTooLarge":
    "Le point de terminaison OAuth {origin} a envoyé une réponse trop volumineuse.",
  "error.backend.oauthResponseUnreadable": "La réponse du point de terminaison OAuth {origin} n’a pas pu être lue.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "Le point de terminaison OAuth {origin} est sur un réseau privé, mais le serveur MCP est public : les identifiants n’ont pas été envoyés.",
  "error.backend.sidebarSectionLimit": "Un serveur peut avoir jusqu’à {limit} sections de barre latérale.",
  "error.backend.sectionNameRequired": "Le nom de la section est requis.",
  "error.backend.sectionNameTooLong": "Le nom de la section est trop long.",
  "error.backend.sidebarFolderTooDeep": "Les dossiers ne peuvent avoir que trois niveaux.",
  "error.backend.sidebarFolderMoveInvalid": "Ce dossier ne peut pas être déplacé ici.",
  "error.backend.libraryFolderName": "Le nom d’un dossier doit comporter de 1 à {limit} caractères.",
  "error.backend.libraryFolderLimit": "Un serveur peut avoir jusqu’à {limit} dossiers de la Bibliothèque.",
  "error.backend.libraryFolderFileLimit": "Il y a trop de fichiers dans les dossiers de la Bibliothèque.",
  "error.backend.libraryFolderTooDeep": "Les dossiers de la Bibliothèque ne peuvent avoir que {limit} niveaux.",
  "error.backend.libraryFolderGone": "Le dossier n’existe pas ou a déjà été supprimé.",
  "error.backend.libraryFolderOtherAgent": "Un fichier ne peut aller que dans un dossier de son agent.",
  "error.backend.libraryFolderMoveInvalid": "Ce dossier ne peut pas être déplacé ici.",
  "error.backend.dashboardCardLimit": "Le Tableau de bord ne peut contenir que {limit} cartes.",
  "error.backend.dashboardCardGone": "La carte n’existe pas ou a déjà été retirée.",
  "error.backend.customWidgetLimit": "Ce serveur ne peut contenir que {limit} widgets d’écran d’accueil.",
  "error.backend.customWidgetGone": "Le widget n’existe pas ou a déjà été retiré.",
  "error.backend.customWidgetPictureGone": "L’image du widget n’existe pas ou a déjà été remplacée.",
  "error.backend.dashboardCardSize": "La carte ne peut pas avoir cette taille.",
  "error.backend.dashboardChart": "Le graphique de la carte n’est pas valide.",
  "error.backend.dashboardContent": "Le titre ou le contenu de la carte est vide ou trop long.",
  "error.backend.dashboardRefresh":
    "La mise à jour automatique nécessite une commande et un intervalle de 10 secondes à 1 jour.",
  "error.backend.dashboardPageLimit": "Le Tableau de bord ne peut contenir que {limit} pages.",
  "error.backend.dashboardPageGone": "La page n’existe pas ou a déjà été retirée.",
  "error.backend.dashboardPagePublishUnavailable": "Connectez-vous à OpenBot pour publier une page.",
  "error.backend.dashboardPageContent":
    "Le titre ou le texte de la page est vide ou trop long, ou ses sources ou sa routine ne sont pas valides.",
  "error.backend.dashboardPageMasked":
    "OpenBot masque les secrets quand il affiche une page et masquerait une partie du texte de {field} à la ligne {line}, caractère {column}. À cet endroit, un mot de passe, un code PIN ou une clé enregistrés peuvent faire partie d’un mot ou d’une couleur, ou un champ peut avoir un nom secret comme key. Modifiez cette partie, puis écrivez de nouveau la page.",
  "error.backend.workflowFolderLimit": "Un serveur peut avoir jusqu’à {limit} dossiers de workflows.",
  "error.backend.workflowFolderPlacementLimit": "Il y a trop de workflows dans les dossiers.",
  "error.backend.sectionNameDuplicate": "Les noms de section doivent être uniques.",
  "error.backend.directMessageRequired": "Écrivez d’abord un message.",
  "error.backend.directMessageTooLong": "Un message direct peut contenir jusqu’à {limit} caractères.",
  "error.backend.directMessageSelf": "Vous ne pouvez pas vous envoyer un message direct.",
  "error.backend.readBoundaryUnavailable": "La limite de lecture n’est plus disponible.",
  "error.backend.sharedFileOutside": "Le fichier partagé doit se trouver dans le dossier partagé.",
  "error.backend.sharedPathIsFolder": "Le chemin partagé est un dossier, pas un fichier.",
  "error.backend.pathIsFolder":
    "Ce lien pointe vers un dossier, pas vers un fichier. Demandez à l’agent un lien vers un fichier du dossier.",
  "error.backend.spreadsheetTooLarge":
    "Ce classeur est trop volumineux pour être modifié ici. Ouvrez-le dans une autre app.",
  "error.backend.spreadsheetSheetMissing": "Cette feuille n’est plus dans le classeur. Rouvrez le fichier.",
  "error.backend.spreadsheetEditFailed": "OpenBot n’a pas pu modifier ce classeur.",
  "error.backend.sharedPathNotFile": "Le chemin partagé n’est pas un fichier.",
  "error.backend.workspaceFileOutside": "Le fichier doit se trouver dans l’espace de travail de l’agent.",
  "error.backend.workspacePathNotFile": "Le chemin de l’espace de travail n’est pas un fichier.",
  "error.backend.workspacePathNotDirectory": "Le chemin de l’espace de travail n’est pas un dossier.",
  "error.backend.workspacePathMissing":
    "Il n’y a rien à l’emplacement {path} dans l’espace de travail de l’agent {root}.",
  "error.backend.workspacePathMissingForMember":
    "Il n’y a rien à l’emplacement {path} dans l’espace de travail de l’agent.",
  "error.backend.useChannelTaskControls": "Utilisez les commandes de tâche du canal pour cette tâche.",
  "error.backend.editFinished": "Cette modification est déjà terminée.",
  "error.backend.editCancelled": "Cette modification a été annulée : le message garde son texte d’origine.",
  "error.backend.editSaved": "Cette modification a déjà été enregistrée.",
  "error.backend.editSavedDifferent":
    "Cette modification a déjà été enregistrée avec un autre contenu. Vos changements n’ont pas été enregistrés.",
  "error.backend.useChannelTaskControlsWork": "Utilisez les commandes de tâche du canal pour le travail du canal.",
  "error.backend.steerTurnChanged": "Le tour actif a changé avant que ce message puisse l’orienter.",
  "error.backend.steerUnsupported":
    "Ce fournisseur ne peut pas orienter un tour en cours. Votre message reste dans la file.",
  "error.backend.steerRoutineRun":
    "Une routine est en cours. Votre message reste dans la file et démarre après la routine.",
  "error.backend.steerQueuedOnly": "Seuls les messages en file d’attente peuvent orienter le tour.",
  "error.backend.promptInactive": "Cette question n’est plus active.",
  "error.backend.promptAnswerMismatch": "Une réponse ne correspond à aucune question active.",
  "error.backend.approvalInactive": "Cette approbation n’est plus active.",
  "error.backend.feedbackNeedsPhone":
    "Seule l'app OpenBot du téléphone peut envoyer ce rapport, car elle ajoute la version et le journal d'assistance du téléphone. Ouvre cette discussion sur le téléphone. Si tu y vois ce message, mets à jour l'app du téléphone.",
  "error.backend.takeoverInactive": "Cette prise de contrôle du navigateur n’est plus active.",
  "error.backend.authSubmitting": "L’envoi de l’authentification est déjà en cours.",
  "error.backend.apiKeyListFailed": "OpenBot n’a pas pu lire les clés d’API enregistrées.",
  "error.backend.apiKeySaveFailed": "OpenBot n’a pas pu enregistrer la clé d’API. Réessayez.",
  "error.backend.apiKeySaving": "La clé d’API est déjà en cours d’enregistrement.",
  "error.backend.apiKeyAnswerUnreadable":
    "OpenBot n’a pas pu lire la clé d’API. Saisissez une clé de 8 000 caractères au plus, puis choisissez qui peut l’utiliser.",
  "error.backend.authRequestInactive": "Cette demande d’authentification sécurisée n’est plus active.",
  "error.backend.secureAuthUnavailable": "L’authentification sécurisée est indisponible.",
  "error.backend.browserUrlRequired": "Une URL de navigateur est requise.",
  "error.backend.browserUrlTooLong": "L’URL du navigateur est trop longue.",
  "error.backend.browserTabLimit": "Le navigateur peut avoir jusqu’à {limit} onglets ouverts.",
  "error.backend.browserProfileMissing":
    "Le profil de navigateur de cet agent n’existe plus. Choisissez un autre profil dans les réglages de l’agent.",
  "error.backend.browserProfileNotFound": "Ce profil de navigateur n’existe plus.",
  "error.backend.browserProfileNameTaken": "Un profil de navigateur porte déjà ce nom.",
  "error.backend.browserSessionInUse": "Un onglet utilise encore cette session de navigateur. Réessayez.",
  "error.backend.browserProfileLimit": "Vous pouvez avoir jusqu’à {limit} profils de navigateur.",
  "error.backend.browserProxyNotFound": "Ce proxy n’existe plus.",
  "error.backend.browserProxyAddressInvalid":
    "Saisissez une adresse de proxy, par exemple socks5://host:1080 ou http://user:password@host:3128.",
  "error.backend.browserProxyLimit": "Vous pouvez avoir jusqu’à {limit} proxys.",
  "error.backend.browserProxyTaken": "Un proxy avec cette adresse existe déjà.",
  "error.backend.browserProxyChanged": "Ce proxy a changé après son ouverture. Vérifiez-le à nouveau, puis réessayez.",
  "error.backend.browserProxyUnreachable": "Le proxy {name} ne répond pas, la page ne s’est donc pas ouverte.",
  "error.backend.browserProxySignInRefused":
    "Le proxy {name} a refusé l’identification, la page ne s’est donc pas ouverte.",
  "error.backend.browserSystemProxyFailed":
    "Le proxy des réglages de l’ordinateur qui exécute OpenBot ne répond pas ou a refusé la connexion, la page ne s’est donc pas ouverte. Vérifiez les réglages de proxy de cet ordinateur.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "Le site ou le proxy des réglages de l’ordinateur qui exécute OpenBot a fermé la connexion sans réponse, la page ne s’est donc pas ouverte. Si aucun site ne s’ouvre, vérifiez les réglages de proxy de cet ordinateur.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "Le site ou le proxy de ce profil de navigateur a fermé la connexion sans réponse, la page ne s’est donc pas ouverte. Si aucun site ne s’ouvre, vérifiez le proxy du profil.",
  "error.backend.browserProxyComputerUnreachable":
    "L’ordinateur de ce profil ne répond pas, la page ne s’est donc pas ouverte.",
  "error.backend.browserProxyMemberComputerOffline":
    "L’ordinateur de {name} est hors ligne, la page ne s’est donc pas ouverte. Ouvrez OpenBot sur cet ordinateur. Un propriétaire ou un administrateur peut aussi régler le proxy de ce profil de navigateur sur « Automatique ».",
  "error.backend.browserProxyComputerOffline":
    "L’ordinateur de ce profil est hors ligne, la page ne s’est donc pas ouverte. Ouvrez OpenBot sur cet ordinateur. Un propriétaire ou un administrateur peut aussi régler le proxy de ce profil de navigateur sur « Automatique ».",
  "error.backend.browserProxyComputerSiteNotFound":
    "L’ordinateur de ce profil ne trouve pas ce site, la page ne s’est donc pas ouverte. Vérifiez l’adresse. Si aucun site ne s’ouvre, vérifiez la connexion internet de cet ordinateur.",
  "error.backend.browserProxyComputerSiteNoAnswer":
    "Ce site ne répond pas à l’ordinateur de ce profil, la page ne s’est donc pas ouverte. Réessayez plus tard. Si aucun site ne s’ouvre, vérifiez la connexion internet de cet ordinateur.",
  "error.backend.browserProxyComputerLocalAddress":
    "L’ordinateur utilisé par ce profil n’ouvre que des sites publics. Il n’ouvre pas les adresses d’un réseau local, donc la page ne s’est pas ouverte.",
  "error.backend.browserCertificateUntrusted":
    "Le certificat de sécurité de ce site n’est pas fiable, la page ne s’est donc pas ouverte.",
  "error.backend.browserLowMemory":
    "Ce serveur manque de mémoire : le navigateur ne peut pas ouvrir un autre onglet. Fermez un onglet, ou attendez la fin du travail des autres agents.",
  "error.backend.browserNoMemory":
    "Ce serveur n'a presque plus de mémoire : le navigateur ne peut pas ouvrir d'onglet pour le moment. Attendez la fin du travail des autres agents, puis réessayez.",
  "error.backend.browserOpenFailed": "Impossible d’ouvrir {url} : {reason}",
  "error.backend.popupSecureInput":
    "Les fenêtres contextuelles sont bloquées pendant une saisie sécurisée. Terminez ou annulez la saisie sécurisée, puis réessayez depuis la page.",
  "error.backend.popupUnsupportedType":
    "Ce type de fenêtre contextuelle n’est pas pris en charge. Utilisez un lien normal ou un bouton de connexion de la page.",
  "error.backend.popupUnsupportedAddress":
    "Cette fenêtre contextuelle utilise une adresse non prise en charge. Utilisez une option de connexion HTTP ou HTTPS de la page.",
  "error.backend.popupTabLimit":
    "La limite d’onglets du navigateur est atteinte. Fermez un onglet, puis réessayez depuis la page.",
  "error.backend.popupLoadFailed":
    "La fenêtre contextuelle n’a pas pu se charger. Réessayez la connexion depuis la page d’origine.",
  "error.backend.browserTabNotFound": "Onglet de navigateur introuvable.",
  "error.backend.authActive": "L’authentification est déjà active.",
  "error.backend.authWebPageRequired": "L’authentification sécurisée nécessite HTTP/HTTPS.",
  "error.backend.authDigitsRange": "Les codes d’authentification doivent comporter de 4 à 12 chiffres.",
  "error.backend.authExpired": "La demande d’authentification a expiré.",
  "error.backend.authDigitsRequired": "Saisissez le nombre de chiffres demandé.",
  "error.backend.browserViewProtected": "La vue du navigateur est protégée pendant l’authentification.",
  "error.backend.browserPreviewPageChanged": "La page du navigateur a changé pendant l’aperçu. Réessayez.",
  "error.backend.browserInputProtected": "La saisie du navigateur est protégée pendant l’authentification.",
  "error.backend.mcpServerHttpCredentials":
    "Le serveur a répondu {status}. Vérifiez la clé d’API ou les autres identifiants.",
  "error.backend.mcpServerHttpUrl":
    "Le serveur a répondu {status}. Vérifiez l’URL. Le lien est peut-être erroné, expiré ou supprimé.",
  "error.backend.mcpServerTemporaryFailure":
    "{host} rencontre un problème en ce moment. Réessayez dans quelques minutes.",
  "error.backend.mcpServerBlocksNetwork":
    "{host} bloque les connexions depuis le réseau de l’ordinateur qui exécute OpenBot. Se reconnecter ne sert à rien. Réessayez plus tard ou utilisez un autre réseau.",
  "error.backend.mcpServerBearerKey":
    "Ce serveur utilise une clé d’API, pas une connexion. Dans En-têtes, mettez Authorization comme clé et, comme valeur, Bearer, une espace, puis votre clé d’API.",
  "error.backend.mcpSignInAppUrl": "L’app de connexion nécessite une URL de serveur valide.",
  "error.backend.mcpSignInAppClientId": "Saisissez l’ID client de l’app de connexion.",
  "error.backend.mcpSignInAppIssuerChanged":
    "Le serveur de connexion de ce serveur MCP a changé : OpenBot ne lui a pas envoyé l’app de connexion. Si ce changement est correct, supprimez l’app de connexion et ajoutez-la à nouveau.",
  "error.backend.mcpSignInAppNoServer":
    "Enregistrez ce serveur MCP comme serveur URL avant d’ajouter une app de connexion.",
  "error.backend.mcpSignInAppUnavailable": "Cet ordinateur ne peut pas conserver d’app de connexion.",
  "error.backend.taskMoveRefused": "Seul un message envoyé uniquement à cet agent peut s’exécuter comme tâche.",
  "error.backend.taskNotFound": "Cette tâche n’est pas disponible.",
  "error.backend.taskClosed": "Cette tâche est fermée. Rouvrez-la pour envoyer un message.",
  "error.backend.taskStillRunning": "Cette tâche est toujours en cours. Attendez qu’elle s’arrête, puis fermez-la.",
  "error.backend.threadNotFound": "Ce fil n’est pas disponible.",
  "error.backend.threadStillRunning": "Ce fil est toujours en cours. Arrêtez-le, puis réessayez.",
  "error.backend.threadArchived": "Ce fil est archivé. Restaurez-le pour envoyer un message.",
  "error.backend.threadTitleRequired": "Donnez un titre court au fil.",
  "error.backend.threadOpenLimitReached":
    "Cet agent a {count} fils ouverts. Archivez un fil, puis lancez-en ou restaurez-en un autre.",
  "error.backend.threadRemoteUnsupported": "Les fils sont disponibles uniquement pour les agents de cet ordinateur.",
  "error.backend.branchSourceBusy": "Arrêtez le tour en cours avant de créer une branche de ce chat.",
  "error.backend.branchMessageNotFound":
    "Vous pouvez créer une branche uniquement à partir d'une réponse terminée de l'agent.",
  "error.backend.branchRemoteUnsupported":
    "Les branches sont disponibles uniquement pour les agents de cet ordinateur.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "Pour supprimer ce rapport, demandez à l’agent de le supprimer.",
  "error.backend.threadMoveRefused":
    "Seul un message envoyé uniquement à cet agent peut s’exécuter dans un nouveau fil.",
  "error.backend.taskTitleRequired": "Donnez un titre court à la tâche.",
  "error.backend.taskToolInvalid":
    "Donnez à la tâche un titre de 120 caractères au plus et des consignes qui disent quoi faire.",
  "error.backend.taskControlInvalid":
    "Indiquez le taskId d’une tâche que vous avez lancée. Un message doit aussi contenir du texte.",
  "error.backend.taskOwnChatOnly":
    "Lancez une tâche uniquement depuis votre propre discussion. Un canal, une conversation de messagerie ou une autre tâche ne peut pas en lancer.",
  "error.backend.taskUnfinishedLimit":
    "Cet agent a déjà {count} tâches non terminées. Lancez une autre tâche quand l’une d’elles se termine.",
  "error.backend.taskOpenLimitReached":
    "Cet agent a {count} tâches ouvertes. Fermez une tâche, puis lancez-en ou ouvrez-en une autre.",
  "error.backend.taskRemoteUnsupported": "Les tâches sont disponibles uniquement pour les agents de cet ordinateur.",
  "error.backend.taskMessageFailed": "OpenBot n’a pas pu envoyer le message à la tâche. Réessayez plus tard.",
  "error.backend.taskStartFailed": "OpenBot n’a pas pu lancer la tâche. Faites plutôt le travail dans ce tour.",
  "error.backend.uiBlockActionRunning": "OpenBot est encore en train de le faire. Attends la fin.",
  "error.backend.gmailDraftChanged":
    "Le brouillon a changé après qu'OpenBot l'a affiché, il n'a donc pas été envoyé. Demande à l'agent de l'afficher à nouveau.",
  "error.backend.gmailSendFailed": "Gmail n'a pas envoyé le brouillon : {reason}",
  "error.backend.outlookSendFailed": "Outlook n'a pas envoyé le brouillon : {reason}",
  "error.backend.memorySourceSignedOut":
    "{name} n’est pas connecté pour cet agent. Demandez à l’utilisateur de se reconnecter dans vos réglages.",
  "error.backend.memorySourceUnavailable":
    "{name} n’est pas disponible pour cet agent. Demandez à l’utilisateur de le reconnecter dans vos réglages.",
  "error.backend.webhookDomainInvalid": "Saisissez un nom de domaine, par exemple hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "OpenBot n’a pas pu joindre https://{domain}. Vérifiez l’enregistrement DNS et le certificat TLS, puis réessayez.",
  "error.backend.webhookDomainNotForwarded":
    "{domain} n’envoie pas les requêtes webhook sans modification à hooks.openbot.run. Vérifiez le proxy, puis réessayez.",
  "error.backend.dashboardPageChanged": "La page du tableau de bord a changé. Vérifiez-la et réessayez.",
} as const satisfies PartialTranslation<typeof source>;
