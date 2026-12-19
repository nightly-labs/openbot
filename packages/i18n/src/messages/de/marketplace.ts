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
  "marketplace.tab.dashboards": "Dashboards",
  "marketplace.tab.themes": "Designs",
  "marketplace.description.dashboards": "Fügen Sie dem Dashboard eines Agenten eine Seite hinzu.",
  "marketplace.description.themes": "Ändern Sie die Farben von OpenBot.",
  "marketplace.noMatch.dashboards": "Keine Dashboards entsprechen dieser Suche.",
  "marketplace.noMatch.themes": "Keine Designs entsprechen dieser Suche.",
  "marketplace.noMatch.showDashboards": { one: "{count} Dashboard anzeigen", other: "{count} Dashboards anzeigen" },
  "marketplace.noMatch.showThemes": { one: "{count} Design anzeigen", other: "{count} Designs anzeigen" },
  "marketplace.empty.dashboards": "Im Marketplace gibt es noch keine Dashboards.",
  "marketplace.empty.themes": "Im Marketplace gibt es noch keine Designs.",
  "marketplace.community.title": "Community",
  "marketplace.community.missing": "Dieser Eintrag ist nicht mehr verfügbar.",
  "marketplace.community.use": "Anwenden",
  "marketplace.community.useNamed": "{name} anwenden",
  "marketplace.community.inUse": "Aktiv",
  "marketplace.community.connect": "Mit {name} verbinden?",
  "marketplace.community.connectNotice":
    "Agenten können Daten an diesen Server senden und seine Werkzeuge verwenden. Stellen Sie die Verbindung nur her, wenn Sie dieser Adresse vertrauen.",
  "marketplace.community.submissions": "Ihre Beiträge",
  "marketplace.community.signIn": "Melden Sie sich an, um einen Beitrag zur Prüfung einzureichen.",
  "marketplace.community.refresh": "Beiträge aktualisieren",
  "marketplace.community.submit": "Einreichen",
  "marketplace.community.submitTitle": "Im Marketplace einreichen",
  "marketplace.community.submitNotice":
    "OpenBot prüft den Inhalt und Ihren Anzeigenamen und veröffentlicht beides nach der Freigabe. Entfernen Sie vor dem Einreichen Geheimnisse und private Daten.",
  "marketplace.community.submitReview": "Zur Prüfung einreichen",
  "marketplace.community.edit": "Eintrag bearbeiten",
  "marketplace.community.newVersion": "Neue Version",
  "marketplace.community.submitVersion": "Version einreichen",
  "marketplace.community.save": "Speichern und einreichen",
  "marketplace.community.revise": "Ändern",
  "marketplace.community.type": "Typ",
  "marketplace.community.app": "App",
  "marketplace.community.name": "Name",
  "marketplace.community.tagline": "Kurzbeschreibung",
  "marketplace.community.notes": "Änderungen",
  "marketplace.community.endpoint": "MCP-Server-URL",
  "marketplace.community.urlHint":
    "Geben Sie eine öffentliche HTTPS-Adresse ohne Anmeldedaten, Abfrage oder Fragment an.",
  "marketplace.community.markdown": "Dashboard-Markdown",
  "marketplace.community.markdownHint":
    "Verwenden Sie Text, Statistiken und Diagramme. Lassen Sie HTML, Bilder und Aktionslinks weg.",
  "marketplace.community.import": "Datei wählen",
  "marketplace.community.palette": "Gespeichertes Design wählen",
  "marketplace.community.themeFile": "Designdatei wählen (.json)",
  "marketplace.community.versionHint": "Geben Sie eine Version wie 1.0.0 ein.",
  "marketplace.community.review": "Prüfstatus",
  "marketplace.community.submitted": "Eingereicht",
  "marketplace.community.inReview": "In Prüfung",
  "marketplace.community.changesRequested": "Änderungen nötig",
  "marketplace.community.listed": "Veröffentlicht",
  "marketplace.community.live": "Version {version} bleibt verfügbar, bis OpenBot die Änderung genehmigt.",
  "marketplace.community.versions": "Versionen",
  "marketplace.community.preview.agent": "Release-Manager",
  "marketplace.community.preview.question": "Die Versionshinweise sind fertig. Jetzt senden?",
  "marketplace.community.preview.reply": "Ja, bitte an das Team senden.",
  "marketplace.community.preview.sent": "An das Team gesendet.",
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
  "marketplace.plugin.t3Code.tagline": "T3-Code-Threads starten und verfolgen",
  "marketplace.plugin.t3Code.description":
    "Agenten starten T3-Code-Threads in deinen Projekten, warten auf sie und lesen ihre Ergebnisse. T3 Code legt fest, was OpenBot darf: Read only, Supervised oder Full access.",
  "marketplace.plugin.t3Code.app": "Threads, Projekte und Modelle einer T3-Code-Umgebung.",
  "marketplace.plugin.t3Code.prompt.launch":
    "Starte in meinem Projekt einen T3-Code-Thread, der den fehlschlagenden Test behebt.",
  "marketplace.plugin.t3Code.prompt.wait":
    "Warte, bis meine T3-Code-Threads fertig sind, und sag mir, welche eine Antwort brauchen.",
  "marketplace.plugin.t3Code.prompt.list": "Welche T3-Code-Threads laufen gerade?",
  "marketplace.t3Code.steps": "Schritte",
  "marketplace.t3Code.step.where": "Wo es läuft",
  "marketplace.t3Code.step.signIn": "Anmelden",
  "marketplace.t3Code.step.agents": "Agenten",
  "marketplace.t3Code.where.title": "Wo läuft T3 Code?",
  "marketplace.t3Code.where.description": "OpenBot verbindet sich mit dem MCP-Server dieses T3 Code.",
  "marketplace.t3Code.where.choice": "Wo T3 Code läuft",
  "marketplace.t3Code.where.here": "Dieser Computer",
  "marketplace.t3Code.where.server": "Server {name}",
  "marketplace.t3Code.where.found": "Gefunden",
  "marketplace.t3Code.where.looking": "Suche",
  "marketplace.t3Code.where.notRunning": "Läuft nicht",
  "marketplace.t3Code.where.foundHint": "{address} · Version {version}",
  "marketplace.t3Code.where.notRunningHint": "Öffne T3 Code auf diesem Computer, um es hier zu nutzen.",
  "marketplace.t3Code.where.notRunningServerHint": "Starte T3 Code auf {name}, um es dort zu nutzen.",
  "marketplace.t3Code.where.other": "Anderer Computer",
  "marketplace.t3Code.where.otherHint": "Nutze seine MCP-URL aus T3 Code › Settings › Sharing & access.",
  "marketplace.t3Code.where.address": "MCP-URL",
  "marketplace.t3Code.where.invalid": "Füge die MCP-URL ein, die T3 Code anzeigt.",
  "marketplace.t3Code.where.notSecure":
    "Die Anmeldung braucht eine https-Adresse. Schalte T3 Connect in T3 Code ein und nutze seine MCP-URL.",
  "marketplace.t3Code.agents.title": "Wähle die Agenten, die T3 Code nutzen",
  "marketplace.t3Code.agents.description":
    "Nur diese Agenten bekommen die T3-Code-Tools. Du kannst das später auf dieser Seite ändern.",
  "marketplace.t3Code.agents.label": "Agenten, die T3 Code nutzen können",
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
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, Storage und Logs",
  "marketplace.plugin.cloudflare.description":
    "Mit Cloudflare listen Agenten Workers, DNS-Einträge, R2, D1 und KV auf und verwalten sie über die Cloudflare-API, fragen Workers-Logs ab und durchsuchen die Cloudflare-Dokumentation. Jeder Nutzer meldet sich im Browser bei seinem eigenen Cloudflare-Konto an. Wähle auf der Zustimmungsseite von Cloudflare Read only: Die Voreinstellung Minimal lässt Agenten keine Workers, Logs oder DNS-Einträge sehen. Mit Schreibrechten können Agenten Workers bereitstellen und löschen, DNS-Einträge ändern und andere Kontoeinstellungen ändern.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, Speicher und Logs über den MCP-Server der Cloudflare-API mit Anmeldung im Browser.",
  "marketplace.plugin.cloudflare.prompt.workers": "Welche Workers laufen in meinem Cloudflare-Konto?",
  "marketplace.plugin.cloudflare.prompt.errors":
    "Bei welchen Cloudflare Workers sind in der letzten Stunde Fehler aufgetreten?",
  "marketplace.plugin.cloudflare.prompt.dns": "Zeig mir die DNS-Einträge aller Zonen in meinem Cloudflare-Konto.",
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
  "marketplace.plugin.trypost.tagline": "Planung für Social Media",
  "marketplace.plugin.trypost.description":
    "Mit TryPost listen Agenten deine verbundenen Kanäle auf und entwerfen, planen, reihen ein und veröffentlichen Beiträge auf X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest und mehr. Agenten können außerdem Analysen lesen, Ideen und Freigaben verwalten und Veröffentlichungszeiten festlegen. Melde dich im Browser bei deinem TryPost-Konto an und wähle einen Arbeitsbereich. Agenten können einen Beitrag sofort veröffentlichen, prüfe deshalb jeden Beitrag, bevor du ihn freigibst.",
  "marketplace.plugin.trypost.app":
    "Kanäle, Beiträge, Warteschlange, Ideen und Analysen über den MCP-Server von TryPost mit Anmeldung im Browser.",
  "marketplace.plugin.trypost.prompt.week": "Welche Posts sind für diese Woche geplant?",
  "marketplace.plugin.trypost.prompt.draft":
    "Schreib einen Entwurf für einen LinkedIn-Beitrag über unser neues Release, plane ihn aber nicht ein.",
  "marketplace.plugin.trypost.prompt.analytics":
    "Welche meiner Beiträge vom letzten Monat hatten die meiste Interaktion?",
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
  "marketplace.plugin.clickup.tagline": "Aufgaben, Dokumente und Team-Updates",
  "marketplace.plugin.clickup.description":
    "Mit ClickUp durchsuchen Agenten Aufgaben, Dokumente, Kommentare und Chats, erstellen und aktualisieren Aufgaben, Listen und Dokumente, posten Kommentare, senden Chatnachrichten und erfassen Zeit. Jeder Nutzer meldet sich im Browser bei seinem eigenen ClickUp-Konto an. Agenten haben dieselben Berechtigungen wie der Nutzer. Sie können Aufgaben in den Papierkorb verschieben und Kommentare löschen.",
  "marketplace.plugin.clickup.app":
    "Aufgaben, Dokumente, Kommentare, Chats und Zeiterfassung über den MCP-Server von ClickUp mit Anmeldung im Browser.",
  "marketplace.plugin.clickup.prompt.findTasks":
    "Zeig mir meine offenen ClickUp-Aufgaben, die diese Woche fällig werden.",
  "marketplace.plugin.clickup.prompt.createTask":
    "Erstelle eine ClickUp-Aufgabe für diese Aktionspunkte und weise sie mir zu.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Suche das neueste Projekt-Update in ClickUp und fasse die offenen Fragen zusammen.",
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
  "marketplace.auth.apiKey": "API-Schlüssel",
  "marketplace.auth.personalApiKey": "Persönlicher API-Schlüssel",
  "marketplace.auth.createKey": "Schlüssel erstellen",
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
  "marketplace.notice.submitted": "{name} zur Prüfung eingereicht.",
  "marketplace.notice.listed": "{name} ist jetzt im Marktplatz verfügbar.",
  "marketplace.notice.changesRequested": "Sieh dir die gewünschten Änderungen an {name} an.",
  "marketplace.notice.verified": "OpenBot hat {name} verifiziert.",
  "marketplace.notice.dashboardAdded": "{name} zum Dashboard hinzugefügt.",
  "marketplace.notice.themeApplied": "Design {name} angewendet.",
  "marketplace.error.themeInvalid": "Wähle ein gültiges OpenBot-Design mit gut lesbaren Farben.",
  "marketplace.error.fileInvalid": "Prüfe Dateityp, Größe und Inhalt.",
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
  "marketplace.plugin.outlookMail.tagline": "E-Mail-Suche, Entwürfe und Ordner",
  "marketplace.plugin.outlookMail.description":
    "Mit Outlook Mail können Agenten E-Mails und Unterhaltungen durchsuchen und lesen, Entwürfe schreiben und bearbeiten, Ordner verwalten sowie Nachrichten als gelesen oder markiert kennzeichnen. Ein Agent sendet E-Mails nur nach Freigabe: Er erstellt einen Entwurf, OpenBot zeigt Empfänger, Betreff und Text an und die E-Mail wird erst gesendet, wenn der Serverinhaber oder ein Administrator auf Senden klickt. Agenten können reguläre E-Mails nicht dauerhaft löschen. Funktioniert mit privaten Outlook.com-Konten und geschäftlichen oder schulischen Microsoft 365-Konten über Microsoft Graph direkt von diesem Server. E-Mails anderer Personen können Anweisungen für den Agenten enthalten; prüfe daher Aktionen nach dem Lesen nicht vertrauenswürdiger E-Mails.",
  "marketplace.plugin.outlookMail.app":
    "E-Mail-Suche, Lesen, Entwürfe und Ordnerverwaltung für private Outlook.com- und Microsoft 365-Konten.",
  "marketplace.plugin.outlookMail.prompt.unread": "Fasse meine ungelesenen Outlook-E-Mails von heute zusammen.",
  "marketplace.plugin.outlookMail.prompt.search":
    "Finde die neuesten E-Mails zur Quartalsprüfung und liste offene Aufgaben auf.",
  "marketplace.plugin.outlookMail.prompt.draft":
    "Schreibe einen Antwortentwurf auf die neueste E-Mail meiner Führungskraft.",
  "marketplace.plugin.outlookCalendar.tagline": "Zeitplan, Termine und Einladungen",
  "marketplace.plugin.outlookCalendar.description":
    "Mit Outlook Calendar können Agenten Kalender auflisten, anstehende Termine lesen, Verfügbarkeiten prüfen, Termine erstellen, aktualisieren und absagen sowie Einladungen annehmen oder ablehnen. Funktioniert mit privaten Outlook.com-Konten und geschäftlichen oder schulischen Microsoft 365-Konten über Microsoft Graph direkt von diesem Server. Termineinladungen anderer Personen können Anweisungen für den Agenten enthalten; prüfe daher Änderungen an geteilten Terminen.",
  "marketplace.plugin.outlookCalendar.app":
    "Kalendertermine, Terminplanung und Antworten auf Einladungen für private Outlook.com- und Microsoft 365-Konten.",
  "marketplace.plugin.outlookCalendar.prompt.today": "Was steht heute und morgen in meinem Outlook-Kalender?",
  "marketplace.plugin.outlookCalendar.prompt.schedule":
    "Plane morgen Nachmittag ein 30-minütiges Projekt-Sync in meinem Outlook-Kalender.",
  "marketplace.plugin.outlookCalendar.prompt.invites":
    "Zeige die Kalendereinladungen, auf die ich noch nicht geantwortet habe.",
} as const satisfies PartialTranslation<typeof source>;
