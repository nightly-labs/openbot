import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Code",
  "marketplace.category.design": "Design",
  "marketplace.category.dataAnalytics": "Données et analyse",
  "marketplace.category.documents": "Documents",
  "marketplace.category.productivity": "Productivité",
  "marketplace.category.research": "Recherche",
  "marketplace.category.automation": "Automatisation",
  "marketplace.category.other": "Autre",
  "marketplace.loadFailed": "Impossible de charger la Marketplace.",
  "marketplace.loading.skills": "Chargement des compétences",
  "marketplace.loading.agents": "Chargement des agents",
  "marketplace.noMatch.skills": "Aucune compétence ne correspond à cette recherche.",
  "marketplace.noMatch.agents": "Aucun agent ne correspond à cette recherche.",
  "marketplace.loadMore": "Charger plus",
  "marketplace.version": "Version {version}",

  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Types de contenu de la Marketplace",
  "marketplace.tab.agents": "Agents",
  "marketplace.tab.skills": "Compétences",
  "marketplace.description.apps": "Connectez les outils et les services avec lesquels vos agents travaillent.",
  "marketplace.description.agents": "Des agents prêts à l’emploi, avec leurs propres instructions et compétences.",
  "marketplace.description.skills": "Des instructions qui apprennent une tâche ou un outil à un agent.",

  "marketplace.plugins.missing": "Ce plugin n’est pas dans le catalogue OpenBot.",

  "marketplace.agents.loadingDetail": "Chargement des détails de l’agent…",
  "marketplace.agents.skills": "Compétences",
  "marketplace.agents.routines": "Routines",
  "marketplace.agents.routineInactive": "Inactive",
  "marketplace.agents.by": "par {name}",
  "marketplace.agents.routineCount": { one: "{count} routine", other: "{count} routines" },
  "marketplace.agents.yours": "Vos agents",
  "marketplace.agents.all": "Tous les agents",
  "marketplace.agents.missing": "Cet agent n’est pas dans la Marketplace.",
  "marketplace.agents.trust.reviewed":
    "Créé par un autre utilisateur d’OpenBot. OpenBot l’a examiné avant sa publication.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Créé par un autre utilisateur d’OpenBot. OpenBot l’a examiné avant sa publication. Une fois ajouté, il peut agir en votre nom.",
  "marketplace.agents.trust.pending": "Partagé par son créateur avant l’examen d’OpenBot.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Partagé par son créateur avant l’examen d’OpenBot. Une fois ajouté, il peut agir en votre nom.",
  "marketplace.agents.source.pending": "Pas encore examiné",

  "marketplace.skill.loading": "Chargement de la compétence",
  "marketplace.try.readFailed": "OpenBot n’a pas pu lire les compétences de cet agent. Réessayez.",
  "marketplace.try.enable": "Activez cette compétence dans les réglages de l’agent pour l’essayer.",
  "marketplace.try.repair": "Réparez cette compétence dans les réglages de l’agent pour l’essayer.",
  "marketplace.try.update": "Mettez à jour cette compétence pour essayer cette version.",
  "marketplace.try.composerUnavailable": "La zone de message de l’agent n’est pas disponible.",

  "marketplace.open": "Ouvrir {name}",
  "marketplace.tab.apps": "Apps",
  "marketplace.crumbs.label": "Emplacement",
  "marketplace.search.label": "Rechercher dans la Marketplace",
  "marketplace.search.placeholder": "Rechercher",
  "marketplace.installs": { one: "{installs} installation", other: "{installs} installations" },
  "marketplace.filter.clear": "Effacer les filtres",
  "marketplace.noMatch.apps": "Aucune app ne correspond à cette recherche.",
  "marketplace.noMatch.filters": "Aucun résultat ne correspond aux filtres.",
  "marketplace.noMatch.showAgents": { one: "Afficher {count} agent", other: "Afficher {count} agents" },
  "marketplace.noMatch.showApps": { one: "Afficher {count} app", other: "Afficher {count} apps" },
  "marketplace.noMatch.showSkills": { one: "Afficher {count} compétence", other: "Afficher {count} compétences" },
  "marketplace.empty.agents": "La Marketplace ne contient encore aucun agent.",
  "marketplace.empty.apps": "La Marketplace ne contient encore aucune app.",
  "marketplace.empty.skills": "La Marketplace ne contient encore aucune compétence.",
  "marketplace.properties.creator": "Créateur",
  "marketplace.properties.category": "Catégorie",
  "marketplace.properties.version": "Version",
  "marketplace.properties.updated": "Mise à jour",
  "marketplace.properties.installs": "Installations",

  "marketplace.agent.add": "Ajouter",
  "marketplace.agent.addNamed": "Ajouter {name}",
  "marketplace.agent.addAgent": "Ajouter un agent",
  "marketplace.agent.added": "Ajouté",
  "marketplace.agent.updateAvailable": "Mise à jour disponible",
  "marketplace.agent.update": "Mettre à jour",
  "marketplace.agent.openChat": "Ouvrir la discussion",

  "marketplace.app.connect": "Connecter",
  "marketplace.app.reconnect": "Reconnecter",
  "marketplace.app.connectNamed": "Connecter {name}",
  "marketplace.app.reconnectNamed": "Reconnecter {name}",
  "marketplace.app.connected": "Connecté",
  "marketplace.app.attention": "Action requise",
  "marketplace.app.partialTitle": "{name} n’est pas complet",
  "marketplace.app.partialDescription":
    "Certaines de ses apps ou compétences ne sont pas installées. Reconnecter les installe.",
  "marketplace.app.pausedTitle": "{name} est désactivé",
  "marketplace.app.pausedDescription": "Les agents n’ont pas les outils de {name}. Reconnecter l’active.",
  "marketplace.app.notConnected": "Non connecté",
  "marketplace.app.paused": "En pause",
  "marketplace.app.custom": "Serveur MCP",
  "marketplace.app.githubTagline": "Dépôts, tickets et pull requests",
  "marketplace.app.onePasswordTagline": "Connectez-vous aux sites avec les identifiants que vous partagez",
  "marketplace.app.slackTagline": "Mentions et messages directs dans Slack",
  "marketplace.app.discordTagline": "Mentions et messages directs dans Discord",
  "marketplace.app.telegramTagline": "Groupes et discussions privées dans Telegram",
  "marketplace.app.whatsappTagline": "Votre propre discussion et les personnes que vous autorisez dans WhatsApp",
  "marketplace.app.bitwardenTagline": "Connectez-vous aux sites avec les identifiants d’un dossier partagé",
  "marketplace.app.protonPassTagline": "Connectez-vous aux sites avec les identifiants d’un coffre partagé",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Répondez à un post sur X avec @openbot_, et un agent fait le travail",
  "marketplace.xApp.description":
    "X ajoute à ce serveur un agent, lui aussi appelé X. Sur X, répondez à n’importe quel post et mentionnez @openbot_ avec ce que vous voulez : le résumer, le traduire, rédiger une réponse, enregistrer une note ou créer un rappel. L’extension OpenBot pour Chrome lit le post et l’envoie à l’agent X, et X publie votre réponse comme d’habitude. La réponse vous attend dans la discussion X dans OpenBot. L’agent X ne publie jamais, n’aime aucun post, ne suit personne et n’envoie aucun message sur X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Non configuré",
  "marketplace.xApp.setUp": "Configurer",
  "marketplace.xApp.howTitle": "Fonctionnement",
  "marketplace.xApp.howReplyTitle": "Répondez sur X.",
  "marketplace.xApp.howReply":
    "Répondez à n’importe quel post et mentionnez @openbot_ avec ce que vous voulez, par exemple « @openbot_ résume ceci ».",
  "marketplace.xApp.howSendTitle": "L’extension l’envoie.",
  "marketplace.xApp.howSend":
    "OpenBot pour Chrome lit le post et les posts au-dessus, puis les envoie à l’agent X. X publie votre réponse comme d’habitude.",
  "marketplace.xApp.howWorkTitle": "X fait le travail.",
  "marketplace.xApp.howWork":
    "La réponse vous attend dans la discussion X dans OpenBot. Rien d’OpenBot n’apparaît sur X.",
  "marketplace.xApp.agentTitle": "Agent",
  "marketplace.xApp.agentDescription": "X répond dans sa propre discussion à chaque post que vous envoyez depuis X.",
  "marketplace.xApp.extensionTitle": "Dans Chrome",
  "marketplace.xApp.extensionDescription": "X fonctionne uniquement avec l’extension OpenBot pour Chrome.",
  "marketplace.xApp.extensionName": "OpenBot pour Chrome",
  "marketplace.xApp.extensionNote":
    "Ouvrez son panneau latéral et connectez-vous à ce serveur. Elle ne lit un post que lorsque vous répondez avec @openbot_.",
  "marketplace.xApp.getExtension": "Obtenir l’extension",
  "marketplace.xApp.stepExtension": "Extension",
  "marketplace.xApp.stepAgent": "Agent",
  "marketplace.xApp.next": "Suivant",
  "marketplace.xApp.extensionStepTitle": "Ajouter OpenBot à Chrome",
  "marketplace.xApp.extensionStepDescription":
    "L’extension lit un post sur X lorsque vous répondez avec @openbot_ et l’envoie à ce serveur.",
  "marketplace.xApp.extensionStepStore": "Ouvrez la page OpenBot dans le Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Cliquez sur « Ajouter à Chrome »",
  "marketplace.xApp.extensionStepSignIn": "Ouvrez le panneau latéral OpenBot et connectez-vous à ce serveur",
  "marketplace.xApp.agentStepTitle": "Ajouter l’agent X",
  "marketplace.xApp.agentStepDescription":
    "X reçoit les posts que vous envoyez depuis X. OpenBot l’ajoute à ce serveur.",
  "marketplace.xApp.agentDoesReceive": "Reçoit chaque post auquel vous répondez sur X avec @openbot_",
  "marketplace.xApp.agentDoesWork": "Résume, traduit, rédige des réponses, enregistre des notes et crée des rappels",
  "marketplace.xApp.agentDoesNoPost": "Ne publie jamais sur X : la réponse attend dans sa discussion",
  "marketplace.xApp.addAgent": "Ajouter un agent",
  "marketplace.xApp.doneTitle": "X est prêt",
  "marketplace.xApp.doneDescription":
    "Répondez à un post sur X et mentionnez @openbot_. La réponse vous attend dans la discussion X.",
  "marketplace.app.onePasswordCategory": "Gestion des identifiants et des connexions",
  "marketplace.app.yourApps": "Vos apps",
  "marketplace.app.off": "Désactivée",
  "marketplace.app.addCustom": "Ajout personnalisé",
  "marketplace.app.server": "Serveur",
  "marketplace.app.command": "Commande",
  "marketplace.app.address": "Adresse",
  "marketplace.app.disconnect.title": "Déconnecter {name}",
  "marketplace.app.disconnect.description":
    "Supprimer {name} et ses compétences de cet ordinateur. Vous pourrez le connecter à nouveau plus tard.",
  "marketplace.app.disconnect.action": "Déconnecter",
  "marketplace.app.remove.title": "Supprimer le serveur",
  "marketplace.app.remove.description": "Vos agents ne peuvent plus utiliser ce serveur. Ses réglages sont supprimés.",
  "marketplace.app.remove.action": "Supprimer",
  "marketplace.app.remove.confirmTitle": "Supprimer {name} ?",
  "marketplace.app.remove.keep": "Conserver",
  "marketplace.app.replace.title": "Remplacer {server} ?",
  "marketplace.app.replace.description":
    "Vous avez déjà un serveur nommé {server}, mais ce n'est pas {name}. Le remplacer par {name} ? Son adresse et ses clés enregistrées seront supprimées.",
  "marketplace.app.replace.action": "Remplacer",
  "marketplace.app.connection": "Connexion",
  "marketplace.app.access.use": "Peut utiliser",
  "marketplace.app.access.noAgents": "Aucun agent",
  "marketplace.app.access.agentsOf": "Agents qui peuvent utiliser {name}",
  "marketplace.app.access.chooseAgents": "{name} : {summary}. Choisir les agents",
  "marketplace.app.access.level": "Accès de {role} à {name}",
  "marketplace.app.setup.account": "Connectez-vous avec votre compte {name} dans le navigateur.",
  "marketplace.app.setup.key": "Nécessite une clé API de votre compte {name}.",
  "marketplace.app.setup.keySaved": "{field} est enregistré sur {host}.",
  "marketplace.app.account.removeDescription": "OpenBot supprime la connexion de ce compte sur {host}.",
  "marketplace.app.setup.desktop": "S’exécute dans l’app de bureau {name} à l’adresse {address}.",
  "marketplace.app.setup.desktopConnected": "Connecté à {address}.",
  "marketplace.app.setup.open": "Aucune connexion ni clé requise.",
  "marketplace.app.blocked.update":
    "{host} utilise une ancienne version d’OpenBot qui ne peut pas connecter d’apps. Mettez à jour OpenBot sur {host}, ou demandez à son propriétaire de le faire.",
  "marketplace.app.blocked.member":
    "Seul un propriétaire ou un admin de {host} peut y connecter des apps. Demandez-lui de connecter {name}, ou de mettre à jour OpenBot sur {host} pour que les membres puissent connecter des apps.",
  "marketplace.app.blocked.mac": "{name} fonctionne uniquement sur un Mac qui exécute OpenBot.",
  "marketplace.app.connectAgain": "Reconnecter",
  "marketplace.app.automation.askOnInstall": "Demander l’accès à macOS à l’installation",
  "marketplace.app.automation.title": "Accès aux apps Apple",
  "marketplace.app.automation.description":
    "macOS affiche une demande pour chaque app. Une app fermée s’ouvre un instant, puis se ferme.",
  "marketplace.app.automation.request": "Demander l’accès",
  "marketplace.app.automation.allowed": "OpenBot peut maintenant contrôler toutes les apps Apple.",
  "marketplace.app.automation.refused":
    "macOS n’a pas donné l’accès à {apps}. Autorisez OpenBot dans Réglages Système › Confidentialité et sécurité › Automatisation.",
  "marketplace.app.automation.failed": "OpenBot n’a pas pu interroger macOS pour {apps}. Réessayez.",
  "marketplace.app.automation.app.calendar": "Calendrier",
  "marketplace.app.automation.app.contacts": "Contacts",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Notes",
  "marketplace.app.automation.app.reminders": "Rappels",
  "marketplace.app.automation.app.messages": "Messages",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Reconnectez-vous à {name}",
  "marketplace.app.signInDescription":
    "{name} a refusé la connexion enregistrée. Vos agents ne peuvent pas l’utiliser tant que vous ne vous reconnectez pas.",

  "marketplace.plugin.aave.tagline": "Données et transactions Aave",
  "marketplace.plugin.aave.description":
    "Aave permet d’explorer les marchés Aave V3 et V4 en direct, de consulter les positions d’un portefeuille et la gouvernance de la DAO, de simuler des opérations de prêt et de préparer des transactions non custodiales. Chaque transaction est renvoyée non signée : le plugin lit les marchés et écrit l’appel, et le portefeuille reste entre les mains de l’utilisateur.",
  "marketplace.plugin.aave.app":
    "Marchés V3 et V4 en direct, positions de portefeuille, gouvernance de la DAO et transactions préparées, via un seul serveur MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield":
    "Où puis-je obtenir le meilleur rendement sur les stablecoins dans Aave en ce moment ?",
  "marketplace.plugin.aave.prompt.usdcRates":
    "Lequel rapporte le plus sur l’USDC en ce moment, Aave V3 ou V4 sur Ethereum ?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Quel est le facteur de santé de 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c, et à quelle distance est-il de la liquidation ?",
  "marketplace.plugin.canva.tagline": "Designs, ressources et exports",
  "marketplace.plugin.canva.description":
    "Canva permet de créer et de modifier des designs avec des mots, de rechercher dans sa propre bibliothèque de designs, d’importer et d’organiser des ressources, d’exporter au format qu’un canal demande et de laisser des commentaires là où se trouve le travail. Chaque utilisateur se connecte à son propre compte Canva, et l’agent peut faire ce que ce compte peut faire.",
  "marketplace.plugin.canva.app":
    "Création et modification de designs, recherche dans la bibliothèque, gestion des ressources et de la marque, exports et commentaires, via un seul serveur MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Montrez-moi mon design Canva modifié le plus récemment.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Redimensionnez mon affiche de lancement pour Instagram et exportez les deux en PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "Transformez ces notes de version en une présentation Canva de six diapositives.",
  "marketplace.plugin.linear.tagline": "Tickets et tri des projets",
  "marketplace.plugin.linear.description":
    "Linear permet aux agents de lister les tickets assignés, de trier le backlog, de mettre à jour les statuts et de rédiger de nouveaux tickets dans l’espace de travail du compte connecté. Chaque utilisateur se connecte à son propre compte Linear dans le navigateur.",
  "marketplace.plugin.linear.app":
    "Recherche de tickets, tri, mises à jour de statut et création de tickets, via le serveur MCP de Linear avec connexion dans le navigateur.",
  "marketplace.plugin.linear.prompt.myWeek": "Qu’est-ce qui m’est assigné cette semaine ?",
  "marketplace.plugin.linear.prompt.backlog":
    "Triez le backlog : qu’est-ce qui est obsolète, bloqué ou sans responsable ?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Créez un ticket pour le plantage dans la file de synchronisation, avec les étapes de reproduction.",
  "marketplace.plugin.notion.tagline": "Documents et base de connaissances",
  "marketplace.plugin.notion.description":
    "Notion permet aux agents de lire et d’écrire des pages, de rechercher dans l’espace de travail et de garder les notes de réunion et les spécifications là où l’équipe travaille déjà. Chaque utilisateur se connecte à son propre compte Notion dans le navigateur.",
  "marketplace.plugin.notion.app":
    "Recherche, lecture et écriture de pages, et navigation dans l’espace de travail, via le serveur MCP de Notion avec connexion dans le navigateur.",
  "marketplace.plugin.notion.prompt.findSpec":
    "Trouvez la spécification de lancement actuelle et résumez les questions ouvertes.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Transformez ces puces en une note de réunion structurée dans l’espace de mon équipe.",
  "marketplace.plugin.notion.prompt.updateDoc":
    "Mettez à jour le document d’intégration avec la nouvelle liste de contrôle de version.",
  "marketplace.plugin.cobrain.tagline": "Une mémoire partagée pour vos agents IA",
  "marketplace.plugin.cobrain.description":
    "Cobrain est une mémoire Markdown que chaque IA connectée peut lire et modifier. Les agents chargent le contexte d’un client ou d’un projet avant de travailler, recherchent des notes et des décisions passées, et enregistrent ce qu’ils apprennent pour que la conversation suivante reprenne là où la précédente s’est arrêtée. Chaque utilisateur se connecte à son propre compte Cobrain.",
  "marketplace.plugin.cobrain.app":
    "Lecture, recherche et écriture de notes dans votre cerveau Cobrain, via un serveur MCP.",
  "marketplace.plugin.cobrain.prompt.startSession": "Chargez mon contexte Cobrain pour ce projet avant de commencer.",
  "marketplace.plugin.cobrain.prompt.searchDecision":
    "Cherchez dans mes notes Cobrain ce que nous avons décidé pour les prix.",
  "marketplace.plugin.cobrain.prompt.saveNote":
    "Enregistrez dans Cobrain une note avec ce que nous avons fait aujourd’hui et ce qui reste.",
  "marketplace.plugin.honcho.tagline": "Votre mémoire dans tous vos outils d'IA",
  "marketplace.plugin.honcho.description":
    "Honcho, de Plastic Labs, donne aux agents une mémoire à long terme de vous que d'autres outils d'IA connectés peuvent partager. Les agents enregistrent ce qu'ils apprennent, et Honcho raisonne dessus pour construire un modèle de vos préférences, objectifs et façons de travailler. Les agents l'interrogent avant de commencer. Les agents OpenBot ont aussi leur propre mémoire ; Honcho est la mémoire qui vous suit dans d'autres outils. Les messages que les agents enregistrent vont sur votre compte Honcho.",
  "marketplace.plugin.honcho.app":
    "Enregistrez et interrogez une mémoire à long terme dans vos espaces de travail Honcho via un seul serveur MCP.",
  "marketplace.plugin.honcho.prompt.recall":
    "Avant de commencer, demande à Honcho ce qu'il sait de ma façon de travailler.",
  "marketplace.plugin.honcho.prompt.save": "Enregistre dans Honcho les décisions de ce fil.",
  "marketplace.plugin.honcho.prompt.preferences":
    "Que dit Honcho de mon style d'écriture ? Utilise-le pour ce brouillon.",
  "marketplace.plugin.honcho.hint.apiKey": "Créez une clé sur app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Une mémoire qui apprend avec le temps",
  "marketplace.plugin.hindsight.description":
    "Hindsight, de Vectorize, donne aux agents une mémoire à long terme dans Hindsight Cloud. Les agents retiennent des faits et des événements, les retrouvent par sens, par date et par entité, et y réfléchissent pour former des modèles mentaux. Les souvenirs sont rangés dans des banques, et les agents peuvent créer une banque pour chaque projet ou personne. Les agents OpenBot ont aussi leur propre mémoire ; Hindsight est la mémoire que d'autres outils d'IA connectés peuvent partager. Ce que les agents retiennent va sur votre compte Hindsight Cloud.",
  "marketplace.plugin.hindsight.app":
    "Retenez, retrouvez et analysez des souvenirs dans vos banques Hindsight Cloud via un seul serveur MCP.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Avant de commencer, retrouve dans Hindsight ce que nous savons de ce projet.",
  "marketplace.plugin.hindsight.prompt.retain":
    "Retiens dans Hindsight les décisions et les questions ouvertes de ce fil.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Réfléchis à mes souvenirs Hindsight : quelles tendances vois-tu dans mon travail du mois dernier ?",
  "marketplace.plugin.hindsight.hint.apiKey": "Créez une clé sur la page Connect de Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Designs et prototypes",
  "marketplace.plugin.figma.description":
    "Figma permet aux agents de lire des fichiers de design, d’inspecter les composants, les styles et les variables, et de transmettre les spécifications de production aux développeurs. Il se connecte au serveur MCP de l’app de bureau Figma, sur cet ordinateur. Le serveur peut seulement lire les designs ; la prise en charge de l’écriture est en cours.",
  "marketplace.plugin.figma.app":
    "Contexte de design, métadonnées, variables et captures d’écran, via le serveur MCP de l’app de bureau Figma. Lecture seule pour l’instant.",
  "marketplace.plugin.figma.prompt.handoff":
    "Préparez la transmission du fichier de paiement : listez les écrans, les composants et les styles.",
  "marketplace.plugin.figma.prompt.audit":
    "Vérifiez ce fichier pour trouver les espacements et les couleurs incohérents.",
  "marketplace.plugin.figma.prompt.assets": "Extrayez les icônes marketing en 2x pour le bundle de l’app.",
  "marketplace.plugin.paper.tagline": "Canevas de design basé sur HTML et CSS",
  "marketplace.plugin.paper.description":
    "Paper permet aux agents de lire et d’écrire le fichier de design ouvert dans Paper Desktop : inspecter les plans de travail, les sélections, les styles calculés, le JSX et les tokens, et créer ou modifier des cadres, du texte et des styles. Installez Paper Desktop, ouvrez-le une fois et ouvrez un fichier avant de commencer. OpenBot démarre la CLI Paper que Paper Desktop installe. Paper ne demande aucune clé. Les outils d’écriture modifient le fichier ouvert : vérifiez chaque écriture avant de l’approuver.",
  "marketplace.plugin.paper.app":
    "Lit et écrit le fichier Paper Desktop ouvert, via le serveur MCP local que la CLI Paper relaie. Demande Paper Desktop avec un fichier ouvert.",
  "marketplace.plugin.paper.prompt.implement":
    "Implémentez le cadre Paper sélectionné dans ce code, avec nos conventions de code.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Utilisez les styles de ce dépôt et concevez une page de réglages dans Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "Listez les tokens de design du fichier Paper ouvert et comparez-les avec notre thème.",
  "marketplace.plugin.higgsfield.tagline": "Images, vidéos et audio par IA",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield permet aux agents de générer des images, des vidéos, des personnages et de l'audio avec des modèles Higgsfield comme Seedance, Kling, Veo et MiniMax Hailuo, de consulter le solde de crédits et de parcourir l'Asset Library. Les résultats sont enregistrés dans les Assets Higgsfield de l'utilisateur. Chaque utilisateur se connecte à son propre compte Higgsfield dans le navigateur. Chaque génération utilise des crédits de ce compte au tarif standard, même avec un forfait illimité.",
  "marketplace.plugin.higgsfield.app":
    "Génération d'images, de vidéos et d'audio, personnages, crédits et assets, via le serveur MCP de Higgsfield avec connexion dans le navigateur.",
  "marketplace.plugin.higgsfield.prompt.credits": "Combien de crédits Higgsfield me reste-t-il ?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Crée avec Higgsfield une photo produit d'une tasse en céramique sur une table en bois.",
  "marketplace.plugin.higgsfield.prompt.clip":
    "Crée avec Higgsfield une vidéo de 5 secondes de vagues au coucher du soleil.",
  "marketplace.plugin.sunra.tagline": "Images, vidéos, audio et 3D par IA",
  "marketplace.plugin.sunra.description":
    "Sunra permet aux agents de créer des images, des vidéos, de l'audio et des modèles 3D avec des modèles comme GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling et Veo, de consulter le solde de crédits et de récupérer les résultats. Les résultats sont enregistrés dans un projet du compte Sunra de l'utilisateur. Chaque utilisateur se connecte à son propre compte Sunra dans le navigateur. Sunra indique d'abord le coût de chaque génération et ne dépense les crédits de ce compte qu'après confirmation.",
  "marketplace.plugin.sunra.app":
    "Génération d'images, de vidéos, d'audio et de 3D, crédits et résultats, via le serveur MCP de Sunra avec connexion dans le navigateur.",
  "marketplace.plugin.sunra.prompt.balance": "Combien de crédits Sunra me reste-t-il ?",
  "marketplace.plugin.sunra.prompt.poster":
    "Crée avec Sunra une affiche d'un marché de nuit sous la pluie, au format portrait.",
  "marketplace.plugin.sunra.prompt.clip":
    "Crée avec Sunra une vidéo de 5 secondes d'un bateau en papier sur une rivière. Donne-moi d'abord le coût.",
  "marketplace.plugin.elevenlabs.tagline": "Parole, voix et agents vocaux",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs permet aux agents de convertir du texte en parole, de travailler avec des voix, et de créer, tester et examiner des agents vocaux ElevenLabs et leurs conversations. L'audio généré revient sous forme de lien de téléchargement de courte durée. Chaque utilisateur se connecte à son propre compte ElevenLabs dans le navigateur, et chaque génération utilise des crédits de ce compte.",
  "marketplace.plugin.elevenlabs.app":
    "Synthèse vocale, voix et gestion des agents vocaux, via le serveur MCP d'ElevenLabs avec connexion dans le navigateur.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Lis ce paragraphe à voix haute avec une voix calme d'ElevenLabs et donne-moi l'audio.",
  "marketplace.plugin.elevenlabs.prompt.agents": "Liste mes agents vocaux ElevenLabs et la voix utilisée par chacun.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Résume les dix dernières conversations de mon agent vocal d'assistance.",
  "marketplace.plugin.appleApps.tagline": "Mail, Calendrier et plus sur votre Mac",
  "marketplace.plugin.appleApps.description":
    "Apple apps permet aux agents d’utiliser Mail, Calendrier, Contacts, Rappels, Notes, Messages et Safari sur ce Mac. Il fonctionne uniquement sous macOS. OpenBot démarre mcp-icloud, un serveur communautaire qui n’est fait ni par Apple ni par OpenBot. Le serveur contrôle les apps via AppleScript, sur cet ordinateur, et ne demande ni compte ni clé. À l’installation, OpenBot peut demander à macOS l’accès à toutes ces apps en une fois, avec une demande par app. Sinon, macOS demande la première fois qu’un agent utilise une app. Pour changer ce choix plus tard, ouvrez Réglages Système › Confidentialité et sécurité › Automatisation. Les agents peuvent envoyer des e-mails et des iMessages, et modifier ou supprimer des événements, des contacts et des rappels : vérifiez chaque écriture avant de l’approuver. Ce que les outils lisent, comme le texte des e-mails, est envoyé au fournisseur du modèle de l’agent.",
  "marketplace.plugin.appleApps.app":
    "Mail, Calendrier, Contacts, Rappels, Notes, Messages et Safari, via le serveur local mcp-icloud. Demande macOS et l’accès Automatisation.",
  "marketplace.plugin.appleApps.prompt.unread": "Résumez mes e-mails non lus d’aujourd’hui dans Apple Mail.",
  "marketplace.plugin.appleApps.prompt.today": "Qu’y a-t-il dans mon Calendrier Apple aujourd’hui et demain ?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Trouvez le dernier e-mail sur la réunion du projet et ajoutez la réunion à mon calendrier.",
  "marketplace.plugin.sentry.tagline": "Erreurs et tri des plantages",
  "marketplace.plugin.sentry.description":
    "Sentry permet aux agents de rechercher les erreurs récentes, d’inspecter les traces de pile et les versions touchées, et de résumer ce qui a cassé après un déploiement. Chaque utilisateur se connecte à son propre compte Sentry dans le navigateur.",
  "marketplace.plugin.sentry.app":
    "Recherche d’erreurs, inspection des problèmes et santé des versions, via le serveur MCP de Sentry avec connexion dans le navigateur.",
  "marketplace.plugin.sentry.prompt.newErrors":
    "Quelles nouvelles erreurs sont apparues depuis le déploiement d’hier ?",
  "marketplace.plugin.sentry.prompt.topCrash": "Expliquez le principal plantage du projet mobile et sa cause probable.",
  "marketplace.plugin.sentry.prompt.releaseHealth":
    "Quelle est la santé de la version actuelle par rapport à la précédente ?",
  "marketplace.plugin.gitlab.tagline": "Tickets, merge requests et pipelines",
  "marketplace.plugin.gitlab.description":
    "GitLab permet aux agents de rechercher des projets, de lire et créer des tickets, de relire et mettre à jour des merge requests, de lire les fichiers et les commits du dépôt, et de vérifier les pipelines et les jobs CI sur GitLab.com. Chaque utilisateur se connecte à son propre compte GitLab dans le navigateur. Les agents ont les mêmes droits que l’utilisateur : ils peuvent pousser des commits, modifier des tickets et des merge requests, et les fusionner. Pour un GitLab auto-hébergé, ajoutez un serveur MCP avec votre adresse GitLab suivie de /api/v4/mcp dans les réglages des serveurs MCP, puis connectez-vous.",
  "marketplace.plugin.gitlab.app":
    "Projets, tickets, merge requests, dépôts et pipelines CI, via le serveur MCP de GitLab avec connexion dans le navigateur.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Quelles merge requests attendent ma relecture ?",
  "marketplace.plugin.gitlab.prompt.failedPipeline":
    "Pourquoi le dernier pipeline de la branche par défaut a-t-il échoué ?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Créez un ticket pour le plantage dans la file de synchronisation, avec les étapes de reproduction.",
  "marketplace.plugin.vercel.tagline": "Déploiements, journaux de build et projets",
  "marketplace.plugin.vercel.description":
    "Vercel permet aux agents de lister les projets et les déploiements récents, de lire les journaux de build et d’exécution, et de trouver pourquoi un build a échoué. Chaque utilisateur se connecte à son propre compte Vercel dans le navigateur et choisit les équipes que les agents peuvent utiliser. Dans ces équipes, les agents ont les mêmes droits que le compte de l’utilisateur. Ils peuvent aussi modifier les variables d’environnement, les domaines, les enregistrements DNS et les déploiements, et acheter des domaines.",
  "marketplace.plugin.vercel.app":
    "Projets, déploiements, journaux de build et d’exécution, via le serveur MCP de Vercel avec connexion dans le navigateur.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Pourquoi le dernier déploiement de production a-t-il échoué ?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Listez les déploiements d’aujourd’hui et leur statut.",
  "marketplace.plugin.vercel.prompt.runtimeErrors":
    "Quelles routes ont eu des erreurs d’exécution au cours de la dernière heure ?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, stockage et journaux",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare permet aux agents de lister et de gérer les Workers, les enregistrements DNS, R2, D1 et KV via l’API Cloudflare, d’interroger les journaux des Workers et de chercher dans la documentation Cloudflare. Chaque utilisateur se connecte à son propre compte Cloudflare dans le navigateur. Sur la page de consentement de Cloudflare, choisissez Read only : avec l’option par défaut, Minimal, les agents ne voient ni les Workers, ni les journaux, ni les enregistrements DNS. Avec les droits d’écriture, les agents peuvent déployer et supprimer des Workers, modifier les enregistrements DNS et changer d’autres paramètres du compte.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, stockage et journaux, via le serveur MCP de l’API Cloudflare avec connexion dans le navigateur.",
  "marketplace.plugin.cloudflare.prompt.workers": "Quels Workers sont déployés dans mon compte Cloudflare ?",
  "marketplace.plugin.cloudflare.prompt.errors":
    "Quels Workers Cloudflare ont enregistré des erreurs au cours de la dernière heure ?",
  "marketplace.plugin.cloudflare.prompt.dns": "Listez les enregistrements DNS de chaque zone de mon compte Cloudflare.",
  "marketplace.plugin.supabase.tagline": "Bases de données, journaux et edge functions",
  "marketplace.plugin.supabase.description":
    "Supabase permet aux agents de lister les projets, d’exécuter du SQL, de lire les schémas des tables et les journaux, de consulter les recommandations de sécurité et de performance des advisors, de gérer les edge functions et les branches, et de chercher dans la documentation Supabase. Chaque utilisateur se connecte à son propre compte Supabase dans le navigateur et choisit une organisation. Les agents ont un accès complet : ils peuvent exécuter du SQL qui modifie ou supprime des données, appliquer des migrations, déployer des edge functions et créer ou mettre en pause des projets.",
  "marketplace.plugin.supabase.app":
    "Bases de données, journaux et edge functions, via le serveur MCP de Supabase avec connexion dans le navigateur.",
  "marketplace.plugin.supabase.prompt.projects": "Quels projets se trouvent dans mon organisation Supabase ?",
  "marketplace.plugin.supabase.prompt.tables": "Listez les tables et les colonnes de ma base de données Supabase.",
  "marketplace.plugin.supabase.prompt.errors":
    "Quelles erreurs mon projet Supabase a-t-il enregistrées au cours de la dernière heure ?",
  "marketplace.plugin.context7.tagline": "Documentation à jour des bibliothèques",
  "marketplace.plugin.context7.description":
    "Context7 récupère la documentation et les références d’API à jour des bibliothèques et des frameworks, pour que les réponses utilisent la version que le projet exécute réellement. Il ne demande ni compte ni clé.",
  "marketplace.plugin.context7.app":
    "Consultation de la documentation à jour des bibliothèques, via le serveur MCP de Context7, sans connexion.",
  "marketplace.plugin.context7.prompt.apiCheck":
    "Quelle est l’API actuelle pour les listes virtualisées dans ce framework ?",
  "marketplace.plugin.context7.prompt.migrate": "Qu’est-ce qui a changé entre la v2 et la v3 de ce routeur ?",
  "marketplace.plugin.context7.prompt.example": "Montrez un exemple actuel d’envoi de fichiers authentifié.",
  "marketplace.plugin.stripe.tagline": "Paiements et facturation",
  "marketplace.plugin.stripe.description":
    "Stripe permet aux agents de consulter les paiements, les clients et les factures, et de rédiger des liens de paiement, dans le compte auquel l’utilisateur connecté a accès. Chaque utilisateur se connecte à son propre compte Stripe dans le navigateur.",
  "marketplace.plugin.stripe.app":
    "Consultation des paiements, des clients et des factures, via le serveur MCP de Stripe avec connexion dans le navigateur.",
  "marketplace.plugin.stripe.prompt.payment": "Consultez ce paiement et expliquez pourquoi il a échoué.",
  "marketplace.plugin.stripe.prompt.customer": "Résumez les factures et le solde impayé de ce client.",
  "marketplace.plugin.stripe.prompt.link": "Rédigez un lien de paiement pour le forfait Pro à 49 par mois.",
  "marketplace.plugin.revenuecat.tagline": "Abonnements, produits et paywalls",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat permet aux agents de lire et de modifier la configuration de vos abonnements intégrés : apps, produits, entitlements, offerings, packages, paywalls et expériences. Les agents peuvent aussi consulter les clients et leurs achats, et lire les graphiques et les indicateurs. Une clé API secrète RevenueCat va dans un en-tête Authorization. La clé donne accès à un projet. Avec une clé en lecture seule, les agents peuvent seulement lire. Avec une clé en écriture, les agents peuvent soumettre des produits à la vérification de l'App Store, accorder des entitlements à des clients et supprimer des packages, des règles de ciblage et des webhooks.",
  "marketplace.plugin.revenuecat.app":
    "Produits, entitlements, offerings, paywalls et indicateurs, via le serveur MCP de RevenueCat avec une clé API secrète.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Quels offerings et packages contient mon projet RevenueCat ?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "Comment mes revenus et mes abonnements actifs RevenueCat ont-ils évolué ce mois-ci ?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "Quels entitlements ce client RevenueCat a-t-il, et quand expirent-ils ?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "Dans le tableau de bord RevenueCat, ouvrez API keys dans votre projet et créez une clé API secrète. Une clé en lecture seule suffit pour consulter les données.",
  "marketplace.plugin.posthog.tagline": "Analyse produit et feature flags",
  "marketplace.plugin.posthog.description":
    "PostHog permet aux agents d’interroger les événements et les entonnoirs, d’inspecter les feature flags et de résumer ce qui a changé après une version. Une clé API personnelle des réglages du projet va dans un seul en-tête Authorization.",
  "marketplace.plugin.posthog.app":
    "Accès aux événements, aux entonnoirs et aux feature flags, via le serveur MCP de PostHog avec une clé API personnelle.",
  "marketplace.plugin.posthog.prompt.funnel": "À quoi ressemble l’entonnoir d’inscription sur les 14 derniers jours ?",
  "marketplace.plugin.posthog.prompt.flag": "Quels feature flags sont activés pour cet utilisateur ?",
  "marketplace.plugin.posthog.prompt.release": "L’activation a-t-elle changé après la version de la semaine dernière ?",
  "marketplace.plugin.airtable.tagline": "Bases et enregistrements",
  "marketplace.plugin.airtable.description":
    "Airtable permet aux agents de lister les bases, de lire et de mettre à jour des enregistrements, et de résumer le contenu des tables. Une clé API de la page du compte est transmise au serveur local dans une variable d’environnement.",
  "marketplace.plugin.airtable.app":
    "Liste des bases et accès aux enregistrements, via un serveur MCP local avec une clé API Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "À quelles bases ai-je accès ?",
  "marketplace.plugin.airtable.prompt.records": "Résumez la table de suivi du lancement.",
  "marketplace.plugin.airtable.prompt.update":
    "Marquez les fonctionnalités livrées comme terminées dans la base de la feuille de route.",
  "marketplace.plugin.firecrawl.tagline": "Extraction et recherche web",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl permet aux agents d’extraire le contenu de pages, d’en tirer des données structurées et de rechercher sur le web via une seule API. Une clé API du tableau de bord Firecrawl est transmise au serveur local dans une variable d’environnement.",
  "marketplace.plugin.firecrawl.app":
    "Extraction de pages, extraction de données et recherche web, via un serveur MCP local avec une clé API Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape":
    "Extrayez le tableau des tarifs de cette page sous forme de données structurées.",
  "marketplace.plugin.firecrawl.prompt.research": "Recherchez les tarifs des concurrents et citez chaque page source.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Qu’est-ce qui a changé sur notre page de changelog ce mois-ci ?",
  "marketplace.plugin.braveSearch.tagline": "Recherche web privée",
  "marketplace.plugin.braveSearch.description":
    "Brave Search permet aux agents de rechercher sur le web et dans les résultats locaux sans pistage. Une clé API du tableau de bord Brave Search API est transmise au serveur local dans une variable d’environnement.",
  "marketplace.plugin.braveSearch.app": "Recherche web et locale, via un serveur MCP local avec une clé API Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "Que disent les critiques de cette version du framework ?",
  "marketplace.plugin.braveSearch.prompt.news": "Trouvez les annonces du jour pour ce domaine de produit.",
  "marketplace.plugin.braveSearch.prompt.compare": "Comparez ces deux fournisseurs en citant les sources.",
  "marketplace.plugin.obsidian.tagline": "Les notes de votre coffre",
  "marketplace.plugin.obsidian.description":
    "Obsidian permet aux agents de rechercher, lire et écrire les notes de votre coffre, qui peut ainsi servir de mémoire. Le serveur local se connecte au plugin Local REST API de l'application Obsidian sur cet ordinateur. La clé API du plugin est transmise au serveur local dans une variable d'environnement. Gardez Obsidian ouvert pendant que les agents l'utilisent.",
  "marketplace.plugin.obsidian.app":
    "Recherche, lecture et modification de notes, via un serveur MCP local avec la clé du plugin Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "Que disent mes notes sur les décisions de ce projet ?",
  "marketplace.plugin.obsidian.prompt.save": "Enregistrez cette décision dans une nouvelle note de mon coffre.",
  "marketplace.plugin.obsidian.prompt.log": "Ajoutez un résumé du travail d'aujourd'hui à ma note Journal de travail.",
  "marketplace.plugin.obsidian.hint.apiKey": "Dans Obsidian, ouvrez Settings > Local REST API et copiez la clé API.",
  "marketplace.plugin.resend.tagline": "E-mails transactionnels",
  "marketplace.plugin.resend.description":
    "Resend permet aux agents d’envoyer des e-mails transactionnels et de vérifier leur livraison via une seule API. Une clé API du tableau de bord Resend est transmise au serveur local dans une variable d’environnement.",
  "marketplace.plugin.resend.app":
    "Envoi d’e-mails et vérification de la livraison, via un serveur MCP local avec une clé API Resend.",
  "marketplace.plugin.resend.prompt.send": "Envoyez le brouillon de l’annonce de lancement à la liste bêta.",
  "marketplace.plugin.resend.prompt.status": "L’e-mail de facture est-il arrivé chez le client ?",
  "marketplace.plugin.resend.prompt.template":
    "Rédigez un e-mail de réinitialisation du mot de passe pour le nouveau parcours.",
  "marketplace.plugin.omnisend.tagline": "Marketing par e-mail et SMS",
  "marketplace.plugin.omnisend.description":
    "Omnisend permet aux agents de lire les rapports des campagnes et des formulaires, de trouver des contacts et des segments, et de créer et modifier des campagnes, des automatisations, des modèles d'e-mail, des formulaires et des produits. Chaque utilisateur se connecte avec une clé API de son propre compte Omnisend. Les agents peuvent faire ce que la clé autorise, ce qui peut inclure l'envoi de campagnes et la suppression de données.",
  "marketplace.plugin.omnisend.app":
    "Campagnes, automatisations, contacts, segments, formulaires et rapports, via le serveur MCP d'Omnisend avec une clé API.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "Quels résultats ont eu les campagnes de la semaine dernière par rapport à la semaine précédente ?",
  "marketplace.plugin.omnisend.prompt.segment":
    "Combien de contacts compte le segment VIP, et comment a-t-il évolué ce mois-ci ?",
  "marketplace.plugin.omnisend.prompt.draftCampaign":
    "Prépare un brouillon de campagne pour la nouvelle collection, mais ne l'envoie pas.",
  "marketplace.plugin.postiz.tagline": "Planification des réseaux sociaux",
  "marketplace.plugin.omnisend.hint.apiKey": "Dans Omnisend, ouvrez Store settings > API keys et créez une clé.",
  "marketplace.plugin.postiz.description":
    "Postiz permet aux agents de lister vos comptes de réseaux sociaux, et de rédiger, planifier et publier des posts sur plus de 30 réseaux, comme X, LinkedIn, Instagram et TikTok. Les agents peuvent aussi importer des médias et créer des images et des vidéos par IA. Connectez-vous à votre compte Postiz dans le navigateur, ou collez la clé API de Settings › Developers dans Postiz. Toutes les offres cloud de Postiz incluent l'accès à l'API. Les agents peuvent publier un post tout de suite : vérifiez chaque post avant de l'approuver.",
  "marketplace.plugin.postiz.app":
    "Comptes, brouillons, posts planifiés et médias, via le serveur MCP de Postiz avec une connexion dans le navigateur ou une clé API.",
  "marketplace.plugin.postiz.prompt.channels": "Quels comptes de réseaux sociaux sont connectés à Postiz ?",
  "marketplace.plugin.postiz.prompt.week": "Quels posts sont planifiés pour la semaine prochaine ?",
  "marketplace.plugin.postiz.prompt.draft":
    "Rédige un post LinkedIn sur notre nouvelle version, mais ne le planifie pas.",
  "marketplace.plugin.trypost.tagline": "Planification des réseaux sociaux",
  "marketplace.plugin.trypost.description":
    "TryPost permet aux agents de lister vos canaux connectés, et de rédiger, planifier, mettre en file d'attente et publier des posts sur X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest et plus encore. Les agents peuvent aussi lire les statistiques, gérer les idées et les approbations, et définir les horaires de publication. Connectez-vous à votre compte TryPost dans le navigateur et choisissez un espace de travail. Les agents peuvent publier un post immédiatement, donc vérifiez chaque post avant de l'approuver.",
  "marketplace.plugin.trypost.app":
    "Canaux, posts, file d'attente, idées et statistiques, via le serveur MCP de TryPost avec connexion dans le navigateur.",
  "marketplace.plugin.trypost.prompt.week": "Quels posts sont planifiés cette semaine ?",
  "marketplace.plugin.trypost.prompt.draft":
    "Rédige un post LinkedIn sur notre nouvelle version, mais ne le planifie pas.",
  "marketplace.plugin.trypost.prompt.analytics": "Lesquels de mes posts du mois dernier ont eu le plus d'engagement ?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub et plus de 1 000 autres apps",
  "marketplace.plugin.composio.description":
    "Composio connecte vos agents à Gmail, Slack, GitHub et plus de 1 000 autres apps via un seul serveur MCP. Connectez-vous avec votre compte Composio. Quand un agent a besoin d’une app, il vous demande de la connecter.",
  "marketplace.plugin.composio.app":
    "Les apps que vous connectez dans votre compte Composio. Un agent vous demande de connecter une app quand il en a besoin.",
  "marketplace.plugin.composio.prompt.inbox": "Résumez mes e-mails non lus et rédigez des réponses aux plus urgents.",
  "marketplace.plugin.composio.prompt.handoff":
    "Publiez un résumé de cette pull request dans le canal de notre équipe.",
  "marketplace.plugin.composio.prompt.apps": "Quelles apps et actions pouvez-vous utiliser via Composio ?",
  "marketplace.plugin.composio.hint.apiKey":
    "Utilisez la clé Composio Connect qui commence par ck_. Vous la trouverez dans votre compte Composio, sous Settings > Sessions & API Key. Une clé de projet qui commence par ak_ ne fonctionne pas ici, car elle a besoin de sa propre adresse de session.",
  "marketplace.plugin.neon.tagline": "Projets, branches et migrations Postgres",
  "marketplace.plugin.neon.description":
    "Neon permet aux agents de lister les projets et les branches, d’exécuter du SQL, de lire les schémas des tables, de tester des changements de schéma sur une branche temporaire, de trouver les requêtes lentes et de chercher dans la documentation Neon. Chaque utilisateur se connecte à son propre compte Neon dans le navigateur et peut choisir un accès en lecture seule lors de l’autorisation. Avec un accès complet, les agents peuvent exécuter du SQL qui modifie ou supprime des données, et créer, réinitialiser ou supprimer des branches, des bases de données et des projets. Neon recommande son serveur MCP pour le développement et les tests, pas pour les bases de données de production.",
  "marketplace.plugin.neon.app":
    "Projets, branches, SQL et migrations Postgres, via le serveur MCP de Neon avec connexion dans le navigateur.",
  "marketplace.plugin.neon.prompt.projects": "Quels projets et quelles branches y a-t-il dans mon compte Neon ?",
  "marketplace.plugin.neon.prompt.slowQueries":
    "Quelles requêtes sont les plus lentes sur ma base de données Neon, et pourquoi ?",
  "marketplace.plugin.neon.prompt.migration":
    "Ajoutez un index sur la table orders dans une branche temporaire, et montrez-moi le résultat avant de l’appliquer.",
  "marketplace.plugin.prisma.tagline": "Bases de données Postgres, sauvegardes et apps Compute",
  "marketplace.plugin.prisma.description":
    "Prisma permet aux agents de lister et de créer des bases de données Prisma Postgres, de lire les schémas, d’exécuter du SQL, de lister les sauvegardes et de les restaurer dans une nouvelle base de données, de gérer les buckets Object Storage, de lire les builds et les journaux Compute, et de chercher dans la documentation Prisma. Chaque utilisateur se connecte à son propre compte Prisma dans le navigateur et choisit un workspace. Les agents ont un accès complet : ils peuvent exécuter du SQL qui modifie ou supprime des données, mettre à jour les schémas, supprimer des bases de données et des buckets, et arrêter, restaurer une version précédente ou supprimer des déploiements Compute.",
  "marketplace.plugin.prisma.app":
    "Bases de données, SQL, sauvegardes et apps Compute, via le serveur MCP de Prisma avec connexion dans le navigateur.",
  "marketplace.plugin.prisma.prompt.databases": "Quelles bases de données y a-t-il dans mon workspace Prisma ?",
  "marketplace.plugin.prisma.prompt.backups": "Montrez-moi toutes les sauvegardes disponibles de ma base de données.",
  "marketplace.plugin.prisma.prompt.logs": "Affichez les journaux d’exécution de mon dernier déploiement Compute.",
  "marketplace.plugin.netlify.tagline": "Projets, déploiements et journaux de requêtes",
  "marketplace.plugin.netlify.description":
    "Netlify permet aux agents de lister les projets et les déploiements, de lire les journaux des requêtes edge, de créer des projets et de déployer du code dans un projet existant. Chaque utilisateur se connecte à son propre compte Netlify dans le navigateur. Les agents ont le même accès que le compte de l’utilisateur : ils peuvent modifier les variables d’environnement, les formulaires et l’accès des visiteurs, installer ou retirer des extensions, et supprimer des soumissions de formulaires et des variables d’environnement.",
  "marketplace.plugin.netlify.app":
    "Projets, déploiements, journaux de requêtes et paramètres du site, via le serveur MCP de Netlify avec connexion dans le navigateur.",
  "marketplace.plugin.netlify.prompt.latestDeploy":
    "Quel est le statut du dernier déploiement de chacun de mes projets Netlify ?",
  "marketplace.plugin.netlify.prompt.errors":
    "Quelles URL de mon site ont renvoyé des erreurs serveur au cours du dernier jour ?",
  "marketplace.plugin.netlify.prompt.deploy": "Déployez ce dossier dans mon projet Netlify existant.",
  "marketplace.plugin.railway.tagline": "Projets, services et déploiements",
  "marketplace.plugin.railway.description":
    "Railway permet aux agents de lister les projets et les services, de créer des projets, de redéployer des services et de gérer les feature flags. Les agents peuvent aussi confier un travail en plusieurs étapes au Railway Agent, qui lit les journaux, trouve pourquoi un déploiement a échoué, crée des services et définit des variables. Chaque utilisateur se connecte à son propre compte Railway dans le navigateur et choisit les espaces de travail et les projets que les agents peuvent utiliser. Dans ces projets, les agents ont un accès complet : ils peuvent déployer les modifications en attente, supprimer des feature flags, et modifier les services, les variables, les bases de données et le réseau via le Railway Agent.",
  "marketplace.plugin.railway.app":
    "Projets, services et déploiements, via le serveur MCP de Railway avec connexion dans le navigateur.",
  "marketplace.plugin.railway.prompt.projects":
    "Quels projets et services se trouvent dans mon espace de travail Railway ?",
  "marketplace.plugin.railway.prompt.crash": "Pourquoi mon service backend sur Railway plante-t-il au déploiement ?",
  "marketplace.plugin.railway.prompt.redeploy": "Redéploie le service API de mon projet Railway.",
  "marketplace.plugin.render.tagline": "Services, déploiements et journaux",
  "marketplace.plugin.render.description":
    "Render permet aux agents de lister les espaces de travail et les services, de lire les journaux, les événements et les métriques, de consulter l'historique des déploiements, de lancer des déploiements et d'exécuter du SQL en lecture seule sur Render Postgres. Une clé d'API Render va dans un en-tête Authorization. La clé donne accès à tous les espaces de travail du compte Render. Les agents peuvent créer des services web, des sites statiques, des tâches cron, des bases de données Postgres et des instances Key Value, ce qui peut coûter de l'argent, et ils peuvent remplacer les variables d'environnement d'un service. Le serveur ne peut supprimer aucune ressource.",
  "marketplace.plugin.render.app":
    "Services, déploiements, journaux et métriques, via le serveur MCP de Render avec une clé d'API.",
  "marketplace.plugin.render.prompt.services": "Quels services se trouvent dans mon espace de travail Render ?",
  "marketplace.plugin.render.prompt.logs":
    "Quelles erreurs mon service web Render a-t-il journalisées au cours de la dernière heure ?",
  "marketplace.plugin.render.prompt.deploy": "Pourquoi le dernier déploiement de mon service Render a-t-il échoué ?",
  "marketplace.plugin.atlassian.tagline": "Éléments de travail Jira et pages Confluence",
  "marketplace.plugin.atlassian.description":
    "Atlassian permet aux agents de rechercher et de lire les éléments de travail Jira, les pages Confluence et les pull requests Bitbucket, et de créer ou de mettre à jour des éléments de travail, des pages et des commentaires. Chaque utilisateur se connecte à son propre compte Atlassian dans le navigateur et approuve l’accès sur un écran de consentement. Les agents ont les mêmes droits que l’utilisateur : ils peuvent modifier les éléments de travail et les pages, modifier les autorisations des pages et fusionner des pull requests. Les outils qui suppriment des données Jira restent désactivés jusqu’à ce qu’un administrateur de l’organisation les active. Chaque appel d’outil consomme des crédits Rovo.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence et Bitbucket, via le serveur MCP d’Atlassian avec connexion dans le navigateur.",
  "marketplace.plugin.atlassian.prompt.assigned": "Quels éléments de travail Jira ouverts me sont attribués ?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Trouve la page Confluence sur notre processus de release et résume-la.",
  "marketplace.plugin.atlassian.prompt.newItem":
    "Crée un élément de travail Jira pour le bug de connexion avec les étapes pour le reproduire.",
  "marketplace.plugin.todoist.tagline": "Tâches, projets et rappels",
  "marketplace.plugin.todoist.description":
    "Todoist permet aux agents de trouver des tâches par date, texte, étiquette ou filtre, d’ajouter et de replanifier des tâches, et de gérer les projets, sections, étiquettes, commentaires et rappels. Chaque utilisateur se connecte à son propre compte Todoist dans le navigateur. Les agents ont un accès en lecture et en écriture : ils peuvent modifier, terminer et supprimer des tâches, des projets et d'autres éléments.",
  "marketplace.plugin.todoist.app":
    "Tâches, projets et rappels, via le serveur MCP de Todoist avec connexion dans le navigateur.",
  "marketplace.plugin.todoist.prompt.today": "Quelles tâches Todoist sont à faire aujourd’hui ?",
  "marketplace.plugin.todoist.prompt.capture": "Ajoute ces actions à ma boîte de réception Todoist.",
  "marketplace.plugin.todoist.prompt.overdue": "Reporte mes tâches Todoist en retard à demain.",
  "marketplace.plugin.ticktick.tagline": "Tâches, listes, habitudes et concentration",
  "marketplace.plugin.ticktick.description":
    "TickTick permet aux agents de rechercher et filtrer des tâches, d'ajouter et modifier des tâches, et de gérer les listes, sections, dossiers, étiquettes et commentaires. Les agents peuvent aussi lire et modifier les habitudes et les sessions de concentration, et lire les événements des calendriers connectés à TickTick. Chaque utilisateur se connecte à son propre compte TickTick dans le navigateur. Les agents ont un accès en lecture et en écriture : ils peuvent terminer, déplacer et supprimer des tâches, et supprimer des étiquettes et des sessions de concentration.",
  "marketplace.plugin.ticktick.app":
    "Tâches, listes, habitudes et sessions de concentration, via le serveur MCP de TickTick avec connexion dans le navigateur.",
  "marketplace.plugin.ticktick.prompt.today": "Quelles tâches TickTick sont à faire aujourd'hui ?",
  "marketplace.plugin.ticktick.prompt.capture": "Ajoute ces actions à ma boîte de réception TickTick.",
  "marketplace.plugin.ticktick.prompt.week": "Quelles tâches TickTick ai-je terminées la semaine dernière ?",
  "marketplace.plugin.trello.tagline": "Tableaux, listes et cartes",
  "marketplace.plugin.trello.description":
    "Trello permet aux agents de rechercher et lire les tableaux, listes, cartes, checklists et commentaires, de créer des tableaux et des cartes, de déplacer les listes et les cartes, de marquer des cartes comme terminées, et d’ajouter des checklists, des commentaires et des étiquettes. Les agents peuvent aussi lire et ajouter des cartes dans la boîte de réception Trello de l’utilisateur, et lire les événements du Planner, qui peuvent venir d’un agenda Google ou Outlook connecté. Chaque utilisateur se connecte à son propre compte Trello dans le navigateur et choisit les espaces de travail sur un écran de consentement. Les agents ont les mêmes droits que l’utilisateur dans ces espaces de travail. Ils peuvent archiver des cartes et des listes, mais le serveur ne peut rien supprimer définitivement.",
  "marketplace.plugin.trello.app":
    "Tableaux, listes et cartes, via le serveur MCP de Trello avec connexion dans le navigateur.",
  "marketplace.plugin.trello.prompt.myCards": "Quelles cartes Trello me sont attribuées ?",
  "marketplace.plugin.trello.prompt.board": "Résume ce qui est en cours sur mon tableau Trello.",
  "marketplace.plugin.trello.prompt.newCards": "Ajoute ces actions comme cartes à mon tableau Trello.",
  "marketplace.plugin.gmail.tagline": "Recherche d’e-mails, brouillons et libellés",
  "marketplace.plugin.gmail.description":
    "Gmail permet aux agents de rechercher et lire les conversations et les messages, d’écrire des brouillons, d’ajouter et de retirer des libellés, de créer des libellés, de placer des e-mails dans la corbeille et de les en sortir, et de signaler des e-mails comme spam. Les agents n’envoient un e-mail qu’avec un accord : ils écrivent un brouillon, OpenBot affiche les destinataires, l’objet et le texte, et l’e-mail part seulement quand le propriétaire du serveur ou un administrateur appuie sur Envoyer. Les agents ne peuvent pas supprimer définitivement d’e-mails. C’est le serveur MCP officiel de Google pour Gmail, en Developer Preview. Chaque utilisateur se connecte à son propre compte Google dans le navigateur et approuve l’accès sur l’écran de consentement de Google. OpenBot a sa propre application de connexion Google, donc l’utilisateur n’a rien à configurer dans Google Cloud. Un e-mail d’une autre personne peut contenir des instructions pour l’agent : vérifie donc ce que fait l’agent après avoir lu un e-mail non fiable.",
  "marketplace.plugin.gmail.app":
    "Recherche d’e-mails, brouillons, libellés et corbeille, via le serveur MCP Gmail de Google avec connexion dans le navigateur.",
  "marketplace.plugin.gmail.prompt.unread": "Résume mes e-mails non lus d’aujourd’hui.",
  "marketplace.plugin.gmail.prompt.thread":
    "Ajoute le libellé Newsletters aux newsletters non lues de cette semaine et place-les dans la corbeille.",
  "marketplace.plugin.gmail.prompt.draft": "Écris un brouillon de réponse au dernier e-mail de mon responsable.",
  "marketplace.plugin.googleDrive.tagline": "Rechercher, lire et ajouter des fichiers",
  "marketplace.plugin.googleDrive.description":
    "Google Drive permet aux agents de rechercher des fichiers, de lister les fichiers récents, de lire le contenu et les détails des fichiers, de voir qui a accès à un fichier, et de créer et copier des fichiers. Les agents peuvent lire tous les fichiers que l’utilisateur peut ouvrir. Ils peuvent créer des fichiers et copier tout fichier qu’ils peuvent lire. Le serveur Drive de Google n’a aucun outil qui modifie, déplace ou supprime un fichier. C’est le serveur MCP officiel de Google pour Google Drive, en Developer Preview. Chaque utilisateur se connecte à son propre compte Google dans le navigateur et approuve l’accès sur l’écran de consentement de Google. OpenBot a sa propre application de connexion Google, donc l’utilisateur n’a rien à configurer dans Google Cloud. Un fichier d’une autre personne peut contenir des instructions pour l’agent : vérifie donc ce que fait l’agent après avoir lu un fichier non fiable.",
  "marketplace.plugin.googleDrive.app":
    "Recherche, lecture et création de fichiers, via le serveur MCP Drive de Google avec connexion dans le navigateur.",
  "marketplace.plugin.googleDrive.prompt.find": "Trouve le plan marketing dans mon Google Drive et résume-le.",
  "marketplace.plugin.googleDrive.prompt.recent":
    "Liste les fichiers que j’ai utilisés le plus récemment dans Google Drive.",
  "marketplace.plugin.googleDrive.prompt.access":
    "Fais une copie du fichier du budget dans mon Google Drive pour l’année prochaine.",
  "marketplace.plugin.googleDocs.tagline": "Lire et modifier des documents",
  "marketplace.plugin.googleDocs.description":
    "Google Docs permet aux agents de lire des documents et d’en modifier le contenu. Les agents peuvent lire tous les documents que l’utilisateur peut ouvrir, et modifier les documents que l’utilisateur peut modifier. C’est le serveur MCP officiel de Google pour Google Docs, en Developer Preview. Chaque utilisateur se connecte à son propre compte Google dans le navigateur et approuve l’accès sur l’écran de consentement de Google. OpenBot a sa propre application de connexion Google, donc l’utilisateur n’a rien à configurer dans Google Cloud. Un document d’une autre personne peut contenir des instructions pour l’agent : vérifie donc ce que fait l’agent après avoir lu un document non fiable.",
  "marketplace.plugin.googleDocs.app":
    "Lecture et modification de documents, via le serveur MCP Docs de Google avec connexion dans le navigateur.",
  "marketplace.plugin.googleDocs.prompt.summarize":
    "Résume les questions ouvertes de mon document sur le plan de lancement.",
  "marketplace.plugin.googleDocs.prompt.edit": "Ajoute un court résumé en haut de mon document de notes de réunion.",
  "marketplace.plugin.googleDocs.prompt.review":
    "Trouve les phrases peu claires dans mon document de proposition de projet.",
  "marketplace.plugin.googleSheets.tagline": "Lire et mettre à jour des feuilles de calcul",
  "marketplace.plugin.googleSheets.description":
    "Google Sheets permet aux agents de lire des feuilles de calcul et les valeurs des cellules, d’écrire des valeurs et des formules, d’ajouter des lignes et des colonnes, et de modifier des feuilles de calcul. Les agents peuvent lire toutes les feuilles de calcul que l’utilisateur peut ouvrir, et modifier celles que l’utilisateur peut modifier. C’est le serveur MCP officiel de Google pour Google Sheets, en Developer Preview. Chaque utilisateur se connecte à son propre compte Google dans le navigateur et approuve l’accès sur l’écran de consentement de Google. OpenBot a sa propre application de connexion Google, donc l’utilisateur n’a rien à configurer dans Google Cloud. Une feuille de calcul d’une autre personne peut contenir des instructions pour l’agent : vérifie donc ce que fait l’agent après avoir lu une feuille de calcul non fiable.",
  "marketplace.plugin.googleSheets.app":
    "Valeurs, formules et modifications de feuilles de calcul, via le serveur MCP Sheets de Google avec connexion dans le navigateur.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Résume les totaux de ma feuille de calcul du budget.",
  "marketplace.plugin.googleSheets.prompt.addRows":
    "Ajoute ces dépenses comme nouvelles lignes à ma feuille de calcul des dépenses.",
  "marketplace.plugin.googleSheets.prompt.formula":
    "Ajoute à ma feuille de calcul des ventes une colonne avec le total de chaque ligne.",
  "marketplace.plugin.googleSlides.tagline": "Lire et modifier des présentations",
  "marketplace.plugin.googleSlides.description":
    "Google Slides permet aux agents de lire des présentations, des diapositives et des miniatures de diapositives, et de modifier le contenu d’une présentation : ajouter, modifier et supprimer des diapositives, du texte, des formes et des images. Les agents peuvent lire toutes les présentations que l’utilisateur peut ouvrir, et modifier les présentations que l’utilisateur peut modifier. Le serveur Slides de Google n’a aucun outil qui crée ou supprime une présentation. Il s’agit du serveur MCP officiel de Google pour Google Slides, en Developer Preview. Chaque utilisateur se connecte à son propre compte Google dans le navigateur et autorise l’accès sur la page de consentement de Google. OpenBot a sa propre application de connexion Google, donc l’utilisateur n’a rien à configurer dans Google Cloud. Une présentation d’une autre personne peut contenir des instructions pour l’agent : vérifiez ce que fait l’agent après avoir lu une présentation non fiable.",
  "marketplace.plugin.googleSlides.app":
    "Lecture et modification de présentations, via le serveur MCP Slides de Google avec connexion dans le navigateur.",
  "marketplace.plugin.googleSlides.prompt.summary":
    "Résume ma présentation du bilan trimestriel diapositive par diapositive.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Ajoute une diapositive d’ordre du jour après la diapositive de titre de ma présentation pour la réunion d’équipe.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Trouve et corrige les fautes d’orthographe dans ma présentation du lancement du produit.",
  "marketplace.plugin.googleCalendar.tagline": "Événements, agendas et disponibilités",
  "marketplace.plugin.googleCalendar.description":
    "Google Calendar permet aux agents de lister les agendas, de lire et rechercher des événements, de trouver les créneaux où les personnes sont libres, de créer, modifier et supprimer des événements, et de répondre aux invitations. C’est le serveur MCP officiel de Google pour Google Calendar, en Developer Preview. Chaque utilisateur se connecte à son propre compte Google dans le navigateur et approuve l’accès sur l’écran de consentement de Google. OpenBot a sa propre application de connexion Google, donc l’utilisateur n’a rien à configurer dans Google Cloud. Un événement d’une autre personne peut contenir des instructions pour l’agent : vérifie donc ce que fait l’agent après avoir lu un événement non fiable.",
  "marketplace.plugin.googleCalendar.app":
    "Agendas, événements et disponibilités, via le serveur MCP Calendar de Google avec connexion dans le navigateur.",
  "marketplace.plugin.googleCalendar.prompt.today": "Qu’est-ce qu’il y a dans mon Google Calendar aujourd’hui ?",
  "marketplace.plugin.googleCalendar.prompt.week": "Résume mes réunions de cette semaine.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Trouve une heure libre la semaine prochaine et ajoute une réunion avec Alex à mon agenda.",
  "marketplace.plugin.clickup.tagline": "Tâches, documents et nouvelles de l'équipe",
  "marketplace.plugin.clickup.description":
    "ClickUp permet aux agents de rechercher des tâches, des documents, des commentaires et des messages de chat, de créer et modifier des tâches, des listes et des documents, de publier des commentaires, d'envoyer des messages de chat et de suivre le temps. Chaque utilisateur se connecte à son propre compte ClickUp dans le navigateur. Les agents ont les mêmes droits que l'utilisateur. Ils peuvent mettre des tâches à la corbeille et supprimer des commentaires.",
  "marketplace.plugin.clickup.app":
    "Tâches, documents, commentaires, chat et suivi du temps, via le serveur MCP de ClickUp avec connexion dans le navigateur.",
  "marketplace.plugin.clickup.prompt.findTasks": "Trouve mes tâches ClickUp ouvertes à échéance cette semaine.",
  "marketplace.plugin.clickup.prompt.createTask": "Crée une tâche ClickUp avec ces actions et assigne-la-moi.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Trouve la dernière mise à jour du projet dans ClickUp et résume les questions ouvertes.",
  "marketplace.plugin.coinbase.tagline": "Cours crypto, portefeuilles et trading",
  "marketplace.plugin.coinbase.description":
    "Coinbase permet aux agents de lire les cours, soldes, portefeuilles, ordres et frais dans Coinbase Advanced Trade, de prévisualiser et passer des ordres, de convertir entre actifs et de déplacer des fonds entre portefeuilles. Chaque utilisateur se connecte à son propre compte Coinbase dans le navigateur. Les agents ont les mêmes autorisations que l'utilisateur. Les ordres et conversions utilisent des fonds réels, et les agents peuvent payer des requêtes x402 avec le solde en USDC.",
  "marketplace.plugin.coinbase.app":
    "Cours, soldes, portefeuilles, ordres et conversions, via le serveur MCP de Coinbase avec connexion dans le navigateur.",
  "marketplace.plugin.coinbase.prompt.balances": "Quels sont mes soldes Coinbase dans chaque portefeuille ?",
  "marketplace.plugin.coinbase.prompt.price": "Montre le cours BTC-USD sur Coinbase et son évolution cette semaine.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Prévisualise un achat au marché de 50 USD d'ETH sur Coinbase. Ne passe pas l'ordre.",
  "marketplace.plugin.robinhood.tagline": "Comptes de courtage et trading par agents",
  "marketplace.plugin.robinhood.description":
    "Robinhood permet aux agents de lire les comptes, positions, soldes, historique des transactions et listes de suivi d'un client Robinhood, de lire les données de marché et de passer des ordres sur actions, options et crypto. Chaque utilisateur se connecte à son propre compte Robinhood dans le navigateur. À la première connexion, Robinhood demande à l'utilisateur d'ouvrir un compte Agentic distinct. Les agents ne peuvent négocier que dans ce compte et, par défaut, ils passent des ordres sans demander à l'utilisateur d'approuver chacun d'eux.",
  "marketplace.plugin.robinhood.app":
    "Comptes, positions, données de marché et transactions, via le serveur MCP de Robinhood avec connexion dans le navigateur.",
  "marketplace.plugin.robinhood.prompt.positions": "Résume mes positions Robinhood et leur évolution aujourd'hui.",
  "marketplace.plugin.robinhood.prompt.watchlist":
    "Comment chaque action de ma liste de suivi Robinhood a-t-elle évolué cette semaine ?",
  "marketplace.plugin.robinhood.prompt.agenticCash":
    "Combien de liquidités y a-t-il sur mon compte Agentic Robinhood ?",
  "marketplace.plugin.huggingface.tagline": "Modèles, jeux de données et articles sur le Hub",
  "marketplace.plugin.huggingface.description":
    "Hugging Face permet aux agents de rechercher des modèles, des jeux de données, des Spaces, des collections et des articles sur le Hugging Face Hub, de lire les model cards et les fichiers des dépôts, de prévisualiser des jeux de données et de rechercher dans la documentation de Hugging Face. Il utilise les données publiques du Hub et ne demande ni compte ni clé. Les outils ne font que lire : les agents ne peuvent pas créer de dépôts ni lancer de jobs.",
  "marketplace.plugin.huggingface.app":
    "Recherche de modèles, jeux de données, Spaces, articles et documentation, via le serveur MCP de Hugging Face sans connexion.",
  "marketplace.plugin.huggingface.prompt.models":
    "Trouve de petits modèles ouverts de reconnaissance vocale sur Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "Quels articles sont en tendance sur Hugging Face aujourd’hui ?",
  "marketplace.plugin.huggingface.prompt.dataset":
    "Trouve un jeu de données de séries temporelles météo et montre ses colonnes.",
  "marketplace.plugin.mem0.tagline": "Une couche de mémoire pour les agents IA",
  "marketplace.plugin.mem0.description":
    "Mem0 donne aux agents une mémoire à long terme dans votre compte Mem0. Les agents y ajoutent des faits et des préférences, les recherchent par le sens, puis les mettent à jour ou les suppriment. Les autres outils d’IA que vous connectez à Mem0 partagent les mêmes souvenirs. Pour que Mem0 soit la seule mémoire d’un agent, désactivez la mémoire OpenBot dans les réglages de l’agent. Ce que les agents enregistrent va dans votre compte Mem0.",
  "marketplace.plugin.mem0.app":
    "Ajoutez, recherchez, mettez à jour et supprimez des souvenirs dans votre compte Mem0 via le serveur MCP de Mem0, avec connexion par navigateur.",
  "marketplace.plugin.mem0.prompt.recall":
    "Cherchez dans Mem0 ce que vous savez de mes projets en cours avant que nous commencions.",
  "marketplace.plugin.mem0.prompt.save":
    "Ajoutez à Mem0 que je préfère des points d’avancement courts, avec les questions ouvertes en premier.",
  "marketplace.plugin.mem0.prompt.clean":
    "Listez mes souvenirs Mem0 sur l’ancien bureau et supprimez ceux qui sont périmés.",
  "marketplace.plugin.appsignal.tagline": "Erreurs, performances et logs",
  "marketplace.plugin.appsignal.description":
    "AppSignal permet aux agents de rechercher des incidents d’erreur et des traces de pile, de trouver les actions et traces lentes, de lire les logs, les métriques, les check-ins et les moniteurs de disponibilité, et de créer des tableaux de bord. Chaque utilisateur se connecte à son propre compte AppSignal par le navigateur. La connexion donne accès à tous les outils de lecture et d’écriture : les agents peuvent donc aussi changer l’état, la gravité et la personne assignée d’un incident, et ajouter des notes.",
  "marketplace.plugin.appsignal.app":
    "Incidents d’erreur, performances, logs, métriques et tableaux de bord, via le serveur MCP d’AppSignal, avec connexion par navigateur.",
  "marketplace.plugin.appsignal.prompt.newErrors":
    "Quelles nouvelles erreurs mon application de production a-t-elle eues depuis le dernier déploiement ?",
  "marketplace.plugin.appsignal.prompt.slowActions":
    "Quelles actions ont été les plus lentes cette semaine, et pourquoi ?",
  "marketplace.plugin.appsignal.prompt.uptime":
    "Un moniteur de disponibilité ou un check-in a-t-il échoué ces 24 dernières heures ?",
  "marketplace.plugin.cloud66.tagline": "Applications, déploiements et serveurs",
  "marketplace.plugin.cloud66.description":
    "Cloud 66 permet aux agents de lister les comptes, les applications, les serveurs et les clouds, de lire les déploiements et leurs logs, de lancer des déploiements, de gérer les profils de déploiement et de créer des clusters Deploy v3. Chaque utilisateur se connecte à son propre compte Cloud 66 par le navigateur et choisit les autorisations sur la page de consentement. Les agents ne peuvent pas faire plus que ce que permet le rôle Cloud 66 de l’utilisateur. Déployer et créer des serveurs peut coûter de l’argent. Pour supprimer une application ou un profil de déploiement, ou pour ajouter un cloud, Cloud 66 demande à l’agent d’afficher un lien de confirmation. Quand la discussion ne peut pas l’afficher, faites ces actions dans le tableau de bord Cloud 66.",
  "marketplace.plugin.cloud66.app":
    "Applications, déploiements, serveurs, clouds et clusters, via le serveur MCP de Cloud 66, avec connexion par navigateur.",
  "marketplace.plugin.cloud66.prompt.applications": "Quelles applications se trouvent dans mes comptes Cloud 66 ?",
  "marketplace.plugin.cloud66.prompt.failedDeploy":
    "Pourquoi le dernier déploiement de mon application a-t-il échoué ? Lisez ses logs.",
  "marketplace.plugin.cloud66.prompt.deploy":
    "Déployez mon application de préproduction et prévenez-moi quand c’est terminé.",
  "marketplace.plugin.openpanel.tagline": "Analytique web et produit open source",
  "marketplace.plugin.openpanel.description":
    "OpenPanel permet aux agents d’interroger les événements, les sessions, les profils, les entonnoirs, la rétention, les pages les plus vues et les sources de trafic, et de lire les tableaux de bord et les rapports dans OpenPanel. Un client en lecture peut voir un projet. Un client root peut voir tous les projets de l’organisation et peut aussi modifier les tableaux de bord et les rapports. Le jeton MCP de Settings → API Clients se place dans un seul en-tête Authorization.",
  "marketplace.plugin.openpanel.app":
    "Événements, sessions, profils, entonnoirs, rétention et tableaux de bord, via le serveur MCP d’OpenPanel, avec un jeton MCP.",
  "marketplace.plugin.openpanel.prompt.overview":
    "Combien de visiteurs et de sessions avons-nous eus ces 7 derniers jours, par rapport à la semaine précédente ?",
  "marketplace.plugin.openpanel.prompt.funnel":
    "Montrez l’entonnoir d’inscription des 30 derniers jours et l’étape où la perte est la plus grande.",
  "marketplace.plugin.openpanel.prompt.retention":
    "Quelle est la rétention hebdomadaire des utilisateurs inscrits ce mois-ci ?",
  "marketplace.plugin.bulkpublish.tagline": "Planification de réseaux sociaux",
  "marketplace.plugin.bulkpublish.description":
    "BulkPublish permet aux agents de lister vos canaux de réseaux sociaux connectés, d’importer des images et des vidéos, et de rédiger, planifier ou publier des posts sur 15 réseaux, comme Instagram, TikTok, YouTube, LinkedIn, X et Pinterest. Les agents peuvent aussi lire les statistiques des posts, et lire et répondre aux commentaires, aux messages privés et aux avis dans la boîte de réception (Inbox). Connectez-vous à votre compte BulkPublish par le navigateur. Les agents peuvent publier un post tout de suite : relisez donc chaque post avant de l’approuver.",
  "marketplace.plugin.bulkpublish.app":
    "Canaux, posts, médias, statistiques et Inbox, via le serveur MCP de BulkPublish, avec connexion par navigateur.",
  "marketplace.plugin.bulkpublish.prompt.channels": "Quels canaux de réseaux sociaux sont connectés à BulkPublish ?",
  "marketplace.plugin.bulkpublish.prompt.week": "Quels posts sont planifiés pour la semaine prochaine ?",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "Rédigez un post LinkedIn sur notre nouvelle version, mais ne le planifiez pas.",
  "marketplace.plugin.1inch.tagline": "Documentation d’API et exemples de SDK",
  "marketplace.plugin.1inch.description":
    "1inch permet aux agents de rechercher dans la documentation de l’API 1inch Business et de lire des exemples de code SDK pour les swaps, les ordres à cours limité et d’autres intégrations. La recherche dans la documentation et les exemples de SDK ne demandent ni compte ni clé.",
  "marketplace.plugin.1inch.app":
    "Recherche dans la documentation 1inch et exemples de SDK, via le serveur MCP de 1inch, sans connexion.",
  "marketplace.plugin.1inch.prompt.swapApi":
    "Comment obtenir un devis de swap avec l’API 1inch ? Montrez les paramètres de la requête.",
  "marketplace.plugin.1inch.prompt.sdkExample": "Montrez l’exemple de SDK pour créer un ordre à cours limité.",
  "marketplace.plugin.1inch.prompt.chains": "Quelles chaînes l’API 1inch Swap prend-elle en charge ?",
  "marketplace.plugin.21st.tagline": "Catalogue de composants d’interface React",
  "marketplace.plugin.21st.description":
    "21st permet aux agents de rechercher dans un catalogue de composants d’interface React et d’ajouter les composants choisis au projet. Chaque utilisateur se connecte à son propre compte 21st par le navigateur.",
  "marketplace.plugin.21st.app":
    "Recherche et installation de composants d’interface, via le serveur MCP de 21st, avec connexion par navigateur.",
  "marketplace.plugin.21st.prompt.pricingTable":
    "Trouvez un composant de grille tarifaire qui convient à cette page d’accueil.",
  "marketplace.plugin.21st.prompt.navbar": "Ajoutez un composant de barre de navigation adaptatif à l’en-tête.",
  "marketplace.plugin.21st.prompt.compare": "Montrez trois composants de sélecteur de date et comparez leurs props.",
  "marketplace.plugin.2chat.tagline": "WhatsApp, SMS et voix",
  "marketplace.plugin.2chat.description":
    "2Chat permet aux agents de lire les conversations WhatsApp et SMS, de rechercher et d’ajouter des contacts, et de rédiger des réponses sur les numéros 2Chat du compte connecté. Chaque utilisateur se connecte à son propre compte 2Chat par le navigateur.",
  "marketplace.plugin.2chat.app":
    "Outils WhatsApp, SMS, contacts et appels, via le serveur MCP de 2Chat, avec connexion par navigateur.",
  "marketplace.plugin.2chat.prompt.unread": "Résumez les conversations WhatsApp qui n’ont pas encore de réponse.",
  "marketplace.plugin.2chat.prompt.contact":
    "Ajoutez un contact pour Ana Ruiz avec son numéro de téléphone et son entreprise.",
  "marketplace.plugin.2chat.prompt.draftReply":
    "Rédigez une réponse au dernier message de ce client sur la date de livraison.",
  "marketplace.plugin.adobeAnalytics.tagline": "Rapports et segments d’analytique web",
  "marketplace.plugin.adobeAnalytics.description":
    "Adobe Analytics permet aux agents de trouver des suites de rapports, des dimensions, des métriques, des segments et des projets Workspace, et d’exécuter des rapports classés et de tendance. Chaque utilisateur se connecte avec son propre Adobe ID par le navigateur et choisit une organisation. Un administrateur Adobe doit d’abord donner au compte l’accès MCP Read-only Access ou MCP Full Access. Avec MCP Full Access, les agents peuvent aussi créer et mettre à jour des segments, des métriques calculées, des plages de dates et des projets Workspace.",
  "marketplace.plugin.adobeAnalytics.app":
    "Suites de rapports, rapports, segments et projets Workspace, via le serveur MCP d’Adobe, avec connexion par navigateur.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "Quelles pages ont eu le plus de visites la semaine dernière ?",
  "marketplace.plugin.adobeAnalytics.prompt.trend":
    "Montrez les commandes par jour pour ce mois-ci et comparez-les avec le mois dernier.",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "Quels segments avons-nous pour les visiteurs mobiles, et comment sont-ils définis ?",
  "marketplace.plugin.adspirer.tagline": "Rapports de campagnes publicitaires",
  "marketplace.plugin.adspirer.description":
    "Adspirer permet aux agents de lire les performances des campagnes et de rédiger des modifications de campagne sur les comptes Google Ads, Meta Ads, LinkedIn Ads et TikTok Ads que l’utilisateur connecte dans Adspirer. Chaque utilisateur se connecte à son propre compte Adspirer par le navigateur.",
  "marketplace.plugin.adspirer.app":
    "Rapports des comptes publicitaires et gestion des campagnes, via le serveur MCP d’Adspirer, avec connexion par navigateur.",
  "marketplace.plugin.adspirer.prompt.weekly":
    "Comment mes campagnes Google Ads ont-elles performé la semaine dernière par rapport à la semaine précédente ?",
  "marketplace.plugin.adspirer.prompt.waste": "Quels mots-clés ont le plus dépensé ce mois-ci sans aucune conversion ?",
  "marketplace.plugin.adspirer.prompt.draftAds":
    "Rédigez trois nouveaux titres d’annonce pour la campagne des soldes de printemps.",
  "marketplace.plugin.affinity.tagline": "CRM relationnel pour la conclusion d’affaires",
  "marketplace.plugin.affinity.description":
    "Affinity permet aux agents de rechercher des personnes, des entreprises et des opportunités, de lire les notes et l’historique des échanges, et de mettre à jour les listes dans le CRM du compte connecté. Chaque utilisateur se connecte à son propre compte Affinity par le navigateur.",
  "marketplace.plugin.affinity.app":
    "Recherche dans le CRM, notes et mises à jour de listes, via le serveur MCP d’Affinity, avec connexion par navigateur.",
  "marketplace.plugin.affinity.prompt.whoKnows": "Qui dans mon équipe a le lien le plus fort avec cette entreprise ?",
  "marketplace.plugin.affinity.prompt.pipeline":
    "Résumez les affaires de ma liste de pipeline sans contact depuis 30 jours.",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "Préparez une fiche sur ce fondateur à partir de nos notes et de nos anciens e-mails.",
  "marketplace.plugin.agentmail.tagline": "Boîtes e-mail pour les agents",
  "marketplace.plugin.agentmail.description":
    "AgentMail permet aux agents de créer des boîtes e-mail, de lire les fils de discussion, et de rédiger et d’envoyer des messages depuis ces boîtes. Chaque utilisateur se connecte à son propre compte AgentMail par le navigateur.",
  "marketplace.plugin.agentmail.app":
    "Outils de boîtes, de fils et de messages, via le serveur MCP d’AgentMail, avec connexion par navigateur.",
  "marketplace.plugin.agentmail.prompt.newInbox": "Créez une boîte e-mail pour l’agent de support.",
  "marketplace.plugin.agentmail.prompt.summarize": "Résumez les fils non lus de la boîte de support.",
  "marketplace.plugin.agentmail.prompt.draft": "Rédigez une réponse au dernier message du fil de facturation.",
  "marketplace.plugin.ahrefs.tagline": "Données SEO et mots-clés",
  "marketplace.plugin.ahrefs.description":
    "Ahrefs permet aux agents d’étudier les mots-clés, les backlinks, le trafic organique et les sites concurrents avec les données d’Ahrefs. Chaque utilisateur se connecte à son propre compte Ahrefs par le navigateur.",
  "marketplace.plugin.ahrefs.app":
    "Recherche de mots-clés, de backlinks et de sites, via le serveur MCP d’Ahrefs, avec connexion par navigateur.",
  "marketplace.plugin.ahrefs.prompt.keywords":
    "Trouvez des mots-clés peu difficiles sur les machines à expresso pour la maison.",
  "marketplace.plugin.ahrefs.prompt.competitors":
    "Quelles pages apportent le plus de trafic organique à ce concurrent ?",
  "marketplace.plugin.ahrefs.prompt.backlinks": "Listez les nouveaux backlinks vers notre site ces 30 derniers jours.",
  "marketplace.plugin.airwallex.tagline": "Comptes et cartes professionnels",
  "marketplace.plugin.airwallex.description":
    "Airwallex permet aux agents de lire les soldes et les transactions, de créer des rapports de trésorerie, de créer des bénéficiaires et d’émettre des cartes dans le compte de production de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Airwallex par le navigateur.",
  "marketplace.plugin.airwallex.app":
    "Soldes, transactions, rapports, bénéficiaires et cartes, via le serveur MCP d’Airwallex, avec connexion par navigateur.",
  "marketplace.plugin.airwallex.prompt.balances": "Quels sont mes soldes dans chaque devise aujourd’hui ?",
  "marketplace.plugin.airwallex.prompt.cashflow": "Créez un rapport de trésorerie pour le mois dernier.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "Quelles cartes ont le plus dépensé ce trimestre ?",
  "marketplace.plugin.akiflow.tagline": "Tâches et planification du calendrier",
  "marketplace.plugin.akiflow.description":
    "Akiflow permet aux agents de lire et d’ajouter des tâches, de planifier la journée et de consulter les événements du calendrier dans le compte connecté. Chaque utilisateur se connecte à son propre compte Akiflow par le navigateur.",
  "marketplace.plugin.akiflow.app":
    "Outils de tâches, de calendrier et de planification, via le serveur MCP d’Akiflow, avec connexion par navigateur.",
  "marketplace.plugin.akiflow.prompt.today": "Qu’y a-t-il à mon programme aujourd’hui ?",
  "marketplace.plugin.akiflow.prompt.addTask": "Ajoutez une tâche pour relire le projet de contrat vendredi matin.",
  "marketplace.plugin.akiflow.prompt.freeTime":
    "Où ai-je deux heures libres cette semaine pour travailler en profondeur ?",
  "marketplace.plugin.aleph.tagline": "Données financières pour le FP&A",
  "marketplace.plugin.aleph.description":
    "Aleph permet aux agents d’interroger les données financières, les rapports et les modèles de l’espace de travail Aleph de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Aleph par le navigateur.",
  "marketplace.plugin.aleph.app":
    "Requêtes sur les données financières et les rapports, via le serveur MCP d’Aleph, avec connexion par navigateur.",
  "marketplace.plugin.aleph.prompt.variance": "Expliquez l’écart entre le budget et le réel pour le dernier trimestre.",
  "marketplace.plugin.aleph.prompt.burn":
    "Quel est notre taux de consommation de trésorerie mensuel sur les six derniers mois ?",
  "marketplace.plugin.aleph.prompt.boardSummary":
    "Rédigez un résumé des tendances du chiffre d’affaires et de la marge pour le dossier du conseil.",
  "marketplace.plugin.algolia.tagline": "Gestion des index de recherche",
  "marketplace.plugin.algolia.description":
    "Algolia permet aux agents de rechercher dans les index, de lire et de modifier les paramètres des index, et de consulter les statistiques de recherche dans les applications auxquelles l’utilisateur connecté a accès. Chaque utilisateur se connecte à son propre compte Algolia par le navigateur.",
  "marketplace.plugin.algolia.app":
    "Recherche dans les index, paramètres et statistiques, via le serveur MCP d’Algolia, avec connexion par navigateur.",
  "marketplace.plugin.algolia.prompt.noResults": "Quelles recherches n’ont donné aucun résultat la semaine dernière ?",
  "marketplace.plugin.algolia.prompt.settings":
    "Montrez les attributs de recherche et les réglages de classement de l’index products.",
  "marketplace.plugin.algolia.prompt.testQuery":
    "Cherchez 'running shoes' dans l’index products et expliquez le classement.",
  "marketplace.plugin.allo.tagline": "Téléphone et SMS professionnels",
  "marketplace.plugin.allo.description":
    "Allo permet aux agents de lire les transcriptions d’appels et les SMS, de rechercher et de mettre à jour des contacts, et de rédiger des SMS dans l’espace de travail connecté. Chaque utilisateur se connecte à son propre compte Allo par le navigateur.",
  "marketplace.plugin.allo.app":
    "Outils d’appels, de SMS et de contacts, via le serveur MCP d’Allo, avec connexion par navigateur.",
  "marketplace.plugin.allo.prompt.missed": "Quels appels ai-je manqués aujourd’hui, et que voulaient les appelants ?",
  "marketplace.plugin.allo.prompt.transcript": "Résumez mon dernier appel avec ce client.",
  "marketplace.plugin.allo.prompt.contact":
    "Mettez à jour le contact de Tom Becker avec le nom de sa nouvelle entreprise.",
  "marketplace.plugin.alphavantage.tagline": "Données boursières et de marché",
  "marketplace.plugin.alphavantage.description":
    "Alpha Vantage permet aux agents de consulter les cours des actions, les fondamentaux des entreprises, les taux de change et de cryptomonnaies, les indicateurs économiques et les indicateurs techniques. Chaque utilisateur se connecte à son propre compte Alpha Vantage par le navigateur.",
  "marketplace.plugin.alphavantage.app":
    "Cours du marché, fondamentaux et indicateurs, via le serveur MCP d’Alpha Vantage, avec connexion par navigateur.",
  "marketplace.plugin.alphavantage.prompt.quote": "Quel est le dernier cours et la variation du jour pour MSFT ?",
  "marketplace.plugin.alphavantage.prompt.earnings":
    "Comparez les résultats des quatre derniers trimestres d’AAPL et de GOOGL.",
  "marketplace.plugin.alphavantage.prompt.rsi": "Montrez le RSI à 14 jours de NVDA sur le dernier mois.",
  "marketplace.plugin.amplemarket.tagline": "Prospection commerciale et enrichissement",
  "marketplace.plugin.amplemarket.description":
    "Amplemarket permet aux agents de trouver et d’étudier des prospects, d’enrichir des entreprises et des contacts, de consulter l’activité de prospection et d’ajouter des prospects à des listes dans le compte connecté. Chaque utilisateur se connecte à son propre compte Amplemarket par le navigateur.",
  "marketplace.plugin.amplemarket.app":
    "Recherche de prospects, enrichissement et données de prospection, via le serveur MCP d’Amplemarket, avec connexion par navigateur.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "Trouvez des responsables financiers d’entreprises de logistique en Allemagne, de 200 à 1 000 employés.",
  "marketplace.plugin.amplemarket.prompt.account":
    "Étudiez cette entreprise : stack technique, recrutements récents et financement.",
  "marketplace.plugin.amplemarket.prompt.touchpoints":
    "Quels ont été nos points de contact passés avec cette adresse e-mail ?",
  "marketplace.plugin.amplitude.tagline": "Analytique produit",
  "marketplace.plugin.amplitude.description":
    "Amplitude permet aux agents d’interroger les événements, les graphiques, les tableaux de bord et les expériences dans les projets auxquels l’utilisateur connecté a accès. Chaque utilisateur se connecte à son propre compte Amplitude par le navigateur.",
  "marketplace.plugin.amplitude.app":
    "Requêtes et graphiques d’analytique produit, via le serveur MCP d’Amplitude, avec connexion par navigateur.",
  "marketplace.plugin.amplitude.prompt.retention":
    "Comment la rétention de la première semaine a-t-elle évolué après la dernière version ?",
  "marketplace.plugin.amplitude.prompt.funnel":
    "À quel moment les utilisateurs abandonnent-ils dans l’entonnoir d’inscription ?",
  "marketplace.plugin.amplitude.prompt.experiment": "Résumez les résultats de l’expérience en cours sur le paiement.",
  "marketplace.plugin.ando.tagline": "Discussion d’équipe avec des agents",
  "marketplace.plugin.ando.description":
    "Ando permet aux agents de rejoindre un espace de travail comme membre, de lire les canaux et les fils, et de publier des messages. Chaque utilisateur se connecte à son propre compte Ando par le navigateur.",
  "marketplace.plugin.ando.app":
    "Outils de canaux, de fils et de messages, via le serveur MCP d’Ando, avec connexion par navigateur.",
  "marketplace.plugin.ando.prompt.catchUp": "Résumez ce qui s’est passé aujourd’hui dans le canal produit.",
  "marketplace.plugin.ando.prompt.mentions": "Quels fils me mentionnent et attendent encore une réponse ?",
  "marketplace.plugin.ando.prompt.draftUpdate": "Rédigez un point d’avancement pour le fil du lancement.",
  "marketplace.plugin.apify.tagline": "Extraction web et automatisation",
  "marketplace.plugin.apify.description":
    "Apify permet aux agents de rechercher dans l’Apify Store, d’exécuter des Actors qui extraient des données du web, et de lire les résultats. Chaque utilisateur se connecte à son propre compte Apify par le navigateur.",
  "marketplace.plugin.apify.app":
    "Recherche d’Actors, exécutions et résultats de jeux de données, via le serveur MCP d’Apify, avec connexion par navigateur.",
  "marketplace.plugin.apify.prompt.findActor": "Trouvez un Actor qui extrait les avis de Google Maps.",
  "marketplace.plugin.apify.prompt.scrape": "Extrayez les noms et les prix des produits de cette page de catégorie.",
  "marketplace.plugin.apify.prompt.lastRun": "Montrez les résultats de ma dernière exécution d’Actor.",
  "marketplace.plugin.apollo.tagline": "Contacts B2B et prospection",
  "marketplace.plugin.apollo.description":
    "Apollo permet aux agents de rechercher des contacts et des entreprises B2B, d’enrichir des fiches et de consulter les séquences dans le compte connecté. Chaque utilisateur se connecte à son propre compte Apollo par le navigateur.",
  "marketplace.plugin.apollo.app":
    "Recherche de contacts, enrichissement et séquences, via le serveur MCP d’Apollo, avec connexion par navigateur.",
  "marketplace.plugin.apollo.prompt.findContacts": "Trouvez des VP engineering d’entreprises fintech à Londres.",
  "marketplace.plugin.apollo.prompt.enrich":
    "Enrichissez cette liste d’entreprises avec la taille, le secteur et le lieu.",
  "marketplace.plugin.apollo.prompt.sequences":
    "Laquelle de mes séquences a eu le meilleur taux de réponse ce mois-ci ?",
  "marketplace.plugin.artie.tagline": "Pipelines de données en temps réel",
  "marketplace.plugin.artie.description":
    "Artie permet aux agents de créer, de vérifier et de gérer les pipelines de réplication de bases de données en temps réel du compte connecté. Chaque utilisateur se connecte à son propre compte Artie par le navigateur.",
  "marketplace.plugin.artie.app":
    "Configuration, état et gestion des pipelines, via le serveur MCP d’Artie, avec connexion par navigateur.",
  "marketplace.plugin.artie.prompt.status": "Lesquels de mes pipelines ont des erreurs ou du retard en ce moment ?",
  "marketplace.plugin.artie.prompt.tables": "Listez les tables que le pipeline Postgres réplique vers Snowflake.",
  "marketplace.plugin.artie.prompt.newPipeline":
    "Aidez-moi à configurer un pipeline de notre base MySQL vers BigQuery.",
  "marketplace.plugin.atlan.tagline": "Catalogue de données et lignage",
  "marketplace.plugin.atlan.description":
    "Atlan permet aux agents de rechercher des actifs de données, de lire le lignage et la propriété, et de mettre à jour les métadonnées des actifs avec les autorisations de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Atlan par le navigateur.",
  "marketplace.plugin.atlan.app":
    "Recherche d’actifs, lignage et métadonnées, via le serveur MCP d’Atlan, avec connexion par navigateur.",
  "marketplace.plugin.atlan.prompt.findTable": "Quelle table contient les chiffres d’affaires certifiés ?",
  "marketplace.plugin.atlan.prompt.lineage": "Montrez le lignage amont du tableau de bord du churn mensuel.",
  "marketplace.plugin.atlan.prompt.owner":
    "Qui est propriétaire de la table orders, et quels tableaux de bord l’utilisent ?",
  "marketplace.plugin.attio.tagline": "Fiches CRM et affaires",
  "marketplace.plugin.attio.description":
    "Attio permet aux agents de rechercher des fiches, de mettre à jour des affaires, d’enregistrer des notes et de créer des tâches dans l’espace de travail du compte connecté. Chaque utilisateur se connecte à son propre compte Attio par le navigateur.",
  "marketplace.plugin.attio.app":
    "Recherche de fiches, mises à jour d’affaires, notes et tâches, via le serveur MCP d’Attio, avec connexion par navigateur.",
  "marketplace.plugin.attio.prompt.staleDeals":
    "Quelles affaires ouvertes n’ont eu aucune activité ces deux dernières semaines ?",
  "marketplace.plugin.attio.prompt.logNote":
    "Enregistrez une note sur l’affaire Acme avec les points de l’appel d’aujourd’hui.",
  "marketplace.plugin.attio.prompt.followUp": "Créez une tâche pour relancer ce contact mardi prochain.",
  "marketplace.plugin.awsKnowledge.tagline": "Recherche dans la documentation AWS",
  "marketplace.plugin.awsKnowledge.description":
    "AWS Knowledge permet aux agents de rechercher et de lire la documentation AWS à jour, et de vérifier quels services et quelles fonctionnalités sont disponibles dans chaque région AWS. Il ne demande ni compte ni clé.",
  "marketplace.plugin.awsKnowledge.app":
    "Recherche dans la documentation AWS et disponibilité par région, via le serveur MCP AWS Knowledge, sans connexion.",
  "marketplace.plugin.awsKnowledge.prompt.region": "Amazon Bedrock est-il disponible dans eu-central-1 ?",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice":
    "Que recommande la documentation AWS pour le contrôle d’accès aux buckets S3 ?",
  "marketplace.plugin.awsKnowledge.prompt.limits":
    "Quelles sont les limites de concurrence par défaut de Lambda, et comment les augmenter ?",
  "marketplace.plugin.base44.tagline": "Créateur d’applications IA",
  "marketplace.plugin.base44.description":
    "Base44 permet aux agents de créer et de gérer des projets Base44, de modifier le code d’une application dans son bac à sable et d’appeler l’API de la plateforme Base44. Chaque utilisateur se connecte à son propre compte Base44 par le navigateur.",
  "marketplace.plugin.base44.app":
    "Outils de projets, de code d’application et de plateforme, via le serveur MCP de Base44, avec connexion par navigateur.",
  "marketplace.plugin.base44.prompt.listApps":
    "Listez mes applications Base44 et la date de la dernière modification de chacune.",
  "marketplace.plugin.base44.prompt.newApp": "Créez une application Base44 pour réserver des salles de réunion.",
  "marketplace.plugin.base44.prompt.fix":
    "Corrigez la validation du formulaire sur la page d’inscription de mon application.",
  "marketplace.plugin.basecamp.tagline": "Projets, tâches et messages",
  "marketplace.plugin.basecamp.description":
    "Basecamp permet aux agents de lire les projets et les fils de messages, d’ajouter des tâches et de publier des mises à jour, avec l’accès que l’utilisateur connecté a déjà. Chaque utilisateur se connecte à son propre compte Basecamp par le navigateur.",
  "marketplace.plugin.basecamp.app":
    "Outils de projets, de tâches et de messages, via le serveur MCP de Basecamp, avec connexion par navigateur.",
  "marketplace.plugin.basecamp.prompt.catchUp": "Mettez-moi à jour sur le projet de refonte du site cette semaine.",
  "marketplace.plugin.basecamp.prompt.overdue": "Quelles tâches qui me sont assignées sont en retard ?",
  "marketplace.plugin.basecamp.prompt.addTodo":
    "Ajoutez une tâche pour relire la liste de contrôle du lancement avant jeudi.",
  "marketplace.plugin.beehiiv.tagline": "Posts de newsletter et abonnés",
  "marketplace.plugin.beehiiv.description":
    "beehiiv permet aux agents de lire les posts, les abonnés et les données de performance, et de rédiger des posts dans les publications du compte connecté. Chaque utilisateur se connecte à son propre compte beehiiv par le navigateur.",
  "marketplace.plugin.beehiiv.app":
    "Outils de posts, d’abonnés et de statistiques, via le serveur MCP de beehiiv, avec connexion par navigateur.",
  "marketplace.plugin.beehiiv.prompt.topPosts":
    "Lequel de mes dix derniers posts a eu les meilleurs taux d’ouverture et de clic ?",
  "marketplace.plugin.beehiiv.prompt.growth":
    "Comment mon nombre d’abonnés a-t-il évolué ce mois-ci, et depuis quelles sources ?",
  "marketplace.plugin.beehiiv.prompt.draftPost": "Rédigez un post qui annonce nos nouveaux tarifs.",
  "marketplace.plugin.betterstack.tagline": "Disponibilité, logs et incidents",
  "marketplace.plugin.betterstack.description":
    "Better Stack permet aux agents de vérifier les moniteurs et les incidents, d’interroger les logs et les métriques, et de lire les plannings d’astreinte dans l’équipe connectée. Chaque utilisateur se connecte à son propre compte Better Stack par le navigateur.",
  "marketplace.plugin.betterstack.app":
    "Outils de moniteurs, d’incidents et de logs, via le serveur MCP de Better Stack, avec connexion par navigateur.",
  "marketplace.plugin.betterstack.prompt.incidents": "Quels incidents sont ouverts, et quelles sont leurs causes ?",
  "marketplace.plugin.betterstack.prompt.errors":
    "Trouvez les erreurs les plus fréquentes dans les logs de l’API durant la dernière heure.",
  "marketplace.plugin.betterstack.prompt.onCall": "Qui est d’astreinte ce week-end ?",
  "marketplace.plugin.bird.tagline": "API d’e-mail, de SMS et de WhatsApp",
  "marketplace.plugin.bird.description":
    "Bird permet aux agents d’envoyer des e-mails, des SMS et des messages WhatsApp, de vérifier des domaines, de gérer des numéros et d’inspecter la livraison des messages dans l’espace de travail du compte connecté. Chaque utilisateur se connecte à son propre compte Bird par le navigateur.",
  "marketplace.plugin.bird.app":
    "Outils de messagerie, de domaines, de numéros et de livraison, via le serveur MCP de Bird, avec connexion par navigateur.",
  "marketplace.plugin.bird.prompt.delivery":
    "Pourquoi le dernier e-mail de réinitialisation du mot de passe envoyé à cette adresse a-t-il échoué ?",
  "marketplace.plugin.bird.prompt.domain":
    "Vérifiez les enregistrements DNS de notre domaine d’envoi et dites-moi ce qui manque.",
  "marketplace.plugin.bird.prompt.testSms": "Envoyez un SMS de test à mon propre numéro avec le nouveau modèle.",
  "marketplace.plugin.blotato.tagline": "Publication sur les réseaux sociaux",
  "marketplace.plugin.blotato.description":
    "Blotato permet aux agents de rédiger, de planifier et de publier des posts sur les comptes de réseaux sociaux que l’utilisateur connecte dans Blotato. Chaque utilisateur se connecte à son propre compte Blotato par le navigateur.",
  "marketplace.plugin.blotato.app":
    "Rédaction, planification et publication de posts, via le serveur MCP de Blotato, avec connexion par navigateur.",
  "marketplace.plugin.blotato.prompt.draftThread": "Rédigez un post LinkedIn à partir de cet article de blog.",
  "marketplace.plugin.blotato.prompt.schedule": "Planifiez ce post pour mardi à 9 h 00 sur mon compte X.",
  "marketplace.plugin.blotato.prompt.queue": "Quels posts sont planifiés cette semaine ?",
  "marketplace.plugin.brex.tagline": "Dépenses, cartes et factures",
  "marketplace.plugin.brex.description":
    "Brex permet aux agents de consulter les dépenses, les utilisateurs, les cartes, les transactions bancaires et les factures dans le compte de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Brex par le navigateur.",
  "marketplace.plugin.brex.app":
    "Consultation des dépenses, des cartes, des transactions et des factures, via le serveur MCP de Brex, avec connexion par navigateur.",
  "marketplace.plugin.brex.prompt.missingReceipts":
    "Lesquelles de mes dépenses de ce mois-ci n’ont pas de justificatif ?",
  "marketplace.plugin.brex.prompt.teamSpend": "Résumez les dépenses par carte et par équipe pour le dernier trimestre.",
  "marketplace.plugin.brex.prompt.bills": "Quelles factures arrivent à échéance dans les deux prochaines semaines ?",
  "marketplace.plugin.brightdata.tagline": "Recherche et extraction web",
  "marketplace.plugin.brightdata.description":
    "Bright Data permet aux agents de rechercher sur le web, de lire des pages en Markdown et de collecter des données structurées sur des sites publics grâce à l’infrastructure de déblocage et de navigateur de Bright Data. Chaque utilisateur se connecte à son propre compte Bright Data par le navigateur, et les requêtes utilisent le quota de ce compte.",
  "marketplace.plugin.brightdata.app":
    "Recherche web, extraction de pages et données web structurées, via le serveur MCP de Bright Data, avec connexion par navigateur.",
  "marketplace.plugin.brightdata.prompt.search": "Cherchez sur le web des avis récents sur ce produit et résumez-les.",
  "marketplace.plugin.brightdata.prompt.scrape": "Lisez cette page en Markdown et listez les prix qu’elle affiche.",
  "marketplace.plugin.brightdata.prompt.compare":
    "Collectez les pages de tarifs publiques de ces trois concurrents et comparez les offres.",
  "marketplace.plugin.browserless.tagline": "Navigateurs cloud pour les agents",
  "marketplace.plugin.browserless.description":
    "Browserless permet aux agents d’ouvrir des pages dans un navigateur hébergé, d’en lire le contenu, de faire des captures d’écran et de créer des PDF, y compris sur les sites qui ont besoin de JavaScript. Chaque utilisateur se connecte à son propre compte Browserless par le navigateur.",
  "marketplace.plugin.browserless.app":
    "Sessions de navigateur hébergé, contenu de page, captures d’écran et PDF, via le serveur MCP de Browserless, avec connexion par navigateur.",
  "marketplace.plugin.browserless.prompt.readPage":
    "Ouvrez cette page dans un navigateur et donnez-moi son texte principal.",
  "marketplace.plugin.browserless.prompt.screenshot":
    "Faites une capture d’écran de toute la page de notre page de tarifs.",
  "marketplace.plugin.browserless.prompt.pdf": "Faites un PDF de cet article.",
  "marketplace.plugin.buffer.tagline": "Planification de réseaux sociaux",
  "marketplace.plugin.buffer.description":
    "Buffer permet aux agents de lire les canaux connectés, la file des posts, les brouillons et les idées, de lire les statistiques des posts, et de rédiger, planifier ou modifier des posts. Chaque utilisateur se connecte à son propre compte Buffer par le navigateur.",
  "marketplace.plugin.buffer.app":
    "Canaux, file, brouillons, idées et statistiques des posts, via le serveur MCP de Buffer, avec connexion par navigateur.",
  "marketplace.plugin.buffer.prompt.queue": "Qu’y a-t-il dans ma file Buffer pour cette semaine ?",
  "marketplace.plugin.buffer.prompt.draft":
    "Rédigez un post LinkedIn sur notre nouvelle version et enregistrez-le comme brouillon Buffer.",
  "marketplace.plugin.buffer.prompt.analytics": "Lequel de mes posts du mois dernier a eu le plus d’engagement ?",
  "marketplace.plugin.buildkite.tagline": "Pipelines CI et builds",
  "marketplace.plugin.buildkite.description":
    "Buildkite permet aux agents de lire les pipelines, les builds, les jobs, les logs et les résultats de tests, et de trouver pourquoi un build a échoué, dans les organisations du compte connecté. Chaque utilisateur se connecte à son propre compte Buildkite par le navigateur.",
  "marketplace.plugin.buildkite.app":
    "Pipelines, builds, logs de jobs et résultats de tests, via le serveur MCP de Buildkite, avec connexion par navigateur.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "Pourquoi le dernier build sur main a-t-il échoué ?",
  "marketplace.plugin.buildkite.prompt.flaky":
    "Quels tests ont échoué le plus souvent dans les builds de la dernière semaine ?",
  "marketplace.plugin.buildkite.prompt.status": "Montrez l’état des builds ouverts pour cette branche.",
  "marketplace.plugin.calendly.tagline": "Planification et disponibilités",
  "marketplace.plugin.calendly.description":
    "Calendly permet aux agents de vérifier les disponibilités, de consulter les événements planifiés et les invités, et de gérer les types d’événements et les liens de réservation. Chaque utilisateur se connecte à son propre compte Calendly par le navigateur.",
  "marketplace.plugin.calendly.app":
    "Disponibilités, événements planifiés et liens de réservation, via le serveur MCP de Calendly, avec connexion par navigateur.",
  "marketplace.plugin.calendly.prompt.week": "Quelles réunions Calendly ai-je cette semaine ?",
  "marketplace.plugin.calendly.prompt.availability": "Quand suis-je libre pour une réunion de 30 minutes jeudi ?",
  "marketplace.plugin.calendly.prompt.link":
    "Donnez-moi le lien de réservation de mon type d’événement d’appel d’introduction.",
  "marketplace.plugin.cartesia.tagline": "Voix et synthèse vocale",
  "marketplace.plugin.cartesia.description":
    "Cartesia permet aux agents de transformer du texte en voix, de transcrire de l’audio, et de lister, cloner et localiser des voix. Chaque utilisateur se connecte à son propre compte Cartesia par le navigateur, et chaque génération utilise des crédits de ce compte.",
  "marketplace.plugin.cartesia.app":
    "Synthèse vocale, transcription et gestion des voix, via le serveur MCP de Cartesia, avec connexion par navigateur.",
  "marketplace.plugin.cartesia.prompt.speech":
    "Lisez ce paragraphe à voix haute avec une voix Cartesia chaleureuse et donnez-moi l’audio.",
  "marketplace.plugin.cartesia.prompt.voices": "Listez les voix Cartesia qui parlent allemand.",
  "marketplace.plugin.cartesia.prompt.transcribe": "Transcrivez ce fichier audio.",
  "marketplace.plugin.circleback.tagline": "Notes et transcriptions de réunions",
  "marketplace.plugin.circleback.description":
    "Circleback permet aux agents de rechercher des réunions, de lire les notes, les transcriptions et les actions à mener, et de consulter les personnes et les entreprises qui y figurent. Chaque utilisateur se connecte à son propre compte Circleback par le navigateur.",
  "marketplace.plugin.circleback.app":
    "Réunions, notes, transcriptions et actions à mener, via le serveur MCP de Circleback, avec connexion par navigateur.",
  "marketplace.plugin.circleback.prompt.lastMeeting": "Résumez ma dernière réunion avec Acme et ses actions à mener.",
  "marketplace.plugin.circleback.prompt.mentions":
    "Trouvez où il a été question de tarifs dans les transcriptions des réunions de ce mois-ci.",
  "marketplace.plugin.circleback.prompt.openItems":
    "Quelles actions à mener qui me sont assignées sont encore ouvertes ?",
  "marketplace.plugin.clarify.tagline": "Données et signaux industriels",
  "marketplace.plugin.clarify.description":
    "Clarify permet aux agents de lire les signaux, les séries temporelles et les événements des données industrielles de l’organisation Clarify connectée. Chaque utilisateur se connecte à son propre compte Clarify par le navigateur.",
  "marketplace.plugin.clarify.app":
    "Signaux industriels, séries temporelles et événements, via le serveur MCP de Clarify, avec connexion par navigateur.",
  "marketplace.plugin.clarify.prompt.trend":
    "Comment les signaux de température de ce site ont-ils évolué ces 24 dernières heures ?",
  "marketplace.plugin.clarify.prompt.anomalies": "Quels signaux sont sortis de leur plage normale cette semaine ?",
  "marketplace.plugin.clarify.prompt.find": "Trouvez les signaux qui mesurent la pression des pompes.",
  "marketplace.plugin.clerk.tagline": "Authentification et utilisateurs",
  "marketplace.plugin.clerk.description":
    "Clerk permet aux agents de créer et de configurer des applications Clerk, de consulter les réglages d’authentification, de gérer les utilisateurs et de vérifier les enregistrements DNS des instances de production. Chaque utilisateur se connecte à son propre compte Clerk par le navigateur.",
  "marketplace.plugin.clerk.app":
    "Applications, réglages d’authentification et utilisateurs, via le serveur MCP de Clerk, avec connexion par navigateur.",
  "marketplace.plugin.clerk.prompt.apps": "Listez mes applications Clerk et leurs instances.",
  "marketplace.plugin.clerk.prompt.signups": "Qui s’est inscrit sur mon instance de développement cette semaine ?",
  "marketplace.plugin.clerk.prompt.dns": "Quels enregistrements DNS manquent encore à mon instance de production ?",
  "marketplace.plugin.clickhouse.tagline": "Requêtes en lecture seule sur ClickHouse Cloud",
  "marketplace.plugin.clickhouse.description":
    "ClickHouse Cloud permet aux agents de lister les services, les bases de données et les tables, d’exécuter des requêtes SELECT en lecture seule, et de lire les sauvegardes, les ClickPipes et les coûts. Chaque utilisateur se connecte à son propre compte ClickHouse Cloud par le navigateur, et le serveur MCP distant doit être activé pour chaque service.",
  "marketplace.plugin.clickhouse.app":
    "Services, schémas, requêtes en lecture seule et coûts, via le serveur MCP de ClickHouse Cloud, avec connexion par navigateur.",
  "marketplace.plugin.clickhouse.prompt.tables":
    "Quelles tables se trouvent dans la base analytics de mon service de production ?",
  "marketplace.plugin.clickhouse.prompt.query":
    "Combien d’événements par jour avons-nous stockés la semaine dernière ?",
  "marketplace.plugin.clickhouse.prompt.cost":
    "Combien mon organisation ClickHouse Cloud a-t-elle coûté le mois dernier ?",
  "marketplace.plugin.close.tagline": "CRM commercial",
  "marketplace.plugin.close.description":
    "Close permet aux agents de rechercher des prospects, des contacts et des opportunités, de lire l’historique d’activité, et d’enregistrer des notes et des tâches. Chaque utilisateur se connecte à son propre compte Close par le navigateur, et choisit les périmètres d’accès à la connexion.",
  "marketplace.plugin.close.app":
    "Prospects, contacts, opportunités et activités, via le serveur MCP de Close, avec connexion par navigateur.",
  "marketplace.plugin.close.prompt.stale":
    "Quelles opportunités ouvertes n’ont eu aucune activité ces deux dernières semaines ?",
  "marketplace.plugin.close.prompt.lead": "Résumez l’historique du prospect Acme.",
  "marketplace.plugin.close.prompt.note":
    "Enregistrez une note sur ce prospect avec les points de l’appel d’aujourd’hui.",
  "marketplace.plugin.cloudinary.tagline": "Ressources d’images et de vidéos",
  "marketplace.plugin.cloudinary.description":
    "Cloudinary permet aux agents de rechercher, d’importer, de taguer et d’organiser des images, des vidéos et des fichiers, et de créer des URL de transformation. Chaque utilisateur se connecte à son propre compte Cloudinary par le navigateur.",
  "marketplace.plugin.cloudinary.app":
    "Recherche, import, étiquetage et dossiers de ressources, via le serveur MCP de Cloudinary, avec connexion par navigateur.",
  "marketplace.plugin.cloudinary.prompt.find":
    "Trouvez les images de produits taguées summer dans mon compte Cloudinary.",
  "marketplace.plugin.cloudinary.prompt.upload": "Importez cette image dans le dossier marketing.",
  "marketplace.plugin.cloudinary.prompt.resize":
    "Donnez-moi une URL de cette image redimensionnée à 800 pixels de large.",
  "marketplace.plugin.coda.tagline": "Docs, pages et tables",
  "marketplace.plugin.coda.description":
    "Coda permet aux agents de lire et d’écrire des docs, des pages et des tables dans l’espace de travail du compte connecté. Chaque utilisateur se connecte à son propre compte Coda par le navigateur.",
  "marketplace.plugin.coda.app": "Docs, pages et tables, via le serveur MCP de Coda, avec connexion par navigateur.",
  "marketplace.plugin.coda.prompt.summary": "Résumez le doc du plan de projet dans Coda.",
  "marketplace.plugin.coda.prompt.table": "Quelles lignes de la table de suivi du lancement sont encore ouvertes ?",
  "marketplace.plugin.coda.prompt.page":
    "Rédigez une nouvelle page dans ce doc avec les notes de la réunion d’aujourd’hui.",
  "marketplace.plugin.coingecko.tagline": "Données de marché crypto",
  "marketplace.plugin.coingecko.description":
    "CoinGecko permet aux agents de lire les prix crypto actuels et historiques, la capitalisation boursière, le volume d’échanges et les données de jetons depuis l’API CoinGecko. Le serveur public ne demande ni compte ni clé.",
  "marketplace.plugin.coingecko.app":
    "Prix crypto et données de marché, via le serveur MCP de CoinGecko, sans connexion.",
  "marketplace.plugin.coingecko.prompt.price": "Quels sont les prix actuels du Bitcoin et de l’Ethereum en EUR ?",
  "marketplace.plugin.coingecko.prompt.topMovers":
    "Laquelle des 100 premières cryptomonnaies a le plus bougé ces 24 dernières heures ?",
  "marketplace.plugin.coingecko.prompt.history":
    "Montrez le cours de clôture quotidien de Solana sur les 30 derniers jours.",
  "marketplace.plugin.coinmarketcap.tagline": "Données de marché et actualités crypto",
  "marketplace.plugin.coinmarketcap.description":
    "CoinMarketCap permet aux agents de lire les prix crypto, les données de marché, les indicateurs techniques, les métriques on-chain, le sentiment du marché et les actualités crypto de CoinMarketCap. Chaque utilisateur se connecte à son propre compte CoinMarketCap par le navigateur, ou se connecte avec une clé API. Un compte gratuit inclut des crédits mensuels. Les outils ne font que lire des données : ils ne peuvent pas échanger ni déplacer des fonds.",
  "marketplace.plugin.coinmarketcap.app":
    "Prix crypto, données de marché, indicateurs et actualités, via le serveur MCP de CoinMarketCap, avec connexion par navigateur ou une clé API.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "Quels sont les prix actuels du Bitcoin et de l’Ethereum, et comment ont-ils évolué ces 7 derniers jours ?",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "Donnez-moi une vue d’ensemble du marché : capitalisation totale, dominance du Bitcoin et indice Fear and Greed.",
  "marketplace.plugin.coinmarketcap.prompt.rsi":
    "Montrez le RSI à 14 jours et le MACD de Solana, et dites-moi ce qu’ils suggèrent.",
  "marketplace.plugin.convex.tagline": "Aide à la mise en place d’une application Convex",
  "marketplace.plugin.convex.description":
    "Convex donne aux agents le guide Convex pour démarrer une nouvelle application ou ajouter Convex à un projet existant, ainsi que des conseils sur les index, la pagination et le passage à l’échelle. Ces outils de conseil ne demandent ni compte ni clé.",
  "marketplace.plugin.convex.app":
    "Conseils de mise en place et de passage à l’échelle de Convex, via le serveur MCP de Convex, sans connexion.",
  "marketplace.plugin.convex.prompt.newApp":
    "Démarrez une nouvelle application Convex pour une liste de tâches partagée avec connexion.",
  "marketplace.plugin.convex.prompt.addConvex": "Ajoutez Convex comme backend de ce projet React existant.",
  "marketplace.plugin.convex.prompt.scaling":
    "Comment indexer et paginer une table de messages qui va atteindre des millions de lignes ?",
  "marketplace.plugin.craft.tagline": "Notes, docs et tâches",
  "marketplace.plugin.craft.description":
    "Craft permet aux agents de lire, de rechercher et de mettre à jour des documents et des tâches dans l’espace Craft que l’utilisateur approuve. Chaque utilisateur se connecte à son propre compte Craft par le navigateur.",
  "marketplace.plugin.craft.app":
    "Documents, recherche et tâches, via le serveur MCP de Craft, avec connexion par navigateur.",
  "marketplace.plugin.craft.prompt.search": "Trouvez mes notes Craft sur la feuille de route du T3.",
  "marketplace.plugin.craft.prompt.summary": "Résumez les notes quotidiennes de cette semaine.",
  "marketplace.plugin.craft.prompt.tasks": "Ajoutez ces actions à mener comme tâches dans Craft.",
  "marketplace.plugin.crustdata.tagline": "Données sur les entreprises et les personnes",
  "marketplace.plugin.crustdata.description":
    "Crustdata permet aux agents de rechercher et d’enrichir des entreprises et des personnes, de rechercher des offres d’emploi et de suivre des posts sociaux. Chaque utilisateur se connecte à son propre compte Crustdata par le navigateur, et chaque requête utilise des crédits de ce compte.",
  "marketplace.plugin.crustdata.app":
    "Recherche et enrichissement d’entreprises et de personnes, emplois et posts, via le serveur MCP de Crustdata, avec connexion par navigateur.",
  "marketplace.plugin.crustdata.prompt.companies":
    "Trouvez des entreprises fintech de série A à Berlin avec 50 à 200 employés.",
  "marketplace.plugin.crustdata.prompt.profile":
    "Donnez-moi un profil de cette entreprise : effectifs, financement et recrutements récents.",
  "marketplace.plugin.crustdata.prompt.jobs":
    "Pour quels postes d’ingénierie cette entreprise recrute-t-elle en ce moment ?",
  "marketplace.plugin.customerio.tagline": "Données de messagerie client",
  "marketplace.plugin.customerio.description":
    "Customer.io permet aux agents de lire les personnes, les segments, les campagnes, les diffusions et les métriques de messages dans les espaces de travail que l’utilisateur choisit. Chaque utilisateur se connecte à son propre compte Customer.io par le navigateur, et un administrateur doit d’abord activer MCP pour le compte.",
  "marketplace.plugin.customerio.app":
    "Personnes, segments, campagnes et métriques de messages, via le serveur MCP de Customer.io, avec connexion par navigateur.",
  "marketplace.plugin.customerio.prompt.campaigns":
    "Comment mes campagnes Customer.io actives ont-elles performé le mois dernier ?",
  "marketplace.plugin.customerio.prompt.segment":
    "Combien de personnes y a-t-il dans le segment des utilisateurs d’essai ?",
  "marketplace.plugin.customerio.prompt.person": "Montrez le profil et les messages récents de ce client.",
  "marketplace.plugin.dart.tagline": "Tâches et docs de projet",
  "marketplace.plugin.dart.description":
    "Dart permet aux agents de lire, de créer et de mettre à jour des tâches, des projets et des docs dans l’espace de travail du compte connecté. Chaque utilisateur se connecte à son propre compte Dart par le navigateur.",
  "marketplace.plugin.dart.app": "Tâches, projets et docs, via le serveur MCP de Dart, avec connexion par navigateur.",
  "marketplace.plugin.dart.prompt.mine": "Quelles tâches Dart me sont assignées cette semaine ?",
  "marketplace.plugin.dart.prompt.create": "Créez des tâches Dart pour chaque étape de ce plan.",
  "marketplace.plugin.dart.prompt.doc": "Résumez le doc du brief de projet dans Dart.",
  "marketplace.plugin.datadog.tagline": "Supervision, logs et traces",
  "marketplace.plugin.datadog.description":
    "Datadog permet aux agents de rechercher des logs, des métriques, des traces, des moniteurs, des tableaux de bord et des incidents dans l’organisation du compte connecté. Chaque utilisateur se connecte à son propre compte Datadog sur le site US1 par le navigateur.",
  "marketplace.plugin.datadog.app":
    "Logs, métriques, traces, moniteurs et incidents, via le serveur MCP de Datadog, avec connexion par navigateur.",
  "marketplace.plugin.datadog.prompt.errors": "Quels services ont eu le plus d’erreurs durant la dernière heure ?",
  "marketplace.plugin.datadog.prompt.monitor": "Pourquoi le moniteur de latence du paiement envoie-t-il une alerte ?",
  "marketplace.plugin.datadog.prompt.incident": "Résumez les incidents ouverts et leur état.",
  "marketplace.plugin.datadogEu.tagline": "Supervision, logs et traces",
  "marketplace.plugin.datadogEu.description":
    "Datadog EU permet aux agents de rechercher des logs, des métriques, des traces, des moniteurs, des tableaux de bord et des incidents dans l’organisation du compte connecté. Chaque utilisateur se connecte à son propre compte Datadog sur le site EU (datadoghq.eu) par le navigateur.",
  "marketplace.plugin.datadogEu.app":
    "Logs, métriques, traces, moniteurs et incidents, via le serveur MCP EU de Datadog, avec connexion par navigateur.",
  "marketplace.plugin.datadogEu.prompt.errors": "Quels services ont eu le plus d’erreurs durant la dernière heure ?",
  "marketplace.plugin.datadogEu.prompt.monitor": "Pourquoi le moniteur de latence du paiement envoie-t-il une alerte ?",
  "marketplace.plugin.datadogEu.prompt.incident": "Résumez les incidents ouverts et leur état.",
  "marketplace.plugin.dataforseo.tagline": "Données SEO et de recherche",
  "marketplace.plugin.dataforseo.description":
    "DataForSEO permet aux agents de lire les résultats de recherche, les volumes de mots-clés, les backlinks, les classements et les données on-page. Chaque utilisateur se connecte à son propre compte DataForSEO par le navigateur, et chaque requête est payée sur le solde de ce compte.",
  "marketplace.plugin.dataforseo.app":
    "Résultats de recherche, mots-clés, backlinks et classements, via le serveur MCP de DataForSEO, avec connexion par navigateur.",
  "marketplace.plugin.dataforseo.prompt.keywords":
    "Quel est le volume de recherche mensuel de ces mots-clés aux États-Unis ?",
  "marketplace.plugin.dataforseo.prompt.serp": "Qui est dans les dix premiers résultats de Google pour cette requête ?",
  "marketplace.plugin.dataforseo.prompt.backlinks": "Résumez le profil de backlinks de ce domaine.",
  "marketplace.plugin.dealroom.tagline": "Données sur les startups et les investisseurs",
  "marketplace.plugin.dealroom.description":
    "Dealroom permet aux agents de rechercher des entreprises, des investisseurs, des levées de fonds et des fondateurs, et d’analyser les investisseurs et les co-investisseurs. Chaque utilisateur se connecte à son propre compte Dealroom par le navigateur, et l’accès MCP demande un siège Dealroom Premium.",
  "marketplace.plugin.dealroom.app":
    "Entreprises, investisseurs, levées de fonds et fondateurs, via le serveur MCP de Dealroom, avec connexion par navigateur.",
  "marketplace.plugin.dealroom.prompt.rounds":
    "Quelles startups de la climate tech en Europe ont levé une série A ce trimestre ?",
  "marketplace.plugin.dealroom.prompt.investor":
    "Dans quelles entreprises cet investisseur a-t-il investi ces deux dernières années ?",
  "marketplace.plugin.dealroom.prompt.company":
    "Donnez-moi un profil de cette startup : financement, investisseurs et effectifs.",
  "marketplace.plugin.deepledger.tagline": "Comptabilité pour QuickBooks et Xero",
  "marketplace.plugin.deepledger.description":
    "DeepLedger permet aux agents de lire et d’enregistrer des transactions, des rapports, des créances et des dettes dans QuickBooks Online, Xero et Bill.com, et d’aider au rapprochement et à la clôture de fin de mois. Chaque utilisateur se connecte à son propre compte DeepLedger par le navigateur.",
  "marketplace.plugin.deepledger.app":
    "Comptabilité, rapports et clôture de fin de mois, via le serveur MCP de DeepLedger, avec connexion par navigateur.",
  "marketplace.plugin.deepledger.prompt.pnl": "Montrez le compte de résultat du mois dernier.",
  "marketplace.plugin.deepledger.prompt.uncategorized":
    "Quelles transactions bancaires ne sont pas encore catégorisées ?",
  "marketplace.plugin.deepledger.prompt.receivables": "Quelles factures sont en retard de plus de 30 jours ?",
  "marketplace.plugin.deepwiki.tagline": "Docs des dépôts GitHub publics",
  "marketplace.plugin.deepwiki.description":
    "DeepWiki permet aux agents de lire la documentation générée des dépôts GitHub publics et de poser des questions sur leur code. Il ne demande ni compte ni clé.",
  "marketplace.plugin.deepwiki.app":
    "Documentation de dépôts et questions sur le code, via le serveur MCP de DeepWiki, sans connexion.",
  "marketplace.plugin.deepwiki.prompt.architecture": "Expliquez l’architecture du dépôt facebook/react.",
  "marketplace.plugin.deepwiki.prompt.whereDefined": "Dans vercel/next.js, où le cache du routeur est-il implémenté ?",
  "marketplace.plugin.deepwiki.prompt.topics": "Listez les sujets de documentation du dépôt tokio-rs/tokio.",
  "marketplace.plugin.dida365.tagline": "Tâches et listes",
  "marketplace.plugin.dida365.description":
    "DIDA (滴答清单) permet aux agents de lire, d’ajouter et de mettre à jour des tâches et des listes. Chaque utilisateur se connecte à son propre compte DIDA par le navigateur.",
  "marketplace.plugin.dida365.app": "Tâches et listes, via le serveur MCP de DIDA, avec connexion par navigateur.",
  "marketplace.plugin.dida365.prompt.today": "Quelles tâches DIDA arrivent à échéance aujourd’hui ?",
  "marketplace.plugin.dida365.prompt.capture": "Ajoutez ces actions à mener à ma boîte de réception DIDA.",
  "marketplace.plugin.dida365.prompt.week": "Quelles tâches DIDA ai-je terminées la semaine dernière ?",
  "marketplace.plugin.digitalocean.tagline": "Ressources cloud et applications",
  "marketplace.plugin.digitalocean.description":
    "DigitalOcean permet aux agents de trouver et d’exécuter des outils pour App Platform, les Droplets, les bases de données, Kubernetes, Spaces et le réseau, via une seule adresse de routeur. Chaque utilisateur se connecte à son propre compte DigitalOcean par le navigateur.",
  "marketplace.plugin.digitalocean.app":
    "Applications, Droplets, bases de données et autres ressources cloud, via le serveur MCP de DigitalOcean, avec connexion par navigateur.",
  "marketplace.plugin.digitalocean.prompt.droplets": "Listez mes Droplets avec leurs régions et leurs tailles.",
  "marketplace.plugin.digitalocean.prompt.deploy":
    "Pourquoi le dernier déploiement de mon application App Platform a-t-il échoué ?",
  "marketplace.plugin.digitalocean.prompt.databases":
    "Quelles bases de données gérées ai-je, et quelle offre utilise chacune ?",
  "marketplace.plugin.dropbox.tagline": "Fichiers et dossiers",
  "marketplace.plugin.dropbox.description":
    "Dropbox permet aux agents de lister, de rechercher, de lire et d’importer des fichiers et des dossiers, et de créer des liens de partage. Chaque utilisateur se connecte à son propre compte Dropbox par le navigateur.",
  "marketplace.plugin.dropbox.app":
    "Recherche, lecture, import et partage de fichiers, via le serveur MCP de Dropbox, avec connexion par navigateur.",
  "marketplace.plugin.dropbox.prompt.find": "Trouvez la dernière version du rapport du T3 dans mon Dropbox.",
  "marketplace.plugin.dropbox.prompt.summary": "Résumez les PDF de mon dossier Contracts.",
  "marketplace.plugin.dropbox.prompt.save": "Enregistrez ce brouillon dans mon dossier Drafts de Dropbox.",
  "marketplace.plugin.eden.tagline": "Contenus et posts de créateurs",
  "marketplace.plugin.eden.description":
    "Eden permet aux agents de rechercher des posts sociaux, de lire des statistiques multiplateformes, et de rédiger et de planifier des posts, qui attendent l’approbation de l’utilisateur. Chaque utilisateur se connecte à son propre compte Eden par le navigateur.",
  "marketplace.plugin.eden.app":
    "Recherche de posts, statistiques, brouillons et planification, via le serveur MCP d’Eden, avec connexion par navigateur.",
  "marketplace.plugin.eden.prompt.trends": "Quels posts de ma niche ont le mieux marché cette semaine ?",
  "marketplace.plugin.eden.prompt.analytics":
    "Comment mes posts ont-ils performé sur les différentes plateformes le mois dernier ?",
  "marketplace.plugin.eden.prompt.draft":
    "Rédigez trois idées de posts à partir de cet article et enregistrez-les dans Eden.",
  "marketplace.plugin.era.tagline": "Finances personnelles",
  "marketplace.plugin.era.description":
    "Era permet aux agents de lire les comptes, les transactions et les analyses des comptes bancaires que l’utilisateur connecte à Era. Chaque utilisateur se connecte à son propre compte Era par le navigateur.",
  "marketplace.plugin.era.app":
    "Comptes, transactions et analyses, via le serveur MCP d’Era, avec connexion par navigateur.",
  "marketplace.plugin.era.prompt.spending": "Combien ai-je dépensé au restaurant le mois dernier ?",
  "marketplace.plugin.era.prompt.subscriptions": "Quels abonnements récurrents est-ce que je paie ?",
  "marketplace.plugin.era.prompt.balances": "Résumez les soldes de mes comptes.",
  "marketplace.plugin.etoro.tagline": "Portefeuille et données de marché",
  "marketplace.plugin.etoro.description":
    "eToro permet aux agents de lire le portefeuille, les positions et les données de marché de l’utilisateur via l’API publique d’eToro, et de consulter les routes de l’API. Chaque utilisateur se connecte à son propre compte eToro par le navigateur, et le serveur peut aussi appeler des routes de l’API qui modifient le compte, comme les ordres.",
  "marketplace.plugin.etoro.app":
    "Portefeuille, positions et routes de l’API publique, via le serveur MCP d’eToro, avec connexion par navigateur.",
  "marketplace.plugin.etoro.prompt.portfolio": "Résumez mon portefeuille eToro et son évolution aujourd’hui.",
  "marketplace.plugin.etoro.prompt.copied": "Quels traders est-ce que je copie, et comment se portent-ils ?",
  "marketplace.plugin.etoro.prompt.routes": "Quelles routes de l’API publique eToro renvoient des données de marché ?",
  "marketplace.plugin.evernote.tagline": "Notes et carnets",
  "marketplace.plugin.evernote.description":
    "Evernote permet aux agents de lire, de rechercher et de créer des notes. Chaque utilisateur se connecte à son propre compte Evernote par le navigateur.",
  "marketplace.plugin.evernote.app":
    "Recherche, lecture et création de notes, via le serveur MCP d’Evernote, avec connexion par navigateur.",
  "marketplace.plugin.evernote.prompt.search": "Trouvez mes notes Evernote sur la rénovation de la cuisine.",
  "marketplace.plugin.evernote.prompt.summary": "Résumez les notes que j’ai enregistrées la semaine dernière.",
  "marketplace.plugin.evernote.prompt.create": "Créez une note Evernote avec ces notes de réunion.",
  "marketplace.plugin.exa.tagline": "Recherche web pour les agents",
  "marketplace.plugin.exa.description":
    "Exa permet aux agents de rechercher sur le web et de lire des pages sous forme de texte propre. Il ne demande ni compte ni clé.",
  "marketplace.plugin.exa.app": "Recherche web et lecture de pages, via le serveur MCP d’Exa, sans connexion.",
  "marketplace.plugin.exa.prompt.findPapers":
    "Trouvez des articles récents sur l’évaluation de la génération augmentée par récupération.",
  "marketplace.plugin.exa.prompt.companyResearch":
    "Trouvez les pages de la documentation officielle de l’API Stripe Billing.",
  "marketplace.plugin.exa.prompt.readPage": "Lisez cet article de blog et listez ses points clés.",
  "marketplace.plugin.excalidraw.tagline": "Schémas dessinés à la main",
  "marketplace.plugin.excalidraw.description":
    "Excalidraw permet aux agents de dessiner des schémas au style dessiné à la main dans la discussion et de les exporter vers excalidraw.com sous forme de lien partageable. Il ne demande ni compte ni clé.",
  "marketplace.plugin.excalidraw.app": "Dessin et export de schémas, via le serveur MCP d’Excalidraw, sans connexion.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "Dessinez un schéma d’une application web avec un répartiteur de charge, deux serveurs d’API et une base de données.",
  "marketplace.plugin.excalidraw.prompt.flow":
    "Esquissez le parcours d’inscription, de la page d’accueil à la première connexion.",
  "marketplace.plugin.excalidraw.prompt.export": "Exportez ce schéma vers Excalidraw et donnez-moi le lien.",
  "marketplace.plugin.extend.tagline": "Cartes virtuelles et dépenses",
  "marketplace.plugin.extend.description":
    "Extend permet aux agents de consulter les cartes virtuelles, les transactions par carte et les justificatifs dans le compte Extend connecté. Chaque utilisateur se connecte à son propre compte Extend par le navigateur.",
  "marketplace.plugin.extend.app":
    "Consultation des cartes virtuelles, des transactions et des justificatifs, via le serveur MCP d’Extend, avec connexion par navigateur.",
  "marketplace.plugin.extend.prompt.cardSpend": "Quelles cartes virtuelles ont le plus dépensé ce mois-ci ?",
  "marketplace.plugin.extend.prompt.missingReceipts":
    "Listez les transactions de la semaine dernière qui n’ont pas de justificatif.",
  "marketplace.plugin.extend.prompt.cardSummary":
    "Résumez les plafonds et le solde restant de mes cartes virtuelles actives.",
  "marketplace.plugin.fal.tagline": "Modèles de médias génératifs",
  "marketplace.plugin.fal.description":
    "fal permet aux agents de trouver des modèles de génération d’images, de vidéos et d’audio et de les exécuter avec le compte fal connecté. Chaque utilisateur se connecte à son propre compte fal par le navigateur.",
  "marketplace.plugin.fal.app":
    "Recherche de modèles et génération d’images, de vidéos et d’audio, via le serveur MCP de fal, avec connexion par navigateur.",
  "marketplace.plugin.fal.prompt.findModel":
    "Quels modèles fal peuvent transformer une photo de produit en courte vidéo ?",
  "marketplace.plugin.fal.prompt.generateImage":
    "Générez une image carrée d’un phare à l’aube dans un style d’illustration à plat.",
  "marketplace.plugin.fal.prompt.modelInputs":
    "Quelles entrées et quelles options le modèle d’image FLUX accepte-t-il sur fal ?",
  "marketplace.plugin.fanvue.tagline": "Analyses du compte de créateur",
  "marketplace.plugin.fanvue.description":
    "Fanvue permet aux agents de lire les revenus, les abonnés, les messages et les posts du compte de créateur Fanvue connecté. Chaque utilisateur se connecte à son propre compte Fanvue par le navigateur.",
  "marketplace.plugin.fanvue.app":
    "Accès aux revenus, aux abonnés, aux messages et aux posts, via le serveur MCP de Fanvue, avec connexion par navigateur.",
  "marketplace.plugin.fanvue.prompt.earnings":
    "Comment mes revenus de ce mois-ci se comparent-ils à ceux du mois dernier ?",
  "marketplace.plugin.fanvue.prompt.unread": "Quels messages d’abonnés attendent encore une réponse ?",
  "marketplace.plugin.fanvue.prompt.draftPost":
    "Rédigez une légende pour un post qui annonce mon nouveau programme hebdomadaire.",
  "marketplace.plugin.fastmail.tagline": "E-mail, calendrier et contacts",
  "marketplace.plugin.fastmail.description":
    "Fastmail permet aux agents de rechercher et de lire des e-mails, de consulter les calendriers et de rechercher des contacts dans le compte Fastmail connecté. Chaque utilisateur se connecte par le navigateur et choisit les accès à donner, y compris l’envoi.",
  "marketplace.plugin.fastmail.app":
    "Accès à l’e-mail, au calendrier et aux contacts, via le serveur MCP de Fastmail, avec connexion par navigateur.",
  "marketplace.plugin.fastmail.prompt.inboxSummary":
    "Résumez les e-mails non lus de ma boîte de réception d’aujourd’hui.",
  "marketplace.plugin.fastmail.prompt.calendar": "Qu’y a-t-il dans mon calendrier pour demain ?",
  "marketplace.plugin.fastmail.prompt.draftReply": "Rédigez une réponse au dernier e-mail de mon propriétaire.",
  "marketplace.plugin.fathom.tagline": "Notes et transcriptions de réunions",
  "marketplace.plugin.fathom.description":
    "Fathom permet aux agents de rechercher des réunions enregistrées et de lire leurs résumés, leurs transcriptions et leurs actions à mener dans le compte Fathom connecté. Chaque utilisateur se connecte à son propre compte Fathom par le navigateur.",
  "marketplace.plugin.fathom.app":
    "Recherche de réunions, résumés, transcriptions et actions à mener, via le serveur MCP de Fathom, avec connexion par navigateur.",
  "marketplace.plugin.fathom.prompt.lastCall": "Résumez mon dernier appel client et listez les actions à mener.",
  "marketplace.plugin.fathom.prompt.searchMeetings":
    "Trouvez les réunions de ce mois-ci où il a été question de tarifs.",
  "marketplace.plugin.fathom.prompt.followUp": "Rédigez un e-mail de suivi de la réunion d’hier avec l’équipe design.",
  "marketplace.plugin.feishu.tagline": "Docs, messages et groupes",
  "marketplace.plugin.feishu.description":
    "Feishu permet aux agents de lire et de modifier des documents cloud, et de lire des messages et des groupes dans le compte Feishu connecté. Chaque utilisateur se connecte à son propre compte Feishu par le navigateur.",
  "marketplace.plugin.feishu.app":
    "Accès aux documents cloud, aux messages et aux groupes, via le serveur MCP de Feishu, avec connexion par navigateur.",
  "marketplace.plugin.feishu.prompt.docSummary": "Résumez le document Feishu sur le plan de lancement du T3.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "De quoi le groupe du projet a-t-il discuté aujourd’hui ?",
  "marketplace.plugin.feishu.prompt.draftDoc":
    "Rédigez un document Feishu avec l’ordre du jour de la réunion d’équipe de la semaine prochaine.",
  "marketplace.plugin.fellow.tagline": "Notes de réunion et actions",
  "marketplace.plugin.fellow.description":
    "Fellow permet aux agents de rechercher des réunions et de lire leurs résumés, leurs transcriptions et leurs actions à mener dans l’espace de travail Fellow connecté. Un administrateur de l’espace de travail doit activer le serveur MCP, et chaque utilisateur se connecte par le navigateur.",
  "marketplace.plugin.fellow.app":
    "Résumés de réunions, transcriptions et actions à mener, via le serveur MCP de Fellow, avec connexion par navigateur.",
  "marketplace.plugin.fellow.prompt.openActions":
    "Quelles actions à mener de mes réunions de cette semaine sont encore ouvertes ?",
  "marketplace.plugin.fellow.prompt.meetingSummary": "Résumez la dernière réunion de revue produit.",
  "marketplace.plugin.fellow.prompt.prep":
    "Préparez des points de discussion pour mon prochain tête-à-tête à partir de nos réunions passées.",
  "marketplace.plugin.fireflies.tagline": "Transcriptions et recherche de réunions",
  "marketplace.plugin.fireflies.description":
    "Fireflies.ai permet aux agents de rechercher dans les transcriptions de réunions et de lire les résumés et les actions à mener dans le compte Fireflies connecté. Chaque utilisateur se connecte à son propre compte Fireflies par le navigateur.",
  "marketplace.plugin.fireflies.app":
    "Recherche dans les transcriptions, résumés et actions à mener, via le serveur MCP de Fireflies.ai, avec connexion par navigateur.",
  "marketplace.plugin.fireflies.prompt.recentMeetings":
    "Listez mes réunions de cette semaine avec un résumé d’une ligne pour chacune.",
  "marketplace.plugin.fireflies.prompt.searchTopic":
    "Trouvez ce qui a été dit sur la date de renouvellement dans mes appels avec Acme.",
  "marketplace.plugin.fireflies.prompt.actionItems":
    "Rassemblez les actions à mener qui me sont assignées dans les réunions d’hier.",
  "marketplace.plugin.floot.tagline": "Créer et modifier des applications web",
  "marketplace.plugin.floot.description":
    "Floot permet aux agents de créer, de modifier, d’exécuter et de publier des applications Floot dans le compte Floot connecté. Chaque utilisateur se connecte à son propre compte Floot par le navigateur.",
  "marketplace.plugin.floot.app":
    "Création, modifications, exécutions et publication d’applications, via le serveur MCP de Floot, avec connexion par navigateur.",
  "marketplace.plugin.floot.prompt.newApp":
    "Créez une application Floot qui suit les objectifs hebdomadaires de mon équipe.",
  "marketplace.plugin.floot.prompt.listApps":
    "Listez mes applications Floot et la date de la dernière modification de chacune.",
  "marketplace.plugin.floot.prompt.editApp": "Ajoutez un bouton de mode sombre à mon application de suivi d’habitudes.",
  "marketplace.plugin.folk.tagline": "CRM relationnel",
  "marketplace.plugin.folk.description":
    "folk permet aux agents de rechercher et de mettre à jour des personnes, des entreprises, des notes et des affaires dans l’espace de travail folk connecté. Chaque utilisateur se connecte à son propre compte folk par le navigateur.",
  "marketplace.plugin.folk.app":
    "Accès aux personnes, aux entreprises, aux notes et aux affaires, via le serveur MCP de folk, avec connexion par navigateur.",
  "marketplace.plugin.folk.prompt.findContact":
    "Trouvez les personnes d’Acme dans mon espace de travail folk et la date de ma dernière conversation avec elles.",
  "marketplace.plugin.folk.prompt.addNote":
    "Ajoutez une note au profil folk de Jane Doe sur l’appel d’introduction d’aujourd’hui.",
  "marketplace.plugin.folk.prompt.staleDeals": "Quelles affaires n’ont eu aucune activité depuis plus de 30 jours ?",
  "marketplace.plugin.freee.tagline": "Comptabilité, RH et factures",
  "marketplace.plugin.freee.description":
    "freee permet aux agents de lire et de mettre à jour les données de comptabilité, de factures, de RH et de paie, et de suivi du temps dans le compte freee connecté. Chaque utilisateur se connecte à son propre compte freee par le navigateur.",
  "marketplace.plugin.freee.app":
    "Accès à la comptabilité, aux factures, aux RH et au suivi du temps, via le serveur MCP de freee, avec connexion par navigateur.",
  "marketplace.plugin.freee.prompt.monthlyPl":
    "Résumez les revenus et les dépenses de ce mois-ci dans la comptabilité freee.",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "Listez les factures dont l’échéance est dépassée.",
  "marketplace.plugin.freee.prompt.draftInvoice": "Rédigez une facture de 10 heures de conseil pour Example Co.",
  "marketplace.plugin.futu.tagline": "Données de marché et portefeuille",
  "marketplace.plugin.futu.description":
    "Futu permet aux agents de lire les cotations boursières, les données de marché et les positions du portefeuille dans le compte Futu connecté. Chaque utilisateur se connecte à son propre compte Futu par le navigateur.",
  "marketplace.plugin.futu.app":
    "Accès aux cotations, aux données de marché et au portefeuille, via le serveur MCP de Futu, avec connexion par navigateur.",
  "marketplace.plugin.futu.prompt.quote":
    "Quelle est la dernière cotation et la fourchette du jour de Tencent (00700) ?",
  "marketplace.plugin.futu.prompt.positions": "Résumez mes positions actuelles et leurs gains et pertes.",
  "marketplace.plugin.futu.prompt.watchlist": "Comparez la performance sur 30 jours des actions de ma liste de suivi.",
  "marketplace.plugin.gitbook.tagline": "Espaces de documentation",
  "marketplace.plugin.gitbook.description":
    "GitBook permet aux agents de rechercher et de lire des pages dans les espaces de documentation de l’organisation GitBook connectée. Chaque utilisateur se connecte à son propre compte GitBook par le navigateur.",
  "marketplace.plugin.gitbook.app":
    "Recherche dans la documentation et accès aux pages, via le serveur MCP de GitBook, avec connexion par navigateur.",
  "marketplace.plugin.gitbook.prompt.searchDocs":
    "Cherchez dans notre documentation GitBook comment les clés d’API sont renouvelées.",
  "marketplace.plugin.gitbook.prompt.outdated":
    "Quelles pages de l’espace de référence de l’API mentionnent les anciens points de terminaison v1 ?",
  "marketplace.plugin.gitbook.prompt.draftPage":
    "Rédigez une page de prise en main à partir de la documentation d’installation existante.",
  "marketplace.plugin.godaddy.tagline": "Recherche de noms de domaine",
  "marketplace.plugin.godaddy.description":
    "GoDaddy permet aux agents de vérifier si des noms de domaine sont disponibles et de suggérer des noms à partir de mots-clés ou d’une description d’activité. Il lit seulement des données de domaine publiques et ne peut ni acheter de domaines ni modifier le DNS. Il ne demande ni compte ni clé.",
  "marketplace.plugin.godaddy.app":
    "Vérification de la disponibilité des domaines et suggestions de noms, via le serveur MCP de GoDaddy, sans connexion.",
  "marketplace.plugin.godaddy.prompt.availability":
    "northwind-bakery.com est-il disponible ? Vérifiez aussi les noms en .com, .co et .shop.",
  "marketplace.plugin.godaddy.prompt.suggest":
    "Suggérez dix noms de domaine courts pour une activité de toilettage canin à domicile.",
  "marketplace.plugin.godaddy.prompt.compare":
    "Lesquels de ces cinq noms sont encore disponibles : brightdesk, deskly, workbay, tasknest, plannr ?",
  "marketplace.plugin.gojiberry.tagline": "Signaux de prospects B2B",
  "marketplace.plugin.gojiberry.description":
    "Gojiberry permet aux agents de lire les signaux de prospects B2B, les données de prospects enrichies et les résultats de campagnes dans le compte Gojiberry connecté. Chaque utilisateur se connecte à son propre compte Gojiberry par le navigateur.",
  "marketplace.plugin.gojiberry.app":
    "Accès aux signaux de prospects, à l’enrichissement et aux campagnes, via le serveur MCP de Gojiberry, avec connexion par navigateur.",
  "marketplace.plugin.gojiberry.prompt.newLeads": "Quels prospects ont montré des signaux d’achat cette semaine ?",
  "marketplace.plugin.gojiberry.prompt.leadProfile": "Résumez ce que Gojiberry sait des prospects d’Acme.",
  "marketplace.plugin.gojiberry.prompt.campaignResults":
    "Comment mes campagnes actives se comportent-elles sur les réponses ?",
  "marketplace.plugin.grafana.tagline": "Tableaux de bord, métriques et logs",
  "marketplace.plugin.grafana.description":
    "Grafana Cloud permet aux agents de rechercher des tableaux de bord, d’interroger les métriques et les logs, et de lire les alertes et les incidents dans la stack Grafana Cloud connectée. L’utilisateur a besoin du rôle Cloud MCP User et se connecte par le navigateur.",
  "marketplace.plugin.grafana.app":
    "Accès aux tableaux de bord, aux métriques, aux logs et aux alertes, via le serveur MCP de Grafana Labs, avec connexion par navigateur.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "Quelles alertes se déclenchent en ce moment, et depuis quand ?",
  "marketplace.plugin.grafana.prompt.errorLogs":
    "Montrez les logs d’erreur du service de paiement durant la dernière heure.",
  "marketplace.plugin.grafana.prompt.findDashboard":
    "Trouvez le tableau de bord de la latence de l’API et résumez les dernières 24 heures.",
  "marketplace.plugin.granola.tagline": "Recherche dans les notes de réunion",
  "marketplace.plugin.granola.description":
    "Granola permet aux agents de rechercher et de lire des notes et des transcriptions de réunions dans le compte Granola connecté. Chaque utilisateur se connecte à son propre compte Granola par le navigateur.",
  "marketplace.plugin.granola.app":
    "Recherche dans les notes et les transcriptions de réunions, via le serveur MCP de Granola, avec connexion par navigateur.",
  "marketplace.plugin.granola.prompt.weekRecap":
    "Faites le récapitulatif de mes réunions de cette semaine et des décisions que nous avons prises.",
  "marketplace.plugin.granola.prompt.findNote":
    "Trouvez mes notes de l’appel où nous avons parlé du plan de recrutement.",
  "marketplace.plugin.granola.prompt.followUp": "Rédigez un e-mail de suivi à partir des notes de ma dernière réunion.",
  "marketplace.plugin.greenhouse.tagline": "Recrutement et candidats",
  "marketplace.plugin.greenhouse.description":
    "Greenhouse permet aux agents de lire les offres, les candidats, les candidatures et les retours d’entretien dans le compte Greenhouse connecté. Chaque utilisateur se connecte à son propre compte Greenhouse par le navigateur.",
  "marketplace.plugin.greenhouse.app":
    "Accès aux offres, aux candidats, aux candidatures et aux retours, via le serveur MCP de Greenhouse, avec connexion par navigateur.",
  "marketplace.plugin.greenhouse.prompt.openJobs":
    "Listez mes offres ouvertes et le nombre de candidats actifs pour chacune.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary":
    "Résumez les retours d’entretien du dernier candidat ingénieur backend.",
  "marketplace.plugin.greenhouse.prompt.stuck":
    "Quelles candidatures sont restées à la même étape plus de deux semaines ?",
  "marketplace.plugin.guru.tagline": "Recherche dans les connaissances de l’entreprise",
  "marketplace.plugin.guru.description":
    "Guru permet aux agents de rechercher dans les connaissances vérifiées de l’entreprise, d’y répondre à des questions et de rédiger de nouvelles fiches dans l’espace de travail Guru connecté. Chaque utilisateur se connecte à son propre compte Guru par le navigateur.",
  "marketplace.plugin.guru.app":
    "Recherche de connaissances, réponses et brouillons de fiches, via le serveur MCP de Guru, avec connexion par navigateur.",
  "marketplace.plugin.guru.prompt.policy": "Quelle est notre politique de frais de déplacement selon Guru ?",
  "marketplace.plugin.guru.prompt.onboarding":
    "Trouvez les fiches Guru qu’un nouvel agent de support doit lire en premier.",
  "marketplace.plugin.guru.prompt.draftCard":
    "Rédigez une fiche Guru qui explique comment réinitialiser le mot de passe d’un client.",
  "marketplace.plugin.harmonic.tagline": "Données sur les entreprises et les investisseurs",
  "marketplace.plugin.harmonic.description":
    "Harmonic permet aux agents de rechercher des entreprises, des personnes et des investisseurs, et de lire leurs données de financement et d’effectifs avec le compte Harmonic connecté. Chaque utilisateur se connecte à son propre compte Harmonic par le navigateur.",
  "marketplace.plugin.harmonic.app":
    "Recherche d’entreprises, de personnes et d’investisseurs, via le serveur MCP d’Harmonic, avec connexion par navigateur.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "Trouvez des startups climatiques en phase d’amorçage en Europe qui ont levé des fonds ces six derniers mois.",
  "marketplace.plugin.harmonic.prompt.companyProfile":
    "Résumez l’historique de financement et la croissance des effectifs d’Acme Robotics.",
  "marketplace.plugin.harmonic.prompt.founders":
    "Qui sont les fondateurs d’Acme Robotics et où ont-ils travaillé avant ?",
  "marketplace.plugin.helium10.tagline": "Recherche pour les vendeurs Amazon",
  "marketplace.plugin.helium10.description":
    "Helium 10 permet aux agents de rechercher des produits et des mots-clés Amazon et de lire les données de vendeur avec le compte Helium 10 connecté. Chaque utilisateur se connecte à son propre compte Helium 10 par le navigateur.",
  "marketplace.plugin.helium10.app":
    "Accès aux données de produits, de mots-clés et de vendeurs, via le serveur MCP de Helium 10, avec connexion par navigateur.",
  "marketplace.plugin.helium10.prompt.keywords":
    "Trouvez des mots-clés à fort volume pour une gourde en acier inoxydable sur Amazon US.",
  "marketplace.plugin.helium10.prompt.productResearch":
    "Comparez les 10 meilleures annonces de tapis de yoga selon les ventes et les avis.",
  "marketplace.plugin.helium10.prompt.listingDraft":
    "Rédigez un titre de produit et cinq puces pour ma planche à découper en bambou.",
  "marketplace.plugin.helpscout.tagline": "Conversations de support et rapports",
  "marketplace.plugin.helpscout.description":
    "Help Scout permet aux agents de rechercher des conversations de support, d’extraire des rapports et de rechercher des articles Docs dans le compte Help Scout connecté. L’accès est en lecture seule, et chaque utilisateur se connecte par le navigateur.",
  "marketplace.plugin.helpscout.app":
    "Recherche de conversations, rapports et recherche dans Docs, via le serveur MCP de Help Scout, avec connexion par navigateur.",
  "marketplace.plugin.helpscout.prompt.topIssues":
    "Quels ont été les problèmes clients les plus courants cette semaine ?",
  "marketplace.plugin.helpscout.prompt.report": "Extrayez le rapport des temps de réponse du mois dernier.",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "Trouvez les conversations où des clients ont posé des questions sur les remboursements des abonnements annuels.",
  "marketplace.plugin.hevy.tagline": "Journal d’entraînement",
  "marketplace.plugin.hevy.description":
    "Hevy permet aux agents de lire vos entraînements, vos routines, l’historique de vos exercices et vos mesures corporelles. Les agents peuvent aussi enregistrer ou modifier des entraînements, des routines et des mesures, et ajouter des exercices personnalisés et des dossiers de routines. Un serveur MCP communautaire s’exécute sur l’ordinateur qui fait tourner OpenBot, avec la clé API de votre compte Hevy. La clé API demande Hevy Pro. Les agents ne peuvent pas supprimer de données dans Hevy.",
  "marketplace.plugin.hevy.app":
    "Entraînements, routines, historique des exercices et mesures corporelles, via un serveur MCP local avec votre clé API Hevy.",
  "marketplace.plugin.hevy.prompt.week": "Résumez mes entraînements de la dernière semaine.",
  "marketplace.plugin.hevy.prompt.progress": "Comment mon développé couché a-t-il évolué ces trois derniers mois ?",
  "marketplace.plugin.hevy.prompt.routine": "Créez dans Hevy une routine de trois jours poussée, tirage et jambes.",
  "marketplace.plugin.hex.tagline": "Projets de données et analyse",
  "marketplace.plugin.hex.description":
    "Hex permet aux agents de rechercher des projets, de lire leurs résultats et de poser des questions sur les données dans l’espace de travail Hex connecté. Il demande une offre Team ou Enterprise, et chaque utilisateur se connecte par le navigateur.",
  "marketplace.plugin.hex.app":
    "Recherche de projets, résultats et questions sur les données, via le serveur MCP de Hex, avec connexion par navigateur.",
  "marketplace.plugin.hex.prompt.findProject": "Trouvez le projet Hex qui suit les utilisateurs actifs par semaine.",
  "marketplace.plugin.hex.prompt.question":
    "Comment le chiffre d’affaires par région a-t-il évolué le dernier trimestre ?",
  "marketplace.plugin.hex.prompt.explain":
    "Expliquez ce que calcule le projet d’analyse du churn et quelles tables il utilise.",
  "marketplace.plugin.heyreach.tagline": "Campagnes de prospection LinkedIn",
  "marketplace.plugin.heyreach.description":
    "HeyReach permet aux agents de lire les campagnes de prospection LinkedIn, les listes de prospects et les conversations dans l’espace de travail HeyReach connecté. Chaque utilisateur se connecte à son propre compte HeyReach par le navigateur.",
  "marketplace.plugin.heyreach.app":
    "Accès aux campagnes, aux listes de prospects et aux conversations, via le serveur MCP de HeyReach, avec connexion par navigateur.",
  "marketplace.plugin.heyreach.prompt.campaignStats":
    "Comment se portent mes campagnes actives sur les taux d’acceptation et de réponse ?",
  "marketplace.plugin.heyreach.prompt.replies":
    "Listez les prospects qui ont répondu cette semaine et ce qu’ils ont dit.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "Rédigez une courte relance LinkedIn pour un prospect qui a accepté mais n’a pas répondu.",
  "marketplace.plugin.highlevel.tagline": "Espace de travail CRM et marketing",
  "marketplace.plugin.highlevel.description":
    "HighLevel permet aux agents de lire et de mettre à jour des contacts, des conversations, des opportunités et des calendriers dans un sous-compte HighLevel. Chaque utilisateur se connecte avec un jeton Private Integration et l’ID d’emplacement (location ID) de son propre sous-compte.",
  "marketplace.plugin.highlevel.app":
    "Accès aux contacts, aux conversations, aux opportunités et aux calendriers, via le serveur MCP de HighLevel, avec un jeton Private Integration.",
  "marketplace.plugin.highlevel.prompt.newLeads": "Listez les contacts ajoutés cette semaine.",
  "marketplace.plugin.highlevel.prompt.pipeline": "Résumez les opportunités de mon pipeline de ventes par étape.",
  "marketplace.plugin.highlevel.prompt.appointments": "Quels rendez-vous sont réservés demain dans mon calendrier ?",
  "marketplace.plugin.hospitable.tagline": "Gestion de locations de courte durée",
  "marketplace.plugin.hospitable.description":
    "Hospitable permet aux agents de lire les logements, les réservations, les calendriers et les transactions, et de rédiger des réponses aux messages des voyageurs dans le compte hôte connecté. Chaque utilisateur se connecte à son propre compte Hospitable par le navigateur.",
  "marketplace.plugin.hospitable.app":
    "Logements, réservations, calendriers et messages des voyageurs, via le serveur MCP de Hospitable, avec connexion par navigateur.",
  "marketplace.plugin.hospitable.prompt.checkIns": "Quels voyageurs arrivent cette semaine, et dans quels logements ?",
  "marketplace.plugin.hospitable.prompt.guestInbox":
    "Résumez les messages de voyageurs qui attendent encore une réponse.",
  "marketplace.plugin.hospitable.prompt.draftReply":
    "Rédigez une réponse à la dernière question d’un voyageur sur le stationnement.",
  "marketplace.plugin.hostinger.tagline": "Hébergement, domaines et DNS",
  "marketplace.plugin.hostinger.description":
    "Hostinger permet aux agents de lire et de gérer des sites web, des domaines, des enregistrements DNS et des instances VPS dans le compte Hostinger connecté. Chaque utilisateur se connecte à son propre compte Hostinger par le navigateur.",
  "marketplace.plugin.hostinger.app":
    "Gestion de l’hébergement, des domaines, du DNS et des VPS, via le serveur MCP de Hostinger, avec connexion par navigateur.",
  "marketplace.plugin.hostinger.prompt.domains":
    "Listez mes domaines et montrez lesquels expirent dans les 60 prochains jours.",
  "marketplace.plugin.hostinger.prompt.dns": "Montrez les enregistrements DNS de mon domaine principal.",
  "marketplace.plugin.hostinger.prompt.vps": "Quels sont l’état et l’offre de chacune de mes instances VPS ?",
  "marketplace.plugin.hubspot.tagline": "Fiches CRM, affaires et notes",
  "marketplace.plugin.hubspot.description":
    "HubSpot permet aux agents de rechercher et de lire des contacts, des entreprises, des affaires et des tickets, et de créer ou de mettre à jour des fiches, des associations, des notes et des tâches. Le serveur local de HubSpot s’exécute avec une clé de service de votre compte HubSpot. Les périmètres de la clé définissent ce que les agents peuvent lire et modifier. Le serveur n’a aucun outil de suppression.",
  "marketplace.plugin.hubspot.app":
    "Recherche dans le CRM, mises à jour de fiches et d’associations, notes et tâches, via le serveur MCP local de HubSpot, avec une clé de service.",
  "marketplace.plugin.hubspot.prompt.deals": "Résumez mes affaires ouvertes par étape et par montant.",
  "marketplace.plugin.hubspot.prompt.contact": "Que savons-nous des contacts de cette entreprise ?",
  "marketplace.plugin.hubspot.prompt.note": "Ajoutez dans HubSpot une note sur l’appel d’aujourd’hui à ce contact.",
  "marketplace.plugin.ibkr.tagline": "Données du compte de courtage",
  "marketplace.plugin.ibkr.description":
    "IBKR permet aux agents de lire les positions, les soldes, les ordres et les données de marché du compte Interactive Brokers connecté. Chaque utilisateur se connecte à son propre compte Interactive Brokers par le navigateur.",
  "marketplace.plugin.ibkr.app":
    "Positions, soldes, ordres et données de marché, via le serveur MCP d’Interactive Brokers, avec connexion par navigateur.",
  "marketplace.plugin.ibkr.prompt.positions": "Résumez mes positions actuelles et leurs gains et pertes latents.",
  "marketplace.plugin.ibkr.prompt.balances": "Quels sont mon solde de liquidités et mon pouvoir d’achat ?",
  "marketplace.plugin.ibkr.prompt.quote": "Montrez la dernière cotation et la fourchette du jour d’AAPL.",
  "marketplace.plugin.ifttt.tagline": "Connecter des applications et des appareils",
  "marketplace.plugin.ifttt.description":
    "IFTTT permet aux agents d’exécuter des actions dans les services et les appareils connectés au compte IFTTT connecté, comme un message Slack ou des lampes connectées, et de créer des applets. Chaque utilisateur se connecte à son propre compte IFTTT par le navigateur.",
  "marketplace.plugin.ifttt.app":
    "Actions dans les services connectés et création d’applets, via le serveur MCP d’IFTTT, avec connexion par navigateur.",
  "marketplace.plugin.ifttt.prompt.services": "Lesquels de mes services connectés pouvez-vous utiliser via IFTTT ?",
  "marketplace.plugin.ifttt.prompt.ideas":
    "Suggérez des applets qui enregistrent les nouvelles pièces jointes d’e-mails dans un stockage cloud.",
  "marketplace.plugin.ifttt.prompt.draftApplet":
    "Configurez un applet qui allume la lumière de mon porche au coucher du soleil.",
  "marketplace.plugin.incidentio.tagline": "Incidents et astreintes",
  "marketplace.plugin.incidentio.description":
    "incident.io permet aux agents de lire les incidents, les alertes, les plannings d’astreinte et les entrées du catalogue, et de mettre à jour les incidents dans l’organisation connectée. Un administrateur doit activer le serveur MCP dans Settings, et chaque utilisateur se connecte par le navigateur.",
  "marketplace.plugin.incidentio.app":
    "Incidents, alertes, plannings d’astreinte et catalogue, via le serveur MCP d’incident.io, avec connexion par navigateur.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "Listez les incidents ouverts et leur gravité.",
  "marketplace.plugin.incidentio.prompt.onCall": "Qui est d’astreinte pour l’équipe plateforme en ce moment ?",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "Rédigez un résumé de l’incident de base de données d’hier pour le postmortem.",
  "marketplace.plugin.instantly.tagline": "Campagnes d’e-mails à froid",
  "marketplace.plugin.instantly.description":
    "Instantly permet aux agents de lire les campagnes, les prospects et les statistiques, et de rédiger des campagnes et des listes de prospects dans l’espace de travail connecté. Chaque utilisateur se connecte à son propre compte Instantly par le navigateur.",
  "marketplace.plugin.instantly.app":
    "Campagnes, prospects et statistiques, via le serveur MCP d’Instantly, avec connexion par navigateur.",
  "marketplace.plugin.instantly.prompt.campaignStats":
    "Comparez les taux d’ouverture et de réponse de mes campagnes actives.",
  "marketplace.plugin.instantly.prompt.leads": "Quels prospects ont répondu cette semaine, et à quelle campagne ?",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "Rédigez une séquence de relance en trois étapes pour la nouvelle liste de prospects SaaS, mais ne la lancez pas.",
  "marketplace.plugin.intercom.tagline": "Conversations du support client",
  "marketplace.plugin.intercom.description":
    "Intercom permet aux agents de rechercher et de lire des conversations, des tickets et des contacts dans l’espace de travail connecté. Chaque utilisateur se connecte à son propre compte Intercom par le navigateur ; cette adresse est pour les espaces de travail hébergés aux États-Unis.",
  "marketplace.plugin.intercom.app":
    "Recherche de conversations, de tickets et de contacts, via le serveur MCP d’Intercom, avec connexion par navigateur.",
  "marketplace.plugin.intercom.prompt.openConversations": "Résumez les conversations ouvertes des dernières 24 heures.",
  "marketplace.plugin.intercom.prompt.customer":
    "Montrez les conversations et les tickets récents pour cet e-mail de client.",
  "marketplace.plugin.intercom.prompt.themes":
    "Quels sont les sujets les plus fréquents dans les conversations de support de cette semaine ?",
  "marketplace.plugin.invideo.tagline": "Génération de vidéos par IA",
  "marketplace.plugin.invideo.description":
    "invideo permet aux agents de générer des vidéos à partir d’un script ou d’une demande dans le compte invideo connecté. Chaque utilisateur se connecte à son propre compte invideo par le navigateur.",
  "marketplace.plugin.invideo.app":
    "Génération de vidéos à partir de scripts et de demandes, via le serveur MCP d’invideo, avec connexion par navigateur.",
  "marketplace.plugin.invideo.prompt.explainer":
    "Faites une vidéo explicative de 60 secondes sur la façon dont notre application synchronise les fichiers.",
  "marketplace.plugin.invideo.prompt.script": "Transformez cet article de blog en courte vidéo avec une voix off.",
  "marketplace.plugin.invideo.prompt.social":
    "Créez une vidéo verticale de 30 secondes qui annonce nos soldes de printemps.",
  "marketplace.plugin.jobtread.tagline": "Gestion de chantiers",
  "marketplace.plugin.jobtread.description":
    "JobTread permet aux agents de lire et de mettre à jour des chantiers, des budgets, des journaux quotidiens, des tâches et des documents dans l’organisation JobTread connectée. Chaque utilisateur se connecte à son propre compte JobTread par le navigateur.",
  "marketplace.plugin.jobtread.app":
    "Chantiers, budgets, journaux quotidiens et tâches, via le serveur MCP de JobTread, avec connexion par navigateur.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "Listez mes chantiers actifs et leur état actuel.",
  "marketplace.plugin.jobtread.prompt.budget":
    "Comparez le budget et les coûts réels de la rénovation de la cuisine Smith.",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "Rédigez le journal quotidien d’aujourd’hui pour le chantier de Main Street à partir de ces notes.",
  "marketplace.plugin.kajabi.tagline": "Cours et activité de créateur",
  "marketplace.plugin.kajabi.description":
    "Kajabi permet aux agents de lire et de gérer des produits, des cours, des contacts et des offres dans le site Kajabi connecté. Il ne peut ni encaisser de paiements ni envoyer de diffusions par e-mail.",
  "marketplace.plugin.kajabi.app":
    "Produits, cours, contacts et offres, via le serveur MCP de Kajabi, avec connexion par navigateur.",
  "marketplace.plugin.kajabi.prompt.products": "Listez mes produits et mes cours et le nombre de membres de chacun.",
  "marketplace.plugin.kajabi.prompt.contacts": "Quels contacts nous ont rejoints ces 30 derniers jours ?",
  "marketplace.plugin.kajabi.prompt.courseOutline":
    "Rédigez un plan pour un nouveau module de cours sur la tarification.",
  "marketplace.plugin.kensho.tagline": "Données financières S&P Global",
  "marketplace.plugin.kensho.description":
    "Kensho permet aux agents de lire les données financières des entreprises S&P Global, les transcriptions des conférences sur les résultats et les données de marché via l’API Kensho prête pour les LLM. Il demande un abonnement S&P Global ou Kensho, et chaque utilisateur se connecte par le navigateur.",
  "marketplace.plugin.kensho.app":
    "Données financières d’entreprises, transcriptions et données de marché, via le serveur MCP de Kensho, avec connexion par navigateur.",
  "marketplace.plugin.kensho.prompt.financials":
    "Montrez le chiffre d’affaires et la marge opérationnelle de Microsoft sur les cinq dernières années.",
  "marketplace.plugin.kensho.prompt.transcript": "Résumez la dernière conférence sur les résultats de Nvidia.",
  "marketplace.plugin.kensho.prompt.compare":
    "Comparez la dette nette des trois plus grandes compagnies aériennes américaines.",
  "marketplace.plugin.kit.tagline": "Newsletters par e-mail pour les créateurs",
  "marketplace.plugin.kit.description":
    "Kit permet aux agents de lire les abonnés, les tags, les segments, les séquences et les diffusions, de gérer les abonnés et de rédiger des diffusions dans le compte Kit connecté. Il n’envoie jamais de diffusion, et il demande une offre Kit payante.",
  "marketplace.plugin.kit.app":
    "Abonnés, tags, séquences et brouillons de diffusions, via le serveur MCP de Kit, avec connexion par navigateur.",
  "marketplace.plugin.kit.prompt.growth": "Combien d’abonnés ai-je gagnés ce mois-ci, et depuis quels formulaires ?",
  "marketplace.plugin.kit.prompt.broadcastStats":
    "Comparez les taux d’ouverture et de clic de mes cinq dernières diffusions.",
  "marketplace.plugin.kit.prompt.draftBroadcast": "Rédigez une diffusion qui annonce mon nouvel atelier.",
  "marketplace.plugin.klaviyo.tagline": "Marketing par e-mail et SMS",
  "marketplace.plugin.klaviyo.description":
    "Klaviyo permet aux agents de lire les campagnes, les flux, les listes, les segments, les profils et les rapports de performance, et de rédiger des campagnes dans le compte Klaviyo connecté. Chaque utilisateur se connecte par le navigateur avec un rôle Owner, Admin ou Manager.",
  "marketplace.plugin.klaviyo.app":
    "Campagnes, flux, segments et rapports, via le serveur MCP de Klaviyo, avec connexion par navigateur.",
  "marketplace.plugin.klaviyo.prompt.campaignReport":
    "Quelles campagnes d’e-mail ont généré le plus de revenus le mois dernier ?",
  "marketplace.plugin.klaviyo.prompt.flows": "Résumez la performance de mes flux de bienvenue et de panier abandonné.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign":
    "Rédigez une campagne d’e-mail pour la nouvelle collection d’été, mais ne la planifiez pas.",
  "marketplace.plugin.knowify.tagline": "Gestion de chantiers pour entrepreneurs",
  "marketplace.plugin.knowify.description":
    "Knowify permet aux agents de lire les chantiers, les clients, les devis, les factures et les saisies de temps dans le compte Knowify connecté. Chaque utilisateur se connecte à son propre compte Knowify par le navigateur.",
  "marketplace.plugin.knowify.app":
    "Chantiers, clients, devis et factures, via le serveur MCP de Knowify, avec connexion par navigateur.",
  "marketplace.plugin.knowify.prompt.activeJobs":
    "Listez mes chantiers actifs et la part du budget utilisée pour chacun.",
  "marketplace.plugin.knowify.prompt.unpaid": "Quelles factures sont en retard, et pour quels clients ?",
  "marketplace.plugin.knowify.prompt.estimate":
    "Rédigez un devis pour la rénovation d’une salle de bains à partir de ces notes.",
  "marketplace.plugin.krisp.tagline": "Notes et transcriptions de réunions",
  "marketplace.plugin.krisp.description":
    "Krisp permet aux agents de rechercher et de lire des transcriptions de réunions, des résumés, des actions à mener et les réunions à venir dans le compte Krisp connecté. Chaque utilisateur se connecte à son propre compte Krisp par le navigateur.",
  "marketplace.plugin.krisp.app":
    "Transcriptions de réunions, résumés et actions à mener, via le serveur MCP de Krisp, avec connexion par navigateur.",
  "marketplace.plugin.krisp.prompt.actionItems": "Listez les actions à mener de mes réunions de cette semaine.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "Résumez l’appel d’hier avec l’équipe design.",
  "marketplace.plugin.krisp.prompt.upcoming":
    "Quelles réunions ai-je demain, et de quoi avons-nous parlé la dernière fois avec chaque groupe ?",
  "marketplace.plugin.lark.tagline": "Docs et messagerie d’équipe",
  "marketplace.plugin.lark.description":
    "Lark permet aux agents de rechercher, de lire, de créer et de commenter des docs, de lire les discussions de groupe et les messages, et de trouver des utilisateurs dans l’espace de travail Lark connecté. Chaque utilisateur se connecte à son propre compte Lark par le navigateur.",
  "marketplace.plugin.lark.app":
    "Docs, discussions de groupe et recherche d’utilisateurs, via le serveur MCP de Lark, avec connexion par navigateur.",
  "marketplace.plugin.lark.prompt.findDoc": "Trouvez le dernier doc de feuille de route produit et résumez-le.",
  "marketplace.plugin.lark.prompt.chatSummary":
    "Résumez les messages d’aujourd’hui dans la discussion de groupe du projet.",
  "marketplace.plugin.lark.prompt.draftDoc": "Créez un doc de notes de réunion à partir de ces puces.",
  "marketplace.plugin.launchdarkly.tagline": "Feature flags et expériences",
  "marketplace.plugin.launchdarkly.description":
    "LaunchDarkly permet aux agents de lire, de créer et de mettre à jour des feature flags, des segments et des configurations d’IA dans le compte LaunchDarkly connecté. Chaque utilisateur se connecte par le navigateur ; les instances EU et Federal ne sont pas prises en charge.",
  "marketplace.plugin.launchdarkly.app":
    "Feature flags, segments et configurations d’IA, via le serveur MCP de LaunchDarkly, avec connexion par navigateur.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "Quels feature flags n’ont pas changé depuis 90 jours et peuvent être nettoyés sans risque ?",
  "marketplace.plugin.launchdarkly.prompt.flagStatus":
    "Montrez les règles de ciblage du flag new-checkout en production.",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "Créez un flag booléen pour le déploiement du mode sombre, désactivé dans tous les environnements.",
  "marketplace.plugin.lemlist.tagline": "Campagnes de prospection commerciale",
  "marketplace.plugin.lemlist.description":
    "lemlist permet aux agents de lire les campagnes, les prospects et les statistiques de campagne, et de rédiger des séquences et des listes de prospects dans l’équipe connectée. Chaque utilisateur se connecte à son propre compte lemlist par le navigateur.",
  "marketplace.plugin.lemlist.app":
    "Campagnes, prospects et statistiques, via le serveur MCP de lemlist, avec connexion par navigateur.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "Comparez les taux de réponse de mes campagnes actives.",
  "marketplace.plugin.lemlist.prompt.interested": "Quels prospects ont été marqués comme intéressés cette semaine ?",
  "marketplace.plugin.lemlist.prompt.draftSequence":
    "Rédigez une séquence en quatre étapes pour des fondateurs d’agences, mais ne la lancez pas.",
  "marketplace.plugin.littlebird.tagline": "Mémoire de travail personnelle",
  "marketplace.plugin.littlebird.description":
    "Littlebird permet aux agents de rechercher dans la mémoire Littlebird de l’utilisateur connecté, avec ses réunions, ses décisions et ses travaux passés. Il demande une offre Littlebird Power ou supérieure, et chaque utilisateur se connecte par le navigateur.",
  "marketplace.plugin.littlebird.app":
    "Recherche dans les réunions, les décisions et les travaux passés, via le serveur MCP de Littlebird, avec connexion par navigateur.",
  "marketplace.plugin.littlebird.prompt.decisions":
    "Qu’avons-nous décidé la semaine dernière à propos du changement de tarifs ?",
  "marketplace.plugin.littlebird.prompt.recap": "Résumez ce sur quoi j’ai travaillé hier.",
  "marketplace.plugin.littlebird.prompt.context": "Trouvez ce dont j’ai parlé avec Anna au sujet du plan de lancement.",
  "marketplace.plugin.localmcp.tagline": "Applications de votre ordinateur",
  "marketplace.plugin.localmcp.description":
    "LMCP permet aux agents d’utiliser le courrier, le calendrier, les fichiers et d’autres applications sur le propre Mac ou ordinateur Windows de l’utilisateur, via le relais LMCP. L’utilisateur doit installer l’application LMCP et activer Cloud Data Forwarding, puis se connecter par le navigateur.",
  "marketplace.plugin.localmcp.app":
    "Courrier, calendrier et fichiers sur l’ordinateur de l’utilisateur, via le serveur MCP de Colibird, avec connexion par navigateur.",
  "marketplace.plugin.localmcp.prompt.calendar": "Qu’y a-t-il dans mon calendrier demain ?",
  "marketplace.plugin.localmcp.prompt.unreadMail": "Résumez mes e-mails non lus d’aujourd’hui.",
  "marketplace.plugin.localmcp.prompt.draftMail":
    "Rédigez une réponse au dernier e-mail de mon responsable, mais ne l’envoyez pas.",
  "marketplace.plugin.longbridge.tagline": "Courtage et données de marché",
  "marketplace.plugin.longbridge.description":
    "Longbridge permet aux agents de lire les cotations, les données de marché, les positions et les soldes de compte du compte Longbridge connecté. Chaque utilisateur se connecte à son propre compte Longbridge par le navigateur.",
  "marketplace.plugin.longbridge.app":
    "Cotations, données de marché, positions et soldes, via le serveur MCP de Longbridge, avec connexion par navigateur.",
  "marketplace.plugin.longbridge.prompt.positions": "Résumez mes positions et leurs gains et pertes du jour.",
  "marketplace.plugin.longbridge.prompt.quote": "Montrez la dernière cotation et le volume d’échanges de TSLA.",
  "marketplace.plugin.longbridge.prompt.watch": "Comparez la variation de prix de ce mois-ci pour AAPL, MSFT et NVDA.",
  "marketplace.plugin.lovable.tagline": "Créer des applications à partir de demandes",
  "marketplace.plugin.lovable.description":
    "Lovable permet aux agents de créer des projets, d’envoyer des demandes de construction, de lire les statistiques des projets et de publier des projets dans l’espace de travail Lovable connecté. Chaque utilisateur se connecte à son propre compte Lovable par le navigateur.",
  "marketplace.plugin.lovable.app":
    "Création de projets, demandes de construction et statistiques, via le serveur MCP de Lovable, avec connexion par navigateur.",
  "marketplace.plugin.lovable.prompt.projects":
    "Listez mes projets Lovable et la date de la dernière modification de chacun.",
  "marketplace.plugin.lovable.prompt.newApp":
    "Démarrez un nouveau projet pour un simple suivi d’habitudes avec une page de connexion.",
  "marketplace.plugin.lovable.prompt.change":
    "Dans mon projet de page d’accueil, ajoutez une section de tarifs avec trois offres.",
  "marketplace.plugin.lusha.tagline": "Données de contacts et d’entreprises B2B",
  "marketplace.plugin.lusha.description":
    "Lusha permet aux agents de rechercher et d’enrichir des contacts et des entreprises avec des données B2B du compte Lusha connecté. L’enrichissement utilise les crédits Lusha du compte.",
  "marketplace.plugin.lusha.app":
    "Recherche et enrichissement de contacts et d’entreprises, via le serveur MCP de Lusha, avec connexion par navigateur.",
  "marketplace.plugin.lusha.prompt.company": "Trouvez la taille, le secteur et le lieu de l’entreprise Acme Robotics.",
  "marketplace.plugin.lusha.prompt.prospects":
    "Trouvez des responsables marketing d’éditeurs de logiciels à Berlin avec 50 à 200 employés.",
  "marketplace.plugin.lusha.prompt.enrich":
    "Enrichissez cette liste de cinq contacts avec leurs postes et leurs entreprises.",
  "marketplace.plugin.magicpatterns.tagline": "Prototypes d’interface par IA",
  "marketplace.plugin.magicpatterns.description":
    "Magic Patterns permet aux agents de créer et de lire des designs et des prototypes d’interface dans le compte Magic Patterns connecté. Chaque utilisateur se connecte à son propre compte Magic Patterns par le navigateur.",
  "marketplace.plugin.magicpatterns.app":
    "Génération de designs et de prototypes d’interface, via le serveur MCP de Magic Patterns, avec connexion par navigateur.",
  "marketplace.plugin.magicpatterns.prompt.dashboard":
    "Concevez une page de réglages pour une application de gestion de projet.",
  "marketplace.plugin.magicpatterns.prompt.iterate":
    "Rendez le design de l’accueil des nouveaux utilisateurs plus simple, avec moins d’étapes.",
  "marketplace.plugin.magicpatterns.prompt.code":
    "Récupérez le code de mon dernier design pour que je l’ajoute à l’application.",
  "marketplace.plugin.magnific.tagline": "Outils d’images et de vidéos par IA",
  "marketplace.plugin.magnific.description":
    "Magnific permet aux agents de générer, d’agrandir et de modifier des images et des vidéos avec le compte Magnific connecté. Il demande une offre Magnific payante et utilise les crédits du compte.",
  "marketplace.plugin.magnific.app":
    "Génération et agrandissement d’images et de vidéos, via le serveur MCP de Magnific, avec connexion par navigateur.",
  "marketplace.plugin.magnific.prompt.heroImage":
    "Générez une image d’en-tête d’un espace de travail calme au lever du soleil.",
  "marketplace.plugin.magnific.prompt.upscale": "Agrandissez cette photo de produit en 4K.",
  "marketplace.plugin.magnific.prompt.variations": "Faites trois variations de style de ce croquis de logo.",
  "marketplace.plugin.mailerlite.tagline": "Marketing par e-mail",
  "marketplace.plugin.mailerlite.description":
    "MailerLite permet aux agents de lire les abonnés, les groupes, les campagnes et les automatisations, et de rédiger des campagnes dans le compte MailerLite connecté. Chaque utilisateur se connecte à son propre compte MailerLite par le navigateur.",
  "marketplace.plugin.mailerlite.app":
    "Abonnés, groupes, campagnes et automatisations, via le serveur MCP de MailerLite, avec connexion par navigateur.",
  "marketplace.plugin.mailerlite.prompt.campaignStats":
    "Comparez les taux d’ouverture et de clic de mes cinq dernières campagnes.",
  "marketplace.plugin.mailerlite.prompt.groups": "Combien d’abonnés actifs y a-t-il dans chaque groupe ?",
  "marketplace.plugin.mailerlite.prompt.draftCampaign":
    "Rédigez une newsletter sur nos nouvelles fonctionnalités, mais ne l’envoyez pas.",
  "marketplace.plugin.make.tagline": "Automatisation visuelle de workflows",
  "marketplace.plugin.make.description":
    "Make permet aux agents de lister, de lire et d’exécuter les scénarios de l’organisation Make connectée. Chaque utilisateur se connecte à son propre compte Make par le navigateur.",
  "marketplace.plugin.make.app":
    "Recherche et exécution de scénarios, via le serveur MCP de Make, avec connexion par navigateur.",
  "marketplace.plugin.make.prompt.scenarios": "Listez mes scénarios actifs et ceux qui ont échoué cette semaine.",
  "marketplace.plugin.make.prompt.explain":
    "Expliquez ce que fait mon scénario de collecte de prospects, étape par étape.",
  "marketplace.plugin.make.prompt.inputs": "De quelles entrées mon scénario de rapport hebdomadaire a-t-il besoin ?",
  "marketplace.plugin.massive.tagline": "Données de marché actions et crypto",
  "marketplace.plugin.massive.description":
    "Massive permet aux agents de lire les données de marché des actions, des options, des changes et des cryptomonnaies, comme les prix, les agrégats et les détails des entreprises, avec le compte Massive connecté. Chaque utilisateur se connecte à son propre compte Massive par le navigateur.",
  "marketplace.plugin.massive.app":
    "Données de marché des actions, des options, des changes et des cryptomonnaies, via le serveur MCP de Massive, avec connexion par navigateur.",
  "marketplace.plugin.massive.prompt.dailyBars": "Montrez les cours de clôture quotidiens d’AAPL sur le dernier mois.",
  "marketplace.plugin.massive.prompt.compare": "Comparez les rendements depuis le début de l’année de SPY, QQQ et IWM.",
  "marketplace.plugin.massive.prompt.crypto": "Quels sont le prix actuel et le volume sur 24 heures du Bitcoin ?",
  "marketplace.plugin.mem.tagline": "Notes et collections",
  "marketplace.plugin.mem.description":
    "Mem permet aux agents de rechercher, de lire et de créer des notes, et de les organiser en collections. Chaque utilisateur se connecte à son propre compte Mem par le navigateur.",
  "marketplace.plugin.mem.app":
    "Recherche et lecture de notes, création de notes et collections, via le serveur MCP de Mem, avec connexion par navigateur.",
  "marketplace.plugin.mem.prompt.findNotes": "Trouvez mes notes sur la réunion de planification du T3 et résumez-les.",
  "marketplace.plugin.mem.prompt.newNote": "Créez une note avec les actions à mener de cette conversation.",
  "marketplace.plugin.mem.prompt.collection": "Listez les notes de ma collection Research du dernier mois.",
  "marketplace.plugin.mercury.tagline": "Comptes bancaires et transactions professionnels",
  "marketplace.plugin.mercury.description":
    "Mercury permet aux agents de lire les soldes des comptes, les transactions, les cartes et les bénéficiaires, et de rédiger des demandes de paiement qui demandent une approbation dans Mercury. Chaque utilisateur se connecte à son propre compte Mercury par le navigateur.",
  "marketplace.plugin.mercury.app":
    "Soldes, transactions, cartes et demandes de paiement, via le serveur MCP de Mercury, avec connexion par navigateur.",
  "marketplace.plugin.mercury.prompt.balances": "Quels sont les soldes actuels de mes comptes Mercury ?",
  "marketplace.plugin.mercury.prompt.spend": "Résumez les dépenses par carte du mois dernier par catégorie.",
  "marketplace.plugin.mercury.prompt.receipts": "Quelles transactions de ce mois-ci n’ont ni justificatif ni note ?",
  "marketplace.plugin.metaAds.tagline": "Campagnes publicitaires Facebook et Instagram",
  "marketplace.plugin.metaAds.description":
    "Meta Ads permet aux agents de lire les performances des campagnes, des ensembles de publicités et des publicités, et de rédiger des modifications de campagnes dans les comptes publicitaires que l’utilisateur peut gérer. Chaque utilisateur se connecte à son propre compte Meta par le navigateur.",
  "marketplace.plugin.metaAds.app":
    "Rapports de campagnes et gestion des campagnes, via le serveur MCP de Meta, avec connexion par navigateur.",
  "marketplace.plugin.metaAds.prompt.performance":
    "Comment mes campagnes ont-elles performé la semaine dernière ? Montrez les dépenses, les résultats et le coût par résultat.",
  "marketplace.plugin.metaAds.prompt.underperform":
    "Quels ensembles de publicités ont le coût par résultat le plus élevé ce mois-ci ?",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "Rédigez trois options de titre et de texte principal pour une nouvelle publicité des soldes de printemps.",
  "marketplace.plugin.metricool.tagline": "Statistiques et planification des réseaux sociaux",
  "marketplace.plugin.metricool.description":
    "Metricool permet aux agents de lire les statistiques des réseaux sociaux et des publicités pour les marques connectées, et de planifier des posts dans le calendrier de contenu. Chaque utilisateur se connecte à son propre compte Metricool par le navigateur.",
  "marketplace.plugin.metricool.app":
    "Statistiques sociales et planification de posts, via le serveur MCP de Metricool, avec connexion par navigateur.",
  "marketplace.plugin.metricool.prompt.bestPosts":
    "Lequel de mes posts Instagram a eu le plus d’engagement le mois dernier ?",
  "marketplace.plugin.metricool.prompt.bestTime":
    "Quels sont les meilleurs moments pour publier sur LinkedIn pour ma marque ?",
  "marketplace.plugin.metricool.prompt.draftPost":
    "Rédigez un post pour mardi prochain sur la mise à jour de notre produit, mais ne le planifiez pas.",
  "marketplace.plugin.miro.tagline": "Tableaux, schémas et docs",
  "marketplace.plugin.miro.description":
    "Miro permet aux agents de lire le contenu des tableaux et de créer des schémas, des documents et des tables sur les tableaux auxquels l’utilisateur a accès. Chaque utilisateur se connecte à son propre compte Miro par le navigateur.",
  "marketplace.plugin.miro.app":
    "Lecture de tableaux et création de schémas, via le serveur MCP de Miro, avec connexion par navigateur.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "Résumez les notes autocollantes de mon tableau de rétrospective.",
  "marketplace.plugin.miro.prompt.flowchart":
    "Créez sur un nouveau tableau un organigramme du parcours d’inscription des utilisateurs.",
  "marketplace.plugin.miro.prompt.boardToSpec": "Transformez les idées de ce tableau en courte spécification produit.",
  "marketplace.plugin.mixpanel.tagline": "Analytique produit et rapports",
  "marketplace.plugin.mixpanel.description":
    "Mixpanel permet aux agents d’interroger les événements, les entonnoirs, la rétention et les rapports enregistrés dans les projets auxquels l’utilisateur a accès. Chaque utilisateur se connecte à son propre compte Mixpanel par le navigateur.",
  "marketplace.plugin.mixpanel.app":
    "Requêtes sur les événements, les entonnoirs et la rétention, via le serveur MCP de Mixpanel, avec connexion par navigateur.",
  "marketplace.plugin.mixpanel.prompt.signups": "Combien d’inscriptions avons-nous eues chaque semaine ce trimestre ?",
  "marketplace.plugin.mixpanel.prompt.funnel":
    "À quel moment les utilisateurs abandonnent-ils dans l’entonnoir d’accueil ?",
  "marketplace.plugin.mixpanel.prompt.retention":
    "Comparez la rétention à 30 jours des utilisateurs des deux dernières versions.",
  "marketplace.plugin.mobbin.tagline": "Références d’interfaces d’applications réelles",
  "marketplace.plugin.mobbin.description":
    "Mobbin permet aux agents de rechercher des écrans, des parcours et des éléments d’interface d’applications mobiles et web réelles comme références de design. Chaque utilisateur se connecte à son propre compte Mobbin par le navigateur.",
  "marketplace.plugin.mobbin.app":
    "Recherche d’écrans, de parcours et d’éléments d’interface, via le serveur MCP de Mobbin, avec connexion par navigateur.",
  "marketplace.plugin.mobbin.prompt.onboarding":
    "Montrez-moi des parcours d’accueil d’applications financières populaires.",
  "marketplace.plugin.mobbin.prompt.paywall": "Trouvez des exemples d’écrans d’abonnement payant sur iOS.",
  "marketplace.plugin.mobbin.prompt.compare":
    "Comparez comment trois applications de voyage conçoivent leur écran de recherche.",
  "marketplace.plugin.monarch.tagline": "Finances personnelles et budgets",
  "marketplace.plugin.monarch.description":
    "Monarch permet aux agents de lire les comptes, les transactions, les budgets et les flux de trésorerie dans le compte Monarch de l’utilisateur. Chaque utilisateur se connecte à son propre compte Monarch par le navigateur.",
  "marketplace.plugin.monarch.app":
    "Comptes, transactions, budgets et flux de trésorerie, via le serveur MCP de Monarch, avec connexion par navigateur.",
  "marketplace.plugin.monarch.prompt.spending": "Combien ai-je dépensé en restauration le mois dernier ?",
  "marketplace.plugin.monarch.prompt.budget": "Dans quelles catégories de budget suis-je au-dessus ce mois-ci ?",
  "marketplace.plugin.monarch.prompt.cashFlow": "Résumez mes revenus et mes dépenses des trois derniers mois.",
  "marketplace.plugin.monday.tagline": "Tableaux, éléments et mises à jour",
  "marketplace.plugin.monday.description":
    "monday.com permet aux agents de lire des tableaux et des éléments, de créer et de mettre à jour des éléments, et de publier des mises à jour dans les espaces de travail auxquels l’utilisateur a accès. Un administrateur du compte peut devoir d’abord installer l’application MCP de monday.",
  "marketplace.plugin.monday.app":
    "Lecture de tableaux et d’éléments, création d’éléments et mises à jour, via le serveur MCP de monday.com, avec connexion par navigateur.",
  "marketplace.plugin.monday.prompt.myItems": "Quels éléments me sont assignés et arrivent à échéance cette semaine ?",
  "marketplace.plugin.monday.prompt.stuck": "Quels éléments du tableau de feuille de route produit sont bloqués ?",
  "marketplace.plugin.monday.prompt.newItem":
    "Créez sur le tableau marketing un élément pour le lancement de la newsletter avec une échéance au vendredi.",
  "marketplace.plugin.moomoo.tagline": "Cotations de marché et compte de courtage",
  "marketplace.plugin.moomoo.description":
    "moomoo permet aux agents de lire les cotations de marché, les positions et les ordres, et de passer des ordres dans le compte de courtage connecté. Les ordres utilisent de l’argent réel.",
  "marketplace.plugin.moomoo.app":
    "Données de marché, positions et ordres, via le serveur MCP de moomoo, avec connexion par navigateur.",
  "marketplace.plugin.moomoo.prompt.quote":
    "Quelle est la dernière cotation d’AAPL et comment a-t-elle évolué aujourd’hui ?",
  "marketplace.plugin.moomoo.prompt.positions": "Résumez mes positions actuelles et leurs gains et pertes latents.",
  "marketplace.plugin.moomoo.prompt.orders": "Listez mes ordres ouverts et mes exécutions récentes.",
  "marketplace.plugin.mural.tagline": "Canevas, notes autocollantes et schémas",
  "marketplace.plugin.mural.description":
    "Mural permet aux agents de lire des murals et d’y ajouter des notes autocollantes, du texte et des schémas dans les espaces de travail auxquels l’utilisateur a accès. Chaque utilisateur se connecte à son propre compte Mural par le navigateur.",
  "marketplace.plugin.mural.app":
    "Lecture de murals et modification de canevas, via le serveur MCP de Mural, avec connexion par navigateur.",
  "marketplace.plugin.mural.prompt.summarize": "Résumez les idées de mon mural de brainstorming.",
  "marketplace.plugin.mural.prompt.cluster": "Regroupez les notes autocollantes de ce mural par thèmes.",
  "marketplace.plugin.mural.prompt.journey":
    "Créez sur un nouveau mural une carte du parcours client pour notre paiement.",
  "marketplace.plugin.navan.tagline": "Données de voyages et de notes de frais",
  "marketplace.plugin.navan.description":
    "Navan permet aux agents de lire les données de voyages et de notes de frais, comme les résumés de dépenses, les transactions et les détails de la politique. Chaque utilisateur se connecte à son propre compte Navan par le navigateur.",
  "marketplace.plugin.navan.app":
    "Rapports de voyages et de notes de frais, via le serveur MCP de Navan, avec connexion par navigateur.",
  "marketplace.plugin.navan.prompt.travelSpend":
    "Combien notre équipe a-t-elle dépensé en voyages le dernier trimestre ?",
  "marketplace.plugin.navan.prompt.outOfPolicy": "Listez les dépenses du mois dernier qui sont hors politique.",
  "marketplace.plugin.navan.prompt.topVendors":
    "Chez quels hôtels et quelles compagnies aériennes avons-nous le plus dépensé cette année ?",
  "marketplace.plugin.northbeam.tagline": "Données d’attribution marketing",
  "marketplace.plugin.northbeam.description":
    "Northbeam permet aux agents de lire le chiffre d’affaires attribué, les dépenses et le retour sur dépenses publicitaires pour les canaux et les campagnes marketing. Chaque utilisateur se connecte à son propre compte Northbeam par le navigateur.",
  "marketplace.plugin.northbeam.app":
    "Rapports d’attribution et de performance des canaux, via le serveur MCP de Northbeam, avec connexion par navigateur.",
  "marketplace.plugin.northbeam.prompt.roas": "Quel a été le ROAS par canal ces 30 derniers jours ?",
  "marketplace.plugin.northbeam.prompt.campaigns":
    "Quelles campagnes Meta ont généré le plus de chiffre d’affaires attribué la semaine dernière ?",
  "marketplace.plugin.northbeam.prompt.spendTrend":
    "Comparez les dépenses et le chiffre d’affaires de ce mois-ci avec ceux du mois dernier.",
  "marketplace.plugin.omneky.tagline": "Génération de visuels publicitaires par IA",
  "marketplace.plugin.omneky.description":
    "Omneky permet aux agents de lire les données de marque et de générer des visuels publicitaires en image et en vidéo. La génération utilise des crédits Omneky.",
  "marketplace.plugin.omneky.app":
    "Données de marque et génération de visuels publicitaires, via le serveur MCP d’Omneky, avec connexion par navigateur.",
  "marketplace.plugin.omneky.prompt.brand": "Résumez la charte de marque enregistrée dans mon compte Omneky.",
  "marketplace.plugin.omneky.prompt.imageAds": "Générez trois options de publicité en image pour nos soldes d’été.",
  "marketplace.plugin.omneky.prompt.adCopy": "Rédigez des titres pour une publicité vidéo sur notre nouveau produit.",
  "marketplace.plugin.openart.tagline": "Images et vidéos par IA",
  "marketplace.plugin.openart.description":
    "OpenArt permet aux agents de générer et de modifier des images et des vidéos avec des modèles d’IA. La génération utilise des crédits OpenArt.",
  "marketplace.plugin.openart.app":
    "Génération d’images et de vidéos, via le serveur MCP d’OpenArt, avec connexion par navigateur.",
  "marketplace.plugin.openart.prompt.image": "Générez une illustration à l’aquarelle d’un phare au coucher du soleil.",
  "marketplace.plugin.openart.prompt.video": "Faites une courte vidéo de cette photo de produit qui tourne lentement.",
  "marketplace.plugin.openart.prompt.variations": "Créez trois variations de style de ma dernière image.",
  "marketplace.plugin.opusclip.tagline": "Clips courts à partir de longues vidéos",
  "marketplace.plugin.opusclip.description":
    "OpusClip permet aux agents de transformer de longues vidéos en clips courts et de lire les clips et les projets du compte de l’utilisateur. Chaque utilisateur se connecte à son propre compte OpusClip par le navigateur.",
  "marketplace.plugin.opusclip.app":
    "Génération de clips et accès aux projets, via le serveur MCP d’OpusClip, avec connexion par navigateur.",
  "marketplace.plugin.opusclip.prompt.clip": "Faites des clips courts à partir du lien de cet épisode de podcast.",
  "marketplace.plugin.opusclip.prompt.projects": "Listez mes projets récents et leur état.",
  "marketplace.plugin.opusclip.prompt.bestClips":
    "Quels clips de mon dernier projet ont le meilleur score de viralité ?",
  "marketplace.plugin.otter.tagline": "Transcriptions et notes de réunions",
  "marketplace.plugin.otter.description":
    "Otter.ai permet aux agents de rechercher et de lire des transcriptions et des résumés de réunions dans le compte Otter de l’utilisateur. L’accès est en lecture seule.",
  "marketplace.plugin.otter.app":
    "Recherche de réunions et lecture de transcriptions, via le serveur MCP d’Otter.ai, avec connexion par navigateur.",
  "marketplace.plugin.otter.prompt.lastMeeting": "Résumez ma dernière réunion et listez les actions à mener.",
  "marketplace.plugin.otter.prompt.search": "Trouvez les réunions de ce mois-ci où il a été question de tarifs.",
  "marketplace.plugin.otter.prompt.followUp": "Rédigez un e-mail de suivi de l’appel client d’hier.",
  "marketplace.plugin.pandadoc.tagline": "Documents, propositions et signatures électroniques",
  "marketplace.plugin.pandadoc.description":
    "PandaDoc permet aux agents de lister les documents et les modèles, de vérifier l’état des documents et de créer des documents à partir de modèles. Chaque utilisateur se connecte à son propre compte PandaDoc par le navigateur.",
  "marketplace.plugin.pandadoc.app":
    "Accès aux documents et aux modèles et création de documents, via le serveur MCP de PandaDoc, avec connexion par navigateur.",
  "marketplace.plugin.pandadoc.prompt.status": "Lesquels de mes documents attendent une signature ?",
  "marketplace.plugin.pandadoc.prompt.templates": "Listez mes modèles de propositions.",
  "marketplace.plugin.pandadoc.prompt.draft":
    "Créez un brouillon de proposition pour Acme Corp à partir de mon modèle standard.",
  "marketplace.plugin.parallel.tagline": "Recherche et extraction web",
  "marketplace.plugin.parallel.description":
    "Parallel permet aux agents de rechercher sur le web, d’extraire le contenu de pages et de répondre à des questions à partir de sources web actuelles. La recherche et l’extraction de pages ne demandent ni compte ni clé.",
  "marketplace.plugin.parallel.app":
    "Recherche web, extraction de pages et réponses fondées sur le web, via le serveur MCP de Parallel, sans connexion.",
  "marketplace.plugin.parallel.prompt.search":
    "Trouvez les dernières notes de version de PostgreSQL et résumez les nouvelles fonctionnalités.",
  "marketplace.plugin.parallel.prompt.extract": "Extrayez la grille tarifaire de cette page.",
  "marketplace.plugin.parallel.prompt.question":
    "Quels pays européens ont adopté le portefeuille numérique eIDAS 2.0 jusqu’à présent ? Citez vos sources.",
  "marketplace.plugin.pennylane.tagline": "Comptabilité et factures",
  "marketplace.plugin.pennylane.description":
    "Pennylane permet aux agents de lire des données comptables, comme les factures, les transactions et les écritures comptables. L’accès est en lecture seule.",
  "marketplace.plugin.pennylane.app":
    "Lecture des factures, des transactions et des écritures, via le serveur MCP de Pennylane, avec connexion par navigateur.",
  "marketplace.plugin.pennylane.prompt.unpaid": "Listez les factures clients en retard.",
  "marketplace.plugin.pennylane.prompt.expenses":
    "Résumez les dépenses fournisseurs par catégorie pour le dernier trimestre.",
  "marketplace.plugin.pennylane.prompt.revenue":
    "Comment le chiffre d’affaires de ce mois-ci se compare-t-il au même mois de l’an dernier ?",
  "marketplace.plugin.picsart.tagline": "Outils d’images, de vidéos et d’audio par IA",
  "marketplace.plugin.picsart.description":
    "Picsart permet aux agents de générer et de modifier des images, des vidéos et de l’audio avec des outils d’IA, comme la suppression de l’arrière-plan et l’agrandissement. Certains outils utilisent des crédits Picsart.",
  "marketplace.plugin.picsart.app":
    "Génération et modification d’images, de vidéos et d’audio, via le serveur MCP de Picsart, avec connexion par navigateur.",
  "marketplace.plugin.picsart.prompt.removeBg": "Supprimez l’arrière-plan de cette photo de produit.",
  "marketplace.plugin.picsart.prompt.upscale": "Agrandissez cette image au double de sa taille.",
  "marketplace.plugin.picsart.prompt.generate": "Générez une bannière pour l’ouverture d’un café.",
  "marketplace.plugin.pipedrive.tagline": "Affaires et contacts du CRM commercial",
  "marketplace.plugin.pipedrive.description":
    "Pipedrive permet aux agents de rechercher et de lire des affaires, des contacts et des activités, et de créer et de mettre à jour des fiches dans le CRM de l’utilisateur. Chaque utilisateur se connecte à son propre compte Pipedrive par le navigateur.",
  "marketplace.plugin.pipedrive.app":
    "Gestion des affaires, des contacts et des activités, via le serveur MCP de Pipedrive, avec connexion par navigateur.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "Résumez mes affaires ouvertes par étape et par valeur.",
  "marketplace.plugin.pipedrive.prompt.stale":
    "Quelles affaires n’ont eu aucune activité ces deux dernières semaines ?",
  "marketplace.plugin.pipedrive.prompt.activity":
    "Ajoutez une activité d’appel de suivi pour l’affaire Acme lundi prochain.",
  "marketplace.plugin.planetscale.tagline": "Bases de données, branches et analyse des requêtes",
  "marketplace.plugin.planetscale.description":
    "PlanetScale permet aux agents de lister les bases de données et les branches, de lire les schémas et l’analyse des requêtes, et d’exécuter des requêtes dans la mesure où l’administrateur de l’organisation l’autorise. Chaque utilisateur se connecte à son propre compte PlanetScale par le navigateur.",
  "marketplace.plugin.planetscale.app":
    "Accès aux bases de données, aux branches, aux schémas et à l’analyse des requêtes, via le serveur MCP de PlanetScale, avec connexion par navigateur.",
  "marketplace.plugin.planetscale.prompt.databases": "Listez mes bases de données et leurs branches.",
  "marketplace.plugin.planetscale.prompt.slowQueries":
    "Quelles requêtes ont été les plus lentes sur la branche main cette semaine ?",
  "marketplace.plugin.planetscale.prompt.schema": "Montrez le schéma de la table users sur la branche main.",
  "marketplace.plugin.planningcenter.tagline": "Personnes, offices et groupes d’une église",
  "marketplace.plugin.planningcenter.description":
    "Planning Center permet aux agents de lire les personnes, les plans de service, les groupes, les inscriptions, les enregistrements de présence, le calendrier et les données de dons dans l’organisation de l’utilisateur. Chaque utilisateur se connecte à son propre compte Planning Center par le navigateur.",
  "marketplace.plugin.planningcenter.app":
    "Personnes, offices, groupes et données de dons, via le serveur MCP de Planning Center, avec connexion par navigateur.",
  "marketplace.plugin.planningcenter.prompt.sunday": "Qui est prévu pour servir ce dimanche, et qui n’a pas confirmé ?",
  "marketplace.plugin.planningcenter.prompt.checkins":
    "Comment la présence enregistrée a-t-elle évolué ces deux derniers mois ?",
  "marketplace.plugin.planningcenter.prompt.groups": "Listez les groupes qui se réunissent en soirée en semaine.",
  "marketplace.plugin.plaud.tagline": "Enregistrements, transcriptions et résumés",
  "marketplace.plugin.plaud.description":
    "Plaud permet aux agents de rechercher des enregistrements et de lire des transcriptions et des résumés par IA du compte Plaud de l’utilisateur. Chaque utilisateur se connecte à son propre compte Plaud par le navigateur.",
  "marketplace.plugin.plaud.app":
    "Recherche d’enregistrements, transcriptions et résumés, via le serveur MCP de Plaud, avec connexion par navigateur.",
  "marketplace.plugin.plaud.prompt.latest": "Résumez mon enregistrement le plus récent.",
  "marketplace.plugin.plaud.prompt.search": "Trouvez les enregistrements de cette semaine qui mentionnent le budget.",
  "marketplace.plugin.plaud.prompt.notes":
    "Rédigez des notes de réunion à partir de l’enregistrement d’hier, avec les décisions et les actions à mener.",
  "marketplace.plugin.postman.tagline": "Collections d’API et espaces de travail",
  "marketplace.plugin.postman.description":
    "Postman permet aux agents de lire et de mettre à jour des espaces de travail, des collections, des environnements et des spécifications d’API dans le compte Postman de l’utilisateur. Chaque utilisateur se connecte à son propre compte Postman par le navigateur.",
  "marketplace.plugin.postman.app":
    "Accès aux espaces de travail, aux collections, aux environnements et aux spécifications, via le serveur MCP de Postman, avec connexion par navigateur.",
  "marketplace.plugin.postman.prompt.collections": "Listez les collections de l’espace de travail de mon équipe.",
  "marketplace.plugin.postman.prompt.document": "Écrivez la documentation des requêtes de ma collection Payments API.",
  "marketplace.plugin.profound.tagline": "Analyse de la visibilité dans la recherche par IA",
  "marketplace.plugin.profound.description":
    "Profound permet aux agents de lire comment une marque apparaît dans les moteurs de réponse par IA, avec la visibilité, les citations et les données de requêtes. Chaque utilisateur se connecte à son propre compte Profound par le navigateur.",
  "marketplace.plugin.profound.app":
    "Rapports de visibilité, de citations et de requêtes, via le serveur MCP de Profound, avec connexion par navigateur.",
  "marketplace.plugin.profound.prompt.visibility":
    "Comment la visibilité de notre marque dans les réponses d’IA a-t-elle évolué ce mois-ci ?",
  "marketplace.plugin.profound.prompt.citations":
    "Quels domaines sont cités le plus souvent dans les réponses sur notre catégorie ?",
  "marketplace.plugin.profound.prompt.competitors":
    "Comparez notre visibilité avec celle de nos trois principaux concurrents.",
  "marketplace.plugin.public.tagline": "Comptes de courtage et trading",
  "marketplace.plugin.public.description":
    "Public permet aux agents de lire les comptes, le portefeuille, l’historique des ordres et les cotations de marché d’un client Public, et de prévisualiser et de passer des ordres. Chaque utilisateur se connecte à son propre compte Public par le navigateur, et un ordre passé par ce biais est un vrai ordre avec de l’argent réel.",
  "marketplace.plugin.public.app":
    "Comptes, portefeuille, données de marché et ordres, via le serveur MCP de Public, avec connexion par navigateur.",
  "marketplace.plugin.public.prompt.portfolio": "Résumez mon portefeuille Public et son évolution aujourd’hui.",
  "marketplace.plugin.public.prompt.quotes": "Quelles sont les dernières cotations d’AAPL et de MSFT ?",
  "marketplace.plugin.public.prompt.orders": "Lesquels de mes ordres ont été exécutés cette semaine ?",
  "marketplace.plugin.pylon.tagline": "Demandes du support client",
  "marketplace.plugin.pylon.description":
    "Pylon permet aux agents de consulter et de mettre à jour des demandes de support, des comptes et des contacts dans l’espace de travail Pylon de l’utilisateur connecté. Un administrateur Pylon doit d’abord activer l’accès MCP pour l’espace de travail.",
  "marketplace.plugin.pylon.app":
    "Demandes de support, comptes et contacts, via le serveur MCP de Pylon, avec connexion par navigateur.",
  "marketplace.plugin.pylon.prompt.waiting": "Quelles demandes prioritaires attendent encore notre réponse ?",
  "marketplace.plugin.pylon.prompt.accountIssues": "Résumez les demandes ouvertes du compte Acme.",
  "marketplace.plugin.pylon.prompt.draftReply":
    "Rédigez une réponse à la demande la plus récente sur les erreurs de connexion.",
  "marketplace.plugin.qonto.tagline": "Banque professionnelle et cartes",
  "marketplace.plugin.qonto.description":
    "Qonto permet aux agents de lire les comptes professionnels, les soldes, les cartes et les transactions, et d’agir sur les données Qonto dans les limites des autorisations de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Qonto par le navigateur.",
  "marketplace.plugin.qonto.app":
    "Comptes, cartes et transactions, via le serveur MCP de Qonto, avec connexion par navigateur.",
  "marketplace.plugin.qonto.prompt.balances": "Quel est le solde de chacun de mes comptes Qonto ?",
  "marketplace.plugin.qonto.prompt.missingReceipts":
    "Listez les transactions par carte du mois dernier qui n’ont pas de justificatif.",
  "marketplace.plugin.qonto.prompt.spendCategories": "Résumez nos dépenses par catégorie ce trimestre.",
  "marketplace.plugin.quo.tagline": "Appels et SMS professionnels",
  "marketplace.plugin.quo.description":
    "Quo (anciennement OpenPhone) permet aux agents de lire les appels, les SMS, les transcriptions d’appels et les contacts dans l’espace de travail Quo de l’utilisateur connecté, et d’envoyer des messages. Chaque utilisateur se connecte à son propre compte Quo par le navigateur.",
  "marketplace.plugin.quo.app":
    "Appels, messages, transcriptions et contacts, via le serveur MCP de Quo, avec connexion par navigateur.",
  "marketplace.plugin.quo.prompt.missedCalls": "Résumez les appels que j’ai manqués hier.",
  "marketplace.plugin.quo.prompt.lastCall": "Qu’a dit le client lors de mon dernier appel avec Jordan ?",
  "marketplace.plugin.quo.prompt.draftText": "Rédigez une réponse par SMS au message non lu le plus récent.",
  "marketplace.plugin.raindrop.tagline": "Favoris et passages surlignés",
  "marketplace.plugin.raindrop.description":
    "Raindrop.io permet aux agents de rechercher, d’enregistrer et d’organiser les favoris, les collections, les tags et les passages surlignés de l’utilisateur connecté. Le serveur MCP est en bêta et demande une offre Raindrop.io Pro.",
  "marketplace.plugin.raindrop.app":
    "Favoris, collections, tags et passages surlignés, via le serveur MCP de Raindrop.io, avec connexion par navigateur.",
  "marketplace.plugin.raindrop.prompt.findSaved":
    "Trouvez mes articles enregistrés sur les performances de TypeScript.",
  "marketplace.plugin.raindrop.prompt.untagged": "Quels favoris de ma collection Unsorted n’ont aucun tag ?",
  "marketplace.plugin.raindrop.prompt.highlights": "Résumez les passages que j’ai surlignés ce mois-ci.",
  "marketplace.plugin.ramp.tagline": "Dépenses, cartes et factures",
  "marketplace.plugin.ramp.description":
    "Ramp permet aux agents de travailler avec les données de dépenses, comme les transactions, les cartes et les factures, au nom de l’utilisateur connecté et dans les limites de ses autorisations. À la connexion, l’utilisateur choisit un accès complet ou en lecture seule.",
  "marketplace.plugin.ramp.app":
    "Transactions, cartes et factures, via le serveur MCP de Ramp, avec connexion par navigateur.",
  "marketplace.plugin.ramp.prompt.missingReceipts":
    "Lesquelles de mes transactions par carte de ce mois-ci n’ont pas de justificatif ?",
  "marketplace.plugin.ramp.prompt.departmentSpend":
    "Résumez les dépenses par carte de l’entreprise par service pour le dernier trimestre.",
  "marketplace.plugin.ramp.prompt.bills": "Quelles factures arrivent à échéance dans les deux prochaines semaines ?",
  "marketplace.plugin.readai.tagline": "Rapports et transcriptions de réunions",
  "marketplace.plugin.readai.description":
    "Read AI permet aux agents de rechercher et de lire les rapports de réunions, les résumés, les transcriptions et les actions à mener de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Read AI par le navigateur.",
  "marketplace.plugin.readai.app":
    "Rapports de réunions, transcriptions et actions à mener, via le serveur MCP de Read AI, avec connexion par navigateur.",
  "marketplace.plugin.readai.prompt.yesterday": "Résumez mes réunions d’hier.",
  "marketplace.plugin.readai.prompt.actionItems": "Quelles actions à mener m’ont été assignées cette semaine ?",
  "marketplace.plugin.readai.prompt.decision":
    "Qu’avons-nous décidé sur la date de lancement lors de la dernière synchro produit ?",
  "marketplace.plugin.readwise.tagline": "Passages surlignés et lectures enregistrées",
  "marketplace.plugin.readwise.description":
    "Readwise permet aux agents de rechercher dans les passages surlignés de l’utilisateur connecté et de lire les documents enregistrés dans Readwise Reader. Chaque utilisateur se connecte à son propre compte Readwise par le navigateur.",
  "marketplace.plugin.readwise.app":
    "Passages surlignés et documents Reader, via le serveur MCP de Readwise, avec connexion par navigateur.",
  "marketplace.plugin.readwise.prompt.topicHighlights":
    "Trouvez mes passages surlignés sur la formation des habitudes.",
  "marketplace.plugin.readwise.prompt.unread":
    "Qu’ai-je enregistré dans Reader cette semaine que je n’ai pas encore lu ?",
  "marketplace.plugin.readwise.prompt.bookSummary": "Résumez les passages surlignés du dernier livre que j’ai terminé.",
  "marketplace.plugin.refero.tagline": "Références de design d’interface",
  "marketplace.plugin.refero.description":
    "Refero permet aux agents de rechercher dans une bibliothèque d’écrans, de parcours et de styles d’applications et de sites web réels comme références de design. Il demande un abonnement Refero Pro.",
  "marketplace.plugin.refero.app":
    "Recherche de références de design, via le serveur MCP de Refero, avec connexion par navigateur.",
  "marketplace.plugin.refero.prompt.onboarding": "Trouvez des écrans d’accueil d’applications fintech.",
  "marketplace.plugin.refero.prompt.pricing": "Montrez-moi des pages de tarifs avec un sélecteur mensuel et annuel.",
  "marketplace.plugin.refero.prompt.emptyStates": "Trouvez des designs d’états vides pour un gestionnaire de tâches.",
  "marketplace.plugin.restream.tagline": "Diffusions en direct et enregistrements",
  "marketplace.plugin.restream.description":
    "Restream permet aux agents de lire et de gérer les événements de diffusion, les destinations, les enregistrements, les clips et les statistiques de diffusion dans le compte de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Restream par le navigateur.",
  "marketplace.plugin.restream.app":
    "Événements, destinations, enregistrements et statistiques, via le serveur MCP de Restream, avec connexion par navigateur.",
  "marketplace.plugin.restream.prompt.upcoming": "Listez mes prochaines diffusions planifiées.",
  "marketplace.plugin.restream.prompt.viewers":
    "Laquelle de mes destinations a eu le plus de spectateurs lors de ma dernière diffusion ?",
  "marketplace.plugin.restream.prompt.recordings":
    "Trouvez les enregistrements de mes diffusions de la semaine dernière.",
  "marketplace.plugin.riverside.tagline": "Enregistrements, clips et transcriptions",
  "marketplace.plugin.riverside.description":
    "Riverside permet aux agents de rechercher dans les transcriptions d’enregistrements, de créer des clips et de modifier des enregistrements dans les studios de l’utilisateur connecté. Il demande une offre Riverside Grow ou supérieure.",
  "marketplace.plugin.riverside.app":
    "Enregistrements, clips et transcriptions, via le serveur MCP de Riverside, avec connexion par navigateur.",
  "marketplace.plugin.riverside.prompt.findTopic":
    "Trouvez où mon invité a parlé de tarifs dans l’épisode de la semaine dernière.",
  "marketplace.plugin.riverside.prompt.clipIdeas":
    "Suggérez trois clips courts à partir de mon dernier enregistrement.",
  "marketplace.plugin.riverside.prompt.transcriptSummary":
    "Résumez la transcription de mon enregistrement le plus récent.",
  "marketplace.plugin.roam.tagline": "Notes en graphe et pages",
  "marketplace.plugin.roam.description":
    "Roam Research permet aux agents de rechercher, de lire et d’ajouter des blocs et des pages dans les graphes Roam de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Roam par le navigateur.",
  "marketplace.plugin.roam.app":
    "Recherche dans le graphe, pages et blocs, via le serveur MCP de Roam Research, avec connexion par navigateur.",
  "marketplace.plugin.roam.prompt.dailyNotes": "Qu’ai-je écrit dans mes notes quotidiennes cette semaine ?",
  "marketplace.plugin.roam.prompt.backlinks": "Trouvez tous les blocs qui renvoient vers [[Project Atlas]].",
  "marketplace.plugin.roam.prompt.addNotes":
    "Ajoutez à ma page du jour un bloc avec les notes de la réunion d’aujourd’hui.",
  "marketplace.plugin.runpod.tagline": "Pods GPU et serverless",
  "marketplace.plugin.runpod.description":
    "Runpod permet aux agents de lister et de gérer des pods, des points de terminaison serverless, des modèles et des volumes réseau dans le compte de l’utilisateur connecté. Les pods et les points de terminaison qu’un agent crée utilisent le crédit du compte.",
  "marketplace.plugin.runpod.app":
    "Pods, points de terminaison serverless, modèles et volumes, via le serveur MCP de Runpod, avec connexion par navigateur.",
  "marketplace.plugin.runpod.prompt.runningPods": "Listez mes pods en cours d’exécution et leurs types de GPU.",
  "marketplace.plugin.runpod.prompt.volumes": "Quels volumes réseau ai-je, et dans quels centres de données ?",
  "marketplace.plugin.runpod.prompt.templates": "Montrez les modèles que j’ai créés.",
  "marketplace.plugin.runway.tagline": "Génération d’images et de vidéos par IA",
  "marketplace.plugin.runway.description":
    "Runway permet aux agents de générer des images et des vidéos avec les modèles Runway dans le compte de l’utilisateur connecté. Chaque génération utilise des crédits du compte.",
  "marketplace.plugin.runway.app":
    "Génération d’images et de vidéos, via le serveur MCP de Runway, avec connexion par navigateur.",
  "marketplace.plugin.runway.prompt.productImage":
    "Générez une image carrée de produit représentant une tasse en céramique sur une table en bois.",
  "marketplace.plugin.runway.prompt.shortVideo": "Faites une vidéo de 5 secondes d’un bateau en papier sous la pluie.",
  "marketplace.plugin.runway.prompt.imageToVideo":
    "Transformez cette image en courte vidéo avec un lent panoramique de la caméra.",
  "marketplace.plugin.ryze.tagline": "Statistiques de campagnes publicitaires",
  "marketplace.plugin.ryze.description":
    "Ryze AI permet aux agents de lire et d’analyser la performance des campagnes Google Ads et Meta Ads dans les comptes publicitaires que l’utilisateur connecté relie à Ryze AI.",
  "marketplace.plugin.ryze.app":
    "Statistiques Google Ads et Meta Ads, via le serveur MCP de Ryze AI, avec connexion par navigateur.",
  "marketplace.plugin.ryze.prompt.costPerConversion":
    "Quelles campagnes Google Ads ont eu le coût par conversion le plus élevé la semaine dernière ?",
  "marketplace.plugin.ryze.prompt.metaRoas": "Comparez les dépenses et le ROAS de Meta Ads sur les 30 derniers jours.",
  "marketplace.plugin.ryze.prompt.lowPerformers":
    "Quels ensembles de publicités performent assez mal pour que je les revoie ?",
  "marketplace.plugin.salesloft.tagline": "Pipeline commercial et cadences",
  "marketplace.plugin.salesloft.description":
    "Salesloft permet aux agents de lire les personnes, les comptes, les cadences, les appels et les affaires dans l’espace de travail Salesloft de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Salesloft par le navigateur.",
  "marketplace.plugin.salesloft.app":
    "Personnes, comptes, cadences, appels et affaires, via le serveur MCP de Salesloft, avec connexion par navigateur.",
  "marketplace.plugin.salesloft.prompt.staleDeals":
    "Lesquelles de mes affaires n’ont eu aucune activité depuis deux semaines ?",
  "marketplace.plugin.salesloft.prompt.callSummary": "Résumez mon dernier appel avec le compte Acme.",
  "marketplace.plugin.salesloft.prompt.replies": "Quelles personnes de mes cadences ont répondu cette semaine ?",
  "marketplace.plugin.sanity.tagline": "Requêtes de contenu et documents",
  "marketplace.plugin.sanity.description":
    "Sanity permet aux agents d’exécuter des requêtes GROQ, de lire et de modifier des documents, et de rechercher dans la documentation Sanity dans les projets de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Sanity par le navigateur.",
  "marketplace.plugin.sanity.app":
    "Requêtes GROQ, documents et recherche dans la documentation, via le serveur MCP de Sanity, avec connexion par navigateur.",
  "marketplace.plugin.sanity.prompt.recentPosts":
    "Listez les articles de blog publiés ce mois-ci dans mon jeu de données de production.",
  "marketplace.plugin.sanity.prompt.groq": "Écrivez une requête GROQ pour tous les produits qui n’ont pas d’image.",
  "marketplace.plugin.sanity.prompt.draftDoc":
    'Rédigez un nouveau document d’article intitulé "Notes de version du printemps".',
  "marketplace.plugin.scrapecreators.tagline": "Données publiques des réseaux sociaux",
  "marketplace.plugin.scrapecreators.description":
    "Scrape Creators permet aux agents de lire les profils, les posts et les commentaires publics de plateformes sociales comme TikTok, Instagram et YouTube. À la connexion, l’utilisateur saisit une clé API Scrape Creators dans le navigateur, et chaque requête utilise des crédits du compte.",
  "marketplace.plugin.scrapecreators.app":
    "Profils et posts publics de réseaux sociaux, via le serveur MCP de Scrape Creators, avec connexion par navigateur.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts": "Récupérez les 10 derniers posts du compte Instagram @nasa.",
  "marketplace.plugin.scrapecreators.prompt.followers": "Comparez le nombre d’abonnés TikTok de @nike et de @adidas.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos": "Résumez les dernières vidéos de la chaîne YouTube MKBHD.",
  "marketplace.plugin.searchatlas.tagline": "Données SEO, de contenu et de publicité",
  "marketplace.plugin.searchatlas.description":
    "Search Atlas permet aux agents de lire les données SEO, d’audit de site, de contenu et de PPC dans le compte Search Atlas de l’utilisateur connecté.",
  "marketplace.plugin.searchatlas.app":
    "Données SEO, d’audit de site, de contenu et de PPC, via le serveur MCP de Search Atlas, avec connexion par navigateur.",
  "marketplace.plugin.searchatlas.prompt.lostRank": "Quels mots-clés de mon site ont perdu des places cette semaine ?",
  "marketplace.plugin.searchatlas.prompt.audit": "Résumez les principaux problèmes de mon dernier audit de site.",
  "marketplace.plugin.searchatlas.prompt.outline": "Rédigez un plan pour un article de blog sur le SEO local.",
  "marketplace.plugin.semrush.tagline": "Données SEO et de trafic",
  "marketplace.plugin.semrush.description":
    "Semrush permet aux agents de lire les données de mots-clés, de domaines, de backlinks et de trafic avec le compte Semrush de l’utilisateur connecté. Les requêtes utilisent les unités d’API de ce compte.",
  "marketplace.plugin.semrush.app":
    "Données de mots-clés, de domaines, de backlinks et de trafic, via le serveur MCP de Semrush, avec connexion par navigateur.",
  "marketplace.plugin.semrush.prompt.competitors":
    "Quels domaines concurrencent notion.so dans la recherche organique ?",
  "marketplace.plugin.semrush.prompt.longTail":
    "Trouvez des mots-clés de longue traîne sur les chaussures de course qui sont peu difficiles.",
  "marketplace.plugin.semrush.prompt.backlinks": "Comparez les profils de backlinks d’asana.com et de monday.com.",
  "marketplace.plugin.seranking.tagline": "Données SEO et audits de site",
  "marketplace.plugin.seranking.description":
    "SE Ranking permet aux agents de lire les données de mots-clés, de backlinks, de concurrents et d’audit de site avec le compte SE Ranking de l’utilisateur connecté.",
  "marketplace.plugin.seranking.app":
    "Données de mots-clés, de backlinks, de concurrents et d’audit, via le serveur MCP de SE Ranking, avec connexion par navigateur.",
  "marketplace.plugin.seranking.prompt.rankings": "Comment mes mots-clés suivis ont-ils évolué cette semaine ?",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "Sur quels mots-clés mon principal concurrent est-il classé alors que je ne le suis pas ?",
  "marketplace.plugin.seranking.prompt.auditErrors": "Listez les erreurs les plus graves de mon dernier audit de site.",
  "marketplace.plugin.servicem8.tagline": "Interventions de service sur le terrain",
  "marketplace.plugin.servicem8.description":
    "ServiceM8 permet aux agents de consulter et de mettre à jour des interventions, des clients, des devis et des plannings dans le compte ServiceM8 de l’utilisateur connecté.",
  "marketplace.plugin.servicem8.app":
    "Interventions, clients, devis et planning, via le serveur MCP de ServiceM8, avec connexion par navigateur.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "Quelles interventions sont planifiées pour demain ?",
  "marketplace.plugin.servicem8.prompt.openQuotes":
    "Listez les devis envoyés ce mois-ci qui ne sont pas encore acceptés.",
  "marketplace.plugin.servicem8.prompt.jobNote":
    "Rédigez une note d’intervention pour la réparation de plomberie au 12 King Street.",
  "marketplace.plugin.smartlead.tagline": "Campagnes d’e-mails à froid",
  "marketplace.plugin.smartlead.description":
    "Smartlead permet aux agents de lire et de gérer des campagnes d’e-mails, des prospects et des comptes d’envoi, et de vérifier les statistiques de campagne et la délivrabilité, dans le compte Smartlead de l’utilisateur connecté.",
  "marketplace.plugin.smartlead.app":
    "Campagnes, prospects et délivrabilité, via le serveur MCP de Smartlead, avec connexion par navigateur.",
  "marketplace.plugin.smartlead.prompt.replyRates":
    "Quelles campagnes ont eu le meilleur taux de réponse la semaine dernière ?",
  "marketplace.plugin.smartlead.prompt.warmup": "Lesquels de mes comptes e-mail ont des problèmes de préchauffage ?",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "Rédigez une séquence de relance en trois étapes pour une nouvelle campagne, mais ne la démarrez pas.",
  "marketplace.plugin.snaptrade.tagline": "Données de portefeuille de courtage",
  "marketplace.plugin.snaptrade.description":
    "SnapTrade permet aux agents de lire les soldes, les positions, les ordres et l’activité des comptes de courtage que l’utilisateur connecté relie à SnapTrade. Ce serveur est en lecture seule et ne peut pas passer d’ordres.",
  "marketplace.plugin.snaptrade.app":
    "Soldes, positions, ordres et activité, via le serveur MCP de SnapTrade, avec connexion par navigateur.",
  "marketplace.plugin.snaptrade.prompt.positions": "Résumez mes positions sur tous mes comptes de courtage connectés.",
  "marketplace.plugin.snaptrade.prompt.balances":
    "Combien de liquidités y a-t-il sur chacun de mes comptes de courtage ?",
  "marketplace.plugin.snaptrade.prompt.activity": "Quels dividendes ai-je reçus le mois dernier ?",
  "marketplace.plugin.sonarqube.tagline": "Qualité du code et problèmes de sécurité",
  "marketplace.plugin.sonarqube.description":
    "SonarQube Cloud permet aux agents de lire les problèmes, les points sensibles de sécurité, l’état de la quality gate et les métriques des projets dans les organisations de l’utilisateur connecté. Cette adresse est pour la région EU de SonarQube Cloud.",
  "marketplace.plugin.sonarqube.app":
    "Problèmes, points sensibles de sécurité et quality gates, via le serveur MCP de SonarQube Cloud, avec connexion par navigateur.",
  "marketplace.plugin.sonarqube.prompt.qualityGate":
    "La quality gate a-t-elle réussi sur la branche main de mon projet ?",
  "marketplace.plugin.sonarqube.prompt.criticalIssues":
    "Listez les problèmes critiques de mon projet qui sont encore ouverts.",
  "marketplace.plugin.sonarqube.prompt.hotspot":
    "Expliquez le point sensible de sécurité le plus récent de mon projet et suggérez une correction.",
  "marketplace.plugin.spacefast.tagline": "Publier des pages comme Spaces",
  "marketplace.plugin.spacefast.description":
    "Spacefast permet aux agents de publier des sites web, des rapports et des tableaux de bord comme Spaces, et de lister et de mettre à jour les Spaces de l’utilisateur connecté.",
  "marketplace.plugin.spacefast.app":
    "Publication et mises à jour de Spaces, via le serveur MCP de Spacefast, avec connexion par navigateur.",
  "marketplace.plugin.spacefast.prompt.publishReport": "Publiez ce rapport comme Space.",
  "marketplace.plugin.spacefast.prompt.listSpaces":
    "Listez mes Spaces et la date de la dernière mise à jour de chacun.",
  "marketplace.plugin.spacefast.prompt.bakerySite":
    "Faites un site d’une page pour ma boulangerie et publiez-le comme Space.",
  "marketplace.plugin.speko.tagline": "Agents vocaux IA",
  "marketplace.plugin.speko.description":
    "Speko permet aux agents de créer et de gérer des agents vocaux IA, et de lire leurs appels, leurs sessions, leurs bases de connaissances et leurs évaluations, dans le compte Speko de l’utilisateur connecté.",
  "marketplace.plugin.speko.app":
    "Agents vocaux, appels et bases de connaissances, via le serveur MCP de Speko, avec connexion par navigateur.",
  "marketplace.plugin.speko.prompt.listAgents": "Listez mes agents vocaux et leurs numéros de téléphone.",
  "marketplace.plugin.speko.prompt.todayCalls": "Résumez les appels traités aujourd’hui par mon agent de support.",
  "marketplace.plugin.speko.prompt.draftPrompt":
    "Rédigez un prompt système pour un agent vocal qui prend des rendez-vous chez le dentiste.",
  "marketplace.plugin.square.tagline": "Paiements, commandes et catalogue",
  "marketplace.plugin.square.description":
    "Square permet aux agents de lire et de gérer les paiements, les commandes, les articles du catalogue, les clients et les stocks dans le compte Square du vendeur connecté.",
  "marketplace.plugin.square.app":
    "Paiements, commandes, catalogue et clients, via le serveur MCP de Square, avec connexion par navigateur.",
  "marketplace.plugin.square.prompt.sales": "Quel a été le total de mes ventes hier ?",
  "marketplace.plugin.square.prompt.lowStock": "Quels articles du catalogue sont en stock faible ?",
  "marketplace.plugin.square.prompt.regulars": "Quels clients sont venus plus de cinq fois ce mois-ci ?",
  "marketplace.plugin.statsig.tagline": "Feature gates et expériences",
  "marketplace.plugin.statsig.description":
    "Statsig permet aux agents de consulter les feature gates, les configurations dynamiques, les expériences et les métriques d’un projet Statsig, et de rédiger des modifications auxquelles les règles de revue du projet s’appliquent toujours. Chaque utilisateur se connecte à son propre compte Statsig par le navigateur.",
  "marketplace.plugin.statsig.app":
    "Consultation et modification des feature gates, des expériences et des métriques, via le serveur MCP de Statsig, avec connexion par navigateur.",
  "marketplace.plugin.statsig.prompt.staleGates":
    "Quelles feature gates sont déployées à 100 % depuis plus d’un mois et peuvent être nettoyées ?",
  "marketplace.plugin.statsig.prompt.experimentResults":
    "Résumez les résultats de l’expérience sur le paiement jusqu’à présent.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "Rédigez une nouvelle feature gate pour la page de recherche bêta qui cible uniquement les utilisateurs internes.",
  "marketplace.plugin.sunsama.tagline": "Planification quotidienne et tâches",
  "marketplace.plugin.sunsama.description":
    "Sunsama permet aux agents de lire le plan du jour, de créer et de mettre à jour des tâches et des sous-tâches, et de les organiser en canaux. Chaque utilisateur se connecte à son propre compte Sunsama par le navigateur.",
  "marketplace.plugin.sunsama.app":
    "Gestion du plan du jour, des tâches et des sous-tâches, via le serveur MCP de Sunsama, avec connexion par navigateur.",
  "marketplace.plugin.sunsama.prompt.today": "Qu’y a-t-il à mon programme aujourd’hui, et combien de temps est prévu ?",
  "marketplace.plugin.sunsama.prompt.backlog": "Quelles tâches de mon backlog n’ont pas d’estimation de temps ?",
  "marketplace.plugin.sunsama.prompt.addTask":
    "Ajoutez une tâche pour demain pour relire le budget trimestriel, avec une estimation de 30 minutes.",
  "marketplace.plugin.superhuman.tagline": "E-mail et calendrier",
  "marketplace.plugin.superhuman.description":
    "Superhuman Mail permet aux agents de rechercher dans la boîte de réception, de lire des fils, de rédiger des réponses et de consulter les événements du calendrier dans le compte Superhuman connecté. Les brouillons apparaissent dans Superhuman Mail pour que l’utilisateur les relise.",
  "marketplace.plugin.superhuman.app":
    "Recherche dans la boîte de réception, lecture de fils, brouillons de réponses et consultation du calendrier, via le serveur MCP de Superhuman, avec connexion par navigateur.",
  "marketplace.plugin.superhuman.prompt.inboxSummary":
    "Résumez les e-mails non lus de ce matin qui demandent une réponse.",
  "marketplace.plugin.superhuman.prompt.findThread":
    "Trouvez le dernier fil avec l’agence de design sur la date de lancement.",
  "marketplace.plugin.superhuman.prompt.draftReply":
    "Rédigez une réponse à Anna qui propose une réunion jeudi après-midi.",
  "marketplace.plugin.superme.tagline": "Conseils de personnes expérimentées",
  "marketplace.plugin.superme.description":
    "SuperMe permet aux agents de poser des questions à des profils d’IA que des professionnels entraînent sur leurs propres écrits et leur propre travail, et d’obtenir des réponses fondées sur leur expérience. Chaque utilisateur se connecte à son propre compte SuperMe par le navigateur.",
  "marketplace.plugin.superme.app":
    "Questions aux profils d’IA d’experts, via le serveur MCP de SuperMe, avec connexion par navigateur.",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "Demandez à des personnes qui ont dirigé des startups B2B comment elles ont fixé leurs premiers prix.",
  "marketplace.plugin.superme.prompt.hiring":
    "Que disent les responsables d’ingénierie expérimentés sur le recrutement du premier ingénieur plateforme ?",
  "marketplace.plugin.superme.prompt.fundraise":
    "Trouvez des personnes qui ont levé un tour d’amorçage et résumez leurs conseils sur les points d’information aux investisseurs.",
  "marketplace.plugin.supermemory.tagline": "Mémoire entre les conversations",
  "marketplace.plugin.supermemory.description":
    "Supermemory permet aux agents d’enregistrer des faits et des préférences, et de s’en souvenir plus tard dans d’autres conversations et d’autres outils. Chaque utilisateur se connecte à son propre compte Supermemory par le navigateur.",
  "marketplace.plugin.supermemory.app":
    "Enregistrement et rappel de souvenirs, via le serveur MCP de Supermemory, avec connexion par navigateur.",
  "marketplace.plugin.supermemory.prompt.recall": "Que retenez-vous de mes préférences pour les revues de code ?",
  "marketplace.plugin.supermemory.prompt.save":
    "Souvenez-vous que la base de données de préproduction passe dans la nouvelle région la semaine prochaine.",
  "marketplace.plugin.supermemory.prompt.project":
    "Qu’avons-nous décidé le mois dernier sur le projet d’accueil des nouveaux utilisateurs ?",
  "marketplace.plugin.svelte.tagline": "Documentation Svelte et SvelteKit",
  "marketplace.plugin.svelte.description":
    "Svelte donne aux agents la documentation à jour de Svelte 5 et de SvelteKit, vérifie les composants Svelte à la recherche de problèmes et crée des liens Playground. Il ne demande ni compte ni clé.",
  "marketplace.plugin.svelte.app":
    "Documentation Svelte, vérification de composants et liens Playground, via le serveur MCP de Svelte, sans connexion.",
  "marketplace.plugin.svelte.prompt.runes": "Comment migrer ce composant des stores vers les runes ?",
  "marketplace.plugin.svelte.prompt.autofix":
    "Vérifiez les problèmes de ce composant Svelte et suggérez des corrections.",
  "marketplace.plugin.svelte.prompt.load": "Comment charger des données côté serveur dans une page SvelteKit ?",
  "marketplace.plugin.syncro.tagline": "Tickets et actifs MSP",
  "marketplace.plugin.syncro.description":
    "Syncro permet aux agents de lire et de mettre à jour des tickets, des clients, des actifs et des factures dans le compte Syncro PSA et RMM. Chaque utilisateur se connecte à son propre compte Syncro par le navigateur.",
  "marketplace.plugin.syncro.app":
    "Accès aux tickets, aux clients, aux actifs et aux factures, via le serveur MCP de Syncro, avec connexion par navigateur.",
  "marketplace.plugin.syncro.prompt.openTickets": "Quels tickets ouverts n’ont pas été mis à jour depuis trois jours ?",
  "marketplace.plugin.syncro.prompt.customerAssets":
    "Listez les actifs du client Acme Dental et leur dernier check-in.",
  "marketplace.plugin.syncro.prompt.ticketNote":
    "Rédigez une note sur le ticket de l’imprimante qui résume les étapes réalisées jusqu’ici.",
  "marketplace.plugin.tableau.tagline": "Analytique Tableau Cloud",
  "marketplace.plugin.tableau.description":
    "Tableau permet aux agents de trouver des sources de données publiées, de les interroger, et de lire des classeurs, des vues et des métriques Pulse sur Tableau Cloud avec les autorisations de l’utilisateur connecté. Chaque utilisateur se connecte à son propre site Tableau Cloud par le navigateur.",
  "marketplace.plugin.tableau.app":
    "Requêtes sur les sources de données, consultation de classeurs et de vues, et métriques Pulse, via le serveur MCP de Tableau, avec connexion par navigateur.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "Quelle région a eu les ventes les plus élevées le dernier trimestre dans la source de données Superstore ?",
  "marketplace.plugin.tableau.prompt.findDashboard":
    "Trouvez les tableaux de bord sur le churn des clients et dites-moi qui en est responsable.",
  "marketplace.plugin.tableau.prompt.metricTrend":
    "Comment la métrique des utilisateurs actifs par semaine a-t-elle évolué le mois dernier ?",
  "marketplace.plugin.tavily.tagline": "Recherche web pour les agents",
  "marketplace.plugin.tavily.description":
    "Tavily permet aux agents de rechercher sur le web, d’extraire le contenu de pages et d’explorer ou de cartographier un site. Chaque utilisateur se connecte à son propre compte Tavily par le navigateur, et les recherches utilisent les crédits de ce compte.",
  "marketplace.plugin.tavily.app":
    "Recherche web, extraction de pages et exploration de sites, via le serveur MCP de Tavily, avec connexion par navigateur.",
  "marketplace.plugin.tavily.prompt.news":
    "Cherchez les actualités de cette semaine sur la réglementation européenne de l’IA et résumez-les avec les sources.",
  "marketplace.plugin.tavily.prompt.extract": "Extrayez la grille tarifaire de la page de tarifs du fournisseur.",
  "marketplace.plugin.tavily.prompt.siteMap":
    "Cartographiez le site de documentation et listez les pages sur l’authentification.",
  "marketplace.plugin.tessie.tagline": "Données des véhicules Tesla",
  "marketplace.plugin.tessie.description":
    "Tessie permet aux agents de lire l’état des véhicules Tesla de l’utilisateur, comme la batterie, la recharge, la position et l’historique des trajets, et d’envoyer les commandes de véhicule que le compte autorise. Chaque utilisateur se connecte avec un jeton d’accès de son propre compte Tessie. Le jeton peut contrôler les véhicules : ne le donnez qu’aux agents de confiance.",
  "marketplace.plugin.tessie.app":
    "État du véhicule, historique des trajets et commandes du véhicule, via le serveur MCP de Tessie, avec un jeton d’accès.",
  "marketplace.plugin.tessie.prompt.battery":
    "Quels sont le niveau de batterie et l’autonomie de ma voiture en ce moment ?",
  "marketplace.plugin.tessie.prompt.drives":
    "Résumez mes trajets de la semaine dernière, avec la distance et l’énergie utilisée.",
  "marketplace.plugin.tessie.prompt.charging": "Combien ai-je rechargé à la maison ce mois-ci ?",
  "marketplace.plugin.tinyfish.tagline": "Recherche et navigation web",
  "marketplace.plugin.tinyfish.description":
    "TinyFish permet aux agents de rechercher sur le web, de récupérer des pages et d’exécuter des agents de navigateur qui naviguent sur des sites et extraient des données. Chaque utilisateur se connecte à son propre compte TinyFish par le navigateur, et les exécutions du navigateur et des agents utilisent les crédits de ce compte.",
  "marketplace.plugin.tinyfish.app":
    "Recherche web, récupération de pages et agents de navigateur, via le serveur MCP de TinyFish, avec connexion par navigateur.",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "Comparez les prix affichés de ce modèle d’ordinateur portable sur trois sites de vente.",
  "marketplace.plugin.tinyfish.prompt.extractList":
    "Collectez les noms et les dates des prochains événements de ce site de conférence.",
  "marketplace.plugin.tinyfish.prompt.search": "Cherchez des avis récents sur les bureaux assis-debout et résumez-les.",
  "marketplace.plugin.tradingview.tagline": "Données de marché et analyses",
  "marketplace.plugin.tradingview.description":
    "TradingView permet aux agents de lire les données de marché et les analyses des symboles, comme les prix et les indicateurs techniques, avec le compte TradingView connecté. Il ne passe pas d’ordres.",
  "marketplace.plugin.tradingview.app":
    "Données de marché et analyse technique, via le serveur MCP de TradingView, avec connexion par navigateur.",
  "marketplace.plugin.tradingview.prompt.symbolOverview":
    "Donnez-moi un aperçu de l’évolution du cours d’AAPL sur le dernier mois.",
  "marketplace.plugin.tradingview.prompt.indicators":
    "Que montrent le RSI et les moyennes mobiles pour BTCUSD sur le graphique journalier ?",
  "marketplace.plugin.tradingview.prompt.compare":
    "Comparez la performance depuis le début de l’année du S&P 500 et du Nasdaq 100.",
  "marketplace.plugin.transcriptapi.tagline": "Transcriptions YouTube",
  "marketplace.plugin.transcriptapi.description":
    "TranscriptAPI permet aux agents d’obtenir les transcriptions de vidéos YouTube et de rechercher des vidéos et des chaînes YouTube. Chaque utilisateur se connecte à son propre compte TranscriptAPI par le navigateur, et les requêtes utilisent les crédits de ce compte.",
  "marketplace.plugin.transcriptapi.app":
    "Transcriptions YouTube et recherche de vidéos, via le serveur MCP de TranscriptAPI, avec connexion par navigateur.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "Récupérez la transcription de cette vidéo YouTube et résumez les points principaux.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "Trouvez ce que l’intervenant dit sur les tarifs dans cette conférence, avec les horodatages.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos":
    "Listez les dernières vidéos de cette chaîne et leurs sujets.",
  "marketplace.plugin.truthifi.tagline": "Analyses des comptes d’investissement",
  "marketplace.plugin.truthifi.description":
    "Truthifi permet aux agents de lire les comptes d’investissement liés de l’utilisateur, leurs avoirs, leurs frais et leur performance. L’accès est en lecture seule, et chaque utilisateur se connecte à son propre compte Truthifi par le navigateur.",
  "marketplace.plugin.truthifi.app":
    "Données de comptes d’investissement en lecture seule, via le serveur MCP de Truthifi, avec connexion par navigateur.",
  "marketplace.plugin.truthifi.prompt.allocation": "Quelle est ma répartition d’actifs actuelle sur tous mes comptes ?",
  "marketplace.plugin.truthifi.prompt.fees": "Lesquels de mes fonds ont les frais les plus élevés ?",
  "marketplace.plugin.truthifi.prompt.performance":
    "Comment mon portefeuille a-t-il performé cette année par rapport à l’an dernier ?",
  "marketplace.plugin.turso.tagline": "Bases de données Turso Cloud",
  "marketplace.plugin.turso.description":
    "Turso permet aux agents de lister et de gérer les bases de données d’un compte Turso Cloud et d’y exécuter du SQL. Chaque utilisateur se connecte à son propre compte Turso par le navigateur.",
  "marketplace.plugin.turso.app":
    "Gestion de bases de données et requêtes SQL, via le serveur MCP de Turso, avec connexion par navigateur.",
  "marketplace.plugin.turso.prompt.listDbs": "Listez mes bases de données Turso et les régions où elles tournent.",
  "marketplace.plugin.turso.prompt.schema": "Montrez le schéma des tables de la base app.",
  "marketplace.plugin.turso.prompt.query":
    "Combien d’utilisateurs se sont inscrits ces sept derniers jours, d’après la table users ?",
  "marketplace.plugin.twilioDocs.tagline": "Documentation de l’API Twilio",
  "marketplace.plugin.twilioDocs.description":
    "Twilio Docs permet aux agents de rechercher dans la documentation Twilio et de lire les schémas complets des paramètres des opérations de l’API Twilio, comme Messaging, Voice et Verify. Il ne demande ni compte ni clé.",
  "marketplace.plugin.twilioDocs.app":
    "Recherche dans la documentation Twilio et dans les schémas d’API, via le serveur MCP de Twilio, sans connexion.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "Quels paramètres l’API Twilio demande-t-elle pour envoyer un SMS avec un rappel d’état ?",
  "marketplace.plugin.twilioDocs.prompt.verify":
    "Comment démarrer et vérifier une vérification de téléphone avec Twilio Verify ?",
  "marketplace.plugin.twilioDocs.prompt.a2p": "Que dois-je enregistrer pour la messagerie A2P 10DLC aux États-Unis ?",
  "marketplace.plugin.typeform.tagline": "Formulaires et réponses",
  "marketplace.plugin.typeform.description":
    "Typeform permet aux agents de créer et de modifier des formulaires, et de lire et d’analyser les réponses aux formulaires dans le compte connecté. Chaque utilisateur se connecte à son propre compte Typeform par le navigateur.",
  "marketplace.plugin.typeform.app":
    "Création de formulaires et analyse des réponses, via le serveur MCP de Typeform, avec connexion par navigateur.",
  "marketplace.plugin.typeform.prompt.summarizeResponses":
    "Résumez les réponses au formulaire d’avis clients de ce mois-ci.",
  "marketplace.plugin.typeform.prompt.draftForm":
    "Rédigez un formulaire d’inscription à un événement en cinq questions.",
  "marketplace.plugin.typeform.prompt.lowScores":
    "Quels répondants ont donné une note inférieure à 6, et qu’ont-ils dit ?",
  "marketplace.plugin.typefully.tagline": "Brouillons de posts sociaux",
  "marketplace.plugin.typefully.description":
    "Typefully permet aux agents de rédiger et de modifier des brouillons, de gérer la file de publication et de planifier des posts pour les comptes sociaux de l’utilisateur connecté. Chaque utilisateur se connecte à son propre compte Typefully par le navigateur.",
  "marketplace.plugin.typefully.app":
    "Rédaction de brouillons, gestion de la file et planification, via le serveur MCP de Typefully, avec connexion par navigateur.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "Rédigez un fil sur ce que nous avons livré cette semaine à partir de ces notes de version.",
  "marketplace.plugin.typefully.prompt.queue": "Quels posts sont dans ma file pour les sept prochains jours ?",
  "marketplace.plugin.typefully.prompt.rewrite":
    "Réécrivez mon dernier brouillon pour qu’il soit plus court et plus clair.",
  "marketplace.plugin.ubersuggest.tagline": "Recherche de mots-clés SEO",
  "marketplace.plugin.ubersuggest.description":
    "Ubersuggest permet aux agents de lire des idées de mots-clés, les volumes de recherche, le trafic des domaines, les backlinks et les données d’audit de site. L’accès est en lecture seule, et chaque utilisateur se connecte à son propre compte Ubersuggest par le navigateur.",
  "marketplace.plugin.ubersuggest.app":
    "Données de mots-clés, de trafic, de backlinks et d’audit de site, via le serveur MCP de NP Digital, avec connexion par navigateur.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "Trouvez des idées de mots-clés pour un logiciel de gestion de projet avec leur volume de recherche.",
  "marketplace.plugin.ubersuggest.prompt.competitor":
    "Quelles sont les pages principales du domaine d’un concurrent selon le trafic estimé ?",
  "marketplace.plugin.ubersuggest.prompt.backlinks":
    "Résumez les backlinks de mon site et les domaines référents les plus forts.",
  "marketplace.plugin.upwork.tagline": "Missions et talents freelances",
  "marketplace.plugin.upwork.description":
    "Upwork permet aux agents de rechercher des missions et des freelances, de rédiger des offres de mission, et de revoir des propositions et des contrats dans le compte Upwork connecté. Chaque utilisateur se connecte à son propre compte Upwork par le navigateur.",
  "marketplace.plugin.upwork.app":
    "Recherche de missions et de talents, brouillons d’offres et revue de propositions, via le serveur MCP d’Upwork, avec connexion par navigateur.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "Trouvez des développeurs React freelances avec de bons avis et un tarif inférieur à 80 $ de l’heure.",
  "marketplace.plugin.upwork.prompt.draftJob":
    "Rédigez une offre de mission pour un projet de création de logo de deux semaines.",
  "marketplace.plugin.upwork.prompt.proposals":
    "Résumez les propositions reçues pour ma mission de saisie de données et classez-les.",
  "marketplace.plugin.videogen.tagline": "Création de vidéos par IA",
  "marketplace.plugin.videogen.description":
    "VideoGen permet aux agents de créer des vidéos, des images, des voix off et de la musique à partir d’un script ou d’une demande dans le compte VideoGen connecté. Chaque utilisateur se connecte à son propre compte VideoGen par le navigateur.",
  "marketplace.plugin.videogen.app":
    "Génération de vidéos, d’images et de voix off, via le serveur MCP de VideoGen, avec connexion par navigateur.",
  "marketplace.plugin.videogen.prompt.explainer":
    "Faites une vidéo explicative de 60 secondes à partir de cette description de produit.",
  "marketplace.plugin.videogen.prompt.voiceover": "Créez une voix off pour ce script avec une voix calme et claire.",
  "marketplace.plugin.videogen.prompt.socialClip":
    "Transformez cet article de blog en courte vidéo verticale pour les réseaux sociaux.",
  "marketplace.plugin.vidiq.tagline": "Recherche et statistiques YouTube",
  "marketplace.plugin.vidiq.description":
    "vidIQ permet aux agents de lire les statistiques de chaînes et de vidéos YouTube, les données de mots-clés et les tendances. L’accès est en lecture seule, et chaque utilisateur se connecte à son propre compte vidIQ par le navigateur.",
  "marketplace.plugin.vidiq.app":
    "Statistiques de chaînes YouTube et recherche de mots-clés, via le serveur MCP de vidIQ, avec connexion par navigateur.",
  "marketplace.plugin.vidiq.prompt.topVideos":
    "Lesquelles de mes vidéos ont eu le plus de vues ces 90 derniers jours ?",
  "marketplace.plugin.vidiq.prompt.keywords":
    "Trouvez des idées de mots-clés pour une vidéo sur l’expresso à la maison avec leur concurrence.",
  "marketplace.plugin.vidiq.prompt.competitors":
    "Comparez la croissance de ma chaîne avec celle de deux chaînes similaires.",
  "marketplace.plugin.webflow.tagline": "Sites et contenus CMS",
  "marketplace.plugin.webflow.description":
    "Webflow permet aux agents de lire et de mettre à jour des sites, des pages et des collections CMS dans les espaces de travail Webflow que l’utilisateur connecté autorise. Chaque utilisateur se connecte à son propre compte Webflow par le navigateur.",
  "marketplace.plugin.webflow.app":
    "Gestion des sites, des pages et du CMS, via le serveur MCP de Webflow, avec connexion par navigateur.",
  "marketplace.plugin.webflow.prompt.cmsItems":
    "Listez les éléments en brouillon de la collection du blog et la date de leur dernière modification.",
  "marketplace.plugin.webflow.prompt.seoCheck": "Quelles pages de mon site n’ont pas de méta-description ?",
  "marketplace.plugin.webflow.prompt.draftPost":
    "Créez un brouillon d’article de blog dans le CMS à partir de ces notes.",
  "marketplace.plugin.wellnessproject.tagline": "Données de forme et de santé",
  "marketplace.plugin.wellnessproject.description":
    "Wellness Project permet aux agents de lire et d’enregistrer des entraînements, la nutrition, le sommeil, les mesures corporelles et les données d’appareils connectés dans le compte connecté. Chaque utilisateur se connecte à son propre compte Wellness Project par le navigateur.",
  "marketplace.plugin.wellnessproject.app":
    "Données d’entraînement, de nutrition, de sommeil et d’appareils connectés, via le serveur MCP de Wellness Project, avec connexion par navigateur.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek":
    "Résumez mon volume d’entraînement de cette semaine par rapport à la semaine dernière.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "Comment mon sommeil a-t-il évolué le mois dernier ?",
  "marketplace.plugin.wellnessproject.prompt.logWorkout":
    "Enregistrez l’entraînement d’aujourd’hui : 5 séries de 5 squats à 100 kg.",
  "marketplace.plugin.whop.tagline": "Produits numériques et abonnements",
  "marketplace.plugin.whop.description":
    "Whop permet aux agents de lire et de modifier les données en direct du compte Whop connecté, comme les produits, les abonnements et les paiements, et de rechercher dans la documentation pour développeurs de Whop. Chaque utilisateur se connecte à son propre compte Whop par le navigateur.",
  "marketplace.plugin.whop.app":
    "Données Whop en direct et recherche dans la documentation, via le serveur MCP de Whop, avec connexion par navigateur.",
  "marketplace.plugin.whop.prompt.members": "Combien d’abonnements actifs chacun de mes produits a-t-il ?",
  "marketplace.plugin.whop.prompt.revenue": "Résumez les paiements des 30 derniers jours par produit.",
  "marketplace.plugin.whop.prompt.apiDocs":
    "Comment vérifier un webhook Whop dans mon application ? Consultez la documentation.",
  "marketplace.plugin.windsor.tagline": "Données marketing de nombreuses sources",
  "marketplace.plugin.windsor.description":
    "Windsor.ai permet aux agents d’interroger les données marketing et d’analytique des sources connectées au compte Windsor.ai de l’utilisateur, comme Google Ads, Meta Ads, GA4 et HubSpot. Chaque utilisateur se connecte à son propre compte Windsor.ai par le navigateur.",
  "marketplace.plugin.windsor.app":
    "Requêtes sur les données marketing et d’analytique, via le serveur MCP de Windsor.ai, avec connexion par navigateur.",
  "marketplace.plugin.windsor.prompt.adSpend":
    "Comparez les dépenses publicitaires et les conversions de Google Ads et de Meta Ads le mois dernier.",
  "marketplace.plugin.windsor.prompt.campaigns":
    "Quelles campagnes ont eu le coût d’acquisition le plus élevé ce trimestre ?",
  "marketplace.plugin.windsor.prompt.traffic": "Résumez les sessions GA4 par canal sur les 30 derniers jours.",
  "marketplace.plugin.withings.tagline": "Mesures de santé",
  "marketplace.plugin.withings.description":
    "Withings permet aux agents de lire le poids, la composition corporelle, la tension artérielle, le sommeil et les données d’activité de l’utilisateur, et d’enregistrer des mesures après son approbation. Il demande un abonnement Withings+ actif, et chaque utilisateur se connecte à son propre compte Withings par le navigateur.",
  "marketplace.plugin.withings.app":
    "Données de poids, de tension artérielle, de sommeil et d’activité, via le serveur MCP de Withings, avec connexion par navigateur.",
  "marketplace.plugin.withings.prompt.weightTrend": "Comment mon poids a-t-il évolué ces trois derniers mois ?",
  "marketplace.plugin.withings.prompt.bloodPressure":
    "Résumez mes mesures de tension artérielle du dernier mois pour mon médecin.",
  "marketplace.plugin.withings.prompt.sleepSteps": "Ai-je mieux dormi les jours où j’ai marché plus de 8 000 pas ?",
  "marketplace.plugin.wix.tagline": "Sites Wix et documentation pour développeurs",
  "marketplace.plugin.wix.description":
    "Wix permet aux agents de rechercher dans la documentation pour développeurs de Wix, de lister les sites du compte connecté et d’appeler les API Wix sur un site choisi. Chaque utilisateur se connecte à son propre compte Wix par le navigateur.",
  "marketplace.plugin.wix.app":
    "Recherche dans la documentation Wix, consultation de sites et appels d’API de site, via le serveur MCP de Wix, avec connexion par navigateur.",
  "marketplace.plugin.wix.prompt.listSites":
    "Listez les sites de mon compte Wix et la date de la dernière publication de chacun.",
  "marketplace.plugin.wix.prompt.apiDocs":
    "Comment interroger les produits de la boutique avec l’API REST de Wix ? Montrez un exemple de requête.",
  "marketplace.plugin.wix.prompt.bookings": "Quels services Bookings mon site propose-t-il, et combien coûte chacun ?",
  "marketplace.plugin.wordpress.tagline": "Sites et articles WordPress.com",
  "marketplace.plugin.wordpress.description":
    "WordPress.com permet aux agents de lire les articles, les pages, les commentaires et les réglages du site, et de rédiger du contenu sur les sites du compte connecté. Chaque utilisateur se connecte à son propre compte WordPress.com par le navigateur et choisit un accès complet ou en lecture seule.",
  "marketplace.plugin.wordpress.app":
    "Accès aux sites, aux articles et aux commentaires, via le serveur MCP de WordPress.com, avec connexion par navigateur.",
  "marketplace.plugin.wordpress.prompt.recentPosts":
    "Listez mes dix articles les plus récents et leur état de publication.",
  "marketplace.plugin.wordpress.prompt.comments": "Quels commentaires de mon site attendent une modération ?",
  "marketplace.plugin.wordpress.prompt.draftPost":
    "Rédigez un article sur nos horaires d’ouverture de printemps, mais ne le publiez pas.",
  "marketplace.plugin.workable.tagline": "Pipeline de recrutement et RH",
  "marketplace.plugin.workable.description":
    "Workable permet aux agents de consulter les offres, les candidats et les étapes du pipeline, et de lire les dossiers des employés et des congés dans le compte connecté. Les autorisations Workable de l’utilisateur connecté limitent ce que l’agent peut voir et faire.",
  "marketplace.plugin.workable.app":
    "Accès aux offres, aux candidats et aux dossiers RH, via le serveur MCP de Workable, avec connexion par navigateur.",
  "marketplace.plugin.workable.prompt.openJobs": "Listez nos offres ouvertes et le nombre de candidats à chaque étape.",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "Résumez les candidats à l’étape d’entretien pour l’offre d’ingénieur backend.",
  "marketplace.plugin.workable.prompt.timeOff": "Qui dans l’équipe est en congé la semaine prochaine ?",
  "marketplace.plugin.workos.tagline": "Administration de l’authentification et du SSO",
  "marketplace.plugin.workos.description":
    "WorkOS permet aux agents de gérer des organisations, des utilisateurs, des connexions SSO et des annuaires, et de revoir l’activité de connexion récente dans l’espace de travail WorkOS connecté. L’agent agit avec le propre rôle de l’utilisateur dans le tableau de bord et utilise l’environnement sandbox par défaut.",
  "marketplace.plugin.workos.app":
    "Gestion des organisations, des utilisateurs, du SSO et des annuaires, via le serveur MCP de WorkOS, avec connexion par navigateur.",
  "marketplace.plugin.workos.prompt.draftSso":
    "Quelles connexions SSO sont encore en brouillon, et pour quelles organisations ?",
  "marketplace.plugin.workos.prompt.directorySync": "Quels annuaires ne se sont pas synchronisés la semaine dernière ?",
  "marketplace.plugin.workos.prompt.signInActivity":
    "Montrez les tentatives de connexion suspectes des dernières 24 heures.",
  "marketplace.plugin.wpvibe.tagline": "Gestion de WordPress auto-hébergé",
  "marketplace.plugin.wpvibe.description":
    "WPVibe permet aux agents de lire et de modifier des articles, des médias, des champs SEO, des données WooCommerce et des fichiers de thème sur un site WordPress auto-hébergé qui exécute le plugin WPVibe. Chaque utilisateur se connecte à son compte WPVibe par le navigateur et autorise son site.",
  "marketplace.plugin.wpvibe.app":
    "Accès au contenu, aux médias et à la boutique WordPress, via le serveur MCP de WPVibe, avec connexion par navigateur.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "Quels articles publiés n’ont pas de méta-description ?",
  "marketplace.plugin.wpvibe.prompt.draftPage":
    "Rédigez une page À propos à partir de ces notes et enregistrez-la comme brouillon.",
  "marketplace.plugin.wpvibe.prompt.lowStock": "Listez les produits WooCommerce avec moins de cinq articles en stock.",
  "marketplace.plugin.ynab.tagline": "Budget et revue des dépenses",
  "marketplace.plugin.ynab.description":
    "YNAB permet aux agents de lire les budgets, les catégories, les comptes et les transactions du compte connecté, pour répondre à des questions sur les dépenses et les plans. Chaque utilisateur se connecte à son propre compte YNAB par le navigateur.",
  "marketplace.plugin.ynab.app":
    "Consultation des budgets, des catégories et des transactions, via le serveur MCP de YNAB, avec connexion par navigateur.",
  "marketplace.plugin.ynab.prompt.overspent": "Quelles catégories sont en dépassement ce mois-ci ?",
  "marketplace.plugin.ynab.prompt.dining": "Combien ai-je dépensé en restauration chacun des trois derniers mois ?",
  "marketplace.plugin.ynab.prompt.uncategorized":
    "Listez les transactions des deux dernières semaines qui n’ont pas de catégorie.",
  "marketplace.plugin.you.tagline": "Recherche web et veille",
  "marketplace.plugin.you.description":
    "You.com permet aux agents de rechercher sur le web, de lire le contenu des pages et de mener des recherches en plusieurs étapes avec des sources citées. Chaque utilisateur se connecte à son propre compte You.com par le navigateur.",
  "marketplace.plugin.you.app":
    "Recherche web, contenu de pages et recherches approfondies, via le serveur MCP de You.com, avec connexion par navigateur.",
  "marketplace.plugin.you.prompt.news":
    "Qu’est-ce qui a changé ce mois-ci dans la réglementation européenne de l’IA ? Citez les sources.",
  "marketplace.plugin.you.prompt.compare":
    "Comparez les tarifs actuels des trois plus grands fournisseurs de Postgres géré.",
  "marketplace.plugin.you.prompt.readPage": "Lisez cet article et résumez ses principales affirmations.",
  "marketplace.plugin.zapier.tagline": "Actions entre applications connectées",
  "marketplace.plugin.zapier.description":
    "Zapier permet aux agents d’exécuter des actions dans les applications que l’utilisateur connecté a reliées dans Zapier, comme trouver une ligne de tableur ou rédiger un e-mail. Chaque utilisateur se connecte à son propre compte Zapier par le navigateur et choisit les actions que l’agent peut utiliser.",
  "marketplace.plugin.zapier.app":
    "Actions dans les applications connectées, via le serveur MCP de Zapier, avec connexion par navigateur.",
  "marketplace.plugin.zapier.prompt.listActions": "Quelles actions Zapier pouvez-vous utiliser pour moi en ce moment ?",
  "marketplace.plugin.zapier.prompt.findRow": "Trouvez la ligne de la commande 1042 dans mon tableur de commandes.",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "Rédigez une réponse Gmail au dernier message de l’équipe design, mais ne l’envoyez pas.",
  "marketplace.plugin.zoominfo.tagline": "Données d’entreprises et de contacts B2B",
  "marketplace.plugin.zoominfo.description":
    "ZoomInfo permet aux agents de rechercher des entreprises et des contacts, d’enrichir des fiches de comptes et de trouver des signaux d’achat dans les données ZoomInfo. Chaque utilisateur se connecte à son propre compte ZoomInfo par le navigateur, et l’offre et les droits du compte limitent les données.",
  "marketplace.plugin.zoominfo.app":
    "Recherche et enrichissement d’entreprises et de contacts, via le serveur MCP de ZoomInfo, avec connexion par navigateur.",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Donnez-moi un profil d’Acme Robotics : taille, secteur et financement récent.",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "Trouvez les responsables informatiques d’entreprises de logistique en Pologne avec plus de 500 employés.",
  "marketplace.plugin.zoominfo.prompt.intent":
    "Quels comptes de ma liste montrent une intention d’achat pour des outils d’entrepôt de données ?",
  "marketplace.plugin.figma.auth.desktopApp": "Application de bureau Figma",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients : créez un client read ou root et copiez son jeton MCP.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey":
    "Dans CoinMarketCap, ouvrez API > Dashboard > API Keys et copiez votre clé.",
  "marketplace.plugin.hevy.hint.apiKey":
    "Sur hevy.com, ouvrez Settings > Developer et créez une clé API. Elle demande Hevy Pro.",
  "marketplace.plugin.highlevel.hint.token":
    "Dans votre sous-compte HighLevel, ouvrez Settings > Private Integrations et créez un jeton.",
  "marketplace.plugin.highlevel.hint.locationId":
    "Dans votre sous-compte HighLevel, ouvrez Settings > Business Profile et copiez le Location ID.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "Dans HubSpot, ouvrez Development > Keys > Service keys, créez une clé avec les périmètres CRM dont vous avez besoin, puis copiez-la. Un jeton d’accès d’application privée fonctionne aussi.",
  "marketplace.plugin.tessie.hint.accessToken": "Dans Tessie, ouvrez Settings > Developer et créez un jeton d’accès.",
  "marketplace.auth.apiKey": "Clé API",
  "marketplace.auth.personalApiKey": "Clé API personnelle",
  "marketplace.auth.createKey": "Créer une clé",
  "marketplace.auth.mcpToken": "Jeton MCP",
  "marketplace.auth.getToken": "Obtenir un jeton",
  "marketplace.auth.privateIntegrationToken": "Jeton Private Integration",
  "marketplace.auth.createToken": "Créer un jeton",
  "marketplace.auth.locationId": "Location ID",
  "marketplace.auth.serviceKey": "Clé de service",
  "marketplace.auth.accessToken": "Jeton d’accès",

  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Essayer dans {name}",
  "marketplace.skills.yours": "Vos compétences",
  "marketplace.skills.seeAll": "Tout afficher",
  "marketplace.skills.seeAllName": "Tout afficher : {name}",
  "marketplace.skills.none": "Aucun agent n’a encore de compétence.",
  "marketplace.skills.noneHint":
    "Une compétence apprend une tâche à un agent. Ajoutez-en une ci-dessous ou créez la vôtre.",
  "marketplace.skills.sourceLabel": "Source",
  "marketplace.skills.source.all": "Toutes",
  "marketplace.skills.source.verified": "Vérifiées",
  "marketplace.skills.source.public": "Publiques",
  "marketplace.skills.source.verifiedLong": "Vérifiée par OpenBot",
  "marketplace.skills.source.publicLong": "Examinée par OpenBot",
  "marketplace.skills.sortLabel": "Trier",
  "marketplace.skills.sortName": "Trier : {name}",
  "marketplace.skills.sort.installs": "Les plus utilisées",
  "marketplace.skills.sort.updated": "Mises à jour récemment",
  "marketplace.skills.sort.name": "Nom",
  "marketplace.skills.featured": "À la une",
  "marketplace.skills.all": "Toutes les compétences",
  "marketplace.skills.count": { one: "{count} compétence", other: "{count} compétences" },
  "marketplace.skills.searchIn": "Rechercher dans {name}",
  "marketplace.skills.missing": "Cette compétence n’est pas dans la Marketplace.",
  "marketplace.skills.state.off": "Désactivée",
  "marketplace.skills.state.repair": "À réparer",
  "marketplace.skills.state.update": "Mise à jour disponible",
  "marketplace.skills.state.modified": "Modifiée par vous",
  "marketplace.skills.stateOn": "{state} sur {agents}",
  "marketplace.skills.version": "Version {version}",
  "marketplace.skills.origin.local": "Créée sur cet ordinateur",
  "marketplace.skills.origin.workspace": "Dans le dossier de cet agent",
  "marketplace.skills.origin.marketplace": "De la Marketplace · version {version}",
  "marketplace.skills.origin.github": "De GitHub · {repository}",
  "marketplace.skills.github.search": "Rechercher ou coller un lien GitHub",
  "marketplace.skills.github.reading": "Recherche de compétences dans le dépôt",
  "marketplace.skills.github.trust":
    "OpenBot n'a pas vérifié les compétences de GitHub. Lisez une compétence avant de l'ajouter.",
  "marketplace.skills.github.source": "GitHub · {repository} au commit {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "Ouvrir {repository} sur GitHub",
  "marketplace.skills.status.notAdded": "Non ajoutée",
  "marketplace.skills.status.on": "Activée sur {agents}",
  "marketplace.skills.agentCount": { one: "{count} agent", other: "{count} agents" },
  "marketplace.skills.allAgents": "tous les agents",
  "marketplace.skills.agentsTitle": "Agents · {total}",
  "marketplace.skills.agents.search": "Rechercher des agents",
  "marketplace.skills.agents.searchName": "Rechercher les agents avec {name}",
  "marketplace.skills.agents.noMatch": "Aucun agent ne correspond à « {query} ».",
  "marketplace.skills.agents.removeAll": "Tout retirer",
  "marketplace.skills.agents.removeAllName": {
    one: "Retirer {name} de {count} agent",
    other: "Retirer {name} des {count} agents",
  },
  "marketplace.skills.agent.toggle": "{name} pour {agent}",
  "marketplace.skills.agent.remove": "Retirer",
  "marketplace.skills.agent.removeName": "Retirer {name} de {agent}",
  "marketplace.skills.add": "Ajouter",
  "marketplace.skills.addName": "Ajouter {name} à des agents",
  "marketplace.skills.addToAgents": "Ajouter à des agents",
  "marketplace.skills.onOf": "Activée : {have} sur {total}",
  "marketplace.skills.chooseAgents": "{name} est sur {agents}. Choisir les agents",
  "marketplace.skills.dialog.list": "Agents avec {name}",
  "marketplace.skills.dialog.search": {
    one: "Rechercher parmi {count} agent",
    other: "Rechercher parmi {count} agents",
  },
  "marketplace.skills.dialog.all": { one: "{count} agent", other: "Les {count} agents" },
  "marketplace.skills.dialog.allMatches": { one: "{count} résultat", other: "Les {count} résultats" },
  "marketplace.skills.dialog.checked": "{checked} sur {total}",
  "marketplace.skills.dialog.save": "Enregistrer",
  "marketplace.skills.dialog.saveBoth": "Enregistrer : ajouter {added}, retirer {removed}",
  "marketplace.skills.dialog.addTo": "Ajouter à {agents}",
  "marketplace.skills.dialog.removeFrom": "Retirer de {agents}",
  "marketplace.skills.dialog.full": "Limite de compétences atteinte",
  "marketplace.skills.dialog.unread": "Compétences non lues",
  "marketplace.skills.local.gone": "Aucun agent n’a cette compétence maintenant.",
  "marketplace.skills.library.deleteTitle": "Supprimer de la bibliothèque",
  "marketplace.skills.library.deleteDescription":
    "Supprime cette compétence de la bibliothèque de compétences. Les agents qui l’ont la perdent aussi.",
  "marketplace.skills.library.confirmTitle": "Supprimer « {name} » ?",
  "marketplace.skills.library.confirmDescription":
    "La compétence est supprimée de la bibliothèque de compétences. Cette action est irréversible.",
  "marketplace.skills.library.confirm": "Supprimer la compétence",
  "marketplace.skills.library.removedFrom": { one: "Retirée de {count} agent", other: "Retirée de {count} agents" },
  "marketplace.skills.library.unused": "Sur aucun agent",
  "marketplace.skills.library.selectAll": "Tout sélectionner",
  "marketplace.skills.library.deleteCount": { one: "Supprimer {count}", other: "Supprimer {count}" },
  "marketplace.skills.library.select": "Sélectionner {name}",
  "marketplace.skills.library.toDelete": "Compétences à supprimer",
  "marketplace.skills.library.confirmManyTitle": {
    one: "Supprimer {count} compétence ?",
    other: "Supprimer {count} compétences ?",
  },
  "marketplace.skills.library.confirmManyDescription":
    "Aucun agent n’a ces compétences. Elles sont supprimées de la bibliothèque de compétences. Cette action est irréversible.",
  "marketplace.skills.library.confirmMany": {
    one: "Supprimer {count} compétence",
    other: "Supprimer {count} compétences",
  },

  "marketplace.notice.agentAdded": "{name} ajouté.",
  "marketplace.notice.agentUpdated": "{name} mis à jour.",
  "marketplace.notice.appConnected": "{name} connecté.",
  "marketplace.notice.appDisconnected": "{name} déconnecté.",
  "marketplace.notice.serverRemoved": "{name} supprimé.",
  "marketplace.notice.skillInstalled": {
    one: "{name} installé sur {count} agent.",
    other: "{name} installé sur {count} agents.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} supprimé de {count} agent.",
    other: "{name} supprimé de {count} agents.",
  },
  "marketplace.error.skillPartial": "{name} n’a pas changé sur ces agents : {agents}. {reason}",

  "marketplace.error.openLink": "Impossible d’ouvrir le lien.",
  "marketplace.error.copyLink": "Impossible de copier le lien.",
  "marketplace.error.connectNoServer": "Sélectionnez un serveur local pour connecter cette app.",
  "marketplace.error.installNoServer": "Sélectionnez un serveur local pour installer un plugin.",
  "marketplace.error.installNoAgent": "Choisissez un agent pour installer les compétences de ce plugin.",
  "marketplace.error.installLocalOnHost":
    "Installez {name} sur l’ordinateur qui exécute ces agents : son app exécute son serveur sur cet ordinateur.",
  "marketplace.error.installOnHost":
    "Installez {name} sur l’ordinateur qui exécute ces agents : son app demande une connexion dans le navigateur.",
  "marketplace.error.appInvalid": "Impossible d’ajouter {name} : {reason}",
  "marketplace.error.appNotConnected": "Impossible de connecter {name} : {reason}",
  "marketplace.error.uninstallNoServer": "Sélectionnez un serveur local pour désinstaller un plugin.",
  "marketplace.error.uninstallPartial": "Une partie de {name} n’a pas pu être supprimée. {failures}",
  "marketplace.error.actionFailed": "Impossible de terminer l’action dans la Marketplace. Réessayez.",
  "marketplace.thisAgent": "cet agent",
} as const satisfies PartialTranslation<typeof source>;
