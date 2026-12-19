import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Programmeren",
  "marketplace.category.design": "Ontwerp",
  "marketplace.category.dataAnalytics": "Data en analyse",
  "marketplace.category.documents": "Documenten",
  "marketplace.category.productivity": "Productiviteit",
  "marketplace.category.research": "Onderzoek",
  "marketplace.category.automation": "Automatisering",
  "marketplace.category.other": "Overig",
  "marketplace.loadFailed": "Kan de marktplaats niet laden.",
  "marketplace.loading.skills": "Vaardigheden laden",
  "marketplace.loading.agents": "Agents laden",
  "marketplace.noMatch.skills": "Geen vaardigheden gevonden voor deze zoekopdracht.",
  "marketplace.noMatch.agents": "Geen agents gevonden voor deze zoekopdracht.",
  "marketplace.loadMore": "Meer laden",
  "marketplace.version": "Versie {version}",
  "marketplace.title": "Marktplaats",
  "marketplace.kinds": "Inhoudstypen in de marktplaats",
  "marketplace.tab.agents": "Agents",
  "marketplace.tab.skills": "Vaardigheden",
  "marketplace.tab.dashboards": "Dashboards",
  "marketplace.tab.themes": "Thema’s",
  "marketplace.description.dashboards": "Voeg een pagina toe aan het dashboard van een agent.",
  "marketplace.description.themes": "Wijzig de kleuren van OpenBot.",
  "marketplace.noMatch.dashboards": "Geen dashboards gevonden voor deze zoekopdracht.",
  "marketplace.noMatch.themes": "Geen thema’s gevonden voor deze zoekopdracht.",
  "marketplace.noMatch.showDashboards": { one: "Toon {count} dashboard", other: "Toon {count} dashboards" },
  "marketplace.noMatch.showThemes": { one: "Toon {count} thema", other: "Toon {count} thema’s" },
  "marketplace.empty.dashboards": "Er zijn nog geen dashboards op de Marktplaats.",
  "marketplace.empty.themes": "Er zijn nog geen thema’s op de Marktplaats.",
  "marketplace.community.title": "Community",
  "marketplace.community.missing": "Deze vermelding is niet meer beschikbaar.",
  "marketplace.community.use": "Gebruiken",
  "marketplace.community.useNamed": "{name} gebruiken",
  "marketplace.community.inUse": "In gebruik",
  "marketplace.community.connect": "Verbinden met {name}?",
  "marketplace.community.connectNotice":
    "Agenten kunnen gegevens naar deze server sturen en de tools ervan gebruiken. Maak alleen verbinding als je dit adres vertrouwt.",
  "marketplace.community.submissions": "Je inzendingen",
  "marketplace.community.signIn": "Meld je aan om iets ter beoordeling in te dienen.",
  "marketplace.community.refresh": "Inzendingen vernieuwen",
  "marketplace.community.submit": "Indienen",
  "marketplace.community.submitTitle": "Indienen bij de Marktplaats",
  "marketplace.community.submitNotice":
    "OpenBot beoordeelt de inhoud en je weergavenaam en publiceert beide na goedkeuring. Verwijder eerst alle geheimen en privégegevens.",
  "marketplace.community.submitReview": "Ter beoordeling indienen",
  "marketplace.community.edit": "Vermelding bewerken",
  "marketplace.community.newVersion": "Nieuwe versie",
  "marketplace.community.submitVersion": "Versie indienen",
  "marketplace.community.save": "Opslaan en indienen",
  "marketplace.community.revise": "Aanpassen",
  "marketplace.community.type": "Type",
  "marketplace.community.app": "App",
  "marketplace.community.name": "Naam",
  "marketplace.community.tagline": "Korte beschrijving",
  "marketplace.community.notes": "Wijzigingen",
  "marketplace.community.endpoint": "URL van MCP-server",
  "marketplace.community.urlHint": "Gebruik een openbaar HTTPS-adres zonder inloggegevens, query of fragment.",
  "marketplace.community.markdown": "Markdown voor dashboard",
  "marketplace.community.markdownHint":
    "Gebruik tekst, statistieken en grafieken. Laat HTML, afbeeldingen en actielinks weg.",
  "marketplace.community.import": "Bestand kiezen",
  "marketplace.community.palette": "Opgeslagen thema kiezen",
  "marketplace.community.themeFile": "Themabestand kiezen (.json)",
  "marketplace.community.versionHint": "Voer een versie in, zoals 1.0.0.",
  "marketplace.community.review": "Voortgang beoordeling",
  "marketplace.community.submitted": "Ingediend",
  "marketplace.community.inReview": "In beoordeling",
  "marketplace.community.changesRequested": "Wijzigingen gevraagd",
  "marketplace.community.listed": "Gepubliceerd",
  "marketplace.community.live": "Versie {version} blijft beschikbaar tot OpenBot de wijziging goedkeurt.",
  "marketplace.community.versions": "Versies",
  "marketplace.community.preview.agent": "Releasemanager",
  "marketplace.community.preview.question": "De releaseopmerkingen zijn klaar. Zal ik ze nu versturen?",
  "marketplace.community.preview.reply": "Ja, stuur ze naar het team.",
  "marketplace.community.preview.sent": "Naar het team verstuurd.",
  "marketplace.description.apps": "Koppel de tools en diensten waarmee je agents werken.",
  "marketplace.description.agents": "Kant-en-klare agents met eigen instructies en vaardigheden.",
  "marketplace.description.skills": "Instructies die een agent een taak of tool leren.",
  "marketplace.plugins.missing": "Deze plug-in staat niet in de OpenBot-catalogus.",
  "marketplace.agents.loadingDetail": "Agentgegevens laden…",
  "marketplace.agents.skills": "Vaardigheden",
  "marketplace.agents.routines": "Routines",
  "marketplace.agents.routineInactive": "Inactief",
  "marketplace.agents.by": "door {name}",
  "marketplace.agents.routineCount": { one: "{count} routine", other: "{count} routines" },
  "marketplace.agents.yours": "Je agents",
  "marketplace.agents.all": "Alle agents",
  "marketplace.agents.missing": "Deze agent staat niet in de Marktplaats.",
  "marketplace.agents.trust.reviewed":
    "Gemaakt door een andere OpenBot-gebruiker. OpenBot heeft hem beoordeeld voordat hij live ging.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Gemaakt door een andere OpenBot-gebruiker. OpenBot heeft hem beoordeeld voordat hij live ging. Na het toevoegen kan hij namens jou handelen.",
  "marketplace.agents.trust.pending": "Gedeeld door de maker voordat OpenBot hem beoordeelde.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Gedeeld door de maker voordat OpenBot hem beoordeelde. Na het toevoegen kan hij namens jou handelen.",
  "marketplace.agents.source.pending": "Nog niet beoordeeld",
  "marketplace.skill.loading": "Vaardigheid laden",
  "marketplace.try.readFailed": "OpenBot kan de vaardigheden van deze agent niet lezen. Probeer het opnieuw.",
  "marketplace.try.enable": "Schakel deze vaardigheid in bij de agentinstellingen om haar te proberen.",
  "marketplace.try.repair": "Herstel deze vaardigheid bij de agentinstellingen om haar te proberen.",
  "marketplace.try.update": "Werk deze vaardigheid bij om deze versie te proberen.",
  "marketplace.try.composerUnavailable": "Het invoerveld van de agent is niet beschikbaar.",
  "marketplace.open": "{name} openen",
  "marketplace.tab.apps": "Apps",
  "marketplace.crumbs.label": "Locatie",
  "marketplace.search.label": "Zoek in de marktplaats",
  "marketplace.search.placeholder": "Zoeken",
  "marketplace.installs": { one: "{installs} installatie", other: "{installs} installaties" },
  "marketplace.filter.clear": "Filters wissen",
  "marketplace.noMatch.apps": "Geen apps gevonden voor deze zoekopdracht.",
  "marketplace.noMatch.filters": "Niets komt overeen met de filters.",
  "marketplace.noMatch.showAgents": { one: "Toon {count} agent", other: "Toon {count} agents" },
  "marketplace.noMatch.showApps": { one: "Toon {count} app", other: "Toon {count} apps" },
  "marketplace.noMatch.showSkills": { one: "Toon {count} vaardigheid", other: "Toon {count} vaardigheden" },
  "marketplace.empty.agents": "Er staan nog geen agents in de marktplaats.",
  "marketplace.empty.apps": "Er staan nog geen apps in de marktplaats.",
  "marketplace.empty.skills": "Er staan nog geen vaardigheden in de marktplaats.",
  "marketplace.properties.creator": "Maker",
  "marketplace.properties.category": "Categorie",
  "marketplace.properties.version": "Versie",
  "marketplace.properties.updated": "Bijgewerkt",
  "marketplace.properties.installs": "Installaties",
  "marketplace.agent.add": "Toevoegen",
  "marketplace.agent.addNamed": "{name} toevoegen",
  "marketplace.agent.addAgent": "Agent toevoegen",
  "marketplace.agent.added": "Toegevoegd",
  "marketplace.agent.updateAvailable": "Update beschikbaar",
  "marketplace.agent.update": "Bijwerken",
  "marketplace.agent.openChat": "Open chat",
  "marketplace.app.connect": "Koppelen",
  "marketplace.app.reconnect": "Opnieuw koppelen",
  "marketplace.app.connectNamed": "{name} koppelen",
  "marketplace.app.reconnectNamed": "{name} opnieuw koppelen",
  "marketplace.app.connected": "Gekoppeld",
  "marketplace.app.attention": "Actie nodig",
  "marketplace.app.partialTitle": "{name} is niet compleet",
  "marketplace.app.partialDescription":
    "Sommige apps of vaardigheden ervan zijn niet geïnstalleerd. “Opnieuw koppelen” installeert ze.",
  "marketplace.app.pausedTitle": "{name} staat uit",
  "marketplace.app.pausedDescription": "Agents krijgen de tools van {name} niet. “Opnieuw koppelen” zet het aan.",
  "marketplace.app.notConnected": "Niet gekoppeld",
  "marketplace.app.paused": "Gepauzeerd",
  "marketplace.app.custom": "MCP-server",
  "marketplace.app.githubTagline": "Repository’s, issues en pull requests",
  "marketplace.app.onePasswordTagline": "Log in op sites met logins die je deelt",
  "marketplace.app.slackTagline": "Vermeldingen en privéberichten in Slack",
  "marketplace.app.discordTagline": "Vermeldingen en privéberichten in Discord",
  "marketplace.app.telegramTagline": "Groepen en privéchats in Telegram",
  "marketplace.app.whatsappTagline": "Je eigen chat en de mensen die je toestaat in WhatsApp",
  "marketplace.app.bitwardenTagline": "Log in op sites met logins uit een gedeelde map",
  "marketplace.app.protonPassTagline": "Log in op sites met logins uit een gedeelde kluis",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Reageer op een post op X met @openbot_ en een agent doet het werk",
  "marketplace.xApp.description":
    "X voegt één agent toe aan deze server, die ook X heet. Reageer op X op een willekeurige post en noem @openbot_ met wat je wilt: samenvatten, vertalen, een reactie opstellen, een notitie opslaan of een herinnering instellen. De OpenBot-extensie voor Chrome leest de post en stuurt hem naar de X-agent, en X plaatst je reactie zoals gewoonlijk. Het antwoord wacht in de X-chat in OpenBot. De X-agent plaatst nooit iets, liket niets, volgt niemand en stuurt geen berichten op X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Niet ingesteld",
  "marketplace.xApp.setUp": "Instellen",
  "marketplace.xApp.howTitle": "Zo werkt het",
  "marketplace.xApp.howReplyTitle": "Reageer op X.",
  "marketplace.xApp.howReply":
    "Reageer op een willekeurige post en noem @openbot_ met wat je wilt, bijvoorbeeld “@openbot_ vat dit samen”.",
  "marketplace.xApp.howSendTitle": "De extensie stuurt het door.",
  "marketplace.xApp.howSend":
    "OpenBot voor Chrome leest de post en de posts erboven en stuurt ze naar de X-agent. X plaatst je reactie zoals gewoonlijk.",
  "marketplace.xApp.howWorkTitle": "X doet het werk.",
  "marketplace.xApp.howWork": "Het antwoord wacht in de X-chat in OpenBot. Niets van OpenBot verschijnt op X.",
  "marketplace.xApp.agentTitle": "Agent",
  "marketplace.xApp.agentDescription": "X beantwoordt elke post die je vanaf X stuurt in een eigen chat.",
  "marketplace.xApp.extensionTitle": "In Chrome",
  "marketplace.xApp.extensionDescription": "X werkt alleen via de OpenBot-extensie voor Chrome.",
  "marketplace.xApp.extensionName": "OpenBot voor Chrome",
  "marketplace.xApp.extensionNote":
    "Open het zijpaneel en log in op deze server. De extensie leest een post alleen als je reageert met @openbot_.",
  "marketplace.xApp.getExtension": "Extensie ophalen",
  "marketplace.xApp.stepExtension": "Extensie",
  "marketplace.xApp.stepAgent": "Agent",
  "marketplace.xApp.next": "Volgende",
  "marketplace.xApp.extensionStepTitle": "OpenBot toevoegen aan Chrome",
  "marketplace.xApp.extensionStepDescription":
    "De extensie leest een post op X als je reageert met @openbot_ en stuurt hem naar deze server.",
  "marketplace.xApp.extensionStepStore": "Open de OpenBot-pagina in de Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Klik op “Toevoegen aan Chrome”",
  "marketplace.xApp.extensionStepSignIn": "Open het OpenBot-zijpaneel en log in op deze server",
  "marketplace.xApp.agentStepTitle": "De X-agent toevoegen",
  "marketplace.xApp.agentStepDescription":
    "X krijgt de posts die je vanaf X stuurt. OpenBot voegt hem toe aan deze server.",
  "marketplace.xApp.agentDoesReceive": "Krijgt elke post waarop je op X reageert met @openbot_",
  "marketplace.xApp.agentDoesWork":
    "Vat samen, vertaalt, stelt reacties op, slaat notities op en stelt herinneringen in",
  "marketplace.xApp.agentDoesNoPost": "Plaatst nooit iets op X: het antwoord wacht in zijn chat",
  "marketplace.xApp.addAgent": "Agent toevoegen",
  "marketplace.xApp.doneTitle": "X is klaar",
  "marketplace.xApp.doneDescription": "Reageer op een post op X en noem @openbot_. Het antwoord wacht in de X-chat.",
  "marketplace.app.onePasswordCategory": "Beheer van logins en inloggegevens",
  "marketplace.app.yourApps": "Jouw apps",
  "marketplace.app.off": "Uit",
  "marketplace.app.addCustom": "Eigen toevoegen",
  "marketplace.app.server": "Server",
  "marketplace.app.command": "Opdracht",
  "marketplace.app.address": "Adres",
  "marketplace.app.disconnect.title": "{name} ontkoppelen",
  "marketplace.app.disconnect.description":
    "Verwijder {name} en de vaardigheden ervan van deze computer. Je kunt het later opnieuw koppelen.",
  "marketplace.app.disconnect.action": "Ontkoppelen",
  "marketplace.app.remove.title": "Server verwijderen",
  "marketplace.app.remove.description":
    "Je agents kunnen deze server niet meer gebruiken. De instellingen ervan worden verwijderd.",
  "marketplace.app.remove.action": "Verwijderen",
  "marketplace.app.remove.confirmTitle": "{name} verwijderen?",
  "marketplace.app.remove.keep": "Behouden",
  "marketplace.app.replace.title": "{server} vervangen?",
  "marketplace.app.replace.description":
    "Je hebt al een server met de naam {server}, maar dat is niet {name}. Vervangen door {name}? Het adres en de opgeslagen sleutels worden verwijderd.",
  "marketplace.app.replace.action": "Vervangen",
  "marketplace.app.connection": "Verbinding",
  "marketplace.app.access.use": "Mag gebruiken",
  "marketplace.app.access.noAgents": "Geen agents",
  "marketplace.app.access.agentsOf": "Agents die {name} mogen gebruiken",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Agents kiezen",
  "marketplace.app.access.level": "Toegang van {role} tot {name}",
  "marketplace.app.setup.account": "Log via de browser in met je {name}-account.",
  "marketplace.app.setup.key": "Vereist een API-sleutel van je {name}-account.",
  "marketplace.app.setup.keySaved": "{field} opgeslagen op {host}.",
  "marketplace.app.account.removeDescription": "OpenBot verwijdert de inloggegevens van dit account op {host}.",
  "marketplace.app.setup.desktop": "Draait in de desktop-app van {name} op {address}.",
  "marketplace.app.setup.desktopConnected": "Verbonden met {address}.",
  "marketplace.app.setup.open": "Geen login of sleutel nodig.",
  "marketplace.app.blocked.update":
    "{host} draait een oudere OpenBot-versie die geen apps kan koppelen. Werk OpenBot op {host} bij, of vraag de eigenaar dat te doen.",
  "marketplace.app.blocked.member":
    "Alleen een eigenaar of beheerder van {host} kan daar apps koppelen. Vraag een van hen om {name} te koppelen, of om OpenBot op {host} bij te werken zodat leden apps kunnen koppelen.",
  "marketplace.app.blocked.mac": "{name} werkt alleen op een Mac waarop OpenBot draait.",
  "marketplace.app.connectAgain": "Opnieuw koppelen",
  "marketplace.app.automation.askOnInstall": "Bij installatie macOS om toegang vragen",
  "marketplace.app.automation.title": "Toegang tot Apple-apps",
  "marketplace.app.automation.description":
    "macOS toont voor elke app één vraag. Een gesloten app opent even en stopt daarna.",
  "marketplace.app.automation.request": "Toegang vragen",
  "marketplace.app.automation.allowed": "OpenBot kan nu alle Apple-apps besturen.",
  "marketplace.app.automation.refused":
    "macOS heeft geen toegang gegeven tot {apps}. Sta OpenBot toe in Systeeminstellingen › Privacy en beveiliging › Automatisering.",
  "marketplace.app.automation.failed": "OpenBot kon macOS niet vragen naar {apps}. Probeer het opnieuw.",
  "marketplace.app.automation.app.calendar": "Agenda",
  "marketplace.app.automation.app.contacts": "Contacten",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Notities",
  "marketplace.app.automation.app.reminders": "Herinneringen",
  "marketplace.app.automation.app.messages": "Berichten",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Log opnieuw in bij {name}",
  "marketplace.app.signInDescription":
    "{name} heeft de opgeslagen login geweigerd. Je agents kunnen het pas gebruiken als je opnieuw inlogt.",
  "marketplace.plugin.aave.tagline": "Aave-data en transacties",
  "marketplace.plugin.aave.description":
    "Met Aave verken je live markten van Aave V3 en V4, bekijk je walletposities en DAO-governance, simuleer je leenacties en bereid je non-custodial transacties voor. Elke transactie komt ongetekend terug: de plug-in leest de markten en schrijft de aanroep, en de wallet blijft bij de gebruiker.",
  "marketplace.plugin.aave.app":
    "Live markten van V3 en V4, walletposities, DAO-governance en voorbereide transacties, via één MCP-server.",
  "marketplace.plugin.aave.prompt.stablecoinYield": "Waar kan ik nu het meest verdienen op stablecoins bij Aave?",
  "marketplace.plugin.aave.prompt.usdcRates": "Wat levert nu meer op voor USDC: Aave V3 of V4 op Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Wat is de health factor van 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c, en hoe ver is die van liquidatie?",
  "marketplace.plugin.t3Code.tagline": "Start en volg T3 Code-threads",
  "marketplace.plugin.t3Code.description":
    "Agents starten T3 Code-threads in je projecten, wachten erop en lezen hun resultaten. T3 Code bepaalt wat OpenBot mag: Read only, Supervised of Full access.",
  "marketplace.plugin.t3Code.app": "Threads, projecten en modellen van een T3 Code-omgeving.",
  "marketplace.plugin.t3Code.prompt.launch": "Start in mijn project een T3 Code-thread die de falende test oplost.",
  "marketplace.plugin.t3Code.prompt.wait":
    "Wacht tot mijn T3 Code-threads klaar zijn en vertel me welke een antwoord nodig hebben.",
  "marketplace.plugin.t3Code.prompt.list": "Welke T3 Code-threads draaien er nu?",
  "marketplace.t3Code.steps": "Stappen",
  "marketplace.t3Code.step.where": "Locatie",
  "marketplace.t3Code.step.signIn": "Inloggen",
  "marketplace.t3Code.step.agents": "Agents",
  "marketplace.t3Code.where.title": "Waar draait T3 Code?",
  "marketplace.t3Code.where.description": "OpenBot maakt verbinding met de MCP-server van die T3 Code.",
  "marketplace.t3Code.where.choice": "Waar T3 Code draait",
  "marketplace.t3Code.where.here": "Deze computer",
  "marketplace.t3Code.where.server": "Server {name}",
  "marketplace.t3Code.where.found": "Gevonden",
  "marketplace.t3Code.where.looking": "Zoeken",
  "marketplace.t3Code.where.notRunning": "Niet actief",
  "marketplace.t3Code.where.foundHint": "{address} · versie {version}",
  "marketplace.t3Code.where.notRunningHint": "Open T3 Code op deze computer om het hier te gebruiken.",
  "marketplace.t3Code.where.notRunningServerHint": "Start T3 Code op {name} om het daar te gebruiken.",
  "marketplace.t3Code.where.other": "Andere computer",
  "marketplace.t3Code.where.otherHint": "Gebruik de MCP-URL uit T3 Code › Settings › Sharing & access.",
  "marketplace.t3Code.where.address": "MCP-URL",
  "marketplace.t3Code.where.invalid": "Plak de MCP-URL die T3 Code toont.",
  "marketplace.t3Code.where.notSecure":
    "Inloggen vereist een https-adres. Zet T3 Connect aan in T3 Code en gebruik de MCP-URL daarvan.",
  "marketplace.t3Code.agents.title": "Kies de agents die T3 Code gebruiken",
  "marketplace.t3Code.agents.description":
    "Alleen deze agents krijgen de T3 Code-tools. Je kunt dit later op deze pagina wijzigen.",
  "marketplace.t3Code.agents.label": "Agents die T3 Code kunnen gebruiken",
  "marketplace.plugin.canva.tagline": "Ontwerpen, assets en exports",
  "marketplace.plugin.canva.description":
    "Met Canva maak en bewerk je ontwerpen met woorden, doorzoek je je eigen ontwerpbibliotheek, upload en orden je assets, exporteer je in het formaat dat een kanaal nodig heeft en plaats je opmerkingen waar het werk is. Elke gebruiker logt in met een eigen Canva-account, en de agent kan doen wat dat account kan.",
  "marketplace.plugin.canva.app":
    "Ontwerpen maken en bewerken, bibliotheek doorzoeken, assets en huisstijl beheren, exports en opmerkingen, via één MCP-server.",
  "marketplace.plugin.canva.prompt.recentDesign": "Toon mijn laatst bewerkte Canva-ontwerp.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Pas het formaat van mijn lanceringsposter aan voor Instagram en exporteer beide als PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes": "Maak van deze release notes een Canva-presentatie van zes dia’s.",
  "marketplace.plugin.linear.tagline": "Issues en projecttriage",
  "marketplace.plugin.linear.description":
    "Met Linear kunnen agents toegewezen issues tonen, de backlog triëren, statussen bijwerken en nieuwe issues opstellen in de werkruimte van het ingelogde account. Elke gebruiker logt via de browser in met een eigen Linear-account.",
  "marketplace.plugin.linear.app":
    "Issues zoeken, triëren, statussen bijwerken en issues maken, via de MCP-server van Linear met inloggen in de browser.",
  "marketplace.plugin.linear.prompt.myWeek": "Wat is er deze week aan mij toegewezen?",
  "marketplace.plugin.linear.prompt.backlog":
    "Triëer de backlog: wat is verouderd, geblokkeerd of heeft geen eigenaar?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Maak een issue aan voor de crash in de sync-wachtrij, met stappen om die te reproduceren.",
  "marketplace.plugin.notion.tagline": "Documenten en kennisbank",
  "marketplace.plugin.notion.description":
    "Met Notion kunnen agents pagina’s lezen en schrijven, de werkruimte doorzoeken en vergadernotities en specificaties bijhouden waar het team al werkt. Elke gebruiker logt via de browser in met een eigen Notion-account.",
  "marketplace.plugin.notion.app":
    "Pagina’s zoeken, lezen, schrijven en door de werkruimte navigeren, via de MCP-server van Notion met inloggen in de browser.",
  "marketplace.plugin.notion.prompt.findSpec": "Zoek de huidige lanceringsspecificatie en vat de open vragen samen.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Maak van deze opsommingstekens een gestructureerde vergadernotitie in mijn teamruimte.",
  "marketplace.plugin.notion.prompt.updateDoc": "Werk het onboardingdocument bij met de nieuwe releasechecklist.",
  "marketplace.plugin.cobrain.tagline": "Gedeeld geheugen voor je AI-agents",
  "marketplace.plugin.cobrain.description":
    "Cobrain is een Markdown-geheugen dat elke AI die je koppelt kan lezen en schrijven. Agents laden de context van een klant of project voordat ze beginnen, doorzoeken eerdere notities en beslissingen en slaan op wat ze leren, zodat de volgende thread begint waar de vorige eindigde. Elke gebruiker logt in met een eigen Cobrain-account.",
  "marketplace.plugin.cobrain.app": "Lees, zoek en schrijf notities in je Cobrain-brein via één MCP-server.",
  "marketplace.plugin.cobrain.prompt.startSession": "Laad mijn Cobrain-context voor dit project voordat we beginnen.",
  "marketplace.plugin.cobrain.prompt.searchDecision":
    "Zoek in mijn Cobrain-notities wat we over de prijzen hebben besloten.",
  "marketplace.plugin.cobrain.prompt.saveNote":
    "Sla een notitie op in Cobrain met wat we vandaag hebben gedaan en wat er nog moet.",
  "marketplace.plugin.honcho.tagline": "Je geheugen in al je AI-tools",
  "marketplace.plugin.honcho.description":
    "Honcho van Plastic Labs geeft agents een langetermijngeheugen over jou dat andere gekoppelde AI-tools kunnen delen. Agents slaan op wat ze leren, en Honcho redeneert erover om een model te maken van je voorkeuren, doelen en manier van werken. Agents stellen het vragen voordat ze beginnen. OpenBot-agents hebben ook hun eigen geheugen; Honcho is het geheugen dat je naar andere tools volgt. Berichten die agents opslaan, gaan naar je Honcho-account.",
  "marketplace.plugin.honcho.app":
    "Langetermijngeheugen in je Honcho-werkruimten opslaan en bevragen via één MCP-server.",
  "marketplace.plugin.honcho.prompt.recall": "Vraag Honcho voordat we beginnen wat het weet over hoe ik graag werk.",
  "marketplace.plugin.honcho.prompt.save": "Sla de beslissingen uit deze thread op in Honcho.",
  "marketplace.plugin.honcho.prompt.preferences":
    "Wat zegt Honcho over mijn schrijfstijl? Gebruik het voor dit concept.",
  "marketplace.plugin.honcho.hint.apiKey": "Maak een sleutel op app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Geheugen dat leert met de tijd",
  "marketplace.plugin.hindsight.description":
    "Hindsight van Vectorize geeft agents een langetermijngeheugen in Hindsight Cloud. Agents onthouden feiten en gebeurtenissen, halen ze op naar betekenis, tijd en entiteit, en denken erover na om mentale modellen te vormen. Herinneringen staan in banken, en agents kunnen een bank maken voor elk project of elke persoon. OpenBot-agents hebben ook hun eigen geheugen; Hindsight is het geheugen dat andere gekoppelde AI-tools kunnen delen. Wat agents onthouden, gaat naar je Hindsight Cloud-account.",
  "marketplace.plugin.hindsight.app":
    "Herinneringen in je Hindsight Cloud-banken onthouden, ophalen en overdenken via één MCP-server.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Haal voordat we beginnen uit Hindsight op wat we over dit project weten.",
  "marketplace.plugin.hindsight.prompt.retain": "Onthoud de beslissingen en open vragen uit deze thread in Hindsight.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Denk na over mijn herinneringen in Hindsight: welke patronen zie je in mijn werk van de afgelopen maand?",
  "marketplace.plugin.hindsight.hint.apiKey": "Maak een sleutel op de pagina Connect van Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Ontwerpen en prototypes",
  "marketplace.plugin.figma.description":
    "Met Figma kunnen agents ontwerpbestanden lezen, componenten, stijlen en variabelen inspecteren en productiespecificaties aan ontwikkelaars overdragen. Het koppelt met de MCP-server in de Figma-desktopapp op deze computer. De server kan alleen ontwerpen lezen; ondersteuning voor schrijven komt eraan.",
  "marketplace.plugin.figma.app":
    "Ontwerpcontext, metadata, variabelen en screenshots, via de MCP-server in de Figma-desktopapp. Voorlopig alleen-lezen.",
  "marketplace.plugin.figma.prompt.handoff": "Draag het checkout-bestand over: toon schermen, componenten en stijlen.",
  "marketplace.plugin.figma.prompt.audit": "Controleer dit bestand op inconsistente witruimte en kleurgebruik.",
  "marketplace.plugin.figma.prompt.assets": "Exporteer de marketingiconen op 2x voor de app-bundel.",
  "marketplace.plugin.paper.tagline": "Ontwerpcanvas op basis van HTML en CSS",
  "marketplace.plugin.paper.description":
    "Met Paper kunnen agents het ontwerpbestand lezen en schrijven dat open is in Paper Desktop: artboards, selecties, berekende stijlen, JSX en tokens inspecteren, en frames, tekst en stijlen maken of wijzigen. Installeer Paper Desktop, open het één keer en open een bestand voordat je begint. OpenBot start de Paper CLI die Paper Desktop installeert. Paper heeft geen sleutel nodig. Schrijftools wijzigen het open bestand, dus controleer elke wijziging voordat je die goedkeurt.",
  "marketplace.plugin.paper.app":
    "Leest en schrijft het open Paper Desktop-bestand, via de lokale MCP-server die de Paper CLI doorgeeft. Vereist Paper Desktop met een open bestand.",
  "marketplace.plugin.paper.prompt.implement":
    "Bouw het geselecteerde Paper-frame in deze codebase, volgens onze codeconventies.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Gebruik de stijlen in deze repository en ontwerp een instellingenpagina in Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "Toon de designtokens in het open Paper-bestand en vergelijk ze met ons thema.",
  "marketplace.plugin.higgsfield.tagline": "AI-afbeeldingen, -video's en -audio",
  "marketplace.plugin.higgsfield.description":
    "Met Higgsfield maken agents afbeeldingen, video's, personages en audio met Higgsfield-modellen zoals Seedance, Kling, Veo en MiniMax Hailuo, controleren ze het creditsaldo en bladeren ze door de Asset Library. Resultaten worden opgeslagen in de Higgsfield Assets van de gebruiker. Elke gebruiker meldt zich in de browser aan bij een eigen Higgsfield-account. Elke generatie gebruikt credits van dat account tegen het standaardtarief, ook met een onbeperkt abonnement.",
  "marketplace.plugin.higgsfield.app":
    "Afbeeldingen, video en audio genereren, personages, credits en assets, via de MCP-server van Higgsfield met aanmelden in de browser.",
  "marketplace.plugin.higgsfield.prompt.credits": "Hoeveel Higgsfield-credits heb ik?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Maak met Higgsfield een productfoto van een keramische mok op een houten tafel.",
  "marketplace.plugin.higgsfield.prompt.clip":
    "Maak met Higgsfield een video van 5 seconden met golven bij zonsondergang.",
  "marketplace.plugin.sunra.tagline": "AI-afbeeldingen, -video's, -audio en 3D",
  "marketplace.plugin.sunra.description":
    "Met Sunra maken agents afbeeldingen, video's, audio en 3D-modellen met modellen zoals GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling en Veo, controleren ze het creditsaldo en halen ze de resultaten op. Resultaten komen in een project in het Sunra-account van de gebruiker. Elke gebruiker meldt zich in de browser aan bij een eigen Sunra-account. Sunra noemt eerst de kosten van elke generatie en gebruikt pas na bevestiging credits van dat account.",
  "marketplace.plugin.sunra.app":
    "Afbeeldingen, video, audio en 3D genereren, credits en resultaten, via de MCP-server van Sunra met aanmelden in de browser.",
  "marketplace.plugin.sunra.prompt.balance": "Hoeveel Sunra-credits heb ik?",
  "marketplace.plugin.sunra.prompt.poster":
    "Maak met Sunra een poster van een nachtmarkt in de regen, in staand formaat.",
  "marketplace.plugin.sunra.prompt.clip":
    "Maak met Sunra een video van 5 seconden van een papieren bootje op een rivier. Vertel me eerst wat het kost.",
  "marketplace.plugin.elevenlabs.tagline": "Spraak, stemmen en spraakagenten",
  "marketplace.plugin.elevenlabs.description":
    "Met ElevenLabs zetten agenten tekst om in spraak, werken ze met stemmen, en maken, testen en bekijken ze ElevenLabs-spraakagenten en hun gesprekken. Gegenereerde audio komt terug als een kortlevende downloadlink. Elke gebruiker meldt zich in de browser aan bij een eigen ElevenLabs-account, en elke generatie gebruikt credits van dat account.",
  "marketplace.plugin.elevenlabs.app":
    "Tekst naar spraak, stemmen en beheer van spraakagenten, via de MCP-server van ElevenLabs met aanmelding in de browser.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Lees deze alinea voor met een rustige ElevenLabs-stem en geef me de audio.",
  "marketplace.plugin.elevenlabs.prompt.agents": "Toon mijn ElevenLabs-spraakagenten en de stem die elk gebruikt.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Vat de laatste tien gesprekken van mijn spraakagent voor support samen.",
  "marketplace.plugin.appleApps.tagline": "Mail, Agenda en meer op je Mac",
  "marketplace.plugin.appleApps.description":
    "Met Apple-apps kunnen agents Mail, Agenda, Contacten, Herinneringen, Notities, Berichten en Safari op deze Mac gebruiken. Het werkt alleen op macOS. OpenBot start mcp-icloud, een communityserver die niet van Apple of OpenBot is. De server bestuurt de apps via AppleScript op deze computer en heeft geen account en geen sleutel nodig. Bij de installatie kan OpenBot macOS in één keer om toegang tot al deze apps vragen, met één vraag per app. Anders vraagt macOS het de eerste keer dat een agent een app gebruikt. Om dit later te wijzigen, open je Systeeminstellingen › Privacy en beveiliging › Automatisering. Agents kunnen e-mail en iMessages versturen en afspraken, contacten en herinneringen wijzigen of verwijderen, dus controleer elke wijziging voordat je die goedkeurt. Wat de tools lezen, zoals de tekst van e-mails, gaat naar de modelaanbieder van de agent.",
  "marketplace.plugin.appleApps.app":
    "Mail, Agenda, Contacten, Herinneringen, Notities, Berichten en Safari, via de lokale mcp-icloud-server. Vereist macOS en toegang tot Automatisering.",
  "marketplace.plugin.appleApps.prompt.unread": "Vat mijn ongelezen e-mail van vandaag in Apple Mail samen.",
  "marketplace.plugin.appleApps.prompt.today": "Wat staat er vandaag en morgen in mijn Apple-agenda?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Zoek de laatste e-mail over de projectvergadering en zet de vergadering in mijn agenda.",
  "marketplace.plugin.sentry.tagline": "Fouten en crashtriage",
  "marketplace.plugin.sentry.description":
    "Met Sentry kunnen agents recente fouten zoeken, stacktraces en getroffen releases inspecteren en samenvatten wat er na een deploy kapot ging. Elke gebruiker logt via de browser in met een eigen Sentry-account.",
  "marketplace.plugin.sentry.app":
    "Fouten zoeken, issues inspecteren en releasestatus, via de MCP-server van Sentry met inloggen in de browser.",
  "marketplace.plugin.sentry.prompt.newErrors": "Welke nieuwe fouten zijn er sinds de deploy van gisteren?",
  "marketplace.plugin.sentry.prompt.topCrash":
    "Leg de meest voorkomende crash in het mobiele project uit en de waarschijnlijke oorzaak.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Hoe gezond is de huidige release vergeleken met de vorige?",
  "marketplace.plugin.gitlab.tagline": "Issues, merge requests en pipelines",
  "marketplace.plugin.gitlab.description":
    "Met GitLab kunnen agents projecten zoeken, issues lezen en maken, merge requests reviewen en bijwerken, bestanden en commits in de repository lezen, en CI-pipelines en jobs op GitLab.com controleren. Elke gebruiker logt via de browser in met een eigen GitLab-account. Agents krijgen dezelfde rechten als de gebruiker: ze kunnen commits pushen, issues en merge requests wijzigen en ze mergen. Voor een zelfgehoste GitLab voeg je in de instellingen voor MCP-servers een server toe met je GitLab-adres gevolgd door /api/v4/mcp, en log je daar in.",
  "marketplace.plugin.gitlab.app":
    "Projecten, issues, merge requests, repository's en CI-pipelines, via de MCP-server van GitLab met inloggen in de browser.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Welke merge requests wachten op mijn review?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Waarom is de laatste pipeline op de standaardbranch mislukt?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Maak een issue aan voor de crash in de sync-wachtrij, met stappen om die te reproduceren.",
  "marketplace.plugin.vercel.tagline": "Deployments, buildlogs en projecten",
  "marketplace.plugin.vercel.description":
    "Met Vercel kunnen agents projecten en recente deployments tonen, build- en runtimelogs lezen en uitzoeken waarom een build mislukte. Elke gebruiker logt via de browser in met een eigen Vercel-account en kiest de teams die agents mogen gebruiken. In die teams krijgen agents dezelfde rechten als het account van de gebruiker. Ze kunnen ook omgevingsvariabelen, domeinen, DNS-records en deployments wijzigen, en domeinen kopen.",
  "marketplace.plugin.vercel.app":
    "Projecten, deployments, buildlogs en runtimelogs, via de MCP-server van Vercel met inloggen in de browser.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Waarom is de laatste productiedeployment mislukt?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Toon de deployments van vandaag en hun status.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "Welke routes hadden het afgelopen uur runtimefouten?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, opslag en logs",
  "marketplace.plugin.cloudflare.description":
    "Met Cloudflare kunnen agents Workers, DNS-records, R2, D1 en KV tonen en beheren via de Cloudflare-API, Workers-logs doorzoeken en de Cloudflare-documentatie doorzoeken. Elke gebruiker logt via de browser in met een eigen Cloudflare-account. Kies op de toestemmingspagina van Cloudflare voor Read only: met de standaardoptie, Minimal, zien agents geen Workers, logs of DNS-records. Met schrijfrechten kunnen agents Workers deployen en verwijderen, DNS-records wijzigen en andere accountinstellingen wijzigen.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, opslag en logs, via de API-MCP-server van Cloudflare met inloggen in de browser.",
  "marketplace.plugin.cloudflare.prompt.workers": "Welke Workers zijn er gedeployd in mijn Cloudflare-account?",
  "marketplace.plugin.cloudflare.prompt.errors": "Welke Cloudflare Workers hebben het afgelopen uur fouten gelogd?",
  "marketplace.plugin.cloudflare.prompt.dns": "Toon de DNS-records van elke zone in mijn Cloudflare-account.",
  "marketplace.plugin.supabase.tagline": "Databases, logs en edge functions",
  "marketplace.plugin.supabase.description":
    "Met Supabase kunnen agents projecten tonen, SQL uitvoeren, tabelschema’s en logs lezen, de beveiligings- en prestatieadviezen bekijken, edge functions en branches beheren en de Supabase-documentatie doorzoeken. Elke gebruiker logt via de browser in met een eigen Supabase-account en kiest een organisatie. Agents krijgen volledige toegang: ze kunnen SQL uitvoeren die data wijzigt of verwijdert, migraties toepassen, edge functions deployen en projecten maken of pauzeren.",
  "marketplace.plugin.supabase.app":
    "Databases, logs en edge functions, via de MCP-server van Supabase met inloggen in de browser.",
  "marketplace.plugin.supabase.prompt.projects": "Welke projecten staan er in mijn Supabase-organisatie?",
  "marketplace.plugin.supabase.prompt.tables": "Toon de tabellen en kolommen van mijn Supabase-database.",
  "marketplace.plugin.supabase.prompt.errors": "Welke fouten heeft mijn Supabase-project het afgelopen uur gelogd?",
  "marketplace.plugin.context7.tagline": "Actuele documentatie van bibliotheken",
  "marketplace.plugin.context7.description":
    "Context7 haalt actuele documentatie en API-referenties op voor bibliotheken en frameworks, zodat antwoorden de versie gebruiken die het project echt draait. Het heeft geen account en geen sleutel nodig.",
  "marketplace.plugin.context7.app":
    "Actuele documentatie van bibliotheken opzoeken, via de Context7-MCP-server zonder inloggen.",
  "marketplace.plugin.context7.prompt.apiCheck":
    "Wat is de huidige API voor gevirtualiseerde lijsten in dit framework?",
  "marketplace.plugin.context7.prompt.migrate": "Wat is er veranderd tussen v2 en v3 van deze router?",
  "marketplace.plugin.context7.prompt.example": "Toon een actueel voorbeeld van geauthenticeerde bestandsuploads.",
  "marketplace.plugin.stripe.tagline": "Betalingen en facturatie",
  "marketplace.plugin.stripe.description":
    "Met Stripe kunnen agents betalingen, klanten en facturen opzoeken en betaallinks opstellen, in het account waar de ingelogde gebruiker bij kan. Elke gebruiker logt via de browser in met een eigen Stripe-account.",
  "marketplace.plugin.stripe.app":
    "Betalingen, klanten en facturen opzoeken, via de MCP-server van Stripe met inloggen in de browser.",
  "marketplace.plugin.stripe.prompt.payment": "Zoek deze betaling op en leg uit waarom die mislukte.",
  "marketplace.plugin.stripe.prompt.customer": "Vat de facturen en het openstaande saldo van deze klant samen.",
  "marketplace.plugin.stripe.prompt.link": "Stel een betaallink op voor het Pro-abonnement van 49 per maand.",
  "marketplace.plugin.revenuecat.tagline": "Abonnementen, producten en paywalls",
  "marketplace.plugin.revenuecat.description":
    "Met RevenueCat kunnen agents de instellingen van je in-app-abonnementen lezen en wijzigen: apps, producten, entitlements, offerings, pakketten, paywalls en experimenten. Agents kunnen ook klanten en hun aankopen opzoeken, en grafieken en statistieken lezen. Een geheime RevenueCat-API-sleutel gaat in één Authorization-header. De sleutel geeft toegang tot één project. Met een alleen-lezensleutel kunnen agents alleen lezen. Met een schrijfsleutel kunnen agents producten ter beoordeling naar de App Store sturen, klanten entitlements geven en pakketten, targetingregels en webhooks verwijderen.",
  "marketplace.plugin.revenuecat.app":
    "Producten, entitlements, offerings, paywalls en statistieken, via de MCP-server van RevenueCat met een geheime API-sleutel.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Welke offerings en pakketten heeft mijn RevenueCat-project?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "Hoe zijn mijn RevenueCat-omzet en actieve abonnementen deze maand veranderd?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "Welke entitlements heeft deze RevenueCat-klant, en wanneer verlopen ze?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "Open in het RevenueCat-dashboard API keys in je project en maak een geheime API-sleutel. Een alleen-lezensleutel is genoeg om gegevens te bekijken.",
  "marketplace.plugin.posthog.tagline": "Productanalyse en flags",
  "marketplace.plugin.posthog.description":
    "Met PostHog kunnen agents events en funnels opvragen, feature flags inspecteren en samenvatten wat er na een release veranderde. Een persoonlijke API-sleutel uit de projectinstellingen gaat in één Authorization-header.",
  "marketplace.plugin.posthog.app":
    "Toegang tot events, funnels en feature flags, via de MCP-server van PostHog met een persoonlijke API-sleutel.",
  "marketplace.plugin.posthog.prompt.funnel": "Hoe ziet de aanmeldfunnel van de afgelopen 14 dagen eruit?",
  "marketplace.plugin.posthog.prompt.flag": "Welke feature flags staan aan voor deze gebruiker?",
  "marketplace.plugin.posthog.prompt.release": "Is de activatie veranderd na de release van vorige week?",
  "marketplace.plugin.airtable.tagline": "Bases en records",
  "marketplace.plugin.airtable.description":
    "Met Airtable kunnen agents bases tonen, records lezen en bijwerken en de inhoud van tabellen samenvatten. Een API-sleutel van de accountpagina gaat als één omgevingsvariabele naar de lokale server.",
  "marketplace.plugin.airtable.app":
    "Bases tonen en toegang tot records, via een lokale MCP-server met een Airtable-API-sleutel.",
  "marketplace.plugin.airtable.prompt.bases": "Tot welke bases heb ik toegang?",
  "marketplace.plugin.airtable.prompt.records": "Vat de tabel met de lanceringstracker samen.",
  "marketplace.plugin.airtable.prompt.update": "Markeer de opgeleverde functies als klaar in de roadmap-base.",
  "marketplace.plugin.firecrawl.tagline": "Webextractie en zoeken",
  "marketplace.plugin.firecrawl.description":
    "Met Firecrawl kunnen agents pagina’s scrapen, gestructureerde data extraheren en het web doorzoeken via één API. Een API-sleutel uit het Firecrawl-dashboard gaat als één omgevingsvariabele naar de lokale server.",
  "marketplace.plugin.firecrawl.app":
    "Pagina’s scrapen, extraheren en op het web zoeken, via een lokale MCP-server met een Firecrawl-API-sleutel.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Haal de prijstabel van deze pagina op als gestructureerde data.",
  "marketplace.plugin.firecrawl.prompt.research": "Onderzoek de prijzen van concurrenten en vermeld elke bronpagina.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Wat is er deze maand veranderd op onze changelogpagina?",
  "marketplace.plugin.braveSearch.tagline": "Privé zoeken op het web",
  "marketplace.plugin.braveSearch.description":
    "Met Brave Search kunnen agents het web en lokale resultaten doorzoeken zonder tracking. Een API-sleutel uit het dashboard van de Brave Search API gaat als één omgevingsvariabele naar de lokale server.",
  "marketplace.plugin.braveSearch.app":
    "Zoeken op het web en lokaal, via een lokale MCP-server met een Brave-API-sleutel.",
  "marketplace.plugin.braveSearch.prompt.search": "Wat zeggen reviewers over deze versie van het framework?",
  "marketplace.plugin.braveSearch.prompt.news": "Zoek de aankondigingen van vandaag voor dit productgebied.",
  "marketplace.plugin.braveSearch.prompt.compare": "Vergelijk deze twee leveranciers met bronvermelding.",
  "marketplace.plugin.obsidian.tagline": "Notities in je kluis",
  "marketplace.plugin.obsidian.description":
    "Met Obsidian kunnen agents de notities in je kluis doorzoeken, lezen en schrijven, zodat de kluis hun geheugen kan zijn. De lokale server koppelt met de plug-in Local REST API in de Obsidian-app op deze computer. De API-sleutel van de plug-in gaat als één omgevingsvariabele naar de lokale server. Houd Obsidian open terwijl agents het gebruiken.",
  "marketplace.plugin.obsidian.app":
    "Notities zoeken, lezen en bewerken, via een lokale MCP-server met de sleutel van de plug-in Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "Wat zeggen mijn notities over de beslissingen in dit project?",
  "marketplace.plugin.obsidian.prompt.save": "Sla deze beslissing op als nieuwe notitie in mijn kluis.",
  "marketplace.plugin.obsidian.prompt.log":
    "Voeg een samenvatting van het werk van vandaag toe aan mijn notitie Work log.",
  "marketplace.plugin.obsidian.hint.apiKey": "Open in Obsidian Settings > Local REST API en kopieer de API-sleutel.",
  "marketplace.plugin.resend.tagline": "Transactionele e-mail",
  "marketplace.plugin.resend.description":
    "Met Resend kunnen agents transactionele e-mail versturen en de bezorging controleren via één API. Een API-sleutel uit het Resend-dashboard gaat als één omgevingsvariabele naar de lokale server.",
  "marketplace.plugin.resend.app":
    "E-mail versturen en bezorging controleren, via een lokale MCP-server met een Resend-API-sleutel.",
  "marketplace.plugin.resend.prompt.send": "Stuur het concept van de lanceringsaankondiging naar de bètalijst.",
  "marketplace.plugin.resend.prompt.status": "Is de factuurmail bij de klant aangekomen?",
  "marketplace.plugin.resend.prompt.template":
    "Stel een e-mail op voor het opnieuw instellen van een wachtwoord in de nieuwe flow.",
  "marketplace.plugin.omnisend.tagline": "E-mail- en sms-marketing",
  "marketplace.plugin.omnisend.description":
    "Met Omnisend lezen agents rapporten van campagnes en formulieren, vinden ze contacten en segmenten, en maken en bewerken ze campagnes, automatiseringen, e-mailsjablonen, formulieren en producten. Elke gebruiker maakt verbinding met een API-sleutel uit het eigen Omnisend-account. Agents kunnen doen wat de sleutel toestaat, ook campagnes versturen en gegevens verwijderen.",
  "marketplace.plugin.omnisend.app":
    "Campagnes, automatiseringen, contacten, segmenten, formulieren en rapporten, via de MCP-server van Omnisend met een API-sleutel.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "Hoe presteerden de campagnes van vorige week ten opzichte van de week ervoor?",
  "marketplace.plugin.omnisend.prompt.segment":
    "Hoeveel contacten zitten er in het VIP-segment, en hoe is dat deze maand veranderd?",
  "marketplace.plugin.omnisend.prompt.draftCampaign":
    "Maak een concept van een campagne voor de nieuwe collectie, maar verstuur die niet.",
  "marketplace.plugin.postiz.tagline": "Socialemediaplanning",
  "marketplace.plugin.omnisend.hint.apiKey": "Open in Omnisend Store settings > API keys en maak een sleutel.",
  "marketplace.plugin.postiz.description":
    "Met Postiz kunnen agents je socialemediakanalen tonen en berichten opstellen, inplannen en publiceren op meer dan 30 netwerken, zoals X, LinkedIn, Instagram en TikTok. Agents kunnen ook media uploaden en AI-afbeeldingen en -video's maken. Log in de browser in op je Postiz-account, of plak de API-sleutel uit Settings › Developers in Postiz. Alle cloudabonnementen van Postiz bevatten API-toegang. Agents kunnen een bericht direct publiceren, dus controleer elk bericht voordat je het goedkeurt.",
  "marketplace.plugin.postiz.app":
    "Kanalen, concepten, ingeplande berichten en media, via de MCP-server van Postiz met inloggen in de browser of een API-sleutel.",
  "marketplace.plugin.postiz.prompt.channels": "Welke socialemediakanalen zijn met Postiz verbonden?",
  "marketplace.plugin.postiz.prompt.week": "Welke berichten zijn voor volgende week ingepland?",
  "marketplace.plugin.postiz.prompt.draft":
    "Stel een LinkedIn-bericht op over onze nieuwe release, maar plan het niet in.",
  "marketplace.plugin.trypost.tagline": "Social media inplannen",
  "marketplace.plugin.trypost.description":
    "Met TryPost kunnen agents je gekoppelde kanalen tonen en berichten opstellen, inplannen, in de wachtrij zetten en publiceren op X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest en meer. Agents kunnen ook analyses lezen, ideeën en goedkeuringen beheren en publicatietijden instellen. Log via de browser in op je TryPost-account en kies een werkruimte. Agents kunnen een bericht direct publiceren, dus controleer elk bericht voordat je het goedkeurt.",
  "marketplace.plugin.trypost.app":
    "Kanalen, berichten, wachtrij, ideeën en analyses, via de MCP-server van TryPost met inloggen in de browser.",
  "marketplace.plugin.trypost.prompt.week": "Welke berichten staan deze week gepland?",
  "marketplace.plugin.trypost.prompt.draft":
    "Stel een LinkedIn-bericht op over onze nieuwe release, maar plan het niet in.",
  "marketplace.plugin.trypost.prompt.analytics":
    "Welke van mijn berichten van vorige maand kregen de meeste interactie?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub en meer dan 1000 andere apps",
  "marketplace.plugin.composio.description":
    "Composio koppelt je agents via één MCP-server met Gmail, Slack, GitHub en meer dan 1000 andere apps. Log in met je Composio-account. Als een agent een app nodig heeft, vraagt hij je die app te koppelen.",
  "marketplace.plugin.composio.app":
    "De apps die je koppelt in je Composio-account. Een agent vraagt je een app te koppelen wanneer hij die nodig heeft.",
  "marketplace.plugin.composio.prompt.inbox":
    "Vat mijn ongelezen e-mail samen en stel antwoorden op voor de dringende.",
  "marketplace.plugin.composio.prompt.handoff": "Plaats een samenvatting van deze pull request in ons teamkanaal.",
  "marketplace.plugin.composio.prompt.apps": "Welke apps en acties kun je via Composio gebruiken?",
  "marketplace.plugin.composio.hint.apiKey":
    "Gebruik de Composio Connect-sleutel die met ck_ begint. Je vindt deze in je Composio-account, onder Settings > Sessions & API Key. Een projectsleutel die met ak_ begint, werkt hier niet, omdat die een eigen sessieadres nodig heeft.",
  "marketplace.plugin.neon.tagline": "Postgres-projecten, branches en migraties",
  "marketplace.plugin.neon.description":
    "Met Neon kunnen agents projecten en branches tonen, SQL uitvoeren, tabelschema’s lezen, schemawijzigingen testen op een tijdelijke branch, trage query’s vinden en de Neon-documentatie doorzoeken. Elke gebruiker logt via de browser in met een eigen Neon-account en kan bij het autoriseren alleen-lezentoegang kiezen. Met volledige toegang kunnen agents SQL uitvoeren die data wijzigt of verwijdert, en branches, databases en projecten maken, resetten of verwijderen. Neon raadt de MCP-server aan voor ontwikkeling en testen, niet voor productiedatabases.",
  "marketplace.plugin.neon.app":
    "Postgres-projecten, branches, SQL en migraties, via de MCP-server van Neon met inloggen in de browser.",
  "marketplace.plugin.neon.prompt.projects": "Welke projecten en branches staan er in mijn Neon-account?",
  "marketplace.plugin.neon.prompt.slowQueries": "Welke query’s zijn het traagst in mijn Neon-database, en waarom?",
  "marketplace.plugin.neon.prompt.migration":
    "Voeg in een tijdelijke branch een index toe op de tabel orders, en toon me het resultaat voordat je het toepast.",
  "marketplace.plugin.prisma.tagline": "Postgres-databases, back-ups en Compute-apps",
  "marketplace.plugin.prisma.description":
    "Met Prisma kunnen agents Prisma Postgres-databases tonen en maken, schema’s lezen, SQL uitvoeren, back-ups tonen en terugzetten naar een nieuwe database, Object Storage-buckets beheren, Compute-builds en -logs lezen en de Prisma-documentatie doorzoeken. Elke gebruiker logt via de browser in met een eigen Prisma-account en kiest een werkruimte. Agents krijgen volledige toegang: ze kunnen SQL uitvoeren die data wijzigt of verwijdert, schema’s bijwerken, databases en buckets verwijderen, en Compute-deployments stoppen, terugdraaien of verwijderen.",
  "marketplace.plugin.prisma.app":
    "Databases, SQL, back-ups en Compute-apps, via de MCP-server van Prisma met inloggen in de browser.",
  "marketplace.plugin.prisma.prompt.databases": "Welke databases staan er in mijn Prisma-werkruimte?",
  "marketplace.plugin.prisma.prompt.backups": "Toon alle beschikbare back-ups van mijn database.",
  "marketplace.plugin.prisma.prompt.logs": "Toon de runtimelogs van mijn laatste Compute-deployment.",
  "marketplace.plugin.netlify.tagline": "Projecten, deploys en requestlogs",
  "marketplace.plugin.netlify.description":
    "Met Netlify kunnen agents projecten en deploys tonen, edge-requestlogs lezen, projecten maken en code deployen naar een bestaand project. Elke gebruiker logt via de browser in met een eigen Netlify-account. Agents krijgen dezelfde toegang als het account van de gebruiker: ze kunnen omgevingsvariabelen, formulieren en bezoekerstoegang wijzigen, extensies installeren of verwijderen, en formulierinzendingen en omgevingsvariabelen verwijderen.",
  "marketplace.plugin.netlify.app":
    "Projecten, deploys, requestlogs en site-instellingen, via de MCP-server van Netlify met inloggen in de browser.",
  "marketplace.plugin.netlify.prompt.latestDeploy":
    "Wat is de status van de laatste deploy van elk van mijn Netlify-projecten?",
  "marketplace.plugin.netlify.prompt.errors": "Welke URL’s van mijn site gaven de afgelopen dag serverfouten?",
  "marketplace.plugin.netlify.prompt.deploy": "Deploy deze map naar mijn bestaande Netlify-project.",
  "marketplace.plugin.railway.tagline": "Projecten, services en deployments",
  "marketplace.plugin.railway.description":
    "Met Railway kunnen agents projecten en services tonen, projecten maken, services opnieuw deployen en feature flags beheren. Agents kunnen ook werk in meerdere stappen geven aan de Railway Agent, die logs leest, uitzoekt waarom een deploy mislukte, services maakt en variabelen instelt. Elke gebruiker logt via de browser in met een eigen Railway-account en kiest de werkruimten en projecten die agents mogen gebruiken. In die projecten krijgen agents volledige toegang: ze kunnen klaargezette wijzigingen deployen, feature flags verwijderen en via de Railway Agent services, variabelen, databases en netwerkinstellingen wijzigen.",
  "marketplace.plugin.railway.app":
    "Projecten, services en deployments, via de MCP-server van Railway met inloggen in de browser.",
  "marketplace.plugin.railway.prompt.projects": "Welke projecten en services staan er in mijn Railway-werkruimte?",
  "marketplace.plugin.railway.prompt.crash": "Waarom crasht mijn backendservice op Railway bij het deployen?",
  "marketplace.plugin.railway.prompt.redeploy": "Deploy de API-service in mijn Railway-project opnieuw.",
  "marketplace.plugin.render.tagline": "Services, deploys en logs",
  "marketplace.plugin.render.description":
    "Met Render kunnen agents werkruimten en services tonen, logs, events en metrics lezen, de deploygeschiedenis bekijken, deploys starten en alleen-lezen-SQL uitvoeren op Render Postgres. Een Render-API-sleutel gaat in één Authorization-header. De sleutel geeft toegang tot elke werkruimte van het Render-account. Agents kunnen webservices, statische sites, cronjobs, Postgres-databases en Key Value-instanties maken, wat geld kan kosten, en ze kunnen de omgevingsvariabelen van een service vervangen. De server kan geen resource verwijderen.",
  "marketplace.plugin.render.app":
    "Services, deploys, logs en metrics, via de MCP-server van Render met een API-sleutel.",
  "marketplace.plugin.render.prompt.services": "Welke services staan er in mijn Render-werkruimte?",
  "marketplace.plugin.render.prompt.logs": "Welke fouten heeft mijn Render-webservice het afgelopen uur gelogd?",
  "marketplace.plugin.render.prompt.deploy": "Waarom is de laatste deploy van mijn Render-service mislukt?",
  "marketplace.plugin.atlassian.tagline": "Jira-werkitems en Confluence-pagina’s",
  "marketplace.plugin.atlassian.description":
    "Met Atlassian kunnen agents Jira-werkitems, Confluence-pagina’s en Bitbucket-pull requests zoeken en lezen, en werkitems, pagina’s en opmerkingen maken of bijwerken. Elke gebruiker logt via de browser in met een eigen Atlassian-account en keurt de toegang goed op een toestemmingsscherm. Agents krijgen dezelfde rechten als de gebruiker: ze kunnen werkitems en pagina’s wijzigen, paginarechten wijzigen en pull requests mergen. Tools die Jira-data verwijderen blijven uit tot een organisatiebeheerder ze aanzet. Elke toolaanroep gebruikt Rovo-credits.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence en Bitbucket, via de MCP-server van Atlassian met inloggen in de browser.",
  "marketplace.plugin.atlassian.prompt.assigned": "Welke open Jira-werkitems zijn aan mij toegewezen?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Zoek de Confluence-pagina over ons releaseproces en vat die samen.",
  "marketplace.plugin.atlassian.prompt.newItem":
    "Maak een Jira-werkitem voor de loginbug, met stappen om die te reproduceren.",
  "marketplace.plugin.todoist.tagline": "Taken, projecten en herinneringen",
  "marketplace.plugin.todoist.description":
    "Met Todoist kunnen agents taken vinden op datum, tekst, label of filter, taken toevoegen en verzetten, en projecten, secties, labels, opmerkingen en herinneringen beheren. Elke gebruiker logt via de browser in met een eigen Todoist-account. Agents krijgen lees- en schrijftoegang: ze kunnen taken, projecten en andere items wijzigen, afronden en verwijderen.",
  "marketplace.plugin.todoist.app":
    "Taken, projecten en herinneringen, via de MCP-server van Todoist met inloggen in de browser.",
  "marketplace.plugin.todoist.prompt.today": "Welke Todoist-taken moeten vandaag af?",
  "marketplace.plugin.todoist.prompt.capture": "Zet deze actiepunten in mijn Todoist-inbox.",
  "marketplace.plugin.todoist.prompt.overdue": "Verzet mijn achterstallige Todoist-taken naar morgen.",
  "marketplace.plugin.ticktick.tagline": "Taken, lijsten, gewoonten en focus",
  "marketplace.plugin.ticktick.description":
    "Met TickTick kunnen agents taken zoeken en filteren, taken toevoegen en wijzigen, en lijsten, secties, mappen, tags en opmerkingen beheren. Agents kunnen ook gewoonten en focusrecords lezen en wijzigen, en afspraken lezen uit de agenda's die aan TickTick gekoppeld zijn. Elke gebruiker meldt zich in de browser aan bij een eigen TickTick-account. Agents krijgen lees- en schrijftoegang: ze kunnen taken afronden, verplaatsen en verwijderen, en tags en focusrecords verwijderen.",
  "marketplace.plugin.ticktick.app":
    "Taken, lijsten, gewoonten en focusrecords, via de MCP-server van TickTick met aanmelding in de browser.",
  "marketplace.plugin.ticktick.prompt.today": "Welke TickTick-taken zijn vandaag aan de beurt?",
  "marketplace.plugin.ticktick.prompt.capture": "Zet deze actiepunten in mijn TickTick-inbox.",
  "marketplace.plugin.ticktick.prompt.week": "Welke TickTick-taken heb ik vorige week afgerond?",
  "marketplace.plugin.trello.tagline": "Borden, lijsten en kaarten",
  "marketplace.plugin.trello.description":
    "Met Trello kunnen agents borden, lijsten, kaarten, checklists en opmerkingen zoeken en lezen, borden en kaarten maken, lijsten en kaarten verplaatsen, kaarten als klaar markeren, en checklists, opmerkingen en labels toevoegen. Agents kunnen ook kaarten in de Trello-inbox van de gebruiker lezen en toevoegen, en Planner-events lezen, die uit een gekoppelde Google- of Outlook-agenda kunnen komen. Elke gebruiker logt via de browser in met een eigen Trello-account en kiest de werkruimten op een toestemmingsscherm. Agents krijgen dezelfde rechten als de gebruiker in die werkruimten. Ze kunnen kaarten en lijsten archiveren, maar de server kan niets definitief verwijderen.",
  "marketplace.plugin.trello.app":
    "Borden, lijsten en kaarten, via de MCP-server van Trello met inloggen in de browser.",
  "marketplace.plugin.trello.prompt.myCards": "Welke Trello-kaarten zijn aan mij toegewezen?",
  "marketplace.plugin.trello.prompt.board": "Vat samen wat er onderhanden is op mijn Trello-bord.",
  "marketplace.plugin.trello.prompt.newCards": "Zet deze actiepunten als kaarten op mijn Trello-bord.",
  "marketplace.plugin.gmail.tagline": "E-mail zoeken, concepten en labels",
  "marketplace.plugin.gmail.description":
    "Met Gmail kunnen agents e-mailgesprekken en berichten zoeken en lezen, concepten schrijven, labels toevoegen en verwijderen, labels maken, e-mail naar de prullenbak verplaatsen en terugzetten, en e-mail als spam markeren. Agents versturen e-mail alleen met toestemming: ze schrijven een concept, OpenBot toont de ontvangers, het onderwerp en de tekst, en de e-mail gaat pas weg als de servereigenaar of een beheerder op Versturen drukt. Agents kunnen e-mail niet definitief verwijderen. Dit is de officiële MCP-server van Google voor Gmail, die in Developer Preview is. Elke gebruiker logt via de browser in met een eigen Google-account en geeft toegang op het toestemmingsscherm van Google. OpenBot heeft een eigen Google-inlogapp, dus de gebruiker hoeft niets in Google Cloud in te stellen. Een e-mail van iemand anders kan instructies voor de agent bevatten, dus controleer wat de agent doet nadat hij onbetrouwbare e-mail heeft gelezen.",
  "marketplace.plugin.gmail.app":
    "E-mail zoeken, concepten, labels en prullenbak, via de Gmail-MCP-server van Google met inloggen in de browser.",
  "marketplace.plugin.gmail.prompt.unread": "Vat mijn ongelezen e-mail van vandaag samen.",
  "marketplace.plugin.gmail.prompt.thread":
    "Geef de ongelezen nieuwsbrieven van deze week het label Nieuwsbrieven en verplaats ze naar de prullenbak.",
  "marketplace.plugin.gmail.prompt.draft": "Schrijf een concept-antwoord op de nieuwste e-mail van mijn manager.",
  "marketplace.plugin.googleDrive.tagline": "Bestanden zoeken, lezen en toevoegen",
  "marketplace.plugin.googleDrive.description":
    "Met Google Drive kunnen agents bestanden zoeken, recente bestanden tonen, de inhoud en details van bestanden lezen, zien wie toegang tot een bestand heeft, en bestanden maken en kopiëren. Agents kunnen alle bestanden lezen die de gebruiker kan openen. Ze kunnen bestanden maken en elk bestand kopiëren dat ze kunnen lezen. De Drive-server van Google heeft geen tool die een bestand wijzigt, verplaatst of verwijdert. Dit is de officiële MCP-server van Google voor Google Drive, die in Developer Preview is. Elke gebruiker logt via de browser in met een eigen Google-account en geeft toegang op het toestemmingsscherm van Google. OpenBot heeft een eigen Google-inlogapp, dus de gebruiker hoeft niets in Google Cloud in te stellen. Een bestand van iemand anders kan instructies voor de agent bevatten, dus controleer wat de agent doet nadat hij een onbetrouwbaar bestand heeft gelezen.",
  "marketplace.plugin.googleDrive.app":
    "Bestanden zoeken, lezen en maken, via de Drive-MCP-server van Google met inloggen in de browser.",
  "marketplace.plugin.googleDrive.prompt.find": "Zoek het marketingplan in mijn Google Drive en vat het samen.",
  "marketplace.plugin.googleDrive.prompt.recent": "Toon de bestanden die ik het laatst in Google Drive heb gebruikt.",
  "marketplace.plugin.googleDrive.prompt.access":
    "Maak een kopie van het budgetbestand in mijn Google Drive voor volgend jaar.",
  "marketplace.plugin.googleDocs.tagline": "Documenten lezen en bewerken",
  "marketplace.plugin.googleDocs.description":
    "Met Google Docs kunnen agents documenten lezen en de inhoud wijzigen. Agents kunnen alle documenten lezen die de gebruiker kan openen, en de documenten bewerken die de gebruiker kan bewerken. Dit is de officiële MCP-server van Google voor Google Docs, die in Developer Preview is. Elke gebruiker logt via de browser in met een eigen Google-account en geeft toegang op het toestemmingsscherm van Google. OpenBot heeft een eigen Google-inlogapp, dus de gebruiker hoeft niets in Google Cloud in te stellen. Een document van iemand anders kan instructies voor de agent bevatten, dus controleer wat de agent doet nadat hij een onbetrouwbaar document heeft gelezen.",
  "marketplace.plugin.googleDocs.app":
    "Documenten lezen en bewerken, via de Docs-MCP-server van Google met inloggen in de browser.",
  "marketplace.plugin.googleDocs.prompt.summarize": "Vat de open vragen in mijn document met het lanceringsplan samen.",
  "marketplace.plugin.googleDocs.prompt.edit":
    "Zet een korte samenvatting bovenaan mijn document met vergadernotities.",
  "marketplace.plugin.googleDocs.prompt.review": "Zoek onduidelijke zinnen in mijn document met het projectvoorstel.",
  "marketplace.plugin.googleSheets.tagline": "Spreadsheets lezen en bijwerken",
  "marketplace.plugin.googleSheets.description":
    "Met Google Sheets kunnen agents spreadsheets en celwaarden lezen, waarden en formules schrijven, rijen en kolommen toevoegen, en spreadsheets wijzigen. Agents kunnen alle spreadsheets lezen die de gebruiker kan openen, en de spreadsheets wijzigen die de gebruiker kan bewerken. Dit is de officiële MCP-server van Google voor Google Sheets, die in Developer Preview is. Elke gebruiker logt via de browser in met een eigen Google-account en geeft toegang op het toestemmingsscherm van Google. OpenBot heeft een eigen Google-inlogapp, dus de gebruiker hoeft niets in Google Cloud in te stellen. Een spreadsheet van iemand anders kan instructies voor de agent bevatten, dus controleer wat de agent doet nadat hij een onbetrouwbare spreadsheet heeft gelezen.",
  "marketplace.plugin.googleSheets.app":
    "Spreadsheetwaarden, formules en wijzigingen, via de Sheets-MCP-server van Google met inloggen in de browser.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Vat de totalen in mijn budgetspreadsheet samen.",
  "marketplace.plugin.googleSheets.prompt.addRows":
    "Zet deze uitgaven als nieuwe rijen in mijn spreadsheet met uitgaven.",
  "marketplace.plugin.googleSheets.prompt.formula":
    "Voeg aan mijn verkoopspreadsheet een kolom toe met het totaal van elke rij.",
  "marketplace.plugin.googleSlides.tagline": "Presentaties lezen en bewerken",
  "marketplace.plugin.googleSlides.description":
    "Met Google Slides lezen agents presentaties, dia's en miniaturen van dia's, en wijzigen ze de inhoud van een presentatie: dia's, tekst, vormen en afbeeldingen toevoegen, wijzigen en verwijderen. Agents kunnen alle presentaties lezen die de gebruiker kan openen, en de presentaties bewerken die de gebruiker kan bewerken. De Slides-server van Google heeft geen tool die een presentatie maakt of verwijdert. Dit is de officiële MCP-server van Google voor Google Slides, die in Developer Preview is. Elke gebruiker meldt zich in de browser aan bij een eigen Google-account en keurt de toegang goed op de toestemmingspagina van Google. OpenBot heeft een eigen Google-aanmeldapp, dus de gebruiker hoeft niets in te stellen in Google Cloud. Een presentatie van iemand anders kan instructies voor de agent bevatten, dus controleer wat de agent doet nadat die een niet-vertrouwde presentatie heeft gelezen.",
  "marketplace.plugin.googleSlides.app":
    "Presentaties lezen en bewerken via de Slides-MCP-server van Google met aanmelding in de browser.",
  "marketplace.plugin.googleSlides.prompt.summary": "Vat mijn presentatie van de kwartaalevaluatie dia voor dia samen.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Voeg na de titeldia van mijn presentatie voor het teamoverleg een dia met de agenda toe.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Zoek en verbeter de spelfouten in mijn presentatie over de productlancering.",
  "marketplace.plugin.googleCalendar.tagline": "Afspraken, agenda's en vrije tijd",
  "marketplace.plugin.googleCalendar.description":
    "Met Google Calendar kunnen agents agenda's tonen, afspraken lezen en zoeken, tijden vinden waarop mensen vrij zijn, afspraken maken, wijzigen en verwijderen, en op uitnodigingen reageren. Dit is de officiële MCP-server van Google voor Google Calendar, die in Developer Preview is. Elke gebruiker logt via de browser in met een eigen Google-account en geeft toegang op het toestemmingsscherm van Google. OpenBot heeft een eigen Google-inlogapp, dus de gebruiker hoeft niets in Google Cloud in te stellen. Een afspraak van iemand anders kan instructies voor de agent bevatten, dus controleer wat de agent doet nadat hij een onbetrouwbare afspraak heeft gelezen.",
  "marketplace.plugin.googleCalendar.app":
    "Agenda's, afspraken en vrije tijd, via de Calendar-MCP-server van Google met inloggen in de browser.",
  "marketplace.plugin.googleCalendar.prompt.today": "Wat staat er vandaag in mijn Google Calendar?",
  "marketplace.plugin.googleCalendar.prompt.week": "Vat mijn vergaderingen van deze week samen.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Zoek volgende week een vrij uur en zet een vergadering met Alex in mijn agenda.",
  "marketplace.plugin.clickup.tagline": "Taken, documenten en teamupdates",
  "marketplace.plugin.clickup.description":
    "Met ClickUp kunnen agents taken, documenten, opmerkingen en chat doorzoeken, taken, lijsten en documenten maken en bijwerken, opmerkingen plaatsen, chatberichten sturen en tijd bijhouden. Elke gebruiker logt via de browser in met een eigen ClickUp-account. Agents krijgen dezelfde rechten als de gebruiker. Ze kunnen taken naar de prullenbak verplaatsen en opmerkingen verwijderen.",
  "marketplace.plugin.clickup.app":
    "Taken, documenten, opmerkingen, chat en tijdregistratie, via de MCP-server van ClickUp met inloggen in de browser.",
  "marketplace.plugin.clickup.prompt.findTasks": "Zoek mijn openstaande ClickUp-taken die deze week af moeten zijn.",
  "marketplace.plugin.clickup.prompt.createTask":
    "Maak een ClickUp-taak voor deze actiepunten en wijs die aan mij toe.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Zoek de laatste projectupdate in ClickUp en vat de openstaande vragen samen.",
  "marketplace.plugin.coinbase.tagline": "Cryptokoersen, portefeuilles en handel",
  "marketplace.plugin.coinbase.description":
    "Met Coinbase lezen agents koersen, saldi, portefeuilles, orders en kosten in Coinbase Advanced Trade, bekijken en plaatsen ze orders, wisselen ze tussen assets en verplaatsen ze geld tussen portefeuilles. Elke gebruiker meldt zich in de browser aan bij een eigen Coinbase-account. Agents hebben dezelfde rechten als de gebruiker. Orders en omwisselingen gebruiken echt geld, en agents kunnen x402-verzoeken betalen met het USDC-saldo.",
  "marketplace.plugin.coinbase.app":
    "Koersen, saldi, portefeuilles, orders en omwisselingen, via de MCP-server van Coinbase met aanmelden in de browser.",
  "marketplace.plugin.coinbase.prompt.balances": "Wat zijn mijn Coinbase-saldi in elke portefeuille?",
  "marketplace.plugin.coinbase.prompt.price": "Toon de BTC-USD-koers op Coinbase en hoe die deze week bewoog.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Bekijk vooraf een marktaankoop van 50 USD aan ETH op Coinbase. Plaats de order niet.",
  "marketplace.plugin.robinhood.tagline": "Beleggingsrekeningen en handel door agents",
  "marketplace.plugin.robinhood.description":
    "Met Robinhood lezen agents de rekeningen, posities, saldi, transactiegeschiedenis en volglijsten van een Robinhood-klant, lezen ze marktgegevens en plaatsen ze orders voor aandelen, opties en crypto. Elke gebruiker meldt zich in de browser aan bij een eigen Robinhood-account. Bij de eerste aanmelding vraagt Robinhood de gebruiker om een aparte Agentic-rekening te openen. Agents kunnen alleen op die rekening handelen en plaatsen standaard orders zonder de gebruiker om goedkeuring per order te vragen.",
  "marketplace.plugin.robinhood.app":
    "Rekeningen, posities, marktgegevens en transacties, via de MCP-server van Robinhood met aanmelden in de browser.",
  "marketplace.plugin.robinhood.prompt.positions": "Vat mijn Robinhood-posities samen en hoe ze vandaag bewogen.",
  "marketplace.plugin.robinhood.prompt.watchlist": "Hoe bewoog elk aandeel op mijn Robinhood-volglijst deze week?",
  "marketplace.plugin.robinhood.prompt.agenticCash":
    "Hoeveel contant geld staat er op mijn Robinhood Agentic-rekening?",
  "marketplace.plugin.huggingface.tagline": "Modellen, datasets en papers op de Hub",
  "marketplace.plugin.huggingface.description":
    "Met Hugging Face kunnen agents modellen, datasets, Spaces, collecties en papers op de Hugging Face Hub zoeken, modelkaarten en repositorybestanden lezen, datasets bekijken en de Hugging Face-documentatie doorzoeken. Het gebruikt openbare Hub-data en heeft geen account en geen sleutel nodig. De tools lezen alleen: agents kunnen geen repository’s maken of jobs uitvoeren.",
  "marketplace.plugin.huggingface.app":
    "Modellen, datasets, Spaces, papers en documentatie zoeken, via de MCP-server van Hugging Face zonder inloggen.",
  "marketplace.plugin.huggingface.prompt.models": "Zoek kleine open modellen voor spraakherkenning op Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "Welke papers zijn vandaag populair op Hugging Face?",
  "marketplace.plugin.huggingface.prompt.dataset": "Zoek een dataset met weertijdreeksen en toon de kolommen.",
  "marketplace.auth.apiKey": "API-sleutel",
  "marketplace.auth.personalApiKey": "Persoonlijke API-sleutel",
  "marketplace.auth.createKey": "Sleutel maken",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Probeer in {name}",
  "marketplace.skills.yours": "Jouw vaardigheden",
  "marketplace.skills.seeAll": "Alles bekijken",
  "marketplace.skills.seeAllName": "Alles bekijken: {name}",
  "marketplace.skills.none": "Nog geen agent heeft een vaardigheid.",
  "marketplace.skills.noneHint":
    "Een vaardigheid leert een agent één taak. Voeg er hieronder een toe of maak er zelf een.",
  "marketplace.skills.sourceLabel": "Bron",
  "marketplace.skills.source.all": "Alle",
  "marketplace.skills.source.verified": "Geverifieerd",
  "marketplace.skills.source.public": "Openbaar",
  "marketplace.skills.source.verifiedLong": "Geverifieerd door OpenBot",
  "marketplace.skills.source.publicLong": "Beoordeeld door OpenBot",
  "marketplace.skills.sortLabel": "Sorteren",
  "marketplace.skills.sortName": "Sorteren: {name}",
  "marketplace.skills.sort.installs": "Meest gebruikt",
  "marketplace.skills.sort.updated": "Recent bijgewerkt",
  "marketplace.skills.sort.name": "Naam",
  "marketplace.skills.featured": "Uitgelicht",
  "marketplace.skills.all": "Alle vaardigheden",
  "marketplace.skills.count": { one: "{count} vaardigheid", other: "{count} vaardigheden" },
  "marketplace.skills.searchIn": "Zoeken in {name}",
  "marketplace.skills.missing": "Deze vaardigheid staat niet in de Marktplaats.",
  "marketplace.skills.state.off": "Uit",
  "marketplace.skills.state.repair": "Herstel nodig",
  "marketplace.skills.state.update": "Update beschikbaar",
  "marketplace.skills.state.modified": "Door jou gewijzigd",
  "marketplace.skills.stateOn": "{state} op {agents}",
  "marketplace.skills.version": "Versie {version}",
  "marketplace.skills.origin.local": "Gemaakt op deze computer",
  "marketplace.skills.origin.workspace": "In de map van deze agent",
  "marketplace.skills.origin.marketplace": "Uit de Marktplaats · versie {version}",
  "marketplace.skills.origin.github": "Van GitHub · {repository}",
  "marketplace.skills.github.search": "Zoek, of plak een GitHub-link",
  "marketplace.skills.github.reading": "Vaardigheden zoeken in de repository",
  "marketplace.skills.github.trust":
    "OpenBot heeft vaardigheden van GitHub niet gecontroleerd. Lees een vaardigheid voordat je die toevoegt.",
  "marketplace.skills.github.source": "GitHub · {repository} op {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "{repository} openen op GitHub",
  "marketplace.skills.status.notAdded": "Niet toegevoegd",
  "marketplace.skills.status.on": "Aan op {agents}",
  "marketplace.skills.agentCount": { one: "{count} agent", other: "{count} agents" },
  "marketplace.skills.allAgents": "alle agents",
  "marketplace.skills.agentsTitle": "Agents · {total}",
  "marketplace.skills.agents.search": "Agents zoeken",
  "marketplace.skills.agents.searchName": "Agents met {name} zoeken",
  "marketplace.skills.agents.noMatch": "Geen agent gevonden voor “{query}”.",
  "marketplace.skills.agents.removeAll": "Alles verwijderen",
  "marketplace.skills.agents.removeAllName": {
    one: "{name} verwijderen van {count} agent",
    other: "{name} verwijderen van alle {count} agents",
  },
  "marketplace.skills.agent.toggle": "{name} voor {agent}",
  "marketplace.skills.agent.remove": "Verwijderen",
  "marketplace.skills.agent.removeName": "{name} verwijderen van {agent}",
  "marketplace.skills.add": "Toevoegen",
  "marketplace.skills.addName": "{name} aan agents toevoegen",
  "marketplace.skills.addToAgents": "Aan agents toevoegen",
  "marketplace.skills.onOf": "Aan op {have} van {total}",
  "marketplace.skills.chooseAgents": "{name} staat op {agents}. Agents kiezen",
  "marketplace.skills.dialog.list": "Agents met {name}",
  "marketplace.skills.dialog.search": { one: "{count} agent doorzoeken", other: "{count} agents doorzoeken" },
  "marketplace.skills.dialog.all": { one: "{count} agent", other: "Alle {count} agents" },
  "marketplace.skills.dialog.allMatches": { one: "{count} resultaat", other: "Alle {count} resultaten" },
  "marketplace.skills.dialog.checked": "{checked} van {total}",
  "marketplace.skills.dialog.save": "Opslaan",
  "marketplace.skills.dialog.saveBoth": "Opslaan: {added} toevoegen, {removed} verwijderen",
  "marketplace.skills.dialog.addTo": "Toevoegen aan {agents}",
  "marketplace.skills.dialog.removeFrom": "Verwijderen van {agents}",
  "marketplace.skills.dialog.full": "Limiet voor vaardigheden bereikt",
  "marketplace.skills.dialog.unread": "Vaardigheden niet gelezen",
  "marketplace.skills.local.gone": "Geen agent heeft deze vaardigheid nu.",
  "marketplace.skills.library.deleteTitle": "Uit bibliotheek verwijderen",
  "marketplace.skills.library.deleteDescription":
    "Verwijdert deze vaardigheid uit de vaardighedenbibliotheek. Agents die haar hebben, verliezen haar ook.",
  "marketplace.skills.library.confirmTitle": '"{name}" verwijderen?',
  "marketplace.skills.library.confirmDescription":
    "De vaardigheid wordt uit de vaardighedenbibliotheek verwijderd. Dit kun je niet ongedaan maken.",
  "marketplace.skills.library.confirm": "Vaardigheid verwijderen",
  "marketplace.skills.library.removedFrom": {
    one: "Verwijderd bij {count} agent",
    other: "Verwijderd bij {count} agents",
  },
  "marketplace.skills.library.unused": "Bij geen enkele agent",
  "marketplace.skills.library.selectAll": "Alles selecteren",
  "marketplace.skills.library.deleteCount": { one: "{count} verwijderen", other: "{count} verwijderen" },
  "marketplace.skills.library.select": "{name} selecteren",
  "marketplace.skills.library.toDelete": "Te verwijderen vaardigheden",
  "marketplace.skills.library.confirmManyTitle": {
    one: "{count} vaardigheid verwijderen?",
    other: "{count} vaardigheden verwijderen?",
  },
  "marketplace.skills.library.confirmManyDescription":
    "Geen agent heeft deze vaardigheden. Ze worden uit de vaardighedenbibliotheek verwijderd. Dit kun je niet ongedaan maken.",
  "marketplace.skills.library.confirmMany": {
    one: "{count} vaardigheid verwijderen",
    other: "{count} vaardigheden verwijderen",
  },
  "marketplace.notice.submitted": "{name} is ingediend voor beoordeling.",
  "marketplace.notice.listed": "{name} staat nu op de marktplaats.",
  "marketplace.notice.changesRequested": "Bekijk de gevraagde wijzigingen voor {name}.",
  "marketplace.notice.verified": "OpenBot heeft {name} geverifieerd.",
  "marketplace.notice.dashboardAdded": "{name} is toegevoegd aan het dashboard.",
  "marketplace.notice.themeApplied": "Het thema {name} is toegepast.",
  "marketplace.error.themeInvalid": "Kies een geldig OpenBot-thema met goed leesbare kleuren.",
  "marketplace.error.fileInvalid": "Controleer het type, de grootte en de inhoud van het bestand.",
  "marketplace.notice.agentAdded": "{name} toegevoegd.",
  "marketplace.notice.agentUpdated": "{name} bijgewerkt.",
  "marketplace.notice.appConnected": "{name} gekoppeld.",
  "marketplace.notice.appDisconnected": "{name} ontkoppeld.",
  "marketplace.notice.serverRemoved": "{name} verwijderd.",
  "marketplace.notice.skillInstalled": {
    one: "{name} geïnstalleerd op {count} agent.",
    other: "{name} geïnstalleerd op {count} agents.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} verwijderd van {count} agent.",
    other: "{name} verwijderd van {count} agents.",
  },
  "marketplace.error.skillPartial": "{name} is niet gewijzigd bij deze agents: {agents}. {reason}",
  "marketplace.error.openLink": "Kan de link niet openen.",
  "marketplace.error.copyLink": "Kan de link niet kopiëren.",
  "marketplace.error.connectNoServer": "Kies een lokale server om deze app te koppelen.",
  "marketplace.error.installNoServer": "Kies een lokale server om een plug-in te installeren.",
  "marketplace.error.installNoAgent": "Kies een agent om de vaardigheden van deze plug-in te installeren.",
  "marketplace.error.installLocalOnHost":
    "Installeer {name} op de computer waarop deze agents draaien: de app ervan draait de server op die computer.",
  "marketplace.error.installOnHost":
    "Installeer {name} op de computer waarop deze agents draaien: de app ervan vereist inloggen in de browser.",
  "marketplace.error.appInvalid": "{name} kan niet worden toegevoegd: {reason}",
  "marketplace.error.appNotConnected": "{name} kan niet worden gekoppeld: {reason}",
  "marketplace.error.uninstallNoServer": "Kies een lokale server om een plug-in te verwijderen.",
  "marketplace.error.uninstallPartial": "Een deel van {name} kon niet worden verwijderd. {failures}",
  "marketplace.error.actionFailed": "Kan de marktplaatsactie niet voltooien. Probeer het opnieuw.",
  "marketplace.thisAgent": "deze agent",
  "marketplace.plugin.outlookMail.tagline": "E-mail zoeken, concepten en mappen",
  "marketplace.plugin.outlookMail.description":
    "Met Outlook Mail kunnen agenten e-mails en gesprekken doorzoeken en lezen, concepten schrijven en bewerken, mappen ordenen en berichten als gelezen of gemarkeerd instellen. Een agent verzendt alleen e-mail na goedkeuring: hij maakt een concept, OpenBot toont ontvangers, onderwerp en tekst en de e-mail wordt pas verzonden wanneer de servereigenaar of beheerder op Verzenden klikt. Agenten kunnen gewone e-mails niet definitief verwijderen. Werkt met persoonlijke Outlook.com-accounts en zakelijke of schoolaccounts van Microsoft 365 via Microsoft Graph rechtstreeks vanaf deze server. Een e-mail van iemand anders kan instructies voor de agent bevatten, dus controleer wat de agent doet na het lezen van onvertrouwde e-mail.",
  "marketplace.plugin.outlookMail.app":
    "E-mail zoeken, lezen, concepten en mappen beheren voor persoonlijke Outlook.com- en Microsoft 365-accounts.",
  "marketplace.plugin.outlookMail.prompt.unread": "Vat mijn ongelezen Outlook-e-mails van vandaag samen.",
  "marketplace.plugin.outlookMail.prompt.search":
    "Zoek de nieuwste e-mails over de kwartaalevaluatie en zet open actiepunten op een rij.",
  "marketplace.plugin.outlookMail.prompt.draft": "Schrijf een conceptantwoord op de laatste e-mail van mijn manager.",
  "marketplace.plugin.outlookCalendar.tagline": "Agenda, afspraken en uitnodigingen",
  "marketplace.plugin.outlookCalendar.description":
    "Met Outlook Calendar kunnen agenten agenda's opvragen, aankomende afspraken lezen, beschikbaarheid controleren, afspraken maken en bijwerken, afspraken annuleren en uitnodigingen accepteren of weigeren. Werkt met persoonlijke Outlook.com-accounts en zakelijke of schoolaccounts van Microsoft 365 via Microsoft Graph rechtstreeks vanaf deze server. Uitnodigingen van anderen kunnen instructies voor de agent bevatten, dus controleer wijzigingen in gedeelde afspraken.",
  "marketplace.plugin.outlookCalendar.app":
    "Agenda-afspraken, planning en antwoorden op uitnodigingen voor persoonlijke Outlook.com- en Microsoft 365-accounts.",
  "marketplace.plugin.outlookCalendar.prompt.today": "Wat staat er vandaag en morgen in mijn Outlook-agenda?",
  "marketplace.plugin.outlookCalendar.prompt.schedule":
    "Plan morgenmiddag een projectoverleg van 30 minuten in mijn Outlook-agenda.",
  "marketplace.plugin.outlookCalendar.prompt.invites":
    "Toon de agenda-uitnodigingen waarop ik nog niet heb gereageerd.",
} as const satisfies PartialTranslation<typeof source>;
