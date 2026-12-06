import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/agent";

export const messages = {
  "status.agent.mcpToolApproval": "Utiliser l’app {app} : {tool}",
  "status.agent.claudeWriteOutside":
    "Écrire {path}, hors de l’espace de travail de l’agent, du dossier partagé et des dossiers temporaires.",
  "status.agent.contextCleared": "Contexte effacé. Une nouvelle discussion commence ici.",
  "status.agent.instructionsChanged": "A mis à jour ses instructions",
  "status.agent.modelSwitchedForLimit": "Limite d’utilisation atteinte. Passage à {model}.",
  "status.agent.modelReturnedAfterLimit": "Limite d’utilisation terminée. Retour à {model}.",
  "status.agent.routineSkippedRunOpen": "Non exécutée : la dernière exécution n’était pas terminée",
  "status.agent.routineSkippedUsageLimit": "Non exécutée : limite d’utilisation atteinte",
  "status.agent.modelSwitchedForError": "Erreur du fournisseur. Passage à {model}.",
  "status.agent.modelSwitchedForErrorReason": "Passage à {model} après une erreur du fournisseur : {reason}",
  "status.agent.providerFailureNetwork": "OpenBot n’a pas pu se connecter au fournisseur.",
  "status.agent.providerFailureTimeout": "Le fournisseur n’a pas répondu à temps.",
  "status.agent.providerFailureRateLimit": "Le fournisseur a reçu trop de requêtes.",
  "status.agent.providerFailureService": "Le service du fournisseur n’était pas disponible.",
  "status.agent.providerFailureAuth": "Le fournisseur n’a pas accepté la connexion.",
  "status.agent.providerFailurePermission": "Le fournisseur a refusé la requête.",
  "status.agent.modelSwitchedForSpentBalance":
    "{previous} n’a plus de crédits. Passage à {model}. Pour l’utiliser à nouveau, ajoutez des crédits, puis sélectionnez-le.",
  "status.agent.modelSwitchedForNoLicense":
    "Google indique que votre compte ne peut pas utiliser {previous}. Passage à {model}. Pour réessayer, sélectionnez-le.",
  "status.agent.modelReturnedAfterError": "Retour à {model} après l’erreur du fournisseur.",
  "status.agent.modelSwitchedForRemovedModel": "{previous} n'est plus disponible. Passage à {model}.",
  "status.agent.marketplaceSuggested": "Application de la Marketplace suggérée : {app}.",
  "status.agent.settingShown": "Réglage montré : {setting}.",
  "status.agent.channelMemberAdded": "{agent} a ajouté {member} au canal. {person} l’a demandé.",
  "status.agent.channelMemberRemoved": "{agent} a retiré {member} du canal. {person} l’a demandé.",
  "status.agent.channelInstructionsChanged": "{agent} a modifié les instructions du canal. {person} l’a demandé.",
  "status.agent.channelRoutineCreated": "{agent} a créé la routine {routine}. {person} l’a demandé.",
  "status.agent.channelRoutineUpdated": "{agent} a modifié la routine {routine}. {person} l’a demandé.",
  "status.agent.channelRoutineDeleted": "{agent} a supprimé la routine {routine}. {person} l’a demandé.",
  "status.agent.channelTaskCancelled": "{agent} a annulé la tâche « {task} » et ses sous-tâches. {person} l’a demandé.",
  "status.agent.screenCaptureScreen": "Capturer l’écran principal et envoyer l’image au modèle de l’agent.",
  "status.agent.screenCaptureChannel":
    "L’image s’affiche dans le canal {channel}, et chaque membre de ce serveur qui lit le canal peut la voir.",
  "status.agent.creditImageApproval": "Générer une image avec {model}. Cela coûte {credits} crédits.",
  "status.agent.creditVideoApproval": "Générer une vidéo avec {model}. Cela coûte {credits} crédits.",
  "status.agent.creditMediaChannel":
    "Le résultat s’affiche dans le canal {channel}, et chaque membre de ce serveur qui lit le canal peut le voir.",
  "status.agent.creditsHoldBalance": "Cela utilise {credits} crédits, et le solde est de {balance} crédits.",
  "status.agent.creditsHoldAgentsOff": "Les agents de ce serveur ne peuvent pas utiliser de crédits.",
  "status.agent.screenCapturePermissionNext":
    "macOS peut ensuite vous demander d’autoriser l’enregistrement de l’écran pour OpenBot.",
  "status.agent.screenCaptureDisplay": "Capturer l’écran {name} et envoyer l’image au modèle de l’agent.",
  "status.agent.screenCaptureWindow": "Capturer la fenêtre {name} et envoyer l’image au modèle de l’agent.",
  "status.agent.screenCaptureRegion":
    "Capturer la zone de l’écran à {x}, {y}, {width} × {height} points et envoyer l’image au modèle de l’agent.",
  "status.agent.reportProblem":
    "Ceci devient une issue GitHub publique, avec la version de l'app et ton système. Ton nom n'apparaît pas.",
  "status.agent.reportPhoneProblem":
    "Ceci devient une issue GitHub publique, avec la version de l'app, ton système, ainsi que la version, le système et le journal d'assistance de ton téléphone. Ton nom n'apparaît pas.",
  "status.agent.sendIdea": "Ceci devient une issue GitHub publique. Votre nom n'est pas affiché.",
  "status.agent.feedbackRecentErrors": "Erreurs récentes dans le chat :",
  "status.agent.feedbackSameAs": "S'ajoute à l'issue #{issue}",
  "status.agent.feedbackSent": "Envoyé à l'équipe OpenBot : {title}",
  "status.agent.feedbackWithdrawn": "Supprimé de GitHub : {title}",
  "status.agent.feedbackWithdrawCommand": "Supprimer le rapport #{issue} de GitHub",
  "status.agent.feedbackWithdrawReason":
    "Plus personne ne pourra voir ce rapport sur GitHub. Vous ne pourrez pas annuler. Pour le corriger, l’agent peut envoyer un rapport corrigé.",
  "status.agent.feedbackWithdrawing": "Suppression de votre rapport de GitHub…",
  "status.agent.serverInstallCommand":
    "Créer une commande à usage unique qui installe OpenBot sur un autre ordinateur comme serveur {name} et le connecte à ton compte. L'agent l'exécute là-bas.",
  "status.agent.serverInstallCard": "Commande d'installation pour le serveur {name}",
  "status.agent.browserProfileNamed":
    "Déplacer {agents} vers le profil de navigateur {profile}. Ils reçoivent ses connexions et ses cookies. Leurs onglets ouverts se ferment.",
  "status.agent.commitCoAuthorOff": "Ne plus ajouter OpenBot comme coauteur des commits de tous les agents.",
  "status.agent.commitCoAuthorOn": "Ajouter de nouveau OpenBot comme coauteur des commits de tous les agents.",
  "status.agent.browserProfileNew":
    "Créer le nouveau profil de navigateur {profile} et y déplacer {agents}. Il n'a aucune connexion. Leurs onglets ouverts se ferment.",
  "status.agent.browserProfileShared":
    "Déplacer {agents} vers le profil de navigateur partagé. Ils reçoivent ses connexions et ses cookies. Leurs onglets ouverts se ferment.",
  "status.agent.browserProfileOwn":
    "Donner à {agents} un profil de navigateur propre à chacun. Leurs onglets ouverts se ferment.",
  "status.agent.addFolders": "Autoriser {agent} à modifier les fichiers dans {folders}.",
  "status.agent.newAgentFolders": "Créer l’agent {agent} et l’autoriser à modifier les fichiers dans {folders}.",
  "status.agent.feedbackSending": "Envoi de vos commentaires à l’équipe OpenBot…",
  "status.agent.workflowDelete":
    "Supprimer le workflow {title} avec ses exécutions et ses versions. Ses étapes en cours s'arrêtent.",
  "status.agent.deleteAgents":
    "Supprimer {agents} avec leurs discussions et leurs fichiers. Cette action est irréversible.",
  "status.agent.nearSignatureReceived": "OpenBot a reçu la signature. Vous pouvez fermer cet onglet.",
  "status.agent.nearSignatureUnknown": "OpenBot n’attend pas cette signature. Recommencez depuis OpenBot.",
  "status.agent.nearPayment":
    "Payer {amount} {symbol} à {recipient} depuis le portefeuille crypto, pour {domain} : {reason}",
  "status.agent.nearPaymentSending": "Paiement de {amount} pour {domain} : {reason}",
  "status.agent.nearPaymentPaid": "{amount} payé pour {domain} : {reason}",
  "status.agent.nearPaymentNotPaid": "Non payé : {amount} pour {domain} : {reason}",
  "status.agent.nearPaymentUncertain": "Non confirmé : {amount} pour {domain} : {reason}",
  "status.agent.nearSummaryCreate":
    "Tous les agents peuvent payer jusqu’à {amount} USD par jour. Vous pourrez le modifier plus tard dans OpenBot.",
  "status.agent.nearSummaryGrant":
    "Autoriser cette app OpenBot à payer depuis le portefeuille pendant {days} jours, selon vos règles.",
  "status.agent.nearSummaryBudget": "Passer le budget quotidien du portefeuille à {amount} USD.",
  "status.agent.nearSummaryAutoPay":
    "Autoriser OpenBot à payer sans votre signature quand une règle de paiement le permet. Les autres paiements vous sont toujours demandés dans le chat.",
  "status.agent.nearSummaryManualPay":
    "Il ne reste aucune règle de paiement. OpenBot vous demandera de nouveau votre signature pour chaque paiement.",
  "status.agent.nearSummaryPayment": "Approuver le paiement de {amount} à {recipient}.",
  "status.agent.nearSummaryFreeze":
    "Les agents ne peuvent pas payer depuis ce portefeuille tant que vous n’avez pas repris les paiements.",
  "status.agent.nearSummaryUnfreeze": "Les agents peuvent de nouveau payer depuis ce portefeuille, selon vos règles.",
  "status.agent.screenCaptureProgress": "Demande de capture d’écran…",
  "status.agent.screenCaptureReviewing": "Analyse de la capture d’écran…",
  "status.agent.browserOpening": "Ouverture d’une page web…",
  "status.agent.browserReading": "Lecture de la page web…",
  "status.agent.browserClicking": "Clic sur la page web…",
  "status.agent.browserTyping": "Saisie sur la page web…",
  "status.agent.browserActing": "Utilisation de la page web…",
  "status.agent.browserPaying": "Envoi du paiement…",
  "status.agent.browserReviewing": "Analyse de la page web…",
  "status.agent.memoriesSearching": "Recherche dans ses souvenirs…",
  "status.agent.chatsSearching": "Recherche dans ses anciennes discussions…",
  "status.agent.memoriesSearched": {
    one: "Souvenirs consultés : {count} trouvé",
    other: "Souvenirs consultés : {count} trouvés",
  },
  "status.agent.memoriesUpdating": "Mise à jour de ses souvenirs…",
  "status.agent.skillUsing": "Utilisation de la compétence {name}…",
  "status.agent.backdropSetting": "Changement de l’arrière-plan…",
  "status.agent.dashboardUpdating": "Mise à jour du Tableau de bord…",
  "status.agent.skillReading": "Lecture d’une compétence…",
  "status.agent.toolStepFailed":
    "Une étape d’outil a échoué ; analyse du résultat et recherche de la prochaine tentative…",
  "status.agent.toolResultReviewing": "Analyse du dernier résultat d’outil…",
  "status.agent.sourcesSearching": "Recherche d’informations récentes…",
  "status.agent.sourcesReviewing": "Analyse des sources et des informations trouvées…",
  "status.agent.informationGathering": "Récupération des informations pertinentes…",
  "status.agent.informationReviewing": "Analyse des informations récupérées…",
  "status.agent.workChecking": "Vérification du travail…",
  "status.agent.workReviewing": "Analyse des résultats de vérification…",
  "status.agent.changesMaking": "Application des modifications demandées…",
  "status.agent.changesReviewing": "Analyse des modifications effectuées…",
  "status.agent.agentCoordinating": "Coordination avec un autre agent…",
  "status.agent.agentResponseReviewing": "Analyse de la réponse de l’autre agent…",
  "status.agent.commandRunningUnnamed": "Exécution d’une commande…",
  "status.agent.toolStepWorking": "Traitement de l’étape assistée par outil suivante…",
  "status.agent.webSearching": "Recherche sur le web de « {query} »…",
  "status.agent.urlFetching": "Ouverture de {host}…",
  "status.agent.fileReading": "Lecture de {name}…",
  "status.agent.filesReading": "Lecture des fichiers…",
  "status.agent.filesListing": "Examen de {path}…",
  "status.agent.filesLooking": "Examen des fichiers…",
  "status.agent.textSearching": "Recherche de « {query} »…",
  "status.agent.filesSearchingText": "Recherche dans les fichiers…",
  "status.agent.folderSizesMeasuring": "Mesure de la taille des dossiers…",
  "status.agent.diskSpaceChecking": "Vérification de l’espace disque libre…",
  "status.agent.processesChecking": "Vérification des processus en cours…",
  "status.agent.gitChecking": "Vérification du dépôt Git…",
  "status.agent.commandRunning": "Exécution de {program}…",
  "status.agent.memoryChanges": "Souvenirs : {saved} enregistrés, {updated} mis à jour, {forgotten} oubliés.",
  "status.agent.memoryChangesWithConflicts":
    "Souvenirs : {saved} enregistrés, {updated} mis à jour, {forgotten} oubliés, {notChanged} non modifiés, car un autre fil les a modifiés avant.",
  "status.agent.mcpToolCall": "Exécuter l’outil {tool} du serveur MCP {name}.",
  "status.agent.uiBlockClosedByMessage": "Fermé par un nouveau message",
  "status.agent.location.field": "Votre position",
  "status.agent.location.placeholder": "Ville, adresse ou lieu",
  "status.agent.location.submit": "Partager",
  "status.agent.location.shared": "Position partagée",
  "status.agent.nextStepContinues": "L’agent s’est arrêté avant l’étape suivante. Il continue ({current} sur {limit}).",
  "status.agent.planContinues": "Le plan a des étapes en cours. L’agent continue ({current} sur {limit}).",
  "status.agent.planStopped":
    "L’agent s’est arrêté avec des étapes en cours dans son plan. Envoyez un message pour continuer.",
  "status.agent.turnStopped": "L’agent s’est arrêté.",
  "status.agent.continuationLimitReached":
    "L’agent s’est arrêté avant la fin de la demande. Il ne peut plus continuer seul. Envoyez un message pour continuer.",
  "status.agent.compactionContinues":
    "La connexion s’est interrompue pendant que l’agent compactait son contexte. L’agent continue.",
  "status.agent.providerExitContinues": "L’agent s’est arrêté avant de finir sa réponse. L’agent continue.",
  "status.agent.branchTitle": "Chat dérivé",
} as const satisfies PartialTranslation<typeof source>;
