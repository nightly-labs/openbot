import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/connector";

export const messages = {
  "connector.github.title": "GitHub",
  "connector.github.description":
    "Alle Agenten auf diesem Computer können deine GitHub-Repositories, Issues und Pull Requests sowie gh und git verwenden.",
  "connector.github.connect": "GitHub verbinden",
  "connector.github.pendingTitle": "Gib diesen Code auf GitHub ein",
  "connector.github.pendingDescription":
    "GitHub wurde in deinem Browser geöffnet. Gib dort den Code ein, um die Verbindung herzustellen.",
  "connector.github.waiting": "Warten auf GitHub",
  "connector.github.copyCode": "Code kopieren",
  "connector.github.codeCopied": "Kopiert",
  "connector.github.openGitHub": "GitHub öffnen",
  "connector.github.cancel": "Abbrechen",
  "connector.github.connectedAs": "Verbunden als @{login}",
  "connector.github.repositoriesTitle": "Repositories",
  "connector.github.repositoriesDescription":
    "Agenten können nur Repositories verwenden, in denen die OpenBot GitHub App installiert ist.",
  "connector.github.chooseRepositories": "Repositories auswählen",
  "connector.github.repositoriesLoading": "Repositories werden von GitHub gelesen",
  "connector.github.repositoriesFailed": "OpenBot konnte die Repositories von GitHub nicht lesen.",
  "connector.github.noRepositories": "Die OpenBot GitHub App ist noch in keinem Repository installiert.",
  "connector.github.moreRepositories": {
    one: "Und {count} weiteres Repository",
    other: "Und {count} weitere Repositories",
  },
  "connector.github.private": "Privat",
  "connector.github.disconnect": "Trennen",
  "connector.github.disconnectTitle": "GitHub trennen",
  "connector.github.disconnectSummary":
    "Alle Agenten verlieren den Zugriff auf GitHub. Deine Chats und Dateien bleiben erhalten.",
  "connector.github.expiredTitle": "Die GitHub-Verbindung ist abgelaufen",
  "connector.github.expiredDescription":
    "Verbinde dich erneut als @{login}, damit Agenten wieder auf GitHub zugreifen können.",
  "connector.github.reconnect": "Neu verbinden",
  "connector.github.actionFailed": "OpenBot konnte die GitHub-Verbindung nicht ändern.",
  "connector.github.statusConnected": "Verbunden",
  "connector.github.statusConnecting": "Wird verbunden",
  "connector.github.statusExpired": "Abgelaufen",
  "connector.github.accountTitle": "Konto",
  "connector.github.filterPlaceholder": {
    one: "{count} Repository filtern",
    other: "{count} Repositories filtern",
  },
  "connector.github.filterLabel": "Repositories filtern",
  "connector.github.noMatch": "Kein Repository entspricht „{query}“.",
  "connector.github.stepSignIn": "Anmelden",
  "connector.github.stepConnected": "Verbunden",
  "connector.github.requestingCode": "OpenBot fordert einen Code von GitHub an.",
  "connector.github.codeLabel": "Code {code}",
  "connector.github.failedTitle": "GitHub wurde nicht verbunden",
  "connector.github.cancelConnecting": "GitHub-Verbindung abbrechen",
  "connector.github.connectedSummary": {
    one: "{count} Repository · alle Agenten auf diesem Computer",
    other: "{count} Repositories · alle Agenten auf diesem Computer",
  },
  "connector.github.done": "Fertig",
  "connector.github.later": "Später",
  "connector.github.disconnectConfirmTitle": "GitHub trennen?",
  "connector.github.disconnectConfirmDescription":
    "Beim Trennen wird die Anmeldung von @{login} von diesem Computer entfernt.",
  "connector.github.disconnectEffectTools": "Alle Agenten verlieren die GitHub-Werkzeuge, gh und git.",
  "connector.github.disconnectEffectRevoke":
    "Danach öffnet sich GitHub. Dort kannst du den Zugriff von OpenBot widerrufen.",
  "connector.github.disconnectEffectKept": "Chats, Dateien und Agentenspeicher bleiben auf diesem Computer erhalten.",
  "connector.github.descriptionHost":
    "Alle Agenten auf {host} können deine GitHub-Repositories, Issues und Pull Requests sowie gh und git verwenden.",
  "connector.github.connectedSummaryHost": {
    one: "{count} Repository · alle Agenten auf {host}",
    other: "{count} Repositories · alle Agenten auf {host}",
  },
  "connector.github.disconnectConfirmDescriptionHost":
    "Beim Trennen wird die Anmeldung von @{login} von {host} entfernt.",
  "connector.github.disconnectEffectKeptHost": "Chats, Dateien und Agentenspeicher bleiben auf {host} erhalten.",
  "connector.github.keepConnected": "Verbunden lassen",
  "connector.github.close": "Schließen",
  "connector.github.accountsTitle": "Konten",
  "connector.github.accountsDescription":
    "Agenten nutzen das Konto, das auf das jeweilige Repository zugreifen kann. Das erste Konto ist der Standard.",
  "connector.github.addAccount": "Konto hinzufügen",
  "connector.github.addAccountHint":
    "GitHub wurde in deinem Browser geöffnet. Melde dich dort mit dem neuen Konto an und gib dann den Code ein.",
  "connector.github.removeAccount": "Entfernen",
  "connector.github.removeAccountLabel": "@{login} entfernen",
  "connector.github.removeAccountConfirmTitle": "@{login} entfernen?",
  "connector.github.removeAccountConfirmDescription":
    "Agenten verlieren die Repositorys, die nur @{login} erreichen kann. Die anderen GitHub-Konten bleiben verbunden.",
  "connector.github.disconnectAllDescription": "Trennen entfernt alle GitHub-Konten von diesem Computer.",
  "connector.github.disconnectAllDescriptionHost": "Trennen entfernt alle GitHub-Konten von {host}.",
  "connector.dangerZone": "Gefahrenbereich",
  "connector.statusUnknown": "Unbekannt",
  "connector.readFailed": "OpenBot konnte den Status dieser Verbindung nicht lesen.",
  "connector.slack.title": "Slack",
  "connector.slack.description":
    "Personen erwähnen @OpenBot in Slack oder senden ihm eine Direktnachricht. Der Slack Orchestrator fragt den passenden Agenten und antwortet.",
  "connector.slack.statusConnected": "Verbunden",
  "connector.slack.statusAttention": "Handlungsbedarf",
  "connector.slack.summaryConnected": "{workspace} · Slack Orchestrator antwortet",
  "connector.slack.summaryNoAgent": "{workspace} · Noch kein Agent antwortet",
  "connector.slack.attentionTitle": {
    one: "{count} Arbeitsbereich benötigt Aufmerksamkeit",
    other: "{count} Arbeitsbereiche benötigen Aufmerksamkeit",
  },
  "connector.slack.attentionDescription": "Der Status unten zeigt, was zu tun ist.",
  "connector.slack.connect": "Slack verbinden",
  "connector.slack.addAgent": "Agenten hinzufügen",
  "connector.slack.actionFailed": "Slack hat die Änderung nicht angenommen",
  "connector.slack.workspaceTitle": "Arbeitsbereiche",
  "connector.slack.workspaceDescription": "Personen erwähnen @OpenBot oder senden ihm eine Direktnachricht.",
  "connector.slack.disconnectWorkspace": "Trennen",
  "connector.slack.disconnectAllTitle": "Slack trennen",
  "connector.slack.disconnectAllSummary":
    "Alle Workspaces werden getrennt. Niemand erreicht deine Agenten dann noch über @OpenBot.",
  "connector.slack.disconnectAllSummaryOrchestrator":
    "Alle Workspaces werden getrennt. Der Slack Orchestrator und seine Unterhaltungen werden aus OpenBot gelöscht.",
  "connector.slack.missingScopes":
    "OpenBot hat diese Berechtigungen in Slack nicht: {scopes}. Trenne den Arbeitsbereich und verbinde ihn erneut.",
  "connector.slack.retryAt": "Slack hat OpenBot gebeten zu warten. OpenBot versucht es um {time} erneut.",
  "connector.slack.reconnect": "Neu verbinden",
  "connector.slack.pause": "Pausieren",
  "connector.slack.resume": "Fortsetzen",
  "connector.slack.rowAction": "{action}: {name}",
  "connector.slack.orchestratorTitle": "Slack Orchestrator",
  "connector.slack.orchestratorDescription":
    "Dieser Agent erhält jede Anfrage aus Slack. Kurze Anfragen beantwortet er selbst. Andere Aufgaben gibt er an den passenden Agenten weiter und veröffentlicht die Antwort im Thread.",
  "connector.slack.orchestratorNone": "Noch kein Agent antwortet",
  "connector.slack.orchestratorNoneDescription": "Füge den Slack Orchestrator hinzu, sonst erhält Slack keine Antwort.",
  "connector.slack.inviteNote":
    "OpenBot tritt allen öffentlichen Kanälen und jedem neuen Kanal automatisch bei. Lade ihn in einen privaten Kanal ein: /invite @OpenBot.",
  "connector.slack.stepWorkspace": "Arbeitsbereich",
  "connector.slack.stepAgent": "Agent",
  "connector.slack.connectTitle": "Slack-Arbeitsbereich verbinden",
  "connector.slack.connectDescription":
    "OpenBot installiert eine App namens OpenBot im Arbeitsbereich. Sie tritt allen öffentlichen Kanälen bei.",
  "connector.slack.connectStepBrowser": "Slack öffnet sich in deinem Browser",
  "connector.slack.connectStepAllow": "Wähle den Arbeitsbereich oben rechts und dann „Zulassen“",
  "connector.slack.connectStepReturn": "Dieser Dialog wird fortgesetzt, sobald Slack fertig ist",
  "connector.slack.connectInSlack": "In Slack verbinden",
  "connector.slack.connectWaiting": "Warten auf Slack. Schließe die Installation in deinem Browser ab.",
  "connector.slack.agentStepTitle": "Slack Orchestrator hinzufügen",
  "connector.slack.agentStepDescription":
    "Dieser neue Agent beantwortet alles, was Personen in {workspace} an @OpenBot senden.",
  "connector.slack.orchestratorName": "Slack Orchestrator",
  "connector.slack.orchestratorRole": "Antwortet in Slack und fragt das Team",
  "connector.slack.orchestratorDoesReceive": "Erhält jede Slack-Anfrage zuerst",
  "connector.slack.orchestratorDoesDelegate": "Gibt jede Aufgabe an den am besten geeigneten Agenten weiter",
  "connector.slack.orchestratorDoesAnswer": "Veröffentlicht die Antwort im Slack-Thread",
  "connector.slack.orchestratorModel": "Modell",
  "connector.slack.doneTitle": "OpenBot ist in {workspace}",
  "connector.slack.doneDescription":
    "Erwähne @OpenBot in einem öffentlichen Kanal oder sende ihm eine Direktnachricht.",
  "connector.slack.done": "Fertig",
  "connector.slack.disconnectTitle": "{workspace} trennen?",
  "connector.slack.disconnectDescription":
    "OpenBot antwortet nicht mehr in {workspace} und entfernt sein Slack-Token von diesem Computer.",
  "connector.slack.disconnectDescriptionHost":
    "OpenBot antwortet nicht mehr in {workspace} und entfernt sein Slack-Token von {host}.",
  "connector.slack.disconnectEffect":
    "Personen in {workspace} können deine Agenten nicht mehr über @OpenBot erreichen.",
  "connector.slack.removeEffectKept": "Die Unterhaltungen und der Slack Orchestrator bleiben in OpenBot erhalten.",
  "connector.slack.removeEffectDeleted": "Der Slack Orchestrator und seine Unterhaltungen werden aus OpenBot gelöscht.",
  "connector.slack.keep": "Verbunden lassen",
  "connector.slack.close": "Schließen",
  "connector.slack.addWorkspace": "Arbeitsbereich hinzufügen",
  "connector.slack.limitReached": {
    one: "Du kannst höchstens {count} Arbeitsbereich verbinden.",
    other: "Du kannst höchstens {count} Arbeitsbereiche verbinden.",
  },
  "connector.slack.summaryMany": {
    one: "{count} Arbeitsbereich · Slack Orchestrator antwortet",
    other: "{count} Arbeitsbereiche · Slack Orchestrator antwortet",
  },
  "connector.discord.title": "Discord",
  "connector.discord.description":
    "Personen erwähnen @OpenBot in einem Kanal eines Discord-Servers. Der Discord Orchestrator fragt den passenden Agenten und antwortet.",
  "connector.discord.statusConnected": "Verbunden",
  "connector.discord.statusAttention": "Handlungsbedarf",
  "connector.discord.summaryConnected": "{workspace} · Discord Orchestrator antwortet",
  "connector.discord.summaryNoAgent": "{workspace} · Noch kein Agent antwortet",
  "connector.discord.attentionTitle": {
    one: "{count} Discord-Server benötigt Aufmerksamkeit",
    other: "{count} Discord-Server benötigen Aufmerksamkeit",
  },
  "connector.discord.attentionDescription": "Der Status unten zeigt, was zu tun ist.",
  "connector.discord.connect": "Discord verbinden",
  "connector.discord.addAgent": "Agenten hinzufügen",
  "connector.discord.actionFailed": "Discord hat die Änderung nicht angenommen",
  "connector.discord.workspaceTitle": "Discord-Server",
  "connector.discord.workspaceDescription": "Erwähne @OpenBot in einem Kanal. Antworte OpenBot, um fortzufahren.",
  "connector.discord.disconnectWorkspace": "Trennen",
  "connector.discord.disconnectAllTitle": "Discord trennen",
  "connector.discord.disconnectAllSummary":
    "Alle Server werden getrennt. Niemand erreicht deine Agenten dann noch über @OpenBot.",
  "connector.discord.disconnectAllSummaryOrchestrator":
    "Alle Server werden getrennt. Der Discord Orchestrator und seine Unterhaltungen werden aus OpenBot gelöscht.",
  "connector.discord.missingScopes":
    "OpenBot hat diese Berechtigungen in Discord nicht: {scopes}. Trenne den Discord-Server und verbinde ihn erneut.",
  "connector.discord.retryAt": "Discord hat OpenBot gebeten zu warten. OpenBot versucht es um {time} erneut.",
  "connector.discord.reconnect": "Neu verbinden",
  "connector.discord.pause": "Pausieren",
  "connector.discord.resume": "Fortsetzen",
  "connector.discord.rowAction": "{action}: {name}",
  "connector.discord.orchestratorTitle": "Discord Orchestrator",
  "connector.discord.orchestratorDescription":
    "Dieser Agent erhält jede Anfrage aus Discord. Kurze Anfragen beantwortet er selbst. Andere Aufgaben gibt er an den passenden Agenten weiter und sendet die Antwort im Kanal.",
  "connector.discord.orchestratorNone": "Noch kein Agent antwortet",
  "connector.discord.orchestratorNoneDescription":
    "Füge den Discord Orchestrator hinzu, sonst erhält Discord keine Antwort.",
  "connector.discord.channelsNote": "OpenBot sieht die Kanäle, die seine Rolle sehen darf.",
  "connector.discord.stepWorkspace": "Discord-Server",
  "connector.discord.stepAgent": "Agent",
  "connector.discord.connectTitle": "Discord-Server verbinden",
  "connector.discord.connectDescription": "OpenBot fügt dem Discord-Server einen Bot namens OpenBot hinzu.",
  "connector.discord.connectStepBrowser": "Discord öffnet sich in deinem Browser",
  "connector.discord.connectStepAllow": "Wähle den Server und dann „Autorisieren“",
  "connector.discord.connectStepReturn": "Dieser Dialog wird fortgesetzt, sobald Discord fertig ist",
  "connector.discord.connectInDiscord": "In Discord verbinden",
  "connector.discord.connectWaiting": "Warten auf Discord. Schließe die Autorisierung in deinem Browser ab.",
  "connector.discord.agentStepTitle": "Discord Orchestrator hinzufügen",
  "connector.discord.agentStepDescription":
    "Dieser neue Agent beantwortet alles, was Personen in {workspace} an @OpenBot senden.",
  "connector.discord.orchestratorName": "Discord Orchestrator",
  "connector.discord.orchestratorRole": "Antwortet in Discord und fragt das Team",
  "connector.discord.orchestratorDoesReceive": "Erhält jede Discord-Anfrage zuerst",
  "connector.discord.orchestratorDoesDelegate": "Gibt jede Aufgabe an den am besten geeigneten Agenten weiter",
  "connector.discord.orchestratorDoesAnswer": "Sendet die Antwort im Discord-Kanal",
  "connector.discord.orchestratorModel": "Modell",
  "connector.discord.doneTitle": "OpenBot ist in {workspace}",
  "connector.discord.doneDescription": "Erwähne @OpenBot in einem Kanal. Antworte OpenBot, um fortzufahren.",
  "connector.discord.done": "Fertig",
  "connector.discord.disconnectTitle": "{workspace} trennen?",
  "connector.discord.disconnectDescription":
    "OpenBot antwortet nicht mehr in {workspace} und entfernt die Discord-Verbindung von diesem Computer.",
  "connector.discord.disconnectDescriptionHost":
    "OpenBot antwortet nicht mehr in {workspace} und entfernt die Discord-Verbindung von {host}.",
  "connector.discord.disconnectEffect":
    "Personen in {workspace} können deine Agenten nicht mehr über @OpenBot erreichen.",
  "connector.discord.removeEffectKept": "Die Unterhaltungen und der Discord Orchestrator bleiben in OpenBot erhalten.",
  "connector.discord.removeEffectDeleted":
    "Der Discord Orchestrator und seine Unterhaltungen werden aus OpenBot gelöscht.",
  "connector.discord.keep": "Verbunden lassen",
  "connector.discord.close": "Schließen",
  "connector.discord.addWorkspace": "Discord-Server hinzufügen",
  "connector.discord.limitReached": {
    one: "Du kannst höchstens {count} Discord-Server verbinden.",
    other: "Du kannst höchstens {count} Discord-Server verbinden.",
  },
  "connector.discord.summaryMany": {
    one: "{count} Discord-Server · Discord Orchestrator antwortet",
    other: "{count} Discord-Server · Discord Orchestrator antwortet",
  },
  "connector.discord.accessTitle": "Wer OpenBot nutzen kann",
  "connector.discord.accessDescription": "OpenBot antwortet nur diesen Personen. Erwähnungen von anderen ignoriert es.",
  "connector.discord.accessEveryone": "Alle auf dem Server",
  "connector.discord.accessEveryoneDescription":
    "Jeder, der in einem Kanal schreiben kann, den OpenBot sieht, kann es erwähnen.",
  "connector.discord.accessRoles": "Mitglieder mit {roles}",
  "connector.discord.accessChoose": "Rollen wählen",
  "connector.discord.accessDialogTitle": "Wer kann OpenBot in {workspace} nutzen?",
  "connector.discord.accessDialogDescription": "Ohne ausgewählte Rolle können alle OpenBot erwähnen.",
  "connector.discord.accessLoading": "Rollen werden geladen…",
  "connector.discord.accessLoadFailed": "Discord-Rollen wurden nicht geladen",
  "connector.discord.accessNoRoles": "Dieser Server hat keine Rollen zur Auswahl.",
  "connector.discord.accessRoleDeleted": "{role} (gelöscht)",
  "connector.discord.accessSave": "Speichern",
  "connector.discord.accessHostUpdate": "Aktualisiere OpenBot auf {host}, um Rollen zu wählen.",
  "connector.telegram.title": "Telegram",
  "connector.telegram.description":
    "Füge den OpenBot-Bot zu einer Telegram-Gruppe hinzu oder öffne einen direkten Chat mit ihm. Der Telegram-Orchestrator fragt den passenden Agenten und antwortet.",
  "connector.telegram.statusConnected": "Verbunden",
  "connector.telegram.statusAttention": "Handlungsbedarf",
  "connector.telegram.summaryConnected": {
    one: "{count} Chat · Telegram-Orchestrator antwortet",
    other: "{count} Chats · Telegram-Orchestrator antwortet",
  },
  "connector.telegram.summaryNoAgent": {
    one: "{count} Chat · Noch kein Agent antwortet",
    other: "{count} Chats · Noch kein Agent antwortet",
  },
  "connector.telegram.attentionTitle": {
    one: "{count} Chat erfordert Aufmerksamkeit",
    other: "{count} Chats erfordern Aufmerksamkeit",
  },
  "connector.telegram.attentionDescription": "Der Status unten zeigt, was zu tun ist.",
  "connector.telegram.connect": "Telegram verbinden",
  "connector.telegram.addAgent": "Agenten hinzufügen",
  "connector.telegram.actionFailed": "Telegram hat die Änderung nicht akzeptiert",
  "connector.telegram.chatsTitle": "Chats",
  "connector.telegram.groupDescription": "Personen erwähnen den Bot oder antworten auf seine Nachrichten.",
  "connector.telegram.directDescription": "Jede Nachricht in diesem Chat geht an den Telegram-Orchestrator.",
  "connector.telegram.helpRemoved":
    "Der Bot wurde entfernt, oder die Gruppe wurde zur Supergruppe. Verknüpfe sie neu mit „Chat verknüpfen“.",
  "connector.telegram.helpRelayUnavailable":
    "OpenBot kann auf diesem Computer keine Telegram-Nachrichten empfangen. Melde dich an, gib diesem Computer in den Servereinstellungen einen Namen und lass OpenBot geöffnet.",
  "connector.telegram.helpRelayUnavailableHost":
    "OpenBot auf {host} kann keine Telegram-Nachrichten empfangen. Melde dich auf {host} an, gib dem Server in den Servereinstellungen einen Namen und lass OpenBot geöffnet.",
  "connector.telegram.helpError": "OpenBot kann diesen Chat nicht erreichen. Verbinde ihn erneut oder trenne den Chat.",
  "connector.telegram.helpNotLinked":
    "Dieser Chat ist nicht mit diesem Server verknüpft. Wähle „Neu verbinden“, um ihn zu verknüpfen.",
  "connector.telegram.retryAt": "Telegram hat OpenBot gebeten zu warten. Neuer Versuch um {time}.",
  "connector.telegram.pause": "Pausieren",
  "connector.telegram.resume": "Fortsetzen",
  "connector.telegram.reconnect": "Neu verbinden",
  "connector.telegram.disconnectChat": "Trennen",
  "connector.telegram.disconnectAllTitle": "Telegram trennen",
  "connector.telegram.disconnectAllSummary":
    "Alle Chats werden getrennt. Niemand erreicht deine Agenten dann noch über den OpenBot-Bot.",
  "connector.telegram.disconnectAllSummaryOrchestrator":
    "Alle Chats werden getrennt. Der Telegram-Orchestrator und seine Unterhaltungen werden aus OpenBot gelöscht.",
  "connector.telegram.rowAction": "{action}: {name}",
  "connector.telegram.linkChat": "Chat verknüpfen",
  "connector.telegram.addToGroup": "Zu Gruppe hinzufügen",
  "connector.telegram.openDirectChat": "Direkten Chat öffnen",
  "connector.telegram.orchestratorTitle": "Telegram-Orchestrator",
  "connector.telegram.orchestratorDescription":
    "Dieser Agent empfängt die Nachrichten für OpenBot aus all deinen Telegram-Chats. Kurze beantwortet er selbst, andere Aufgaben gibt er an den passenden Agenten weiter und postet die Antwort im Chat.",
  "connector.telegram.orchestratorNone": "Noch kein Agent antwortet",
  "connector.telegram.orchestratorNoneDescription":
    "Füge den Telegram-Orchestrator hinzu, sonst bekommt Telegram keine Antwort.",
  "connector.telegram.mentionNote":
    "Erwähne den Bot in einer Gruppe oder antworte auf seine Nachrichten. In einem direkten Chat geht jede Nachricht an den Bot.",
  "connector.telegram.stepChat": "Chat",
  "connector.telegram.stepAgent": "Agent",
  "connector.telegram.connectTitle": "Telegram-Chat verknüpfen",
  "connector.telegram.connectDescription":
    "Füge den OpenBot-Bot zu einer Gruppe hinzu oder öffne einen direkten Chat mit ihm. Ein Bot bedient all deine Chats.",
  "connector.telegram.connectStepBrowser": "Telegram wird in deinem Browser geöffnet",
  "connector.telegram.connectStepPick": "Wähle die Gruppe aus oder tippe im direkten Chat auf „Starten“",
  "connector.telegram.connectStepReturn": "Dieser Dialog geht weiter, sobald der Chat verknüpft ist",
  "connector.telegram.connectWaiting": "Warten auf Telegram. Wähle den Chat in Telegram aus.",
  "connector.telegram.agentStepTitle": "Telegram-Orchestrator hinzufügen",
  "connector.telegram.agentStepDescription":
    "Dieser neue Agent beantwortet die Nachrichten für OpenBot in {chat} und in jedem Chat, den du später verknüpfst.",
  "connector.telegram.orchestratorName": "Telegram-Orchestrator",
  "connector.telegram.orchestratorRole": "Antwortet in Telegram und fragt das Team",
  "connector.telegram.orchestratorDoesReceive": "Empfängt jede Telegram-Nachricht für OpenBot zuerst",
  "connector.telegram.orchestratorDoesDelegate": "Gibt jede Aufgabe an den am besten passenden Agenten weiter",
  "connector.telegram.orchestratorDoesAnswer": "Postet die Antwort im Telegram-Chat",
  "connector.telegram.orchestratorModel": "Modell",
  "connector.telegram.doneTitle": "OpenBot ist in {chat}",
  "connector.telegram.done": "Fertig",
  "connector.telegram.disconnectTitle": "{chat} trennen?",
  "connector.telegram.leaveDescription": "Der OpenBot-Bot verlässt {chat}, und OpenBot antwortet dort nicht mehr.",
  "connector.telegram.disconnectEffect":
    "Personen in {chat} können deine Agenten nicht mehr über den OpenBot-Bot erreichen.",
  "connector.telegram.removeEffectKept": "Die Unterhaltungen und der Telegram-Orchestrator bleiben in OpenBot.",
  "connector.telegram.removeEffectDeleted":
    "Das ist der letzte Chat, daher werden der Telegram-Orchestrator und seine Unterhaltungen aus OpenBot gelöscht.",
  "connector.telegram.keep": "Verbunden lassen",
  "connector.telegram.close": "Schließen",
  "connector.whatsapp.title": "WhatsApp",
  "connector.whatsapp.description":
    "Verknüpfe eine WhatsApp-Nummer mit diesem Computer. Der WhatsApp-Orchestrator fragt den passenden Agenten und antwortet.",
  "connector.whatsapp.descriptionHost":
    "Verknüpfe eine WhatsApp-Nummer mit diesem Server. Der WhatsApp-Orchestrator fragt den passenden Agenten und antwortet.",
  "connector.whatsapp.statusConnected": "Verbunden",
  "connector.whatsapp.statusAttention": "Handlungsbedarf",
  "connector.whatsapp.summaryConnected": {
    one: "{count} Nummer · WhatsApp-Orchestrator antwortet",
    other: "{count} Nummern · WhatsApp-Orchestrator antwortet",
  },
  "connector.whatsapp.summaryNoAgent": {
    one: "{count} Nummer · Noch kein Agent antwortet",
    other: "{count} Nummern · Noch kein Agent antwortet",
  },
  "connector.whatsapp.attentionTitle": {
    one: "{count} Nummer erfordert Aufmerksamkeit",
    other: "{count} Nummern erfordern Aufmerksamkeit",
  },
  "connector.whatsapp.attentionDescription": "Der Status unten zeigt, was zu tun ist.",
  "connector.whatsapp.connect": "WhatsApp verknüpfen",
  "connector.whatsapp.addAgent": "Agenten hinzufügen",
  "connector.whatsapp.actionFailed": "WhatsApp hat die Änderung nicht akzeptiert",
  "connector.whatsapp.numbersTitle": "Nummern",
  "connector.whatsapp.linkNumber": "Nummer verknüpfen",
  "connector.whatsapp.ownNumberNote":
    "Dein Chat „Nachricht an dich selbst“ und die Personen, die du zulässt, erreichen OpenBot.",
  "connector.whatsapp.dedicatedNote":
    "Dein Chat „Nachricht an dich selbst“ und die Personen, die du zulässt, erreichen OpenBot. Andere Personen bekommen einen Code, den sie dir geben.",
  "connector.whatsapp.helpLoggedOut":
    "WhatsApp hat diesen Computer aus den verknüpften Geräten entfernt. Verknüpfe die Nummer erneut.",
  "connector.whatsapp.helpLoggedOutHost":
    "WhatsApp hat diesen Server aus den verknüpften Geräten entfernt. Verknüpfe die Nummer erneut.",
  "connector.whatsapp.helpError":
    "OpenBot kann WhatsApp unter dieser Nummer nicht erreichen. Verbinde sie erneut oder trenne die Nummer.",
  "connector.whatsapp.helpKeysUnreadable":
    "OpenBot kann die gespeicherten Schlüssel dieser Nummer nicht lesen. Verknüpfe die Nummer erneut.",
  "connector.whatsapp.retryAt": "WhatsApp hat OpenBot gebeten zu warten. Neuer Versuch um {time}.",
  "connector.whatsapp.pause": "Pausieren",
  "connector.whatsapp.resume": "Fortsetzen",
  "connector.whatsapp.reconnect": "Neu verbinden",
  "connector.whatsapp.linkAgain": "Neu verknüpfen",
  "connector.whatsapp.disconnect": "Trennen",
  "connector.whatsapp.disconnectAllTitle": "WhatsApp trennen",
  "connector.whatsapp.disconnectAllSummary":
    "Alle Nummern werden getrennt. Niemand erreicht deine Agenten dann noch über WhatsApp.",
  "connector.whatsapp.disconnectAllSummaryOrchestrator":
    "Alle Nummern werden getrennt. Der WhatsApp-Orchestrator und seine Unterhaltungen werden aus OpenBot gelöscht.",
  "connector.whatsapp.rowAction": "{action}: {name}",
  "connector.whatsapp.ownNumber": "Private Nummer",
  "connector.whatsapp.ownNumberDescription":
    "Nur dein Chat „Nachricht an dich selbst“ und die Personen, die du zulässt, können schreiben. Andere bekommen keine Antwort. Wenn es aus ist, antwortet OpenBot unbekannten Personen mit einem Code.",
  "connector.whatsapp.workingMessage": "Nachricht „Wird bearbeitet…“",
  "connector.whatsapp.workingMessageDescription":
    "OpenBot sendet sie, während der Agent arbeitet, und ersetzt sie dann durch die Antwort. Eine Anfrage, die auf eine frühere wartet, bekommt auch eine Wartemeldung. Nur dein Chat „Nachricht an dich selbst“ bekommt diese Meldungen, andere Chats und Gruppen nicht. Schalte sie aus, um nur die Antwort zu senden.",
  "connector.whatsapp.statusReactions": "Status-Reaktionen",
  "connector.whatsapp.statusReactionsDescription":
    "OpenBot reagiert mit 👀, wenn eine Nachricht ankommt, und mit ✅, wenn die Antwort fertig ist. Schalte sie aus, um keine Reaktionen zu senden.",
  "connector.whatsapp.privateGroupFailures": "Fehlermeldungen aus Gruppen privat senden",
  "connector.whatsapp.privateGroupFailuresDescription":
    "OpenBot sendet die Meldung mit Gruppenname und Uhrzeit an „Nachricht an dich selbst“. Die Gruppe erhält weder die Meldung noch eine ❌-Reaktion.",
  "connector.whatsapp.failureLanguage": "Sprache der Meldung",
  "connector.whatsapp.failureText": "Eigene Fehlermeldung",
  "connector.whatsapp.failureTextDescription":
    "Lass dieses Feld leer, um die Standardmeldung in der gewählten Sprache zu verwenden.",
  "connector.whatsapp.orchestratorTitle": "WhatsApp-Orchestrator",
  "connector.whatsapp.orchestratorDescription":
    "Dieser Agent empfängt die Nachrichten für OpenBot von all deinen verknüpften Nummern. Kurze beantwortet er selbst, andere Aufgaben gibt er an den passenden Agenten weiter und antwortet in WhatsApp.",
  "connector.whatsapp.orchestratorNone": "Noch kein Agent antwortet",
  "connector.whatsapp.orchestratorNoneDescription":
    "Füge den WhatsApp-Orchestrator hinzu, sonst bekommt WhatsApp keine Antwort.",
  "connector.whatsapp.note":
    "Schreibe auf deiner privaten Nummer in deinen Chat „Nachricht an dich selbst“. Die Personen, die du zulässt, schreiben an die Nummer.",
  "connector.whatsapp.stepNumber": "Nummer",
  "connector.whatsapp.stepAgent": "Agent",
  "connector.whatsapp.connectTitle": "WhatsApp verknüpfen",
  "connector.whatsapp.connectDescription":
    "Wähle die Nummer und verknüpfe dann diesen Computer über WhatsApp auf deinem Telefon.",
  "connector.whatsapp.connectDescriptionHost":
    "Wähle die Nummer und verknüpfe dann diesen Server über WhatsApp auf deinem Telefon.",
  "connector.whatsapp.kindLabel": "Nummer",
  "connector.whatsapp.kindPersonal": "Meine private Nummer",
  "connector.whatsapp.kindPersonalDescription":
    "OpenBot antwortet nur dir in „Nachricht an dich selbst“ und den Personen, die du zulässt. Andere Personen bekommen keine Antwort.",
  "connector.whatsapp.kindDedicated": "Eine Nummer nur für OpenBot",
  "connector.whatsapp.kindDedicatedDescription":
    "OpenBot antwortet von dieser Nummer jeder unbekannten Person mit einem Code, den sie dir gibt. Du genehmigst sie hier.",
  "connector.whatsapp.methodLabel": "Verknüpfungsart",
  "connector.whatsapp.methodQr": "QR-Code",
  "connector.whatsapp.methodCode": "Kopplungscode",
  "connector.whatsapp.phoneLabel": "Telefonnummer",
  "connector.whatsapp.phoneDescription": "Mit Ländervorwahl, z. B. +49 151 23456789.",
  "connector.whatsapp.phoneInvalid": "Gib die Telefonnummer mit Ländervorwahl ein.",
  "connector.whatsapp.showQr": "QR-Code anzeigen",
  "connector.whatsapp.getCode": "Code anfordern",
  "connector.whatsapp.starting": "WhatsApp wird nach einem Code gefragt…",
  "connector.whatsapp.connectStepOpen": "Öffne WhatsApp auf deinem Telefon",
  "connector.whatsapp.connectStepDevices":
    "Tippe auf „Einstellungen“, dann „Verknüpfte Geräte“, dann „Gerät hinzufügen“",
  "connector.whatsapp.connectStepScan": "Richte das Telefon auf diesen Code",
  "connector.whatsapp.connectWaiting": "Warten auf das Telefon. Der Code ändert sich etwa alle 20 Sekunden.",
  "connector.whatsapp.qrLabel": "WhatsApp-Verknüpfungscode",
  "connector.whatsapp.codeStepDevices": "Öffne in WhatsApp „Verknüpfte Geräte“ und tippe auf „Gerät hinzufügen“",
  "connector.whatsapp.codeStepPhone": "Tippe auf „Stattdessen mit Telefonnummer verknüpfen“",
  "connector.whatsapp.codeStepType": "Gib diesen Code auf dem Telefon ein",
  "connector.whatsapp.codeLabel": "Kopplungscode {code}",
  "connector.whatsapp.copyCode": "Code kopieren",
  "connector.whatsapp.codeWaiting": "Warten auf das Telefon.",
  "connector.whatsapp.failedTitle": "WhatsApp wurde nicht verknüpft",
  "connector.whatsapp.failedTimeout": "Der Code ist abgelaufen, bevor das Telefon ihn verwendet hat.",
  "connector.whatsapp.failedRefused":
    "WhatsApp hat die Verknüpfung abgelehnt. Warte ein paar Minuten und versuche es dann erneut.",
  "connector.whatsapp.failedBusy": "Eine andere Verknüpfung läuft. Warte, bis sie endet, und versuche es dann erneut.",
  "connector.whatsapp.failedUnavailable": "OpenBot kann WhatsApp nicht erreichen. Prüfe die Internetverbindung.",
  "connector.whatsapp.tryAgain": "Wiederholen",
  "connector.whatsapp.agentStepTitle": "WhatsApp-Orchestrator hinzufügen",
  "connector.whatsapp.agentStepDescription":
    "Dieser neue Agent beantwortet die Nachrichten für OpenBot unter {number} und unter jeder Nummer, die du später verknüpfst.",
  "connector.whatsapp.orchestratorName": "WhatsApp-Orchestrator",
  "connector.whatsapp.orchestratorRole": "Antwortet in WhatsApp und fragt das Team",
  "connector.whatsapp.orchestratorDoesReceive": "Empfängt jede WhatsApp-Nachricht für OpenBot zuerst",
  "connector.whatsapp.orchestratorDoesDelegate": "Gibt jede Aufgabe an den am besten passenden Agenten weiter",
  "connector.whatsapp.orchestratorDoesAnswer": "Antwortet im WhatsApp-Chat",
  "connector.whatsapp.orchestratorModel": "Modell",
  "connector.whatsapp.doneTitle": "OpenBot ist mit {number} verknüpft",
  "connector.whatsapp.done": "Fertig",
  "connector.whatsapp.disconnectTitle": "{number} trennen?",
  "connector.whatsapp.disconnectDescription":
    "OpenBot meldet sich unter {number} von WhatsApp ab. War OpenBot aus, entferne das Gerät auch in WhatsApp > Verknüpfte Geräte.",
  "connector.whatsapp.disconnectEffect": "Personen können deine Agenten nicht mehr über {number} erreichen.",
  "connector.whatsapp.removeEffectKept": "Die Unterhaltungen und der WhatsApp-Orchestrator bleiben in OpenBot.",
  "connector.whatsapp.removeEffectDeleted":
    "Das ist die letzte Nummer, daher werden der WhatsApp-Orchestrator und seine Unterhaltungen aus OpenBot gelöscht.",
  "connector.whatsapp.keep": "Verknüpft lassen",
  "connector.whatsapp.close": "Schließen",
  "connector.whatsapp.sendersTitle": "Wer an {number} schreiben kann",
  "connector.whatsapp.sendersDescription": "Diese Kontakte und Gruppen können deinen Agenten Aufgaben geben.",
  "connector.whatsapp.sendersEmpty": "Nur du kannst schreiben. Füge einen Kontakt oder eine Gruppe hinzu.",
  "connector.whatsapp.sendersLimit": "Eine Nummer kann bis zu {count} Kontakte und Gruppen zulassen.",
  "connector.whatsapp.senderGroup": "Gruppe",
  "connector.whatsapp.removeSender": "Entfernen",
  "connector.whatsapp.senderAccess": "Zugriff für {name}",
  "connector.whatsapp.senderReplies": "Kann Aufgaben geben",
  "connector.whatsapp.senderReadOnly": "Nur lesen",
  "connector.whatsapp.senderMentions": "Nur Erwähnungen",
  "connector.whatsapp.senderEveryMessage": "Jede Nachricht",
  "connector.whatsapp.addContact": "Kontakt hinzufügen",
  "connector.whatsapp.addGroup": "Gruppe hinzufügen",
  "connector.whatsapp.contactTitle": "Kontakt hinzufügen",
  "connector.whatsapp.contactDescription": "Diese Person kann deinen Agenten über WhatsApp Aufgaben geben.",
  "connector.whatsapp.contactName": "Name",
  "connector.whatsapp.contactNameDescription": "Optional. Ohne Namen zeigt die Liste die Telefonnummer.",
  "connector.whatsapp.add": "Hinzufügen",
  "connector.whatsapp.groupTitle": "Gruppe hinzufügen",
  "connector.whatsapp.groupDescription":
    "Personen in dieser Gruppe können deinen Agenten Aufgaben geben, wenn sie die Nummer erwähnen oder auf ihre Nachrichten antworten.",
  "connector.whatsapp.groupSearch": "Gruppen suchen",
  "connector.whatsapp.groupsLoading": "Gruppen werden gelesen…",
  "connector.whatsapp.groupsLoadFailed": "OpenBot konnte die Gruppen nicht lesen",
  "connector.whatsapp.groupsEmpty": "Diese Nummer ist in keiner Gruppe.",
  "connector.whatsapp.groupsNoMatch": "Keine Gruppe hat diesen Namen.",
  "connector.whatsapp.groupAdded": "Hinzugefügt",
  "connector.whatsapp.requestsTitle": "Anfragen für {number}",
  "connector.whatsapp.requestsDescription":
    "Diese Personen haben an die Nummer geschrieben und einen Code bekommen. Genehmige eine Person nur, wenn sie dir denselben Code gegeben hat. Wenn du eine Anfrage ablehnst, kann die Person erneut schreiben und bekommt einen neuen Code.",
  "connector.whatsapp.requestsEmpty": "Keine Anfragen.",
  "connector.whatsapp.requestDetail": "Code {code} · {number}",
  "connector.whatsapp.approve": "Genehmigen",
  "connector.whatsapp.deny": "Ablehnen",
  "connector.whatsapp.deniedToast": "Anfrage von {name} abgelehnt",
  "connector.whatsapp.deniedToastDetail": "Wenn diese Person erneut schreibt, erscheint hier eine neue Anfrage.",
  "connector.onePassword.title": "1Password",
  "connector.onePassword.description":
    "Teile einen eigenen 1Password-Tresor über ein Dienstkonto mit OpenBot. So können sich Agenten im OpenBot-Browser auf Websites anmelden.",
  "connector.onePassword.howItWorks":
    "Beim Verbinden werden in deinem 1Password-Konto ein Tresor „Shared with OpenBot“ und ein Dienstkonto erstellt, das nur diesen Tresor lesen kann. OpenBot füllt gespeicherte Anmeldedaten in seinem Browser auf diesem Computer aus. Nur Einträge, die du in diesen Tresor verschiebst, werden geteilt. Agenten sehen niemals ein Passwort.",
  "connector.onePassword.connect": "1Password verbinden",
  "connector.onePassword.setupTitle": "Einrichten",
  "connector.onePassword.stepCliTitle": "1Password CLI installieren",
  "connector.onePassword.stepCliChecking": "1Password CLI wird auf diesem Computer gesucht",
  "connector.onePassword.stepCliInstalling": "1Password CLI wird von 1Password heruntergeladen",
  "connector.onePassword.stepCliReady": "Version {version} ist installiert.",
  "connector.onePassword.stepCliMissing":
    "OpenBot lädt sie von 1Password in seinen eigenen Ordner herunter. Dafür ist kein Administratorpasswort erforderlich.",
  "connector.onePassword.stepCliManual":
    "OpenBot kann sie auf diesem Computer nicht installieren. Installiere sie über 1Password und kehre dann zu dieser Seite zurück.",
  "connector.onePassword.installCli": "Installieren",
  "connector.onePassword.stepAppTitle": "CLI-Integration aktivieren",
  "connector.onePassword.stepAppDescription":
    "Öffne in der 1Password-App Einstellungen > Entwickler und aktiviere „In 1Password CLI integrieren“.",
  "connector.onePassword.stepAppReady": "Die 1Password-App erlaubt der CLI, den geteilten Tresor zu erstellen.",
  "connector.onePassword.openApp": "1Password öffnen",
  "connector.onePassword.openAppFailed": "OpenBot konnte 1Password nicht öffnen.",
  "connector.onePassword.checkAgain": "Erneut prüfen",
  "connector.onePassword.stepVaultTitle": "Geteilten Tresor erstellen",
  "connector.onePassword.stepVaultDescription":
    "OpenBot erstellt den Tresor „Shared with OpenBot“ und ein Dienstkonto, das ihn nur lesen kann. 1Password bittet dich um Bestätigung.",
  "connector.onePassword.useTokenDescription":
    "Füge statt dieser Schritte ein Dienstkonto-Token von 1Password.com ein.",
  "connector.onePassword.useTokenAction": "Token verwenden",
  "connector.onePassword.tokenLabel": "Dienstkonto-Token",
  "connector.onePassword.tokenPlaceholder": "ops_…",
  "connector.onePassword.connectWithToken": "Verbinden",
  "connector.onePassword.approveInApp": "Bestätige die Anfrage in der 1Password-App",
  "connector.onePassword.cancel": "Abbrechen",
  "connector.onePassword.chooseAccountTitle": "Konto auswählen",
  "connector.onePassword.chooseAccountDescription":
    "OpenBot erstellt den geteilten Tresor in dem Konto, das du auswählst.",
  "connector.onePassword.useAccount": "Dieses Konto verwenden",
  "connector.onePassword.vaultTitle": "Geteilter Tresor",
  "connector.onePassword.vaultDescription":
    "Verschiebe Anmeldedaten in diesen Tresor in 1Password, damit Agenten sie verwenden können. Entferne sie, um die Nutzung zu beenden.",
  "connector.onePassword.loginsLoading": "Anmeldedaten werden aus 1Password gelesen",
  "connector.onePassword.loginCount": {
    one: "{count} Anmeldung",
    other: "{count} Anmeldungen",
  },
  "connector.onePassword.disconnect": "Trennen",
  "connector.onePassword.disconnectTitle": "1Password trennen",
  "connector.onePassword.disconnectSummary":
    "OpenBot entfernt das Token. Der Tresor und das Dienstkonto bleiben in 1Password erhalten. Entferne sie dort, wenn du sie nicht mehr benötigst.",
  "connector.onePassword.actionFailed": "OpenBot konnte die 1Password-Verbindung nicht ändern.",
  "connector.onePassword.statusConnected": "Verbunden",
  "connector.onePassword.statusConnecting": "Wird verbunden",
  "connector.onePassword.descriptionHost":
    "Teile einen eigenen 1Password-Tresor über ein Dienstkonto mit OpenBot auf {host}, damit Agenten auf {host} sich in seinem Browser bei Websites anmelden können.",
  "connector.onePassword.howItWorksHost":
    "{host} verbindet sich mit einem Dienstkonto-Token. Erstelle auf 1Password.com ein Dienstkonto, das nur den Tresor lesen kann, den du mit OpenBot teilst, und füge sein Token hier ein. {host} prüft das Token und speichert es; dieser Computer speichert es nicht. Agenten sehen nie ein Passwort.",
  "connector.onePassword.disconnectSummaryHost":
    "{host} vergisst das Token. Der Tresor und das Dienstkonto bleiben in 1Password; entferne sie dort, wenn du sie nicht mehr brauchst.",
  "connector.bitwarden.title": "Bitwarden",
  "connector.bitwarden.description": "Anmeldedaten aus Bitwarden im Browser ausfüllen.",
  "connector.bitwarden.setup":
    "Installiere die Bitwarden CLI und melde dich mit bw login an. Erstelle einen Ordner namens Shared with OpenBot und lege dort nur Anmeldedaten ab, die Agenten verwenden dürfen. Führe bw unlock --raw aus und füge den Sitzungsschlüssel unten ein. Füge nicht dein Master-Passwort ein.",
  "connector.bitwarden.scope":
    "Alle Agenten auf diesem Computer können passende Anmeldedaten in Shared with OpenBot verwenden. OpenBot verwendet exakte HTTPS-Ursprünge. Einträge, die eine Master-Passwort-Abfrage oder eine eigene URI-Abgleichsregel erfordern, werden nicht verwendet.",
  "connector.bitwarden.session":
    "Der Sitzungsschlüssel bleibt im Arbeitsspeicher. Verbinde dich erneut, wenn der Tresor 8 Stunden nicht verwendet wurde oder OpenBot beendet wurde. Trennen beendet den Zugriff von OpenBot. Andere Bitwarden-Clients werden dadurch nicht gesperrt.",
  "connector.bitwarden.sessionKey": "Bitwarden-Sitzungsschlüssel",
  "connector.bitwarden.connect": "Bitwarden verbinden",
  "connector.bitwarden.disconnect": "Bitwarden trennen",
  "connector.bitwarden.disconnectAction": "Trennen",
  "connector.bitwarden.disconnectSummary":
    "OpenBot vergisst den Sitzungsschlüssel. Agenten können keine Logins mehr aus Bitwarden ausfüllen. Andere Bitwarden-Clients bleiben entsperrt.",
  "connector.bitwarden.disconnectSummaryHost":
    "{host} entfernt den API-Schlüssel und das Master-Passwort. Agenten auf {host} können keine Logins mehr aus Bitwarden ausfüllen.",
  "connector.bitwarden.connected": "Verbunden",
  "connector.bitwarden.actionFailed": "OpenBot konnte die Bitwarden-Verbindung nicht ändern.",
  "connector.bitwarden.descriptionHost": "Browser-Anmeldungen auf {host} aus Bitwarden oder Vaultwarden ausfüllen.",
  "connector.bitwarden.setupHost":
    "{host} meldet sich mit seiner eigenen Bitwarden CLI an. Erstelle in deinem Tresor einen Ordner mit dem Namen Shared with OpenBot und lege nur die Anmeldungen hinein, die Agenten verwenden dürfen. Öffne im Web-Tresor Einstellungen › Sicherheit › Schlüssel und zeige deinen API-Schlüssel an. Gib unten die Serveradresse, client_id, client_secret und dein Master-Passwort ein.",
  "connector.bitwarden.scopeHost":
    "Alle Agenten auf {host} können passende Anmeldungen in Shared with OpenBot verwenden. OpenBot verwendet exakte HTTPS-Ursprünge. Einträge mit Master-Passwort-Abfrage oder eigener URI-Erkennungsregel werden nicht verwendet.",
  "connector.bitwarden.sessionHost":
    "{host} speichert den API-Schlüssel und das Master-Passwort verschlüsselt, damit es nach einem Neustart wieder entsperren kann. Dieser Computer speichert sie nicht. Trennen entfernt sie von {host}. {host} muss die Serveradresse über HTTPS erreichen.",
  "connector.bitwarden.serverUrl": "Serveradresse",
  "connector.bitwarden.folderTitle": "Geteilter Ordner",
  "connector.bitwarden.folderDescription":
    "Verschiebe Anmeldedaten in diesen Ordner in Bitwarden, damit Agenten sie verwenden können. Entferne sie, um die Nutzung zu beenden.",
  "connector.bitwarden.folderName": "Shared with OpenBot",
  "connector.bitwarden.folderKind": "Ordner in Bitwarden",
  "connector.bitwarden.clientId": "API-Schlüssel client_id",
  "connector.bitwarden.clientSecret": "API-Schlüssel client_secret",
  "connector.bitwarden.masterPassword": "Master-Passwort",
  "connector.bitwarden.connecting": "Verbinden",
  "connector.protonPass.title": "Proton Pass",
  "connector.protonPass.description":
    "Agents melden sich bei Websites mit den Zugangsdaten aus einem geteilten Proton-Pass-Tresor an.",
  "connector.protonPass.descriptionHost":
    "Agents auf {host} melden sich bei Websites mit den Zugangsdaten aus einem geteilten Proton-Pass-Tresor an.",
  "connector.protonPass.connect": "Verbinden",
  "connector.protonPass.moreWays": "Weitere Verbindungswege",
  "connector.protonPass.useKey": "Zugriffsschlüssel verwenden",
  "connector.protonPass.keyLabel": "Zugriffsschlüssel",
  "connector.protonPass.keyPlaceholder": "pst_…",
  "connector.protonPass.setupTitle": "Einrichten",
  "connector.protonPass.setupDescription":
    "Verbinden öffnet die Proton-Anmeldung im Browser. Dann erstellt OpenBot den geteilten Tresor und behält nur einen Schlüssel mit Lesezugriff.",
  "connector.protonPass.setupDescriptionHost":
    "Verbinden öffnet die Proton-Anmeldung im Browser. Dann erstellt {host} den geteilten Tresor und behält nur einen Schlüssel mit Lesezugriff.",
  "connector.protonPass.vaultName": "Shared with OpenBot",
  "connector.protonPass.vaultSetup":
    "OpenBot erstellt diesen Tresor beim Verbinden. Verschieben Sie Zugangsdaten hinein, um sie zu teilen.",
  "connector.protonPass.showSteps": "Schritte zeigen",
  "connector.protonPass.stepsLabel": "Verbindungsschritte",
  "connector.protonPass.stepSignIn": "Anmelden",
  "connector.protonPass.stepVault": "Geteilten Tresor erstellen",
  "connector.protonPass.stepDone": "Fertig",
  "connector.protonPass.signInTitle": "Bei Proton anmelden",
  "connector.protonPass.signInStarting": "OpenBot startet die Anmeldung. Die Proton-Seite öffnet sich im Browser.",
  "connector.protonPass.signInDescription":
    "Die Anmeldung ist im Browser geöffnet. Proton fragt nach Ihrem Passwort und Ihrem zweiten Faktor.",
  "connector.protonPass.signInDescriptionHost":
    "Die Anmeldung für {host} ist im Browser geöffnet. Proton fragt nach Ihrem Passwort und Ihrem zweiten Faktor.",
  "connector.protonPass.extraPasswordDescription": "Proton Pass fragt nach Ihrem zusätzlichen Passwort.",
  "connector.protonPass.extraPasswordWrong": "Das zusätzliche Passwort ist falsch. Geben Sie es erneut ein.",
  "connector.protonPass.extraPasswordLabel": "Zusätzliches Passwort",
  "connector.protonPass.continue": "Weiter",
  "connector.protonPass.setupStepTitle": "Geteilter Tresor wird erstellt",
  "connector.protonPass.setupStepDescription":
    "OpenBot erstellt den Tresor „{vault}“ und einen Schlüssel mit Lesezugriff dafür. Dann meldet es Ihre Proton-Sitzung ab.",
  "connector.protonPass.doneTitle": "Proton Pass ist verbunden",
  "connector.protonPass.doneDescription":
    "Verschieben Sie Zugangsdaten nach „{vault}“, damit Agents sich damit anmelden können.",
  "connector.protonPass.failedTitle": "Proton Pass ist nicht verbunden",
  "connector.protonPass.copyLink": "Link kopieren",
  "connector.protonPass.linkCopied": "Kopiert",
  "connector.protonPass.openAgain": "Erneut öffnen",
  "connector.protonPass.done": "Fertig",
  "connector.protonPass.close": "Schließen",
  "connector.protonPass.statusConnecting": "Verbinden",
  "connector.protonPass.statusConnected": "Verbunden",
  "connector.protonPass.statusExpired": "Schlüssel abgelaufen",
  "connector.protonPass.expiredTitle": "Der Proton-Pass-Schlüssel ist abgelaufen",
  "connector.protonPass.expiredDescription":
    "Agents können sich erst wieder mit Ihren geteilten Zugangsdaten anmelden, wenn Sie sich erneut anmelden.",
  "connector.protonPass.reconnect": "Neu verbinden",
  "connector.protonPass.planTitle": "Proton Pass braucht einen Plan mit Pass Plus",
  "connector.protonPass.planDescription":
    "Die Proton Pass CLI braucht einen Proton-Plan, der Pass Plus enthält. Andere bezahlte Pläne wie Mail Plus enthalten sie nicht. Ändern Sie Ihren Plan und verbinden Sie dann erneut.",
  "connector.protonPass.vaultTitle": "Geteilter Tresor",
  "connector.protonPass.vaultDescription":
    "Agents können sich mit den Zugangsdaten in diesem Tresor anmelden. Verschieben Sie Zugangsdaten hinein, um sie zu teilen.",
  "connector.protonPass.loginCount": { one: "{count} Anmeldung", other: "{count} Anmeldungen" },
  "connector.protonPass.loginsLoading": "Zugangsdaten werden gezählt…",
  "connector.protonPass.keyExpires": "Nur Lesezugriff. Läuft am {date} ab.",
  "connector.protonPass.keyExpired": "Nur Lesezugriff. Am {date} abgelaufen.",
  "connector.protonPass.keyNoExpiry": "Nur Lesezugriff. Läuft nicht ab.",
  "connector.protonPass.disconnectTitle": "Proton Pass trennen",
  "connector.protonPass.disconnectSummary":
    "OpenBot löscht seinen Zugriffsschlüssel auf diesem Computer. Der Tresor und seine Zugangsdaten bleiben in Ihrem Proton-Konto.",
  "connector.protonPass.disconnectSummaryHost":
    "OpenBot löscht seinen Zugriffsschlüssel auf {host}. Der Tresor und seine Zugangsdaten bleiben in Ihrem Proton-Konto.",
  "connector.protonPass.disconnect": "Trennen",
  "connector.protonPass.actionFailed": "OpenBot konnte die Proton-Pass-Verbindung nicht ändern.",
} as const satisfies PartialTranslation<typeof source>;
