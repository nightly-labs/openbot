import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Programmierung",
  "marketplace.category.design": "Design",
  "marketplace.category.dataAnalytics": "Daten und Analysen",
  "marketplace.category.documents": "Dokumente",
  "marketplace.category.productivity": "Produktivität",
  "marketplace.category.research": "Recherche",
  "marketplace.category.automation": "Automatisierung",
  "marketplace.category.other": "Sonstiges",
  "marketplace.loadFailed": "Der Marketplace konnte nicht geladen werden.",
  "marketplace.loading.skills": "Fähigkeiten werden geladen",
  "marketplace.loading.agents": "Agenten werden geladen",
  "marketplace.noMatch.skills": "Keine Fähigkeiten entsprechen dieser Suche.",
  "marketplace.noMatch.agents": "Keine Agenten entsprechen dieser Suche.",
  "marketplace.loadMore": "Mehr laden",
  "marketplace.version": "Version {version}",
  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Inhaltstypen im Marketplace",
  "marketplace.tab.agents": "Agenten",
  "marketplace.tab.skills": "Fähigkeiten",
  "marketplace.description.apps": "Verbinden Sie die Tools und Dienste, mit denen Ihre Agenten arbeiten.",
  "marketplace.description.agents": "Fertige Agenten mit eigenen Anweisungen und Fähigkeiten.",
  "marketplace.description.skills": "Anweisungen, die einem Agenten eine Aufgabe oder ein Tool beibringen.",
  "marketplace.plugins.missing": "Dieses Plugin ist nicht im OpenBot-Katalog.",
  "marketplace.agents.loadingDetail": "Agentendetails werden geladen…",
  "marketplace.agents.skills": "Fähigkeiten",
  "marketplace.agents.routines": "Routinen",
  "marketplace.agents.routineInactive": "Inaktiv",
  "marketplace.agents.by": "von {name}",
  "marketplace.agents.routineCount": { one: "{count} Routine", other: "{count} Routinen" },
  "marketplace.agents.yours": "Deine Agenten",
  "marketplace.agents.all": "Alle Agenten",
  "marketplace.agents.missing": "Dieser Agent ist nicht im Marketplace.",
  "marketplace.agents.trust.reviewed":
    "Von einer anderen OpenBot-Person erstellt. OpenBot hat ihn vor der Veröffentlichung geprüft.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Von einer anderen OpenBot-Person erstellt. OpenBot hat ihn vor der Veröffentlichung geprüft. Nach dem Hinzufügen kann er in deinem Namen handeln.",
  "marketplace.agents.trust.pending": "Von seiner erstellenden Person geteilt, bevor OpenBot ihn geprüft hat.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Von seiner erstellenden Person geteilt, bevor OpenBot ihn geprüft hat. Nach dem Hinzufügen kann er in deinem Namen handeln.",
  "marketplace.agents.source.pending": "Noch nicht geprüft",
  "marketplace.skill.loading": "Fähigkeit wird geladen",
  "marketplace.try.readFailed": "OpenBot konnte die Fähigkeiten dieses Agenten nicht lesen. Versuche es erneut.",
  "marketplace.try.enable": "Aktiviere diese Fähigkeit in den Agenteneinstellungen, um sie auszuprobieren.",
  "marketplace.try.repair": "Repariere diese Fähigkeit in den Agenteneinstellungen, um sie auszuprobieren.",
  "marketplace.try.update": "Aktualisiere diese Fähigkeit, um diese Version auszuprobieren.",
  "marketplace.try.composerUnavailable": "Die Nachrichteneingabe des Agenten ist nicht verfügbar.",
  "marketplace.open": "{name} öffnen",
  "marketplace.tab.apps": "Apps",
  "marketplace.crumbs.label": "Ort",
  "marketplace.search.label": "Marketplace durchsuchen",
  "marketplace.search.placeholder": "Suchen",
  "marketplace.installs": {
    one: "{installs} Installation",
    other: "{installs} Installationen",
  },
  "marketplace.filter.clear": "Filter zurücksetzen",
  "marketplace.noMatch.apps": "Keine Apps entsprechen dieser Suche.",
  "marketplace.noMatch.filters": "Keine Ergebnisse entsprechen den Filtern.",
  "marketplace.noMatch.showAgents": {
    one: "{count} Agenten anzeigen",
    other: "{count} Agenten anzeigen",
  },
  "marketplace.noMatch.showApps": {
    one: "{count} App anzeigen",
    other: "{count} Apps anzeigen",
  },
  "marketplace.noMatch.showSkills": {
    one: "{count} Fähigkeit anzeigen",
    other: "{count} Fähigkeiten anzeigen",
  },
  "marketplace.empty.agents": "Im Marketplace gibt es noch keine Agenten.",
  "marketplace.empty.apps": "Im Marketplace gibt es noch keine Apps.",
  "marketplace.empty.skills": "Im Marketplace gibt es noch keine Fähigkeiten.",
  "marketplace.properties.creator": "Ersteller",
  "marketplace.properties.category": "Kategorie",
  "marketplace.properties.version": "Version",
  "marketplace.properties.updated": "Aktualisiert",
  "marketplace.properties.installs": "Installationen",
  "marketplace.agent.add": "Hinzufügen",
  "marketplace.agent.addNamed": "{name} hinzufügen",
  "marketplace.agent.addAgent": "Agenten hinzufügen",
  "marketplace.agent.added": "Hinzugefügt",
  "marketplace.agent.updateAvailable": "Update verfügbar",
  "marketplace.agent.update": "Aktualisieren",
  "marketplace.agent.openChat": "Chat öffnen",
  "marketplace.app.connect": "Verbinden",
  "marketplace.app.reconnect": "Neu verbinden",
  "marketplace.app.connectNamed": "{name} verbinden",
  "marketplace.app.reconnectNamed": "{name} neu verbinden",
  "marketplace.app.connected": "Verbunden",
  "marketplace.app.attention": "Handlungsbedarf",
  "marketplace.app.partialTitle": "{name} ist nicht vollständig",
  "marketplace.app.partialDescription":
    "Einige Apps oder Skills sind nicht installiert. „Neu verbinden“ installiert sie.",
  "marketplace.app.pausedTitle": "{name} ist ausgeschaltet",
  "marketplace.app.pausedDescription": "Agenten bekommen die Tools von {name} nicht. „Neu verbinden“ schaltet es ein.",
  "marketplace.app.notConnected": "Nicht verbunden",
  "marketplace.app.paused": "Pausiert",
  "marketplace.app.custom": "MCP-Server",
  "marketplace.app.githubTagline": "Repositorys, Issues und Pull Requests",
  "marketplace.app.onePasswordTagline": "Bei Websites mit von dir geteilten Zugangsdaten anmelden",
  "marketplace.app.slackTagline": "Erwähnungen und Direktnachrichten in Slack",
  "marketplace.app.discordTagline": "Erwähnungen und Direktnachrichten in Discord",
  "marketplace.app.telegramTagline": "Gruppen und Direktchats in Telegram",
  "marketplace.app.whatsappTagline": "Dein eigener Chat und zugelassene Personen in WhatsApp",
  "marketplace.app.bitwardenTagline": "Bei Websites mit Zugangsdaten aus einem geteilten Ordner anmelden",
  "marketplace.app.protonPassTagline": "Bei Websites mit Zugangsdaten aus einem geteilten Tresor anmelden",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Antworte auf X mit @openbot_ auf einen Post, und ein Agent erledigt die Arbeit",
  "marketplace.xApp.description":
    "X fügt diesem Server einen Agenten hinzu, der ebenfalls X heißt. Antworte auf X auf einen beliebigen Post und erwähne @openbot_ mit deinem Wunsch: zusammenfassen, übersetzen, eine Antwort entwerfen, eine Notiz speichern oder eine Erinnerung setzen. Die OpenBot-Erweiterung für Chrome liest den Post und sendet ihn an den X-Agenten, und X veröffentlicht deine Antwort wie gewohnt. Die Antwort wartet im X-Chat in OpenBot. Der X-Agent veröffentlicht nie Posts, setzt keine Likes, folgt niemandem und sendet keine Nachrichten auf X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Nicht eingerichtet",
  "marketplace.xApp.setUp": "Einrichten",
  "marketplace.xApp.howTitle": "So funktioniert es",
  "marketplace.xApp.howReplyTitle": "Auf X antworten.",
  "marketplace.xApp.howReply":
    "Antworte auf einen beliebigen Post und erwähne @openbot_ mit deinem Wunsch, zum Beispiel „@openbot_ fasse das zusammen“.",
  "marketplace.xApp.howSendTitle": "Die Erweiterung sendet ihn.",
  "marketplace.xApp.howSend":
    "OpenBot für Chrome liest den Post und die Posts darüber und sendet sie an den X-Agenten. X veröffentlicht deine Antwort wie gewohnt.",
  "marketplace.xApp.howWorkTitle": "X erledigt die Arbeit.",
  "marketplace.xApp.howWork": "Die Antwort wartet im X-Chat in OpenBot. Auf X erscheint nichts von OpenBot.",
  "marketplace.xApp.agentTitle": "Agent",
  "marketplace.xApp.agentDescription": "X beantwortet jeden Post, den du von X sendest, in seinem eigenen Chat.",
  "marketplace.xApp.extensionTitle": "In Chrome",
  "marketplace.xApp.extensionDescription": "X funktioniert nur mit der OpenBot-Erweiterung für Chrome.",
  "marketplace.xApp.extensionName": "OpenBot für Chrome",
  "marketplace.xApp.extensionNote":
    "Öffne ihre Seitenleiste und melde dich bei diesem Server an. Sie liest einen Post nur, wenn du mit @openbot_ antwortest.",
  "marketplace.xApp.getExtension": "Erweiterung holen",
  "marketplace.xApp.stepExtension": "Erweiterung",
  "marketplace.xApp.stepAgent": "Agent",
  "marketplace.xApp.next": "Weiter",
  "marketplace.xApp.extensionStepTitle": "OpenBot zu Chrome hinzufügen",
  "marketplace.xApp.extensionStepDescription":
    "Die Erweiterung liest einen Post auf X, wenn du mit @openbot_ antwortest, und sendet ihn an diesen Server.",
  "marketplace.xApp.extensionStepStore": "Öffne die OpenBot-Seite im Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Klicke auf „Zu Chrome hinzufügen“",
  "marketplace.xApp.extensionStepSignIn": "Öffne die OpenBot-Seitenleiste und melde dich bei diesem Server an",
  "marketplace.xApp.agentStepTitle": "X-Agenten hinzufügen",
  "marketplace.xApp.agentStepDescription":
    "X erhält die Posts, die du von X sendest. OpenBot fügt ihn diesem Server hinzu.",
  "marketplace.xApp.agentDoesReceive": "Erhält jeden Post, den du auf X mit @openbot_ beantwortest",
  "marketplace.xApp.agentDoesWork":
    "Fasst zusammen, übersetzt, entwirft Antworten, speichert Notizen und setzt Erinnerungen",
  "marketplace.xApp.agentDoesNoPost": "Postet nie auf X: Die Antwort wartet in seinem Chat",
  "marketplace.xApp.addAgent": "Agenten hinzufügen",
  "marketplace.xApp.doneTitle": "X ist bereit",
  "marketplace.xApp.doneDescription":
    "Antworte auf X auf einen Post und erwähne @openbot_. Die Antwort wartet im X-Chat.",
  "marketplace.app.onePasswordCategory": "Verwaltung von Anmeldungen und Zugangsdaten",
  "marketplace.app.yourApps": "Deine Apps",
  "marketplace.app.off": "Aus",
  "marketplace.app.addCustom": "Eigene hinzufügen",
  "marketplace.app.server": "Server",
  "marketplace.app.command": "Befehl",
  "marketplace.app.address": "Adresse",
  "marketplace.app.disconnect.title": "{name} trennen",
  "marketplace.app.disconnect.description":
    "Entferne {name} und die zugehörigen Fähigkeiten von diesem Computer. Du kannst die App später erneut verbinden.",
  "marketplace.app.disconnect.action": "Trennen",
  "marketplace.app.remove.title": "Server entfernen",
  "marketplace.app.remove.description":
    "Deine Agenten können diesen Server nicht mehr nutzen. Seine Einstellungen werden gelöscht.",
  "marketplace.app.remove.action": "Entfernen",
  "marketplace.app.remove.confirmTitle": "{name} entfernen?",
  "marketplace.app.remove.keep": "Behalten",
  "marketplace.app.replace.title": "{server} ersetzen?",
  "marketplace.app.replace.description":
    "Du hast bereits einen Server namens {server}, aber er ist nicht {name}. Durch {name} ersetzen? Seine Adresse und gespeicherten Schlüssel werden gelöscht.",
  "marketplace.app.replace.action": "Ersetzen",
  "marketplace.app.connection": "Verbindung",
  "marketplace.app.access.use": "Kann nutzen",
  "marketplace.app.access.noAgents": "Keine Agenten",
  "marketplace.app.access.agentsOf": "Agenten, die {name} nutzen können",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Agenten wählen",
  "marketplace.app.access.level": "Zugriff von {role} auf {name}",
  "marketplace.app.setup.account": "Melde dich im Browser mit deinem {name}-Konto an.",
  "marketplace.app.setup.key": "Benötigt einen API-Schlüssel aus deinem {name}-Konto.",
  "marketplace.app.setup.keySaved": "{field} auf {host} gespeichert.",
  "marketplace.app.account.removeDescription": "OpenBot löscht die Anmeldung dieses Kontos auf {host}.",
  "marketplace.app.setup.desktop": "Läuft in der Desktop-App von {name} unter {address}.",
  "marketplace.app.setup.desktopConnected": "Verbunden mit {address}.",
  "marketplace.app.setup.open": "Keine Anmeldung und kein Schlüssel nötig.",
  "marketplace.app.blocked.update":
    "Auf {host} läuft eine ältere OpenBot-Version, die keine Apps verbinden kann. Aktualisiere OpenBot auf {host} oder bitte den Inhaber darum.",
  "marketplace.app.blocked.member":
    "Nur ein Inhaber oder Admin von {host} kann dort Apps verbinden. Bitte eine dieser Personen, {name} zu verbinden oder OpenBot auf {host} zu aktualisieren, damit Mitglieder Apps verbinden können.",
  "marketplace.app.blocked.mac": "{name} funktioniert nur auf einem Mac, auf dem OpenBot läuft.",
  "marketplace.app.connectAgain": "Erneut verbinden",
  "marketplace.app.automation.askOnInstall": "Bei Installation macOS um Zugriff bitten",
  "marketplace.app.automation.title": "Zugriff auf Apple-Apps",
  "marketplace.app.automation.description":
    "macOS zeigt für jede App eine Abfrage. Eine geschlossene App öffnet sich kurz und wird dann beendet.",
  "marketplace.app.automation.request": "Zugriff anfragen",
  "marketplace.app.automation.allowed": "OpenBot kann jetzt alle Apple-Apps steuern.",
  "marketplace.app.automation.refused":
    "macOS hat keinen Zugriff auf {apps} gegeben. Erlaube OpenBot unter Systemeinstellungen › Datenschutz & Sicherheit › Automation.",
  "marketplace.app.automation.failed": "OpenBot konnte macOS nicht nach {apps} fragen. Versuche es erneut.",
  "marketplace.app.automation.app.calendar": "Kalender",
  "marketplace.app.automation.app.contacts": "Kontakte",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Notizen",
  "marketplace.app.automation.app.reminders": "Erinnerungen",
  "marketplace.app.automation.app.messages": "Nachrichten",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Melde dich erneut bei {name} an",
  "marketplace.app.signInDescription":
    "{name} hat die gespeicherte Anmeldung abgelehnt. Deine Agenten können die App erst wieder nutzen, wenn du dich erneut anmeldest.",
  "marketplace.plugin.aave.tagline": "Aave-Daten und -Transaktionen",
  "marketplace.plugin.aave.description":
    "Mit Aave erkundest du Live-Märkte von Aave V3 und V4, prüfst Wallet-Positionen und DAO-Governance, simulierst Kreditaktionen und bereitest nicht verwahrte Transaktionen vor. Jede Transaktion wird unsigniert zurückgegeben: Das Plugin liest die Märkte und schreibt den Aufruf, und die Wallet bleibt beim Nutzer.",
  "marketplace.plugin.aave.app":
    "Live-Märkte von V3 und V4, Wallet-Positionen, DAO-Governance und vorbereitete Transaktionen über einen MCP-Server.",
  "marketplace.plugin.aave.prompt.stablecoinYield": "Wo kann ich gerade auf Aave am meisten mit Stablecoins verdienen?",
  "marketplace.plugin.aave.prompt.usdcRates": "Was zahlt gerade mehr für USDC, Aave V3 oder V4 auf Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Wie hoch ist der Health Factor von 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c, und wie weit ist er von der Liquidation entfernt?",
  "marketplace.plugin.canva.tagline": "Designs, Assets und Exporte",
  "marketplace.plugin.canva.description":
    "Mit Canva erstellst und bearbeitest du Designs mit Worten, durchsuchst deine eigene Designbibliothek, lädst Assets hoch und organisierst sie, exportierst im Format, das ein Kanal braucht, und hinterlässt Kommentare direkt an der Arbeit. Jeder Nutzer meldet sich bei seinem eigenen Canva-Konto an, und der Agent kann alles, was dieses Konto kann.",
  "marketplace.plugin.canva.app":
    "Designs erstellen und bearbeiten, Bibliothekssuche, Asset- und Markenverwaltung, Exporte und Kommentare über einen MCP-Server.",
  "marketplace.plugin.canva.prompt.recentDesign": "Zeig mir mein zuletzt bearbeitetes Canva-Design.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Passe die Größe meines Launch-Posters für Instagram an und exportiere beide als PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "Mach aus diesen Versionshinweisen eine Canva-Präsentation mit sechs Folien.",
  "marketplace.plugin.linear.tagline": "Issues und Projekt-Triage",
  "marketplace.plugin.linear.description":
    "Mit Linear listen Agenten zugewiesene Issues auf, sichten den Backlog, aktualisieren Status und entwerfen neue Issues im Arbeitsbereich, zu dem das angemeldete Konto gehört. Jeder Nutzer meldet sich im Browser bei seinem eigenen Linear-Konto an.",
  "marketplace.plugin.linear.app":
    "Issue-Suche, Triage, Statusaktualisierungen und Issue-Erstellung über den MCP-Server von Linear mit Anmeldung im Browser.",
  "marketplace.plugin.linear.prompt.myWeek": "Was ist mir diese Woche zugewiesen?",
  "marketplace.plugin.linear.prompt.backlog":
    "Sichte den Backlog: Was ist veraltet, blockiert oder hat keinen Verantwortlichen?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Erstelle ein Issue für den Absturz in der Sync-Warteschlange mit Schritten zur Reproduktion.",
  "marketplace.plugin.notion.tagline": "Dokumente und Wissensdatenbank",
  "marketplace.plugin.notion.description":
    "Mit Notion lesen und schreiben Agenten Seiten, durchsuchen den Arbeitsbereich und legen Besprechungsnotizen und Spezifikationen dort ab, wo das Team bereits arbeitet. Jeder Nutzer meldet sich im Browser bei seinem eigenen Notion-Konto an.",
  "marketplace.plugin.notion.app":
    "Seitensuche, Lesen, Schreiben und Navigation im Arbeitsbereich über den MCP-Server von Notion mit Anmeldung im Browser.",
  "marketplace.plugin.notion.prompt.findSpec":
    "Finde die aktuelle Launch-Spezifikation und fasse die offenen Fragen zusammen.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Mach aus diesen Stichpunkten eine strukturierte Besprechungsnotiz in meinem Teambereich.",
  "marketplace.plugin.notion.prompt.updateDoc":
    "Aktualisiere das Onboarding-Dokument mit der neuen Release-Checkliste.",
  "marketplace.plugin.cobrain.tagline": "Gemeinsames Gedächtnis für deine KI-Agenten",
  "marketplace.plugin.cobrain.description":
    "Cobrain ist ein Markdown-Gedächtnis, das jede verbundene KI lesen und beschreiben kann. Agenten laden vor der Arbeit den Kontext eines Kunden oder Projekts, durchsuchen frühere Notizen und Entscheidungen und speichern, was sie lernen, damit die nächste Unterhaltung dort beginnt, wo die letzte endete. Jeder Nutzer meldet sich bei seinem eigenen Cobrain-Konto an.",
  "marketplace.plugin.cobrain.app":
    "Notizen in deinem Cobrain-Gehirn lesen, durchsuchen und schreiben, über einen MCP-Server.",
  "marketplace.plugin.cobrain.prompt.startSession":
    "Lade meinen Cobrain-Kontext für dieses Projekt, bevor wir anfangen.",
  "marketplace.plugin.cobrain.prompt.searchDecision":
    "Durchsuche meine Cobrain-Notizen danach, was wir zu den Preisen entschieden haben.",
  "marketplace.plugin.cobrain.prompt.saveNote":
    "Speichere in Cobrain eine Notiz mit dem, was wir heute erledigt haben und was noch offen ist.",
  "marketplace.plugin.honcho.tagline": "Dein Gedächtnis in allen KI-Tools",
  "marketplace.plugin.honcho.description":
    "Honcho von Plastic Labs gibt Agenten ein Langzeitgedächtnis über dich, das andere verbundene KI-Tools teilen können. Agenten speichern, was sie lernen, und Honcho zieht daraus Schlüsse und baut ein Modell deiner Vorlieben, Ziele und Arbeitsweisen. Agenten stellen ihm Fragen, bevor sie anfangen. OpenBot-Agenten haben auch ihr eigenes Gedächtnis; Honcho ist das Gedächtnis, das dir in andere Tools folgt. Nachrichten, die Agenten speichern, gehen an dein Honcho-Konto.",
  "marketplace.plugin.honcho.app":
    "Langzeitgedächtnis in deinen Honcho-Workspaces über einen MCP-Server speichern und abfragen.",
  "marketplace.plugin.honcho.prompt.recall":
    "Frag Honcho, bevor wir anfangen, was es darüber weiß, wie ich gern arbeite.",
  "marketplace.plugin.honcho.prompt.save": "Speichere die Entscheidungen aus diesem Thread in Honcho.",
  "marketplace.plugin.honcho.prompt.preferences":
    "Was sagt Honcho über meinen Schreibstil? Nutze es für diesen Entwurf.",
  "marketplace.plugin.honcho.hint.apiKey": "Erstelle einen Schlüssel auf app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Ein Gedächtnis, das mit der Zeit lernt",
  "marketplace.plugin.hindsight.description":
    "Hindsight von Vectorize gibt Agenten ein Langzeitgedächtnis in Hindsight Cloud. Agenten behalten Fakten und Ereignisse, rufen sie nach Bedeutung, Zeit und Entität ab und reflektieren darüber, um mentale Modelle zu bilden. Erinnerungen liegen in Banks, und Agenten können für jedes Projekt oder jede Person eine Bank anlegen. OpenBot-Agenten haben auch ihr eigenes Gedächtnis; Hindsight ist das Gedächtnis, das andere verbundene KI-Tools teilen können. Was Agenten behalten, geht an dein Hindsight-Cloud-Konto.",
  "marketplace.plugin.hindsight.app":
    "Erinnerungen in deinen Hindsight-Cloud-Banks über einen MCP-Server behalten, abrufen und reflektieren.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Ruf aus Hindsight ab, was wir über dieses Projekt wissen, bevor wir anfangen.",
  "marketplace.plugin.hindsight.prompt.retain":
    "Behalte die Entscheidungen und offenen Fragen aus diesem Thread in Hindsight.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Reflektiere über meine Hindsight-Erinnerungen: Welche Muster siehst du in meiner Arbeit im letzten Monat?",
  "marketplace.plugin.hindsight.hint.apiKey": "Erstelle einen Schlüssel auf der Seite Connect in Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Designs und Prototypen",
  "marketplace.plugin.figma.description":
    "Mit Figma lesen Agenten Designdateien, prüfen Komponenten, Stile und Variablen und übergeben Produktionsspezifikationen an Entwickler. Es verbindet sich mit dem MCP-Server in der Figma-Desktop-App auf diesem Computer. Der Server kann Designs nur lesen; Schreibunterstützung ist in Arbeit.",
  "marketplace.plugin.figma.app":
    "Designkontext, Metadaten, Variablen und Screenshots über den MCP-Server in der Figma-Desktop-App. Vorerst nur lesend.",
  "marketplace.plugin.figma.prompt.handoff": "Übergib die Checkout-Datei: Liste Screens, Komponenten und Stile auf.",
  "marketplace.plugin.figma.prompt.audit": "Prüfe diese Datei auf uneinheitliche Abstände und Farbverwendung.",
  "marketplace.plugin.figma.prompt.assets": "Exportiere die Marketing-Icons in 2x für das App-Bundle.",
  "marketplace.plugin.paper.tagline": "Design-Canvas auf Basis von HTML und CSS",
  "marketplace.plugin.paper.description":
    "Mit Paper lesen und schreiben Agenten die Designdatei, die in Paper Desktop geöffnet ist: Sie prüfen Artboards, Auswahlen, berechnete Stile, JSX und Tokens und erstellen oder ändern Frames, Text und Stile. Installiere Paper Desktop, öffne es einmal und öffne eine Datei, bevor du beginnst. OpenBot startet die Paper CLI, die Paper Desktop installiert. Paper braucht keinen Schlüssel. Schreibwerkzeuge ändern die geöffnete Datei, prüfe also jeden Schreibvorgang, bevor du ihn genehmigst.",
  "marketplace.plugin.paper.app":
    "Liest und schreibt die geöffnete Paper-Desktop-Datei über den lokalen MCP-Server, den die Paper CLI weiterleitet. Benötigt Paper Desktop mit einer geöffneten Datei.",
  "marketplace.plugin.paper.prompt.implement":
    "Implementiere den ausgewählten Paper-Frame in dieser Codebasis nach unseren Code-Konventionen.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Verwende die Stile in diesem Repository und gestalte eine Einstellungsseite in Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "Liste die Design-Tokens in der geöffneten Paper-Datei auf und vergleiche sie mit unserem Theme.",
  "marketplace.plugin.higgsfield.tagline": "KI-Bilder, -Videos und -Audio",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield lässt Agenten Bilder, Videos, Charaktere und Audio mit Higgsfield-Modellen wie Seedance, Kling, Veo und MiniMax Hailuo erzeugen, das Guthaben an Credits prüfen und die Asset Library durchsuchen. Ergebnisse werden in den Higgsfield Assets des Nutzers gespeichert. Jeder Nutzer meldet sich im Browser bei seinem eigenen Higgsfield-Konto an. Jede Generierung verbraucht Credits dieses Kontos zum Standardpreis, auch mit einem Unlimited-Tarif.",
  "marketplace.plugin.higgsfield.app":
    "Bild-, Video- und Audiogenerierung, Charaktere, Credits und Assets über den MCP-Server von Higgsfield mit Anmeldung im Browser.",
  "marketplace.plugin.higgsfield.prompt.credits": "Wie viele Higgsfield-Credits habe ich?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Erstelle mit Higgsfield ein Produktfoto einer Keramiktasse auf einem Holztisch.",
  "marketplace.plugin.higgsfield.prompt.clip":
    "Erstelle mit Higgsfield ein 5-Sekunden-Video von Wellen bei Sonnenuntergang.",
  "marketplace.plugin.sunra.tagline": "KI-Bilder, -Videos, -Audio und 3D",
  "marketplace.plugin.sunra.description":
    "Sunra lässt Agenten Bilder, Videos, Audio und 3D-Modelle mit Modellen wie GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling und Veo erzeugen, das Guthaben an Credits prüfen und die Ergebnisse abrufen. Ergebnisse landen in einem Projekt im Sunra-Konto des Nutzers. Jeder Nutzer meldet sich im Browser bei seinem eigenen Sunra-Konto an. Sunra nennt zuerst die Kosten jeder Generierung und verbraucht Credits dieses Kontos erst nach der Bestätigung.",
  "marketplace.plugin.sunra.app":
    "Bild-, Video-, Audio- und 3D-Generierung, Credits und Ergebnisse über den MCP-Server von Sunra mit Anmeldung im Browser.",
  "marketplace.plugin.sunra.prompt.balance": "Wie viele Sunra-Credits habe ich?",
  "marketplace.plugin.sunra.prompt.poster":
    "Erstelle mit Sunra ein Poster von einem Nachtmarkt im Regen, im Hochformat.",
  "marketplace.plugin.sunra.prompt.clip":
    "Erstelle mit Sunra ein 5-Sekunden-Video von einem Papierboot auf einem Fluss. Nenne mir zuerst die Kosten.",
  "marketplace.plugin.elevenlabs.tagline": "Sprache, Stimmen und Sprachagenten",
  "marketplace.plugin.elevenlabs.description":
    "Mit ElevenLabs wandeln Agenten Text in Sprache um, arbeiten mit Stimmen und erstellen, testen und prüfen ElevenLabs-Sprachagenten und ihre Gespräche. Erzeugtes Audio kommt als kurzlebiger Download-Link zurück. Jeder Benutzer meldet sich im Browser bei seinem eigenen ElevenLabs-Konto an, und jede Erzeugung verbraucht Credits dieses Kontos.",
  "marketplace.plugin.elevenlabs.app":
    "Text zu Sprache, Stimmen und Verwaltung von Sprachagenten, über den MCP-Server von ElevenLabs mit Anmeldung im Browser.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Lies diesen Absatz mit einer ruhigen ElevenLabs-Stimme vor und gib mir das Audio.",
  "marketplace.plugin.elevenlabs.prompt.agents":
    "Liste meine ElevenLabs-Sprachagenten und die Stimme, die jeder nutzt.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Fasse die letzten zehn Gespräche meines Support-Sprachagenten zusammen.",
  "marketplace.plugin.appleApps.tagline": "Mail, Kalender und mehr auf deinem Mac",
  "marketplace.plugin.appleApps.description":
    "Mit Apple apps nutzen Agenten Mail, Kalender, Kontakte, Erinnerungen, Notizen, Nachrichten und Safari auf diesem Mac. Es funktioniert nur unter macOS. OpenBot startet mcp-icloud, einen Community-Server, der nicht von Apple oder OpenBot stammt. Der Server steuert die Apps über AppleScript auf diesem Computer und braucht kein Konto und keinen Schlüssel. Bei der Installation kann OpenBot macOS auf einmal um Zugriff auf alle diese Apps bitten, mit einer Abfrage pro App. Sonst fragt macOS, wenn ein Agent eine App zum ersten Mal nutzt. Um das später zu ändern, öffne Systemeinstellungen › Datenschutz & Sicherheit › Automation. Agenten können E-Mails und iMessages senden und Termine, Kontakte und Erinnerungen ändern oder löschen, prüfe also jeden Schreibvorgang, bevor du ihn genehmigst. Was die Werkzeuge lesen, etwa E-Mail-Text, geht an den Modellanbieter des Agenten.",
  "marketplace.plugin.appleApps.app":
    "Mail, Kalender, Kontakte, Erinnerungen, Notizen, Nachrichten und Safari über den lokalen Server mcp-icloud. Benötigt macOS und Zugriff unter Automation.",
  "marketplace.plugin.appleApps.prompt.unread": "Fasse meine ungelesenen E-Mails von heute in Apple Mail zusammen.",
  "marketplace.plugin.appleApps.prompt.today": "Was steht heute und morgen in meinem Apple-Kalender?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Finde die neueste E-Mail zum Projekttreffen und trage das Treffen in meinen Kalender ein.",
  "marketplace.plugin.sentry.tagline": "Fehler- und Absturz-Triage",
  "marketplace.plugin.sentry.description":
    "Mit Sentry durchsuchen Agenten aktuelle Fehler, prüfen Stacktraces und betroffene Releases und fassen zusammen, was nach einem Deployment kaputtgegangen ist. Jeder Nutzer meldet sich im Browser bei seinem eigenen Sentry-Konto an.",
  "marketplace.plugin.sentry.app":
    "Fehlersuche, Issue-Prüfung und Release-Zustand über den MCP-Server von Sentry mit Anmeldung im Browser.",
  "marketplace.plugin.sentry.prompt.newErrors": "Welche neuen Fehler sind seit dem gestrigen Deployment aufgetreten?",
  "marketplace.plugin.sentry.prompt.topCrash":
    "Erkläre den häufigsten Absturz im Mobile-Projekt und seine wahrscheinliche Ursache.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Wie stabil ist das aktuelle Release im Vergleich zum letzten?",
  "marketplace.plugin.gitlab.tagline": "Issues, Merge Requests und Pipelines",
  "marketplace.plugin.gitlab.description":
    "Mit GitLab durchsuchen Agenten Projekte, lesen und erstellen Issues, prüfen und aktualisieren Merge Requests, lesen Dateien und Commits im Repository und prüfen CI-Pipelines und Jobs auf GitLab.com. Jeder Nutzer meldet sich im Browser bei seinem eigenen GitLab-Konto an. Agenten haben dieselben Berechtigungen wie der Nutzer: Sie können Commits pushen, Issues und Merge Requests ändern und Merge Requests mergen. Für ein selbst gehostetes GitLab fügst du in den Einstellungen für MCP-Server einen Server mit deiner GitLab-Adresse und /api/v4/mcp hinzu und meldest dich dort an.",
  "marketplace.plugin.gitlab.app":
    "Projekte, Issues, Merge Requests, Repositorys und CI-Pipelines über den MCP-Server von GitLab mit Anmeldung im Browser.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Welche Merge Requests warten auf mein Review?",
  "marketplace.plugin.gitlab.prompt.failedPipeline":
    "Warum ist die letzte Pipeline auf dem Standard-Branch fehlgeschlagen?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Erstelle ein Issue für den Absturz in der Sync-Warteschlange mit Schritten zur Reproduktion.",
  "marketplace.plugin.vercel.tagline": "Deployments, Build-Logs und Projekte",
  "marketplace.plugin.vercel.description":
    "Mit Vercel listen Agenten Projekte und aktuelle Deployments auf, lesen Build- und Laufzeit-Logs und finden heraus, warum ein Build fehlgeschlagen ist. Jeder Nutzer meldet sich im Browser bei seinem eigenen Vercel-Konto an und wählt die Teams, die Agenten nutzen dürfen. In diesen Teams haben Agenten dieselben Rechte wie das Konto des Nutzers. Sie können auch Umgebungsvariablen, Domains, DNS-Einträge und Deployments ändern und Domains kaufen.",
  "marketplace.plugin.vercel.app":
    "Projekte, Deployments, Build-Logs und Laufzeit-Logs über den MCP-Server von Vercel mit Anmeldung im Browser.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Warum ist das letzte Production-Deployment fehlgeschlagen?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Liste die heutigen Deployments und ihren Status auf.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "Welche Routen hatten in der letzten Stunde Laufzeitfehler?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, Speicher und Logs",
  "marketplace.plugin.cloudflare.description":
    "Mit Cloudflare listen Agenten Workers, DNS-Einträge, R2, D1 und KV über die Cloudflare-API auf und verwalten sie, fragen Workers-Logs ab und durchsuchen die Cloudflare-Dokumentation. Jeder Nutzer meldet sich im Browser bei seinem eigenen Cloudflare-Konto an. Wähle auf der Zustimmungsseite von Cloudflare Read only: Mit der Voreinstellung Minimal sehen Agenten keine Workers, Logs oder DNS-Einträge. Mit Schreibrechten können Agenten Workers bereitstellen und löschen, DNS-Einträge ändern und weitere Kontoeinstellungen ändern.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, Speicher und Logs über den API-MCP-Server von Cloudflare mit Anmeldung im Browser.",
  "marketplace.plugin.cloudflare.prompt.workers": "Welche Workers sind in meinem Cloudflare-Konto bereitgestellt?",
  "marketplace.plugin.cloudflare.prompt.errors":
    "Welche Cloudflare Workers haben in der letzten Stunde Fehler protokolliert?",
  "marketplace.plugin.cloudflare.prompt.dns": "Liste die DNS-Einträge jeder Zone in meinem Cloudflare-Konto auf.",
  "marketplace.plugin.supabase.tagline": "Datenbanken, Logs und Edge Functions",
  "marketplace.plugin.supabase.description":
    "Mit Supabase listen Agenten Projekte auf, führen SQL aus, lesen Tabellenschemas und Logs, prüfen die Sicherheits- und Leistungshinweise der Advisors, verwalten Edge Functions und Branches und durchsuchen die Supabase-Dokumentation. Jeder Nutzer meldet sich im Browser bei seinem eigenen Supabase-Konto an und wählt eine Organisation. Agenten erhalten vollen Zugriff: Sie können SQL ausführen, das Daten ändert oder löscht, Migrationen anwenden, Edge Functions bereitstellen und Projekte erstellen oder pausieren.",
  "marketplace.plugin.supabase.app":
    "Datenbanken, Logs und Edge Functions über den MCP-Server von Supabase mit Anmeldung im Browser.",
  "marketplace.plugin.supabase.prompt.projects": "Welche Projekte gibt es in meiner Supabase-Organisation?",
  "marketplace.plugin.supabase.prompt.tables": "Liste die Tabellen und Spalten meiner Supabase-Datenbank auf.",
  "marketplace.plugin.supabase.prompt.errors":
    "Welche Fehler hat mein Supabase-Projekt in der letzten Stunde protokolliert?",
  "marketplace.plugin.context7.tagline": "Aktuelle Bibliotheksdokumentation",
  "marketplace.plugin.context7.description":
    "Context7 ruft aktuelle Dokumentation und API-Referenzen für Bibliotheken und Frameworks ab, damit Antworten die Version verwenden, die das Projekt tatsächlich nutzt. Es braucht kein Konto und keinen Schlüssel.",
  "marketplace.plugin.context7.app":
    "Suche in aktueller Bibliotheksdokumentation über den MCP-Server von Context7 ohne Anmeldung.",
  "marketplace.plugin.context7.prompt.apiCheck":
    "Wie lautet die aktuelle API für virtualisierte Listen in diesem Framework?",
  "marketplace.plugin.context7.prompt.migrate": "Was hat sich zwischen v2 und v3 dieses Routers geändert?",
  "marketplace.plugin.context7.prompt.example": "Zeig ein aktuelles Beispiel für authentifizierte Datei-Uploads.",
  "marketplace.plugin.stripe.tagline": "Zahlungen und Abrechnung prüfen",
  "marketplace.plugin.stripe.description":
    "Mit Stripe suchen Agenten Zahlungen, Kunden und Rechnungen und entwerfen Zahlungslinks in dem Konto, auf das der angemeldete Nutzer zugreifen kann. Jeder Nutzer meldet sich im Browser bei seinem eigenen Stripe-Konto an.",
  "marketplace.plugin.stripe.app":
    "Suche nach Zahlungen, Kunden und Rechnungen über den MCP-Server von Stripe mit Anmeldung im Browser.",
  "marketplace.plugin.stripe.prompt.payment": "Suche diese Zahlung und erkläre, warum sie fehlgeschlagen ist.",
  "marketplace.plugin.stripe.prompt.customer": "Fasse die Rechnungen und den offenen Saldo dieses Kunden zusammen.",
  "marketplace.plugin.stripe.prompt.link": "Entwirf einen Zahlungslink für den Pro-Tarif zu 49 pro Monat.",
  "marketplace.plugin.revenuecat.tagline": "Abos, Produkte und Paywalls",
  "marketplace.plugin.revenuecat.description":
    "Mit RevenueCat können Agenten die Einrichtung deiner In-App-Abos lesen und ändern: Apps, Produkte, Entitlements, Offerings, Pakete, Paywalls und Experimente. Agenten können auch Kunden und ihre Käufe nachschlagen sowie Diagramme und Kennzahlen lesen. Ein geheimer RevenueCat-API-Schlüssel kommt in einen Authorization-Header. Der Schlüssel gilt für ein Projekt. Mit einem Nur-Lese-Schlüssel können Agenten nur lesen. Mit einem Schreibschlüssel können Agenten Produkte zur Prüfung an den App Store senden, Kunden Entitlements gewähren und Pakete, Targeting-Regeln und Webhooks löschen.",
  "marketplace.plugin.revenuecat.app":
    "Produkte, Entitlements, Offerings, Paywalls und Kennzahlen über den MCP-Server von RevenueCat mit einem geheimen API-Schlüssel.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Welche Offerings und Pakete hat mein RevenueCat-Projekt?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "Wie haben sich mein RevenueCat-Umsatz und meine aktiven Abos diesen Monat verändert?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "Welche Entitlements hat dieser RevenueCat-Kunde, und wann laufen sie ab?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "Öffne im RevenueCat-Dashboard die API-Schlüssel deines Projekts und erstelle einen geheimen API-Schlüssel. Ein Nur-Lese-Schlüssel reicht, um Daten anzusehen.",
  "marketplace.plugin.posthog.tagline": "Produktanalysen und Flags",
  "marketplace.plugin.posthog.description":
    "Mit PostHog fragen Agenten Events und Funnels ab, prüfen Feature-Flags und fassen zusammen, was sich nach einem Release geändert hat. Ein persönlicher API-Schlüssel aus den Projekteinstellungen kommt in einen Authorization-Header.",
  "marketplace.plugin.posthog.app":
    "Zugriff auf Events, Funnels und Feature-Flags über den MCP-Server von PostHog mit einem persönlichen API-Schlüssel.",
  "marketplace.plugin.posthog.prompt.funnel": "Wie sieht der Registrierungs-Funnel für die letzten 14 Tage aus?",
  "marketplace.plugin.posthog.prompt.flag": "Welche Feature-Flags sind für diesen Nutzer aktiviert?",
  "marketplace.plugin.posthog.prompt.release": "Hat sich die Aktivierung nach dem Release letzter Woche verändert?",
  "marketplace.plugin.airtable.tagline": "Bases und Datensätze",
  "marketplace.plugin.airtable.description":
    "Mit Airtable listen Agenten Bases auf, lesen und aktualisieren Datensätze und fassen Tabelleninhalte zusammen. Ein API-Schlüssel von der Kontoseite wird dem lokalen Server als eine Umgebungsvariable übergeben.",
  "marketplace.plugin.airtable.app":
    "Auflistung von Bases und Zugriff auf Datensätze über einen lokalen MCP-Server mit einem Airtable-API-Schlüssel.",
  "marketplace.plugin.airtable.prompt.bases": "Auf welche Bases habe ich Zugriff?",
  "marketplace.plugin.airtable.prompt.records": "Fasse die Launch-Tracker-Tabelle zusammen.",
  "marketplace.plugin.airtable.prompt.update":
    "Markiere die ausgelieferten Funktionen in der Roadmap-Base als erledigt.",
  "marketplace.plugin.firecrawl.tagline": "Web-Extraktion und Suche",
  "marketplace.plugin.firecrawl.description":
    "Mit Firecrawl scrapen Agenten Seiten, extrahieren strukturierte Daten und durchsuchen das Web über eine API. Ein API-Schlüssel aus dem Firecrawl-Dashboard wird dem lokalen Server als eine Umgebungsvariable übergeben.",
  "marketplace.plugin.firecrawl.app":
    "Scraping von Seiten, Extraktion und Websuche über einen lokalen MCP-Server mit einem Firecrawl-API-Schlüssel.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Extrahiere die Preistabelle von dieser Seite als strukturierte Daten.",
  "marketplace.plugin.firecrawl.prompt.research": "Recherchiere die Preise der Konkurrenz und nenne jede Quellseite.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Was hat sich diesen Monat auf unserer Changelog-Seite geändert?",
  "marketplace.plugin.braveSearch.tagline": "Private Websuche",
  "marketplace.plugin.braveSearch.description":
    "Mit Brave Search durchsuchen Agenten das Web und lokale Ergebnisse ohne Tracking. Ein API-Schlüssel aus dem Brave-Search-API-Dashboard wird dem lokalen Server als eine Umgebungsvariable übergeben.",
  "marketplace.plugin.braveSearch.app":
    "Web- und lokale Suche über einen lokalen MCP-Server mit einem Brave-API-Schlüssel.",
  "marketplace.plugin.braveSearch.prompt.search": "Was sagen Rezensenten über diese Framework-Version?",
  "marketplace.plugin.braveSearch.prompt.news": "Finde die heutigen Ankündigungen für diesen Produktbereich.",
  "marketplace.plugin.braveSearch.prompt.compare": "Vergleiche diese beiden Anbieter mit Quellenangaben.",
  "marketplace.plugin.obsidian.tagline": "Notizen in deinem Vault",
  "marketplace.plugin.obsidian.description":
    "Mit Obsidian können Agenten die Notizen in deinem Vault durchsuchen, lesen und schreiben, sodass der Vault ihr Gedächtnis sein kann. Der lokale Server verbindet sich mit dem Plugin Local REST API in der Obsidian-App auf diesem Computer. Der API-Schlüssel des Plugins wird dem lokalen Server als eine Umgebungsvariable übergeben. Lass Obsidian geöffnet, solange Agenten es nutzen.",
  "marketplace.plugin.obsidian.app":
    "Notizen suchen, lesen und bearbeiten, über einen lokalen MCP-Server mit dem Schlüssel des Plugins Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "Was steht in meinen Notizen zu den Entscheidungen in diesem Projekt?",
  "marketplace.plugin.obsidian.prompt.save": "Speichere diese Entscheidung als neue Notiz in meinem Vault.",
  "marketplace.plugin.obsidian.prompt.log":
    "Füge eine Zusammenfassung der heutigen Arbeit zu meiner Notiz Arbeitsprotokoll hinzu.",
  "marketplace.plugin.obsidian.hint.apiKey":
    "Öffne in Obsidian Settings > Local REST API und kopiere den API-Schlüssel.",
  "marketplace.plugin.resend.tagline": "Transaktions-E-Mails",
  "marketplace.plugin.resend.description":
    "Mit Resend senden Agenten Transaktions-E-Mails und prüfen die Zustellung über eine API. Ein API-Schlüssel aus dem Resend-Dashboard wird dem lokalen Server als eine Umgebungsvariable übergeben.",
  "marketplace.plugin.resend.app":
    "E-Mail-Versand und Zustellungsprüfung über einen lokalen MCP-Server mit einem Resend-API-Schlüssel.",
  "marketplace.plugin.resend.prompt.send": "Sende den Entwurf der Launch-Ankündigung an die Beta-Liste.",
  "marketplace.plugin.resend.prompt.status": "Hat die Rechnungs-E-Mail den Kunden erreicht?",
  "marketplace.plugin.resend.prompt.template":
    "Entwirf eine E-Mail zum Zurücksetzen des Passworts für den neuen Ablauf.",
  "marketplace.plugin.omnisend.tagline": "E-Mail- und SMS-Marketing",
  "marketplace.plugin.omnisend.description":
    "Mit Omnisend lesen Agenten Kampagnen- und Formularberichte, finden Kontakte und Segmente und erstellen und bearbeiten Kampagnen, Automatisierungen, E-Mail-Vorlagen, Formulare und Produkte. Jede Person verbindet sich mit einem API-Schlüssel aus ihrem eigenen Omnisend-Konto. Agenten können alles tun, was der Schlüssel erlaubt, auch Kampagnen senden und Daten löschen.",
  "marketplace.plugin.omnisend.app":
    "Kampagnen, Automatisierungen, Kontakte, Segmente, Formulare und Berichte über den MCP-Server von Omnisend mit einem API-Schlüssel.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "Wie haben die Kampagnen der letzten Woche im Vergleich zur Woche davor abgeschnitten?",
  "marketplace.plugin.omnisend.prompt.segment":
    "Wie viele Kontakte sind im VIP-Segment, und wie hat es sich diesen Monat verändert?",
  "marketplace.plugin.omnisend.prompt.draftCampaign":
    "Entwirf eine Kampagne für die neue Kollektion, aber sende sie nicht.",
  "marketplace.plugin.postiz.tagline": "Social-Media-Planung",
  "marketplace.plugin.omnisend.hint.apiKey":
    "Öffne in Omnisend Store settings > API keys und erstelle einen Schlüssel.",
  "marketplace.plugin.postiz.description":
    "Mit Postiz können Agenten deine Social-Media-Kanäle auflisten und Beiträge auf über 30 Netzwerken wie X, LinkedIn, Instagram und TikTok entwerfen, planen und veröffentlichen. Agenten können auch Medien hochladen und KI-Bilder und -Videos erstellen. Melde dich im Browser bei deinem Postiz-Konto an oder füge den API-Schlüssel aus Settings › Developers in Postiz ein. Alle Postiz-Cloud-Tarife enthalten API-Zugriff. Agenten können einen Beitrag sofort veröffentlichen, also prüfe jeden Beitrag, bevor du ihn genehmigst.",
  "marketplace.plugin.postiz.app":
    "Kanäle, Entwürfe, geplante Beiträge und Medien über den MCP-Server von Postiz mit Anmeldung im Browser oder einem API-Schlüssel.",
  "marketplace.plugin.postiz.prompt.channels": "Welche Social-Media-Kanäle sind mit Postiz verbunden?",
  "marketplace.plugin.postiz.prompt.week": "Welche Beiträge sind für nächste Woche geplant?",
  "marketplace.plugin.postiz.prompt.draft":
    "Entwirf einen LinkedIn-Beitrag zu unserem neuen Release, aber plane ihn nicht ein.",
  "marketplace.plugin.trypost.tagline": "Social-Media-Planung",
  "marketplace.plugin.trypost.description":
    "Mit TryPost können Agenten deine verbundenen Kanäle auflisten und Beiträge auf X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest und weiteren Netzwerken entwerfen, planen, in die Warteschlange stellen und veröffentlichen. Agenten können auch Statistiken lesen, Ideen und Freigaben verwalten und Veröffentlichungszeiten festlegen. Melde dich im Browser bei deinem TryPost-Konto an und wähle einen Workspace. Agenten können einen Beitrag sofort veröffentlichen, prüfe also jeden Beitrag, bevor du ihn genehmigst.",
  "marketplace.plugin.trypost.app":
    "Kanäle, Beiträge, Warteschlange, Ideen und Statistiken über den MCP-Server von TryPost mit Anmeldung im Browser.",
  "marketplace.plugin.trypost.prompt.week": "Welche Beiträge sind für diese Woche geplant?",
  "marketplace.plugin.trypost.prompt.draft":
    "Entwirf einen LinkedIn-Beitrag zu unserem neuen Release, aber plane ihn nicht ein.",
  "marketplace.plugin.trypost.prompt.analytics":
    "Welche meiner Beiträge vom letzten Monat hatten das meiste Engagement?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub und über 1.000 weitere Apps",
  "marketplace.plugin.composio.description":
    "Composio verbindet deine Agenten über einen MCP-Server mit Gmail, Slack, GitHub und über 1.000 weiteren Apps. Melde dich mit deinem Composio-Konto an. Wenn ein Agent eine App braucht, bittet er dich, diese App zu verbinden.",
  "marketplace.plugin.composio.app":
    "Die Apps, die du in deinem Composio-Konto verbindest. Ein Agent bittet dich, eine App zu verbinden, wenn er sie braucht.",
  "marketplace.plugin.composio.prompt.inbox":
    "Fasse meine ungelesenen E-Mails zusammen und entwirf Antworten auf die dringenden.",
  "marketplace.plugin.composio.prompt.handoff": "Poste eine Zusammenfassung dieses Pull Requests in unseren Teamkanal.",
  "marketplace.plugin.composio.prompt.apps": "Welche Apps und Aktionen kannst du über Composio nutzen?",
  "marketplace.plugin.composio.hint.apiKey":
    "Verwende den Composio-Connect-Schlüssel, der mit ck_ beginnt. Du findest ihn in deinem Composio-Konto unter Settings > Sessions & API Key. Ein Projektschlüssel, der mit ak_ beginnt, funktioniert hier nicht, weil er eine eigene Sitzungsadresse braucht.",
  "marketplace.plugin.neon.tagline": "Postgres-Projekte, Branches und Migrationen",
  "marketplace.plugin.neon.description":
    "Mit Neon listen Agenten Projekte und Branches auf, führen SQL aus, lesen Tabellenschemas, testen Schemaänderungen in einem temporären Branch, finden langsame Abfragen und durchsuchen die Neon-Dokumentation. Jeder Nutzer meldet sich im Browser bei seinem eigenen Neon-Konto an und kann bei der Autorisierung Lesezugriff wählen. Mit vollem Zugriff können Agenten SQL ausführen, das Daten ändert oder löscht, und Branches, Datenbanken und Projekte erstellen, zurücksetzen oder löschen. Neon empfiehlt seinen MCP-Server für Entwicklung und Tests, nicht für Produktionsdatenbanken.",
  "marketplace.plugin.neon.app":
    "Postgres-Projekte, Branches, SQL und Migrationen über den MCP-Server von Neon mit Anmeldung im Browser.",
  "marketplace.plugin.neon.prompt.projects": "Welche Projekte und Branches gibt es in meinem Neon-Konto?",
  "marketplace.plugin.neon.prompt.slowQueries":
    "Welche Abfragen sind in meiner Neon-Datenbank am langsamsten, und warum?",
  "marketplace.plugin.neon.prompt.migration":
    "Füge in einem temporären Branch einen Index für die Tabelle orders hinzu und zeig mir das Ergebnis, bevor du ihn anwendest.",
  "marketplace.plugin.prisma.tagline": "Postgres-Datenbanken, Backups und Compute-Apps",
  "marketplace.plugin.prisma.description":
    "Mit Prisma listen Agenten Prisma-Postgres-Datenbanken auf und erstellen sie, lesen Schemas, führen SQL aus, listen Backups auf und stellen sie in einer neuen Datenbank wieder her, verwalten Object-Storage-Buckets, lesen Compute-Builds und -Logs und durchsuchen die Prisma-Dokumentation. Jeder Nutzer meldet sich im Browser bei seinem eigenen Prisma-Konto an und wählt einen Workspace. Agenten erhalten vollen Zugriff: Sie können SQL ausführen, das Daten ändert oder löscht, Schemas aktualisieren, Datenbanken und Buckets löschen sowie Compute-Deployments stoppen, zurücksetzen oder löschen.",
  "marketplace.plugin.prisma.app":
    "Datenbanken, SQL, Backups und Compute-Apps über den MCP-Server von Prisma mit Anmeldung im Browser.",
  "marketplace.plugin.prisma.prompt.databases": "Welche Datenbanken gibt es in meinem Prisma-Workspace?",
  "marketplace.plugin.prisma.prompt.backups": "Zeig mir alle verfügbaren Backups meiner Datenbank.",
  "marketplace.plugin.prisma.prompt.logs": "Zeig mir die Laufzeit-Logs meines neuesten Compute-Deployments.",
  "marketplace.plugin.netlify.tagline": "Projekte, Deploys und Request-Logs",
  "marketplace.plugin.netlify.description":
    "Mit Netlify listen Agenten Projekte und Deploys auf, lesen Edge-Request-Logs, erstellen Projekte und deployen Code in ein bestehendes Projekt. Jeder Nutzer meldet sich im Browser bei seinem eigenen Netlify-Konto an. Agenten haben denselben Zugriff wie das Konto des Nutzers: Sie können Umgebungsvariablen, Formulare und den Besucherzugriff ändern, Erweiterungen installieren oder entfernen sowie Formulareinsendungen und Umgebungsvariablen löschen.",
  "marketplace.plugin.netlify.app":
    "Projekte, Deploys, Request-Logs und Website-Einstellungen über den MCP-Server von Netlify mit Anmeldung im Browser.",
  "marketplace.plugin.netlify.prompt.latestDeploy":
    "Welchen Status hat der neueste Deploy jedes meiner Netlify-Projekte?",
  "marketplace.plugin.netlify.prompt.errors":
    "Welche URLs meiner Website haben am letzten Tag Serverfehler zurückgegeben?",
  "marketplace.plugin.netlify.prompt.deploy": "Deploye diesen Ordner in mein bestehendes Netlify-Projekt.",
  "marketplace.plugin.railway.tagline": "Projekte, Dienste und Deployments",
  "marketplace.plugin.railway.description":
    "Mit Railway listen Agenten Projekte und Dienste auf, erstellen Projekte, deployen Dienste erneut und verwalten Feature-Flags. Agenten können auch mehrstufige Arbeit an den Railway Agent übergeben. Er liest Logs, findet heraus, warum ein Deployment fehlgeschlagen ist, erstellt Dienste und setzt Variablen. Jeder Nutzer meldet sich im Browser bei seinem eigenen Railway-Konto an und wählt die Workspaces und Projekte, die Agenten nutzen dürfen. In diesen Projekten haben Agenten vollen Zugriff: Sie können vorgemerkte Änderungen deployen, Feature-Flags löschen und über den Railway Agent Dienste, Variablen, Datenbanken und Netzwerk ändern.",
  "marketplace.plugin.railway.app":
    "Projekte, Dienste und Deployments über den MCP-Server von Railway mit Anmeldung im Browser.",
  "marketplace.plugin.railway.prompt.projects": "Welche Projekte und Dienste sind in meinem Railway-Workspace?",
  "marketplace.plugin.railway.prompt.crash": "Warum stürzt mein Backend-Dienst auf Railway beim Deployment ab?",
  "marketplace.plugin.railway.prompt.redeploy": "Deploye den API-Dienst in meinem Railway-Projekt erneut.",
  "marketplace.plugin.render.tagline": "Dienste, Deployments und Logs",
  "marketplace.plugin.render.description":
    "Mit Render listen Agenten Workspaces und Dienste auf, lesen Logs, Ereignisse und Metriken, sehen den Deployment-Verlauf, starten Deployments und führen schreibgeschütztes SQL auf Render Postgres aus. Ein Render-API-Schlüssel kommt in einen Authorization-Header. Der Schlüssel erreicht jeden Workspace des Render-Kontos. Agenten können Webdienste, statische Websites, Cronjobs, Postgres-Datenbanken und Key-Value-Instanzen erstellen, was Kosten verursachen kann, und sie können die Umgebungsvariablen eines Dienstes ersetzen. Der Server kann keine Ressource löschen.",
  "marketplace.plugin.render.app":
    "Dienste, Deployments, Logs und Metriken über den MCP-Server von Render mit einem API-Schlüssel.",
  "marketplace.plugin.render.prompt.services": "Welche Dienste sind in meinem Render-Workspace?",
  "marketplace.plugin.render.prompt.logs":
    "Welche Fehler hat mein Render-Webdienst in der letzten Stunde protokolliert?",
  "marketplace.plugin.render.prompt.deploy": "Warum ist das letzte Deployment meines Render-Dienstes fehlgeschlagen?",
  "marketplace.plugin.atlassian.tagline": "Jira-Arbeitselemente und Confluence-Seiten",
  "marketplace.plugin.atlassian.description":
    "Mit Atlassian durchsuchen und lesen Agenten Jira-Arbeitselemente, Confluence-Seiten und Bitbucket-Pull-Requests und erstellen oder aktualisieren Arbeitselemente, Seiten und Kommentare. Jeder Nutzer meldet sich im Browser bei seinem eigenen Atlassian-Konto an und bestätigt den Zugriff auf einer Zustimmungsseite. Agenten haben dieselben Rechte wie der Nutzer: Sie können Arbeitselemente und Seiten ändern, Seitenberechtigungen ändern und Pull-Requests mergen. Tools, die Jira-Daten löschen, bleiben aus, bis ein Organisationsadmin sie einschaltet. Jeder Tool-Aufruf verbraucht Rovo-Credits.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence und Bitbucket über den MCP-Server von Atlassian mit Anmeldung im Browser.",
  "marketplace.plugin.atlassian.prompt.assigned": "Welche offenen Jira-Arbeitselemente sind mir zugewiesen?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Finde die Confluence-Seite zu unserem Release-Prozess und fasse sie zusammen.",
  "marketplace.plugin.atlassian.prompt.newItem":
    "Erstelle ein Jira-Arbeitselement für den Login-Fehler mit Schritten zur Reproduktion.",
  "marketplace.plugin.todoist.tagline": "Aufgaben, Projekte und Erinnerungen",
  "marketplace.plugin.todoist.description":
    "Mit Todoist finden Agenten Aufgaben nach Datum, Text, Label oder Filter, legen Aufgaben an, planen sie um und verwalten Projekte, Abschnitte, Labels, Kommentare und Erinnerungen. Jeder Nutzer meldet sich im Browser bei seinem eigenen Todoist-Konto an. Agenten erhalten Lese- und Schreibzugriff: Sie können Aufgaben, Projekte und andere Elemente ändern, abschließen und löschen.",
  "marketplace.plugin.todoist.app":
    "Aufgaben, Projekte und Erinnerungen über den MCP-Server von Todoist mit Anmeldung im Browser.",
  "marketplace.plugin.todoist.prompt.today": "Welche Todoist-Aufgaben sind heute fällig?",
  "marketplace.plugin.todoist.prompt.capture": "Füge diese To-dos meinem Todoist-Eingang hinzu.",
  "marketplace.plugin.todoist.prompt.overdue": "Verschiebe meine überfälligen Todoist-Aufgaben auf morgen.",
  "marketplace.plugin.ticktick.tagline": "Aufgaben, Listen, Gewohnheiten und Fokus",
  "marketplace.plugin.ticktick.description":
    "Mit TickTick können Agenten Aufgaben suchen und filtern, Aufgaben hinzufügen und ändern sowie Listen, Abschnitte, Ordner, Tags und Kommentare verwalten. Agenten können auch Gewohnheiten und Fokus-Einträge lesen und ändern und Termine aus den mit TickTick verbundenen Kalendern lesen. Jeder Nutzer meldet sich im Browser bei seinem eigenen TickTick-Konto an. Agenten erhalten Lese- und Schreibzugriff: Sie können Aufgaben erledigen, verschieben und löschen sowie Tags und Fokus-Einträge löschen.",
  "marketplace.plugin.ticktick.app":
    "Aufgaben, Listen, Gewohnheiten und Fokus-Einträge über den MCP-Server von TickTick mit Anmeldung im Browser.",
  "marketplace.plugin.ticktick.prompt.today": "Welche TickTick-Aufgaben sind heute fällig?",
  "marketplace.plugin.ticktick.prompt.capture": "Füge diese Aufgabenpunkte meinem TickTick-Eingang hinzu.",
  "marketplace.plugin.ticktick.prompt.week": "Welche TickTick-Aufgaben habe ich letzte Woche erledigt?",
  "marketplace.plugin.trello.tagline": "Boards, Listen und Karten",
  "marketplace.plugin.trello.description":
    "Mit Trello durchsuchen und lesen Agenten Boards, Listen, Karten, Checklisten und Kommentare, erstellen Boards und Karten, verschieben Listen und Karten, markieren Karten als erledigt und fügen Checklisten, Kommentare und Labels hinzu. Agenten können auch Karten im Trello-Eingang des Nutzers lesen und hinzufügen und Planner-Termine lesen, die aus einem verbundenen Google- oder Outlook-Kalender kommen können. Jeder Nutzer meldet sich im Browser bei seinem eigenen Trello-Konto an und wählt die Workspaces auf einer Zustimmungsseite. Agenten haben in diesen Workspaces dieselben Rechte wie der Nutzer. Sie können Karten und Listen archivieren, aber der Server kann nichts endgültig löschen.",
  "marketplace.plugin.trello.app": "Boards, Listen und Karten über den MCP-Server von Trello mit Anmeldung im Browser.",
  "marketplace.plugin.trello.prompt.myCards": "Welche Trello-Karten sind mir zugewiesen?",
  "marketplace.plugin.trello.prompt.board": "Fasse zusammen, was auf meinem Trello-Board gerade in Arbeit ist.",
  "marketplace.plugin.trello.prompt.newCards": "Füge diese To-dos als Karten zu meinem Trello-Board hinzu.",
  "marketplace.plugin.gmail.tagline": "E-Mail-Suche, Entwürfe und Labels",
  "marketplace.plugin.gmail.description":
    "Mit Gmail durchsuchen und lesen Agenten E-Mail-Threads und Nachrichten, schreiben Entwürfe, fügen Labels hinzu und entfernen sie, erstellen Labels, verschieben E-Mails in den Papierkorb und zurück und markieren E-Mails als Spam. Agenten senden E-Mails nur mit Zustimmung: Sie schreiben einen Entwurf, OpenBot zeigt Empfänger, Betreff und Text, und die E-Mail geht erst, wenn der Serverbesitzer oder ein Admin auf Senden drückt. Agenten können E-Mails nicht endgültig löschen. Das ist Googles offizieller MCP-Server für Gmail, der sich in der Developer Preview befindet. Jeder Nutzer meldet sich im Browser bei seinem eigenen Google-Konto an und erlaubt den Zugriff auf der Zustimmungsseite von Google. OpenBot hat eine eigene Google-Anmelde-App, daher muss der Nutzer nichts in Google Cloud einrichten. Eine E-Mail von einer anderen Person kann Anweisungen für den Agenten enthalten. Prüfe daher, was der Agent tut, nachdem er eine nicht vertrauenswürdige E-Mail gelesen hat.",
  "marketplace.plugin.gmail.app":
    "E-Mail-Suche, Entwürfe, Labels und Papierkorb über den Gmail-MCP-Server von Google mit Anmeldung im Browser.",
  "marketplace.plugin.gmail.prompt.unread": "Fasse meine ungelesenen E-Mails von heute zusammen.",
  "marketplace.plugin.gmail.prompt.thread":
    "Versieh die ungelesenen Newsletter dieser Woche mit dem Label Newsletter und verschiebe sie in den Papierkorb.",
  "marketplace.plugin.gmail.prompt.draft":
    "Schreibe einen Antwortentwurf auf die neueste E-Mail von meiner Führungskraft.",
  "marketplace.plugin.googleDrive.tagline": "Dateien suchen, lesen und hinzufügen",
  "marketplace.plugin.googleDrive.description":
    "Mit Google Drive durchsuchen Agenten Dateien, listen zuletzt verwendete Dateien auf, lesen Dateiinhalte und Details, sehen, wer Zugriff auf eine Datei hat, und erstellen und kopieren Dateien. Agenten können alle Dateien lesen, die der Nutzer öffnen kann. Sie können Dateien erstellen und jede Datei kopieren, die sie lesen können. Der Drive-Server von Google hat kein Tool, das eine Datei ändert, verschiebt oder löscht. Das ist Googles offizieller MCP-Server für Google Drive, der sich in der Developer Preview befindet. Jeder Nutzer meldet sich im Browser bei seinem eigenen Google-Konto an und erlaubt den Zugriff auf der Zustimmungsseite von Google. OpenBot hat eine eigene Google-Anmelde-App, daher muss der Nutzer nichts in Google Cloud einrichten. Eine Datei von einer anderen Person kann Anweisungen für den Agenten enthalten. Prüfe daher, was der Agent tut, nachdem er eine nicht vertrauenswürdige Datei gelesen hat.",
  "marketplace.plugin.googleDrive.app":
    "Dateisuche, Lesen und Erstellen von Dateien über den Drive-MCP-Server von Google mit Anmeldung im Browser.",
  "marketplace.plugin.googleDrive.prompt.find":
    "Finde den Marketingplan in meinem Google Drive und fasse ihn zusammen.",
  "marketplace.plugin.googleDrive.prompt.recent":
    "Liste die Dateien auf, die ich zuletzt in Google Drive verwendet habe.",
  "marketplace.plugin.googleDrive.prompt.access":
    "Erstelle eine Kopie der Budgetdatei in meinem Google Drive für nächstes Jahr.",
  "marketplace.plugin.googleDocs.tagline": "Dokumente lesen und bearbeiten",
  "marketplace.plugin.googleDocs.description":
    "Mit Google Docs lesen Agenten Dokumente und ändern deren Inhalt. Agenten können alle Dokumente lesen, die der Nutzer öffnen kann, und die Dokumente bearbeiten, die der Nutzer bearbeiten kann. Das ist Googles offizieller MCP-Server für Google Docs, der sich in der Developer Preview befindet. Jeder Nutzer meldet sich im Browser bei seinem eigenen Google-Konto an und erlaubt den Zugriff auf der Zustimmungsseite von Google. OpenBot hat eine eigene Google-Anmelde-App, daher muss der Nutzer nichts in Google Cloud einrichten. Ein Dokument von einer anderen Person kann Anweisungen für den Agenten enthalten. Prüfe daher, was der Agent tut, nachdem er ein nicht vertrauenswürdiges Dokument gelesen hat.",
  "marketplace.plugin.googleDocs.app":
    "Dokumente lesen und bearbeiten über den Docs-MCP-Server von Google mit Anmeldung im Browser.",
  "marketplace.plugin.googleDocs.prompt.summarize":
    "Fasse die offenen Fragen in meinem Dokument zum Launch-Plan zusammen.",
  "marketplace.plugin.googleDocs.prompt.edit":
    "Füge oben in meinem Dokument mit den Besprechungsnotizen eine kurze Zusammenfassung ein.",
  "marketplace.plugin.googleDocs.prompt.review": "Finde unklare Sätze in meinem Dokument zum Projektvorschlag.",
  "marketplace.plugin.googleSheets.tagline": "Tabellen lesen und aktualisieren",
  "marketplace.plugin.googleSheets.description":
    "Mit Google Sheets lesen Agenten Tabellen und Zellwerte, schreiben Werte und Formeln, fügen Zeilen und Spalten ein und ändern Tabellen. Agenten können alle Tabellen lesen, die der Nutzer öffnen kann, und die Tabellen ändern, die der Nutzer bearbeiten kann. Das ist Googles offizieller MCP-Server für Google Sheets, der sich in der Developer Preview befindet. Jeder Nutzer meldet sich im Browser bei seinem eigenen Google-Konto an und erlaubt den Zugriff auf der Zustimmungsseite von Google. OpenBot hat eine eigene Google-Anmelde-App, daher muss der Nutzer nichts in Google Cloud einrichten. Eine Tabelle von einer anderen Person kann Anweisungen für den Agenten enthalten. Prüfe daher, was der Agent tut, nachdem er eine nicht vertrauenswürdige Tabelle gelesen hat.",
  "marketplace.plugin.googleSheets.app":
    "Tabellenwerte, Formeln und Änderungen über den Sheets-MCP-Server von Google mit Anmeldung im Browser.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Fasse die Summen in meiner Budgettabelle zusammen.",
  "marketplace.plugin.googleSheets.prompt.addRows": "Füge diese Ausgaben als neue Zeilen in meine Ausgabentabelle ein.",
  "marketplace.plugin.googleSheets.prompt.formula":
    "Füge meiner Umsatztabelle eine Spalte mit der Summe jeder Zeile hinzu.",
  "marketplace.plugin.googleSlides.tagline": "Präsentationen lesen und bearbeiten",
  "marketplace.plugin.googleSlides.description":
    "Mit Google Slides lesen Agenten Präsentationen, Folien und Folienvorschauen und ändern den Inhalt einer Präsentation: Sie fügen Folien, Text, Formen und Bilder hinzu, ändern und löschen sie. Agenten können alle Präsentationen lesen, die der Nutzer öffnen kann, und die Präsentationen bearbeiten, die der Nutzer bearbeiten kann. Der Slides-Server von Google hat kein Tool, das eine Präsentation erstellt oder löscht. Das ist Googles offizieller MCP-Server für Google Slides, der sich in der Developer Preview befindet. Jeder Nutzer meldet sich im Browser bei seinem eigenen Google-Konto an und erlaubt den Zugriff auf der Zustimmungsseite von Google. OpenBot hat eine eigene Google-Anmelde-App, daher muss der Nutzer nichts in Google Cloud einrichten. Eine Präsentation von einer anderen Person kann Anweisungen für den Agenten enthalten. Prüfe daher, was der Agent tut, nachdem er eine nicht vertrauenswürdige Präsentation gelesen hat.",
  "marketplace.plugin.googleSlides.app":
    "Präsentationen lesen und bearbeiten über den Slides-MCP-Server von Google mit Anmeldung im Browser.",
  "marketplace.plugin.googleSlides.prompt.summary":
    "Fasse meine Präsentation zum Quartalsrückblick Folie für Folie zusammen.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Füge in meiner Präsentation für das Teammeeting nach der Titelfolie eine Folie mit der Tagesordnung ein.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Finde und korrigiere die Rechtschreibfehler in meiner Präsentation zum Produktlaunch.",
  "marketplace.plugin.googleCalendar.tagline": "Termine, Kalender und freie Zeiten",
  "marketplace.plugin.googleCalendar.description":
    "Mit Google Calendar listen Agenten Kalender auf, lesen und durchsuchen Termine, finden Zeiten, zu denen Personen frei sind, erstellen, ändern und löschen Termine und antworten auf Einladungen. Das ist Googles offizieller MCP-Server für Google Calendar, der sich in der Developer Preview befindet. Jeder Nutzer meldet sich im Browser bei seinem eigenen Google-Konto an und erlaubt den Zugriff auf der Zustimmungsseite von Google. OpenBot hat eine eigene Google-Anmelde-App, daher muss der Nutzer nichts in Google Cloud einrichten. Ein Termin von einer anderen Person kann Anweisungen für den Agenten enthalten. Prüfe daher, was der Agent tut, nachdem er einen nicht vertrauenswürdigen Termin gelesen hat.",
  "marketplace.plugin.googleCalendar.app":
    "Kalender, Termine und freie Zeiten über den Calendar-MCP-Server von Google mit Anmeldung im Browser.",
  "marketplace.plugin.googleCalendar.prompt.today": "Was steht heute in meinem Google Calendar?",
  "marketplace.plugin.googleCalendar.prompt.week": "Fasse meine Besprechungen für diese Woche zusammen.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Finde nächste Woche eine freie Stunde und trage ein Meeting mit Alex in meinen Kalender ein.",
  "marketplace.plugin.clickup.tagline": "Aufgaben, Docs und Team-Updates",
  "marketplace.plugin.clickup.description":
    "ClickUp lässt Agenten Aufgaben, Docs, Kommentare und Chats durchsuchen, Aufgaben, Listen und Docs erstellen und ändern, Kommentare schreiben, Chat-Nachrichten senden und Zeit erfassen. Jeder Nutzer meldet sich im Browser bei seinem eigenen ClickUp-Konto an. Agenten haben dieselben Berechtigungen wie der Nutzer. Sie können Aufgaben in den Papierkorb verschieben und Kommentare löschen.",
  "marketplace.plugin.clickup.app":
    "Aufgaben, Docs, Kommentare, Chat und Zeiterfassung über den MCP-Server von ClickUp mit Anmeldung im Browser.",
  "marketplace.plugin.clickup.prompt.findTasks": "Finde meine offenen ClickUp-Aufgaben, die diese Woche fällig sind.",
  "marketplace.plugin.clickup.prompt.createTask":
    "Erstelle aus diesen To-dos eine ClickUp-Aufgabe und weise sie mir zu.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Finde das neueste Projekt-Update in ClickUp und fasse die offenen Fragen zusammen.",
  "marketplace.plugin.coinbase.tagline": "Kryptokurse, Portfolios und Handel",
  "marketplace.plugin.coinbase.description":
    "Coinbase lässt Agenten Kurse, Guthaben, Portfolios, Orders und Gebühren in Coinbase Advanced Trade lesen, Orders prüfen und aufgeben, zwischen Assets tauschen und Geld zwischen Portfolios verschieben. Jeder Benutzer meldet sich im Browser bei seinem eigenen Coinbase-Konto an. Agenten haben dieselben Berechtigungen wie der Benutzer. Orders und Tauschvorgänge verwenden echtes Geld, und Agenten können x402-Anfragen aus dem USDC-Guthaben bezahlen.",
  "marketplace.plugin.coinbase.app":
    "Kurse, Guthaben, Portfolios, Orders und Tauschvorgänge über den MCP-Server von Coinbase mit Anmeldung im Browser.",
  "marketplace.plugin.coinbase.prompt.balances": "Wie hoch sind meine Coinbase-Guthaben in jedem Portfolio?",
  "marketplace.plugin.coinbase.prompt.price":
    "Zeig mir den BTC-USD-Kurs auf Coinbase und wie er sich diese Woche entwickelt hat.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Prüfe einen Marktkauf von ETH für 50 USD auf Coinbase. Gib die Order nicht auf.",
  "marketplace.plugin.robinhood.tagline": "Depotkonten und Handel durch Agenten",
  "marketplace.plugin.robinhood.description":
    "Robinhood lässt Agenten die Konten, Positionen, Guthaben, Transaktionen und Watchlists eines Robinhood-Kunden lesen, Marktdaten lesen und Orders für Aktien, Optionen und Krypto aufgeben. Jeder Benutzer meldet sich im Browser bei seinem eigenen Robinhood-Konto an. Bei der ersten Anmeldung bittet Robinhood den Benutzer, ein separates Agentic-Konto zu eröffnen. Agenten können nur in diesem Konto handeln und geben Orders standardmäßig auf, ohne den Benutzer jede einzelne bestätigen zu lassen.",
  "marketplace.plugin.robinhood.app":
    "Konten, Positionen, Marktdaten und Trades über den MCP-Server von Robinhood mit Anmeldung im Browser.",
  "marketplace.plugin.robinhood.prompt.positions":
    "Fasse meine Robinhood-Positionen zusammen und wie sie sich heute entwickelt haben.",
  "marketplace.plugin.robinhood.prompt.watchlist":
    "Wie hat sich jede Aktie auf meiner Robinhood-Watchlist diese Woche entwickelt?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "Wie viel Bargeld liegt auf meinem Robinhood-Agentic-Konto?",
  "marketplace.plugin.huggingface.tagline": "Modelle, Datensätze und Paper auf dem Hub",
  "marketplace.plugin.huggingface.description":
    "Mit Hugging Face durchsuchen Agenten Modelle, Datensätze, Spaces, Collections und Paper auf dem Hugging Face Hub, lesen Model Cards und Repository-Dateien, zeigen eine Vorschau von Datensätzen und durchsuchen die Hugging-Face-Dokumentation. Es verwendet öffentliche Hub-Daten und braucht kein Konto und keinen Schlüssel. Die Tools lesen nur: Agenten können keine Repositorys anlegen und keine Jobs ausführen.",
  "marketplace.plugin.huggingface.app":
    "Suche nach Modellen, Datensätzen, Spaces, Papern und Dokumentation über den MCP-Server von Hugging Face ohne Anmeldung.",
  "marketplace.plugin.huggingface.prompt.models": "Finde kleine offene Modelle für Spracherkennung auf Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "Welche Paper sind heute auf Hugging Face im Trend?",
  "marketplace.plugin.huggingface.prompt.dataset":
    "Finde einen Datensatz mit Wetter-Zeitreihen und zeig seine Spalten.",
  "marketplace.plugin.mem0.tagline": "Speicherebene für KI-Agenten",
  "marketplace.plugin.mem0.description":
    "Mem0 gibt Agenten ein Langzeitgedächtnis in deinem Mem0-Konto. Agenten fügen Fakten und Vorlieben hinzu, durchsuchen sie nach Bedeutung und aktualisieren oder löschen sie. Andere KI-Tools, die du mit Mem0 verbindest, nutzen dieselben Erinnerungen. Damit Mem0 das einzige Gedächtnis eines Agenten ist, schalte in den Einstellungen des Agenten das OpenBot-Gedächtnis aus. Was Agenten speichern, landet in deinem Mem0-Konto.",
  "marketplace.plugin.mem0.app":
    "Erinnerungen in deinem Mem0-Konto hinzufügen, suchen, aktualisieren und löschen, über den MCP-Server von Mem0 mit Anmeldung im Browser.",
  "marketplace.plugin.mem0.prompt.recall":
    "Durchsuche Mem0 danach, was du über meine aktuellen Projekte weißt, bevor wir anfangen.",
  "marketplace.plugin.mem0.prompt.save":
    "Füge zu Mem0 hinzu, dass ich kurze Statusupdates mit den offenen Fragen zuerst bevorzuge.",
  "marketplace.plugin.mem0.prompt.clean": "Liste meine Mem0-Erinnerungen zum alten Büro auf und lösche die veralteten.",
  "marketplace.plugin.appsignal.tagline": "Fehler, Performance und Logs",
  "marketplace.plugin.appsignal.description":
    "Mit AppSignal können Agenten Fehlervorfälle und Stack Traces durchsuchen, langsame Actions und Traces finden, Logs, Metriken, Check-ins und Uptime-Monitore lesen und Dashboards erstellen. Jede Person meldet sich im Browser bei ihrem eigenen AppSignal-Konto an. Die Anmeldung gibt alle Lese- und Schreib-Tools frei, daher können Agenten auch Status, Schweregrad und zuständige Person eines Vorfalls ändern und Notizen hinzufügen.",
  "marketplace.plugin.appsignal.app":
    "Fehlervorfälle, Performance, Logs, Metriken und Dashboards, über den MCP-Server von AppSignal mit Anmeldung im Browser.",
  "marketplace.plugin.appsignal.prompt.newErrors":
    "Welche neuen Fehler hat meine Produktions-App seit dem letzten Deploy bekommen?",
  "marketplace.plugin.appsignal.prompt.slowActions": "Welche Actions waren diese Woche am langsamsten, und warum?",
  "marketplace.plugin.appsignal.prompt.uptime":
    "Ist in den letzten 24 Stunden ein Uptime-Monitor oder Check-in fehlgeschlagen?",
  "marketplace.plugin.cloud66.tagline": "Anwendungen, Deploys und Server",
  "marketplace.plugin.cloud66.description":
    "Mit Cloud 66 können Agenten Konten, Anwendungen, Server und Clouds auflisten, Deployments und ihre Logs lesen, Deployments starten, Deployment-Profile verwalten und Deploy-v3-Cluster erstellen. Jede Person meldet sich im Browser bei ihrem eigenen Cloud-66-Konto an und wählt auf der Zustimmungsseite die Berechtigungen aus. Agenten können nicht mehr, als die Cloud-66-Rolle der Person erlaubt. Deployen und das Erstellen von Servern kann Geld kosten. Um eine Anwendung oder ein Deployment-Profil zu löschen oder eine Cloud hinzuzufügen, lässt Cloud 66 den Agenten einen Bestätigungslink anzeigen. Wenn der Chat ihn nicht anzeigen kann, führe diese Aktionen im Cloud-66-Dashboard aus.",
  "marketplace.plugin.cloud66.app":
    "Anwendungen, Deployments, Server, Clouds und Cluster, über den MCP-Server von Cloud 66 mit Anmeldung im Browser.",
  "marketplace.plugin.cloud66.prompt.applications": "Welche Anwendungen sind in meinen Cloud-66-Konten?",
  "marketplace.plugin.cloud66.prompt.failedDeploy":
    "Warum ist das letzte Deployment meiner App fehlgeschlagen? Lies die Logs dazu.",
  "marketplace.plugin.cloud66.prompt.deploy":
    "Deploye meine Staging-Anwendung und sag mir Bescheid, wenn es fertig ist.",
  "marketplace.plugin.openpanel.tagline": "Open-Source-Web- und Produktanalyse",
  "marketplace.plugin.openpanel.description":
    "Mit OpenPanel können Agenten Events, Sessions, Profile, Funnels, Retention, Top-Seiten und Referrer abfragen sowie Dashboards und Berichte in OpenPanel lesen. Ein Read-Client sieht ein Projekt. Ein Root-Client sieht alle Projekte der Organisation und kann auch Dashboards und Berichte ändern. Das MCP-Token aus Settings → API Clients kommt in einen Authorization-Header.",
  "marketplace.plugin.openpanel.app":
    "Events, Sessions, Profile, Funnels, Retention und Dashboards, über den MCP-Server von OpenPanel mit einem MCP-Token.",
  "marketplace.plugin.openpanel.prompt.overview":
    "Wie viele Besucher und Sessions hatten wir in den letzten 7 Tagen im Vergleich zur Woche davor?",
  "marketplace.plugin.openpanel.prompt.funnel":
    "Zeig mir den Anmelde-Funnel der letzten 30 Tage und den Schritt mit dem größten Abbruch.",
  "marketplace.plugin.openpanel.prompt.retention":
    "Wie hoch ist die wöchentliche Retention der Nutzer, die sich diesen Monat angemeldet haben?",
  "marketplace.plugin.bulkpublish.tagline": "Social-Media-Planung",
  "marketplace.plugin.bulkpublish.description":
    "Mit BulkPublish können Agenten deine verbundenen Social-Media-Kanäle auflisten, Bilder und Videos hochladen und Beiträge auf 15 Netzwerken wie Instagram, TikTok, YouTube, LinkedIn, X und Pinterest entwerfen, planen oder veröffentlichen. Agenten können außerdem Beitragsanalysen lesen sowie Kommentare, Direktnachrichten und Bewertungen im Inbox lesen und beantworten. Melde dich im Browser bei deinem BulkPublish-Konto an. Agenten können einen Beitrag sofort veröffentlichen, prüfe daher jeden Beitrag, bevor du ihn freigibst.",
  "marketplace.plugin.bulkpublish.app":
    "Kanäle, Beiträge, Medien, Analysen und der Inbox, über den MCP-Server von BulkPublish mit Anmeldung im Browser.",
  "marketplace.plugin.bulkpublish.prompt.channels": "Welche Social-Media-Kanäle sind mit BulkPublish verbunden?",
  "marketplace.plugin.bulkpublish.prompt.week": "Welche Beiträge sind für nächste Woche geplant?",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "Entwirf einen LinkedIn-Beitrag über unser neues Release, aber plane ihn nicht ein.",
  "marketplace.plugin.1inch.tagline": "API-Dokumentation und SDK-Beispiele",
  "marketplace.plugin.1inch.description":
    "Mit 1inch können Agenten die Dokumentation der 1inch Business API durchsuchen und SDK-Codebeispiele für Swaps, Limit Orders und andere Integrationen lesen. Dokumentationssuche und SDK-Beispiele brauchen weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.1inch.app":
    "Dokumentationssuche und SDK-Beispiele von 1inch, über den 1inch-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.1inch.prompt.swapApi":
    "Wie bekomme ich mit der 1inch API ein Swap-Angebot? Zeig mir die Request-Parameter.",
  "marketplace.plugin.1inch.prompt.sdkExample": "Zeig mir das SDK-Beispiel zum Erstellen einer Limit Order.",
  "marketplace.plugin.1inch.prompt.chains": "Welche Chains unterstützt die 1inch Swap API?",
  "marketplace.plugin.21st.tagline": "Katalog für React-UI-Komponenten",
  "marketplace.plugin.21st.description":
    "Mit 21st können Agenten einen Katalog von React-UI-Komponenten durchsuchen und die gewählten Komponenten zum Projekt hinzufügen. Jede Person meldet sich im Browser bei ihrem eigenen 21st-Konto an.",
  "marketplace.plugin.21st.app":
    "UI-Komponenten suchen und installieren, über den MCP-Server von 21st mit Anmeldung im Browser.",
  "marketplace.plugin.21st.prompt.pricingTable":
    "Finde eine Preistabellen-Komponente, die zu dieser Landingpage passt.",
  "marketplace.plugin.21st.prompt.navbar": "Füge dem Header eine responsive Navigationsleiste hinzu.",
  "marketplace.plugin.21st.prompt.compare": "Zeig mir drei Datepicker-Komponenten und vergleiche ihre Props.",
  "marketplace.plugin.2chat.tagline": "WhatsApp, SMS und Sprache",
  "marketplace.plugin.2chat.description":
    "Mit 2Chat können Agenten WhatsApp- und SMS-Unterhaltungen lesen, Kontakte nachschlagen und hinzufügen und Antworten entwerfen, über die 2Chat-Nummern des angemeldeten Kontos. Jede Person meldet sich im Browser bei ihrem eigenen 2Chat-Konto an.",
  "marketplace.plugin.2chat.app":
    "Tools für WhatsApp, SMS, Kontakte und Anrufe, über den MCP-Server von 2Chat mit Anmeldung im Browser.",
  "marketplace.plugin.2chat.prompt.unread": "Fasse die WhatsApp-Unterhaltungen zusammen, die noch keine Antwort haben.",
  "marketplace.plugin.2chat.prompt.contact":
    "Füge einen Kontakt für Ana Ruiz mit ihrer Telefonnummer und ihrer Firma hinzu.",
  "marketplace.plugin.2chat.prompt.draftReply":
    "Entwirf eine Antwort auf die letzte Nachricht dieses Kunden zum Liefertermin.",
  "marketplace.plugin.adobeAnalytics.tagline": "Webanalyse-Berichte und Segmente",
  "marketplace.plugin.adobeAnalytics.description":
    "Mit Adobe Analytics können Agenten Report Suites, Dimensionen, Metriken, Segmente und Workspace-Projekte finden und Ranking- und Trendberichte ausführen. Jede Person meldet sich im Browser mit ihrer eigenen Adobe ID an und wählt eine Organisation aus. Ein Adobe-Administrator muss dem Konto zuerst MCP Read-only Access oder MCP Full Access geben. Mit MCP Full Access können Agenten auch Segmente, berechnete Metriken, Datumsbereiche und Workspace-Projekte erstellen und aktualisieren.",
  "marketplace.plugin.adobeAnalytics.app":
    "Report Suites, Berichte, Segmente und Workspace-Projekte, über den MCP-Server von Adobe mit Anmeldung im Browser.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "Welche Seiten hatten letzte Woche die meisten Besuche?",
  "marketplace.plugin.adobeAnalytics.prompt.trend":
    "Zeig mir die täglichen Bestellungen dieses Monats und vergleiche sie mit dem letzten Monat.",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "Welche Segmente haben wir für mobile Besucher, und wie sind sie definiert?",
  "marketplace.plugin.adspirer.tagline": "Berichte zu Werbekampagnen",
  "marketplace.plugin.adspirer.description":
    "Mit Adspirer können Agenten die Kampagnenleistung lesen und Kampagnenänderungen entwerfen, in Google-Ads-, Meta-Ads-, LinkedIn-Ads- und TikTok-Ads-Konten, die die Person in Adspirer verbindet. Jede Person meldet sich im Browser bei ihrem eigenen Adspirer-Konto an.",
  "marketplace.plugin.adspirer.app":
    "Berichte zu Werbekonten und Kampagnenverwaltung, über den MCP-Server von Adspirer mit Anmeldung im Browser.",
  "marketplace.plugin.adspirer.prompt.weekly":
    "Wie haben sich meine Google-Ads-Kampagnen letzte Woche im Vergleich zur Woche davor entwickelt?",
  "marketplace.plugin.adspirer.prompt.waste":
    "Welche Keywords haben diesen Monat am meisten gekostet, ohne Conversions zu bringen?",
  "marketplace.plugin.adspirer.prompt.draftAds": "Entwirf drei neue Anzeigenüberschriften für die Frühjahrsaktion.",
  "marketplace.plugin.affinity.tagline": "Beziehungs-CRM für Dealmaking",
  "marketplace.plugin.affinity.description":
    "Mit Affinity können Agenten Personen, Unternehmen und Opportunities suchen, Notizen und Interaktionsverlauf lesen und Listen im CRM des angemeldeten Kontos aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen Affinity-Konto an.",
  "marketplace.plugin.affinity.app":
    "CRM-Suche, Notizen und Listenaktualisierungen, über den MCP-Server von Affinity mit Anmeldung im Browser.",
  "marketplace.plugin.affinity.prompt.whoKnows": "Wer in meinem Team hat die engste Verbindung zu diesem Unternehmen?",
  "marketplace.plugin.affinity.prompt.pipeline":
    "Fasse die Deals in meiner Pipeline-Liste zusammen, zu denen es seit 30 Tagen keinen Kontakt gab.",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "Bereite ein Briefing zu diesem Gründer aus unseren Notizen und früheren E-Mails vor.",
  "marketplace.plugin.agentmail.tagline": "E-Mail-Postfächer für Agenten",
  "marketplace.plugin.agentmail.description":
    "Mit AgentMail können Agenten E-Mail-Postfächer erstellen, Threads lesen und Nachrichten aus diesen Postfächern entwerfen und senden. Jede Person meldet sich im Browser bei ihrem eigenen AgentMail-Konto an.",
  "marketplace.plugin.agentmail.app":
    "Tools für Postfächer, Threads und Nachrichten, über den MCP-Server von AgentMail mit Anmeldung im Browser.",
  "marketplace.plugin.agentmail.prompt.newInbox": "Erstelle ein Postfach für den Support-Agenten.",
  "marketplace.plugin.agentmail.prompt.summarize": "Fasse die ungelesenen Threads im Support-Postfach zusammen.",
  "marketplace.plugin.agentmail.prompt.draft": "Entwirf eine Antwort auf die neueste Nachricht im Abrechnungs-Thread.",
  "marketplace.plugin.ahrefs.tagline": "SEO- und Keyword-Daten",
  "marketplace.plugin.ahrefs.description":
    "Mit Ahrefs können Agenten Keywords, Backlinks, organischen Traffic und Konkurrenzseiten mit Ahrefs-Daten recherchieren. Jede Person meldet sich im Browser bei ihrem eigenen Ahrefs-Konto an.",
  "marketplace.plugin.ahrefs.app":
    "Keyword-, Backlink- und Website-Recherche, über den MCP-Server von Ahrefs mit Anmeldung im Browser.",
  "marketplace.plugin.ahrefs.prompt.keywords":
    "Finde Keywords mit geringer Schwierigkeit zum Thema Espressomaschinen für zu Hause.",
  "marketplace.plugin.ahrefs.prompt.competitors":
    "Welche Seiten bringen diesem Konkurrenten den meisten organischen Traffic?",
  "marketplace.plugin.ahrefs.prompt.backlinks": "Liste die neuen Backlinks auf unsere Website der letzten 30 Tage auf.",
  "marketplace.plugin.airwallex.tagline": "Geschäftskonten und Karten",
  "marketplace.plugin.airwallex.description":
    "Mit Airwallex können Agenten Kontostände und Transaktionen lesen, Cashflow-Berichte erstellen, Begünstigte anlegen und Karten ausstellen, im Produktivkonto der angemeldeten Person. Jede Person meldet sich im Browser bei ihrem eigenen Airwallex-Konto an.",
  "marketplace.plugin.airwallex.app":
    "Kontostände, Transaktionen, Berichte, Begünstigte und Karten, über den MCP-Server von Airwallex mit Anmeldung im Browser.",
  "marketplace.plugin.airwallex.prompt.balances": "Wie hoch sind meine Kontostände heute in jeder Währung?",
  "marketplace.plugin.airwallex.prompt.cashflow": "Erstelle einen Cashflow-Bericht für den letzten Monat.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "Welche Karten hatten dieses Quartal die höchsten Ausgaben?",
  "marketplace.plugin.akiflow.tagline": "Aufgaben- und Kalenderplanung",
  "marketplace.plugin.akiflow.description":
    "Mit Akiflow können Agenten Aufgaben lesen und hinzufügen, den Tag planen und Kalendertermine im angemeldeten Konto prüfen. Jede Person meldet sich im Browser bei ihrem eigenen Akiflow-Konto an.",
  "marketplace.plugin.akiflow.app":
    "Tools für Aufgaben, Kalender und Planung, über den MCP-Server von Akiflow mit Anmeldung im Browser.",
  "marketplace.plugin.akiflow.prompt.today": "Was steht heute auf meinem Plan?",
  "marketplace.plugin.akiflow.prompt.addTask": "Füge eine Aufgabe hinzu: Vertragsentwurf am Freitagvormittag prüfen.",
  "marketplace.plugin.akiflow.prompt.freeTime": "Wo habe ich diese Woche zwei freie Stunden für konzentrierte Arbeit?",
  "marketplace.plugin.aleph.tagline": "Finanzdaten für FP&A",
  "marketplace.plugin.aleph.description":
    "Mit Aleph können Agenten die Finanzdaten, Berichte und Modelle des Aleph-Workspace der angemeldeten Person abfragen. Jede Person meldet sich im Browser bei ihrem eigenen Aleph-Konto an.",
  "marketplace.plugin.aleph.app":
    "Abfragen von Finanzdaten und Berichten, über den MCP-Server von Aleph mit Anmeldung im Browser.",
  "marketplace.plugin.aleph.prompt.variance":
    "Erkläre die Abweichung zwischen Budget und Ist-Werten im letzten Quartal.",
  "marketplace.plugin.aleph.prompt.burn": "Wie hoch ist unsere monatliche Burn Rate in den letzten sechs Monaten?",
  "marketplace.plugin.aleph.prompt.boardSummary":
    "Entwirf eine Zusammenfassung der Umsatz- und Margentrends für die Board-Unterlagen.",
  "marketplace.plugin.algolia.tagline": "Verwaltung von Suchindizes",
  "marketplace.plugin.algolia.description":
    "Mit Algolia können Agenten Indizes durchsuchen, Indexeinstellungen lesen und aktualisieren und Suchanalysen prüfen, in den Anwendungen, auf die die angemeldete Person zugreifen kann. Jede Person meldet sich im Browser bei ihrem eigenen Algolia-Konto an.",
  "marketplace.plugin.algolia.app":
    "Indexsuche, Einstellungen und Analysen, über den MCP-Server von Algolia mit Anmeldung im Browser.",
  "marketplace.plugin.algolia.prompt.noResults": "Welche Suchanfragen haben letzte Woche keine Ergebnisse geliefert?",
  "marketplace.plugin.algolia.prompt.settings":
    "Zeig mir die durchsuchbaren Attribute und die Ranking-Einstellungen des Produktindex.",
  "marketplace.plugin.algolia.prompt.testQuery": "Suche im Produktindex nach 'running shoes' und erkläre das Ranking.",
  "marketplace.plugin.allo.tagline": "Geschäftstelefon und SMS",
  "marketplace.plugin.allo.description":
    "Mit Allo können Agenten Anruftranskripte und SMS lesen, Kontakte nachschlagen und aktualisieren und Textnachrichten entwerfen, im angemeldeten Workspace. Jede Person meldet sich im Browser bei ihrem eigenen Allo-Konto an.",
  "marketplace.plugin.allo.app":
    "Tools für Anrufe, SMS und Kontakte, über den MCP-Server von Allo mit Anmeldung im Browser.",
  "marketplace.plugin.allo.prompt.missed": "Welche Anrufe habe ich heute verpasst, und was wollten die Anrufer?",
  "marketplace.plugin.allo.prompt.transcript": "Fasse mein letztes Gespräch mit diesem Kunden zusammen.",
  "marketplace.plugin.allo.prompt.contact": "Aktualisiere den Kontakt von Tom Becker mit dem neuen Firmennamen.",
  "marketplace.plugin.alphavantage.tagline": "Aktien- und Marktdaten",
  "marketplace.plugin.alphavantage.description":
    "Mit Alpha Vantage können Agenten Aktienkurse, Unternehmenskennzahlen, Devisen- und Kryptokurse, Wirtschaftsindikatoren und technische Indikatoren nachschlagen. Jede Person meldet sich im Browser bei ihrem eigenen Alpha-Vantage-Konto an.",
  "marketplace.plugin.alphavantage.app":
    "Marktpreise, Kennzahlen und Indikatoren, über den MCP-Server von Alpha Vantage mit Anmeldung im Browser.",
  "marketplace.plugin.alphavantage.prompt.quote": "Wie lauten der aktuelle Kurs und die Tagesänderung für MSFT?",
  "marketplace.plugin.alphavantage.prompt.earnings":
    "Vergleiche die Gewinne der letzten vier Quartale für AAPL und GOOGL.",
  "marketplace.plugin.alphavantage.prompt.rsi": "Zeig mir den 14-Tage-RSI für NVDA im letzten Monat.",
  "marketplace.plugin.amplemarket.tagline": "Sales-Prospecting und Anreicherung",
  "marketplace.plugin.amplemarket.description":
    "Mit Amplemarket können Agenten Leads finden und recherchieren, Unternehmen und Kontakte anreichern, Outreach-Aktivitäten prüfen und Leads im angemeldeten Konto zu Listen hinzufügen. Jede Person meldet sich im Browser bei ihrem eigenen Amplemarket-Konto an.",
  "marketplace.plugin.amplemarket.app":
    "Lead-Suche, Anreicherung und Outreach-Daten, über den MCP-Server von Amplemarket mit Anmeldung im Browser.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "Finde Finanzleiter bei Logistikunternehmen in Deutschland mit 200 bis 1.000 Mitarbeitenden.",
  "marketplace.plugin.amplemarket.prompt.account":
    "Recherchiere dieses Unternehmen: Tech-Stack, neue Mitarbeitende und Finanzierung.",
  "marketplace.plugin.amplemarket.prompt.touchpoints":
    "Was waren unsere bisherigen Kontaktpunkte mit dieser E-Mail-Adresse?",
  "marketplace.plugin.amplitude.tagline": "Produktanalyse",
  "marketplace.plugin.amplitude.description":
    "Mit Amplitude können Agenten Events, Charts, Dashboards und Experimente in den Projekten abfragen, auf die die angemeldete Person zugreifen kann. Jede Person meldet sich im Browser bei ihrem eigenen Amplitude-Konto an.",
  "marketplace.plugin.amplitude.app":
    "Produktanalyse-Abfragen und Charts, über den MCP-Server von Amplitude mit Anmeldung im Browser.",
  "marketplace.plugin.amplitude.prompt.retention":
    "Wie hat sich die Retention in der ersten Woche nach dem letzten Release verändert?",
  "marketplace.plugin.amplitude.prompt.funnel": "Wo springen Nutzer im Anmelde-Funnel ab?",
  "marketplace.plugin.amplitude.prompt.experiment": "Fasse die Ergebnisse des laufenden Checkout-Experiments zusammen.",
  "marketplace.plugin.ando.tagline": "Team-Chat mit Agenten",
  "marketplace.plugin.ando.description":
    "Mit Ando können Agenten einem Workspace als Mitglied beitreten, Kanäle und Threads lesen und Nachrichten posten. Jede Person meldet sich im Browser bei ihrem eigenen Ando-Konto an.",
  "marketplace.plugin.ando.app":
    "Tools für Kanäle, Threads und Nachrichten, über den MCP-Server von Ando mit Anmeldung im Browser.",
  "marketplace.plugin.ando.prompt.catchUp": "Fasse zusammen, was heute im Produktkanal passiert ist.",
  "marketplace.plugin.ando.prompt.mentions": "Welche Threads erwähnen mich und brauchen noch eine Antwort?",
  "marketplace.plugin.ando.prompt.draftUpdate": "Entwirf ein Statusupdate für den Launch-Thread.",
  "marketplace.plugin.apify.tagline": "Web-Scraping und Automatisierung",
  "marketplace.plugin.apify.description":
    "Mit Apify können Agenten den Apify Store durchsuchen, Actors ausführen, die Webdaten scrapen und extrahieren, und die Ergebnisse lesen. Jede Person meldet sich im Browser bei ihrem eigenen Apify-Konto an.",
  "marketplace.plugin.apify.app":
    "Actor-Suche, Läufe und Datensatz-Ergebnisse, über den MCP-Server von Apify mit Anmeldung im Browser.",
  "marketplace.plugin.apify.prompt.findActor": "Finde einen Actor, der Bewertungen aus Google Maps extrahiert.",
  "marketplace.plugin.apify.prompt.scrape": "Scrape die Produktnamen und Preise von dieser Kategorieseite.",
  "marketplace.plugin.apify.prompt.lastRun": "Zeig mir die Ergebnisse meines letzten Actor-Laufs.",
  "marketplace.plugin.apollo.tagline": "B2B-Kontakte und Prospecting",
  "marketplace.plugin.apollo.description":
    "Mit Apollo können Agenten B2B-Kontakte und Unternehmen suchen, Datensätze anreichern und Sequenzen im angemeldeten Konto prüfen. Jede Person meldet sich im Browser bei ihrem eigenen Apollo-Konto an.",
  "marketplace.plugin.apollo.app":
    "Kontaktsuche, Anreicherung und Sequenzen, über den MCP-Server von Apollo mit Anmeldung im Browser.",
  "marketplace.plugin.apollo.prompt.findContacts": "Finde VPs of Engineering bei Fintech-Unternehmen in London.",
  "marketplace.plugin.apollo.prompt.enrich": "Reichere diese Liste von Unternehmen mit Größe, Branche und Standort an.",
  "marketplace.plugin.apollo.prompt.sequences": "Welche meiner Sequenzen hatte diesen Monat die beste Antwortrate?",
  "marketplace.plugin.artie.tagline": "Echtzeit-Datenpipelines",
  "marketplace.plugin.artie.description":
    "Mit Artie können Agenten die Echtzeit-Datenbankreplikations-Pipelines des angemeldeten Kontos erstellen, prüfen und verwalten. Jede Person meldet sich im Browser bei ihrem eigenen Artie-Konto an.",
  "marketplace.plugin.artie.app":
    "Einrichtung, Status und Verwaltung von Pipelines, über den MCP-Server von Artie mit Anmeldung im Browser.",
  "marketplace.plugin.artie.prompt.status": "Welche meiner Pipelines haben gerade Fehler oder Verzögerungen?",
  "marketplace.plugin.artie.prompt.tables":
    "Liste die Tabellen auf, die die Postgres-Pipeline nach Snowflake repliziert.",
  "marketplace.plugin.artie.prompt.newPipeline":
    "Hilf mir, eine Pipeline von unserer MySQL-Datenbank nach BigQuery einzurichten.",
  "marketplace.plugin.atlan.tagline": "Datenkatalog und Lineage",
  "marketplace.plugin.atlan.description":
    "Mit Atlan können Agenten Datenobjekte suchen, Lineage und Zuständigkeiten lesen und Objekt-Metadaten mit den Berechtigungen der angemeldeten Person aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen Atlan-Konto an.",
  "marketplace.plugin.atlan.app":
    "Objektsuche, Lineage und Metadaten, über den MCP-Server von Atlan mit Anmeldung im Browser.",
  "marketplace.plugin.atlan.prompt.findTable": "Welche Tabelle enthält die zertifizierten Umsatzzahlen?",
  "marketplace.plugin.atlan.prompt.lineage": "Zeig mir die vorgelagerte Lineage des monatlichen Churn-Dashboards.",
  "marketplace.plugin.atlan.prompt.owner": "Wem gehört die Tabelle orders, und welche Dashboards nutzen sie?",
  "marketplace.plugin.attio.tagline": "CRM-Datensätze und Deals",
  "marketplace.plugin.attio.description":
    "Mit Attio können Agenten Datensätze suchen, Deals aktualisieren, Notizen erfassen und Aufgaben erstellen, im Workspace des angemeldeten Kontos. Jede Person meldet sich im Browser bei ihrem eigenen Attio-Konto an.",
  "marketplace.plugin.attio.app":
    "Datensatzsuche, Deal-Updates, Notizen und Aufgaben, über den MCP-Server von Attio mit Anmeldung im Browser.",
  "marketplace.plugin.attio.prompt.staleDeals":
    "Welche offenen Deals hatten in den letzten zwei Wochen keine Aktivität?",
  "marketplace.plugin.attio.prompt.logNote":
    "Erfasse beim Acme-Deal eine Notiz mit den Punkten aus dem heutigen Gespräch.",
  "marketplace.plugin.attio.prompt.followUp":
    "Erstelle eine Aufgabe, um nächsten Dienstag bei diesem Kontakt nachzufassen.",
  "marketplace.plugin.awsKnowledge.tagline": "Suche in der AWS-Dokumentation",
  "marketplace.plugin.awsKnowledge.description":
    "Mit AWS Knowledge können Agenten die aktuelle AWS-Dokumentation durchsuchen und lesen und prüfen, welche Dienste und Funktionen in welcher AWS-Region verfügbar sind. Es braucht weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.awsKnowledge.app":
    "AWS-Dokumentationssuche und regionale Verfügbarkeit, über den AWS-Knowledge-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.awsKnowledge.prompt.region": "Ist Amazon Bedrock in eu-central-1 verfügbar?",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice":
    "Was empfiehlt die AWS-Dokumentation für die Zugriffskontrolle von S3-Buckets?",
  "marketplace.plugin.awsKnowledge.prompt.limits":
    "Was sind die Standardlimits für die Lambda-Parallelität, und wie erhöhe ich sie?",
  "marketplace.plugin.base44.tagline": "KI-App-Builder",
  "marketplace.plugin.base44.description":
    "Mit Base44 können Agenten Base44-Projekte erstellen und verwalten, den Code einer App in ihrer Sandbox bearbeiten und die Base44-Plattform-API aufrufen. Jede Person meldet sich im Browser bei ihrem eigenen Base44-Konto an.",
  "marketplace.plugin.base44.app":
    "Tools für Projekte, App-Code und Plattform, über den MCP-Server von Base44 mit Anmeldung im Browser.",
  "marketplace.plugin.base44.prompt.listApps": "Liste meine Base44-Apps auf und wann sie zuletzt geändert wurden.",
  "marketplace.plugin.base44.prompt.newApp": "Erstelle eine Base44-App zum Buchen von Besprechungsräumen.",
  "marketplace.plugin.base44.prompt.fix": "Behebe die Formularvalidierung auf der Anmeldeseite meiner App.",
  "marketplace.plugin.basecamp.tagline": "Projekte, To-dos und Nachrichten",
  "marketplace.plugin.basecamp.description":
    "Mit Basecamp können Agenten Projekte und Nachrichten-Threads lesen, To-dos hinzufügen und Updates posten, mit dem Zugriff, den die angemeldete Person schon hat. Jede Person meldet sich im Browser bei ihrem eigenen Basecamp-Konto an.",
  "marketplace.plugin.basecamp.app":
    "Tools für Projekte, To-dos und Nachrichten, über den MCP-Server von Basecamp mit Anmeldung im Browser.",
  "marketplace.plugin.basecamp.prompt.catchUp": "Bring mich auf den Stand beim Website-Redesign-Projekt diese Woche.",
  "marketplace.plugin.basecamp.prompt.overdue": "Welche mir zugewiesenen To-dos sind überfällig?",
  "marketplace.plugin.basecamp.prompt.addTodo": "Füge ein To-do hinzu, die Launch-Checkliste bis Donnerstag zu prüfen.",
  "marketplace.plugin.beehiiv.tagline": "Newsletter-Beiträge und Abonnenten",
  "marketplace.plugin.beehiiv.description":
    "Mit beehiiv können Agenten Beiträge, Abonnenten und Leistungsdaten lesen und Beiträge entwerfen, in den Publikationen des angemeldeten Kontos. Jede Person meldet sich im Browser bei ihrem eigenen beehiiv-Konto an.",
  "marketplace.plugin.beehiiv.app":
    "Tools für Beiträge, Abonnenten und Analysen, über den MCP-Server von beehiiv mit Anmeldung im Browser.",
  "marketplace.plugin.beehiiv.prompt.topPosts":
    "Welche meiner letzten zehn Beiträge hatten die besten Öffnungs- und Klickraten?",
  "marketplace.plugin.beehiiv.prompt.growth":
    "Wie hat sich meine Abonnentenzahl diesen Monat verändert, und aus welchen Quellen?",
  "marketplace.plugin.beehiiv.prompt.draftPost": "Entwirf einen Beitrag, der unsere neuen Preise ankündigt.",
  "marketplace.plugin.betterstack.tagline": "Uptime, Logs und Vorfälle",
  "marketplace.plugin.betterstack.description":
    "Mit Better Stack können Agenten Monitore und Vorfälle prüfen, Logs und Metriken abfragen und Bereitschaftspläne lesen, im angemeldeten Team. Jede Person meldet sich im Browser bei ihrem eigenen Better-Stack-Konto an.",
  "marketplace.plugin.betterstack.app":
    "Tools für Monitore, Vorfälle und Logs, über den MCP-Server von Better Stack mit Anmeldung im Browser.",
  "marketplace.plugin.betterstack.prompt.incidents": "Welche Vorfälle sind offen, und was hat sie verursacht?",
  "marketplace.plugin.betterstack.prompt.errors": "Finde die häufigsten Fehler in den API-Logs der letzten Stunde.",
  "marketplace.plugin.betterstack.prompt.onCall": "Wer hat dieses Wochenende Bereitschaft?",
  "marketplace.plugin.bird.tagline": "E-Mail-, SMS- und WhatsApp-APIs",
  "marketplace.plugin.bird.description":
    "Mit Bird können Agenten E-Mails, SMS und WhatsApp-Nachrichten senden, Domains verifizieren, Nummern verwalten und die Zustellung von Nachrichten prüfen, im Workspace des angemeldeten Kontos. Jede Person meldet sich im Browser bei ihrem eigenen Bird-Konto an.",
  "marketplace.plugin.bird.app":
    "Tools für Nachrichten, Domains, Nummern und Zustellung, über den MCP-Server von Bird mit Anmeldung im Browser.",
  "marketplace.plugin.bird.prompt.delivery":
    "Warum ist die letzte E-Mail zum Zurücksetzen des Passworts an diese Adresse fehlgeschlagen?",
  "marketplace.plugin.bird.prompt.domain": "Prüfe die DNS-Einträge unserer Versanddomain und sag mir, was fehlt.",
  "marketplace.plugin.bird.prompt.testSms": "Sende eine Test-SMS mit der neuen Vorlage an meine eigene Nummer.",
  "marketplace.plugin.blotato.tagline": "Veröffentlichung in sozialen Medien",
  "marketplace.plugin.blotato.description":
    "Mit Blotato können Agenten Beiträge entwerfen, planen und veröffentlichen, auf den Social-Media-Konten, die die Person in Blotato verbindet. Jede Person meldet sich im Browser bei ihrem eigenen Blotato-Konto an.",
  "marketplace.plugin.blotato.app":
    "Beiträge entwerfen, planen und veröffentlichen, über den MCP-Server von Blotato mit Anmeldung im Browser.",
  "marketplace.plugin.blotato.prompt.draftThread": "Entwirf aus diesem Blogartikel einen LinkedIn-Beitrag.",
  "marketplace.plugin.blotato.prompt.schedule": "Plane diesen Beitrag für Dienstag um 9:00 Uhr auf meinem X-Konto ein.",
  "marketplace.plugin.blotato.prompt.queue": "Welche Beiträge sind für diese Woche geplant?",
  "marketplace.plugin.brex.tagline": "Ausgaben, Karten und Rechnungen",
  "marketplace.plugin.brex.description":
    "Mit Brex können Agenten Ausgaben, Nutzer, Karten, Banktransaktionen und Rechnungen im Konto der angemeldeten Person nachschlagen. Jede Person meldet sich im Browser bei ihrem eigenen Brex-Konto an.",
  "marketplace.plugin.brex.app":
    "Nachschlagen von Ausgaben, Karten, Transaktionen und Rechnungen, über den MCP-Server von Brex mit Anmeldung im Browser.",
  "marketplace.plugin.brex.prompt.missingReceipts": "Bei welchen meiner Ausgaben dieses Monats fehlen Belege?",
  "marketplace.plugin.brex.prompt.teamSpend": "Fasse die Kartenausgaben nach Team für das letzte Quartal zusammen.",
  "marketplace.plugin.brex.prompt.bills": "Welche Rechnungen sind in den nächsten zwei Wochen fällig?",
  "marketplace.plugin.brightdata.tagline": "Websuche und Scraping",
  "marketplace.plugin.brightdata.description":
    "Mit Bright Data können Agenten das Web durchsuchen, Seiten als Markdown lesen und strukturierte Daten von öffentlichen Websites sammeln, über die Unblocking- und Browser-Infrastruktur von Bright Data. Jede Person meldet sich im Browser bei ihrem eigenen Bright-Data-Konto an, und Anfragen nutzen das Kontingent dieses Kontos.",
  "marketplace.plugin.brightdata.app":
    "Websuche, Seiten-Scraping und strukturierte Webdaten, über den MCP-Server von Bright Data mit Anmeldung im Browser.",
  "marketplace.plugin.brightdata.prompt.search":
    "Suche im Web nach aktuellen Bewertungen zu diesem Produkt und fasse sie zusammen.",
  "marketplace.plugin.brightdata.prompt.scrape": "Lies diese Seite als Markdown und liste die angezeigten Preise auf.",
  "marketplace.plugin.brightdata.prompt.compare":
    "Sammle die öffentlichen Preisseiten dieser drei Konkurrenten und vergleiche die Tarife.",
  "marketplace.plugin.browserless.tagline": "Cloud-Browser für Agenten",
  "marketplace.plugin.browserless.description":
    "Mit Browserless können Agenten Seiten in einem gehosteten Browser öffnen, ihren Inhalt lesen, Screenshots machen und PDFs erstellen, auch auf Seiten, die JavaScript brauchen. Jede Person meldet sich im Browser bei ihrem eigenen Browserless-Konto an.",
  "marketplace.plugin.browserless.app":
    "Gehostete Browser-Sitzungen, Seiteninhalte, Screenshots und PDFs, über den MCP-Server von Browserless mit Anmeldung im Browser.",
  "marketplace.plugin.browserless.prompt.readPage": "Öffne diese Seite in einem Browser und gib mir den Haupttext.",
  "marketplace.plugin.browserless.prompt.screenshot": "Mach einen Screenshot unserer gesamten Preisseite.",
  "marketplace.plugin.browserless.prompt.pdf": "Erstelle ein PDF von diesem Artikel.",
  "marketplace.plugin.buffer.tagline": "Social-Media-Planung",
  "marketplace.plugin.buffer.description":
    "Mit Buffer können Agenten verbundene Kanäle, die Beitragswarteschlange, Entwürfe und Ideen lesen, Beitragsanalysen lesen und Beiträge entwerfen, planen oder bearbeiten. Jede Person meldet sich im Browser bei ihrem eigenen Buffer-Konto an.",
  "marketplace.plugin.buffer.app":
    "Kanäle, Warteschlange, Entwürfe, Ideen und Beitragsanalysen, über den MCP-Server von Buffer mit Anmeldung im Browser.",
  "marketplace.plugin.buffer.prompt.queue": "Was steht diese Woche in meiner Buffer-Warteschlange?",
  "marketplace.plugin.buffer.prompt.draft":
    "Entwirf einen LinkedIn-Beitrag über unser neues Release und speichere ihn als Buffer-Entwurf.",
  "marketplace.plugin.buffer.prompt.analytics":
    "Welche meiner Beiträge vom letzten Monat hatten das meiste Engagement?",
  "marketplace.plugin.buildkite.tagline": "CI-Pipelines und Builds",
  "marketplace.plugin.buildkite.description":
    "Mit Buildkite können Agenten Pipelines, Builds, Jobs, Logs und Testergebnisse lesen und herausfinden, warum ein Build fehlgeschlagen ist, in den Organisationen des angemeldeten Kontos. Jede Person meldet sich im Browser bei ihrem eigenen Buildkite-Konto an.",
  "marketplace.plugin.buildkite.app":
    "Pipelines, Builds, Job-Logs und Testergebnisse, über den MCP-Server von Buildkite mit Anmeldung im Browser.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "Warum ist der neueste Build auf main fehlgeschlagen?",
  "marketplace.plugin.buildkite.prompt.flaky":
    "Welche Tests sind in den Builds der letzten Woche am häufigsten fehlgeschlagen?",
  "marketplace.plugin.buildkite.prompt.status": "Zeig mir den Status der offenen Builds für diesen Branch.",
  "marketplace.plugin.calendly.tagline": "Terminplanung und Verfügbarkeit",
  "marketplace.plugin.calendly.description":
    "Mit Calendly können Agenten die Verfügbarkeit prüfen, geplante Termine und Eingeladene nachschlagen und Terminarten und Buchungslinks verwalten. Jede Person meldet sich im Browser bei ihrem eigenen Calendly-Konto an.",
  "marketplace.plugin.calendly.app":
    "Verfügbarkeit, geplante Termine und Buchungslinks, über den MCP-Server von Calendly mit Anmeldung im Browser.",
  "marketplace.plugin.calendly.prompt.week": "Welche Calendly-Termine habe ich diese Woche?",
  "marketplace.plugin.calendly.prompt.availability": "Wann habe ich am Donnerstag Zeit für ein 30-Minuten-Meeting?",
  "marketplace.plugin.calendly.prompt.link": "Gib mir den Buchungslink für meine Terminart Kennenlerngespräch.",
  "marketplace.plugin.cartesia.tagline": "Sprache und Stimmen",
  "marketplace.plugin.cartesia.description":
    "Mit Cartesia können Agenten Text in Sprache umwandeln, Audio transkribieren und Stimmen auflisten, klonen und lokalisieren. Jede Person meldet sich im Browser bei ihrem eigenen Cartesia-Konto an, und jede Erzeugung verbraucht Guthaben dieses Kontos.",
  "marketplace.plugin.cartesia.app":
    "Text-zu-Sprache, Transkription und Stimmenverwaltung, über den MCP-Server von Cartesia mit Anmeldung im Browser.",
  "marketplace.plugin.cartesia.prompt.speech":
    "Lies diesen Absatz mit einer warmen Cartesia-Stimme vor und gib mir das Audio.",
  "marketplace.plugin.cartesia.prompt.voices": "Liste die Cartesia-Stimmen auf, die Deutsch sprechen.",
  "marketplace.plugin.cartesia.prompt.transcribe": "Transkribiere diese Audiodatei.",
  "marketplace.plugin.circleback.tagline": "Meeting-Notizen und Transkripte",
  "marketplace.plugin.circleback.description":
    "Mit Circleback können Agenten Meetings durchsuchen, Notizen, Transkripte und Aufgaben lesen und die darin vorkommenden Personen und Unternehmen nachschlagen. Jede Person meldet sich im Browser bei ihrem eigenen Circleback-Konto an.",
  "marketplace.plugin.circleback.app":
    "Meetings, Notizen, Transkripte und Aufgaben, über den MCP-Server von Circleback mit Anmeldung im Browser.",
  "marketplace.plugin.circleback.prompt.lastMeeting":
    "Fasse mein letztes Meeting mit Acme und die daraus folgenden Aufgaben zusammen.",
  "marketplace.plugin.circleback.prompt.mentions":
    "Finde heraus, wo in den Meeting-Transkripten dieses Monats die Preise zur Sprache kamen.",
  "marketplace.plugin.circleback.prompt.openItems": "Welche mir zugewiesenen Aufgaben sind noch offen?",
  "marketplace.plugin.clarify.tagline": "Industriedaten und Signale",
  "marketplace.plugin.clarify.description":
    "Mit Clarify können Agenten Signale, Zeitreihen und Events aus den Industriedaten der angemeldeten Clarify-Organisation lesen. Jede Person meldet sich im Browser bei ihrem eigenen Clarify-Konto an.",
  "marketplace.plugin.clarify.app":
    "Industriesignale, Zeitreihen und Events, über den MCP-Server von Clarify mit Anmeldung im Browser.",
  "marketplace.plugin.clarify.prompt.trend":
    "Wie haben sich die Temperatursignale an diesem Standort in den letzten 24 Stunden verändert?",
  "marketplace.plugin.clarify.prompt.anomalies": "Welche Signale lagen diese Woche außerhalb ihres Normalbereichs?",
  "marketplace.plugin.clarify.prompt.find": "Finde die Signale, die den Pumpendruck messen.",
  "marketplace.plugin.clerk.tagline": "Authentifizierung und Nutzer",
  "marketplace.plugin.clerk.description":
    "Mit Clerk können Agenten Clerk-Anwendungen erstellen und konfigurieren, Authentifizierungseinstellungen ansehen, Nutzer verwalten und die DNS-Einträge von Produktions-Instanzen prüfen. Jede Person meldet sich im Browser bei ihrem eigenen Clerk-Konto an.",
  "marketplace.plugin.clerk.app":
    "Anwendungen, Authentifizierungseinstellungen und Nutzer, über den MCP-Server von Clerk mit Anmeldung im Browser.",
  "marketplace.plugin.clerk.prompt.apps": "Liste meine Clerk-Anwendungen und ihre Instanzen auf.",
  "marketplace.plugin.clerk.prompt.signups": "Wer hat sich diese Woche bei meiner Entwicklungs-Instanz registriert?",
  "marketplace.plugin.clerk.prompt.dns": "Welche DNS-Einträge braucht meine Produktions-Instanz noch?",
  "marketplace.plugin.clickhouse.tagline": "Schreibgeschützte ClickHouse-Cloud-Abfragen",
  "marketplace.plugin.clickhouse.description":
    "Mit ClickHouse Cloud können Agenten Dienste, Datenbanken und Tabellen auflisten, schreibgeschützte SELECT-Abfragen ausführen sowie Backups, ClickPipes und Kosten lesen. Jede Person meldet sich im Browser bei ihrem eigenen ClickHouse-Cloud-Konto an, und der Remote-MCP-Server muss für jeden Dienst eingeschaltet sein.",
  "marketplace.plugin.clickhouse.app":
    "Dienste, Schemas, schreibgeschützte Abfragen und Kosten, über den MCP-Server von ClickHouse Cloud mit Anmeldung im Browser.",
  "marketplace.plugin.clickhouse.prompt.tables":
    "Welche Tabellen sind in der Analytics-Datenbank meines Produktionsdienstes?",
  "marketplace.plugin.clickhouse.prompt.query": "Wie viele Events pro Tag haben wir letzte Woche gespeichert?",
  "marketplace.plugin.clickhouse.prompt.cost": "Was hat meine ClickHouse-Cloud-Organisation letzten Monat gekostet?",
  "marketplace.plugin.close.tagline": "Vertriebs-CRM",
  "marketplace.plugin.close.description":
    "Mit Close können Agenten Leads, Kontakte und Opportunities suchen, den Aktivitätsverlauf lesen und Notizen und Aufgaben erfassen. Jede Person meldet sich im Browser bei ihrem eigenen Close-Konto an und wählt bei der Anmeldung die Zugriffsbereiche.",
  "marketplace.plugin.close.app":
    "Leads, Kontakte, Opportunities und Aktivitäten, über den MCP-Server von Close mit Anmeldung im Browser.",
  "marketplace.plugin.close.prompt.stale":
    "Welche offenen Opportunities hatten in den letzten zwei Wochen keine Aktivität?",
  "marketplace.plugin.close.prompt.lead": "Fasse den Verlauf des Acme-Leads zusammen.",
  "marketplace.plugin.close.prompt.note":
    "Erfasse bei diesem Lead eine Notiz mit den Punkten aus dem heutigen Gespräch.",
  "marketplace.plugin.cloudinary.tagline": "Bild- und Video-Assets",
  "marketplace.plugin.cloudinary.description":
    "Mit Cloudinary können Agenten Bilder, Videos und Dateien suchen, hochladen, taggen und organisieren und Transformations-URLs erstellen. Jede Person meldet sich im Browser bei ihrem eigenen Cloudinary-Konto an.",
  "marketplace.plugin.cloudinary.app":
    "Asset-Suche, Upload, Tagging und Ordner, über den MCP-Server von Cloudinary mit Anmeldung im Browser.",
  "marketplace.plugin.cloudinary.prompt.find": "Finde die Produktbilder mit dem Tag summer in meinem Cloudinary-Konto.",
  "marketplace.plugin.cloudinary.prompt.upload": "Lade dieses Bild in den Ordner marketing hoch.",
  "marketplace.plugin.cloudinary.prompt.resize": "Gib mir eine URL für dieses Bild, skaliert auf 800 Pixel Breite.",
  "marketplace.plugin.coda.tagline": "Dokumente, Seiten und Tabellen",
  "marketplace.plugin.coda.description":
    "Mit Coda können Agenten Dokumente, Seiten und Tabellen im Workspace des angemeldeten Kontos lesen und schreiben. Jede Person meldet sich im Browser bei ihrem eigenen Coda-Konto an.",
  "marketplace.plugin.coda.app":
    "Dokumente, Seiten und Tabellen, über den MCP-Server von Coda mit Anmeldung im Browser.",
  "marketplace.plugin.coda.prompt.summary": "Fasse das Projektplan-Dokument in Coda zusammen.",
  "marketplace.plugin.coda.prompt.table": "Welche Zeilen in der Tabelle des Launch-Trackers sind noch offen?",
  "marketplace.plugin.coda.prompt.page":
    "Entwirf in diesem Dokument eine neue Seite mit den Notizen aus dem heutigen Meeting.",
  "marketplace.plugin.coingecko.tagline": "Krypto-Marktdaten",
  "marketplace.plugin.coingecko.description":
    "Mit CoinGecko können Agenten aktuelle und historische Kryptokurse, Marktkapitalisierung, Handelsvolumen und Token-Daten aus der CoinGecko API lesen. Der öffentliche Server braucht weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.coingecko.app": "Kryptokurse und Marktdaten, über den CoinGecko-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.coingecko.prompt.price": "Wie hoch sind die aktuellen Preise von Bitcoin und Ethereum in EUR?",
  "marketplace.plugin.coingecko.prompt.topMovers":
    "Welche der Top-100-Coins haben sich in den letzten 24 Stunden am stärksten bewegt?",
  "marketplace.plugin.coingecko.prompt.history":
    "Zeig mir den täglichen Schlusskurs von Solana für die letzten 30 Tage.",
  "marketplace.plugin.coinmarketcap.tagline": "Krypto-Marktdaten und Nachrichten",
  "marketplace.plugin.coinmarketcap.description":
    "Mit CoinMarketCap können Agenten Kryptokurse, Marktdaten, technische Indikatoren, On-Chain-Metriken, Marktstimmung und Krypto-Nachrichten von CoinMarketCap lesen. Jede Person meldet sich im Browser bei ihrem eigenen CoinMarketCap-Konto an oder verbindet sich mit einem API-Schlüssel. Ein kostenloses Konto enthält monatliches Guthaben. Die Tools lesen nur Daten: Sie können nicht handeln oder Geld bewegen.",
  "marketplace.plugin.coinmarketcap.app":
    "Kryptokurse, Marktdaten, Indikatoren und Nachrichten, über den MCP-Server von CoinMarketCap mit Anmeldung im Browser oder mit einem API-Schlüssel.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "Wie hoch sind die aktuellen Preise von Bitcoin und Ethereum, und wie haben sie sich in den letzten 7 Tagen verändert?",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "Gib mir einen Marktüberblick: Gesamtmarktkapitalisierung, Bitcoin-Dominanz und den Fear-and-Greed-Index.",
  "marketplace.plugin.coinmarketcap.prompt.rsi":
    "Zeig mir den 14-Tage-RSI und den MACD für Solana und sag mir, was sie andeuten.",
  "marketplace.plugin.convex.tagline": "Hilfe beim Einrichten von Convex-Apps",
  "marketplace.plugin.convex.description":
    "Convex gibt Agenten das Convex-Runbook zum Starten einer neuen App oder zum Hinzufügen von Convex zu einem bestehenden Projekt, dazu Hinweise zu Indizes, Paginierung und Skalierung. Diese Hilfe-Tools brauchen weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.convex.app":
    "Hilfe zum Einrichten und Skalieren von Convex-Apps, über den Convex-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.convex.prompt.newApp":
    "Starte eine neue Convex-App für eine gemeinsame To-do-Liste mit Anmeldung.",
  "marketplace.plugin.convex.prompt.addConvex": "Füge Convex als Backend zu diesem bestehenden React-Projekt hinzu.",
  "marketplace.plugin.convex.prompt.scaling":
    "Wie sollte ich eine Nachrichtentabelle, die auf Millionen Zeilen wächst, indizieren und paginieren?",
  "marketplace.plugin.craft.tagline": "Notizen, Dokumente und Aufgaben",
  "marketplace.plugin.craft.description":
    "Mit Craft können Agenten Dokumente und Aufgaben im Craft-Space, den die Person freigibt, lesen, durchsuchen und aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen Craft-Konto an.",
  "marketplace.plugin.craft.app":
    "Dokumente, Suche und Aufgaben, über den MCP-Server von Craft mit Anmeldung im Browser.",
  "marketplace.plugin.craft.prompt.search": "Finde meine Craft-Notizen zur Q3-Roadmap.",
  "marketplace.plugin.craft.prompt.summary": "Fasse die täglichen Notizen dieser Woche zusammen.",
  "marketplace.plugin.craft.prompt.tasks": "Füge diese Aufgaben als Tasks in Craft hinzu.",
  "marketplace.plugin.crustdata.tagline": "Unternehmens- und Personendaten",
  "marketplace.plugin.crustdata.description":
    "Mit Crustdata können Agenten Unternehmen und Personen suchen und anreichern, Stellenanzeigen suchen und Social-Media-Beiträge verfolgen. Jede Person meldet sich im Browser bei ihrem eigenen Crustdata-Konto an, und jede Anfrage verbraucht Guthaben dieses Kontos.",
  "marketplace.plugin.crustdata.app":
    "Suche und Anreicherung von Unternehmen und Personen, Jobs und Beiträge, über den MCP-Server von Crustdata mit Anmeldung im Browser.",
  "marketplace.plugin.crustdata.prompt.companies":
    "Finde Fintech-Unternehmen in Berlin in der Series-A-Phase mit 50 bis 200 Mitarbeitenden.",
  "marketplace.plugin.crustdata.prompt.profile":
    "Gib mir ein Profil dieses Unternehmens: Mitarbeiterzahl, Finanzierung und neue Mitarbeitende.",
  "marketplace.plugin.crustdata.prompt.jobs": "Für welche Engineering-Rollen sucht dieses Unternehmen gerade Leute?",
  "marketplace.plugin.customerio.tagline": "Daten zur Kundenkommunikation",
  "marketplace.plugin.customerio.description":
    "Mit Customer.io können Agenten Personen, Segmente, Kampagnen, Broadcasts und Nachrichtenmetriken in den Workspaces lesen, die die Person auswählt. Jede Person meldet sich im Browser bei ihrem eigenen Customer.io-Konto an, und ein Admin muss zuerst MCP für das Konto einschalten.",
  "marketplace.plugin.customerio.app":
    "Personen, Segmente, Kampagnen und Nachrichtenmetriken, über den MCP-Server von Customer.io mit Anmeldung im Browser.",
  "marketplace.plugin.customerio.prompt.campaigns":
    "Wie haben sich meine aktiven Customer.io-Kampagnen letzten Monat entwickelt?",
  "marketplace.plugin.customerio.prompt.segment": "Wie viele Personen sind im Segment der Testnutzer?",
  "marketplace.plugin.customerio.prompt.person": "Zeig mir das Profil und die letzten Nachrichten dieses Kunden.",
  "marketplace.plugin.dart.tagline": "Aufgaben und Projektdokumente",
  "marketplace.plugin.dart.description":
    "Mit Dart können Agenten Aufgaben, Projekte und Dokumente im Workspace des angemeldeten Kontos lesen, erstellen und aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen Dart-Konto an.",
  "marketplace.plugin.dart.app":
    "Aufgaben, Projekte und Dokumente, über den MCP-Server von Dart mit Anmeldung im Browser.",
  "marketplace.plugin.dart.prompt.mine": "Welche Dart-Aufgaben sind mir diese Woche zugewiesen?",
  "marketplace.plugin.dart.prompt.create": "Erstelle Dart-Aufgaben für jeden Schritt dieses Plans.",
  "marketplace.plugin.dart.prompt.doc": "Fasse das Projektbriefing-Dokument in Dart zusammen.",
  "marketplace.plugin.datadog.tagline": "Monitoring, Logs und Traces",
  "marketplace.plugin.datadog.description":
    "Mit Datadog können Agenten Logs, Metriken, Traces, Monitore, Dashboards und Vorfälle in der Organisation des angemeldeten Kontos durchsuchen. Jede Person meldet sich im Browser bei ihrem eigenen Datadog-Konto auf der Site US1 an.",
  "marketplace.plugin.datadog.app":
    "Logs, Metriken, Traces, Monitore und Vorfälle, über den MCP-Server von Datadog mit Anmeldung im Browser.",
  "marketplace.plugin.datadog.prompt.errors": "Welche Dienste hatten in der letzten Stunde die meisten Fehler?",
  "marketplace.plugin.datadog.prompt.monitor": "Warum schlägt der Monitor für die Checkout-Latenz an?",
  "marketplace.plugin.datadog.prompt.incident": "Fasse die offenen Vorfälle und ihren Status zusammen.",
  "marketplace.plugin.datadogEu.tagline": "Monitoring, Logs und Traces",
  "marketplace.plugin.datadogEu.description":
    "Mit Datadog EU können Agenten Logs, Metriken, Traces, Monitore, Dashboards und Vorfälle in der Organisation des angemeldeten Kontos durchsuchen. Jede Person meldet sich im Browser bei ihrem eigenen Datadog-Konto auf der EU-Site (datadoghq.eu) an.",
  "marketplace.plugin.datadogEu.app":
    "Logs, Metriken, Traces, Monitore und Vorfälle, über den EU-MCP-Server von Datadog mit Anmeldung im Browser.",
  "marketplace.plugin.datadogEu.prompt.errors": "Welche Dienste hatten in der letzten Stunde die meisten Fehler?",
  "marketplace.plugin.datadogEu.prompt.monitor": "Warum schlägt der Monitor für die Checkout-Latenz an?",
  "marketplace.plugin.datadogEu.prompt.incident": "Fasse die offenen Vorfälle und ihren Status zusammen.",
  "marketplace.plugin.dataforseo.tagline": "SEO- und Suchdaten",
  "marketplace.plugin.dataforseo.description":
    "Mit DataForSEO können Agenten Suchergebnisse, Keyword-Volumen, Backlinks, Rankings und On-Page-Daten lesen. Jede Person meldet sich im Browser bei ihrem eigenen DataForSEO-Konto an, und jede Anfrage wird vom Guthaben dieses Kontos bezahlt.",
  "marketplace.plugin.dataforseo.app":
    "Suchergebnisse, Keywords, Backlinks und Rankings, über den MCP-Server von DataForSEO mit Anmeldung im Browser.",
  "marketplace.plugin.dataforseo.prompt.keywords":
    "Wie hoch ist das monatliche Suchvolumen dieser Keywords in den USA?",
  "marketplace.plugin.dataforseo.prompt.serp": "Wer rankt bei Google für diese Suchanfrage in den Top Ten?",
  "marketplace.plugin.dataforseo.prompt.backlinks": "Fasse das Backlink-Profil dieser Domain zusammen.",
  "marketplace.plugin.dealroom.tagline": "Startup- und Investorendaten",
  "marketplace.plugin.dealroom.description":
    "Mit Dealroom können Agenten Unternehmen, Investoren, Finanzierungsrunden und Gründer suchen und Investoren und Co-Investoren analysieren. Jede Person meldet sich im Browser bei ihrem eigenen Dealroom-Konto an, und der MCP-Zugang braucht einen Dealroom-Premium-Platz.",
  "marketplace.plugin.dealroom.app":
    "Unternehmen, Investoren, Finanzierungsrunden und Gründer, über den MCP-Server von Dealroom mit Anmeldung im Browser.",
  "marketplace.plugin.dealroom.prompt.rounds":
    "Welche Climate-Tech-Startups in Europa haben dieses Quartal eine Series A aufgenommen?",
  "marketplace.plugin.dealroom.prompt.investor":
    "In welche Unternehmen hat dieser Investor in den letzten zwei Jahren investiert?",
  "marketplace.plugin.dealroom.prompt.company":
    "Gib mir ein Profil dieses Startups: Finanzierung, Investoren und Mitarbeiterzahl.",
  "marketplace.plugin.deepledger.tagline": "Buchhaltung für QuickBooks und Xero",
  "marketplace.plugin.deepledger.description":
    "Mit DeepLedger können Agenten Transaktionen, Berichte, Forderungen und Verbindlichkeiten in QuickBooks Online, Xero und Bill.com lesen und erfassen und bei Abstimmung und Monatsabschluss helfen. Jede Person meldet sich im Browser bei ihrem eigenen DeepLedger-Konto an.",
  "marketplace.plugin.deepledger.app":
    "Buchhaltung, Berichte und Monatsabschluss, über den MCP-Server von DeepLedger mit Anmeldung im Browser.",
  "marketplace.plugin.deepledger.prompt.pnl": "Zeig mir die Gewinn-und-Verlust-Rechnung für den letzten Monat.",
  "marketplace.plugin.deepledger.prompt.uncategorized": "Welche Banktransaktionen sind noch nicht kategorisiert?",
  "marketplace.plugin.deepledger.prompt.receivables": "Welche Rechnungen sind mehr als 30 Tage überfällig?",
  "marketplace.plugin.deepwiki.tagline": "Dokumentation für öffentliche GitHub-Repos",
  "marketplace.plugin.deepwiki.description":
    "Mit DeepWiki können Agenten generierte Dokumentation zu öffentlichen GitHub-Repositories lesen und Fragen zu deren Code stellen. Es braucht weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.deepwiki.app":
    "Repository-Dokumentation und Codefragen, über den DeepWiki-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.deepwiki.prompt.architecture": "Erkläre die Architektur des Repositorys facebook/react.",
  "marketplace.plugin.deepwiki.prompt.whereDefined": "Wo ist in vercel/next.js der Router-Cache implementiert?",
  "marketplace.plugin.deepwiki.prompt.topics": "Liste die Dokumentationsthemen des Repositorys tokio-rs/tokio auf.",
  "marketplace.plugin.dida365.tagline": "Aufgaben und Listen",
  "marketplace.plugin.dida365.description":
    "Mit DIDA (滴答清单) können Agenten Aufgaben und Listen lesen, hinzufügen und aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen DIDA-Konto an.",
  "marketplace.plugin.dida365.app": "Aufgaben und Listen, über den MCP-Server von DIDA mit Anmeldung im Browser.",
  "marketplace.plugin.dida365.prompt.today": "Welche DIDA-Aufgaben sind heute fällig?",
  "marketplace.plugin.dida365.prompt.capture": "Füge diese Aufgaben zu meinem DIDA-Posteingang hinzu.",
  "marketplace.plugin.dida365.prompt.week": "Welche DIDA-Aufgaben habe ich letzte Woche erledigt?",
  "marketplace.plugin.digitalocean.tagline": "Cloud-Ressourcen und Apps",
  "marketplace.plugin.digitalocean.description":
    "Mit DigitalOcean können Agenten Tools für App Platform, Droplets, Datenbanken, Kubernetes, Spaces und Netzwerke über eine gemeinsame Router-Adresse finden und ausführen. Jede Person meldet sich im Browser bei ihrem eigenen DigitalOcean-Konto an.",
  "marketplace.plugin.digitalocean.app":
    "Apps, Droplets, Datenbanken und andere Cloud-Ressourcen, über den MCP-Server von DigitalOcean mit Anmeldung im Browser.",
  "marketplace.plugin.digitalocean.prompt.droplets": "Liste meine Droplets mit ihren Regionen und Größen auf.",
  "marketplace.plugin.digitalocean.prompt.deploy":
    "Warum ist das letzte Deployment meiner App-Platform-App fehlgeschlagen?",
  "marketplace.plugin.digitalocean.prompt.databases":
    "Welche verwalteten Datenbanken habe ich, und welchen Tarif nutzt jede?",
  "marketplace.plugin.dropbox.tagline": "Dateien und Ordner",
  "marketplace.plugin.dropbox.description":
    "Mit Dropbox können Agenten Dateien und Ordner auflisten, durchsuchen, lesen und hochladen und Freigabelinks erstellen. Jede Person meldet sich im Browser bei ihrem eigenen Dropbox-Konto an.",
  "marketplace.plugin.dropbox.app":
    "Dateisuche, Lesen, Upload und Freigabe, über den MCP-Server von Dropbox mit Anmeldung im Browser.",
  "marketplace.plugin.dropbox.prompt.find": "Finde die neueste Version des Q3-Berichts in meiner Dropbox.",
  "marketplace.plugin.dropbox.prompt.summary": "Fasse die PDFs in meinem Ordner Contracts zusammen.",
  "marketplace.plugin.dropbox.prompt.save": "Speichere diesen Entwurf in meinem Dropbox-Ordner Drafts.",
  "marketplace.plugin.eden.tagline": "Creator-Inhalte und Beiträge",
  "marketplace.plugin.eden.description":
    "Mit Eden können Agenten Social-Media-Beiträge recherchieren, plattformübergreifende Analysen lesen und Beiträge entwerfen und planen, die auf die Freigabe der Person warten. Jede Person meldet sich im Browser bei ihrem eigenen Eden-Konto an.",
  "marketplace.plugin.eden.app":
    "Beitragsrecherche, Analysen, Entwürfe und Planung, über den MCP-Server von Eden mit Anmeldung im Browser.",
  "marketplace.plugin.eden.prompt.trends":
    "Welche Beiträge in meiner Nische haben diese Woche am besten abgeschnitten?",
  "marketplace.plugin.eden.prompt.analytics":
    "Wie haben meine Beiträge letzten Monat auf den verschiedenen Plattformen abgeschnitten?",
  "marketplace.plugin.eden.prompt.draft": "Entwirf aus diesem Artikel drei Beitragsideen und speichere sie in Eden.",
  "marketplace.plugin.era.tagline": "Private Finanzen",
  "marketplace.plugin.era.description":
    "Mit Era können Agenten Konten, Transaktionen und Auswertungen der Bankkonten lesen, die die Person mit Era verbindet. Jede Person meldet sich im Browser bei ihrem eigenen Era-Konto an.",
  "marketplace.plugin.era.app":
    "Konten, Transaktionen und Auswertungen, über den MCP-Server von Era mit Anmeldung im Browser.",
  "marketplace.plugin.era.prompt.spending": "Wie viel habe ich letzten Monat für Restaurants ausgegeben?",
  "marketplace.plugin.era.prompt.subscriptions": "Welche wiederkehrenden Abos bezahle ich?",
  "marketplace.plugin.era.prompt.balances": "Fasse meine Kontostände zusammen.",
  "marketplace.plugin.etoro.tagline": "Portfolio- und Marktdaten",
  "marketplace.plugin.etoro.description":
    "Mit eToro können Agenten das Portfolio, die Positionen und Marktdaten der Person über die eToro Public API lesen und die Routen der API nachschlagen. Jede Person meldet sich im Browser bei ihrem eigenen eToro-Konto an, und der Server kann auch API-Routen aufrufen, die das Konto ändern, zum Beispiel Orders.",
  "marketplace.plugin.etoro.app":
    "Portfolio, Positionen und Public-API-Routen, über den MCP-Server von eToro mit Anmeldung im Browser.",
  "marketplace.plugin.etoro.prompt.portfolio": "Fasse mein eToro-Portfolio zusammen und wie es sich heute bewegt hat.",
  "marketplace.plugin.etoro.prompt.copied": "Welchen Tradern folge ich per Copy-Trading, und wie läuft es bei ihnen?",
  "marketplace.plugin.etoro.prompt.routes": "Welche Routen der eToro Public API liefern Marktdaten?",
  "marketplace.plugin.evernote.tagline": "Notizen und Notizbücher",
  "marketplace.plugin.evernote.description":
    "Mit Evernote können Agenten Notizen lesen, durchsuchen und erstellen. Jede Person meldet sich im Browser bei ihrem eigenen Evernote-Konto an.",
  "marketplace.plugin.evernote.app":
    "Notizen suchen, lesen und erstellen, über den MCP-Server von Evernote mit Anmeldung im Browser.",
  "marketplace.plugin.evernote.prompt.search": "Finde meine Evernote-Notizen zur Küchenrenovierung.",
  "marketplace.plugin.evernote.prompt.summary": "Fasse die Notizen zusammen, die ich letzte Woche gespeichert habe.",
  "marketplace.plugin.evernote.prompt.create": "Erstelle eine Evernote-Notiz mit diesen Meeting-Notizen.",
  "marketplace.plugin.exa.tagline": "Websuche für Agenten",
  "marketplace.plugin.exa.description":
    "Mit Exa können Agenten das Web durchsuchen und Seiten als sauberen Text lesen. Es braucht weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.exa.app": "Websuche und Seiten lesen, über den Exa-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.exa.prompt.findPapers": "Finde aktuelle Paper zur Evaluation von Retrieval-Augmented Generation.",
  "marketplace.plugin.exa.prompt.companyResearch": "Finde die offiziellen Dokumentationsseiten zur Stripe Billing API.",
  "marketplace.plugin.exa.prompt.readPage": "Lies diesen Blogbeitrag und liste die wichtigsten Punkte auf.",
  "marketplace.plugin.excalidraw.tagline": "Handgezeichnete Diagramme",
  "marketplace.plugin.excalidraw.description":
    "Mit Excalidraw können Agenten Diagramme im handgezeichneten Stil im Chat zeichnen und als teilbaren Link zu excalidraw.com exportieren. Es braucht weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.excalidraw.app":
    "Diagramme zeichnen und exportieren, über den Excalidraw-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "Zeichne ein Diagramm einer Web-App mit einem Load Balancer, zwei API-Servern und einer Datenbank.",
  "marketplace.plugin.excalidraw.prompt.flow":
    "Skizziere den Registrierungsablauf von der Landingpage bis zum ersten Login.",
  "marketplace.plugin.excalidraw.prompt.export": "Exportiere dieses Diagramm zu Excalidraw und gib mir den Link.",
  "marketplace.plugin.extend.tagline": "Virtuelle Karten und Ausgaben",
  "marketplace.plugin.extend.description":
    "Mit Extend können Agenten virtuelle Karten, Kartentransaktionen und Belege im angemeldeten Extend-Konto nachschlagen. Jede Person meldet sich im Browser bei ihrem eigenen Extend-Konto an.",
  "marketplace.plugin.extend.app":
    "Nachschlagen von virtuellen Karten, Transaktionen und Belegen, über den MCP-Server von Extend mit Anmeldung im Browser.",
  "marketplace.plugin.extend.prompt.cardSpend": "Welche virtuellen Karten hatten diesen Monat die höchsten Ausgaben?",
  "marketplace.plugin.extend.prompt.missingReceipts": "Liste die Transaktionen der letzten Woche ohne Beleg auf.",
  "marketplace.plugin.extend.prompt.cardSummary":
    "Fasse die Limits und das verbleibende Guthaben meiner aktiven virtuellen Karten zusammen.",
  "marketplace.plugin.fal.tagline": "Modelle für generative Medien",
  "marketplace.plugin.fal.description":
    "Mit fal können Agenten Modelle zur Erzeugung von Bildern, Videos und Audio finden und mit dem angemeldeten fal-Konto ausführen. Jede Person meldet sich im Browser bei ihrem eigenen fal-Konto an.",
  "marketplace.plugin.fal.app":
    "Modellsuche und Erzeugung von Bildern, Videos und Audio, über den MCP-Server von fal mit Anmeldung im Browser.",
  "marketplace.plugin.fal.prompt.findModel": "Welche fal-Modelle können aus einem Produktfoto ein kurzes Video machen?",
  "marketplace.plugin.fal.prompt.generateImage":
    "Erzeuge ein quadratisches Bild von einem Leuchtturm im Morgengrauen im Stil einer flachen Illustration.",
  "marketplace.plugin.fal.prompt.modelInputs": "Welche Eingaben und Optionen hat das Bildmodell FLUX auf fal?",
  "marketplace.plugin.fanvue.tagline": "Einblicke in Creator-Konten",
  "marketplace.plugin.fanvue.description":
    "Mit Fanvue können Agenten Einnahmen, Abonnenten, Nachrichten und Beiträge im angemeldeten Fanvue-Creator-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Fanvue-Konto an.",
  "marketplace.plugin.fanvue.app":
    "Zugriff auf Einnahmen, Abonnenten, Nachrichten und Beiträge, über den MCP-Server von Fanvue mit Anmeldung im Browser.",
  "marketplace.plugin.fanvue.prompt.earnings":
    "Wie haben sich meine Einnahmen diesen Monat im Vergleich zum letzten Monat entwickelt?",
  "marketplace.plugin.fanvue.prompt.unread": "Welche Abonnentennachrichten warten noch auf eine Antwort?",
  "marketplace.plugin.fanvue.prompt.draftPost":
    "Entwirf eine Bildunterschrift für einen Beitrag, der meinen neuen Wochenplan ankündigt.",
  "marketplace.plugin.fastmail.tagline": "E-Mail, Kalender und Kontakte",
  "marketplace.plugin.fastmail.description":
    "Mit Fastmail können Agenten E-Mails durchsuchen und lesen, Kalender prüfen und Kontakte nachschlagen, im angemeldeten Fastmail-Konto. Jede Person meldet sich im Browser an und wählt, welchen Zugriff sie gibt, einschließlich Senden.",
  "marketplace.plugin.fastmail.app":
    "Zugriff auf E-Mail, Kalender und Kontakte, über den MCP-Server von Fastmail mit Anmeldung im Browser.",
  "marketplace.plugin.fastmail.prompt.inboxSummary":
    "Fasse die ungelesenen E-Mails von heute in meinem Posteingang zusammen.",
  "marketplace.plugin.fastmail.prompt.calendar": "Was steht morgen in meinem Kalender?",
  "marketplace.plugin.fastmail.prompt.draftReply": "Entwirf eine Antwort auf die neueste E-Mail von meinem Vermieter.",
  "marketplace.plugin.fathom.tagline": "Meeting-Notizen und Transkripte",
  "marketplace.plugin.fathom.description":
    "Mit Fathom können Agenten aufgezeichnete Meetings durchsuchen und ihre Zusammenfassungen, Transkripte und Aufgaben im angemeldeten Fathom-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Fathom-Konto an.",
  "marketplace.plugin.fathom.app":
    "Meeting-Suche, Zusammenfassungen, Transkripte und Aufgaben, über den MCP-Server von Fathom mit Anmeldung im Browser.",
  "marketplace.plugin.fathom.prompt.lastCall": "Fasse mein letztes Kundengespräch zusammen und liste die Aufgaben auf.",
  "marketplace.plugin.fathom.prompt.searchMeetings": "Finde die Meetings dieses Monats, in denen es um Preise ging.",
  "marketplace.plugin.fathom.prompt.followUp": "Entwirf eine Nachfass-E-Mail zum gestrigen Meeting mit dem Designteam.",
  "marketplace.plugin.feishu.tagline": "Dokumente, Nachrichten und Gruppen",
  "marketplace.plugin.feishu.description":
    "Mit Feishu können Agenten Cloud-Dokumente lesen und bearbeiten sowie Nachrichten und Gruppen im angemeldeten Feishu-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Feishu-Konto an.",
  "marketplace.plugin.feishu.app":
    "Zugriff auf Cloud-Dokumente, Nachrichten und Gruppen, über den MCP-Server von Feishu mit Anmeldung im Browser.",
  "marketplace.plugin.feishu.prompt.docSummary": "Fasse das Feishu-Dokument zum Launch-Plan für Q3 zusammen.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "Was hat die Projektgruppe heute besprochen?",
  "marketplace.plugin.feishu.prompt.draftDoc":
    "Entwirf ein Feishu-Dokument mit der Agenda für das Teammeeting nächste Woche.",
  "marketplace.plugin.fellow.tagline": "Meeting-Notizen und Aktionen",
  "marketplace.plugin.fellow.description":
    "Mit Fellow können Agenten Meetings durchsuchen und ihre Zusammenfassungen, Transkripte und Aufgaben im angemeldeten Fellow-Workspace lesen. Ein Workspace-Admin muss den MCP-Server einschalten, und jede Person meldet sich im Browser an.",
  "marketplace.plugin.fellow.app":
    "Meeting-Zusammenfassungen, Transkripte und Aufgaben, über den MCP-Server von Fellow mit Anmeldung im Browser.",
  "marketplace.plugin.fellow.prompt.openActions": "Welche Aufgaben aus meinen Meetings dieser Woche sind noch offen?",
  "marketplace.plugin.fellow.prompt.meetingSummary": "Fasse das letzte Produkt-Review-Meeting zusammen.",
  "marketplace.plugin.fellow.prompt.prep":
    "Bereite Gesprächspunkte für mein nächstes Einzelgespräch aus unseren bisherigen Meetings vor.",
  "marketplace.plugin.fireflies.tagline": "Meeting-Transkripte und Suche",
  "marketplace.plugin.fireflies.description":
    "Mit Fireflies.ai können Agenten Meeting-Transkripte durchsuchen und Zusammenfassungen und Aufgaben im angemeldeten Fireflies-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Fireflies-Konto an.",
  "marketplace.plugin.fireflies.app":
    "Transkriptsuche, Zusammenfassungen und Aufgaben, über den MCP-Server von Fireflies.ai mit Anmeldung im Browser.",
  "marketplace.plugin.fireflies.prompt.recentMeetings":
    "Liste meine Meetings dieser Woche mit einer einzeiligen Zusammenfassung zu jedem auf.",
  "marketplace.plugin.fireflies.prompt.searchTopic":
    "Finde heraus, was in meinen Gesprächen mit Acme zum Verlängerungstermin gesagt wurde.",
  "marketplace.plugin.fireflies.prompt.actionItems":
    "Sammle die Aufgaben, die mir in den gestrigen Meetings zugewiesen wurden.",
  "marketplace.plugin.floot.tagline": "Web-Apps erstellen und bearbeiten",
  "marketplace.plugin.floot.description":
    "Mit Floot können Agenten Floot-Apps im angemeldeten Floot-Konto erstellen, bearbeiten, ausführen und veröffentlichen. Jede Person meldet sich im Browser bei ihrem eigenen Floot-Konto an.",
  "marketplace.plugin.floot.app":
    "Apps erstellen, bearbeiten, ausführen und veröffentlichen, über den MCP-Server von Floot mit Anmeldung im Browser.",
  "marketplace.plugin.floot.prompt.newApp": "Baue eine Floot-App, die die Wochenziele meines Teams verfolgt.",
  "marketplace.plugin.floot.prompt.listApps": "Liste meine Floot-Apps auf und wann sie zuletzt geändert wurden.",
  "marketplace.plugin.floot.prompt.editApp": "Füge meiner Habit-Tracker-App einen Schalter für den Dunkelmodus hinzu.",
  "marketplace.plugin.folk.tagline": "Beziehungs-CRM",
  "marketplace.plugin.folk.description":
    "Mit folk können Agenten Personen, Unternehmen, Notizen und Deals im angemeldeten folk-Workspace suchen und aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen folk-Konto an.",
  "marketplace.plugin.folk.app":
    "Zugriff auf Personen, Unternehmen, Notizen und Deals, über den MCP-Server von folk mit Anmeldung im Browser.",
  "marketplace.plugin.folk.prompt.findContact":
    "Finde die Personen bei Acme in meinem folk-Workspace und wann ich zuletzt mit ihnen gesprochen habe.",
  "marketplace.plugin.folk.prompt.addNote":
    "Füge dem folk-Profil von Jane Doe eine Notiz zum heutigen Kennenlerngespräch hinzu.",
  "marketplace.plugin.folk.prompt.staleDeals": "Welche Deals hatten seit mehr als 30 Tagen keine Aktivität?",
  "marketplace.plugin.freee.tagline": "Buchhaltung, HR und Rechnungen",
  "marketplace.plugin.freee.description":
    "Mit freee können Agenten Buchhaltungs-, Rechnungs-, HR- und Gehaltsdaten sowie Zeiterfassungsdaten im angemeldeten freee-Konto lesen und aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen freee-Konto an.",
  "marketplace.plugin.freee.app":
    "Zugriff auf Buchhaltung, Rechnungen, HR und Zeiterfassung, über den MCP-Server von freee mit Anmeldung im Browser.",
  "marketplace.plugin.freee.prompt.monthlyPl":
    "Fasse die Einnahmen und Ausgaben dieses Monats in der freee-Buchhaltung zusammen.",
  "marketplace.plugin.freee.prompt.unpaidInvoices":
    "Liste die Rechnungen auf, deren Fälligkeitsdatum überschritten ist.",
  "marketplace.plugin.freee.prompt.draftInvoice": "Entwirf eine Rechnung über 10 Stunden Beratung an Example Co.",
  "marketplace.plugin.futu.tagline": "Marktdaten und Portfolio",
  "marketplace.plugin.futu.description":
    "Mit Futu können Agenten Aktienkurse, Marktdaten und Portfoliopositionen im angemeldeten Futu-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Futu-Konto an.",
  "marketplace.plugin.futu.app":
    "Zugriff auf Kurse, Marktdaten und Portfolio, über den MCP-Server von Futu mit Anmeldung im Browser.",
  "marketplace.plugin.futu.prompt.quote": "Wie lauten der aktuelle Kurs und die Tagesspanne von Tencent (00700)?",
  "marketplace.plugin.futu.prompt.positions": "Fasse meine aktuellen Positionen und ihren Gewinn und Verlust zusammen.",
  "marketplace.plugin.futu.prompt.watchlist": "Vergleiche die 30-Tage-Entwicklung der Aktien in meiner Watchlist.",
  "marketplace.plugin.gitbook.tagline": "Dokumentations-Spaces",
  "marketplace.plugin.gitbook.description":
    "Mit GitBook können Agenten Seiten in den Dokumentations-Spaces der angemeldeten GitBook-Organisation durchsuchen und lesen. Jede Person meldet sich im Browser bei ihrem eigenen GitBook-Konto an.",
  "marketplace.plugin.gitbook.app":
    "Dokumentationssuche und Zugriff auf Seiten, über den MCP-Server von GitBook mit Anmeldung im Browser.",
  "marketplace.plugin.gitbook.prompt.searchDocs":
    "Durchsuche unsere GitBook-Dokumentation danach, wie API-Schlüssel rotiert werden.",
  "marketplace.plugin.gitbook.prompt.outdated":
    "Welche Seiten im Space der API-Referenz erwähnen die alten v1-Endpunkte?",
  "marketplace.plugin.gitbook.prompt.draftPage":
    "Entwirf aus der bestehenden Installationsdokumentation eine Seite für den Einstieg.",
  "marketplace.plugin.godaddy.tagline": "Suche nach Domainnamen",
  "marketplace.plugin.godaddy.description":
    "Mit GoDaddy können Agenten prüfen, ob Domainnamen verfügbar sind, und Namen aus Stichwörtern oder einer Geschäftsbeschreibung vorschlagen. Es liest nur öffentliche Domaindaten und kann keine Domains kaufen oder DNS ändern. Es braucht weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.godaddy.app":
    "Prüfung der Domainverfügbarkeit und Namensvorschläge, über den GoDaddy-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.godaddy.prompt.availability":
    "Ist northwind-bakery.com verfügbar? Prüfe auch die Namen mit .com, .co und .shop.",
  "marketplace.plugin.godaddy.prompt.suggest": "Schlage zehn kurze Domainnamen für einen mobilen Hundesalon vor.",
  "marketplace.plugin.godaddy.prompt.compare":
    "Welche dieser fünf Namen sind noch verfügbar: brightdesk, deskly, workbay, tasknest, plannr?",
  "marketplace.plugin.gojiberry.tagline": "B2B-Lead-Signale",
  "marketplace.plugin.gojiberry.description":
    "Mit Gojiberry können Agenten B2B-Lead-Signale, angereicherte Lead-Daten und Kampagnenergebnisse im angemeldeten Gojiberry-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Gojiberry-Konto an.",
  "marketplace.plugin.gojiberry.app":
    "Zugriff auf Lead-Signale, Anreicherung und Kampagnen, über den MCP-Server von Gojiberry mit Anmeldung im Browser.",
  "marketplace.plugin.gojiberry.prompt.newLeads": "Welche Leads haben diese Woche Kaufsignale gezeigt?",
  "marketplace.plugin.gojiberry.prompt.leadProfile": "Fasse zusammen, was Gojiberry über die Leads von Acme weiß.",
  "marketplace.plugin.gojiberry.prompt.campaignResults": "Wie laufen meine aktiven Kampagnen bei den Antworten?",
  "marketplace.plugin.grafana.tagline": "Dashboards, Metriken und Logs",
  "marketplace.plugin.grafana.description":
    "Mit Grafana Cloud können Agenten Dashboards durchsuchen, Metriken und Logs abfragen und Alerts und Vorfälle im angemeldeten Grafana-Cloud-Stack lesen. Die Person braucht die Rolle Cloud MCP User und meldet sich im Browser an.",
  "marketplace.plugin.grafana.app":
    "Zugriff auf Dashboards, Metriken, Logs und Alerts, über den MCP-Server von Grafana Labs mit Anmeldung im Browser.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "Welche Alerts feuern gerade, und seit wann?",
  "marketplace.plugin.grafana.prompt.errorLogs":
    "Zeig mir die Fehlerlogs des Checkout-Dienstes aus der letzten Stunde.",
  "marketplace.plugin.grafana.prompt.findDashboard":
    "Finde das Dashboard für die API-Latenz und fasse die letzten 24 Stunden zusammen.",
  "marketplace.plugin.granola.tagline": "Suche in Meeting-Notizen",
  "marketplace.plugin.granola.description":
    "Mit Granola können Agenten Meeting-Notizen und Transkripte im angemeldeten Granola-Konto durchsuchen und lesen. Jede Person meldet sich im Browser bei ihrem eigenen Granola-Konto an.",
  "marketplace.plugin.granola.app":
    "Suche in Meeting-Notizen und Transkripten, über den MCP-Server von Granola mit Anmeldung im Browser.",
  "marketplace.plugin.granola.prompt.weekRecap":
    "Fasse meine Meetings dieser Woche und die getroffenen Entscheidungen zusammen.",
  "marketplace.plugin.granola.prompt.findNote":
    "Finde meine Notizen aus dem Gespräch, in dem wir den Einstellungsplan besprochen haben.",
  "marketplace.plugin.granola.prompt.followUp": "Entwirf eine Nachfass-E-Mail aus meinen letzten Meeting-Notizen.",
  "marketplace.plugin.greenhouse.tagline": "Recruiting und Bewerber",
  "marketplace.plugin.greenhouse.description":
    "Mit Greenhouse können Agenten Stellen, Bewerber, Bewerbungen und Interview-Feedback im angemeldeten Greenhouse-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Greenhouse-Konto an.",
  "marketplace.plugin.greenhouse.app":
    "Zugriff auf Stellen, Bewerber, Bewerbungen und Feedback, über den MCP-Server von Greenhouse mit Anmeldung im Browser.",
  "marketplace.plugin.greenhouse.prompt.openJobs":
    "Liste meine offenen Stellen auf und wie viele aktive Bewerber jede hat.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary":
    "Fasse das Interview-Feedback für den neuesten Bewerber als Backend-Entwickler zusammen.",
  "marketplace.plugin.greenhouse.prompt.stuck": "Welche Bewerbungen sind seit mehr als zwei Wochen in derselben Phase?",
  "marketplace.plugin.guru.tagline": "Suche im Unternehmenswissen",
  "marketplace.plugin.guru.description":
    "Mit Guru können Agenten verifiziertes Unternehmenswissen durchsuchen, Fragen daraus beantworten und neue Karten im angemeldeten Guru-Workspace entwerfen. Jede Person meldet sich im Browser bei ihrem eigenen Guru-Konto an.",
  "marketplace.plugin.guru.app":
    "Wissenssuche, Antworten und Kartenentwürfe, über den MCP-Server von Guru mit Anmeldung im Browser.",
  "marketplace.plugin.guru.prompt.policy": "Wie lautet unsere Reisekostenrichtlinie laut Guru?",
  "marketplace.plugin.guru.prompt.onboarding":
    "Finde die Guru-Karten, die ein neuer Support-Mitarbeiter zuerst lesen sollte.",
  "marketplace.plugin.guru.prompt.draftCard":
    "Entwirf eine Guru-Karte, die erklärt, wie man das Passwort eines Kunden zurücksetzt.",
  "marketplace.plugin.harmonic.tagline": "Unternehmens- und Investorendaten",
  "marketplace.plugin.harmonic.description":
    "Mit Harmonic können Agenten Unternehmen, Personen und Investoren suchen und deren Finanzierungs- und Mitarbeiterdaten mit dem angemeldeten Harmonic-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Harmonic-Konto an.",
  "marketplace.plugin.harmonic.app":
    "Suche nach Unternehmen, Personen und Investoren, über den MCP-Server von Harmonic mit Anmeldung im Browser.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "Finde Climate-Startups in der Seed-Phase in Europa, die in den letzten sechs Monaten Geld aufgenommen haben.",
  "marketplace.plugin.harmonic.prompt.companyProfile":
    "Fasse die Finanzierungshistorie und das Mitarbeiterwachstum von Acme Robotics zusammen.",
  "marketplace.plugin.harmonic.prompt.founders":
    "Wer sind die Gründer von Acme Robotics, und wo haben sie vorher gearbeitet?",
  "marketplace.plugin.helium10.tagline": "Recherche für Amazon-Verkäufer",
  "marketplace.plugin.helium10.description":
    "Mit Helium 10 können Agenten Amazon-Produkte und Keywords recherchieren und Verkäuferdaten mit dem angemeldeten Helium-10-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Helium-10-Konto an.",
  "marketplace.plugin.helium10.app":
    "Zugriff auf Produkt-, Keyword- und Verkäuferdaten, über den MCP-Server von Helium 10 mit Anmeldung im Browser.",
  "marketplace.plugin.helium10.prompt.keywords":
    "Finde Keywords mit hohem Suchvolumen für eine Edelstahl-Trinkflasche auf Amazon US.",
  "marketplace.plugin.helium10.prompt.productResearch":
    "Vergleiche die Top-10-Angebote für Yogamatten nach Verkäufen und Bewertungen.",
  "marketplace.plugin.helium10.prompt.listingDraft":
    "Entwirf einen Produkttitel und fünf Stichpunkte für mein Bambus-Schneidebrett.",
  "marketplace.plugin.helpscout.tagline": "Support-Konversationen und Berichte",
  "marketplace.plugin.helpscout.description":
    "Mit Help Scout können Agenten Support-Konversationen durchsuchen, Berichte abrufen und Docs-Artikel im angemeldeten Help-Scout-Konto durchsuchen. Der Zugriff ist schreibgeschützt, und jede Person meldet sich im Browser an.",
  "marketplace.plugin.helpscout.app":
    "Konversationssuche, Berichte und Docs-Suche, über den MCP-Server von Help Scout mit Anmeldung im Browser.",
  "marketplace.plugin.helpscout.prompt.topIssues": "Was waren diese Woche die häufigsten Kundenprobleme?",
  "marketplace.plugin.helpscout.prompt.report": "Ruf den Bericht zur Antwortzeit für den letzten Monat ab.",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "Finde die Konversationen, in denen Kunden nach Rückerstattungen für Jahrestarife gefragt haben.",
  "marketplace.plugin.hevy.tagline": "Trainingslog",
  "marketplace.plugin.hevy.description":
    "Mit Hevy können Agenten deine Workouts, Routinen, den Übungsverlauf und Körpermaße lesen. Agenten können außerdem Workouts, Routinen und Maße erfassen oder ändern und eigene Übungen und Routine-Ordner hinzufügen. Ein Community-MCP-Server läuft auf dem Computer, auf dem OpenBot läuft, mit dem API-Schlüssel deines Hevy-Kontos. Der API-Schlüssel braucht Hevy Pro. Agenten können keine Daten in Hevy löschen.",
  "marketplace.plugin.hevy.app":
    "Workouts, Routinen, Übungsverlauf und Körpermaße, über einen lokalen MCP-Server mit deinem Hevy-API-Schlüssel.",
  "marketplace.plugin.hevy.prompt.week": "Fasse meine Workouts der letzten Woche zusammen.",
  "marketplace.plugin.hevy.prompt.progress": "Wie hat sich mein Bankdrücken in den letzten drei Monaten verändert?",
  "marketplace.plugin.hevy.prompt.routine": "Erstelle in Hevy eine Dreitages-Routine mit Push, Pull und Beinen.",
  "marketplace.plugin.hex.tagline": "Datenprojekte und Analyse",
  "marketplace.plugin.hex.description":
    "Mit Hex können Agenten Projekte suchen, ihre Ergebnisse lesen und Datenfragen im angemeldeten Hex-Workspace stellen. Dafür braucht es einen Team- oder Enterprise-Tarif, und jede Person meldet sich im Browser an.",
  "marketplace.plugin.hex.app":
    "Projektsuche, Ergebnisse und Datenfragen, über den MCP-Server von Hex mit Anmeldung im Browser.",
  "marketplace.plugin.hex.prompt.findProject": "Finde das Hex-Projekt, das die wöchentlich aktiven Nutzer verfolgt.",
  "marketplace.plugin.hex.prompt.question": "Wie hat sich der Umsatz nach Region im letzten Quartal verändert?",
  "marketplace.plugin.hex.prompt.explain":
    "Erkläre, was das Projekt zur Churn-Analyse berechnet und welche Tabellen es nutzt.",
  "marketplace.plugin.heyreach.tagline": "LinkedIn-Outreach-Kampagnen",
  "marketplace.plugin.heyreach.description":
    "Mit HeyReach können Agenten LinkedIn-Outreach-Kampagnen, Lead-Listen und Unterhaltungen im angemeldeten HeyReach-Workspace lesen. Jede Person meldet sich im Browser bei ihrem eigenen HeyReach-Konto an.",
  "marketplace.plugin.heyreach.app":
    "Zugriff auf Kampagnen, Lead-Listen und Unterhaltungen, über den MCP-Server von HeyReach mit Anmeldung im Browser.",
  "marketplace.plugin.heyreach.prompt.campaignStats":
    "Wie laufen meine aktiven Kampagnen bei Annahme- und Antwortraten?",
  "marketplace.plugin.heyreach.prompt.replies":
    "Liste die Leads auf, die diese Woche geantwortet haben, und was sie gesagt haben.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "Entwirf eine kurze LinkedIn-Nachfassnachricht für einen Lead, der angenommen, aber nicht geantwortet hat.",
  "marketplace.plugin.highlevel.tagline": "CRM- und Marketing-Workspace",
  "marketplace.plugin.highlevel.description":
    "Mit HighLevel können Agenten Kontakte, Unterhaltungen, Opportunities und Kalender in einem HighLevel-Subaccount lesen und aktualisieren. Jede Person verbindet sich mit einem Private-Integration-Token und der Location-ID ihres eigenen Subaccounts.",
  "marketplace.plugin.highlevel.app":
    "Zugriff auf Kontakte, Unterhaltungen, Opportunities und Kalender, über den MCP-Server von HighLevel mit einem Private-Integration-Token.",
  "marketplace.plugin.highlevel.prompt.newLeads": "Liste die Kontakte auf, die diese Woche hinzugekommen sind.",
  "marketplace.plugin.highlevel.prompt.pipeline":
    "Fasse die Opportunities in meiner Vertriebspipeline nach Phase zusammen.",
  "marketplace.plugin.highlevel.prompt.appointments": "Welche Termine sind morgen in meinem Kalender gebucht?",
  "marketplace.plugin.hospitable.tagline": "Betrieb von Kurzzeitvermietungen",
  "marketplace.plugin.hospitable.description":
    "Mit Hospitable können Agenten Unterkünfte, Reservierungen, Kalender und Transaktionen lesen und Antworten auf Gästenachrichten entwerfen, im angemeldeten Gastgeberkonto. Jede Person meldet sich im Browser bei ihrem eigenen Hospitable-Konto an.",
  "marketplace.plugin.hospitable.app":
    "Unterkünfte, Reservierungen, Kalender und Gästenachrichten, über den MCP-Server von Hospitable mit Anmeldung im Browser.",
  "marketplace.plugin.hospitable.prompt.checkIns": "Welche Gäste checken diese Woche ein, und in welchen Unterkünften?",
  "marketplace.plugin.hospitable.prompt.guestInbox":
    "Fasse die Gästenachrichten zusammen, die noch eine Antwort brauchen.",
  "marketplace.plugin.hospitable.prompt.draftReply": "Entwirf eine Antwort auf die neueste Gästefrage zum Parken.",
  "marketplace.plugin.hostinger.tagline": "Hosting, Domains und DNS",
  "marketplace.plugin.hostinger.description":
    "Mit Hostinger können Agenten Websites, Domains, DNS-Einträge und VPS-Instanzen im angemeldeten Hostinger-Konto lesen und verwalten. Jede Person meldet sich im Browser bei ihrem eigenen Hostinger-Konto an.",
  "marketplace.plugin.hostinger.app":
    "Verwaltung von Hosting, Domains, DNS und VPS, über den MCP-Server von Hostinger mit Anmeldung im Browser.",
  "marketplace.plugin.hostinger.prompt.domains":
    "Liste meine Domains auf und zeig, welche in den nächsten 60 Tagen ablaufen.",
  "marketplace.plugin.hostinger.prompt.dns": "Zeig mir die DNS-Einträge meiner Hauptdomain.",
  "marketplace.plugin.hostinger.prompt.vps": "Wie sind Status und Tarif jeder meiner VPS-Instanzen?",
  "marketplace.plugin.hubspot.tagline": "CRM-Datensätze, Deals und Notizen",
  "marketplace.plugin.hubspot.description":
    "Mit HubSpot können Agenten Kontakte, Unternehmen, Deals und Tickets suchen und lesen sowie Datensätze, Zuordnungen, Notizen und Aufgaben erstellen oder aktualisieren. Der eigene lokale Server von HubSpot läuft mit einem Service-Schlüssel aus deinem HubSpot-Konto. Die Scopes des Schlüssels bestimmen, was Agenten lesen und ändern können. Der Server hat keine Lösch-Tools.",
  "marketplace.plugin.hubspot.app":
    "CRM-Suche, Aktualisierung von Datensätzen und Zuordnungen, Notizen und Aufgaben, über den lokalen MCP-Server von HubSpot mit einem Service-Schlüssel.",
  "marketplace.plugin.hubspot.prompt.deals": "Fasse meine offenen Deals nach Phase und Betrag zusammen.",
  "marketplace.plugin.hubspot.prompt.contact": "Was wissen wir über die Kontakte bei diesem Unternehmen?",
  "marketplace.plugin.hubspot.prompt.note": "Füge diesem Kontakt in HubSpot eine Notiz zum heutigen Gespräch hinzu.",
  "marketplace.plugin.ibkr.tagline": "Daten zum Brokerage-Konto",
  "marketplace.plugin.ibkr.description":
    "Mit IBKR können Agenten Positionen, Kontostände, Orders und Marktdaten für das angemeldete Interactive-Brokers-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Interactive-Brokers-Konto an.",
  "marketplace.plugin.ibkr.app":
    "Positionen, Kontostände, Orders und Marktdaten, über den MCP-Server von Interactive Brokers mit Anmeldung im Browser.",
  "marketplace.plugin.ibkr.prompt.positions":
    "Fasse meine aktuellen Positionen und ihren nicht realisierten Gewinn und Verlust zusammen.",
  "marketplace.plugin.ibkr.prompt.balances": "Wie hoch sind mein Kassenbestand und meine Kaufkraft?",
  "marketplace.plugin.ibkr.prompt.quote": "Zeig mir den aktuellen Kurs und die Tagesspanne für AAPL.",
  "marketplace.plugin.ifttt.tagline": "Apps und Geräte verbinden",
  "marketplace.plugin.ifttt.description":
    "Mit IFTTT können Agenten Aktionen in den Diensten und Geräten ausführen, die mit dem angemeldeten IFTTT-Konto verbunden sind, etwa eine Slack-Nachricht oder smarte Lampen, und Applets erstellen. Jede Person meldet sich im Browser bei ihrem eigenen IFTTT-Konto an.",
  "marketplace.plugin.ifttt.app":
    "Aktionen in verbundenen Diensten und Erstellen von Applets, über den MCP-Server von IFTTT mit Anmeldung im Browser.",
  "marketplace.plugin.ifttt.prompt.services": "Welche meiner verbundenen Dienste kannst du über IFTTT nutzen?",
  "marketplace.plugin.ifttt.prompt.ideas": "Schlage Applets vor, die neue E-Mail-Anhänge im Cloud-Speicher ablegen.",
  "marketplace.plugin.ifttt.prompt.draftApplet":
    "Richte ein Applet ein, das bei Sonnenuntergang mein Verandalicht einschaltet.",
  "marketplace.plugin.incidentio.tagline": "Vorfälle und Bereitschaft",
  "marketplace.plugin.incidentio.description":
    "Mit incident.io können Agenten Vorfälle, Alerts, Bereitschaftspläne und Katalogeinträge lesen und Vorfälle in der angemeldeten Organisation aktualisieren. Ein Admin muss den MCP-Server in Settings einschalten, und jede Person meldet sich im Browser an.",
  "marketplace.plugin.incidentio.app":
    "Vorfälle, Alerts, Bereitschaftspläne und Katalog, über den MCP-Server von incident.io mit Anmeldung im Browser.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "Liste die offenen Vorfälle und ihren Schweregrad auf.",
  "marketplace.plugin.incidentio.prompt.onCall": "Wer hat gerade Bereitschaft für das Plattform-Team?",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "Entwirf für das Postmortem eine Zusammenfassung des gestrigen Datenbankvorfalls.",
  "marketplace.plugin.instantly.tagline": "Cold-E-Mail-Kampagnen",
  "marketplace.plugin.instantly.description":
    "Mit Instantly können Agenten Kampagnen, Leads und Analysen lesen und Kampagnen und Lead-Listen im angemeldeten Workspace entwerfen. Jede Person meldet sich im Browser bei ihrem eigenen Instantly-Konto an.",
  "marketplace.plugin.instantly.app":
    "Kampagnen, Leads und Analysen, über den MCP-Server von Instantly mit Anmeldung im Browser.",
  "marketplace.plugin.instantly.prompt.campaignStats":
    "Vergleiche die Öffnungs- und Antwortraten meiner aktiven Kampagnen.",
  "marketplace.plugin.instantly.prompt.leads": "Welche Leads haben diese Woche geantwortet, und auf welche Kampagne?",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "Entwirf eine dreistufige Nachfass-Sequenz für die neue SaaS-Lead-Liste, aber starte sie nicht.",
  "marketplace.plugin.intercom.tagline": "Support-Konversationen mit Kunden",
  "marketplace.plugin.intercom.description":
    "Mit Intercom können Agenten Konversationen, Tickets und Kontakte im angemeldeten Workspace durchsuchen und lesen. Jede Person meldet sich im Browser bei ihrem eigenen Intercom-Konto an; diese Adresse gilt für Workspaces, die in den USA gehostet werden.",
  "marketplace.plugin.intercom.app":
    "Suche in Konversationen, Tickets und Kontakten, über den MCP-Server von Intercom mit Anmeldung im Browser.",
  "marketplace.plugin.intercom.prompt.openConversations":
    "Fasse die offenen Konversationen der letzten 24 Stunden zusammen.",
  "marketplace.plugin.intercom.prompt.customer":
    "Zeig mir die letzten Konversationen und Tickets zu dieser Kunden-E-Mail-Adresse.",
  "marketplace.plugin.intercom.prompt.themes":
    "Was sind die häufigsten Themen in den Support-Konversationen dieser Woche?",
  "marketplace.plugin.invideo.tagline": "KI-Videoerzeugung",
  "marketplace.plugin.invideo.description":
    "Mit invideo können Agenten Videos aus einem Skript oder einem Prompt im angemeldeten invideo-Konto erzeugen. Jede Person meldet sich im Browser bei ihrem eigenen invideo-Konto an.",
  "marketplace.plugin.invideo.app":
    "Videoerzeugung aus Skripten und Prompts, über den MCP-Server von invideo mit Anmeldung im Browser.",
  "marketplace.plugin.invideo.prompt.explainer":
    "Mach ein 60-Sekunden-Erklärvideo dazu, wie unsere App Dateien synchronisiert.",
  "marketplace.plugin.invideo.prompt.script": "Verwandle diesen Blogbeitrag in ein kurzes Video mit Sprecherstimme.",
  "marketplace.plugin.invideo.prompt.social":
    "Erstelle ein 30-Sekunden-Hochformatvideo, das unsere Frühjahrsaktion ankündigt.",
  "marketplace.plugin.jobtread.tagline": "Auftragsverwaltung für das Baugewerbe",
  "marketplace.plugin.jobtread.description":
    "Mit JobTread können Agenten Aufträge, Budgets, Tagesberichte, Aufgaben und Dokumente in der angemeldeten JobTread-Organisation lesen und aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen JobTread-Konto an.",
  "marketplace.plugin.jobtread.app":
    "Aufträge, Budgets, Tagesberichte und Aufgaben, über den MCP-Server von JobTread mit Anmeldung im Browser.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "Liste meine aktiven Aufträge und ihren aktuellen Status auf.",
  "marketplace.plugin.jobtread.prompt.budget":
    "Vergleiche das Budget und die tatsächlichen Kosten für den Küchenumbau Smith.",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "Entwirf aus diesen Notizen den heutigen Tagesbericht für den Auftrag Main Street.",
  "marketplace.plugin.kajabi.tagline": "Kurse und Creator-Business",
  "marketplace.plugin.kajabi.description":
    "Mit Kajabi können Agenten Produkte, Kurse, Kontakte und Angebote auf der angemeldeten Kajabi-Site lesen und verwalten. Es kann keine Zahlungen annehmen und keine E-Mail-Broadcasts senden.",
  "marketplace.plugin.kajabi.app":
    "Produkte, Kurse, Kontakte und Angebote, über den MCP-Server von Kajabi mit Anmeldung im Browser.",
  "marketplace.plugin.kajabi.prompt.products": "Liste meine Produkte und Kurse auf und wie viele Mitglieder jedes hat.",
  "marketplace.plugin.kajabi.prompt.contacts": "Welche Kontakte sind in den letzten 30 Tagen beigetreten?",
  "marketplace.plugin.kajabi.prompt.courseOutline":
    "Entwirf eine Gliederung für ein neues Kursmodul zum Thema Preisgestaltung.",
  "marketplace.plugin.kensho.tagline": "Finanzdaten von S&P Global",
  "marketplace.plugin.kensho.description":
    "Mit Kensho können Agenten Unternehmenszahlen, Transkripte von Earnings Calls und Marktdaten von S&P Global über die Kensho LLM-ready API lesen. Es braucht ein Abonnement bei S&P Global oder Kensho, und jede Person meldet sich im Browser an.",
  "marketplace.plugin.kensho.app":
    "Unternehmenszahlen, Transkripte und Marktdaten, über den MCP-Server von Kensho mit Anmeldung im Browser.",
  "marketplace.plugin.kensho.prompt.financials":
    "Zeig mir Umsatz und operative Marge von Microsoft der letzten fünf Jahre.",
  "marketplace.plugin.kensho.prompt.transcript": "Fasse den neuesten Earnings Call von Nvidia zusammen.",
  "marketplace.plugin.kensho.prompt.compare":
    "Vergleiche die Nettoverschuldung der drei größten US-Fluggesellschaften.",
  "marketplace.plugin.kit.tagline": "E-Mail-Newsletter für Creator",
  "marketplace.plugin.kit.description":
    "Mit Kit können Agenten Abonnenten, Tags, Segmente, Sequenzen und Broadcasts lesen, Abonnenten verwalten und Broadcasts im angemeldeten Kit-Konto entwerfen. Es sendet nie einen Broadcast und braucht einen kostenpflichtigen Kit-Tarif.",
  "marketplace.plugin.kit.app":
    "Abonnenten, Tags, Sequenzen und Broadcast-Entwürfe, über den MCP-Server von Kit mit Anmeldung im Browser.",
  "marketplace.plugin.kit.prompt.growth":
    "Wie viele Abonnenten habe ich diesen Monat gewonnen, und über welche Formulare?",
  "marketplace.plugin.kit.prompt.broadcastStats":
    "Vergleiche die Öffnungs- und Klickraten meiner letzten fünf Broadcasts.",
  "marketplace.plugin.kit.prompt.draftBroadcast": "Entwirf einen Broadcast, der meinen neuen Workshop ankündigt.",
  "marketplace.plugin.klaviyo.tagline": "E-Mail- und SMS-Marketing",
  "marketplace.plugin.klaviyo.description":
    "Mit Klaviyo können Agenten Kampagnen, Flows, Listen, Segmente, Profile und Leistungsberichte lesen und Kampagnen im angemeldeten Klaviyo-Konto entwerfen. Jede Person meldet sich im Browser mit der Rolle Owner, Admin oder Manager an.",
  "marketplace.plugin.klaviyo.app":
    "Kampagnen, Flows, Segmente und Berichte, über den MCP-Server von Klaviyo mit Anmeldung im Browser.",
  "marketplace.plugin.klaviyo.prompt.campaignReport":
    "Welche E-Mail-Kampagnen hatten letzten Monat den höchsten Umsatz?",
  "marketplace.plugin.klaviyo.prompt.flows":
    "Fasse die Leistung meiner Willkommens- und Warenkorbabbruch-Flows zusammen.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign":
    "Entwirf eine E-Mail-Kampagne für die neue Sommerkollektion, aber plane sie nicht ein.",
  "marketplace.plugin.knowify.tagline": "Auftragsverwaltung für Handwerksbetriebe",
  "marketplace.plugin.knowify.description":
    "Mit Knowify können Agenten Aufträge, Kunden, Kostenvoranschläge, Rechnungen und Zeiteinträge im angemeldeten Knowify-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Knowify-Konto an.",
  "marketplace.plugin.knowify.app":
    "Aufträge, Kunden, Kostenvoranschläge und Rechnungen, über den MCP-Server von Knowify mit Anmeldung im Browser.",
  "marketplace.plugin.knowify.prompt.activeJobs":
    "Liste meine aktiven Aufträge auf und wie viel vom jeweiligen Budget verbraucht ist.",
  "marketplace.plugin.knowify.prompt.unpaid": "Welche Rechnungen sind überfällig, und bei welchen Kunden?",
  "marketplace.plugin.knowify.prompt.estimate":
    "Entwirf aus diesen Notizen einen Kostenvoranschlag für einen Badumbau.",
  "marketplace.plugin.krisp.tagline": "Meeting-Notizen und Transkripte",
  "marketplace.plugin.krisp.description":
    "Mit Krisp können Agenten Meeting-Transkripte, Zusammenfassungen, Aufgaben und anstehende Meetings im angemeldeten Krisp-Konto durchsuchen und lesen. Jede Person meldet sich im Browser bei ihrem eigenen Krisp-Konto an.",
  "marketplace.plugin.krisp.app":
    "Meeting-Transkripte, Zusammenfassungen und Aufgaben, über den MCP-Server von Krisp mit Anmeldung im Browser.",
  "marketplace.plugin.krisp.prompt.actionItems": "Liste die Aufgaben aus meinen Meetings dieser Woche auf.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "Fasse das gestrige Gespräch mit dem Designteam zusammen.",
  "marketplace.plugin.krisp.prompt.upcoming":
    "Welche Meetings habe ich morgen, und was haben wir beim letzten Mal mit der jeweiligen Gruppe besprochen?",
  "marketplace.plugin.lark.tagline": "Dokumente und Team-Messaging",
  "marketplace.plugin.lark.description":
    "Mit Lark können Agenten Dokumente suchen, lesen, erstellen und kommentieren, Gruppenchats und Nachrichten lesen und Nutzer im angemeldeten Lark-Workspace finden. Jede Person meldet sich im Browser bei ihrem eigenen Lark-Konto an.",
  "marketplace.plugin.lark.app":
    "Dokumente, Gruppenchats und Nutzersuche, über den MCP-Server von Lark mit Anmeldung im Browser.",
  "marketplace.plugin.lark.prompt.findDoc": "Finde das neueste Dokument zur Produkt-Roadmap und fasse es zusammen.",
  "marketplace.plugin.lark.prompt.chatSummary": "Fasse die heutigen Nachrichten im Gruppenchat des Projekts zusammen.",
  "marketplace.plugin.lark.prompt.draftDoc": "Erstelle aus diesen Stichpunkten ein Dokument mit Meeting-Notizen.",
  "marketplace.plugin.launchdarkly.tagline": "Feature-Flags und Experimente",
  "marketplace.plugin.launchdarkly.description":
    "Mit LaunchDarkly können Agenten Feature-Flags, Segmente und KI-Konfigurationen im angemeldeten LaunchDarkly-Konto lesen, erstellen und aktualisieren. Jede Person meldet sich im Browser an; EU- und Federal-Instanzen werden nicht unterstützt.",
  "marketplace.plugin.launchdarkly.app":
    "Feature-Flags, Segmente und KI-Konfigurationen, über den MCP-Server von LaunchDarkly mit Anmeldung im Browser.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "Welche Feature-Flags haben sich seit 90 Tagen nicht geändert und können sicher aufgeräumt werden?",
  "marketplace.plugin.launchdarkly.prompt.flagStatus":
    "Zeig mir die Targeting-Regeln des Flags new-checkout in der Produktion.",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "Erstelle ein boolesches Flag für den Rollout des Dunkelmodus, in jeder Umgebung ausgeschaltet.",
  "marketplace.plugin.lemlist.tagline": "Vertriebs-Outreach-Kampagnen",
  "marketplace.plugin.lemlist.description":
    "Mit lemlist können Agenten Kampagnen, Leads und Kampagnenstatistiken lesen und Sequenzen und Lead-Listen im angemeldeten Team entwerfen. Jede Person meldet sich im Browser bei ihrem eigenen lemlist-Konto an.",
  "marketplace.plugin.lemlist.app":
    "Kampagnen, Leads und Statistiken, über den MCP-Server von lemlist mit Anmeldung im Browser.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "Vergleiche die Antwortraten meiner aktiven Kampagnen.",
  "marketplace.plugin.lemlist.prompt.interested": "Welche Leads wurden diese Woche als interessiert markiert?",
  "marketplace.plugin.lemlist.prompt.draftSequence":
    "Entwirf eine vierstufige Sequenz für Agenturgründer, aber starte sie nicht.",
  "marketplace.plugin.littlebird.tagline": "Persönliches Arbeitsgedächtnis",
  "marketplace.plugin.littlebird.description":
    "Mit Littlebird können Agenten das Littlebird-Gedächtnis der angemeldeten Person nach Meetings, Entscheidungen und früherer Arbeit durchsuchen. Es braucht einen Littlebird-Power-Tarif oder höher, und jede Person meldet sich im Browser an.",
  "marketplace.plugin.littlebird.app":
    "Suche in Meetings, Entscheidungen und früherer Arbeit, über den MCP-Server von Littlebird mit Anmeldung im Browser.",
  "marketplace.plugin.littlebird.prompt.decisions": "Was haben wir letzte Woche zur Preisänderung entschieden?",
  "marketplace.plugin.littlebird.prompt.recap": "Fasse zusammen, woran ich gestern gearbeitet habe.",
  "marketplace.plugin.littlebird.prompt.context": "Finde heraus, was ich mit Anna zum Launch-Plan besprochen habe.",
  "marketplace.plugin.localmcp.tagline": "Apps auf deinem Computer",
  "marketplace.plugin.localmcp.description":
    "Mit LMCP können Agenten E-Mail, Kalender, Dateien und andere Apps auf dem eigenen Mac- oder Windows-Computer der Person über das LMCP-Relay nutzen. Die Person muss die LMCP-App installieren und Cloud Data Forwarding einschalten und sich dann im Browser anmelden.",
  "marketplace.plugin.localmcp.app":
    "E-Mail, Kalender und Dateien auf dem Computer der Person, über den MCP-Server von Colibird mit Anmeldung im Browser.",
  "marketplace.plugin.localmcp.prompt.calendar": "Was steht morgen in meinem Kalender?",
  "marketplace.plugin.localmcp.prompt.unreadMail": "Fasse meine ungelesenen E-Mails von heute zusammen.",
  "marketplace.plugin.localmcp.prompt.draftMail":
    "Entwirf eine Antwort auf die letzte E-Mail meiner Vorgesetzten, aber sende sie nicht.",
  "marketplace.plugin.longbridge.tagline": "Brokerage- und Marktdaten",
  "marketplace.plugin.longbridge.description":
    "Mit Longbridge können Agenten Kurse, Marktdaten, Positionen und Kontostände für das angemeldete Longbridge-Konto lesen. Jede Person meldet sich im Browser bei ihrem eigenen Longbridge-Konto an.",
  "marketplace.plugin.longbridge.app":
    "Kurse, Marktdaten, Positionen und Kontostände, über den MCP-Server von Longbridge mit Anmeldung im Browser.",
  "marketplace.plugin.longbridge.prompt.positions":
    "Fasse meine Positionen und ihren heutigen Gewinn und Verlust zusammen.",
  "marketplace.plugin.longbridge.prompt.quote": "Zeig mir den aktuellen Kurs und das Handelsvolumen für TSLA.",
  "marketplace.plugin.longbridge.prompt.watch": "Vergleiche die Kursänderung dieses Monats für AAPL, MSFT und NVDA.",
  "marketplace.plugin.lovable.tagline": "Apps aus Prompts bauen",
  "marketplace.plugin.lovable.description":
    "Mit Lovable können Agenten Projekte erstellen, Build-Anfragen senden, Projektanalysen lesen und Projekte im angemeldeten Lovable-Workspace veröffentlichen. Jede Person meldet sich im Browser bei ihrem eigenen Lovable-Konto an.",
  "marketplace.plugin.lovable.app":
    "Projekte erstellen, Build-Anfragen und Analysen, über den MCP-Server von Lovable mit Anmeldung im Browser.",
  "marketplace.plugin.lovable.prompt.projects":
    "Liste meine Lovable-Projekte auf und wann sie zuletzt geändert wurden.",
  "marketplace.plugin.lovable.prompt.newApp":
    "Starte ein neues Projekt für einen einfachen Habit-Tracker mit einer Login-Seite.",
  "marketplace.plugin.lovable.prompt.change":
    "Füge in meinem Landingpage-Projekt einen Preisabschnitt mit drei Tarifen hinzu.",
  "marketplace.plugin.lusha.tagline": "B2B-Kontakt- und Unternehmensdaten",
  "marketplace.plugin.lusha.description":
    "Mit Lusha können Agenten Kontakte und Unternehmen mit B2B-Daten aus dem angemeldeten Lusha-Konto suchen und anreichern. Die Anreicherung verbraucht Lusha-Guthaben des Kontos.",
  "marketplace.plugin.lusha.app":
    "Suche und Anreicherung von Kontakten und Unternehmen, über den MCP-Server von Lusha mit Anmeldung im Browser.",
  "marketplace.plugin.lusha.prompt.company": "Finde Größe, Branche und Standort des Unternehmens Acme Robotics.",
  "marketplace.plugin.lusha.prompt.prospects":
    "Finde Marketingleiter bei Softwareunternehmen in Berlin mit 50 bis 200 Mitarbeitenden.",
  "marketplace.plugin.lusha.prompt.enrich": "Reichere diese Liste mit fünf Kontakten um Jobtitel und Unternehmen an.",
  "marketplace.plugin.magicpatterns.tagline": "KI-UI-Prototypen",
  "marketplace.plugin.magicpatterns.description":
    "Mit Magic Patterns können Agenten UI-Designs und Prototypen im angemeldeten Magic-Patterns-Konto erstellen und lesen. Jede Person meldet sich im Browser bei ihrem eigenen Magic-Patterns-Konto an.",
  "marketplace.plugin.magicpatterns.app":
    "Erzeugung von UI-Designs und Prototypen, über den MCP-Server von Magic Patterns mit Anmeldung im Browser.",
  "marketplace.plugin.magicpatterns.prompt.dashboard": "Entwirf eine Einstellungsseite für eine Projektmanagement-App.",
  "marketplace.plugin.magicpatterns.prompt.iterate": "Mach das Onboarding-Design einfacher und nutze weniger Schritte.",
  "marketplace.plugin.magicpatterns.prompt.code":
    "Hol dir den Code meines neuesten Designs, damit ich ihn in die App einbauen kann.",
  "marketplace.plugin.magnific.tagline": "KI-Tools für Bilder und Videos",
  "marketplace.plugin.magnific.description":
    "Mit Magnific können Agenten Bilder und Videos mit dem angemeldeten Magnific-Konto erzeugen, hochskalieren und bearbeiten. Es braucht einen kostenpflichtigen Magnific-Tarif und verbraucht das Guthaben des Kontos.",
  "marketplace.plugin.magnific.app":
    "Erzeugung und Hochskalierung von Bildern und Videos, über den MCP-Server von Magnific mit Anmeldung im Browser.",
  "marketplace.plugin.magnific.prompt.heroImage":
    "Erzeuge ein Hero-Bild von einem ruhigen Arbeitsplatz bei Sonnenaufgang.",
  "marketplace.plugin.magnific.prompt.upscale": "Skaliere dieses Produktfoto auf 4K hoch.",
  "marketplace.plugin.magnific.prompt.variations": "Mach drei Stilvarianten dieser Logo-Skizze.",
  "marketplace.plugin.mailerlite.tagline": "E-Mail-Marketing",
  "marketplace.plugin.mailerlite.description":
    "Mit MailerLite können Agenten Abonnenten, Gruppen, Kampagnen und Automatisierungen lesen und Kampagnen im angemeldeten MailerLite-Konto entwerfen. Jede Person meldet sich im Browser bei ihrem eigenen MailerLite-Konto an.",
  "marketplace.plugin.mailerlite.app":
    "Abonnenten, Gruppen, Kampagnen und Automatisierungen, über den MCP-Server von MailerLite mit Anmeldung im Browser.",
  "marketplace.plugin.mailerlite.prompt.campaignStats":
    "Vergleiche die Öffnungs- und Klickraten meiner letzten fünf Kampagnen.",
  "marketplace.plugin.mailerlite.prompt.groups": "Wie viele aktive Abonnenten sind in jeder Gruppe?",
  "marketplace.plugin.mailerlite.prompt.draftCampaign":
    "Entwirf einen Newsletter über unsere neuen Funktionen, aber sende ihn nicht.",
  "marketplace.plugin.make.tagline": "Visuelle Workflow-Automatisierung",
  "marketplace.plugin.make.description":
    "Mit Make können Agenten die Szenarien in der angemeldeten Make-Organisation auflisten, lesen und ausführen. Jede Person meldet sich im Browser bei ihrem eigenen Make-Konto an.",
  "marketplace.plugin.make.app": "Szenariosuche und Ausführung, über den MCP-Server von Make mit Anmeldung im Browser.",
  "marketplace.plugin.make.prompt.scenarios":
    "Liste meine aktiven Szenarien auf und welche diese Woche fehlgeschlagen sind.",
  "marketplace.plugin.make.prompt.explain": "Erkläre Schritt für Schritt, was mein Szenario zur Lead-Erfassung tut.",
  "marketplace.plugin.make.prompt.inputs": "Welche Eingaben braucht mein Szenario für den Wochenbericht?",
  "marketplace.plugin.massive.tagline": "Aktien- und Krypto-Marktdaten",
  "marketplace.plugin.massive.description":
    "Mit Massive können Agenten Marktdaten zu Aktien, Optionen, Devisen und Krypto lesen, etwa Kurse, Aggregate und Unternehmensdetails, mit dem angemeldeten Massive-Konto. Jede Person meldet sich im Browser bei ihrem eigenen Massive-Konto an.",
  "marketplace.plugin.massive.app":
    "Marktdaten zu Aktien, Optionen, Devisen und Krypto, über den MCP-Server von Massive mit Anmeldung im Browser.",
  "marketplace.plugin.massive.prompt.dailyBars": "Zeig mir die täglichen Schlusskurse von AAPL für den letzten Monat.",
  "marketplace.plugin.massive.prompt.compare": "Vergleiche die Erträge seit Jahresbeginn von SPY, QQQ und IWM.",
  "marketplace.plugin.massive.prompt.crypto":
    "Wie hoch sind der aktuelle Preis und das 24-Stunden-Volumen von Bitcoin?",
  "marketplace.plugin.mem.tagline": "Notizen und Sammlungen",
  "marketplace.plugin.mem.description":
    "Mit Mem können Agenten Notizen suchen, lesen und erstellen und in Sammlungen organisieren. Jede Person meldet sich im Browser bei ihrem eigenen Mem-Konto an.",
  "marketplace.plugin.mem.app":
    "Notizen suchen, lesen und erstellen und Sammlungen, über den MCP-Server von Mem mit Anmeldung im Browser.",
  "marketplace.plugin.mem.prompt.findNotes": "Finde meine Notizen zum Q3-Planungsmeeting und fasse sie zusammen.",
  "marketplace.plugin.mem.prompt.newNote": "Erstelle eine Notiz mit den Aufgaben aus diesem Gespräch.",
  "marketplace.plugin.mem.prompt.collection":
    "Liste die Notizen in meiner Sammlung Research aus dem letzten Monat auf.",
  "marketplace.plugin.mercury.tagline": "Geschäftskonten und Transaktionen",
  "marketplace.plugin.mercury.description":
    "Mit Mercury können Agenten Kontostände, Transaktionen, Karten und Empfänger lesen und Zahlungsanfragen entwerfen, die in Mercury freigegeben werden müssen. Jede Person meldet sich im Browser bei ihrem eigenen Mercury-Konto an.",
  "marketplace.plugin.mercury.app":
    "Kontostände, Transaktionen, Karten und Zahlungsanfragen, über den MCP-Server von Mercury mit Anmeldung im Browser.",
  "marketplace.plugin.mercury.prompt.balances": "Wie hoch sind die aktuellen Kontostände meiner Mercury-Konten?",
  "marketplace.plugin.mercury.prompt.spend": "Fasse die Kartenausgaben des letzten Monats nach Kategorie zusammen.",
  "marketplace.plugin.mercury.prompt.receipts":
    "Bei welchen Transaktionen dieses Monats fehlt ein Beleg oder eine Notiz?",
  "marketplace.plugin.metaAds.tagline": "Facebook- und Instagram-Werbekampagnen",
  "marketplace.plugin.metaAds.description":
    "Mit Meta Ads können Agenten die Leistung von Kampagnen, Anzeigengruppen und Anzeigen lesen und Änderungen an Kampagnen entwerfen, in den Werbekonten, die die Person verwalten kann. Jede Person meldet sich im Browser bei ihrem eigenen Meta-Konto an.",
  "marketplace.plugin.metaAds.app":
    "Kampagnenberichte und Kampagnenverwaltung, über den MCP-Server von Meta mit Anmeldung im Browser.",
  "marketplace.plugin.metaAds.prompt.performance":
    "Wie haben sich meine Kampagnen letzte Woche entwickelt? Zeig Ausgaben, Ergebnisse und Kosten pro Ergebnis.",
  "marketplace.plugin.metaAds.prompt.underperform":
    "Welche Anzeigengruppen haben diesen Monat die höchsten Kosten pro Ergebnis?",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "Entwirf drei Varianten für Überschrift und Haupttext einer neuen Anzeige zur Frühjahrsaktion.",
  "marketplace.plugin.metricool.tagline": "Social-Media-Analysen und -Planung",
  "marketplace.plugin.metricool.description":
    "Mit Metricool können Agenten Social-Media- und Werbeanalysen für verbundene Marken lesen und Beiträge im Content-Kalender planen. Jede Person meldet sich im Browser bei ihrem eigenen Metricool-Konto an.",
  "marketplace.plugin.metricool.app":
    "Social-Analysen und Beitragsplanung, über den MCP-Server von Metricool mit Anmeldung im Browser.",
  "marketplace.plugin.metricool.prompt.bestPosts":
    "Welche meiner Instagram-Beiträge hatten letzten Monat das meiste Engagement?",
  "marketplace.plugin.metricool.prompt.bestTime":
    "Wann sind die besten Zeiten, auf LinkedIn für meine Marke zu posten?",
  "marketplace.plugin.metricool.prompt.draftPost":
    "Entwirf einen Beitrag für nächsten Dienstag zu unserem Produkt-Update, aber plane ihn nicht ein.",
  "marketplace.plugin.miro.tagline": "Boards, Diagramme und Dokumente",
  "marketplace.plugin.miro.description":
    "Mit Miro können Agenten Board-Inhalte lesen und Diagramme, Dokumente und Tabellen auf Boards erstellen, auf die die Person zugreifen kann. Jede Person meldet sich im Browser bei ihrem eigenen Miro-Konto an.",
  "marketplace.plugin.miro.app":
    "Boards lesen und Diagramme erstellen, über den MCP-Server von Miro mit Anmeldung im Browser.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "Fasse die Haftnotizen auf meinem Retrospektive-Board zusammen.",
  "marketplace.plugin.miro.prompt.flowchart":
    "Erstelle auf einem neuen Board ein Flussdiagramm des Registrierungsprozesses.",
  "marketplace.plugin.miro.prompt.boardToSpec": "Mach aus den Ideen auf diesem Board eine kurze Produktspezifikation.",
  "marketplace.plugin.mixpanel.tagline": "Produktanalyse und Berichte",
  "marketplace.plugin.mixpanel.description":
    "Mit Mixpanel können Agenten Events, Funnels, Retention und gespeicherte Berichte in den Projekten abfragen, auf die die Person zugreifen kann. Jede Person meldet sich im Browser bei ihrem eigenen Mixpanel-Konto an.",
  "marketplace.plugin.mixpanel.app":
    "Abfragen von Events, Funnels und Retention, über den MCP-Server von Mixpanel mit Anmeldung im Browser.",
  "marketplace.plugin.mixpanel.prompt.signups": "Wie viele Registrierungen hatten wir in diesem Quartal pro Woche?",
  "marketplace.plugin.mixpanel.prompt.funnel": "Wo springen Nutzer im Onboarding-Funnel ab?",
  "marketplace.plugin.mixpanel.prompt.retention":
    "Vergleiche die 30-Tage-Retention der Nutzer aus den letzten zwei Releases.",
  "marketplace.plugin.mobbin.tagline": "UI-Referenzen aus echten Apps",
  "marketplace.plugin.mobbin.description":
    "Mit Mobbin können Agenten Screens, Abläufe und UI-Elemente aus echten Mobil- und Web-Apps als Design-Referenz suchen. Jede Person meldet sich im Browser bei ihrem eigenen Mobbin-Konto an.",
  "marketplace.plugin.mobbin.app":
    "Suche nach Screens, Abläufen und UI-Elementen, über den MCP-Server von Mobbin mit Anmeldung im Browser.",
  "marketplace.plugin.mobbin.prompt.onboarding": "Zeig mir Onboarding-Abläufe beliebter Finanz-Apps.",
  "marketplace.plugin.mobbin.prompt.paywall": "Finde Beispiele für Paywall-Screens auf iOS.",
  "marketplace.plugin.mobbin.prompt.compare": "Vergleiche, wie drei Reise-Apps ihren Suchbildschirm gestalten.",
  "marketplace.plugin.monarch.tagline": "Private Finanzen und Budgets",
  "marketplace.plugin.monarch.description":
    "Mit Monarch können Agenten Konten, Transaktionen, Budgets und Cashflow im Monarch-Konto der Person lesen. Jede Person meldet sich im Browser bei ihrem eigenen Monarch-Konto an.",
  "marketplace.plugin.monarch.app":
    "Konten, Transaktionen, Budgets und Cashflow, über den MCP-Server von Monarch mit Anmeldung im Browser.",
  "marketplace.plugin.monarch.prompt.spending": "Wie viel habe ich letzten Monat fürs Essengehen ausgegeben?",
  "marketplace.plugin.monarch.prompt.budget": "In welchen Budgetkategorien liege ich diesen Monat drüber?",
  "marketplace.plugin.monarch.prompt.cashFlow": "Fasse meine Einnahmen und Ausgaben der letzten drei Monate zusammen.",
  "marketplace.plugin.monday.tagline": "Boards, Items und Updates",
  "marketplace.plugin.monday.description":
    "Mit monday.com können Agenten Boards und Items lesen, Items erstellen und aktualisieren und Updates in den Workspaces posten, auf die die Person zugreifen kann. Möglicherweise muss ein Konto-Admin zuerst die monday-MCP-App installieren.",
  "marketplace.plugin.monday.app":
    "Boards und Items lesen, Items erstellen und Updates, über den MCP-Server von monday.com mit Anmeldung im Browser.",
  "marketplace.plugin.monday.prompt.myItems": "Welche Items sind mir zugewiesen und diese Woche fällig?",
  "marketplace.plugin.monday.prompt.stuck": "Welche Items auf dem Produkt-Roadmap-Board hängen fest?",
  "marketplace.plugin.monday.prompt.newItem":
    "Erstelle auf dem Marketing-Board ein Item für den Newsletter-Launch mit Fälligkeitsdatum Freitag.",
  "marketplace.plugin.moomoo.tagline": "Marktkurse und Brokerage-Konto",
  "marketplace.plugin.moomoo.description":
    "Mit moomoo können Agenten Marktkurse, Positionen und Orders lesen und im angemeldeten Brokerage-Konto Orders aufgeben. Orders nutzen echtes Geld.",
  "marketplace.plugin.moomoo.app":
    "Marktdaten, Positionen und Orders, über den MCP-Server von moomoo mit Anmeldung im Browser.",
  "marketplace.plugin.moomoo.prompt.quote": "Wie lautet der aktuelle Kurs von AAPL, und wie hat er sich heute bewegt?",
  "marketplace.plugin.moomoo.prompt.positions":
    "Fasse meine aktuellen Positionen und ihren nicht realisierten Gewinn und Verlust zusammen.",
  "marketplace.plugin.moomoo.prompt.orders": "Liste meine offenen Orders und letzten Ausführungen auf.",
  "marketplace.plugin.mural.tagline": "Whiteboards, Haftnotizen und Diagramme",
  "marketplace.plugin.mural.description":
    "Mit Mural können Agenten Murals lesen und Haftnotizen, Text und Diagramme in den Workspaces hinzufügen, auf die die Person zugreifen kann. Jede Person meldet sich im Browser bei ihrem eigenen Mural-Konto an.",
  "marketplace.plugin.mural.app":
    "Murals lesen und Whiteboards bearbeiten, über den MCP-Server von Mural mit Anmeldung im Browser.",
  "marketplace.plugin.mural.prompt.summarize": "Fasse die Ideen auf meinem Brainstorming-Mural zusammen.",
  "marketplace.plugin.mural.prompt.cluster": "Gruppiere die Haftnotizen auf diesem Mural nach Themen.",
  "marketplace.plugin.mural.prompt.journey":
    "Erstelle auf einem neuen Mural eine Customer-Journey-Map für unseren Checkout.",
  "marketplace.plugin.navan.tagline": "Reise- und Spesendaten",
  "marketplace.plugin.navan.description":
    "Mit Navan können Agenten Reise- und Spesendaten wie Ausgabenübersichten, Transaktionen und Richtliniendetails lesen. Jede Person meldet sich im Browser bei ihrem eigenen Navan-Konto an.",
  "marketplace.plugin.navan.app":
    "Berichte zu Reisen und Spesen, über den MCP-Server von Navan mit Anmeldung im Browser.",
  "marketplace.plugin.navan.prompt.travelSpend": "Was hat unser Team letztes Quartal für Reisen ausgegeben?",
  "marketplace.plugin.navan.prompt.outOfPolicy":
    "Liste die Spesen des letzten Monats auf, die gegen die Richtlinie verstoßen.",
  "marketplace.plugin.navan.prompt.topVendors":
    "Für welche Hotels und Fluggesellschaften haben wir dieses Jahr am meisten ausgegeben?",
  "marketplace.plugin.northbeam.tagline": "Daten zur Marketing-Attribution",
  "marketplace.plugin.northbeam.description":
    "Mit Northbeam können Agenten zugeordneten Umsatz, Ausgaben und Return on Ad Spend über Marketingkanäle und Kampagnen hinweg lesen. Jede Person meldet sich im Browser bei ihrem eigenen Northbeam-Konto an.",
  "marketplace.plugin.northbeam.app":
    "Berichte zu Attribution und Kanalleistung, über den MCP-Server von Northbeam mit Anmeldung im Browser.",
  "marketplace.plugin.northbeam.prompt.roas": "Wie hoch war der ROAS nach Kanal in den letzten 30 Tagen?",
  "marketplace.plugin.northbeam.prompt.campaigns":
    "Welche Meta-Kampagnen haben letzte Woche den meisten zugeordneten Umsatz gebracht?",
  "marketplace.plugin.northbeam.prompt.spendTrend":
    "Vergleiche Ausgaben und Umsatz dieses Monats mit dem letzten Monat.",
  "marketplace.plugin.omneky.tagline": "KI-Erzeugung von Werbemotiven",
  "marketplace.plugin.omneky.description":
    "Mit Omneky können Agenten Markendaten lesen und Bild- und Video-Werbemotive erzeugen. Die Erzeugung verbraucht Omneky-Guthaben.",
  "marketplace.plugin.omneky.app":
    "Markendaten und Erzeugung von Werbemotiven, über den MCP-Server von Omneky mit Anmeldung im Browser.",
  "marketplace.plugin.omneky.prompt.brand":
    "Fasse die Markenrichtlinien zusammen, die in meinem Omneky-Konto gespeichert sind.",
  "marketplace.plugin.omneky.prompt.imageAds": "Erzeuge drei Bildanzeigen-Varianten für unsere Sommeraktion.",
  "marketplace.plugin.omneky.prompt.adCopy": "Entwirf Überschriften für eine Videoanzeige zu unserem neuen Produkt.",
  "marketplace.plugin.openart.tagline": "KI-Bilder und -Videos",
  "marketplace.plugin.openart.description":
    "Mit OpenArt können Agenten Bilder und Videos mit KI-Modellen erzeugen und bearbeiten. Die Erzeugung verbraucht OpenArt-Guthaben.",
  "marketplace.plugin.openart.app":
    "Erzeugung von Bildern und Videos, über den MCP-Server von OpenArt mit Anmeldung im Browser.",
  "marketplace.plugin.openart.prompt.image":
    "Erzeuge eine Aquarell-Illustration eines Leuchtturms bei Sonnenuntergang.",
  "marketplace.plugin.openart.prompt.video": "Mach ein kurzes Video von diesem Produktfoto, das sich langsam dreht.",
  "marketplace.plugin.openart.prompt.variations": "Erstelle drei Stilvarianten meines letzten Bildes.",
  "marketplace.plugin.opusclip.tagline": "Kurze Clips aus langen Videos",
  "marketplace.plugin.opusclip.description":
    "Mit OpusClip können Agenten lange Videos in kurze Clips verwandeln und die Clips und Projekte im Konto der Person lesen. Jede Person meldet sich im Browser bei ihrem eigenen OpusClip-Konto an.",
  "marketplace.plugin.opusclip.app":
    "Clip-Erzeugung und Zugriff auf Projekte, über den MCP-Server von OpusClip mit Anmeldung im Browser.",
  "marketplace.plugin.opusclip.prompt.clip": "Mach kurze Clips aus dem Link zu dieser Podcast-Folge.",
  "marketplace.plugin.opusclip.prompt.projects": "Liste meine letzten Projekte und ihren Status auf.",
  "marketplace.plugin.opusclip.prompt.bestClips":
    "Welche Clips aus meinem letzten Projekt haben den höchsten Viralitätswert?",
  "marketplace.plugin.otter.tagline": "Meeting-Transkripte und Notizen",
  "marketplace.plugin.otter.description":
    "Mit Otter.ai können Agenten Meeting-Transkripte und Zusammenfassungen im Otter-Konto der Person durchsuchen und lesen. Der Zugriff ist schreibgeschützt.",
  "marketplace.plugin.otter.app":
    "Meeting-Suche und Transkripte lesen, über den MCP-Server von Otter.ai mit Anmeldung im Browser.",
  "marketplace.plugin.otter.prompt.lastMeeting": "Fasse mein letztes Meeting zusammen und liste die Aufgaben auf.",
  "marketplace.plugin.otter.prompt.search": "Finde die Meetings dieses Monats, in denen über Preise gesprochen wurde.",
  "marketplace.plugin.otter.prompt.followUp": "Entwirf eine Nachfass-E-Mail zum gestrigen Kundengespräch.",
  "marketplace.plugin.pandadoc.tagline": "Dokumente, Angebote und E-Signaturen",
  "marketplace.plugin.pandadoc.description":
    "Mit PandaDoc können Agenten Dokumente und Vorlagen auflisten, den Dokumentstatus prüfen und Dokumente aus Vorlagen erstellen. Jede Person meldet sich im Browser bei ihrem eigenen PandaDoc-Konto an.",
  "marketplace.plugin.pandadoc.app":
    "Zugriff auf Dokumente und Vorlagen und Dokumente erstellen, über den MCP-Server von PandaDoc mit Anmeldung im Browser.",
  "marketplace.plugin.pandadoc.prompt.status": "Welche meiner Dokumente warten auf eine Unterschrift?",
  "marketplace.plugin.pandadoc.prompt.templates": "Liste meine Angebotsvorlagen auf.",
  "marketplace.plugin.pandadoc.prompt.draft": "Erstelle aus meiner Standardvorlage ein Angebotsentwurf für Acme Corp.",
  "marketplace.plugin.parallel.tagline": "Websuche und Extraktion",
  "marketplace.plugin.parallel.description":
    "Mit Parallel können Agenten das Web durchsuchen, Inhalte aus Seiten extrahieren und Fragen anhand aktueller Webquellen beantworten. Suche und Seitenextraktion brauchen weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.parallel.app":
    "Websuche, Seitenextraktion und Antworten auf Basis des Webs, über den Parallel-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.parallel.prompt.search":
    "Finde die neuesten Release Notes von PostgreSQL und fasse die neuen Funktionen zusammen.",
  "marketplace.plugin.parallel.prompt.extract": "Extrahiere die Preistabelle von dieser Seite.",
  "marketplace.plugin.parallel.prompt.question":
    "Welche europäischen Länder haben die digitale Wallet nach eIDAS 2.0 bisher eingeführt? Nenne Quellen.",
  "marketplace.plugin.pennylane.tagline": "Buchhaltung und Rechnungen",
  "marketplace.plugin.pennylane.description":
    "Mit Pennylane können Agenten Buchhaltungsdaten wie Rechnungen, Transaktionen und Hauptbuch-Einträge lesen. Der Zugriff ist schreibgeschützt.",
  "marketplace.plugin.pennylane.app":
    "Rechnungen, Transaktionen und Hauptbuch lesen, über den MCP-Server von Pennylane mit Anmeldung im Browser.",
  "marketplace.plugin.pennylane.prompt.unpaid": "Liste die überfälligen Kundenrechnungen auf.",
  "marketplace.plugin.pennylane.prompt.expenses":
    "Fasse die Lieferantenausgaben des letzten Quartals nach Kategorie zusammen.",
  "marketplace.plugin.pennylane.prompt.revenue":
    "Wie hat sich der Umsatz dieses Monats im Vergleich zum selben Monat im Vorjahr entwickelt?",
  "marketplace.plugin.picsart.tagline": "KI-Tools für Bild, Video und Audio",
  "marketplace.plugin.picsart.description":
    "Mit Picsart können Agenten Bilder, Videos und Audio mit KI-Tools wie Hintergrundentfernung und Hochskalierung erzeugen und bearbeiten. Einige Tools verbrauchen Picsart-Guthaben.",
  "marketplace.plugin.picsart.app":
    "Erzeugung und Bearbeitung von Bildern, Videos und Audio, über den MCP-Server von Picsart mit Anmeldung im Browser.",
  "marketplace.plugin.picsart.prompt.removeBg": "Entferne den Hintergrund dieses Produktfotos.",
  "marketplace.plugin.picsart.prompt.upscale": "Skaliere dieses Bild auf die doppelte Größe hoch.",
  "marketplace.plugin.picsart.prompt.generate": "Erzeuge ein Bannerbild für die Eröffnung eines Cafés.",
  "marketplace.plugin.pipedrive.tagline": "Vertriebs-CRM mit Deals und Kontakten",
  "marketplace.plugin.pipedrive.description":
    "Mit Pipedrive können Agenten Deals, Kontakte und Aktivitäten suchen und lesen und Datensätze im CRM der Person erstellen und aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen Pipedrive-Konto an.",
  "marketplace.plugin.pipedrive.app":
    "Verwaltung von Deals, Kontakten und Aktivitäten, über den MCP-Server von Pipedrive mit Anmeldung im Browser.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "Fasse meine offenen Deals nach Phase und Wert zusammen.",
  "marketplace.plugin.pipedrive.prompt.stale": "Welche Deals hatten in den letzten zwei Wochen keine Aktivität?",
  "marketplace.plugin.pipedrive.prompt.activity":
    "Füge für den Acme-Deal nächsten Montag eine Nachfass-Anruf-Aktivität hinzu.",
  "marketplace.plugin.planetscale.tagline": "Datenbanken, Branches und Query-Einblicke",
  "marketplace.plugin.planetscale.description":
    "Mit PlanetScale können Agenten Datenbanken und Branches auflisten, Schemas und Query-Einblicke lesen und Abfragen ausführen, soweit der Organisations-Admin es erlaubt. Jede Person meldet sich im Browser bei ihrem eigenen PlanetScale-Konto an.",
  "marketplace.plugin.planetscale.app":
    "Zugriff auf Datenbanken, Branches, Schemas und Query-Einblicke, über den MCP-Server von PlanetScale mit Anmeldung im Browser.",
  "marketplace.plugin.planetscale.prompt.databases": "Liste meine Datenbanken und ihre Branches auf.",
  "marketplace.plugin.planetscale.prompt.slowQueries":
    "Welche Abfragen waren diese Woche auf dem Branch main am langsamsten?",
  "marketplace.plugin.planetscale.prompt.schema": "Zeig mir das Schema der Tabelle users auf dem Branch main.",
  "marketplace.plugin.planningcenter.tagline": "Kirchengemeinde: Personen, Gottesdienste und Gruppen",
  "marketplace.plugin.planningcenter.description":
    "Mit Planning Center können Agenten Personen, Gottesdienstpläne, Gruppen, Anmeldungen, Check-ins, Kalender und Spendendaten in der Organisation der Person lesen. Jede Person meldet sich im Browser bei ihrem eigenen Planning-Center-Konto an.",
  "marketplace.plugin.planningcenter.app":
    "Personen, Gottesdienste, Gruppen und Spendendaten, über den MCP-Server von Planning Center mit Anmeldung im Browser.",
  "marketplace.plugin.planningcenter.prompt.sunday":
    "Wer ist diesen Sonntag zum Dienst eingeteilt, und wer hat noch nicht zugesagt?",
  "marketplace.plugin.planningcenter.prompt.checkins":
    "Wie hat sich die Check-in-Teilnahme in den letzten zwei Monaten verändert?",
  "marketplace.plugin.planningcenter.prompt.groups": "Liste die Gruppen auf, die sich an Wochentagabenden treffen.",
  "marketplace.plugin.plaud.tagline": "Aufnahmen, Transkripte und Zusammenfassungen",
  "marketplace.plugin.plaud.description":
    "Mit Plaud können Agenten Aufnahmen durchsuchen und Transkripte und KI-Zusammenfassungen aus dem Plaud-Konto der Person lesen. Jede Person meldet sich im Browser bei ihrem eigenen Plaud-Konto an.",
  "marketplace.plugin.plaud.app":
    "Aufnahmesuche, Transkripte und Zusammenfassungen, über den MCP-Server von Plaud mit Anmeldung im Browser.",
  "marketplace.plugin.plaud.prompt.latest": "Fasse meine neueste Aufnahme zusammen.",
  "marketplace.plugin.plaud.prompt.search": "Finde Aufnahmen dieser Woche, in denen das Budget erwähnt wird.",
  "marketplace.plugin.plaud.prompt.notes":
    "Entwirf aus der gestrigen Aufnahme Meeting-Notizen mit Entscheidungen und Aufgaben.",
  "marketplace.plugin.postman.tagline": "API-Collections und Workspaces",
  "marketplace.plugin.postman.description":
    "Mit Postman können Agenten Workspaces, Collections, Umgebungen und API-Spezifikationen im Postman-Konto der Person lesen und aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen Postman-Konto an.",
  "marketplace.plugin.postman.app":
    "Zugriff auf Workspaces, Collections, Umgebungen und Spezifikationen, über den MCP-Server von Postman mit Anmeldung im Browser.",
  "marketplace.plugin.postman.prompt.collections": "Liste die Collections in meinem Team-Workspace auf.",
  "marketplace.plugin.postman.prompt.document":
    "Schreibe eine Dokumentation für die Requests in meiner Collection Payments API.",
  "marketplace.plugin.profound.tagline": "Analysen zur Sichtbarkeit in der KI-Suche",
  "marketplace.plugin.profound.description":
    "Mit Profound können Agenten lesen, wie eine Marke in KI-Antwortmaschinen erscheint, einschließlich Sichtbarkeit, Quellenangaben und Prompt-Daten. Jede Person meldet sich im Browser bei ihrem eigenen Profound-Konto an.",
  "marketplace.plugin.profound.app":
    "Berichte zu Sichtbarkeit, Quellenangaben und Prompts, über den MCP-Server von Profound mit Anmeldung im Browser.",
  "marketplace.plugin.profound.prompt.visibility":
    "Wie hat sich die Sichtbarkeit unserer Marke in KI-Antworten diesen Monat verändert?",
  "marketplace.plugin.profound.prompt.citations":
    "Welche Domains werden in Antworten zu unserer Kategorie am häufigsten zitiert?",
  "marketplace.plugin.profound.prompt.competitors":
    "Vergleiche unsere Sichtbarkeit mit der unserer drei wichtigsten Konkurrenten.",
  "marketplace.plugin.public.tagline": "Brokerage-Konten und Handel",
  "marketplace.plugin.public.description":
    "Mit Public können Agenten Konten, Portfolio, Orderverlauf und Marktkurse eines Public-Kunden lesen und Orders in der Vorschau anzeigen und aufgeben. Jede Person meldet sich im Browser bei ihrem eigenen Public-Konto an, und eine darüber aufgegebene Order ist eine echte Order mit echtem Geld.",
  "marketplace.plugin.public.app":
    "Konten, Portfolio, Marktdaten und Orders, über den MCP-Server von Public mit Anmeldung im Browser.",
  "marketplace.plugin.public.prompt.portfolio":
    "Fasse mein Public-Portfolio zusammen und wie es sich heute bewegt hat.",
  "marketplace.plugin.public.prompt.quotes": "Wie lauten die aktuellen Kurse von AAPL und MSFT?",
  "marketplace.plugin.public.prompt.orders": "Welche meiner Orders wurden diese Woche ausgeführt?",
  "marketplace.plugin.pylon.tagline": "Kunden-Support-Tickets",
  "marketplace.plugin.pylon.description":
    "Mit Pylon können Agenten Support-Tickets, Konten und Kontakte im Pylon-Workspace der angemeldeten Person nachschlagen und aktualisieren. Ein Pylon-Admin muss zuerst den MCP-Zugriff für den Workspace einschalten.",
  "marketplace.plugin.pylon.app":
    "Support-Tickets, Konten und Kontakte, über den MCP-Server von Pylon mit Anmeldung im Browser.",
  "marketplace.plugin.pylon.prompt.waiting": "Welche Tickets mit hoher Priorität warten noch auf unsere Antwort?",
  "marketplace.plugin.pylon.prompt.accountIssues": "Fasse die offenen Tickets des Acme-Kontos zusammen.",
  "marketplace.plugin.pylon.prompt.draftReply": "Entwirf eine Antwort auf das neueste Ticket zu Login-Fehlern.",
  "marketplace.plugin.qonto.tagline": "Geschäftskonto und Karten",
  "marketplace.plugin.qonto.description":
    "Mit Qonto können Agenten Geschäftskonten, Kontostände, Karten und Transaktionen lesen und im Rahmen der Berechtigungen der angemeldeten Person mit Qonto-Daten arbeiten. Jede Person meldet sich im Browser bei ihrem eigenen Qonto-Konto an.",
  "marketplace.plugin.qonto.app":
    "Konten, Karten und Transaktionen, über den MCP-Server von Qonto mit Anmeldung im Browser.",
  "marketplace.plugin.qonto.prompt.balances": "Wie hoch ist der Kontostand jedes meiner Qonto-Konten?",
  "marketplace.plugin.qonto.prompt.missingReceipts": "Liste die Kartentransaktionen des letzten Monats ohne Beleg auf.",
  "marketplace.plugin.qonto.prompt.spendCategories": "Fasse unsere Ausgaben dieses Quartals nach Kategorie zusammen.",
  "marketplace.plugin.quo.tagline": "Geschäftstelefon und Textnachrichten",
  "marketplace.plugin.quo.description":
    "Mit Quo (früher OpenPhone) können Agenten Anrufe, Textnachrichten, Anruftranskripte und Kontakte im Quo-Workspace der angemeldeten Person lesen und Nachrichten senden. Jede Person meldet sich im Browser bei ihrem eigenen Quo-Konto an.",
  "marketplace.plugin.quo.app":
    "Anrufe, Nachrichten, Transkripte und Kontakte, über den MCP-Server von Quo mit Anmeldung im Browser.",
  "marketplace.plugin.quo.prompt.missedCalls": "Fasse die Anrufe zusammen, die ich gestern verpasst habe.",
  "marketplace.plugin.quo.prompt.lastCall": "Was hat der Kunde in meinem letzten Gespräch mit Jordan gesagt?",
  "marketplace.plugin.quo.prompt.draftText": "Entwirf eine Textantwort auf die neueste ungelesene Nachricht.",
  "marketplace.plugin.raindrop.tagline": "Lesezeichen und Markierungen",
  "marketplace.plugin.raindrop.description":
    "Mit Raindrop.io können Agenten die Lesezeichen, Sammlungen, Tags und Markierungen der angemeldeten Person durchsuchen, speichern und organisieren. Der MCP-Server ist in der Beta und braucht einen Raindrop.io-Pro-Tarif.",
  "marketplace.plugin.raindrop.app":
    "Lesezeichen, Sammlungen, Tags und Markierungen, über den MCP-Server von Raindrop.io mit Anmeldung im Browser.",
  "marketplace.plugin.raindrop.prompt.findSaved": "Finde meine gespeicherten Artikel zur TypeScript-Performance.",
  "marketplace.plugin.raindrop.prompt.untagged": "Welche Lesezeichen in meiner Sammlung Unsorted haben keine Tags?",
  "marketplace.plugin.raindrop.prompt.highlights":
    "Fasse die Markierungen zusammen, die ich diesen Monat gespeichert habe.",
  "marketplace.plugin.ramp.tagline": "Ausgaben, Karten und Rechnungen",
  "marketplace.plugin.ramp.description":
    "Mit Ramp können Agenten als angemeldete Person mit Ausgabendaten wie Transaktionen, Karten und Rechnungen arbeiten, im Rahmen der Berechtigungen dieser Person. Bei der Anmeldung wählt die Person vollen oder schreibgeschützten Zugriff.",
  "marketplace.plugin.ramp.app":
    "Transaktionen, Karten und Rechnungen, über den MCP-Server von Ramp mit Anmeldung im Browser.",
  "marketplace.plugin.ramp.prompt.missingReceipts":
    "Bei welchen meiner Kartentransaktionen dieses Monats fehlen Belege?",
  "marketplace.plugin.ramp.prompt.departmentSpend":
    "Fasse die Firmenkartenausgaben des letzten Quartals nach Abteilung zusammen.",
  "marketplace.plugin.ramp.prompt.bills": "Welche Rechnungen sind in den nächsten zwei Wochen fällig?",
  "marketplace.plugin.readai.tagline": "Meeting-Berichte und Transkripte",
  "marketplace.plugin.readai.description":
    "Mit Read AI können Agenten die Meeting-Berichte, Zusammenfassungen, Transkripte und Aufgaben der angemeldeten Person durchsuchen und lesen. Jede Person meldet sich im Browser bei ihrem eigenen Read-AI-Konto an.",
  "marketplace.plugin.readai.app":
    "Meeting-Berichte, Transkripte und Aufgaben, über den MCP-Server von Read AI mit Anmeldung im Browser.",
  "marketplace.plugin.readai.prompt.yesterday": "Fasse meine Meetings von gestern zusammen.",
  "marketplace.plugin.readai.prompt.actionItems": "Welche Aufgaben wurden mir diese Woche zugewiesen?",
  "marketplace.plugin.readai.prompt.decision": "Was haben wir im letzten Produkt-Sync zum Launch-Termin entschieden?",
  "marketplace.plugin.readwise.tagline": "Markierungen und gespeicherte Lektüre",
  "marketplace.plugin.readwise.description":
    "Mit Readwise können Agenten die Markierungen der angemeldeten Person durchsuchen und die in Readwise Reader gespeicherten Dokumente lesen. Jede Person meldet sich im Browser bei ihrem eigenen Readwise-Konto an.",
  "marketplace.plugin.readwise.app":
    "Markierungen und Reader-Dokumente, über den MCP-Server von Readwise mit Anmeldung im Browser.",
  "marketplace.plugin.readwise.prompt.topicHighlights": "Finde meine Markierungen zum Thema Gewohnheitsbildung.",
  "marketplace.plugin.readwise.prompt.unread":
    "Was habe ich diese Woche in Reader gespeichert, das ich noch nicht gelesen habe?",
  "marketplace.plugin.readwise.prompt.bookSummary":
    "Fasse die Markierungen aus dem letzten Buch zusammen, das ich beendet habe.",
  "marketplace.plugin.refero.tagline": "Referenzen für UI-Design",
  "marketplace.plugin.refero.description":
    "Mit Refero können Agenten eine Bibliothek von Screens, Abläufen und Stilen aus echten Apps und Websites als Design-Referenz durchsuchen. Es braucht ein Refero-Pro-Abonnement.",
  "marketplace.plugin.refero.app":
    "Suche nach Design-Referenzen, über den MCP-Server von Refero mit Anmeldung im Browser.",
  "marketplace.plugin.refero.prompt.onboarding": "Finde Onboarding-Screens von Fintech-Apps.",
  "marketplace.plugin.refero.prompt.pricing": "Zeig mir Preisseiten mit einem Umschalter für monatlich und jährlich.",
  "marketplace.plugin.refero.prompt.emptyStates": "Finde Designs für leere Zustände eines Aufgabenmanagers.",
  "marketplace.plugin.restream.tagline": "Livestreams und Aufnahmen",
  "marketplace.plugin.restream.description":
    "Mit Restream können Agenten Streaming-Events, Ziele, Aufnahmen, Clips und Stream-Analysen im Konto der angemeldeten Person lesen und verwalten. Jede Person meldet sich im Browser bei ihrem eigenen Restream-Konto an.",
  "marketplace.plugin.restream.app":
    "Events, Ziele, Aufnahmen und Analysen, über den MCP-Server von Restream mit Anmeldung im Browser.",
  "marketplace.plugin.restream.prompt.upcoming": "Liste meine anstehenden geplanten Streams auf.",
  "marketplace.plugin.restream.prompt.viewers":
    "Welche meiner Ziele hatten bei meinem letzten Stream die meisten Zuschauer?",
  "marketplace.plugin.restream.prompt.recordings": "Finde die Aufnahmen meiner Streams von letzter Woche.",
  "marketplace.plugin.riverside.tagline": "Aufnahmen, Clips und Transkripte",
  "marketplace.plugin.riverside.description":
    "Mit Riverside können Agenten Aufnahme-Transkripte durchsuchen, Clips erstellen und Aufnahmen in den Studios der angemeldeten Person bearbeiten. Es braucht einen Riverside-Grow-Tarif oder höher.",
  "marketplace.plugin.riverside.app":
    "Aufnahmen, Clips und Transkripte, über den MCP-Server von Riverside mit Anmeldung im Browser.",
  "marketplace.plugin.riverside.prompt.findTopic":
    "Finde heraus, wo mein Gast in der Folge der letzten Woche über Preise gesprochen hat.",
  "marketplace.plugin.riverside.prompt.clipIdeas": "Schlage drei kurze Clips aus meiner neuesten Aufnahme vor.",
  "marketplace.plugin.riverside.prompt.transcriptSummary": "Fasse das Transkript meiner letzten Aufnahme zusammen.",
  "marketplace.plugin.roam.tagline": "Graph-Notizen und Seiten",
  "marketplace.plugin.roam.description":
    "Mit Roam Research können Agenten Blöcke und Seiten in den Roam-Graphen der angemeldeten Person suchen, lesen und hinzufügen. Jede Person meldet sich im Browser bei ihrem eigenen Roam-Konto an.",
  "marketplace.plugin.roam.app":
    "Graph-Suche, Seiten und Blöcke, über den MCP-Server von Roam Research mit Anmeldung im Browser.",
  "marketplace.plugin.roam.prompt.dailyNotes": "Was habe ich diese Woche in meine Daily Notes geschrieben?",
  "marketplace.plugin.roam.prompt.backlinks": "Finde alle Blöcke, die auf [[Project Atlas]] verlinken.",
  "marketplace.plugin.roam.prompt.addNotes":
    "Füge meiner Tagesseite einen Block mit den heutigen Meeting-Notizen hinzu.",
  "marketplace.plugin.runpod.tagline": "GPU-Pods und Serverless",
  "marketplace.plugin.runpod.description":
    "Mit Runpod können Agenten Pods, Serverless-Endpunkte, Vorlagen und Netzwerk-Volumes im Konto der angemeldeten Person auflisten und verwalten. Pods und Endpunkte, die ein Agent erstellt, verbrauchen Kontoguthaben.",
  "marketplace.plugin.runpod.app":
    "Pods, Serverless-Endpunkte, Vorlagen und Volumes, über den MCP-Server von Runpod mit Anmeldung im Browser.",
  "marketplace.plugin.runpod.prompt.runningPods": "Liste meine laufenden Pods und ihre GPU-Typen auf.",
  "marketplace.plugin.runpod.prompt.volumes": "Welche Netzwerk-Volumes habe ich, und in welchen Rechenzentren?",
  "marketplace.plugin.runpod.prompt.templates": "Zeig mir die Vorlagen, die ich erstellt habe.",
  "marketplace.plugin.runway.tagline": "KI-Erzeugung von Bildern und Videos",
  "marketplace.plugin.runway.description":
    "Mit Runway können Agenten Bilder und Videos mit Runway-Modellen im Konto der angemeldeten Person erzeugen. Jede Erzeugung verbraucht Kontoguthaben.",
  "marketplace.plugin.runway.app":
    "Erzeugung von Bildern und Videos, über den MCP-Server von Runway mit Anmeldung im Browser.",
  "marketplace.plugin.runway.prompt.productImage":
    "Erzeuge ein quadratisches Produktbild einer Keramiktasse auf einem Holztisch.",
  "marketplace.plugin.runway.prompt.shortVideo": "Mach ein 5-Sekunden-Video von einem Papierboot im Regen.",
  "marketplace.plugin.runway.prompt.imageToVideo":
    "Verwandle dieses Bild in ein kurzes Video mit einem langsamen Kameraschwenk.",
  "marketplace.plugin.ryze.tagline": "Analysen zu Werbekampagnen",
  "marketplace.plugin.ryze.description":
    "Mit Ryze AI können Agenten die Leistung von Google-Ads- und Meta-Ads-Kampagnen in den Werbekonten lesen und analysieren, die die angemeldete Person mit Ryze AI verbindet.",
  "marketplace.plugin.ryze.app":
    "Analysen zu Google Ads und Meta Ads, über den MCP-Server von Ryze AI mit Anmeldung im Browser.",
  "marketplace.plugin.ryze.prompt.costPerConversion":
    "Welche Google-Ads-Kampagnen hatten letzte Woche die höchsten Kosten pro Conversion?",
  "marketplace.plugin.ryze.prompt.metaRoas": "Vergleiche Ausgaben und ROAS bei Meta Ads für die letzten 30 Tage.",
  "marketplace.plugin.ryze.prompt.lowPerformers":
    "Welche Anzeigengruppen laufen so schlecht, dass ich sie prüfen sollte?",
  "marketplace.plugin.salesloft.tagline": "Vertriebspipeline und Cadences",
  "marketplace.plugin.salesloft.description":
    "Mit Salesloft können Agenten Personen, Konten, Cadences, Anrufe und Deals im Salesloft-Workspace der angemeldeten Person lesen. Jede Person meldet sich im Browser bei ihrem eigenen Salesloft-Konto an.",
  "marketplace.plugin.salesloft.app":
    "Personen, Konten, Cadences, Anrufe und Deals, über den MCP-Server von Salesloft mit Anmeldung im Browser.",
  "marketplace.plugin.salesloft.prompt.staleDeals": "Welche meiner Deals hatten seit zwei Wochen keine Aktivität?",
  "marketplace.plugin.salesloft.prompt.callSummary": "Fasse mein letztes Gespräch mit dem Acme-Konto zusammen.",
  "marketplace.plugin.salesloft.prompt.replies": "Welche Personen in meinen Cadences haben diese Woche geantwortet?",
  "marketplace.plugin.sanity.tagline": "Inhaltsabfragen und Dokumente",
  "marketplace.plugin.sanity.description":
    "Mit Sanity können Agenten GROQ-Abfragen ausführen, Dokumente lesen und bearbeiten und die Sanity-Dokumentation in den Projekten der angemeldeten Person durchsuchen. Jede Person meldet sich im Browser bei ihrem eigenen Sanity-Konto an.",
  "marketplace.plugin.sanity.app":
    "GROQ-Abfragen, Dokumente und Dokumentationssuche, über den MCP-Server von Sanity mit Anmeldung im Browser.",
  "marketplace.plugin.sanity.prompt.recentPosts":
    "Liste die Blogbeiträge auf, die diesen Monat in meinem Produktions-Dataset veröffentlicht wurden.",
  "marketplace.plugin.sanity.prompt.groq": "Schreibe eine GROQ-Abfrage für alle Produkte ohne Bild.",
  "marketplace.plugin.sanity.prompt.draftDoc":
    'Entwirf ein neues Artikeldokument mit dem Titel "Spring release notes".',
  "marketplace.plugin.scrapecreators.tagline": "Öffentliche Social-Media-Daten",
  "marketplace.plugin.scrapecreators.description":
    "Mit Scrape Creators können Agenten öffentliche Profile, Beiträge und Kommentare von Social-Media-Plattformen wie TikTok, Instagram und YouTube lesen. Bei der Anmeldung gibt die Person im Browser einen Scrape-Creators-API-Schlüssel ein, und jede Anfrage verbraucht Kontoguthaben.",
  "marketplace.plugin.scrapecreators.app":
    "Öffentliche Social-Media-Profile und Beiträge, über den MCP-Server von Scrape Creators mit Anmeldung im Browser.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts": "Hol die neuesten 10 Beiträge des Instagram-Kontos @nasa.",
  "marketplace.plugin.scrapecreators.prompt.followers": "Vergleiche die TikTok-Followerzahlen von @nike und @adidas.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos":
    "Fasse die neuesten Videos auf dem YouTube-Kanal MKBHD zusammen.",
  "marketplace.plugin.searchatlas.tagline": "SEO-, Content- und Werbedaten",
  "marketplace.plugin.searchatlas.description":
    "Mit Search Atlas können Agenten SEO-, Site-Audit-, Content- und PPC-Daten im Search-Atlas-Konto der angemeldeten Person lesen.",
  "marketplace.plugin.searchatlas.app":
    "SEO-, Site-Audit-, Content- und PPC-Daten, über den MCP-Server von Search Atlas mit Anmeldung im Browser.",
  "marketplace.plugin.searchatlas.prompt.lostRank":
    "Bei welchen Keywords meiner Website ist das Ranking diese Woche gefallen?",
  "marketplace.plugin.searchatlas.prompt.audit":
    "Fasse die wichtigsten Probleme aus meinem neuesten Site-Audit zusammen.",
  "marketplace.plugin.searchatlas.prompt.outline": "Entwirf eine Gliederung für einen Blogbeitrag über lokales SEO.",
  "marketplace.plugin.semrush.tagline": "SEO- und Traffic-Daten",
  "marketplace.plugin.semrush.description":
    "Mit Semrush können Agenten Keyword-, Domain-, Backlink- und Traffic-Daten mit dem Semrush-Konto der angemeldeten Person lesen. Anfragen verbrauchen die API-Einheiten dieses Kontos.",
  "marketplace.plugin.semrush.app":
    "Keyword-, Domain-, Backlink- und Traffic-Daten, über den MCP-Server von Semrush mit Anmeldung im Browser.",
  "marketplace.plugin.semrush.prompt.competitors":
    "Welche Domains konkurrieren mit notion.so in der organischen Suche?",
  "marketplace.plugin.semrush.prompt.longTail": "Finde Long-Tail-Keywords zu Laufschuhen mit geringer Schwierigkeit.",
  "marketplace.plugin.semrush.prompt.backlinks": "Vergleiche die Backlink-Profile von asana.com und monday.com.",
  "marketplace.plugin.seranking.tagline": "SEO-Daten und Site-Audits",
  "marketplace.plugin.seranking.description":
    "Mit SE Ranking können Agenten Keyword-, Backlink-, Wettbewerbs- und Site-Audit-Daten mit dem SE-Ranking-Konto der angemeldeten Person lesen.",
  "marketplace.plugin.seranking.app":
    "Keyword-, Backlink-, Wettbewerbs- und Audit-Daten, über den MCP-Server von SE Ranking mit Anmeldung im Browser.",
  "marketplace.plugin.seranking.prompt.rankings": "Wie haben sich meine beobachteten Keywords diese Woche bewegt?",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "Für welche Keywords rankt mein wichtigster Konkurrent, für die ich nicht ranke?",
  "marketplace.plugin.seranking.prompt.auditErrors":
    "Liste die schwerwiegendsten Fehler aus meinem neuesten Site-Audit auf.",
  "marketplace.plugin.servicem8.tagline": "Aufträge im Außendienst",
  "marketplace.plugin.servicem8.description":
    "Mit ServiceM8 können Agenten Aufträge, Kunden, Angebote und Termine im ServiceM8-Konto der angemeldeten Person nachschlagen und aktualisieren.",
  "marketplace.plugin.servicem8.app":
    "Aufträge, Kunden, Angebote und Terminplanung, über den MCP-Server von ServiceM8 mit Anmeldung im Browser.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "Welche Aufträge sind für morgen geplant?",
  "marketplace.plugin.servicem8.prompt.openQuotes":
    "Liste die diesen Monat gesendeten Angebote auf, die noch nicht angenommen wurden.",
  "marketplace.plugin.servicem8.prompt.jobNote":
    "Entwirf eine Auftragsnotiz für die Sanitärreparatur in der 12 King Street.",
  "marketplace.plugin.smartlead.tagline": "Cold-E-Mail-Kampagnen",
  "marketplace.plugin.smartlead.description":
    "Mit Smartlead können Agenten E-Mail-Kampagnen, Leads und Versandkonten lesen und verwalten sowie Kampagnenstatistiken und Zustellbarkeit prüfen, im Smartlead-Konto der angemeldeten Person.",
  "marketplace.plugin.smartlead.app":
    "Kampagnen, Leads und Zustellbarkeit, über den MCP-Server von Smartlead mit Anmeldung im Browser.",
  "marketplace.plugin.smartlead.prompt.replyRates": "Welche Kampagnen hatten letzte Woche die höchste Antwortrate?",
  "marketplace.plugin.smartlead.prompt.warmup": "Bei welchen meiner E-Mail-Konten gibt es Warmup-Probleme?",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "Entwirf eine dreistufige Nachfass-Sequenz für eine neue Kampagne, aber starte sie nicht.",
  "marketplace.plugin.snaptrade.tagline": "Portfoliodaten von Brokern",
  "marketplace.plugin.snaptrade.description":
    "Mit SnapTrade können Agenten Kontostände, Positionen, Orders und Kontoaktivität aus den Brokerage-Konten lesen, die die angemeldete Person mit SnapTrade verbindet. Dieser Server ist schreibgeschützt und kann keine Trades ausführen.",
  "marketplace.plugin.snaptrade.app":
    "Kontostände, Positionen, Orders und Aktivität, über den MCP-Server von SnapTrade mit Anmeldung im Browser.",
  "marketplace.plugin.snaptrade.prompt.positions":
    "Fasse meine Positionen über alle meine verbundenen Brokerage-Konten zusammen.",
  "marketplace.plugin.snaptrade.prompt.balances": "Wie viel Bargeld liegt auf jedem meiner Brokerage-Konten?",
  "marketplace.plugin.snaptrade.prompt.activity": "Welche Dividenden habe ich letzten Monat erhalten?",
  "marketplace.plugin.sonarqube.tagline": "Codequalität und Sicherheitsprobleme",
  "marketplace.plugin.sonarqube.description":
    "Mit SonarQube Cloud können Agenten Issues, Security Hotspots, den Status des Quality Gates und Metriken für Projekte in den Organisationen der angemeldeten Person lesen. Diese Adresse gilt für die EU-Region von SonarQube Cloud.",
  "marketplace.plugin.sonarqube.app":
    "Issues, Security Hotspots und Quality Gates, über den MCP-Server von SonarQube Cloud mit Anmeldung im Browser.",
  "marketplace.plugin.sonarqube.prompt.qualityGate":
    "Hat das Quality Gate auf dem Branch main meines Projekts bestanden?",
  "marketplace.plugin.sonarqube.prompt.criticalIssues":
    "Liste die kritischen Issues in meinem Projekt auf, die noch offen sind.",
  "marketplace.plugin.sonarqube.prompt.hotspot":
    "Erkläre den neuesten Security Hotspot in meinem Projekt und schlage eine Lösung vor.",
  "marketplace.plugin.spacefast.tagline": "Seiten als Spaces veröffentlichen",
  "marketplace.plugin.spacefast.description":
    "Mit Spacefast können Agenten Websites, Berichte und Dashboards als Spaces veröffentlichen sowie die Spaces der angemeldeten Person auflisten und aktualisieren.",
  "marketplace.plugin.spacefast.app":
    "Spaces veröffentlichen und aktualisieren, über den MCP-Server von Spacefast mit Anmeldung im Browser.",
  "marketplace.plugin.spacefast.prompt.publishReport": "Veröffentliche diesen Bericht als Space.",
  "marketplace.plugin.spacefast.prompt.listSpaces": "Liste meine Spaces auf und wann sie zuletzt aktualisiert wurden.",
  "marketplace.plugin.spacefast.prompt.bakerySite":
    "Mach eine einseitige Website für meine Bäckerei und veröffentliche sie als Space.",
  "marketplace.plugin.speko.tagline": "KI-Sprachagenten",
  "marketplace.plugin.speko.description":
    "Mit Speko können Agenten KI-Sprachagenten erstellen und verwalten und deren Anrufe, Sitzungen, Wissensdatenbanken und Auswertungen lesen, im Speko-Konto der angemeldeten Person.",
  "marketplace.plugin.speko.app":
    "Sprachagenten, Anrufe und Wissensdatenbanken, über den MCP-Server von Speko mit Anmeldung im Browser.",
  "marketplace.plugin.speko.prompt.listAgents": "Liste meine Sprachagenten und ihre Telefonnummern auf.",
  "marketplace.plugin.speko.prompt.todayCalls":
    "Fasse die Anrufe zusammen, die mein Support-Agent heute bearbeitet hat.",
  "marketplace.plugin.speko.prompt.draftPrompt":
    "Entwirf einen System-Prompt für einen Sprachagenten, der Zahnarzttermine bucht.",
  "marketplace.plugin.square.tagline": "Zahlungen, Bestellungen und Katalog",
  "marketplace.plugin.square.description":
    "Mit Square können Agenten Zahlungen, Bestellungen, Katalogartikel, Kunden und Bestand im Square-Konto der angemeldeten Verkäuferperson lesen und verwalten.",
  "marketplace.plugin.square.app":
    "Zahlungen, Bestellungen, Katalog und Kunden, über den MCP-Server von Square mit Anmeldung im Browser.",
  "marketplace.plugin.square.prompt.sales": "Wie hoch waren meine Gesamtumsätze gestern?",
  "marketplace.plugin.square.prompt.lowStock": "Welche Katalogartikel haben einen niedrigen Bestand?",
  "marketplace.plugin.square.prompt.regulars": "Welche Kunden waren diesen Monat mehr als fünfmal da?",
  "marketplace.plugin.statsig.tagline": "Feature-Gates und Experimente",
  "marketplace.plugin.statsig.description":
    "Mit Statsig können Agenten Feature-Gates, dynamische Konfigurationen, Experimente und Metriken in einem Statsig-Projekt nachschlagen und Änderungen entwerfen, für die die Review-Regeln des Projekts weiterhin gelten. Jede Person meldet sich im Browser bei ihrem eigenen Statsig-Konto an.",
  "marketplace.plugin.statsig.app":
    "Nachschlagen und Bearbeiten von Feature-Gates, Experimenten und Metriken, über den MCP-Server von Statsig mit Anmeldung im Browser.",
  "marketplace.plugin.statsig.prompt.staleGates":
    "Welche Feature-Gates sind seit mehr als einem Monat vollständig ausgerollt und können aufgeräumt werden?",
  "marketplace.plugin.statsig.prompt.experimentResults":
    "Fasse die bisherigen Ergebnisse des Checkout-Experiments zusammen.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "Entwirf ein neues Feature-Gate für die Beta-Suchseite, das nur interne Nutzer anspricht.",
  "marketplace.plugin.sunsama.tagline": "Tagesplanung und Aufgaben",
  "marketplace.plugin.sunsama.description":
    "Mit Sunsama können Agenten den Tagesplan lesen, Aufgaben und Unteraufgaben erstellen und aktualisieren und sie in Kanälen organisieren. Jede Person meldet sich im Browser bei ihrem eigenen Sunsama-Konto an.",
  "marketplace.plugin.sunsama.app":
    "Verwaltung von Tagesplan, Aufgaben und Unteraufgaben, über den MCP-Server von Sunsama mit Anmeldung im Browser.",
  "marketplace.plugin.sunsama.prompt.today": "Was steht heute auf meinem Plan, und wie viel Zeit ist eingeplant?",
  "marketplace.plugin.sunsama.prompt.backlog": "Welche Aufgaben in meinem Backlog haben keine Zeitschätzung?",
  "marketplace.plugin.sunsama.prompt.addTask":
    "Füge eine Aufgabe für morgen hinzu, das Quartalsbudget zu prüfen, mit 30 Minuten Schätzung.",
  "marketplace.plugin.superhuman.tagline": "E-Mail und Kalender",
  "marketplace.plugin.superhuman.description":
    "Mit Superhuman Mail können Agenten den Posteingang durchsuchen, Threads lesen, Antworten entwerfen und Kalendertermine im angemeldeten Superhuman-Konto nachschlagen. Entwürfe erscheinen in Superhuman Mail zur Prüfung durch die Person.",
  "marketplace.plugin.superhuman.app":
    "Posteingangssuche, Threads lesen, Antwortentwürfe und Kalendersuche, über den MCP-Server von Superhuman mit Anmeldung im Browser.",
  "marketplace.plugin.superhuman.prompt.inboxSummary":
    "Fasse die ungelesenen E-Mails von heute Morgen zusammen, die eine Antwort brauchen.",
  "marketplace.plugin.superhuman.prompt.findThread":
    "Finde den neuesten Thread mit der Designagentur zum Launch-Termin.",
  "marketplace.plugin.superhuman.prompt.draftReply":
    "Entwirf eine Antwort an Anna, die ein Meeting am Donnerstagnachmittag vorschlägt.",
  "marketplace.plugin.superme.tagline": "Rat von erfahrenen Leuten",
  "marketplace.plugin.superme.description":
    "Mit SuperMe können Agenten Fragen an KI-Profile stellen, die Fachleute mit ihren eigenen Texten und ihrer Arbeit trainieren, und Antworten auf Basis ihrer Erfahrung bekommen. Jede Person meldet sich im Browser bei ihrem eigenen SuperMe-Konto an.",
  "marketplace.plugin.superme.app":
    "Fragen an die KI-Profile von Expertinnen und Experten, über den MCP-Server von SuperMe mit Anmeldung im Browser.",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "Frag Leute, die B2B-Startups geführt haben, wie sie ihre ersten Preise festgelegt haben.",
  "marketplace.plugin.superme.prompt.hiring":
    "Was sagen erfahrene Engineering-Manager dazu, den ersten Platform Engineer einzustellen?",
  "marketplace.plugin.superme.prompt.fundraise":
    "Finde Leute, die eine Seed-Runde aufgenommen haben, und fasse ihre Ratschläge zu Investor-Updates zusammen.",
  "marketplace.plugin.supermemory.tagline": "Gedächtnis über Unterhaltungen hinweg",
  "marketplace.plugin.supermemory.description":
    "Mit Supermemory können Agenten Fakten und Vorlieben speichern und später in anderen Unterhaltungen und Tools abrufen. Jede Person meldet sich im Browser bei ihrem eigenen Supermemory-Konto an.",
  "marketplace.plugin.supermemory.app":
    "Erinnerungen speichern und abrufen, über den MCP-Server von Supermemory mit Anmeldung im Browser.",
  "marketplace.plugin.supermemory.prompt.recall": "Was weißt du über meine Vorlieben bei Code-Reviews?",
  "marketplace.plugin.supermemory.prompt.save":
    "Merk dir, dass die Staging-Datenbank nächste Woche in die neue Region umzieht.",
  "marketplace.plugin.supermemory.prompt.project": "Was haben wir letzten Monat zum Onboarding-Projekt entschieden?",
  "marketplace.plugin.svelte.tagline": "Dokumentation zu Svelte und SvelteKit",
  "marketplace.plugin.svelte.description":
    "Svelte gibt Agenten die aktuelle Dokumentation zu Svelte 5 und SvelteKit, prüft Svelte-Komponenten auf Probleme und erstellt Playground-Links. Es braucht weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.svelte.app":
    "Svelte-Dokumentation, Komponentenprüfung und Playground-Links, über den Svelte-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.svelte.prompt.runes": "Wie migriere ich diese Komponente von Stores zu Runes?",
  "marketplace.plugin.svelte.prompt.autofix": "Prüfe diese Svelte-Komponente auf Probleme und schlage Lösungen vor.",
  "marketplace.plugin.svelte.prompt.load": "Wie lade ich in einer SvelteKit-Seite Daten auf dem Server?",
  "marketplace.plugin.syncro.tagline": "MSP-Tickets und Assets",
  "marketplace.plugin.syncro.description":
    "Mit Syncro können Agenten Tickets, Kunden, Assets und Rechnungen im Syncro-PSA- und RMM-Konto lesen und aktualisieren. Jede Person meldet sich im Browser bei ihrem eigenen Syncro-Konto an.",
  "marketplace.plugin.syncro.app":
    "Zugriff auf Tickets, Kunden, Assets und Rechnungen, über den MCP-Server von Syncro mit Anmeldung im Browser.",
  "marketplace.plugin.syncro.prompt.openTickets": "Welche offenen Tickets hatten seit drei Tagen kein Update?",
  "marketplace.plugin.syncro.prompt.customerAssets":
    "Liste die Assets des Kunden Acme Dental und ihren letzten Check-in auf.",
  "marketplace.plugin.syncro.prompt.ticketNote":
    "Entwirf eine Notiz zum Druckerticket, die die bisherigen Schritte zusammenfasst.",
  "marketplace.plugin.tableau.tagline": "Analysen in Tableau Cloud",
  "marketplace.plugin.tableau.description":
    "Mit Tableau können Agenten veröffentlichte Datenquellen finden, abfragen und Workbooks, Ansichten und Pulse-Metriken in Tableau Cloud mit den Berechtigungen der angemeldeten Person lesen. Jede Person meldet sich im Browser bei ihrer eigenen Tableau-Cloud-Site an.",
  "marketplace.plugin.tableau.app":
    "Datenquellen abfragen, Workbooks und Ansichten nachschlagen und Pulse-Metriken, über den MCP-Server von Tableau mit Anmeldung im Browser.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "Welche Region hatte letztes Quartal in der Datenquelle Superstore die höchsten Umsätze?",
  "marketplace.plugin.tableau.prompt.findDashboard":
    "Finde die Dashboards zur Kundenabwanderung und sag mir, wem sie gehören.",
  "marketplace.plugin.tableau.prompt.metricTrend":
    "Wie hat sich die Metrik der wöchentlich aktiven Nutzer im letzten Monat verändert?",
  "marketplace.plugin.tavily.tagline": "Websuche für Agenten",
  "marketplace.plugin.tavily.description":
    "Mit Tavily können Agenten das Web durchsuchen, den Inhalt von Seiten extrahieren und eine Website crawlen oder abbilden. Jede Person meldet sich im Browser bei ihrem eigenen Tavily-Konto an, und Suchen verbrauchen das Guthaben dieses Kontos.",
  "marketplace.plugin.tavily.app":
    "Websuche, Seitenextraktion und Website-Crawling, über den MCP-Server von Tavily mit Anmeldung im Browser.",
  "marketplace.plugin.tavily.prompt.news":
    "Suche nach den Nachrichten dieser Woche zur EU-KI-Regulierung und fasse sie mit Quellen zusammen.",
  "marketplace.plugin.tavily.prompt.extract": "Extrahiere die Preistabelle von der Preisseite des Anbieters.",
  "marketplace.plugin.tavily.prompt.siteMap":
    "Bilde die Dokumentationsseite ab und liste die Seiten zur Authentifizierung auf.",
  "marketplace.plugin.tessie.tagline": "Daten von Tesla-Fahrzeugen",
  "marketplace.plugin.tessie.description":
    "Mit Tessie können Agenten den Zustand der Tesla-Fahrzeuge der Person lesen, etwa Akku, Laden, Standort und Fahrverlauf, und Fahrzeugbefehle senden, die das Konto erlaubt. Jede Person verbindet sich mit einem Zugriffstoken aus ihrem eigenen Tessie-Konto. Das Token kann die Fahrzeuge steuern, gib es daher nur Agenten, denen du vertraust.",
  "marketplace.plugin.tessie.app":
    "Fahrzeugzustand, Fahrverlauf und Fahrzeugbefehle, über den MCP-Server von Tessie mit einem Zugriffstoken.",
  "marketplace.plugin.tessie.prompt.battery": "Wie hoch sind der Akkustand und die Reichweite meines Autos gerade?",
  "marketplace.plugin.tessie.prompt.drives":
    "Fasse meine Fahrten der letzten Woche mit Strecke und Energieverbrauch zusammen.",
  "marketplace.plugin.tessie.prompt.charging": "Wie viel habe ich diesen Monat zu Hause geladen?",
  "marketplace.plugin.tinyfish.tagline": "Websuche und Browsing",
  "marketplace.plugin.tinyfish.description":
    "Mit TinyFish können Agenten das Web durchsuchen, Seiten abrufen und Browser-Agenten ausführen, die Websites durchsuchen und Daten extrahieren. Jede Person meldet sich im Browser bei ihrem eigenen TinyFish-Konto an, und Browser- und Agentenläufe verbrauchen das Guthaben dieses Kontos.",
  "marketplace.plugin.tinyfish.app":
    "Websuche, Seitenabruf und Browser-Agenten, über den MCP-Server von TinyFish mit Anmeldung im Browser.",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "Vergleiche die angegebenen Preise für dieses Laptop-Modell auf drei Shop-Websites.",
  "marketplace.plugin.tinyfish.prompt.extractList":
    "Sammle die Namen und Daten der kommenden Events von dieser Konferenz-Website.",
  "marketplace.plugin.tinyfish.prompt.search":
    "Suche nach aktuellen Bewertungen zu Stehschreibtischen und fasse sie zusammen.",
  "marketplace.plugin.tradingview.tagline": "Marktdaten und Analysen",
  "marketplace.plugin.tradingview.description":
    "Mit TradingView können Agenten Marktdaten und Analysen für Symbole, etwa Kurse und technische Indikatoren, mit dem angemeldeten TradingView-Konto lesen. Es führt keine Trades aus.",
  "marketplace.plugin.tradingview.app":
    "Marktdaten und technische Analyse, über den MCP-Server von TradingView mit Anmeldung im Browser.",
  "marketplace.plugin.tradingview.prompt.symbolOverview":
    "Gib mir einen Überblick über die Kursentwicklung von AAPL im letzten Monat.",
  "marketplace.plugin.tradingview.prompt.indicators":
    "Was zeigen RSI und gleitende Durchschnitte für BTCUSD im Tageschart?",
  "marketplace.plugin.tradingview.prompt.compare":
    "Vergleiche die Entwicklung seit Jahresbeginn des S&P 500 und des Nasdaq 100.",
  "marketplace.plugin.transcriptapi.tagline": "YouTube-Transkripte",
  "marketplace.plugin.transcriptapi.description":
    "Mit TranscriptAPI können Agenten die Transkripte von YouTube-Videos abrufen und YouTube-Videos und -Kanäle durchsuchen. Jede Person meldet sich im Browser bei ihrem eigenen TranscriptAPI-Konto an, und Anfragen verbrauchen das Guthaben dieses Kontos.",
  "marketplace.plugin.transcriptapi.app":
    "YouTube-Transkripte und Videosuche, über den MCP-Server von TranscriptAPI mit Anmeldung im Browser.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "Hol das Transkript dieses YouTube-Videos und fasse die wichtigsten Punkte zusammen.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "Finde heraus, was der Sprecher in diesem Vortrag über Preise sagt, mit Zeitstempeln.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos":
    "Liste die neuesten Videos dieses Kanals und ihre Themen auf.",
  "marketplace.plugin.truthifi.tagline": "Einblicke in Anlagekonten",
  "marketplace.plugin.truthifi.description":
    "Mit Truthifi können Agenten die verknüpften Anlagekonten, Bestände, Gebühren und die Wertentwicklung der Person lesen. Der Zugriff ist schreibgeschützt, und jede Person meldet sich im Browser bei ihrem eigenen Truthifi-Konto an.",
  "marketplace.plugin.truthifi.app":
    "Schreibgeschützte Daten zu Anlagekonten, über den MCP-Server von Truthifi mit Anmeldung im Browser.",
  "marketplace.plugin.truthifi.prompt.allocation": "Wie sieht meine aktuelle Vermögensaufteilung über alle Konten aus?",
  "marketplace.plugin.truthifi.prompt.fees": "Welche meiner Fonds haben die höchsten Gebühren?",
  "marketplace.plugin.truthifi.prompt.performance":
    "Wie hat sich mein Portfolio dieses Jahr im Vergleich zum Vorjahr entwickelt?",
  "marketplace.plugin.turso.tagline": "Turso-Cloud-Datenbanken",
  "marketplace.plugin.turso.description":
    "Mit Turso können Agenten Datenbanken in einem Turso-Cloud-Konto auflisten und verwalten und SQL darauf ausführen. Jede Person meldet sich im Browser bei ihrem eigenen Turso-Konto an.",
  "marketplace.plugin.turso.app":
    "Datenbankverwaltung und SQL-Abfragen, über den MCP-Server von Turso mit Anmeldung im Browser.",
  "marketplace.plugin.turso.prompt.listDbs": "Liste meine Turso-Datenbanken und die Regionen auf, in denen sie laufen.",
  "marketplace.plugin.turso.prompt.schema": "Zeig mir das Schema der Tabellen in der App-Datenbank.",
  "marketplace.plugin.turso.prompt.query":
    "Wie viele Nutzer haben sich in den letzten sieben Tagen registriert, aus der Tabelle users?",
  "marketplace.plugin.twilioDocs.tagline": "Dokumentation der Twilio API",
  "marketplace.plugin.twilioDocs.description":
    "Twilio Docs lässt Agenten die Twilio-Dokumentation durchsuchen und vollständige Parameter-Schemas für Operationen der Twilio API lesen, etwa für Messaging, Voice und Verify. Es braucht weder ein Konto noch einen Schlüssel.",
  "marketplace.plugin.twilioDocs.app":
    "Nachschlagen der Twilio-Dokumentation und von API-Schemas, über den Twilio-MCP-Server ohne Anmeldung.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "Welche Parameter braucht die Twilio API, um eine SMS mit Status-Callback zu senden?",
  "marketplace.plugin.twilioDocs.prompt.verify":
    "Wie starte und prüfe ich eine Telefonverifizierung mit Twilio Verify?",
  "marketplace.plugin.twilioDocs.prompt.a2p": "Was muss ich für A2P-10DLC-Messaging in den USA registrieren?",
  "marketplace.plugin.typeform.tagline": "Formulare und Antworten",
  "marketplace.plugin.typeform.description":
    "Mit Typeform können Agenten Formulare erstellen und bearbeiten sowie Formularantworten im angemeldeten Konto lesen und auswerten. Jede Person meldet sich im Browser bei ihrem eigenen Typeform-Konto an.",
  "marketplace.plugin.typeform.app":
    "Formulare erstellen und Antworten auswerten, über den MCP-Server von Typeform mit Anmeldung im Browser.",
  "marketplace.plugin.typeform.prompt.summarizeResponses":
    "Fasse die Antworten auf das Kunden-Feedback-Formular dieses Monats zusammen.",
  "marketplace.plugin.typeform.prompt.draftForm": "Entwirf ein Anmeldeformular für ein Event mit fünf Fragen.",
  "marketplace.plugin.typeform.prompt.lowScores":
    "Welche Befragten haben eine Bewertung unter 6 gegeben, und was haben sie gesagt?",
  "marketplace.plugin.typefully.tagline": "Entwürfe für Social-Media-Beiträge",
  "marketplace.plugin.typefully.description":
    "Mit Typefully können Agenten Entwürfe schreiben und bearbeiten, die Beitragswarteschlange verwalten und Beiträge für die Social-Media-Konten der angemeldeten Person planen. Jede Person meldet sich im Browser bei ihrem eigenen Typefully-Konto an.",
  "marketplace.plugin.typefully.app":
    "Entwürfe schreiben, Warteschlange verwalten und planen, über den MCP-Server von Typefully mit Anmeldung im Browser.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "Entwirf aus diesen Release Notes einen Thread darüber, was wir diese Woche ausgeliefert haben.",
  "marketplace.plugin.typefully.prompt.queue":
    "Welche Beiträge sind in meiner Warteschlange für die nächsten sieben Tage?",
  "marketplace.plugin.typefully.prompt.rewrite": "Schreibe meinen neuesten Entwurf kürzer und klarer um.",
  "marketplace.plugin.ubersuggest.tagline": "SEO-Keyword-Recherche",
  "marketplace.plugin.ubersuggest.description":
    "Mit Ubersuggest können Agenten Keyword-Ideen, Suchvolumen, Domain-Traffic, Backlinks und Site-Audit-Daten lesen. Der Zugriff ist schreibgeschützt, und jede Person meldet sich im Browser bei ihrem eigenen Ubersuggest-Konto an.",
  "marketplace.plugin.ubersuggest.app":
    "Keyword-, Traffic-, Backlink- und Site-Audit-Daten, über den MCP-Server von NP Digital mit Anmeldung im Browser.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "Finde Keyword-Ideen für Projektmanagement-Software mit ihrem Suchvolumen.",
  "marketplace.plugin.ubersuggest.prompt.competitor":
    "Welche Seiten der Domain eines Konkurrenten haben nach geschätztem Traffic die meisten Besucher?",
  "marketplace.plugin.ubersuggest.prompt.backlinks":
    "Fasse die Backlinks meiner Website und die stärksten verweisenden Domains zusammen.",
  "marketplace.plugin.upwork.tagline": "Freelance-Jobs und Talente",
  "marketplace.plugin.upwork.description":
    "Mit Upwork können Agenten Jobs und Freelancer suchen, Stellenausschreibungen entwerfen und Angebote und Verträge im angemeldeten Upwork-Konto prüfen. Jede Person meldet sich im Browser bei ihrem eigenen Upwork-Konto an.",
  "marketplace.plugin.upwork.app":
    "Job- und Talentsuche, Entwürfe für Ausschreibungen und Angebotsprüfung, über den MCP-Server von Upwork mit Anmeldung im Browser.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "Finde freiberufliche React-Entwickler mit guten Bewertungen und einem Stundensatz unter 80 $.",
  "marketplace.plugin.upwork.prompt.draftJob": "Entwirf eine Ausschreibung für ein zweiwöchiges Logo-Design-Projekt.",
  "marketplace.plugin.upwork.prompt.proposals":
    "Fasse die Angebote zu meinem Dateneingabe-Job zusammen und bringe sie in eine Rangfolge.",
  "marketplace.plugin.videogen.tagline": "KI-Videoerstellung",
  "marketplace.plugin.videogen.description":
    "Mit VideoGen können Agenten Videos, Bilder, Sprecherstimmen und Musik aus einem Skript oder Prompt im angemeldeten VideoGen-Konto erstellen. Jede Person meldet sich im Browser bei ihrem eigenen VideoGen-Konto an.",
  "marketplace.plugin.videogen.app":
    "Erzeugung von Videos, Bildern und Sprecherstimmen, über den MCP-Server von VideoGen mit Anmeldung im Browser.",
  "marketplace.plugin.videogen.prompt.explainer": "Mach aus dieser Produktbeschreibung ein 60-Sekunden-Erklärvideo.",
  "marketplace.plugin.videogen.prompt.voiceover":
    "Erstelle für dieses Skript eine Sprecherstimme mit einer ruhigen, klaren Stimme.",
  "marketplace.plugin.videogen.prompt.socialClip":
    "Verwandle diesen Blogbeitrag in ein kurzes Hochformatvideo für Social Media.",
  "marketplace.plugin.vidiq.tagline": "YouTube-Recherche und -Analysen",
  "marketplace.plugin.vidiq.description":
    "Mit vidIQ können Agenten Statistiken zu YouTube-Kanälen und -Videos, Keyword-Daten und Trends lesen. Der Zugriff ist schreibgeschützt, und jede Person meldet sich im Browser bei ihrem eigenen vidIQ-Konto an.",
  "marketplace.plugin.vidiq.app":
    "YouTube-Kanalanalysen und Keyword-Recherche, über den MCP-Server von vidIQ mit Anmeldung im Browser.",
  "marketplace.plugin.vidiq.prompt.topVideos":
    "Welche meiner Videos hatten in den letzten 90 Tagen die meisten Aufrufe?",
  "marketplace.plugin.vidiq.prompt.keywords":
    "Finde Keyword-Ideen für ein Video über Espresso für zu Hause mit ihrer Konkurrenz.",
  "marketplace.plugin.vidiq.prompt.competitors": "Vergleiche das Wachstum meines Kanals mit zwei ähnlichen Kanälen.",
  "marketplace.plugin.webflow.tagline": "Websites und CMS-Inhalte",
  "marketplace.plugin.webflow.description":
    "Mit Webflow können Agenten Websites, Seiten und CMS-Collections in den Webflow-Workspaces lesen und aktualisieren, die die angemeldete Person freigibt. Jede Person meldet sich im Browser bei ihrem eigenen Webflow-Konto an.",
  "marketplace.plugin.webflow.app":
    "Verwaltung von Websites, Seiten und CMS, über den MCP-Server von Webflow mit Anmeldung im Browser.",
  "marketplace.plugin.webflow.prompt.cmsItems":
    "Liste die Entwürfe in der Blog-Collection auf und wann sie zuletzt bearbeitet wurden.",
  "marketplace.plugin.webflow.prompt.seoCheck": "Welche Seiten meiner Website haben keine Meta-Beschreibung?",
  "marketplace.plugin.webflow.prompt.draftPost": "Erstelle aus diesen Notizen einen Blogbeitrag als Entwurf im CMS.",
  "marketplace.plugin.wellnessproject.tagline": "Fitness- und Gesundheitsdaten",
  "marketplace.plugin.wellnessproject.description":
    "Mit Wellness Project können Agenten Workouts, Ernährung, Schlaf, Körperwerte und Wearable-Daten im angemeldeten Konto lesen und erfassen. Jede Person meldet sich im Browser bei ihrem eigenen Wellness-Project-Konto an.",
  "marketplace.plugin.wellnessproject.app":
    "Workout-, Ernährungs-, Schlaf- und Wearable-Daten, über den MCP-Server von Wellness Project mit Anmeldung im Browser.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek":
    "Fasse mein Trainingsvolumen dieser Woche im Vergleich zur letzten Woche zusammen.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "Wie hat sich mein Schlaf im letzten Monat verändert?",
  "marketplace.plugin.wellnessproject.prompt.logWorkout":
    "Erfasse das heutige Workout: 5 Sätze mit 5 Kniebeugen mit 100 kg.",
  "marketplace.plugin.whop.tagline": "Digitale Produkte und Mitgliedschaften",
  "marketplace.plugin.whop.description":
    "Mit Whop können Agenten Live-Daten im angemeldeten Whop-Konto lesen und ändern, etwa Produkte, Mitgliedschaften und Zahlungen, und die Whop-Entwicklerdokumentation durchsuchen. Jede Person meldet sich im Browser bei ihrem eigenen Whop-Konto an.",
  "marketplace.plugin.whop.app":
    "Live-Daten von Whop und Dokumentationssuche, über den MCP-Server von Whop mit Anmeldung im Browser.",
  "marketplace.plugin.whop.prompt.members": "Wie viele aktive Mitgliedschaften hat jedes meiner Produkte?",
  "marketplace.plugin.whop.prompt.revenue": "Fasse die Zahlungen der letzten 30 Tage nach Produkt zusammen.",
  "marketplace.plugin.whop.prompt.apiDocs":
    "Wie prüfe ich einen Whop-Webhook in meiner App? Sieh in der Dokumentation nach.",
  "marketplace.plugin.windsor.tagline": "Marketingdaten aus vielen Quellen",
  "marketplace.plugin.windsor.description":
    "Mit Windsor.ai können Agenten Marketing- und Analysedaten aus den Quellen abfragen, die mit dem Windsor.ai-Konto der Person verbunden sind, etwa Google Ads, Meta Ads, GA4 und HubSpot. Jede Person meldet sich im Browser bei ihrem eigenen Windsor.ai-Konto an.",
  "marketplace.plugin.windsor.app":
    "Abfragen von Marketing- und Analysedaten, über den MCP-Server von Windsor.ai mit Anmeldung im Browser.",
  "marketplace.plugin.windsor.prompt.adSpend":
    "Vergleiche Werbeausgaben und Conversions bei Google Ads und Meta Ads im letzten Monat.",
  "marketplace.plugin.windsor.prompt.campaigns":
    "Welche Kampagnen hatten dieses Quartal die höchsten Kosten pro Akquisition?",
  "marketplace.plugin.windsor.prompt.traffic": "Fasse die GA4-Sessions der letzten 30 Tage nach Kanal zusammen.",
  "marketplace.plugin.withings.tagline": "Gesundheitsmesswerte",
  "marketplace.plugin.withings.description":
    "Mit Withings können Agenten Gewicht, Körperzusammensetzung, Blutdruck, Schlaf und Aktivitätsdaten der Person lesen und Messwerte erfassen, nachdem die Person zugestimmt hat. Es braucht eine aktive Withings+-Mitgliedschaft, und jede Person meldet sich im Browser bei ihrem eigenen Withings-Konto an.",
  "marketplace.plugin.withings.app":
    "Gewicht, Blutdruck, Schlaf und Aktivitätsdaten, über den MCP-Server von Withings mit Anmeldung im Browser.",
  "marketplace.plugin.withings.prompt.weightTrend": "Wie hat sich mein Gewicht in den letzten drei Monaten verändert?",
  "marketplace.plugin.withings.prompt.bloodPressure":
    "Fasse meine Blutdruckwerte des letzten Monats für meine Ärztin zusammen.",
  "marketplace.plugin.withings.prompt.sleepSteps": "Habe ich an Tagen mit mehr als 8.000 Schritten besser geschlafen?",
  "marketplace.plugin.wix.tagline": "Wix-Websites und Entwicklerdokumentation",
  "marketplace.plugin.wix.description":
    "Mit Wix können Agenten die Wix-Entwicklerdokumentation durchsuchen, die Websites im angemeldeten Konto auflisten und Wix-APIs auf einer ausgewählten Website aufrufen. Jede Person meldet sich im Browser bei ihrem eigenen Wix-Konto an.",
  "marketplace.plugin.wix.app":
    "Dokumentationssuche, Website-Abfrage und API-Aufrufe auf Websites, über den MCP-Server von Wix mit Anmeldung im Browser.",
  "marketplace.plugin.wix.prompt.listSites":
    "Liste die Websites in meinem Wix-Konto auf und wann jede zuletzt veröffentlicht wurde.",
  "marketplace.plugin.wix.prompt.apiDocs":
    "Wie frage ich Shop-Produkte mit der Wix REST API ab? Zeig eine Beispielanfrage.",
  "marketplace.plugin.wix.prompt.bookings": "Welche Bookings-Leistungen bietet meine Website an, und was kostet jede?",
  "marketplace.plugin.wordpress.tagline": "WordPress.com-Websites und -Beiträge",
  "marketplace.plugin.wordpress.description":
    "Mit WordPress.com können Agenten Beiträge, Seiten, Kommentare und Website-Einstellungen lesen und Inhalte auf den Websites des angemeldeten Kontos entwerfen. Jede Person meldet sich im Browser bei ihrem eigenen WordPress.com-Konto an und wählt vollen oder schreibgeschützten Zugriff.",
  "marketplace.plugin.wordpress.app":
    "Zugriff auf Websites, Beiträge und Kommentare, über den MCP-Server von WordPress.com mit Anmeldung im Browser.",
  "marketplace.plugin.wordpress.prompt.recentPosts":
    "Liste meine zehn neuesten Beiträge und ihren Veröffentlichungsstatus auf.",
  "marketplace.plugin.wordpress.prompt.comments": "Welche Kommentare auf meiner Website warten auf Moderation?",
  "marketplace.plugin.wordpress.prompt.draftPost":
    "Entwirf einen Beitrag über unsere Öffnungszeiten im Frühling, aber veröffentliche ihn nicht.",
  "marketplace.plugin.workable.tagline": "Bewerbungsprozess und HR",
  "marketplace.plugin.workable.description":
    "Mit Workable können Agenten Jobs, Bewerber und Pipeline-Phasen nachschlagen und Mitarbeiter- und Abwesenheitsdaten im angemeldeten Konto lesen. Die Workable-Berechtigungen der angemeldeten Person begrenzen, was der Agent sehen und tun kann.",
  "marketplace.plugin.workable.app":
    "Zugriff auf Jobs, Bewerber und HR-Daten, über den MCP-Server von Workable mit Anmeldung im Browser.",
  "marketplace.plugin.workable.prompt.openJobs":
    "Liste unsere offenen Stellen auf und wie viele Bewerber in jeder Phase sind.",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "Fasse die Bewerber in der Interviewphase für die Stelle als Backend-Entwickler zusammen.",
  "marketplace.plugin.workable.prompt.timeOff": "Wer im Team hat nächste Woche frei?",
  "marketplace.plugin.workos.tagline": "Verwaltung von Authentifizierung und SSO",
  "marketplace.plugin.workos.description":
    "Mit WorkOS können Agenten Organisationen, Nutzer, SSO-Verbindungen und Verzeichnisse verwalten und die jüngsten Anmeldeaktivitäten im angemeldeten WorkOS-Workspace prüfen. Der Agent handelt mit der eigenen Dashboard-Rolle der Person und nutzt standardmäßig die Sandbox-Umgebung.",
  "marketplace.plugin.workos.app":
    "Verwaltung von Organisationen, Nutzern, SSO und Verzeichnissen, über den MCP-Server von WorkOS mit Anmeldung im Browser.",
  "marketplace.plugin.workos.prompt.draftSso":
    "Welche SSO-Verbindungen sind noch im Entwurf, und für welche Organisationen?",
  "marketplace.plugin.workos.prompt.directorySync":
    "Welche Verzeichnisse wurden in der letzten Woche nicht synchronisiert?",
  "marketplace.plugin.workos.prompt.signInActivity": "Zeig mir verdächtige Anmeldeversuche der letzten 24 Stunden.",
  "marketplace.plugin.wpvibe.tagline": "Verwaltung selbst gehosteter WordPress-Sites",
  "marketplace.plugin.wpvibe.description":
    "Mit WPVibe können Agenten Beiträge, Medien, SEO-Felder, WooCommerce-Daten und Theme-Dateien auf einer selbst gehosteten WordPress-Website mit dem WPVibe-Plugin lesen und bearbeiten. Jede Person meldet sich im Browser bei ihrem WPVibe-Konto an und gibt ihre Website frei.",
  "marketplace.plugin.wpvibe.app":
    "Zugriff auf WordPress-Inhalte, Medien und Shop, über den MCP-Server von WPVibe mit Anmeldung im Browser.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "Welche veröffentlichten Beiträge haben keine Meta-Beschreibung?",
  "marketplace.plugin.wpvibe.prompt.draftPage":
    "Entwirf aus diesen Notizen eine Über-uns-Seite und speichere sie als Entwurf.",
  "marketplace.plugin.wpvibe.prompt.lowStock": "Liste WooCommerce-Produkte mit weniger als fünf Stück auf Lager auf.",
  "marketplace.plugin.ynab.tagline": "Budget und Ausgabenübersicht",
  "marketplace.plugin.ynab.description":
    "Mit YNAB können Agenten die Budgets, Kategorien, Konten und Transaktionen des angemeldeten Kontos lesen, um Fragen zu Ausgaben und Plänen zu beantworten. Jede Person meldet sich im Browser bei ihrem eigenen YNAB-Konto an.",
  "marketplace.plugin.ynab.app":
    "Nachschlagen von Budgets, Kategorien und Transaktionen, über den MCP-Server von YNAB mit Anmeldung im Browser.",
  "marketplace.plugin.ynab.prompt.overspent":
    "In welchen Kategorien habe ich diesen Monat mehr ausgegeben als geplant?",
  "marketplace.plugin.ynab.prompt.dining":
    "Wie viel habe ich in jedem der letzten drei Monate fürs Essengehen ausgegeben?",
  "marketplace.plugin.ynab.prompt.uncategorized": "Liste die Transaktionen der letzten zwei Wochen ohne Kategorie auf.",
  "marketplace.plugin.you.tagline": "Websuche und Recherche",
  "marketplace.plugin.you.description":
    "Mit You.com können Agenten das Web durchsuchen, Seiteninhalte lesen und mehrstufige Recherchen mit zitierten Quellen durchführen. Jede Person meldet sich im Browser bei ihrem eigenen You.com-Konto an.",
  "marketplace.plugin.you.app":
    "Websuche, Seiteninhalte und Recherche, über den MCP-Server von You.com mit Anmeldung im Browser.",
  "marketplace.plugin.you.prompt.news":
    "Was hat sich diesen Monat bei der EU-KI-Regulierung geändert? Nenne die Quellen.",
  "marketplace.plugin.you.prompt.compare":
    "Vergleiche die aktuellen Preise der drei größten Anbieter für verwaltetes Postgres.",
  "marketplace.plugin.you.prompt.readPage": "Lies diesen Artikel und fasse seine Hauptaussagen zusammen.",
  "marketplace.plugin.zapier.tagline": "Aktionen in verbundenen Apps",
  "marketplace.plugin.zapier.description":
    "Mit Zapier können Agenten Aktionen in den Apps ausführen, die die angemeldete Person in Zapier verbunden hat, etwa eine Tabellenzeile finden oder eine E-Mail entwerfen. Jede Person meldet sich im Browser bei ihrem eigenen Zapier-Konto an und wählt die Aktionen, die der Agent nutzen kann.",
  "marketplace.plugin.zapier.app":
    "Aktionen in verbundenen Apps, über den MCP-Server von Zapier mit Anmeldung im Browser.",
  "marketplace.plugin.zapier.prompt.listActions": "Welche Zapier-Aktionen kannst du gerade für mich nutzen?",
  "marketplace.plugin.zapier.prompt.findRow": "Finde die Zeile zu Bestellung 1042 in meiner Bestelltabelle.",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "Entwirf eine Gmail-Antwort auf die neueste Nachricht des Designteams, aber sende sie nicht.",
  "marketplace.plugin.zoominfo.tagline": "B2B-Unternehmens- und Kontaktdaten",
  "marketplace.plugin.zoominfo.description":
    "Mit ZoomInfo können Agenten Unternehmen und Kontakte nachschlagen, Konto-Datensätze anreichern und Kaufsignale in ZoomInfo-Daten finden. Jede Person meldet sich im Browser bei ihrem eigenen ZoomInfo-Konto an, und der Tarif und die Berechtigungen des Kontos begrenzen die Daten.",
  "marketplace.plugin.zoominfo.app":
    "Suche und Anreicherung von Unternehmen und Kontakten, über den MCP-Server von ZoomInfo mit Anmeldung im Browser.",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Gib mir ein Profil von Acme Robotics: Größe, Branche und jüngste Finanzierung.",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "Finde IT-Leiter bei Logistikunternehmen in Polen mit mehr als 500 Mitarbeitenden.",
  "marketplace.plugin.zoominfo.prompt.intent":
    "Welche Konten auf meiner Liste zeigen Interesse an Data-Warehouse-Tools?",
  "marketplace.plugin.figma.auth.desktopApp": "Figma-Desktop-App",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients: Erstelle einen Read- oder Root-Client und kopiere sein MCP-Token.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey":
    "Öffne in CoinMarketCap API > Dashboard > API Keys und kopiere deinen Schlüssel.",
  "marketplace.plugin.hevy.hint.apiKey":
    "Öffne auf hevy.com Settings > Developer und erstelle einen API-Schlüssel. Er braucht Hevy Pro.",
  "marketplace.plugin.highlevel.hint.token":
    "Öffne in deinem HighLevel-Subaccount Settings > Private Integrations und erstelle ein Token.",
  "marketplace.plugin.highlevel.hint.locationId":
    "Öffne in deinem HighLevel-Subaccount Settings > Business Profile und kopiere die Location ID.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "Öffne in HubSpot Development > Keys > Service keys, erstelle einen Schlüssel mit den benötigten CRM-Scopes und kopiere ihn. Ein Zugriffstoken einer Private App funktioniert auch.",
  "marketplace.plugin.tessie.hint.accessToken": "Öffne in Tessie Settings > Developer und erstelle ein Zugriffstoken.",
  "marketplace.auth.apiKey": "API-Schlüssel",
  "marketplace.auth.personalApiKey": "Persönlicher API-Schlüssel",
  "marketplace.auth.createKey": "Schlüssel erstellen",
  "marketplace.auth.mcpToken": "MCP-Token",
  "marketplace.auth.getToken": "Token holen",
  "marketplace.auth.privateIntegrationToken": "Private-Integration-Token",
  "marketplace.auth.createToken": "Token erstellen",
  "marketplace.auth.locationId": "Location ID",
  "marketplace.auth.serviceKey": "Service-Schlüssel",
  "marketplace.auth.accessToken": "Zugriffstoken",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "In {name} ausprobieren",
  "marketplace.skills.yours": "Deine Fähigkeiten",
  "marketplace.skills.seeAll": "Alle anzeigen",
  "marketplace.skills.seeAllName": "Alle anzeigen: {name}",
  "marketplace.skills.none": "Noch kein Agent hat eine Fähigkeit.",
  "marketplace.skills.noneHint":
    "Eine Fähigkeit bringt einem Agenten eine Aufgabe bei. Füge unten eine hinzu oder erstelle deine eigene.",
  "marketplace.skills.sourceLabel": "Quelle",
  "marketplace.skills.source.all": "Alle",
  "marketplace.skills.source.verified": "Geprüft",
  "marketplace.skills.source.public": "Öffentlich",
  "marketplace.skills.source.verifiedLong": "Von OpenBot geprüft",
  "marketplace.skills.source.publicLong": "Von OpenBot freigegeben",
  "marketplace.skills.sortLabel": "Sortieren",
  "marketplace.skills.sortName": "Sortieren: {name}",
  "marketplace.skills.sort.installs": "Meistgenutzt",
  "marketplace.skills.sort.updated": "Kürzlich aktualisiert",
  "marketplace.skills.sort.name": "Name",
  "marketplace.skills.featured": "Empfohlen",
  "marketplace.skills.all": "Alle Fähigkeiten",
  "marketplace.skills.count": { one: "{count} Fähigkeit", other: "{count} Fähigkeiten" },
  "marketplace.skills.searchIn": "{name} durchsuchen",
  "marketplace.skills.missing": "Diese Fähigkeit ist nicht im Marketplace.",
  "marketplace.skills.state.off": "Aus",
  "marketplace.skills.state.repair": "Reparatur nötig",
  "marketplace.skills.state.update": "Update verfügbar",
  "marketplace.skills.state.modified": "Von dir geändert",
  "marketplace.skills.stateOn": "{state} bei {agents}",
  "marketplace.skills.version": "Version {version}",
  "marketplace.skills.origin.local": "Auf diesem Computer erstellt",
  "marketplace.skills.origin.workspace": "Im Ordner dieses Agenten",
  "marketplace.skills.origin.marketplace": "Aus dem Marketplace · Version {version}",
  "marketplace.skills.origin.github": "Von GitHub · {repository}",
  "marketplace.skills.github.search": "Suchen oder GitHub-Link einfügen",
  "marketplace.skills.github.reading": "Fähigkeiten im Repository werden gesucht",
  "marketplace.skills.github.trust":
    "OpenBot hat Fähigkeiten von GitHub nicht geprüft. Lies eine Fähigkeit, bevor du sie hinzufügst.",
  "marketplace.skills.github.source": "GitHub · {repository} bei {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "{repository} auf GitHub öffnen",
  "marketplace.skills.status.notAdded": "Nicht hinzugefügt",
  "marketplace.skills.status.on": "Aktiv bei {agents}",
  "marketplace.skills.agentCount": { one: "{count} Agent", other: "{count} Agenten" },
  "marketplace.skills.allAgents": "allen Agenten",
  "marketplace.skills.agentsTitle": "Agenten · {total}",
  "marketplace.skills.agents.search": "Agenten suchen",
  "marketplace.skills.agents.searchName": "Agenten mit {name} suchen",
  "marketplace.skills.agents.noMatch": "Kein Agent passt zu „{query}“.",
  "marketplace.skills.agents.removeAll": "Alle entfernen",
  "marketplace.skills.agents.removeAllName": {
    one: "{name} von {count} Agenten entfernen",
    other: "{name} von allen {count} Agenten entfernen",
  },
  "marketplace.skills.agent.toggle": "{name} für {agent}",
  "marketplace.skills.agent.remove": "Entfernen",
  "marketplace.skills.agent.removeName": "{name} von {agent} entfernen",
  "marketplace.skills.add": "Hinzufügen",
  "marketplace.skills.addName": "{name} zu Agenten hinzufügen",
  "marketplace.skills.addToAgents": "Zu Agenten hinzufügen",
  "marketplace.skills.onOf": "Aktiv bei {have} von {total}",
  "marketplace.skills.chooseAgents": "{name} ist bei {agents}. Agenten wählen",
  "marketplace.skills.dialog.list": "Agenten mit {name}",
  "marketplace.skills.dialog.search": { one: "{count} Agent durchsuchen", other: "{count} Agenten durchsuchen" },
  "marketplace.skills.dialog.all": { one: "{count} Agent", other: "Alle {count} Agenten" },
  "marketplace.skills.dialog.allMatches": { one: "{count} Treffer", other: "Alle {count} Treffer" },
  "marketplace.skills.dialog.checked": "{checked} von {total}",
  "marketplace.skills.dialog.save": "Speichern",
  "marketplace.skills.dialog.saveBoth": "Speichern: {added} hinzufügen, {removed} entfernen",
  "marketplace.skills.dialog.addTo": "Zu {agents} hinzufügen",
  "marketplace.skills.dialog.removeFrom": "Von {agents} entfernen",
  "marketplace.skills.dialog.full": "Fähigkeitenlimit erreicht",
  "marketplace.skills.dialog.unread": "Fähigkeiten nicht gelesen",
  "marketplace.skills.local.gone": "Kein Agent hat diese Fähigkeit mehr.",
  "marketplace.skills.library.deleteTitle": "Aus Bibliothek löschen",
  "marketplace.skills.library.deleteDescription":
    "Löscht diese Fähigkeit aus der Fähigkeiten-Bibliothek. Agenten, die sie haben, verlieren sie auch.",
  "marketplace.skills.library.confirmTitle": "„{name}“ löschen?",
  "marketplace.skills.library.confirmDescription":
    "Die Fähigkeit wird aus der Fähigkeiten-Bibliothek gelöscht. Das lässt sich nicht rückgängig machen.",
  "marketplace.skills.library.confirm": "Fähigkeit löschen",
  "marketplace.skills.library.removedFrom": {
    one: "Von {count} Agent entfernt",
    other: "Von {count} Agenten entfernt",
  },
  "marketplace.skills.library.unused": "Bei keinem Agenten",
  "marketplace.skills.library.selectAll": "Alle auswählen",
  "marketplace.skills.library.deleteCount": { one: "{count} löschen", other: "{count} löschen" },
  "marketplace.skills.library.select": "{name} auswählen",
  "marketplace.skills.library.toDelete": "Zu löschende Fähigkeiten",
  "marketplace.skills.library.confirmManyTitle": {
    one: "{count} Fähigkeit löschen?",
    other: "{count} Fähigkeiten löschen?",
  },
  "marketplace.skills.library.confirmManyDescription":
    "Kein Agent hat diese Fähigkeiten. Sie werden aus der Fähigkeiten-Bibliothek gelöscht. Das lässt sich nicht rückgängig machen.",
  "marketplace.skills.library.confirmMany": { one: "{count} Fähigkeit löschen", other: "{count} Fähigkeiten löschen" },
  "marketplace.notice.agentAdded": "{name} hinzugefügt.",
  "marketplace.notice.agentUpdated": "{name} aktualisiert.",
  "marketplace.notice.appConnected": "{name} verbunden.",
  "marketplace.notice.appDisconnected": "{name} getrennt.",
  "marketplace.notice.serverRemoved": "{name} entfernt.",
  "marketplace.notice.skillInstalled": {
    one: "{name} bei {count} Agenten installiert.",
    other: "{name} bei {count} Agenten installiert.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} von {count} Agenten entfernt.",
    other: "{name} von {count} Agenten entfernt.",
  },
  "marketplace.error.skillPartial": "{name} wurde bei diesen Agenten nicht geändert: {agents}. {reason}",
  "marketplace.error.openLink": "Der Link konnte nicht geöffnet werden.",
  "marketplace.error.copyLink": "Der Link konnte nicht kopiert werden.",
  "marketplace.error.connectNoServer": "Wähle einen lokalen Server, um diese App zu verbinden.",
  "marketplace.error.installNoServer": "Wähle einen lokalen Server, um ein Plugin zu installieren.",
  "marketplace.error.installNoAgent": "Wähle einen Agenten, um die Fähigkeiten dieses Plugins zu installieren.",
  "marketplace.error.installLocalOnHost":
    "Installiere {name} auf dem Computer, auf dem diese Agenten laufen: Die App führt ihren Server auf diesem Computer aus.",
  "marketplace.error.installOnHost":
    "Installiere {name} auf dem Computer, auf dem diese Agenten laufen: Die App erfordert eine Anmeldung im Browser.",
  "marketplace.error.appInvalid": "{name} kann nicht hinzugefügt werden: {reason}",
  "marketplace.error.appNotConnected": "{name} konnte nicht verbunden werden: {reason}",
  "marketplace.error.uninstallNoServer": "Wähle einen lokalen Server, um ein Plugin zu deinstallieren.",
  "marketplace.error.uninstallPartial": "Teile von {name} konnten nicht entfernt werden. {failures}",
  "marketplace.error.actionFailed": "Die Marketplace-Aktion konnte nicht abgeschlossen werden. Versuche es erneut.",
  "marketplace.thisAgent": "dieser Agent",
} as const satisfies PartialTranslation<typeof source>;
