import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot n’a pas pu enregistrer les serveurs MCP dans la configuration de Codex. Vérifiez que votre fichier config.toml de Codex est valide et accessible en écriture, puis redémarrez OpenBot.",
  "error.provider.computerUseConfig":
    "OpenBot n’a pas pu enregistrer Computer Use dans la configuration de Codex. Vérifiez que votre fichier config.toml de Codex est valide et accessible en écriture, puis redémarrez OpenBot. Vous pouvez désactiver Computer Use dans les réglages du coéquipier pour continuer sans.",
  "error.provider.codexUnresponsive": "Codex ne répondait plus, OpenBot a donc arrêté son processus.",
  "error.provider.acpUnresponsive": "{provider} n’a pas répondu à temps, OpenBot a donc arrêté son processus.",
  "error.provider.acpSignInLost":
    "{provider} a perdu sa connexion, OpenBot a donc arrêté son processus. Renvoyez votre message.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} a refusé un message, OpenBot a donc arrêté son processus. Renvoyez votre message.",
  "error.provider.acpServerLost": "{provider} a perdu sa connexion. Renvoyez votre message.",
  "error.provider.acpServerLostEnded": "{provider} a perdu sa connexion, OpenBot a donc arrêté son processus.",
  "error.provider.acpSettingsTimedOut": "{provider} n’a pas répondu à temps. Réessayez dans un instant.",
  "error.provider.acpPlanUsedUp":
    "{provider} indique que votre forfait est épuisé. Choisissez un autre modèle ou passez à un forfait {provider} supérieur.",
  "error.provider.acpMcpNotLoaded":
    "{provider} n’a pas chargé les outils d’OpenBot : cet agent ne peut donc ni les utiliser ni joindre ses coéquipiers. Une règle d’équipe {provider} peut bloquer les serveurs MCP locaux. Demandez à l’administrateur de votre équipe de les autoriser, puis réessayez.",
  "error.provider.acpToolsNotLoaded":
    "{provider} a traité ce message sans les outils d’OpenBot : l’agent n’a donc pas pu joindre ses coéquipiers, utiliser le navigateur ni joindre de fichiers. Réessayez.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} n’a pas pu démarrer le serveur MCP {name}, la réponse s’est donc arrêtée. Ce serveur est dans vos propres réglages de {provider}, pas dans OpenBot. Supprimez-le ou réparez-le à cet endroit, puis démarrez une nouvelle conversation.",
  "error.provider.endpointsReadOnly":
    "Les points de terminaison enregistrés ont été écrits par une version plus récente d’OpenBot, ou le fichier est illisible. Mettez à jour OpenBot pour les modifier.",
  "error.provider.endpointNoSecureStorage":
    "Cet ordinateur n’a pas de stockage sécurisé : impossible d’enregistrer une clé d’API ou un en-tête. Supprimez-les, ou utilisez un point de terminaison sans identifiants.",
  "error.provider.endpointDuplicate":
    "Un point de terminaison avec cet ID de fournisseur est déjà enregistré. Supprimez-le d’abord, ou utilisez un autre ID.",
  "error.provider.endpointNotSaved": "Ce point de terminaison n’est pas enregistré. Actualisez la liste et réessayez.",
  "error.provider.endpointKeyForNewAddress":
    "L’adresse a un nouvel hôte ou un nouveau port. Saisissez de nouveau la clé d’API et les en-têtes, pour que ceux enregistrés ne lui soient pas envoyés.",
  "error.provider.endpointSecretUnreadable":
    "Cet ordinateur ne peut pas lire la clé d’API et les en-têtes enregistrés. Saisissez de nouveau la clé d’API et les en-têtes, pour qu’aucun ne soit perdu.",
  "error.provider.discoveryTimeout": "{host} n’a pas répondu à temps.",
  "error.provider.discoveryUnreachable": "OpenBot n’a pas pu se connecter à {host}.",
  "error.provider.discoveryRedirect": "{host} a envoyé une redirection. Saisissez l’adresse finale du serveur.",
  "error.provider.discoveryRefused": "{host} a refusé la requête. Vérifiez la clé d’API et les en-têtes.",
  "error.provider.discoveryHttp": "{host} a répondu avec HTTP {status}.",
  "error.provider.discoveryTooLarge": "La liste des modèles de {host} est trop volumineuse.",
  "error.provider.discoveryInvalid": "{host} n’a pas envoyé de liste de modèles compatible OpenAI.",
  "error.provider.detectionSettingsReadOnly":
    "Les réglages de détection ont été écrits par une version plus récente d’OpenBot, ou le fichier est illisible. Mettez à jour OpenBot pour les modifier.",
  "error.provider.detectionEntryInvalid":
    "Une adresse doit être une URL http:// ou https:// sans mot de passe, et un dossier doit être un chemin absolu.",
  "error.provider.detectionEntriesTooMany": "Il y a trop d’adresses ou de dossiers.",
  "error.provider.credentialFileUnreadable": "Le fichier d’identifiants du fournisseur est illisible.",
  "error.provider.credentialFileTooLarge": "Le fichier d’identifiants du fournisseur est trop volumineux.",
  "error.provider.environmentNameInvalid":
    "{name} n’est pas un nom de variable valide. Utilisez des lettres, des chiffres et _, sans commencer par un chiffre.",
  "error.provider.environmentNameReserved": "OpenBot définit {name} pour ce fournisseur. Retirez cette variable.",
  "error.provider.environmentNameDuplicate": "{name} figure plus d’une fois dans la liste.",
  "error.provider.environmentValueTooLong": "La valeur de {name} est trop longue.",
  "error.provider.environmentTooMany": "Un fournisseur peut avoir au plus {limit} variables.",
  "error.provider.environmentSecretsTooLarge":
    "Les valeurs sensibles sont trop longues au total. Enregistrez des valeurs plus courtes ou moins nombreuses.",
  "error.provider.archiveSpecialFile":
    "L’archive de l’environnement d’exécution contient un lien ou un fichier spécial.",
  "error.provider.archiveUnsafePath": "L’archive de l’environnement d’exécution contient un chemin non sûr.",
  "error.provider.runtimeSpecialFile": "L’environnement d’exécution contient un lien ou un fichier spécial.",
  "error.provider.codexArchivePath": "L’archive Codex contient un chemin inattendu.",
  "error.provider.codexVersionUnexpected": "Version inattendue de l’environnement d’exécution Codex.",
  "error.provider.claudeArchivePath": "L’archive Claude contient un chemin inattendu.",
  "error.provider.claudePackageMismatch":
    "Le paquet Claude ne correspond pas au catalogue des environnements d’exécution.",
  "error.provider.claudeChecksum": "La somme de contrôle de l’environnement d’exécution Claude ne correspond pas.",
  "error.provider.claudeLicenseChecksum": "La somme de contrôle de la licence Claude ne correspond pas.",
  "error.provider.opencodeArchivePath": "L’archive OpenCode contient un chemin inattendu.",
  "error.provider.opencodePackageMismatch":
    "Le paquet OpenCode ne correspond pas au catalogue des environnements d’exécution.",
  "error.provider.opencodeChecksum": "La somme de contrôle de l’environnement d’exécution OpenCode ne correspond pas.",
  "error.provider.opencodeLicenseChecksum": "La somme de contrôle de la licence OpenCode ne correspond pas.",
  "error.provider.grokChecksum": "La somme de contrôle de l’environnement d’exécution Grok ne correspond pas.",
  "error.provider.grokLicenseChecksum": "La somme de contrôle de la licence Grok ne correspond pas.",
  "error.provider.grokNoticesChecksum": "La somme de contrôle des mentions Grok ne correspond pas.",
  "error.provider.bunArchivePath": "L’archive Bun contient un chemin inattendu.",
  "error.provider.bunPackageMismatch": "Le paquet Bun ne correspond pas au catalogue des environnements d’exécution.",
  "error.provider.bunChecksum": "La somme de contrôle de l’environnement d’exécution Bun ne correspond pas.",
  "error.provider.bunLicenseChecksum": "La somme de contrôle de la licence Bun ne correspond pas.",
  "error.provider.bunxDamaged": "L’exécuteur du gestionnaire de paquets Bun est manquant ou endommagé.",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot n’a pas pu joindre les sources de versions du fournisseur. Vérifiez la connexion et réessayez.",
  "error.provider.runtimesUnsupported":
    "Les environnements d’exécution des fournisseurs ne sont pas disponibles sur cette plateforme.",
  "error.provider.closing": "OpenBot se ferme.",
  "error.provider.removeWhileOn": "Désactivez le fournisseur avant de supprimer son téléchargement.",
  "error.provider.removeWhileDownloading": "Attendez la fin du téléchargement, puis supprimez-le.",
  "error.provider.removeIncomplete": "Un programme utilise des fichiers de cette CLI. Fermez-le, puis réessayez.",
  "error.provider.removeDownloadsFailed": "Impossible de supprimer les téléchargements de la CLI de {providers}.",
  "error.provider.cliOverride": "Supprimez le chemin CLI explicite avant de mettre à jour dans OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "La mise à jour de l’environnement d’exécution ne s’est pas terminée.",
  "error.provider.downloadHttp": "Le téléchargement de l’environnement d’exécution a échoué avec HTTP {status}.",
  "error.provider.downloadNoData": "Le téléchargement de l’environnement d’exécution n’a renvoyé aucune donnée.",
  "error.provider.downloadStalled":
    "Le téléchargement s'est arrêté, car aucune donnée n'est arrivée pendant une minute. Vérifiez la connexion Internet, puis réessayez.",
  "error.provider.downloadUnreachable":
    "OpenBot n’a pas pu télécharger un fichier de l’environnement d’exécution. Vérifiez la connexion Internet, puis réessayez.",
  "error.provider.downloadSize": "Le téléchargement de l’environnement d’exécution a une taille inattendue.",
  "error.provider.downloadIntegrity":
    "Le téléchargement de l’environnement d’exécution a échoué au contrôle d’intégrité.",
  "error.provider.runtimeReplacing":
    "Impossible d’installer l’environnement d’exécution, car une autre instance le remplace.",
  "error.provider.runtimeFilesInUse":
    "Impossible d’installer l’environnement d’exécution, car un autre programme a ses fichiers ouverts. Fermez-le et réessayez.",
  "error.provider.runtimeInstallFailed":
    "Le téléchargement est terminé, mais OpenBot n’a pas pu installer les fichiers. Un antivirus ou un autre programme peut les bloquer. Réessayez.",
  "error.provider.runtimeSetupFailed": "OpenBot n’a pas pu terminer la configuration. Réessayez.",
  "error.provider.metadataHttp":
    "Le téléchargement des métadonnées de l’environnement d’exécution a échoué avec HTTP {status}.",
  "error.provider.metadataIntegrity":
    "Les métadonnées de l’environnement d’exécution ont échoué au contrôle d’intégrité.",
  "error.provider.diskSpace": "L’espace disque libre est insuffisant pour ce fournisseur.",
  "error.provider.unexpectedVersion": "L’environnement d’exécution du fournisseur a renvoyé une version inattendue.",
  "error.provider.metadataNoData":
    "Le téléchargement des métadonnées de l’environnement d’exécution n’a renvoyé aucune donnée.",
  "error.provider.metadataTooLarge": "Les métadonnées de l’environnement d’exécution sont trop volumineuses.",
  "error.provider.requestFailed": "OpenBot n’a pas pu télécharger {url}. {reason}",
  "error.provider.installRecordMismatch":
    "L’enregistrement d’installation de l’environnement d’exécution ne correspond pas.",
  "error.provider.runtimeChecksum":
    "La somme de contrôle de l’environnement d’exécution du fournisseur ne correspond pas.",
  "error.provider.codexReleaseShape": "La version Codex a une structure inattendue.",
  "error.provider.codexReleaseNoDownload": "La version Codex n’a aucun téléchargement vérifiable pour cet ordinateur.",
  "error.provider.claudeReleaseShape": "La version Claude a une structure inattendue.",
  "error.provider.grokReleaseVersion": "La version Grok a un numéro inattendu.",
  "error.provider.blockedListShape": "La liste des versions bloquées a une structure inattendue.",
  "error.provider.releaseNoDownload": "La version {name} n’a aucun téléchargement vérifiable.",
  "error.provider.releaseSizeUnknown": "Le téléchargement de la version n’a pas de taille connue.",
  "error.provider.releaseMetadataNotObject": "Les métadonnées de la version ne sont pas un objet JSON.",
  "error.provider.releaseCheckHttp": "La vérification des versions a échoué avec HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "Les métadonnées de la version sont trop volumineuses.",
  "error.provider.idInvalid":
    "Un ID de fournisseur ne peut contenir que des lettres minuscules, des chiffres, `-` ou `_`.",
  "error.provider.baseUrlInvalid": "L’URL de base n’est pas une URL.",
  "error.provider.baseUrlProtocol": "L’URL de base doit commencer par http:// ou https://.",
  "error.provider.baseUrlCredentials":
    "L’URL de base ne doit contenir ni nom d’utilisateur ni mot de passe. Mettez l’identifiant dans un en-tête.",
  "error.provider.modelsRequired": "Au moins un modèle est requis.",
  "error.provider.modelsTooMany": "Il y a trop de modèles.",
  "error.provider.modelIdCharacter": "Un ID de modèle contient un caractère inutilisable.",
  "error.provider.modelIdDuplicate": "Deux modèles ont le même ID.",
  "error.provider.contextWindowInvalid":
    "La fenêtre de contexte d’un modèle doit être un nombre entier de jetons entre {min} et {max}.",
  "error.provider.maxOutputInvalid":
    "La sortie maximale d’un modèle doit être un nombre entier de jetons entre {min} et {max}.",
  "error.provider.maxOutputAboveWindow":
    "La sortie maximale d’un modèle doit être inférieure à sa fenêtre de contexte.",
  "error.provider.reasoningEffortsInvalid": "Les niveaux d’effort d’un modèle ne sont pas valides.",
  "error.provider.inputsInvalid": "Les types d’entrée d’un modèle ne sont pas valides.",
  "error.provider.headersTooMany": "Il y a trop d’en-têtes.",
  "error.provider.headerNameCharacter": "Un nom d’en-tête contient un caractère que HTTP n’autorise pas.",
  "error.provider.headerNameTooLong": "Un nom d’en-tête est trop long.",
  "error.provider.headerNameDuplicate": "Deux en-têtes ont le même nom.",
  "error.provider.headerValueInvalid": "Une valeur d’en-tête est manquante ou trop longue.",
  "error.provider.headerValueMissing": "Saisissez une valeur pour l’en-tête {name}.",
  "error.provider.apiKeyTooLong": "La clé d’API est trop longue.",
  "error.provider.localOnly": "Les fournisseurs ne peuvent être modifiés que sur l’ordinateur qui exécute les agents.",
  "error.provider.keyRequired": "Une clé de fournisseur est requise.",
  "error.provider.keyTooLong": "La clé de fournisseur est trop longue.",
  "error.provider.keyInvalidCharacters":
    "La clé de fournisseur contient une espace ou un caractère qu’une clé ne peut pas contenir.",
  "error.provider.noModel": "Le fournisseur sélectionné n’a aucun modèle disponible.",
  "error.provider.noModelNamed": "{provider} n’a aucun modèle disponible.",
  "error.provider.acpModelsNotLoaded": "{provider} n’a pas pu charger ses modèles. Renvoyez votre message.",
  "error.provider.acpNoModels":
    "La CLI ACP n’a annoncé aucun modèle ACP. OpenBot ne choisira pas de modèle de secours au hasard.",
  "error.provider.endpointRemoveBusy":
    "Attendez la fin du tour actif et de la file d’attente avant de supprimer ce point de terminaison.",
  "error.provider.codexOutdated":
    "La CLI Codex {version} est trop ancienne. OpenBot nécessite la version 0.156.0 ou plus récente.",
  "error.provider.codexNotStarted": "La CLI Codex a été trouvée mais n’a pas pu démarrer.",
  "error.provider.codexNotStartedHint":
    "La CLI Codex a été trouvée mais n’a pas pu démarrer. Exécutez `codex --version` dans un nouveau terminal.",
  "error.provider.codexManagedNotStarted":
    "ChatGPT a été téléchargé mais n’a pas pu démarrer. Téléchargez-le à nouveau dans OpenBot.",
  "error.provider.codexMissing": "ChatGPT n’est pas téléchargé. Téléchargez-le dans OpenBot pour continuer.",
  "error.provider.claudeOutdated":
    "Claude Code {version} est trop ancien. OpenBot nécessite la version 2.1.232 ou plus récente.",
  "error.provider.claudeNotStarted": "La CLI Claude a été trouvée mais n’a pas pu démarrer.",
  "error.provider.claudeNotStartedHint":
    "La CLI Claude a été trouvée mais n’a pas pu démarrer. Exécutez `claude --version` dans un nouveau terminal.",
  "error.provider.claudeManagedNotStarted":
    "Claude a été téléchargé mais n’a pas pu démarrer. Téléchargez-le à nouveau dans OpenBot.",
  "error.provider.claudeMissing": "Claude n’est pas téléchargé. Téléchargez-le dans OpenBot pour continuer.",
  "error.provider.grokOutdated":
    "La CLI Grok {version} est trop ancienne. OpenBot nécessite la version 1.0.5 ou plus récente.",
  "error.provider.grokNotStarted": "La CLI Grok a été trouvée mais n’a pas pu démarrer.",
  "error.provider.grokNotStartedHint":
    "La CLI Grok a été trouvée mais n’a pas pu démarrer. Exécutez `grok --version` dans un nouveau terminal.",
  "error.provider.grokMissing": "Grok n’est pas téléchargé. Téléchargez-le dans OpenBot pour continuer.",
  "error.provider.opencodeNotStarted": "OpenCode n’a pas pu démarrer. Exécutez `opencode --version` dans un terminal.",
  "error.provider.opencodeMissing": "OpenCode n’est pas téléchargé. Téléchargez-le dans OpenBot pour continuer.",
  "error.provider.codexVersionUnreadable": "Impossible de lire la version de la CLI Codex.",
  "error.provider.claudeVersionUnreadable": "Impossible de lire la version de la CLI Claude.",
  "error.provider.grokVersionUnreadable": "Impossible de lire la version de la CLI Grok.",
  "error.provider.opencodeVersionUnreadable": "Impossible de lire la version de la CLI OpenCode.",
  "error.provider.bunVersionUnreadable": "Impossible de lire la version de l’environnement d’exécution Bun.",
  "error.provider.connectBeforeProfile": "Connectez le fournisseur sélectionné avant de générer un profil.",
  "error.provider.cliNotReady": "La CLI {provider} n’est pas prête ou n’est pas connectée.",
  "error.provider.cliTimedOut":
    "{provider} n’a pas répondu à temps. L’ordinateur est peut-être occupé. OpenBot va réessayer.",
  "error.provider.cliTimedOutRefresh":
    "{provider} n’a pas répondu à temps. L’ordinateur est peut-être occupé. Actualisez les fournisseurs pour réessayer.",
  "error.provider.stoppedBeforeStart":
    "{provider} s’est arrêté avant le début de ce message. Envoyez de nouveau le message.",
  "error.provider.sessionStartTimedOut":
    "{provider} n’a pas ouvert de nouvelle conversation à temps, donc ce message n’a pas commencé. Sur l’ordinateur qui exécute OpenBot, ouvrez Fournisseurs, sélectionnez {provider} et cliquez sur Redémarrer. Puis réessayez.",
  "error.provider.sessionResumeTimedOut":
    "{provider} n’a pas ouvert cette conversation à temps, donc ce message n’a pas commencé. Sur l’ordinateur qui exécute OpenBot, ouvrez Fournisseurs, sélectionnez {provider} et cliquez sur Redémarrer. Puis réessayez.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} n’a pas ouvert cette conversation à temps, donc ce message n’a pas commencé. Envoyez de nouveau le message.",
  "error.provider.serviceUnreachable":
    "{provider} ne parvient pas à se connecter à son service. Vérifiez votre connexion internet. OpenBot va réessayer.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} ne parvient pas à se connecter à son service. Vérifiez votre connexion internet, puis actualisez les fournisseurs.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} ne parvient pas à se connecter à son service. Vérifiez votre connexion internet, puis réessayez.",
  "error.provider.acpStartTimedOut":
    "{provider} n’a pas fini de démarrer en {seconds} s. L’ordinateur est peut-être occupé.",
  "error.provider.acpModelsTimedOut":
    "{provider} n’a pas listé ses modèles en {seconds} s. L’ordinateur est peut-être occupé.",
  "error.provider.startStopped":
    "{provider} n’a pas démarré plusieurs fois de suite, OpenBot a donc arrêté d’essayer. Actualisez les fournisseurs pour réessayer.",
  "error.provider.startPaused":
    "{provider} n’a pas démarré plusieurs fois de suite. OpenBot réessaiera au prochain message ou à la prochaine routine. Pour réessayer maintenant, actualisez les fournisseurs.",
  "error.provider.tempDiskSpace":
    "{provider} a besoin d’au moins 1 Go d’espace disque libre pour démarrer. Libérez de l’espace, puis actualisez les fournisseurs.",
  "error.provider.noCodeSignIn": "{provider} ne permet pas de se connecter avec un code.",
  "error.provider.codeLoginNoLink": "Le fournisseur n’a pas affiché de lien de connexion. Réessayez.",
  "error.provider.hostSignInEnded": "La connexion à {provider} n’a pas abouti. Réessayez.",
  "error.provider.codeLoginNotWaiting": "Aucune connexion n’attend de code. Relancez la connexion.",
  "error.provider.codeLoginBadCode": "Collez le code affiché par la page de connexion.",
  "error.provider.codeLoginRefused": "Le fournisseur n’a pas accepté le code. Relancez la connexion.",
  "error.provider.codeLoginUnsupported":
    "Ce serveur ne peut pas se connecter avec un code collé. Connectez-vous sur l’ordinateur du serveur, dans son navigateur.",
  "error.provider.claudeLoginNotSaved":
    "Claude n’a pas pu enregistrer la connexion sur le Mac. Redémarrez le Mac qui exécute OpenBot, puis reconnectez Claude.",
  "error.provider.cliBusyRetry": "La CLI {provider} traite un tour. Attendez la fin, puis réessayez.",
  "error.provider.cliSigningIn":
    "La CLI {provider} est en cours de connexion. Terminez ou annulez la connexion, puis mettez à jour.",
  "error.provider.cliBusyUpdate": "La CLI {provider} traite un tour. Attendez la fin, puis mettez à jour.",
  "error.provider.cliSelectFailed": "OpenBot n’a pas pu sélectionner la CLI gérée installée.",
  "error.provider.noAuthenticatedAccount": "{provider} n’a renvoyé aucun compte authentifié.",
  "error.provider.codexModelProvider":
    "Sur cet ordinateur, Codex utilise un autre fournisseur de modèles, et ce fournisseur n’utilise ni connexion ChatGPT ni clé d’API OpenAI. Les agents ChatGPT peuvent utiliser ce fournisseur dès maintenant. Pour utiliser votre compte ChatGPT, remettez OpenAI comme fournisseur de modèles de Codex.",
  "error.provider.signInExpired": "Votre connexion à {provider} a expiré. Reconnectez-vous pour continuer.",
  "error.provider.cliActivateFailed": "OpenBot n’a pas pu activer la CLI gérée.",
  "error.provider.noMainlandChinaSignIn": "{provider} n’a pas de connexion pour la Chine continentale.",
  "error.provider.cliNewVersionNotStarted": "La nouvelle version n’a pas démarré.",
  "error.provider.cliBusyReconnect": "La CLI {provider} traite un tour. Attendez la fin, puis reconnectez-vous.",
  "error.provider.cliBusySignOut": "La CLI {provider} traite un tour. Attendez la fin, puis déconnectez-vous.",
  "error.provider.opencodeCredentialsRejected":
    "Le fournisseur du modèle a refusé la clé d’API. Corrigez la clé OpenCode dans les réglages, ou la clé du fournisseur avec `opencode auth login`. Réessayez ensuite ou choisissez un autre modèle.\n{detail}",
  "error.provider.opencodeAuthRequired":
    "OpenCode n’a pas de connexion pour le fournisseur de modèle « {provider} ». Choisissez un modèle avec l’étiquette Gratuit, ou connectez le fournisseur : collez une clé OpenCode Go dans les réglages d’OpenCode, ou exécutez `opencode auth login` dans un terminal. Réessayez ensuite.",
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode n’a pas de connexion pour le fournisseur de ce modèle. Choisissez un modèle avec l’étiquette Gratuit, ou connectez le fournisseur : collez une clé OpenCode Go dans les réglages d’OpenCode, ou exécutez `opencode auth login` dans un terminal. Réessayez ensuite.",
  "error.provider.opencodeProviderRefused":
    "Le fournisseur du modèle « {provider} » a refusé la requête. OpenCode a une clé pour ce fournisseur, la cause peut donc être votre réseau : certains fournisseurs bloquent les VPN, les proxys ou certains pays. Désactivez le VPN ou utilisez un autre réseau, puis réessayez. Si l’erreur continue, la clé est peut-être incorrecte : exécutez `opencode auth login` dans un terminal et saisissez à nouveau la clé.",
  "error.provider.opencodeProviderKeyRefused":
    "Le fournisseur du modèle « {provider} » a refusé la clé d’API qu’OpenCode a pour lui. Exécutez `opencode auth login` dans un terminal et saisissez la bonne clé pour ce fournisseur. Réessayez ensuite.",
  "error.provider.opencodeFreeModelRefused":
    "OpenCode a refusé ce modèle gratuit. Certains modèles gratuits ne sont pas disponibles dans tous les pays. Choisissez un autre modèle avec l’étiquette Gratuit, ou collez une clé OpenCode Go dans les réglages d’OpenCode et choisissez un modèle OpenCode Go.",
  "error.provider.customEndpointKeyRefused":
    "Le point de terminaison « {provider} » a refusé sa clé d’API ou ses en-têtes. Saisissez-les de nouveau dans Réglages du serveur → Fournisseurs, puis réessayez.",
  "error.provider.customEndpointAccessRefused":
    "Le point de terminaison « {provider} » a refusé la requête. Sa clé d’API ou ses en-têtes sont peut-être incorrects, ou son compte ne peut pas utiliser ce modèle. Vérifiez-les dans Réglages du serveur → Fournisseurs, ou choisissez un autre modèle. Puis réessayez.",
  "error.provider.customEndpointKeyMissing":
    "Le point de terminaison « {provider} » a besoin d’une clé d’API. Ajoutez la clé dans Réglages du serveur → Fournisseurs, puis réessayez.",
  "error.provider.customEndpointEffortRefused":
    "Le point de terminaison « {provider} » a refusé l’effort de raisonnement de ce modèle. Dans Réglages du serveur → Fournisseurs, modifiez « {provider} ». Sous Effort, gardez seulement les niveaux que ce modèle accepte, ou choisissez Sans raisonnement. Puis réessayez.",
  "error.provider.customEndpointNotFound":
    "OpenBot ne trouve pas {host}, l’adresse du point de terminaison « {provider} ». Vérifiez son URL de base dans Réglages du serveur → Fournisseurs. Si l’adresse est correcte, vérifiez la connexion réseau de l’ordinateur qui exécute OpenBot. Puis réessayez.\n{detail}",
  "error.provider.customEndpointRefused":
    "Le point de terminaison « {provider} » sur {host} n’a pas accepté la connexion, ou l’a fermée. Vérifiez que son serveur fonctionne et qu’aucun pare-feu ni proxy ne le bloque. Puis réessayez.\n{detail}",
  "error.provider.customEndpointCertificate":
    "L’ordinateur qui exécute OpenBot n’approuve pas le certificat de sécurité du point de terminaison « {provider} » sur {host}. Dans Réglages du serveur → Fournisseurs, utilisez une adresse avec un certificat approuvé, ou ajoutez le certificat à cet ordinateur. Puis réessayez.\n{detail}",
  "error.provider.customEndpointUnreachable":
    "OpenBot n’a pas pu se connecter au point de terminaison « {provider} » sur {host}. Vérifiez son URL de base dans Réglages du serveur → Fournisseurs, et la connexion réseau de l’ordinateur qui exécute OpenBot. Puis réessayez.\n{detail}",
  "error.provider.opencodeKeyExpired":
    "Votre clé d’API OpenCode a expiré. Créez une nouvelle clé dans OpenCode Console, collez-la dans les réglages d’OpenCode, puis réessayez.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go a refusé votre clé d’API enregistrée. La clé a peut-être expiré. Créez une nouvelle clé dans OpenCode Console, collez-la dans les réglages d’OpenCode, puis réessayez.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode n’a pas utilisé la clé que vous avez enregistrée dans OpenBot. Il a utilisé une autre clé OpenCode Go qu’OpenCode conserve lui-même, et OpenCode Go a refusé cette clé. Pour supprimer cette clé, exécutez `opencode auth logout opencode-go` dans un terminal sur l’ordinateur qui exécute l’agent, puis choisissez la clé. Réessayez ensuite.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go a refusé la requête. Une nouvelle clé d'API ne corrige pas ce problème. Votre forfait OpenCode Go n'est peut-être pas actif, ou OpenCode Go bloque peut-être votre réseau : certains services bloquent les VPN, les proxys ou certains pays. Vérifiez que votre forfait est actif dans OpenCode Console ou désactivez le VPN, puis réessayez. Vous pouvez aussi choisir un autre modèle.",
  "error.provider.opencodeServiceFailure":
    "OpenCode n’a pas pu terminer ce tour, car son service local a échoué. Réessayez. Si l’erreur continue, reconnectez OpenCode dans les réglages.",
  "error.provider.opencodeStorageFailure":
    "OpenCode n’a pas pu enregistrer ce tour dans son propre stockage, donc le tour s’est arrêté. Envoyez votre message à nouveau. Si cela arrive souvent, faites travailler moins d’agents OpenCode en même temps et vérifiez que le disque a de l’espace libre.",
  "error.provider.opencodeEventTooLarge":
    "OpenCode s’est arrêté, car un agent a ouvert un fichier trop volumineux pour lui. Cela a arrêté le travail de tous les agents OpenCode en même temps. Renvoyez votre message. Demandez à vos agents de ne pas ouvrir de fichiers de plus de 7 Mo environ.",
  "error.provider.opencodeStillStarting": "OpenCode n’a pas fini de se charger à temps. OpenBot va réessayer.",
  "error.provider.opencodeRateLimited":
    "Le fournisseur du modèle a refusé la requête à cause de sa limite de débit. Attendez quelques minutes ou choisissez un autre modèle, puis réessayez.\n{detail}",
  "error.provider.opencodeBilling":
    "Le fournisseur du modèle a refusé la requête à cause de la facturation du compte. Attendre ne corrige pas ce problème. Ajoutez un moyen de paiement ou des fonds dans le compte du fournisseur, ou choisissez un autre modèle.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "Le fournisseur de modèles d’OpenCode a signalé une demande d’envoi non valide. Choisissez un autre modèle et continuez. Vérifiez les routines enregistrées avant de les créer à nouveau.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Ce modèle ne peut pas lire un fichier ou une image de cette conversation. OpenBot a démarré une nouvelle session OpenCode avec l’historique de la conversation. Envoyez à nouveau votre message sans le fichier, ou choisissez un modèle qui sait lire les fichiers. Si vous avez ajouté ce modèle à un fournisseur personnalisé, décochez « Images » dans « Accepte » dans ses réglages.",
  "error.provider.opencodeOutOfMemory":
    "Le serveur du modèle manque de mémoire pour cette conversation. Commencez une nouvelle conversation, ou chargez le modèle avec un contexte plus court, puis saisissez la même fenêtre dans les réglages de son fournisseur dans OpenBot.",
  "error.provider.opencodeContextTooSmall":
    "Cette conversation ne tient pas dans la fenêtre de contexte du modèle. Dans Ollama ou LM Studio, chargez le modèle avec un contexte plus long, puis saisissez la même fenêtre dans les réglages de son fournisseur dans OpenBot. Ou choisissez un modèle plus grand.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "L'offre du fournisseur du modèle accepte seulement {limit} jetons par minute. Ce message a besoin de {requested} jetons, car il contient aussi les instructions et les outils de l'agent. Attendre ou raccourcir le message ne corrige pas ce problème. Choisissez un autre modèle, ou une offre plus grande dans le compte du fournisseur.",
  "error.provider.opencodeFreeLimit":
    "Les modèles gratuits d’OpenCode ont atteint leur limite d’utilisation. Tous les modèles gratuits partagent cette limite. Pour continuer, collez une clé OpenCode Go dans les réglages d’OpenCode, ou choisissez un modèle d’un autre fournisseur.",
  "error.provider.opencodeFreeLimitResetMinutes": {
    one: "Les modèles gratuits d’OpenCode ont atteint leur limite d’utilisation. Tous les modèles gratuits partagent cette limite, et elle n’est liée à aucun compte. Elle se réinitialise dans environ {count} minute. Pour continuer maintenant, collez une clé OpenCode Go dans les réglages d’OpenCode, ou choisissez un modèle d’un autre fournisseur.",
    other:
      "Les modèles gratuits d’OpenCode ont atteint leur limite d’utilisation. Tous les modèles gratuits partagent cette limite, et elle n’est liée à aucun compte. Elle se réinitialise dans environ {count} minutes. Pour continuer maintenant, collez une clé OpenCode Go dans les réglages d’OpenCode, ou choisissez un modèle d’un autre fournisseur.",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    one: "Les modèles gratuits d’OpenCode ont atteint leur limite d’utilisation. Tous les modèles gratuits partagent cette limite, et elle n’est liée à aucun compte. Elle se réinitialise dans environ {count} heure. Pour continuer maintenant, collez une clé OpenCode Go dans les réglages d’OpenCode, ou choisissez un modèle d’un autre fournisseur.",
    other:
      "Les modèles gratuits d’OpenCode ont atteint leur limite d’utilisation. Tous les modèles gratuits partagent cette limite, et elle n’est liée à aucun compte. Elle se réinitialise dans environ {count} heures. Pour continuer maintenant, collez une clé OpenCode Go dans les réglages d’OpenCode, ou choisissez un modèle d’un autre fournisseur.",
  },
  "error.provider.opencodeProviderFailed":
    "Le fournisseur du modèle a échoué de son côté. Votre connexion n’en est pas la cause. Réessayez plus tard ou choisissez un autre modèle.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Ce modèle ne vous est pas disponible. Choisissez un autre modèle pour cet agent.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "La réponse du modèle a été coupée ou n’était pas valide. Renvoyez votre message ou choisissez un autre modèle.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "La réponse du modèle a dépassé sa limite de sortie trois fois, le tour s'est donc arrêté. Choisissez un effort plus faible ou un autre modèle, puis renvoyez votre message.",
  "error.provider.opencodeOutputLimitEndpoint":
    "La réponse du modèle a dépassé sa limite de sortie trois fois, le tour s'est donc arrêté. Dans Réglages, ouvrez Fournisseur personnalisé, cliquez sur Modifier pour ce point de terminaison et définissez une Sortie max. plus grande pour ce modèle. Ou choisissez un effort plus faible ou un autre modèle.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode n'a pas pu lire le raisonnement de ce modèle avec cet effort. Sélectionnez un effort plus faible ou un autre modèle, puis renvoyez votre message.",
  "error.provider.opencodeModelNotServed":
    "Le fournisseur du modèle ne propose pas ce modèle à votre compte pour le moment. Choisissez un autre modèle, puis renvoyez votre message.",
  "error.provider.opencodeSafetyBlocked":
    "Le fournisseur du modèle a bloqué ce message à cause de ses règles de sécurité. Renvoyez votre demande avec d'autres mots. S'il bloque aussi vos prochains messages, commencez une nouvelle conversation ou choisissez un autre modèle.",
  "error.provider.opencodeNetwork":
    "OpenCode n’a pas pu se connecter au fournisseur du modèle. Vérifiez la connexion réseau de l’ordinateur qui exécute OpenBot, puis réessayez.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT prépare encore son historique local après un démarrage précédent. Attendez quelques minutes, puis réessayez.",
  "error.provider.codexWorkspaceMissing":
    "{provider} n'a pas accepté l'espace de travail sélectionné. Reconnectez-vous et choisissez votre compte personnel ou un autre espace de travail.",
  "error.provider.codexThreadInUse":
    "Une autre application Codex a ouvert cette conversation, par exemple l'application de bureau Codex, Codex CLI ou une extension d'IDE. Une seule application à la fois peut écrire dans une conversation Codex. Fermez la conversation dans cette application, puis renvoyez votre message.",
  "error.provider.realtimeLimitZero":
    "Linux a arrêté le fournisseur, car OpenBot a une limite de CPU en temps réel de 0. Cette limite vient de votre système. Installez et démarrez rtkit (`rtkit-daemon`), exécutez `systemctl --user restart xdg-desktop-portal`, puis redémarrez OpenBot. Redémarrer seulement xdg-desktop-portal ne suffit pas tant que rtkit est absent.",
  "error.provider.cpuUnsupported":
    "Le processeur de cet ordinateur ne peut pas exécuter ce fournisseur. Utilisez un autre fournisseur.",
  "error.provider.largeMemoryPages":
    "Ce fournisseur ne peut pas s’exécuter sur ce noyau Linux, car le noyau utilise des pages mémoire de plus de 4 Kio, comme sur Raspberry Pi 5 ou Asahi Linux. Utilisez un noyau avec des pages de 4 Kio ou un autre fournisseur.",
  "error.provider.ipv6Missing":
    "Ce fournisseur a besoin d’IPv6, et IPv6 est désactivé sur cet ordinateur. Activez IPv6, puis réessayez. Sous WSL, supprimez ipv6.disable=1 de .wslconfig et exécutez wsl --shutdown.",
  "error.provider.windowsBlocked":
    "Les paramètres de sécurité de Windows, comme le Contrôle intelligent des applications, ont empêché ce fournisseur de démarrer. Utilisez un autre fournisseur.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode n’a pas pu ouvrir sa base de données, car une version plus récente d’OpenCode l’a modifiée. Mettez OpenCode à jour vers la version 2 ou ultérieure, puis réessayez.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok n’a pas démarré, car le paramètre allowed_models de sa configuration n’inclut pas son modèle par défaut. Ajoutez le modèle par défaut à allowed_models, ou supprimez allowed_models, puis réessayez.",
  "error.provider.opencodeNoAnswer":
    "Le modèle OpenCode a terminé le tour sans réponse. Réessayez ou choisissez un autre modèle.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "Le modèle OpenCode a terminé le tour après son raisonnement, sans réponse. Réessayez ou choisissez un autre modèle.",
  "error.provider.opencodeToolCallsAsText":
    "Le modèle OpenCode a écrit ses actions sous forme de texte sans les exécuter. Réessayez ou choisissez un autre modèle.",
  "error.provider.acpNoAnswer":
    "{provider} a terminé le tour sans réponse. Renvoyez le message ou démarrez une nouvelle discussion.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} a reçu les résultats de ses coéquipiers, puis a terminé le tour sans réponse. Demandez à l'agent de continuer.",
  "error.provider.noAnswerAfterSteps":
    "{provider} a effectué quelques étapes, puis a terminé le tour sans réponse. Demandez à l'agent ce qu'il a fait avant d'envoyer à nouveau la même demande.",
  "error.provider.stepsWithoutAnswer":
    "{provider} a effectué quelques étapes, mais n'a pas répondu. Demandez à l'agent ce qu'il a fait avant de réessayer.",
  "error.provider.acpRefusedNoReason": "{provider} s’est arrêté sans réponse. Renvoyez le message.",
  "error.provider.channelNoAnswer":
    "{provider} a terminé le tour sans réponse. Dans le canal, cliquez sur Continuer pour relancer la tâche, ou sur Réattribuer pour la confier à un autre membre.",
  "error.provider.acpProcessStopped": "{provider} s’est arrêté avant de répondre. Renvoyez le message.",
  "error.provider.acpProcessStoppedWithOutput":
    "{provider} s’est arrêté avant de répondre. Renvoyez le message. Il a écrit : {detail}",
  "error.provider.lowMemoryStopped":
    "{provider} s’est arrêté pendant que ce serveur manquait de mémoire. Faites travailler moins d’agents en même temps, puis renvoyez le message.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} s’est arrêté pendant que ce serveur manquait de mémoire. Faites travailler moins d’agents en même temps, puis renvoyez le message. Une offre supérieure donne plus de mémoire au serveur.",
  "error.provider.chatgptPageFailed": "OpenBot n’a pas pu ouvrir la page de connexion ChatGPT.",
  "error.provider.noneReady": "Aucun fournisseur d’agent n’est prêt.",
  "error.provider.claudeTurnActive": "Attendez la fin du tour Claude actif avant d’actualiser son contexte.",
  "error.provider.codexLoginRequired":
    "Codex nécessite une connexion avec un abonnement ChatGPT. Exécutez `codex login`.",
  "error.provider.cliUpdateFailed": "OpenBot n’a pas pu mettre à jour la CLI {provider}. {reason}",
  "error.provider.tryAgain": "Réessayez.",
  "error.provider.noAgentProcess": "{provider} n’a aucun processus en cours pour cet agent.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} s’est arrêté avant le démarrage du processus de l’agent.",
  "error.provider.archiveUnreadable":
    "L’archive de l’environnement d’exécution est illisible ou utilise un format non pris en charge.",
  "error.provider.antigravityMissing": "Gemini n’est pas téléchargé. Téléchargez-le dans OpenBot pour continuer.",
  "error.provider.antigravityNotStarted": "Le serveur Gemini a été trouvé, mais sa version est illisible.",
  "error.provider.antigravityOverrideInvalid":
    "Le serveur Gemini de OPENBOT_ANTIGRAVITY_PATH est introuvable ou n’est pas exécutable. Corrigez le chemin ou supprimez la variable, puis redémarrez OpenBot.",
  "error.provider.antigravityVersionUnreadable": "Impossible de lire la version du serveur Gemini.",
  "error.provider.antigravitySignIn": "Connectez-vous avec Google pour utiliser Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "Google n’a pas de capacité libre pour ce modèle Gemini en ce moment. Le quota de votre abonnement n’est pas en cause. Réessayez dans quelques minutes ou choisissez un autre modèle.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini a refusé la requête, car une limite de débit ou le quota de l’abonnement est atteint. Attendez quelques minutes ou choisissez un autre modèle, puis réessayez.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google indique qu’une limite d’utilisation de Gemini est atteinte. La limite peut concerner un seul modèle, donc la page d’utilisation de votre abonnement peut afficher du reste. Choisissez un autre modèle Gemini ou attendez la réinitialisation.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google a bloqué un groupe de modèles de votre abonnement jusqu’à la réinitialisation de la limite. Un autre modèle Gemini peut avoir la même limite. Attendez la réinitialisation ou choisissez un modèle d’un autre fournisseur.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini ne peut pas utiliser ce modèle pour le moment. Choisissez un autre modèle, puis réessayez.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Le service Gemini de Google n’a pas terminé la requête. Réessayez dans quelques minutes.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google n’a pas accepté la connexion Gemini pour cette requête. Renvoyez votre message. Si l’erreur continue, reconnectez Gemini dans les réglages.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini ne peut pas lire le format d’entrée d’un outil de l’une de vos apps, donc cet agent n’a pas répondu. Dans Marketplace, Apps, désactivez une app à la fois et renvoyez votre message, ou choisissez un modèle d’un autre fournisseur.",
  "error.provider.antigravityRequestRejected":
    "Gemini a refusé cette requête. Choisissez un autre modèle, puis renvoyez votre message. Si l’erreur revient, commencez une nouvelle discussion.\n{detail}",
  "error.provider.antigravityNetwork": "Gemini a perdu la connexion à Google. Renvoyez votre message. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini a refusé cette requête sans en donner la cause. Un élément de l’historique de la conversation peut en être la cause, comme une image que l’agent a ouverte. OpenBot a démarré une nouvelle session Gemini avec l’historique de la conversation. Réessayez. Si l’erreur continue, choisissez un autre modèle.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini n’a pas pu lire l’historique enregistré de cette conversation. OpenBot a démarré une nouvelle session Gemini avec l’historique de la conversation. Renvoyez votre message.",
  "error.provider.acpTurnStuck":
    "{provider} n’a pas terminé son tour précédent et n’a donc pas accepté ce message. OpenBot a démarré une nouvelle session {provider} avec l’historique de la conversation. Renvoyez votre message.",
  "error.provider.antigravityLicenseRefused":
    "Google indique que votre compte n’a pas de licence pour utiliser ce modèle. Choisissez un autre modèle, puis renvoyez votre message.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google n’autorise pas Gemini depuis l’emplacement réseau de l’ordinateur qui exécute cet agent. Utilisez Gemini sur un autre ordinateur, ou choisissez un autre fournisseur pour cet agent.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini s’est arrêté à cause d’une erreur. Renvoyez votre message. S’il s’arrête encore, choisissez un autre modèle ou un autre fournisseur.",
  "error.provider.antigravityConnectionLost":
    "Gemini a perdu la connexion avec son agent et s’est arrêté. Envoyez un message pour continuer.",
  "error.provider.grokServiceFailure":
    "Le service Grok est surchargé ou rencontre une erreur. Réessayez dans quelques minutes ou choisissez un autre modèle.",
  "error.provider.grokConnectionFailed":
    "Grok ne parvient pas à se connecter à son service. Vérifiez votre connexion internet, puis renvoyez le message.",
  "error.provider.grokRefused":
    "Le modèle Grok a refusé cette demande. Modifiez la demande ou choisissez un autre modèle pour cet agent, puis réessayez.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Sur un hôte Windows, Gemini ouvre la page Google sur l’hôte lui-même. Connectez Gemini sur l’ordinateur hôte.",
  "error.provider.cursorArchivePath": "L’archive Cursor contient un fichier inattendu.",
  "error.provider.cursorChecksum": "La somme de contrôle de l’environnement d’exécution Cursor ne correspond pas.",
  "error.provider.cursorReleaseShape": "La version Cursor a une forme inattendue.",
  "error.provider.cursorMissing": "Cursor n’est pas téléchargé. Téléchargez-le dans OpenBot pour continuer.",
  "error.provider.cursorNotStarted": "L’agent Cursor a été trouvé, mais sa version est illisible.",
  "error.provider.cursorVersionUnreadable": "Impossible de lire la version de l’agent Cursor.",
  "error.provider.cursorSignIn": "Connectez-vous avec Cursor ou définissez CURSOR_API_KEY pour utiliser Cursor.",
  "error.provider.cursorSignInUnusable":
    "Cursor n’a pas pu se connecter à son serveur avec votre connexion. Vérifiez votre connexion Internet, puis reconnectez-vous à Cursor.",
  "error.provider.copilotAccountRefused":
    "GitHub n’autorise pas ce compte à utiliser la CLI Copilot. Vous reconnecter ne résout rien. Demandez à l’administrateur de votre organisation GitHub d’activer la stratégie CLI Copilot, ou vérifiez votre forfait Copilot.",
  "error.provider.cursorNoModels":
    "Cursor n’a pas envoyé sa liste de modèles. Choisissez « Connecter » pour vous reconnecter à Cursor. Si ce message reste, vérifiez que votre forfait Cursor inclut des modèles.",
  "error.provider.geminiNoModels":
    "Gemini n’a pas envoyé sa liste de modèles. Choisissez « Connecter » pour vous reconnecter avec Google. Si ce message reste, vérifiez que votre compte Google peut utiliser Gemini.",
  "error.provider.clineArchivePath": "L’archive Cline contient un chemin inattendu.",
  "error.provider.clinePackageMismatch":
    "Le paquet Cline ne correspond pas au catalogue des environnements d’exécution.",
  "error.provider.clineChecksum": "La somme de contrôle de l’environnement d’exécution Cline ne correspond pas.",
  "error.provider.clineLicenseChecksum": "La somme de contrôle de la licence Cline ne correspond pas.",
  "error.provider.clineMissing": "Cline n’est pas téléchargé. Téléchargez-le dans OpenBot pour continuer.",
  "error.provider.clineOutdated":
    "La CLI Cline {version} est trop ancienne. OpenBot nécessite la version 3.0.68 ou plus récente.",
  "error.provider.clineNotStarted": "Cline n’a pas pu démarrer. Exécutez `cline --version` dans un terminal.",
  "error.provider.clineVersionUnreadable": "Impossible de lire la version de la CLI Cline.",
  "error.provider.clineSignIn": "Connectez-vous avec Cline ou définissez CLINE_API_KEY pour utiliser Cline.",
  "error.provider.kimiArchivePath": "L’archive Kimi contient un chemin inattendu.",
  "error.provider.kimiChecksum": "La somme de contrôle de l’environnement d’exécution Kimi ne correspond pas.",
  "error.provider.kimiLicenseChecksum": "La somme de contrôle de la licence Kimi ne correspond pas.",
  "error.provider.kimiMissing": "Kimi n’est pas téléchargé. Téléchargez-le dans OpenBot pour continuer.",
  "error.provider.kimiOutdated":
    "La CLI Kimi {version} est trop ancienne. OpenBot nécessite la version 1.52.0 ou ultérieure.",
  "error.provider.kimiNotStarted": "Kimi n’a pas pu démarrer. Exécutez `kimi --version` dans un terminal.",
  "error.provider.kimiVersionUnreadable": "Impossible de lire la version de la CLI Kimi.",
  "error.provider.kimiSignIn": "Connectez-vous avec Kimi Code pour utiliser Kimi.",
  "error.provider.devinSignIn": "Connectez-vous avec Devin pour utiliser Devin.",
  "error.provider.copilotSignIn":
    "Connectez-vous avec GitHub ou définissez COPILOT_GITHUB_TOKEN pour utiliser GitHub Copilot.",
  "error.provider.mistralSignIn": "Connectez-vous avec Mistral ou définissez MISTRAL_API_KEY pour utiliser Mistral.",
  "error.provider.hermesMissing": "Hermes Agent n’est pas installé. Installez-le, puis réessayez.",
  "error.provider.hermesNotStarted": "Hermes Agent n’a pas pu démarrer. Exécutez `hermes --version` dans un terminal.",
  "error.provider.hermesVersionUnreadable": "Impossible de lire la version de Hermes Agent.",
  "error.provider.hermesSignIn":
    "Connectez-vous avec Nous Portal ou exécutez `hermes setup` dans un terminal pour utiliser Hermes.",
  "error.provider.hermesTurnFailed":
    "Hermes n’a pas pu terminer ce tour. Si sa réponse donne une raison, suivez-la. Sinon, un serveur MCP de cet agent est peut-être indisponible : vérifiez-le dans Marketplace, Apps, puis renvoyez votre message.",
  "error.provider.hermesProviderFailed":
    "Hermes n’a pas pu terminer ce tour, car son fournisseur de modèle a renvoyé une erreur. Suivez le message du fournisseur ci-dessous, ou choisissez un autre modèle pour cet agent, puis renvoyez votre message.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes a refusé ce message avant de commencer. Renvoyez-le. Si Hermes refuse chaque message, redémarrez OpenBot sur l’ordinateur qui exécute cet agent.",
  "error.provider.hermesConnectionLost":
    "Hermes a perdu sa connexion pendant ce message, il ne sait donc pas si le travail est terminé. Vérifiez ce que l’agent a fait avant de renvoyer le message.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes n'a pas pu passer à ce modèle. Vérifiez les noms du modèle et du fournisseur dans votre message, ou choisissez un modèle pour cet agent dans le sélecteur de modèle.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot n’a pas pu utiliser ce modèle : le modèle n’a pas accepté son réglage de réflexion. Sélectionnez un autre modèle pour cet agent, puis renvoyez votre message.",
  "error.provider.copilotAnswerIncomplete":
    "Le modèle s’est arrêté avant la fin de sa réponse. Renvoyez votre message ou sélectionnez un autre modèle pour cet agent.",
  "error.provider.usageLimitReached": "Le compte a atteint sa limite d’utilisation.",
  "error.provider.claudeContextFull":
    "Cette conversation est devenue trop longue pour Claude. OpenBot a ouvert une nouvelle session Claude Code avec l’historique de la conversation. Réessayez.",
  "error.provider.codexContextFull":
    "Cette discussion est devenue trop longue pour {provider}. OpenBot a démarré une nouvelle session {provider} avec l'historique récent de la discussion. Envoyez à nouveau votre message. Si ce message réapparaît, ouvrez les paramètres de l'agent et démarrez une nouvelle discussion.",
  "error.provider.codexContextRestarted":
    "Cette discussion est devenue trop longue pour {provider}. OpenBot a démarré une nouvelle session {provider} avec l'historique récent de la discussion et a renvoyé votre message.",
  "error.provider.claudeApiKeyNoCredit":
    "La clé API Anthropic n'a pas de crédit API. Un forfait Claude ne paie pas les requêtes faites avec une clé API. Ajoutez du crédit dans l'Anthropic Console, ou connectez-vous à Claude dans les réglages et sélectionnez le compte Claude dans le menu des modèles de l'agent.",
  "error.provider.claudeAccountNoCredit":
    "Le solde de crédits de votre compte Claude est trop bas. Certaines requêtes, comme le mode rapide, utilisent des crédits d’utilisation même si votre forfait Claude n’est pas épuisé. Ajoutez des crédits dans votre compte Claude, ou choisissez un autre modèle dans le menu des modèles de l’agent.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code utilise une clé API Anthropic non valide à la place de votre forfait Claude. Retirez la clé des paramètres de Claude Code ou des variables d'environnement, puis redémarrez OpenBot.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code envoie les requêtes à {host}, pas à Anthropic : les réglages de Claude Code ou les variables d’environnement définissent cette adresse d’API. {host} a refusé la requête à cause du solde du compte, pas à cause de votre forfait Claude. Ajoutez des fonds à votre compte {host}, ou choisissez un autre modèle dans le menu des modèles de l’agent.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Le service de Claude a bloqué cette requête. C'est en général un problème passager chez Claude, pas un problème avec votre compte. Renvoyez le message dans quelques minutes.",
  "error.provider.foreignReasoning":
    "{provider} n’a pas accepté le raisonnement précédent de cette conversation, car un autre compte ou une autre clé API l’a reçu. OpenBot a ouvert une nouvelle session {provider} avec l’historique de la conversation. Réessayez.",
  "error.provider.blankHistoryText":
    "Le modèle n’a pas accepté cette conversation, car son historique enregistré contient un message vide. OpenBot a ouvert une nouvelle session {provider} avec l’historique de la conversation. Réessayez.",
  "error.provider.codexHistoryItemMissing":
    "Codex n’a pas pu continuer cette conversation, car un élément manque dans son historique enregistré. OpenBot a ouvert une nouvelle session Codex avec l’historique de la conversation. Réessayez.",
  "error.provider.codexRequestRefused":
    "{provider} a refusé la requête de ce chat sans en donner la cause. Cela peut arriver dans un long chat avec beaucoup d'images. OpenBot a démarré une nouvelle session {provider} avec l'historique du chat. Réessayez.",
  "error.provider.codexSafetyBlocked":
    "{provider} a bloqué ce message à cause de ses règles de sécurité : {reason} L'agent ne voit plus ce message, il ne bloque donc pas vos prochains messages. Renvoyez votre demande avec d'autres mots.",
  "error.provider.codexSafetyBlockedKept":
    "{provider} a bloqué ce message à cause de ses règles de sécurité : {reason} Si {provider} bloque aussi vos prochains messages, démarrez une nouvelle discussion.",
  "error.provider.claudeSafetyBlocked":
    "{provider} a bloqué ce message à cause de ses règles de sécurité. L'agent ne voit plus ce message, il ne bloque donc pas vos prochains messages. Renvoyez votre demande avec d'autres mots.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} a bloqué ce message à cause de ses règles de sécurité. Si {provider} bloque aussi vos prochains messages, démarrez une nouvelle discussion.",
  "error.provider.codexAudioRefused":
    "Ce modèle ne peut pas écouter l’audio, il n’a donc pas accepté le son de ce chat. OpenBot a démarré une nouvelle session Codex avec l’historique du chat. Pour continuer, renvoyez votre demande et demandez à l’agent de travailler sans le son. Pour vérifier le son, choisissez dans le menu des modèles de l’agent un modèle qui peut écouter l’audio.",
  "error.provider.codexAudioUnreadable":
    "Le modèle n’a pas pu lire le son de ce chat. OpenBot a démarré une nouvelle session Codex avec l’historique du chat. Réessayez. Si vous avez envoyé un fichier audio, envoyez-en un autre.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex n’a pas pu charger les réglages de votre compte ChatGPT, l’agent s’est donc arrêté. Réessayez. S’il s’arrête encore, sélectionnez Reconnecter pour ChatGPT dans Réglages du serveur → Fournisseurs.",
  "error.provider.imageTooSmall":
    "Le modèle n'a pas accepté une image de ce chat, car l'image est trop petite. OpenBot a démarré une nouvelle session {provider} avec l'historique du chat. Réessayez.",
  "error.provider.imageTooLarge":
    "Le modèle n'a pas accepté une image de ce chat, car l'image est trop grande. OpenBot a démarré une nouvelle session {provider} avec l'historique du chat. Réessayez.",
  "error.provider.imageCountLimit":
    "Le modèle n'a pas accepté ce chat, car il contient trop d'images. OpenBot a démarré une nouvelle session {provider} avec l'historique du chat. Réessayez.",
  "error.provider.imageCountLimitRepeated":
    "Le modèle n'a de nouveau pas accepté ce chat : il contient trop d'images. Une tâche ouvre plus d'images que ce modèle n'en accepte, donc une nouvelle session n'aide pas. Choisissez Nouvelle discussion et demandez à l'agent d'ouvrir moins d'images par étape, ou un modèle qui accepte plus d'images.",
  "error.provider.imageUnreadable":
    "Le modèle n'a pas pu lire une image de ce chat. OpenBot a démarré une nouvelle session {provider} avec l'historique du chat. Réessayez. Si vous avez envoyé une image, envoyez-en une autre.",
  "error.provider.requestTooLarge":
    "Ce chat est devenu trop volumineux pour être envoyé au modèle. Les images du chat en sont souvent la cause. OpenBot a démarré une nouvelle session {provider} avec l'historique du chat. Réessayez.",
  "error.provider.opencodeSessionRejected":
    "OpenCode a refusé la requête sans en donner la cause. Cela peut arriver dans une longue conversation ou après un changement de modèle. OpenBot a démarré une nouvelle session OpenCode avec l’historique de la conversation. Réessayez. Si l’erreur continue, choisissez un autre modèle ou un effort plus faible.",
  "error.provider.opencodeInputRefused":
    "Le modèle a refusé le contenu de cette conversation sans en donner la cause. Un fichier de la conversation, comme un PDF ou une image, peut en être la cause. OpenBot a démarré une nouvelle session OpenCode avec l’historique de la conversation. Renvoyez votre message sans le fichier, ou choisissez un autre modèle.",
  "error.provider.opencodeCompactionFailed":
    "Le modèle n’a pas pu résumer cette longue conversation pour libérer de la place dans sa fenêtre de contexte. OpenBot a démarré une nouvelle session OpenCode avec l’historique. Réessayez. Si l’erreur continue, choisissez un modèle plus puissant.",
  "error.provider.museMcpStartupFault":
    "Muse n’a pas pu démarrer un serveur MCP et a bloqué MCP dans cette session. OpenBot a démarré une nouvelle session Muse avec l’historique de la conversation. Réessayez. Si l’erreur persiste, désactivez Computer Use ou le serveur MCP en échec pour cet agent.",
  "error.provider.claudeSessionMissing":
    "Claude Code n’a pas trouvé la session enregistrée de cette conversation. OpenBot a ouvert une nouvelle session Claude Code avec l’historique de la conversation. Réessayez.",
  "error.provider.claudeMcpHistoryRefused":
    "Le modèle n’a pas pu lire un appel d’outil précédent de cette conversation. OpenBot a ouvert une nouvelle session Claude Code avec l’historique de la conversation. Réessayez. Si l’erreur continue, sélectionnez un autre modèle.",
  "error.provider.opencodeSessionMissing":
    "OpenCode n’a pas trouvé la session enregistrée de cette conversation. OpenBot a ouvert une nouvelle session OpenCode avec l’historique de la conversation. Réessayez.",
  "error.provider.sessionTurnLimit":
    "Le service du modèle n’autorise qu’un nombre fixe de tours par session, et cette conversation l’a atteint. OpenBot a ouvert une nouvelle session {provider} avec l’historique de la conversation. Réessayez.",
  "error.provider.grokSignIn": "Exécutez `grok login` ou définissez XAI_API_KEY pour utiliser Grok.",
  "error.provider.acpSignInNoStart":
    "Le fournisseur n’a pas démarré, donc la connexion n’a pas pu commencer. Réessayez ou redémarrez OpenBot.",
  "error.provider.acpSignInTimedOut": "La connexion a expiré.",
  "error.provider.acpSignInStopped": "La connexion s’est arrêtée avant la fin.",
  "error.provider.geminiNoBrowserUseCode":
    "Cet ordinateur n’a pas de navigateur pour la connexion à Google. Choisissez « Connexion par code », ouvrez le lien sur n’importe quel appareil, puis collez le code.",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini ne peut afficher sa page de connexion que sur l’ordinateur qui l’exécute. Choisissez « Connexion par code », ouvrez le lien sur n’importe quel appareil, puis collez le code.",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini ne peut afficher sa page de connexion que sur l’ordinateur qui l’exécute. Choisissez « Ajouter un compte par code », ouvrez le lien sur n’importe quel appareil, puis collez le code.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini n’a pas pu ouvrir la page de connexion. Installez un navigateur et xdg-utils, puis connectez-vous depuis une session de bureau sur cet hôte. Un serveur sans bureau ne peut pas terminer cette connexion.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini n’a pas pu ouvrir la page de connexion dans votre navigateur. Vérifiez votre navigateur par défaut, puis reconnectez-vous.",
  "error.provider.acpSignInFailed": "La connexion n’a pas abouti.",
  "error.provider.acpSignInFailedReason": "La connexion n’a pas abouti : {reason}",
  "error.provider.acpSignInNetwork":
    "La connexion n’a pas pu joindre le serveur du fournisseur. Vérifiez la connexion réseau et les réglages DNS de l’ordinateur qui exécute OpenBot, puis réessayez.",
  "error.provider.acpSignOutFailed": "La déconnexion n’a pas abouti.",
  "error.provider.acpSignOutFailedReason": "La déconnexion n’a pas abouti : {reason}",
  "error.provider.acpSignInMethodMissing":
    "Ce fournisseur ne propose pas cette connexion sur cet ordinateur. Mettez à jour le fournisseur, puis réessayez.",
  "error.provider.httpsSignInLinkOnly": "Seuls les liens de connexion HTTPS peuvent s’ouvrir dans le navigateur.",
  "error.provider.geminiKeyRefused":
    "Gemini a refusé la clé d’API enregistrée. Remplacez ou supprimez la clé dans les Réglages, puis reconnectez-vous.",
  "error.provider.geminiKeyRateLimited":
    "Gemini a refusé la requête, car votre clé d’API Gemini enregistrée a atteint une limite de débit ou son quota. La clé est utilisée à la place de votre abonnement Google. Attendez quelques minutes ou choisissez un autre modèle, puis réessayez. Pour utiliser votre abonnement Google, supprimez la clé dans les Réglages.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Votre clé d’API Gemini enregistrée n’a aucun quota pour ce modèle. La clé est utilisée à la place de votre abonnement Google. Choisissez un autre modèle, ou supprimez la clé dans les Réglages pour utiliser votre abonnement Google.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini ne peut pas ouvrir le fichier de réglages de ce compte, donc il ne peut pas se connecter. Supprimez ce compte, puis ajoutez-le à nouveau.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini ne peut pas ouvrir son fichier de réglages sur cet ordinateur, donc il ne peut pas se connecter. Quittez les autres apps qui utilisent Gemini, puis quittez et rouvrez OpenBot.",
  "error.provider.geminiVerificationRequired":
    "Google doit vérifier votre compte avant que Gemini puisse répondre. Vérifiez votre compte Google dans un navigateur, puis renvoyez votre message.",
  "error.provider.keyProviderRefused":
    "{provider} a refusé la clé d’API enregistrée. Remplacez ou supprimez la clé dans les Réglages, puis réessayez.",
  "error.provider.keyProviderNoBalance":
    "Le compte {provider} de la clé d’API enregistrée n’a pas de solde. Ajoutez du crédit au compte, puis réessayez.",
  "error.provider.keyProviderLowCredit":
    "Le compte {provider} de la clé d’API enregistrée n’a pas assez de crédit pour une réponse de ce modèle. Ajoutez du crédit au compte ou sélectionnez un autre modèle, puis réessayez.",
  "error.provider.modelServiceRefused":
    "Le service du modèle a refusé la requête. Choisissez un autre modèle ou vérifiez votre accès à ce modèle auprès du service.",
  "error.provider.modelServiceRefusedReason":
    "Le service du modèle a refusé la requête : {reason}. Choisissez un autre modèle ou vérifiez votre accès à ce modèle auprès du service.",
  "error.provider.messageTooLarge": "OpenBot a arrêté {provider}, car il a envoyé un message de plus de {limit} Mo.",
  "error.provider.customAgentIdInvalid":
    "Un ID d’agent ne peut contenir que des lettres minuscules, des chiffres ou `-`, et ne peut pas être l’ID d’un fournisseur intégré.",
  "error.provider.customAgentEnvInvalid":
    "Un nom de variable ne peut contenir que des lettres, des chiffres ou `_`, et ne doit pas commencer par un chiffre. Utilisez chaque nom une seule fois, 16 noms au plus.",
  "error.provider.customAgentUsagePromptInvalid":
    "Une commande d’utilisation doit tenir sur une ligne de 256 caractères au maximum.",
  "error.provider.customAgentCommandInvalid":
    "La commande doit être un chemin complet, un chemin qui commence par ~/, ou un nom de commande sans espaces.",
  "error.provider.customAgentArgsInvalid":
    "Un argument ne peut pas contenir de saut de ligne. Utilisez au plus 32 arguments.",
  "error.provider.customAgentWindowsScript":
    "Une commande .cmd ou .bat n’accepte que des lettres, des chiffres et - _ . , : = @ + / \\ dans ses arguments.",
  "error.provider.customAgentNotFound": "OpenBot ne trouve pas {command}. Saisissez le chemin complet de la commande.",
  "error.provider.customAgentCheckTimedOut": "L’agent n’a pas répondu en 20 secondes.",
  "error.provider.customAgentCheckStopped": "L’agent s’est arrêté avant de répondre.",
  "error.provider.customAgentProtocolVersion":
    "L’agent utilise la version {version} d’ACP. OpenBot utilise la version 1.",
  "error.provider.customAgentCheckFailed": "L’agent n’a pas répondu comme un agent ACP.",
  "error.provider.customAgentRemoveBusy":
    "Attendez la fin du tour actif et de la file d’attente avant de supprimer cet agent personnalisé.",
  "error.provider.customAgentNone": "Aucun agent personnalisé n’est enregistré.",
  "error.provider.customAgentMissing": "Cet agent personnalisé n’est plus enregistré. Choisissez un autre modèle.",
  "error.provider.customAgentSignIn": "Connectez-vous avec la commande propre à l’agent, puis réessayez.",
  "error.provider.customAgentsReadOnly":
    "Les agents personnalisés enregistrés ont été écrits par une version plus récente d’OpenBot, ou le fichier est illisible. Mettez à jour OpenBot pour les modifier.",
  "error.provider.customAgentNoSecureStorage":
    "Cet ordinateur n’a pas de stockage sécurisé : impossible d’enregistrer les valeurs d’environnement. Supprimez-les et réessayez.",
  "error.provider.customAgentNotSaved":
    "Cet agent personnalisé n’est pas enregistré. Actualisez la liste et réessayez.",
  "error.provider.customAgentWorkspaceOnly":
    "{reason}. « Espace de travail seul » bloque cette action. Essayez « Accès complet ».",
  "error.provider.customAgentModelsNotListed": "{agent} n’a pas listé ses modèles. {reason}",
  "error.provider.customAgentTooMany": "Vous pouvez enregistrer au plus {count} agents personnalisés.",
  "error.provider.customAgentEnvValueMissing": "Saisissez une valeur pour {name}.",
  "error.provider.off": "{provider} est désactivé dans OpenBot. Activez-le d’abord dans les réglages des fournisseurs.",
  "error.provider.inUse": "Un agent utilise {provider}. Changez son modèle avant de désactiver ce fournisseur.",
  "error.provider.useBusy": "Attendez la fin de la vérification du fournisseur ou de la connexion, puis réessayez.",
  "error.provider.useSettingsReadOnly":
    "Les réglages enregistrés du fournisseur sont illisibles. Mettez à jour OpenBot avant de les modifier.",
  "error.provider.useChangeFailed": "OpenBot n’a pas pu modifier le réglage du fournisseur.",
  "error.provider.accountsUnsupported": "{provider} ne peut avoir qu’un seul compte.",
  "error.provider.accountPoolUnsupported":
    "{provider} ne peut pas répartir les agents entre plusieurs comptes. Choisissez le compte de chaque agent.",
  "error.provider.accountNeedsConnection": "Connectez {provider} avant d’ajouter un autre compte.",
  "error.provider.usageResetUnsupported": "{provider} ne peut pas réinitialiser les limites d’usage.",
  "error.provider.signOutUnsupported": "OpenBot ne peut pas déconnecter la connexion {provider}.",
  "error.provider.usageResetNotConnected": "Reconnectez-vous à ce compte {provider} avant de réinitialiser son usage.",
  "error.provider.accountLimit": "{provider} peut avoir au maximum {limit} comptes.",
  "error.provider.accountNotFound": "Ce compte {provider} n’est pas sur cet ordinateur. Actualisez et réessayez.",
  "error.provider.accountAlreadyAdded": "Ce compte {provider} est déjà connecté.",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google a utilisé un compte {provider} déjà connecté. Google utilise le compte connecté dans votre navigateur. Pour ajouter un autre compte, choisissez Ajouter un compte par code, puis le compte sur la page Google.",
  "error.provider.accountDefault": "Le premier compte {provider} ne peut pas être supprimé.",
  "error.provider.accountUsesKey":
    "Ce compte {provider} utilise la clé API enregistrée et n'a pas de connexion. Changez la clé dans Réglages du serveur → Fournisseurs.",
  "error.provider.accountNeedsKey":
    "Un nouveau compte {provider} a besoin d’une clé d’API. Mettez à jour OpenBot sur cet appareil, puis ajoutez le compte de nouveau.",
  "error.provider.accountKeyRefused": "{provider} n’a pas accepté cette clé d’API. Vérifiez la clé, puis réessayez.",
  "error.provider.accountKeyUnreachable":
    "OpenBot n’a pas pu joindre {provider} pour vérifier la clé d’API. Vérifiez la connexion internet, puis réessayez.",
  "error.provider.accountKeySignedOut":
    "{provider} n’accepte plus la clé d’API de ce compte. Donnez une nouvelle clé au compte.",
  "error.provider.accountInUse": "Un agent qui utilise ce compte est au travail. Réessayez quand l’agent s’arrête.",
  "error.provider.accountsReadOnly":
    "Les comptes enregistrés du fournisseur sont illisibles. Mettez à jour OpenBot avant de les modifier.",
  "error.provider.accountSignedOut": "Ce compte {provider} est déconnecté. Reconnectez-vous.",
  "error.provider.sessionSettingUnavailable":
    "Ce réglage n’est pas disponible dans la session actuelle du fournisseur.",
  "error.provider.sessionSettingInvalid": "Cette valeur n’est pas disponible pour ce réglage.",
  "error.provider.sessionSettingsBusy": "Attendez la fin du tour en cours avant de modifier un réglage de session.",
  "error.provider.sessionSettingsTimedOut": "La session de l’agent n’a pas répondu à temps. Réessayez.",
  "error.provider.piOutdated":
    "Pi {version} est trop ancien. Installez Pi 1.1.0 ou une version ultérieure pour la prise en charge native de RPC et MCP.",
  "error.provider.nativeMissing": "La CLI {provider} n’est pas installée. Téléchargez-la dans les Réglages.",
  "error.provider.nativeNotStarted":
    "OpenBot a trouvé le {provider} que vous avez installé, mais il n’a pas démarré. Mettez à jour ou réinstallez {provider}, puis réessayez.",
  "error.provider.nativeManagedNotStarted":
    "{provider} n’a pas démarré sur l’ordinateur qui exécute ce serveur. Redémarrez OpenBot sur cet ordinateur. S’il ne démarre toujours pas, choisissez Aide > Signaler un problème.",
  "error.provider.nativeVersionUnreadable": "Impossible de lire la version de la CLI {provider}.",
  "error.provider.piSessionBusy": "Attendez la fin du tour Pi en cours.",
  "error.provider.acpSessionBusy": "{provider} termine encore un tour arrêté. Réessayez dans un instant.",
  "error.provider.acpSettingsConflict":
    "{provider} a modifié ce chat pendant qu'OpenBot appliquait ses réglages. Réessayez.",
  "error.provider.acpSessionStale":
    "{provider} n'a pas pu charger la dernière version de ce chat. Renvoyez votre message.",
  "error.provider.acpModelNotOffered":
    "{provider} ne propose pas {model} pour le moment. Choisissez un autre modèle pour cet agent, puis réessayez.",
  "error.provider.piStopped": "Pi n’est pas en cours d’exécution. Connectez Pi et réessayez.",
  "error.provider.piStartTimeout": "{provider} a mis trop de temps à démarrer. Redémarrez {provider} pour réessayer.",
  "error.provider.piSessionMissing": "Le fichier de session Pi n’est pas disponible sur cet ordinateur.",
  "error.provider.piResumeCancelled": "Pi a annulé la reprise de la session. Réessayez.",
  "error.provider.piSessionIdentity": "Pi a renvoyé une autre session. La session enregistrée n’a pas été remplacée.",
  "error.provider.piExtensionFailed":
    "Pi s’est arrêté, car il n’a pas pu charger une extension. Supprimez ou mettez à jour cette extension, puis réessayez. {detail}",
  "error.provider.piThreadStopped":
    "Pi s’est arrêté de façon inattendue avant de terminer ce tour. Envoyez un message pour continuer.",
  "error.provider.piModelInvalid": "Sélectionnez un modèle Pi qui inclut son fournisseur.",
  "error.provider.piToolInvalid": "L’outil a renvoyé un résultat non valide.",
  "error.provider.piSignIn": "Utilisez /login dans Pi sur l’ordinateur hôte. Fermez Pi une fois la connexion terminée.",
  "error.provider.museBusy": "La session Muse est occupée.",
  "error.provider.museStopped": "Le client Muse n’est pas en cours d’exécution.",
  "error.provider.museUnexpectedProvider": "Muse a renvoyé un fournisseur de modèles inattendu.",
  "error.provider.museNoActiveTurn": "Muse n’a aucun tour actif à orienter.",
  "error.provider.museInvalidProtocol": "Muse a renvoyé une réponse de protocole non valide.",
  "error.provider.museNotStarted": "Muse n’a pas démarré.",
  "error.provider.museNativeWindows": "Muse nécessite un exécutable natif sous Windows.",
  "error.provider.museStartTimeout": "L’initialisation de Muse a expiré.",
  "error.provider.museStartStopped": "Muse s’est arrêté pendant l’initialisation.",
  "error.provider.museProtocolVersion": "Version du protocole Muse non prise en charge.",
  "error.provider.museHistoryRequired": "Muse doit conserver l’historique de session.",
  "error.provider.museRequestUnsupported": "Requête du serveur Muse non prise en charge.",
  "error.provider.museConnectionFailed":
    "La connexion à Muse a échoué. Reprenez la conversation pour récupérer son historique enregistré.",
  "error.provider.museChatStopped": "Muse s'est arrêté pendant cette réponse. Envoyez à nouveau votre message.",
  "error.provider.museUnknownSession": "Session Muse inconnue.",
  "error.provider.museInvalidToolResult": "Résultat d’outil OpenBot non valide.",
  "error.provider.museMcpRequired": "Muse doit prendre en charge les serveurs MCP de session.",
  "error.provider.museSessionMismatch": "Muse a renvoyé une autre session.",
  "error.provider.museCompactRejected": "Muse n’a pas accepté le compactage.",
  "error.provider.museTurnMismatch": "Muse a renvoyé un autre tour.",
  "error.provider.museHistoryMismatch": "L’historique Muse mélange plusieurs sessions.",
  "error.provider.museRecoveryFailed": "Muse n’a pas pu récupérer les événements manquants.",
  "error.provider.museHistoryStalled": "Le curseur de l’historique Muse n’a pas avancé.",
  "error.provider.museApprovalUnavailable": "Muse n’a pas proposé cette réponse d’approbation.",
  "error.provider.museHistoryOwner": "L’historique Muse appartient à une autre session.",
  "error.provider.museHistoryMissing": "Muse n’a pas renvoyé l’historique de session.",
  "error.provider.museEmptyInput": "Muse a besoin d’un texte ou d’une image.",
  "error.provider.museMethodUnsupported": "Muse ne prend pas en charge {method}.",
  "error.provider.museTurnFailed": "Le tour Muse a échoué.",
  "error.provider.museModelUnavailable":
    "Muse ne peut pas utiliser ce modèle. Muse n’est peut-être pas disponible dans le pays où cet agent s’exécute, ou ce compte n’a pas accès au modèle. Choisissez un autre modèle, puis réessayez.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse n’a pas pu terminer cette requête. Muse utilise votre clé d’API Meta enregistrée, pas votre connexion. Remplacez la clé, ou supprimez-la dans les Réglages pour utiliser votre connexion.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse ne peut pas générer de profil sans accès à des outils externes. Utilisez un autre fournisseur pour générer le profil, puis sélectionnez Muse pour l’agent.",
  "error.provider.museAuthUnverified":
    "L’authentification Muse n’est pas vérifiée. Connectez-vous sur l’ordinateur hôte, ou définissez une clé d’API Meta.",
  "error.provider.museSignIn": "Connectez-vous à Muse sur l’ordinateur hôte pour continuer.",
  "error.provider.inceptionSignIn": "Ajoutez une clé d’API Inception pour continuer.",
  "error.provider.deepseekSignIn": "Ajoutez une clé d’API DeepSeek pour continuer.",
  "error.provider.openrouterKeyLimit":
    "Cette demande dépasse le plafond de dépenses de la clé API OpenRouter enregistrée. Vérifiez ce plafond dans la page Keys d’OpenRouter.",
  "error.provider.openrouterInFlightBudget":
    "Vos demandes en cours ont atteint le plafond de dépenses temporaire d’OpenRouter. Patientez un instant, puis réessayez.",
  "error.provider.openrouterCreditLimit":
    "OpenRouter a refusé cette demande. Dans OpenRouter, vérifiez le plafond de la clé API sous Keys et le solde sous Credits. Vous pouvez aussi essayer un modèle moins cher.",
  "error.provider.openrouterSignIn": "Ajoutez une clé d’API OpenRouter pour continuer.",
  "error.provider.terminalLoginFailed":
    "Le terminal de connexion n’a pas pu s’ouvrir. Ouvrez la CLI du fournisseur sur cet hôte et connectez-vous-y, puis actualisez les fournisseurs.",
  "error.provider.nativeArchiveInvalid": "Le téléchargement du fournisseur ne contient pas d’installation valide.",
  "error.provider.nativeChecksum": "L’installation du fournisseur a échoué au contrôle d’intégrité.",
  "error.provider.registryUnavailable": "Le registre ACP n’est pas disponible. Réessayez.",
  "error.provider.registryInvalid": "Le registre ACP a renvoyé des données non valides.",
  "error.provider.registryMissing": "Cet agent n’est pas dans le registre ACP.",
  "error.provider.registryBusy": "Une installation est déjà en cours pour cet agent.",
  "error.provider.registryCancelled": "L’installation de l’agent a été annulée.",
  "error.provider.registryPrerequisite": "Installez {tool} sur l’hôte avant d’installer cet agent.",
  "error.provider.registryBindingChanged": "L’agent personnalisé a changé pendant l’installation. Réessayez.",
  "error.provider.registryInstallFailed":
    "L’installation de l’agent a échoué. L’installation précédente n’a pas changé.",
  "error.provider.hermesInstallFailed":
    "Hermes Agent ne s’est pas installé. Réessayez, ou suivez le guide d’installation.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent a besoin de git et de curl. Installez-les, puis réessayez.",
  "error.provider.registryRemoveBusy":
    "Attendez la fin de l’installation de l’agent et du travail ACP en cours avant de le supprimer.",
} as const satisfies PartialTranslation<typeof source>;
