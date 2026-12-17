import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/workflow";

export const messages = {
  "error.workflow.missing": "Ce workflow n’existe plus.",
  "error.workflow.versionMissing": "Cette version du workflow n’existe plus.",
  "error.workflow.annotation": "Les textes, les notes et les formes ne peuvent pas avoir de connexions.",
  "error.workflow.port": "Une étape ne peut pas recevoir ce type d’entrée.",
  "error.workflow.unknownValue":
    "Cet OpenBot ne connaît pas un réglage d’une étape. Mettez à jour OpenBot, puis réessayez.",
  "error.workflow.branch": "Seule une condition peut avoir des connexions oui et non.",
  "error.workflow.conditionBranch": "Chaque connexion d’une condition doit être oui ou non.",
  "error.workflow.duplicateEdge": "Ces deux étapes ont déjà cette connexion.",
  "error.workflow.serverTooOld":
    "Ce serveur ne prend pas en charge les workflows. Mettez à jour OpenBot sur l’ordinateur qui l’exécute.",
  "error.workflow.newerSteps":
    "Ce workflow contient des étapes d’une version plus récente d’OpenBot. Mettez OpenBot à jour pour le modifier.",
  "error.workflow.nodeUnsupported":
    "Cette version d’OpenBot ne peut pas encore exécuter les étapes d’image, de fichier et de message.",
  "error.workflow.approvalAlone":
    "Une étape d’approbation ne peut pas s’exécuter seule. Lance le workflow, ou lance-le à partir de cette étape.",
  "error.workflow.interrupted": "OpenBot s’est arrêté pendant cette étape. Relancez-la.",
  "error.workflow.agentMissing": "Choisissez un agent pour cette étape.",
  "error.workflow.handoffFailed": "OpenBot n’a pas pu envoyer cette étape à son agent.",
  "error.workflow.agentStepEnded": "Le message à l’agent a été supprimé avant sa réponse.",
  "error.workflow.agentStepStopped": "L’agent s’est arrêté avant de répondre à cette étape. Relancez l’étape.",
  "error.workflow.conditionUnclear": "Le modèle n’a pas répondu oui ou non.",
  "error.workflow.answerInvalid":
    "La réponse n’avait pas les champs demandés par cette étape : {fields}. Relancez l’étape.",
  "error.workflow.answerSetup":
    "Les champs de réponse de ce workflow posent un problème ici : {fields}. Corrige le workflow, puis relance l’étape.",
  "error.workflow.answerSourceEnded":
    "Ces champs n’ont pas de valeur, car l’étape qui les fournit ne s’est pas terminée : {fields}. Relance d’abord cette étape.",
  "error.workflow.runInputInvalid":
    "L’entrée de l’exécution ne correspond pas aux champs de réponse du déclencheur : {fields}. Envoie un objet JSON avec ces champs.",
  "error.workflow.sourceNotDone":
    "Une étape précédente a échoué ou a été arrêtée lors de sa dernière exécution. Relance d’abord cette étape.",
  "error.workflow.checkInvalid": "La vérification de cette étape n’est pas valide. Corrigez-la, puis relancez l’étape.",
  "error.workflow.modelFailed": "Le modèle n’a pas pu répondre. Relancez l’étape.",
  "error.workflow.modelTimedOut":
    "Le modèle n’a pas répondu à temps. Choisissez un effort plus bas ou un modèle plus rapide pour cette étape, puis relancez-la.",
  "error.workflow.modelToolUse":
    "Le modèle a essayé d’utiliser un outil, mais cette étape ne peut répondre qu’avec du texte. Relancez l’étape ou choisissez un autre modèle pour elle.",
  "error.workflow.modelImageUnsupported":
    "Le modèle de cette étape ne peut pas lire les images. Choisissez un modèle qui le peut, ou supprimez la connexion de l’image.",
  "error.workflow.modelImageType":
    "Une étape de modèle ne lit que les images PNG, JPEG, GIF et WebP. Connectez une image de l’un de ces types.",
  "error.workflow.modelUnavailable":
    "Le modèle de cette étape n’est pas disponible. Choisissez un autre modèle pour cette étape.",
  "error.workflow.providerBusy": "Le fournisseur est occupé. Attendez quelques minutes, puis relancez l’étape.",
  "error.workflow.providerOffline":
    "OpenBot n’a pas pu joindre le fournisseur. Vérifiez la connexion internet, puis relancez l’étape.",
  "error.workflow.providerBilling":
    "Le compte n’a plus de crédit, ou son forfait n’inclut pas ce modèle. Vérifiez le forfait, ou choisissez un autre modèle.",
  "error.workflow.modelRefused": "Le fournisseur ne permet pas ce modèle pour ce compte. Choisissez un autre modèle.",
  "error.workflow.modelRefusedReason":
    'Choisissez un autre modèle. Le fournisseur ne permet pas ce modèle pour ce compte : "{reason}"',
  "error.workflow.contentBlocked":
    "Le fournisseur a bloqué l’entrée. Modifiez l’entrée ou le prompt, puis relancez l’étape.",
  "error.workflow.inputTooLong":
    "L’entrée est trop longue pour ce modèle. Raccourcissez-la, ou choisissez un autre modèle.",
  "error.workflow.requestRefused": "Le fournisseur n’a pas accepté cette étape. Choisissez un autre modèle.",
  "error.workflow.requestRefusedReason":
    'Choisissez un autre modèle. Le fournisseur n’a pas accepté cette étape : "{reason}"',
  "error.workflow.providerRefused":
    'Choisissez un autre modèle, ou relancez l’étape. Le fournisseur a dit : "{reason}"',
  "error.workflow.modelBusy": "Une autre requête au modèle est en cours. Relancez l’étape bientôt.",
  "error.workflow.mediaFailed": "Le modèle n’a pas pu créer l’image ou la vidéo. Relancez l’étape.",
  "error.workflow.mediaNotMade": "Le modèle n’a pas créé l’image ou la vidéo. Sa réponse : {answer}",
  "error.workflow.pictureMissing": "L’image n’est plus sur le serveur. Envoyez-la de nouveau.",
  "error.workflow.pictureType": "Utilisez une image PNG, JPEG ou WebP.",
  "error.workflow.assetType":
    "Utilisez une image PNG, JPEG ou WebP, une vidéo MP4 ou MOV, ou un fichier audio MP3, M4A, WAV, AAC, OGG ou FLAC.",
  "error.workflow.mediaInputMissing": "Une image d’une étape précédente n’est pas disponible. Relancez cette étape.",
  "error.workflow.mediaEmptyRequest":
    "Écrivez une description, ou exécutez les étapes précédentes pour qu’un texte ou une image arrive.",
  "error.workflow.mediaInputNotImage":
    "Cette étape n’accepte que des images, pas des vidéos. Supprimez la connexion depuis la vidéo.",
  "error.workflow.mediaInputNotClip":
    "Cette entrée n’accepte que des vidéos et des fichiers audio. Supprimez la connexion depuis le fichier.",
  "error.workflow.stepMissing": "Cette étape n’existe plus.",
  "error.workflow.nodeMissing": "Cette étape n’est pas dans le workflow.",
  "error.workflow.runMissing": "Cette exécution n’existe plus.",
  "error.workflow.queuedMissing": "Cet événement en attente n'existe plus.",
  "error.workflow.githubItemBusy":
    "Une exécution pour cette issue ou cette pull request est encore ouverte. Cet événement démarre quand cette exécution se termine.",
  "error.workflow.notRetryable": "Seule une étape en échec ou arrêtée peut être relancée.",
  "error.workflow.noDecision": "Cette étape n’attend pas de décision.",
  "error.workflow.outputPlaceMissing": "Choisissez un lieu de messagerie pour cette sortie.",
  "error.workflow.outputChannelMissing": "Choisissez un canal pour cette sortie.",
  "error.workflow.outputChannelFailed": "OpenBot n’a pas pu publier le résultat dans le canal. Relancez l’étape.",
  "error.workflow.discordNoMessage":
    "Cette sortie agit sur le message Discord qui a lancé l’exécution. Lancez l’exécution depuis une mention Discord ou choisissez Publier dans un salon.",
  "error.workflow.slackNoMessage":
    "Cette sortie agit sur le message Slack qui a lancé l’exécution. Lancez l’exécution depuis une mention Slack ou choisissez Publier dans un salon.",
  "error.workflow.telegramNoMessage":
    "Cette sortie agit sur le message Telegram qui a lancé l’exécution. Lancez l’exécution depuis une mention Telegram ou choisissez Publier dans la discussion.",
  "error.workflow.emailNoMessage":
    "Cette sortie répond à l’e-mail qui a lancé l’exécution. Lancez l’exécution depuis un nouvel e-mail dans cette boîte mail ou choisissez Nouvel e-mail.",
  "error.workflow.emailNoRecipient": "Ajoutez une adresse dans À.",
  "error.workflow.emailNoSubject": "Ajoutez un objet à l’e-mail.",
  "error.workflow.emailMailboxGone":
    "La boîte mail de cette sortie a été supprimée. Choisissez à nouveau une boîte mail.",
  "error.workflow.emailOff":
    "OpenBot ne peut pas se connecter à la boîte mail pour le moment. Vérifiez la boîte mail dans E-mail, puis réessayez.",
  "error.workflow.emailRefused":
    "Le serveur de messagerie a refusé l’e-mail. Vérifiez les adresses et la taille de l’e-mail.",
  "error.workflow.emailUncertain":
    "L’e-mail s’est arrêté en route. Il a peut-être été envoyé. Regardez dans le dossier Envoyés avant de réessayer.",
  "error.workflow.emailDisabled":
    "L’e-mail est désactivé sur ce serveur. Un propriétaire ou un administrateur peut l’activer dans les paramètres du serveur.",
  "error.workflow.outputConnectionOff":
    "La connexion de messagerie de cette sortie est désactivée ou supprimée. Choisissez à nouveau un lieu.",
  "error.workflow.outputNotRunning":
    "La connexion de messagerie ne fonctionne pas pour le moment. Réessayez quand elle fonctionne.",
  "error.workflow.outputRefused": "Le lieu a refusé la publication. Vérifiez qu’OpenBot peut y publier.",
  "error.workflow.outputUncertain":
    "La publication s’est arrêtée en chemin. Une partie peut déjà être dans le lieu. Vérifiez avant de réessayer.",
  "error.workflow.tooLarge":
    "Ce workflow est trop volumineux pour être enregistré. Supprimez des dessins ou des textes longs, puis réessayez.",
  "error.workflow.tooLargeToSend":
    "Ce workflow est trop volumineux pour être envoyé à un autre ordinateur. Ouvrez-le sur l’ordinateur qui exécute le serveur.",
  "error.workflow.webhookMissing":
    "Cette étape n’est pas un déclencheur webhook. Enregistrez le workflow, puis réessayez.",
  "error.workflow.githubActionMissing": "Choisissez ce que cette sortie fait sur GitHub.",
  "error.workflow.githubRepositoryMissing": "Choisissez un dépôt pour cette sortie.",
  "error.workflow.githubItemMissing":
    "Cette sortie n’a ni issue ni pull request. Lancez l’exécution depuis un événement GitHub, ou mettez le numéro dans son entrée.",
  "error.workflow.githubItemOtherRepository":
    "L’événement GitHub vient de {eventRepository}, mais cette sortie utilise {repository}. Réglez son dépôt sur « Comme le déclencheur », ou mettez le numéro dans son entrée.",
  "error.workflow.githubPullRequestOnly": "Cette action ne fonctionne que sur les pull requests.",
  "error.workflow.githubTextMissing": "Cette sortie n’a aucun texte à envoyer. Connectez une étape qui l’écrit.",
  "error.workflow.githubEventText":
    "Cette sortie ne peut pas envoyer l’événement brut du déclencheur. Placez un agent entre le déclencheur et cette sortie.",
  "error.workflow.githubChoiceMissing": "Choisissez les étiquettes ou la personne pour cette sortie.",
  "error.workflow.githubChoseNothing": "Le modèle n’a choisi aucune étiquette ni personne de ce dépôt.",
  "error.workflow.githubNotConnected": "Connectez GitHub sur l’ordinateur qui exécute ce workflow.",
  "error.workflow.githubNoAccess":
    "L’application GitHub d’OpenBot ne peut pas voir ce dépôt ou cet élément. Ouvrez GitHub et donnez-lui l’accès.",
  "error.workflow.githubNoWrite":
    "L’application GitHub d’OpenBot ne peut pas modifier ce dépôt. Ouvrez GitHub et donnez-lui l’accès.",
  "error.workflow.githubLocked": "Cette conversation est verrouillée sur GitHub.",
  "error.workflow.githubRefused": "GitHub a refusé la modification : {detail}",
  "error.workflow.githubUnreachable": "OpenBot n’a pas pu joindre GitHub. Relancez l’étape.",
  "error.workflow.githubUncertain":
    "La modification s’est arrêtée en chemin. Elle peut déjà être sur GitHub. Vérifiez avant de relancer l’étape.",
  "error.workflow.githubNoEvent": "GitHub n’a aucune issue ni pull request sur laquelle ce déclencheur démarre.",
  "error.workflow.sunraSignIn": "Connectez-vous à Sunra dans Apps pour utiliser les modèles Sunra.",
  "error.workflow.sunraNoCredits":
    "Votre compte Sunra n'a pas assez de crédits. Ajoutez des crédits sur sunra.ai/pricing, puis relancez l'étape.",
  "error.workflow.sunraNeedsPlan":
    "Ce modèle Sunra nécessite un abonnement Sunra. Choisissez un abonnement sur sunra.ai/pricing ou un autre modèle.",
  "error.workflow.sunraTeamInputs":
    "Sunra utilise les images d'entrée uniquement avec un compte personnel. Sélectionnez votre compte personnel dans Sunra ou retirez les connexions d'images.",
  "error.workflow.sunraFailed": "Sunra n'a pas pu créer le fichier : {reason}",
  "error.workflow.sunraTimeout":
    "Sunra n'a pas terminé le fichier à temps. Regardez le projet OpenBot sur sunra.ai avant de relancer l'étape.",
  "error.workflow.higgsfieldSignIn": "Connectez-vous à Higgsfield dans Apps pour utiliser les modèles Higgsfield.",
  "error.workflow.higgsfieldNoCredits":
    "Votre compte Higgsfield n'a pas assez de crédits. Ajoutez des crédits sur higgsfield.ai/pricing, puis relancez l'étape.",
  "error.workflow.higgsfieldNeedsPlan":
    "Ce modèle Higgsfield nécessite un forfait Higgsfield. Choisissez un forfait sur higgsfield.ai/pricing, ou sélectionnez un autre modèle.",
  "error.workflow.higgsfieldBlocked":
    "Higgsfield n'a pas créé le fichier, car son contrôle de contenu l'a arrêté. Modifiez le prompt ou les images d'entrée, puis relancez l'étape.",
  "error.workflow.higgsfieldFailed": "Higgsfield n'a pas pu créer le fichier : {reason}",
  "error.workflow.higgsfieldTimeout":
    "Higgsfield n'a pas terminé le fichier à temps. Consultez votre historique sur higgsfield.ai avant de relancer l'étape.",
} as const satisfies PartialTranslation<typeof source>;
