import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/mcp";

export const messages = {
  "mcp.connect.unreachable": "Impossible de joindre ce serveur.",
  "mcp.connect.title": "Connecter {name}",
  "mcp.connect.notConnected": "Non connecté",
  "mcp.connect.close": "Fermer la connexion à {name}",
  "mcp.connect.getKey": "Obtenir une clé",
  "mcp.connect.useKey": "Utiliser plutôt une clé API",
  "mcp.connect.useSignIn": "Se connecter plutôt",
  "mcp.connect.keyDescription":
    "Collez un identifiant de votre compte {name}. OpenBot se connecte avec et le conserve sur {host}.",
  "mcp.connect.thisComputer": "cet ordinateur",
  "mcp.connect.noCredentialDescription":
    "{name} ne demande aucun identifiant. OpenBot se connecte une fois pour voir les outils proposés.",
  "mcp.connect.connect": "Connecter",
  "mcp.connect.required": "Obligatoire.",
  "mcp.connect.keptOn": "Conservé sur {host}.",
  "mcp.connect.httpsLinkRequired": "Saisissez un lien https de {hostname}.",
  "mcp.local.description":
    "{name} exécute ce serveur dans son application de bureau, sur cet ordinateur. Activez-le, puis connectez-vous.",
  "mcp.local.stepsTitle": "Activer le serveur dans {name}",
  "mcp.local.address": "Adresse",
  "mcp.local.docs": "Guide d’installation",
  "mcp.signIn.description":
    "Connectez-vous à votre compte {name}. OpenBot obtient les outils accessibles à ce compte, sans mot de passe.",
  "mcp.signIn.waiting": "En attente du navigateur…",
  "mcp.signIn.continue": "Continuer vers {name}",
  "mcp.signIn.pageDescription": "Cette page est ouverte dans le navigateur de {host}. Connectez-vous ici.",
  "mcp.signIn.copyHint": "Si la page ne se charge pas, copiez le lien et ouvrez-le dans un autre navigateur.",
  "mcp.signIn.copyLink": "Copier le lien",
  "mcp.signIn.pasteHint":
    "Si vous vous connectez sur un autre appareil, copiez l’adresse que son navigateur affiche à la fin et collez-la ici.",
  "mcp.test.connected": { one: "Connecté · {count} outil", other: "Connecté · {count} outils" },
  "mcp.test.noTools":
    "Connecté, mais le serveur ne propose aucun outil. Vérifiez quels outils sont activés dans les réglages du service, puis testez à nouveau.",
  "mcp.status.testing": "Test…",
  "mcp.status.failed": "Échec",
  "mcp.status.enabled": "Activé",
  "mcp.status.disabled": "Désactivé",
  "mcp.status.signedIn": "Connecté",
  "mcp.status.signingIn": "Connexion…",
  "mcp.status.signInNeeded": "Connexion requise",
  "mcp.status.signInAppNeeded": "App de connexion requise",
  "mcp.status.refused": "Refusé",
  "mcp.status.checkUrl": "Vérifiez l’URL",
  "mcp.status.noAnswer": "Pas de réponse",
  "mcp.status.didNotStart": "Non démarré",
  "mcp.status.unreachable": "Injoignable",
  "mcp.server.providerLimitNote":
    "Claude et Codex uniquement : un serveur avec un répertoire de travail n’est pas transmis aux autres fournisseurs.",
  "mcp.server.runtimeDownloading":
    "Téléchargement de l’environnement d’exécution des serveurs STDIO. Un serveur peut ne pas démarrer avant la fin.",
  "mcp.server.runtimeDownloadingProgress":
    "Téléchargement de l’environnement d’exécution des serveurs STDIO ({percent} %). Un serveur peut ne pas démarrer avant la fin.",
  "mcp.server.runtimeDownloadFailed":
    "L’environnement d’exécution des serveurs STDIO n’a pas été téléchargé. Un serveur démarre quand même si Node est installé sur cet ordinateur.",
  "mcp.panel.saveFailed": "Impossible d’enregistrer cette modification.",
  "mcp.panel.noAnswer": "Ce serveur n’a pas répondu.",
  "mcp.panel.connectTitle": "Connecter un MCP personnalisé",
  "mcp.panel.editTitle": "Modifier le serveur MCP",
  "mcp.panel.enable": "Activer {name}",
  "mcp.panel.detailsTitle": "Détails",
  "mcp.panel.detailsDescription": "Nommez ce serveur et choisissez comment OpenBot le joint.",
  "mcp.panel.transport": "Transport",
  "mcp.panel.name": "Nom",
  "mcp.panel.namePlaceholder": "Nom du serveur MCP",
  "mcp.panel.launchTitle": "Lancement",
  "mcp.panel.command": "Commande de lancement",
  "mcp.panel.commandDescription":
    "Le programme uniquement. Le lancement ne lit pas ce champ comme une ligne de commande : un mot comme serve-sqlite va dans Arguments ci-dessous.",
  "mcp.panel.arguments": "Arguments",
  "mcp.panel.argumentsDescription":
    "Mettez chaque argument sur sa propre ligne, par exemple -y sur une ligne et le nom du paquet sur la suivante. Gardez sur une seule ligne un chemin de dossier qui contient des espaces.",
  "mcp.panel.addArgument": "Ajouter un argument",
  "mcp.panel.argument": "Argument {position}",
  "mcp.panel.removeArgument": "Supprimer l’argument {position}",
  "mcp.panel.environmentVariables": "Variables d’environnement",
  "mcp.panel.addEnvironmentVariable": "Ajouter une variable d’environnement",
  "mcp.panel.environmentVariableKey": "Clé de la variable d’environnement {position}",
  "mcp.panel.environmentVariableValue": "Valeur de la variable d’environnement {position}",
  "mcp.panel.removeEnvironmentVariable": "Supprimer la variable d’environnement {position}",
  "mcp.panel.passthrough": "Variables d’environnement transmises",
  "mcp.panel.addVariable": "Ajouter une variable",
  "mcp.panel.passthroughVariable": "Variable transmise {position}",
  "mcp.panel.removePassthroughVariable": "Supprimer la variable transmise {position}",
  "mcp.panel.workingDirectory": "Répertoire de travail",
  "mcp.panel.workingDirectoryDescription":
    "Les agents Claude et Codex et le test de connexion démarrent le serveur ici. Laissez vide pour donner ce serveur à tous les fournisseurs : les autres fournisseurs ne peuvent pas définir de répertoire, ils ignorent donc un serveur qui en indique un.",
  "mcp.panel.endpointTitle": "Point de terminaison",
  "mcp.panel.endpointDescription": "Tous les fournisseurs peuvent utiliser un serveur MCP HTTP.",
  "mcp.panel.serverUrl": "URL du serveur",
  "mcp.panel.headers": "En-têtes",
  "mcp.panel.addHeader": "Ajouter un en-tête",
  "mcp.panel.headerKey": "Clé de l’en-tête {position}",
  "mcp.panel.headerValue": "Valeur de l’en-tête {position}",
  "mcp.panel.removeHeader": "Supprimer l’en-tête {position}",
  "mcp.panel.key": "Clé",
  "mcp.panel.value": "Valeur",
  "mcp.panel.testTitle": "Test",
  "mcp.panel.testDescription":
    "Se connecte une fois avec ces réglages et indique les outils proposés. Les réglages du serveur ne sont pas enregistrés.",
  "mcp.panel.testConnection": "Tester la connexion",
  "mcp.panel.notTested": "Pas encore testé.",
  "mcp.panel.signIn": "Se connecter",
  "mcp.panel.signOut": "Se déconnecter",
  "mcp.panel.cancelSignIn": "Annuler la connexion",
  "mcp.panel.useAddress": "Utiliser cette adresse",
  "mcp.panel.signInTo": "Se connecter à {name}",
  "mcp.panel.noSignInNeeded": "{name} n’a pas besoin de connexion. Il fonctionne déjà.",
  "mcp.panel.signInAppNeeded":
    "Le serveur de connexion ne peut pas enregistrer OpenBot comme application. Pour vous connecter, ajoutez une app de connexion dans la section App de connexion.",
  "mcp.panel.signInAppNeededTools": {
    one: "Le serveur répond et a {count} outil. Son serveur de connexion ne peut pas enregistrer OpenBot comme application. Pour vous connecter, ajoutez une app de connexion dans la section App de connexion.",
    other:
      "Le serveur répond et a {count} outils. Son serveur de connexion ne peut pas enregistrer OpenBot comme application. Pour vous connecter, ajoutez une app de connexion dans la section App de connexion.",
  },
  "mcp.panel.signInWaiting": {
    one: "Terminez la connexion dans votre navigateur. OpenBot cesse d’attendre après {count} minute.",
    other: "Terminez la connexion dans votre navigateur. OpenBot cesse d’attendre après {count} minutes.",
  },
  "mcp.panel.signInWaitingOn": {
    one: "Ouverture de la page de connexion sur {host}. OpenBot cesse d’attendre après {count} minute.",
    other: "Ouverture de la page de connexion sur {host}. OpenBot cesse d’attendre après {count} minutes.",
  },
  "mcp.panel.appTitle": "App de connexion",
  "mcp.panel.appDescription":
    "Utilisez une app OAuth que vous avez enregistrée auprès du fournisseur du serveur. OpenBot l’utilise quand le serveur ne peut pas enregistrer OpenBot lui-même. Laissez vide pour qu’OpenBot s’enregistre.",
  "mcp.panel.appSaveFirst": "Enregistrez d’abord ce serveur. Vous pourrez ensuite ajouter une app de connexion.",
  "mcp.panel.appUrlChanged":
    "Enregistrez d’abord la nouvelle URL du serveur. L’app de connexion appartient à l’URL enregistrée.",
  "mcp.panel.appLoadFailed": "Impossible de lire l’app de connexion.",
  "mcp.panel.callbackUrl": "URL de rappel",
  "mcp.panel.callbackUrlDescription": "Ajoutez exactement cette URL aux URL de redirection autorisées de l’app.",
  "mcp.panel.callbackUrlOnHost":
    "{host} se connecte avec son propre navigateur : cette URL est donc sur {host}. Ajoutez exactement cette URL aux URL de redirection autorisées de l’app.",
  "mcp.panel.callbackUrlUnavailable": "Aucune URL de rappel n’est disponible.",
  "mcp.panel.copyCallbackUrl": "Copier l’URL de rappel",
  "mcp.panel.clientId": "ID client",
  "mcp.panel.clientSecret": "Secret client",
  "mcp.panel.clientSecretDescription": "Facultatif. Uniquement pour une app qui a un secret.",
  "mcp.panel.clientSecretSaved": "Secret enregistré. Saisissez un nouveau secret pour le remplacer.",
  "mcp.panel.clientSecretRemoved": "Le secret est supprimé quand vous enregistrez l’app.",
  "mcp.panel.removeClientSecret": "Supprimer le secret",
  "mcp.panel.scopes": "Portées",
  "mcp.panel.scopesDescription": "Facultatif. Séparez les portées par des espaces.",
  "mcp.panel.saveApp": "Enregistrer l’app",
  "mcp.panel.removeApp": "Supprimer l’app",
  "mcp.panel.appSaved": "App enregistrée. Connectez-vous pour l’utiliser.",
  "mcp.panel.appRemoved": "App supprimée.",
  "mcp.signIn.relayDescription":
    "Connectez-vous sur {page} dans votre navigateur. Quand vous avez terminé, OpenBot envoie la connexion à {host}.",
  "mcp.signIn.relayOpenDescription":
    "Connectez-vous sur {page} dans votre navigateur. Quand vous avez terminé, collez ici l’adresse affichée. OpenBot envoie ensuite la connexion à {host}.",
  "mcp.signIn.relayDeviceDescription":
    "Connectez-vous sur {page} dans votre navigateur et terminez-y la connexion. {host} détecte la connexion lui-même.",
  "mcp.signIn.relayOpen": "Ouvrir la page de connexion",
  "mcp.signIn.relayCopy": "Copier le lien",
  "mcp.signIn.relayPasteHint":
    "Si le navigateur ne revient pas vers OpenBot, copiez l’adresse qu’il affiche et collez-la ici.",
  "mcp.signIn.relayPasteRequired":
    "OpenBot ne peut pas récupérer seul la connexion depuis le navigateur. Quand vous avez terminé, copiez l’adresse affichée et collez-la ici.",
  "mcp.signIn.relayAddress": "Adresse du navigateur",
  "mcp.signIn.relaySend": "Envoyer",
  "mcp.panel.callbackUrlRelayed":
    "La page de connexion s’ouvre dans votre navigateur, et OpenBot sur votre ordinateur envoie la connexion à {host}. Ajoutez exactement cette URL aux URL de redirection autorisées de l’app.",
} as const satisfies PartialTranslation<typeof source>;
