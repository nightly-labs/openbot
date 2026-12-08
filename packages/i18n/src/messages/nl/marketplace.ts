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
  "marketplace.plugin.trypost.tagline": "Socialemediaplanning",
  "marketplace.plugin.trypost.description":
    "Met TryPost kunnen agents je gekoppelde kanalen weergeven en posts opstellen, inplannen, in de wachtrij zetten en publiceren op X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest en meer. Agents kunnen ook statistieken lezen, ideeën en goedkeuringen beheren en publicatietijden instellen. Log in de browser in op je TryPost-account en kies een workspace. Agents kunnen een post direct publiceren, dus controleer elke post voordat je hem goedkeurt.",
  "marketplace.plugin.trypost.app":
    "Kanalen, posts, wachtrij, ideeën en statistieken, via de MCP-server van TryPost met inloggen in de browser.",
  "marketplace.plugin.trypost.prompt.week": "Welke posts staan deze week ingepland?",
  "marketplace.plugin.trypost.prompt.draft":
    "Schrijf een concept voor een LinkedIn-post over onze nieuwe release, maar plan hem niet in.",
  "marketplace.plugin.trypost.prompt.analytics": "Welke van mijn posts van vorige maand hadden de meeste interactie?",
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
  "marketplace.plugin.clickup.tagline": "Taken, docs en teamupdates",
  "marketplace.plugin.clickup.description":
    "Met ClickUp kunnen agents taken, docs, opmerkingen en chats doorzoeken, taken, lijsten en docs maken en bijwerken, opmerkingen plaatsen, chatberichten sturen en tijd registreren. Elke gebruiker meldt zich in de browser aan bij een eigen ClickUp-account. Agents krijgen dezelfde rechten als de gebruiker. Ze kunnen taken naar de prullenbak verplaatsen en opmerkingen verwijderen.",
  "marketplace.plugin.clickup.app":
    "Taken, docs, opmerkingen, chat en tijdregistratie, via de MCP-server van ClickUp met aanmelding in de browser.",
  "marketplace.plugin.clickup.prompt.findTasks": "Zoek mijn open ClickUp-taken die deze week vervallen.",
  "marketplace.plugin.clickup.prompt.createTask": "Maak een ClickUp-taak van deze actiepunten en wijs die aan mij toe.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Zoek de nieuwste projectupdate in ClickUp en vat de open vragen samen.",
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
  "marketplace.plugin.mem0.tagline": "Geheugenlaag voor AI-agents",
  "marketplace.plugin.mem0.description":
    "Mem0 geeft agents een langetermijngeheugen in je Mem0-account. Agents voegen feiten en voorkeuren toe, zoeken ze op betekenis en werken ze bij of verwijderen ze. Andere AI-tools die je met Mem0 verbindt, delen dezelfde herinneringen. Om Mem0 het enige geheugen van een agent te maken, zet je het OpenBot-geheugen uit in de instellingen van de agent. Wat agents opslaan, komt in je Mem0-account.",
  "marketplace.plugin.mem0.app":
    "Voeg herinneringen toe, zoek, werk ze bij en verwijder ze in je Mem0-account, via de MCP-server van Mem0 met browserlogin.",
  "marketplace.plugin.mem0.prompt.recall": "Zoek in Mem0 wat je weet over mijn huidige projecten voordat we beginnen.",
  "marketplace.plugin.mem0.prompt.save":
    "Voeg aan Mem0 toe dat ik korte statusupdates verkies, met de openstaande vragen bovenaan.",
  "marketplace.plugin.mem0.prompt.clean":
    "Toon mijn Mem0-herinneringen over het oude kantoor en verwijder de verouderde.",
  "marketplace.plugin.appsignal.tagline": "Fouten, prestaties en logs",
  "marketplace.plugin.appsignal.description":
    "Met AppSignal zoeken agents naar foutincidenten en stacktraces, vinden ze trage acties en traces, lezen ze logs, metrics, check-ins en uptimemonitors en bouwen ze dashboards. Elke gebruiker logt via de browser in op een eigen AppSignal-account. De login geeft alle lees- en schrijftools, dus agents kunnen ook de status, ernst en toegewezen persoon van een incident wijzigen en notities toevoegen.",
  "marketplace.plugin.appsignal.app":
    "Foutincidenten, prestaties, logs, metrics en dashboards, via de MCP-server van AppSignal met browserlogin.",
  "marketplace.plugin.appsignal.prompt.newErrors":
    "Welke nieuwe fouten kreeg mijn productie-app sinds de laatste deploy?",
  "marketplace.plugin.appsignal.prompt.slowActions": "Welke acties waren deze week het traagst, en waarom?",
  "marketplace.plugin.appsignal.prompt.uptime": "Is er in de afgelopen 24 uur een uptimemonitor of check-in mislukt?",
  "marketplace.plugin.cloud66.tagline": "Applicaties, deploys en servers",
  "marketplace.plugin.cloud66.description":
    "Met Cloud 66 tonen agents accounts, applicaties, servers en clouds, lezen ze deployments en hun logs, starten ze deployments, beheren ze deploymentprofielen en maken ze Deploy v3-clusters. Elke gebruiker logt via de browser in op een eigen Cloud 66-account en kiest de rechten op de toestemmingspagina. Agents kunnen niet meer dan de Cloud 66-rol van de gebruiker toestaat. Deployen en servers maken kan geld kosten. Om een applicatie of een deploymentprofiel te verwijderen, of een cloud toe te voegen, vraagt Cloud 66 de agent om een bevestigingslink te tonen. Kan de chat die niet tonen, doe deze acties dan in het Cloud 66-dashboard.",
  "marketplace.plugin.cloud66.app":
    "Applicaties, deployments, servers, clouds en clusters, via de MCP-server van Cloud 66 met browserlogin.",
  "marketplace.plugin.cloud66.prompt.applications": "Welke applicaties staan in mijn Cloud 66-accounts?",
  "marketplace.plugin.cloud66.prompt.failedDeploy":
    "Waarom is de laatste deployment van mijn app mislukt? Lees de logs.",
  "marketplace.plugin.cloud66.prompt.deploy": "Deploy mijn staging-applicatie en laat me weten wanneer die klaar is.",
  "marketplace.plugin.openpanel.tagline": "Open-source web- en productanalyse",
  "marketplace.plugin.openpanel.description":
    "Met OpenPanel vragen agents events, sessies, profielen, funnels, retentie, toppagina's en verwijzers op, en lezen ze dashboards en rapporten in OpenPanel. Een leesclient ziet één project. Een rootclient ziet alle projecten van de organisatie en kan ook dashboards en rapporten wijzigen. De MCP-token uit Settings → API Clients komt in één Authorization-header.",
  "marketplace.plugin.openpanel.app":
    "Events, sessies, profielen, funnels, retentie en dashboards, via de MCP-server van OpenPanel met een MCP-token.",
  "marketplace.plugin.openpanel.prompt.overview":
    "Hoeveel bezoekers en sessies hadden we de afgelopen 7 dagen, vergeleken met de week ervoor?",
  "marketplace.plugin.openpanel.prompt.funnel":
    "Toon de aanmeldfunnel van de afgelopen 30 dagen en de stap met de grootste uitval.",
  "marketplace.plugin.openpanel.prompt.retention":
    "Wat is de wekelijkse retentie van gebruikers die zich deze maand hebben aangemeld?",
  "marketplace.plugin.bulkpublish.tagline": "Social media inplannen",
  "marketplace.plugin.bulkpublish.description":
    "Met BulkPublish tonen agents je verbonden social-mediakanalen, uploaden ze afbeeldingen en video en maken ze concepten van berichten, plannen ze in of publiceren ze op 15 netwerken, zoals Instagram, TikTok, YouTube, LinkedIn, X en Pinterest. Agents lezen ook berichtanalyses, en lezen en beantwoorden reacties, directe berichten en recensies in de Inbox. Log via de browser in op je BulkPublish-account. Agents kunnen een bericht direct publiceren, dus controleer elk bericht voordat je het goedkeurt.",
  "marketplace.plugin.bulkpublish.app":
    "Kanalen, berichten, media, analyses en de Inbox, via de MCP-server van BulkPublish met browserlogin.",
  "marketplace.plugin.bulkpublish.prompt.channels": "Welke social-mediakanalen zijn met BulkPublish verbonden?",
  "marketplace.plugin.bulkpublish.prompt.week": "Welke berichten staan gepland voor volgende week?",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "Schrijf een concept voor een LinkedIn-bericht over onze nieuwe release, maar plan het niet in.",
  "marketplace.plugin.1inch.tagline": "API-documentatie en SDK-voorbeelden",
  "marketplace.plugin.1inch.description":
    "Met 1inch doorzoeken agents de documentatie van de 1inch Business API en lezen ze SDK-codevoorbeelden voor swaps, limietorders en andere integraties. Zoeken in de documentatie en SDK-voorbeelden vragen geen account en geen sleutel.",
  "marketplace.plugin.1inch.app":
    "Zoeken in de 1inch-documentatie en SDK-voorbeelden, via de 1inch MCP-server zonder login.",
  "marketplace.plugin.1inch.prompt.swapApi":
    "Hoe krijg ik een swapofferte met de 1inch API? Toon de requestparameters.",
  "marketplace.plugin.1inch.prompt.sdkExample": "Toon het SDK-voorbeeld voor het maken van een limietorder.",
  "marketplace.plugin.1inch.prompt.chains": "Welke chains ondersteunt de 1inch Swap API?",
  "marketplace.plugin.21st.tagline": "Catalogus van React UI-componenten",
  "marketplace.plugin.21st.description":
    "Met 21st zoeken agents in een catalogus van React UI-componenten en voegen ze de gekozen componenten aan het project toe. Elke gebruiker logt via de browser in op een eigen 21st-account.",
  "marketplace.plugin.21st.app": "UI-componenten zoeken en installeren, via de MCP-server van 21st met browserlogin.",
  "marketplace.plugin.21st.prompt.pricingTable": "Zoek een prijstabelcomponent die bij deze landingspagina past.",
  "marketplace.plugin.21st.prompt.navbar": "Voeg een responsieve navigatiebalkcomponent toe aan de header.",
  "marketplace.plugin.21st.prompt.compare": "Toon drie datumkiezercomponenten en vergelijk hun props.",
  "marketplace.plugin.2chat.tagline": "WhatsApp, sms en spraak",
  "marketplace.plugin.2chat.description":
    "Met 2Chat lezen agents WhatsApp- en sms-gesprekken, zoeken ze contacten op en voegen ze toe, en schrijven ze conceptantwoorden op de 2Chat-nummers van het ingelogde account. Elke gebruiker logt via de browser in op een eigen 2Chat-account.",
  "marketplace.plugin.2chat.app":
    "Tools voor WhatsApp, sms, contacten en gesprekken, via de MCP-server van 2Chat met browserlogin.",
  "marketplace.plugin.2chat.prompt.unread": "Vat de WhatsApp-gesprekken samen waarop nog geen antwoord is gekomen.",
  "marketplace.plugin.2chat.prompt.contact": "Voeg een contact toe voor Ana Ruiz met haar telefoonnummer en bedrijf.",
  "marketplace.plugin.2chat.prompt.draftReply":
    "Schrijf een conceptantwoord op het laatste bericht van deze klant over de leverdatum.",
  "marketplace.plugin.adobeAnalytics.tagline": "Webanalyserapporten en segmenten",
  "marketplace.plugin.adobeAnalytics.description":
    "Met Adobe Analytics vinden agents rapportsuites, dimensies, metrics, segmenten en Workspace-projecten, en draaien ze gerangschikte rapporten en trendrapporten. Elke gebruiker logt via de browser in met een eigen Adobe ID en kiest een organisatie. Een Adobe-beheerder moet het account eerst MCP Read-only Access of MCP Full Access geven. Met MCP Full Access kunnen agents ook segmenten, berekende metrics, datumbereiken en Workspace-projecten maken en bijwerken.",
  "marketplace.plugin.adobeAnalytics.app":
    "Rapportsuites, rapporten, segmenten en Workspace-projecten, via de MCP-server van Adobe met browserlogin.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "Welke pagina's hadden vorige week de meeste bezoeken?",
  "marketplace.plugin.adobeAnalytics.prompt.trend":
    "Toon de dagelijkse bestellingen van deze maand en vergelijk ze met vorige maand.",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "Welke segmenten hebben we voor mobiele bezoekers, en hoe zijn ze gedefinieerd?",
  "marketplace.plugin.adspirer.tagline": "Rapportage van advertentiecampagnes",
  "marketplace.plugin.adspirer.description":
    "Met Adspirer lezen agents campagneprestaties en schrijven ze conceptwijzigingen voor campagnes in Google Ads-, Meta Ads-, LinkedIn Ads- en TikTok Ads-accounts die de gebruiker in Adspirer verbindt. Elke gebruiker logt via de browser in op een eigen Adspirer-account.",
  "marketplace.plugin.adspirer.app":
    "Rapportage van advertentieaccounts en campagnebeheer, via de MCP-server van Adspirer met browserlogin.",
  "marketplace.plugin.adspirer.prompt.weekly":
    "Hoe presteerden mijn Google Ads-campagnes vorige week vergeleken met de week ervoor?",
  "marketplace.plugin.adspirer.prompt.waste": "Welke zoekwoorden kostten deze maand het meest zonder conversies?",
  "marketplace.plugin.adspirer.prompt.draftAds": "Schrijf drie nieuwe advertentiekoppen voor de lentesale-campagne.",
  "marketplace.plugin.affinity.tagline": "Relatie-CRM voor dealmaking",
  "marketplace.plugin.affinity.description":
    "Met Affinity zoeken agents mensen, bedrijven en kansen, lezen ze notities en interactiegeschiedenis en werken ze lijsten bij in de CRM van het ingelogde account. Elke gebruiker logt via de browser in op een eigen Affinity-account.",
  "marketplace.plugin.affinity.app":
    "Zoeken in de CRM, notities en lijstupdates, via de MCP-server van Affinity met browserlogin.",
  "marketplace.plugin.affinity.prompt.whoKnows": "Wie in mijn team heeft de sterkste band met dit bedrijf?",
  "marketplace.plugin.affinity.prompt.pipeline":
    "Vat de deals in mijn pipelinelijst samen waarmee in 30 dagen geen contact was.",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "Maak een briefing over deze oprichter op basis van onze notities en eerdere e-mails.",
  "marketplace.plugin.agentmail.tagline": "E-mailinboxen voor agents",
  "marketplace.plugin.agentmail.description":
    "Met AgentMail maken agents e-mailinboxen, lezen ze threads en schrijven en versturen ze berichten vanuit die inboxen. Elke gebruiker logt via de browser in op een eigen AgentMail-account.",
  "marketplace.plugin.agentmail.app":
    "Tools voor inboxen, threads en berichten, via de MCP-server van AgentMail met browserlogin.",
  "marketplace.plugin.agentmail.prompt.newInbox": "Maak een inbox voor de supportagent.",
  "marketplace.plugin.agentmail.prompt.summarize": "Vat de ongelezen threads in de supportinbox samen.",
  "marketplace.plugin.agentmail.prompt.draft":
    "Schrijf een conceptantwoord op het laatste bericht in de factuurthread.",
  "marketplace.plugin.ahrefs.tagline": "SEO- en zoekwoorddata",
  "marketplace.plugin.ahrefs.description":
    "Met Ahrefs onderzoeken agents zoekwoorden, backlinks, organisch verkeer en sites van concurrenten met Ahrefs-data. Elke gebruiker logt via de browser in op een eigen Ahrefs-account.",
  "marketplace.plugin.ahrefs.app":
    "Onderzoek naar zoekwoorden, backlinks en sites, via de MCP-server van Ahrefs met browserlogin.",
  "marketplace.plugin.ahrefs.prompt.keywords":
    "Zoek zoekwoorden met lage moeilijkheid over espressomachines voor thuis.",
  "marketplace.plugin.ahrefs.prompt.competitors":
    "Welke pagina's brengen het meeste organische verkeer naar deze concurrent?",
  "marketplace.plugin.ahrefs.prompt.backlinks": "Toon de nieuwe backlinks naar onze site van de afgelopen 30 dagen.",
  "marketplace.plugin.airwallex.tagline": "Zakelijke rekeningen en kaarten",
  "marketplace.plugin.airwallex.description":
    "Met Airwallex lezen agents saldo's en transacties, bouwen ze cashflowrapporten, maken ze begunstigden en geven ze kaarten uit in het productieaccount van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Airwallex-account.",
  "marketplace.plugin.airwallex.app":
    "Saldo's, transacties, rapporten, begunstigden en kaarten, via de MCP-server van Airwallex met browserlogin.",
  "marketplace.plugin.airwallex.prompt.balances": "Wat zijn mijn saldo's per valuta vandaag?",
  "marketplace.plugin.airwallex.prompt.cashflow": "Maak een cashflowrapport voor vorige maand.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "Welke kaarten hadden dit kwartaal de meeste uitgaven?",
  "marketplace.plugin.akiflow.tagline": "Taken en agendaplanning",
  "marketplace.plugin.akiflow.description":
    "Met Akiflow lezen en voegen agents taken toe, plannen ze de dag en controleren ze agenda-afspraken in het ingelogde account. Elke gebruiker logt via de browser in op een eigen Akiflow-account.",
  "marketplace.plugin.akiflow.app":
    "Tools voor taken, agenda en planning, via de MCP-server van Akiflow met browserlogin.",
  "marketplace.plugin.akiflow.prompt.today": "Wat staat er vandaag op mijn planning?",
  "marketplace.plugin.akiflow.prompt.addTask":
    "Voeg een taak toe om het concept van het contract vrijdagochtend te beoordelen.",
  "marketplace.plugin.akiflow.prompt.freeTime": "Waar heb ik deze week twee vrije uren voor geconcentreerd werk?",
  "marketplace.plugin.aleph.tagline": "Financiële data voor FP&A",
  "marketplace.plugin.aleph.description":
    "Met Aleph bevragen agents de financiële data, rapporten en modellen van de Aleph-workspace van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Aleph-account.",
  "marketplace.plugin.aleph.app": "Financiële data en rapportquery's, via de MCP-server van Aleph met browserlogin.",
  "marketplace.plugin.aleph.prompt.variance":
    "Leg het verschil tussen budget en werkelijke cijfers van vorig kwartaal uit.",
  "marketplace.plugin.aleph.prompt.burn": "Wat is onze maandelijkse burn rate over de afgelopen zes maanden?",
  "marketplace.plugin.aleph.prompt.boardSummary":
    "Schrijf een samenvatting van de omzet- en margetrends voor het bestuursdossier.",
  "marketplace.plugin.algolia.tagline": "Beheer van zoekindexen",
  "marketplace.plugin.algolia.description":
    "Met Algolia doorzoeken agents indexen, lezen en wijzigen ze indexinstellingen en bekijken ze zoekanalyses in de applicaties waartoe de ingelogde gebruiker toegang heeft. Elke gebruiker logt via de browser in op een eigen Algolia-account.",
  "marketplace.plugin.algolia.app":
    "Zoeken in indexen, instellingen en analyses, via de MCP-server van Algolia met browserlogin.",
  "marketplace.plugin.algolia.prompt.noResults": "Welke zoekopdrachten gaven vorige week geen resultaten?",
  "marketplace.plugin.algolia.prompt.settings":
    "Toon de doorzoekbare attributen en rangschikkingsinstellingen van de producten-index.",
  "marketplace.plugin.algolia.prompt.testQuery":
    "Zoek in de producten-index naar 'running shoes' en leg de rangschikking uit.",
  "marketplace.plugin.allo.tagline": "Zakelijke telefoon en sms",
  "marketplace.plugin.allo.description":
    "Met Allo lezen agents gespreksopnames als tekst en sms, zoeken ze contacten op en werken ze bij, en schrijven ze conceptberichten in de ingelogde workspace. Elke gebruiker logt via de browser in op een eigen Allo-account.",
  "marketplace.plugin.allo.app":
    "Tools voor gesprekken, sms en contacten, via de MCP-server van Allo met browserlogin.",
  "marketplace.plugin.allo.prompt.missed": "Welke gesprekken heb ik vandaag gemist, en wat wilden de bellers?",
  "marketplace.plugin.allo.prompt.transcript": "Vat mijn laatste gesprek met deze klant samen.",
  "marketplace.plugin.allo.prompt.contact": "Werk het contact van Tom Becker bij met de nieuwe naam van zijn bedrijf.",
  "marketplace.plugin.alphavantage.tagline": "Aandelen- en marktdata",
  "marketplace.plugin.alphavantage.description":
    "Met Alpha Vantage zoeken agents aandelenkoersen, bedrijfsfundamentals, forex- en cryptokoersen, economische indicatoren en technische indicatoren op. Elke gebruiker logt via de browser in op een eigen Alpha Vantage-account.",
  "marketplace.plugin.alphavantage.app":
    "Marktkoersen, fundamentals en indicatoren, via de MCP-server van Alpha Vantage met browserlogin.",
  "marketplace.plugin.alphavantage.prompt.quote": "Wat is de laatste koers en de dagelijkse verandering van MSFT?",
  "marketplace.plugin.alphavantage.prompt.earnings":
    "Vergelijk de winst van de laatste vier kwartalen van AAPL en GOOGL.",
  "marketplace.plugin.alphavantage.prompt.rsi": "Toon de 14-daagse RSI van NVDA over de afgelopen maand.",
  "marketplace.plugin.amplemarket.tagline": "Salesprospectie en verrijking",
  "marketplace.plugin.amplemarket.description":
    "Met Amplemarket vinden en onderzoeken agents leads, verrijken ze bedrijven en contacten, bekijken ze outreachactiviteit en voegen ze leads toe aan lijsten in het ingelogde account. Elke gebruiker logt via de browser in op een eigen Amplemarket-account.",
  "marketplace.plugin.amplemarket.app":
    "Leads zoeken, verrijking en outreachdata, via de MCP-server van Amplemarket met browserlogin.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "Zoek financiële hoofden bij logistieke bedrijven in Duitsland met 200 tot 1.000 medewerkers.",
  "marketplace.plugin.amplemarket.prompt.account":
    "Onderzoek dit bedrijf: techstack, recente aanwervingen en financiering.",
  "marketplace.plugin.amplemarket.prompt.touchpoints": "Wat waren onze eerdere contactmomenten met dit e-mailadres?",
  "marketplace.plugin.amplitude.tagline": "Productanalyse",
  "marketplace.plugin.amplitude.description":
    "Met Amplitude bevragen agents events, grafieken, dashboards en experimenten in de projecten waartoe de ingelogde gebruiker toegang heeft. Elke gebruiker logt via de browser in op een eigen Amplitude-account.",
  "marketplace.plugin.amplitude.app":
    "Productanalysequery's en grafieken, via de MCP-server van Amplitude met browserlogin.",
  "marketplace.plugin.amplitude.prompt.retention":
    "Hoe veranderde de retentie in de eerste week na de laatste release?",
  "marketplace.plugin.amplitude.prompt.funnel": "Waar haken gebruikers af in de aanmeldfunnel?",
  "marketplace.plugin.amplitude.prompt.experiment": "Vat de resultaten van het lopende checkoutexperiment samen.",
  "marketplace.plugin.ando.tagline": "Teamchat met agents",
  "marketplace.plugin.ando.description":
    "Met Ando sluiten agents zich als lid aan bij een workspace, lezen ze kanalen en threads en plaatsen ze berichten. Elke gebruiker logt via de browser in op een eigen Ando-account.",
  "marketplace.plugin.ando.app":
    "Tools voor kanalen, threads en berichten, via de MCP-server van Ando met browserlogin.",
  "marketplace.plugin.ando.prompt.catchUp": "Vat samen wat er vandaag in het productkanaal is gebeurd.",
  "marketplace.plugin.ando.prompt.mentions": "In welke threads word ik genoemd en wacht er nog een antwoord?",
  "marketplace.plugin.ando.prompt.draftUpdate": "Schrijf een conceptstatusupdate voor de lanceringsthread.",
  "marketplace.plugin.apify.tagline": "Webscraping en automatisering",
  "marketplace.plugin.apify.description":
    "Met Apify doorzoeken agents de Apify Store, draaien ze Actors die webdata scrapen en uitlezen, en lezen ze de resultaten. Elke gebruiker logt via de browser in op een eigen Apify-account.",
  "marketplace.plugin.apify.app":
    "Actors zoeken, runs en datasetresultaten, via de MCP-server van Apify met browserlogin.",
  "marketplace.plugin.apify.prompt.findActor": "Zoek een Actor die reviews uit Google Maps haalt.",
  "marketplace.plugin.apify.prompt.scrape": "Scrape de productnamen en prijzen van deze categoriepagina.",
  "marketplace.plugin.apify.prompt.lastRun": "Toon de resultaten van mijn laatste Actor-run.",
  "marketplace.plugin.apollo.tagline": "B2B-contacten en prospectie",
  "marketplace.plugin.apollo.description":
    "Met Apollo zoeken agents B2B-contacten en bedrijven, verrijken ze records en bekijken ze sequences in het ingelogde account. Elke gebruiker logt via de browser in op een eigen Apollo-account.",
  "marketplace.plugin.apollo.app":
    "Contacten zoeken, verrijking en sequences, via de MCP-server van Apollo met browserlogin.",
  "marketplace.plugin.apollo.prompt.findContacts": "Zoek VP's engineering bij fintechbedrijven in Londen.",
  "marketplace.plugin.apollo.prompt.enrich": "Verrijk deze lijst bedrijven met grootte, branche en locatie.",
  "marketplace.plugin.apollo.prompt.sequences": "Welke van mijn sequences had deze maand het beste reactiepercentage?",
  "marketplace.plugin.artie.tagline": "Datapijplijnen in realtime",
  "marketplace.plugin.artie.description":
    "Met Artie maken, controleren en beheren agents de realtime databasereplicatiepijplijnen van het ingelogde account. Elke gebruiker logt via de browser in op een eigen Artie-account.",
  "marketplace.plugin.artie.app":
    "Pijplijnen instellen, status en beheer, via de MCP-server van Artie met browserlogin.",
  "marketplace.plugin.artie.prompt.status": "Welke van mijn pijplijnen hebben nu fouten of vertraging?",
  "marketplace.plugin.artie.prompt.tables": "Toon de tabellen die de Postgres-pijplijn naar Snowflake repliceert.",
  "marketplace.plugin.artie.prompt.newPipeline":
    "Help me een pijplijn op te zetten van onze MySQL-database naar BigQuery.",
  "marketplace.plugin.atlan.tagline": "Datacatalogus en lineage",
  "marketplace.plugin.atlan.description":
    "Met Atlan zoeken agents data-assets, lezen ze lineage en eigenaarschap en werken ze assetmetadata bij met de rechten van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Atlan-account.",
  "marketplace.plugin.atlan.app": "Assets zoeken, lineage en metadata, via de MCP-server van Atlan met browserlogin.",
  "marketplace.plugin.atlan.prompt.findTable": "Welke tabel bevat de gecertificeerde omzetcijfers?",
  "marketplace.plugin.atlan.prompt.lineage": "Toon de upstream lineage van het maandelijkse churndashboard.",
  "marketplace.plugin.atlan.prompt.owner": "Wie is eigenaar van de orders-tabel, en welke dashboards gebruiken die?",
  "marketplace.plugin.attio.tagline": "CRM-records en deals",
  "marketplace.plugin.attio.description":
    "Met Attio zoeken agents records, werken ze deals bij, loggen ze notities en maken ze taken in de workspace van het ingelogde account. Elke gebruiker logt via de browser in op een eigen Attio-account.",
  "marketplace.plugin.attio.app":
    "Records zoeken, dealupdates, notities en taken, via de MCP-server van Attio met browserlogin.",
  "marketplace.plugin.attio.prompt.staleDeals":
    "Welke openstaande deals hadden de afgelopen twee weken geen activiteit?",
  "marketplace.plugin.attio.prompt.logNote":
    "Log een notitie bij de Acme-deal met de punten uit het gesprek van vandaag.",
  "marketplace.plugin.attio.prompt.followUp": "Maak een taak om volgende dinsdag contact op te nemen met dit contact.",
  "marketplace.plugin.awsKnowledge.tagline": "AWS-documentatie opzoeken",
  "marketplace.plugin.awsKnowledge.description":
    "Met AWS Knowledge zoeken en lezen agents actuele AWS-documentatie en controleren ze welke services en functies in elke AWS Region beschikbaar zijn. Er is geen account en geen sleutel nodig.",
  "marketplace.plugin.awsKnowledge.app":
    "Zoeken in AWS-documentatie en beschikbaarheid per regio, via de AWS Knowledge MCP-server zonder login.",
  "marketplace.plugin.awsKnowledge.prompt.region": "Is Amazon Bedrock beschikbaar in eu-central-1?",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice":
    "Wat raadt de AWS-documentatie aan voor toegangsbeheer van S3-buckets?",
  "marketplace.plugin.awsKnowledge.prompt.limits":
    "Wat zijn de standaardlimieten voor Lambda-concurrency, en hoe verhoog ik ze?",
  "marketplace.plugin.base44.tagline": "AI-appbouwer",
  "marketplace.plugin.base44.description":
    "Met Base44 maken en beheren agents Base44-projecten, bewerken ze de code van een app in de sandbox en roepen ze de Base44-platform-API aan. Elke gebruiker logt via de browser in op een eigen Base44-account.",
  "marketplace.plugin.base44.app":
    "Tools voor projecten, appcode en platform, via de MCP-server van Base44 met browserlogin.",
  "marketplace.plugin.base44.prompt.listApps": "Toon mijn Base44-apps en wanneer elk voor het laatst is gewijzigd.",
  "marketplace.plugin.base44.prompt.newApp": "Maak een Base44-app voor het boeken van vergaderruimtes.",
  "marketplace.plugin.base44.prompt.fix": "Los de formuliervalidatie op de aanmeldpagina van mijn app op.",
  "marketplace.plugin.basecamp.tagline": "Projecten, to-do's en berichten",
  "marketplace.plugin.basecamp.description":
    "Met Basecamp lezen agents projecten en berichtthreads, voegen ze to-do's toe en plaatsen ze updates met de toegang die de ingelogde gebruiker al heeft. Elke gebruiker logt via de browser in op een eigen Basecamp-account.",
  "marketplace.plugin.basecamp.app":
    "Tools voor projecten, to-do's en berichten, via de MCP-server van Basecamp met browserlogin.",
  "marketplace.plugin.basecamp.prompt.catchUp":
    "Breng me op de hoogte van het website-herontwerpproject van deze week.",
  "marketplace.plugin.basecamp.prompt.overdue": "Welke aan mij toegewezen to-do's zijn te laat?",
  "marketplace.plugin.basecamp.prompt.addTodo":
    "Voeg een to-do toe om de lanceringschecklist uiterlijk donderdag te beoordelen.",
  "marketplace.plugin.beehiiv.tagline": "Nieuwsbriefberichten en abonnees",
  "marketplace.plugin.beehiiv.description":
    "Met beehiiv lezen agents berichten, abonnees en prestatiedata, en schrijven ze conceptberichten in de publicaties van het ingelogde account. Elke gebruiker logt via de browser in op een eigen beehiiv-account.",
  "marketplace.plugin.beehiiv.app":
    "Tools voor berichten, abonnees en analyses, via de MCP-server van beehiiv met browserlogin.",
  "marketplace.plugin.beehiiv.prompt.topPosts":
    "Welke van mijn laatste tien berichten hadden de beste open- en klikpercentages?",
  "marketplace.plugin.beehiiv.prompt.growth": "Hoe veranderde mijn aantal abonnees deze maand, en via welke bronnen?",
  "marketplace.plugin.beehiiv.prompt.draftPost": "Schrijf een conceptbericht dat onze nieuwe prijzen aankondigt.",
  "marketplace.plugin.betterstack.tagline": "Uptime, logs en incidenten",
  "marketplace.plugin.betterstack.description":
    "Met Better Stack controleren agents monitors en incidenten, bevragen ze logs en metrics en lezen ze bereikbaarheidsroosters in het ingelogde team. Elke gebruiker logt via de browser in op een eigen Better Stack-account.",
  "marketplace.plugin.betterstack.app":
    "Tools voor monitors, incidenten en logs, via de MCP-server van Better Stack met browserlogin.",
  "marketplace.plugin.betterstack.prompt.incidents": "Welke incidenten zijn open, en wat veroorzaakte ze?",
  "marketplace.plugin.betterstack.prompt.errors":
    "Zoek de meest voorkomende fouten in de API-logs van het afgelopen uur.",
  "marketplace.plugin.betterstack.prompt.onCall": "Wie heeft dit weekend bereikbaarheidsdienst?",
  "marketplace.plugin.bird.tagline": "API's voor e-mail, sms en WhatsApp",
  "marketplace.plugin.bird.description":
    "Met Bird versturen agents e-mail-, sms- en WhatsApp-berichten, verifiëren ze domeinen, beheren ze nummers en bekijken ze de bezorging van berichten in de workspace van het ingelogde account. Elke gebruiker logt via de browser in op een eigen Bird-account.",
  "marketplace.plugin.bird.app":
    "Tools voor berichten, domeinen, nummers en bezorging, via de MCP-server van Bird met browserlogin.",
  "marketplace.plugin.bird.prompt.delivery":
    "Waarom is de laatste e-mail voor het resetten van het wachtwoord naar dit adres mislukt?",
  "marketplace.plugin.bird.prompt.domain":
    "Controleer de DNS-records van ons verzenddomein en vertel me wat er ontbreekt.",
  "marketplace.plugin.bird.prompt.testSms": "Stuur een test-sms naar mijn eigen nummer met de nieuwe sjabloon.",
  "marketplace.plugin.blotato.tagline": "Social media publiceren",
  "marketplace.plugin.blotato.description":
    "Met Blotato schrijven agents concepten, plannen ze in en publiceren ze berichten op de socialmedia-accounts die de gebruiker in Blotato verbindt. Elke gebruiker logt via de browser in op een eigen Blotato-account.",
  "marketplace.plugin.blotato.app":
    "Berichten schrijven, inplannen en publiceren, via de MCP-server van Blotato met browserlogin.",
  "marketplace.plugin.blotato.prompt.draftThread": "Schrijf een LinkedIn-bericht op basis van dit blogartikel.",
  "marketplace.plugin.blotato.prompt.schedule": "Plan dit bericht in voor dinsdag om 9:00 op mijn X-account.",
  "marketplace.plugin.blotato.prompt.queue": "Welke berichten staan deze week gepland?",
  "marketplace.plugin.brex.tagline": "Uitgaven, kaarten en facturen",
  "marketplace.plugin.brex.description":
    "Met Brex zoeken agents uitgaven, gebruikers, kaarten, banktransacties en facturen op in het account van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Brex-account.",
  "marketplace.plugin.brex.app":
    "Uitgaven, kaarten, transacties en facturen opzoeken, via de MCP-server van Brex met browserlogin.",
  "marketplace.plugin.brex.prompt.missingReceipts": "Bij welke van mijn uitgaven van deze maand ontbreken bonnetjes?",
  "marketplace.plugin.brex.prompt.teamSpend": "Vat de kaartuitgaven per team van vorig kwartaal samen.",
  "marketplace.plugin.brex.prompt.bills": "Welke facturen moeten de komende twee weken worden betaald?",
  "marketplace.plugin.brightdata.tagline": "Zoeken op het web en scrapen",
  "marketplace.plugin.brightdata.description":
    "Met Bright Data zoeken agents op het web, lezen ze pagina's als Markdown en verzamelen ze gestructureerde data van openbare sites via de unblocking- en browserinfrastructuur van Bright Data. Elke gebruiker logt via de browser in op een eigen Bright Data-account, en verzoeken gebruiken het quotum van dat account.",
  "marketplace.plugin.brightdata.app":
    "Zoeken op het web, pagina's scrapen en gestructureerde webdata, via de MCP-server van Bright Data met browserlogin.",
  "marketplace.plugin.brightdata.prompt.search":
    "Zoek op het web naar recente reviews van dit product en vat ze samen.",
  "marketplace.plugin.brightdata.prompt.scrape": "Lees deze pagina als Markdown en toon de prijzen die erop staan.",
  "marketplace.plugin.brightdata.prompt.compare":
    "Verzamel de openbare prijspagina's van deze drie concurrenten en vergelijk de abonnementen.",
  "marketplace.plugin.browserless.tagline": "Cloudbrowsers voor agents",
  "marketplace.plugin.browserless.description":
    "Met Browserless openen agents pagina's in een gehoste browser, lezen ze de inhoud, maken ze schermafbeeldingen en pdf's, ook van sites die JavaScript nodig hebben. Elke gebruiker logt via de browser in op een eigen Browserless-account.",
  "marketplace.plugin.browserless.app":
    "Gehoste browsersessies, pagina-inhoud, schermafbeeldingen en pdf's, via de MCP-server van Browserless met browserlogin.",
  "marketplace.plugin.browserless.prompt.readPage": "Open deze pagina in een browser en geef me de hoofdtekst.",
  "marketplace.plugin.browserless.prompt.screenshot":
    "Maak een schermafbeelding van de volledige pagina van onze prijspagina.",
  "marketplace.plugin.browserless.prompt.pdf": "Maak een pdf van dit artikel.",
  "marketplace.plugin.buffer.tagline": "Social media inplannen",
  "marketplace.plugin.buffer.description":
    "Met Buffer lezen agents verbonden kanalen, de berichtenwachtrij, concepten en ideeën, lezen ze berichtanalyses en schrijven, plannen of bewerken ze berichten. Elke gebruiker logt via de browser in op een eigen Buffer-account.",
  "marketplace.plugin.buffer.app":
    "Kanalen, wachtrij, concepten, ideeën en berichtanalyses, via de MCP-server van Buffer met browserlogin.",
  "marketplace.plugin.buffer.prompt.queue": "Wat staat deze week in mijn Buffer-wachtrij?",
  "marketplace.plugin.buffer.prompt.draft":
    "Schrijf een LinkedIn-bericht over onze nieuwe release en sla het op als Buffer-concept.",
  "marketplace.plugin.buffer.prompt.analytics":
    "Welke van mijn berichten van vorige maand kregen de meeste interactie?",
  "marketplace.plugin.buildkite.tagline": "CI-pijplijnen en builds",
  "marketplace.plugin.buildkite.description":
    "Met Buildkite lezen agents pijplijnen, builds, jobs, logs en testresultaten, en zoeken ze uit waarom een build is mislukt, in de organisaties van het ingelogde account. Elke gebruiker logt via de browser in op een eigen Buildkite-account.",
  "marketplace.plugin.buildkite.app":
    "Pijplijnen, builds, joblogs en testresultaten, via de MCP-server van Buildkite met browserlogin.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "Waarom is de laatste build op main mislukt?",
  "marketplace.plugin.buildkite.prompt.flaky": "Welke tests faalden het vaakst in de builds van de afgelopen week?",
  "marketplace.plugin.buildkite.prompt.status": "Toon de status van de openstaande builds voor deze branch.",
  "marketplace.plugin.calendly.tagline": "Plannen en beschikbaarheid",
  "marketplace.plugin.calendly.description":
    "Met Calendly controleren agents beschikbaarheid, zoeken ze geplande afspraken en genodigden op en beheren ze afspraaktypen en boekingslinks. Elke gebruiker logt via de browser in op een eigen Calendly-account.",
  "marketplace.plugin.calendly.app":
    "Beschikbaarheid, geplande afspraken en boekingslinks, via de MCP-server van Calendly met browserlogin.",
  "marketplace.plugin.calendly.prompt.week": "Welke Calendly-afspraken heb ik deze week?",
  "marketplace.plugin.calendly.prompt.availability": "Wanneer ben ik donderdag vrij voor een afspraak van 30 minuten?",
  "marketplace.plugin.calendly.prompt.link":
    "Geef me de boekingslink voor mijn afspraaktype voor een kennismakingsgesprek.",
  "marketplace.plugin.cartesia.tagline": "Spraak en stemmen",
  "marketplace.plugin.cartesia.description":
    "Met Cartesia zetten agents tekst om in spraak, transcriberen ze audio en tonen, klonen en lokaliseren ze stemmen. Elke gebruiker logt via de browser in op een eigen Cartesia-account, en elke generatie gebruikt tegoed van dat account.",
  "marketplace.plugin.cartesia.app":
    "Tekst naar spraak, transcriptie en stembeheer, via de MCP-server van Cartesia met browserlogin.",
  "marketplace.plugin.cartesia.prompt.speech":
    "Lees deze alinea hardop voor met een warme Cartesia-stem en geef me de audio.",
  "marketplace.plugin.cartesia.prompt.voices": "Toon de Cartesia-stemmen die Duits spreken.",
  "marketplace.plugin.cartesia.prompt.transcribe": "Transcribeer dit audiobestand.",
  "marketplace.plugin.circleback.tagline": "Vergadernotities en transcripties",
  "marketplace.plugin.circleback.description":
    "Met Circleback doorzoeken agents vergaderingen, lezen ze notities, transcripties en actiepunten, en zoeken ze de mensen en bedrijven daarin op. Elke gebruiker logt via de browser in op een eigen Circleback-account.",
  "marketplace.plugin.circleback.app":
    "Vergaderingen, notities, transcripties en actiepunten, via de MCP-server van Circleback met browserlogin.",
  "marketplace.plugin.circleback.prompt.lastMeeting": "Vat mijn laatste vergadering met Acme en de actiepunten samen.",
  "marketplace.plugin.circleback.prompt.mentions":
    "Zoek waar prijzen ter sprake kwamen in de vergadertranscripties van deze maand.",
  "marketplace.plugin.circleback.prompt.openItems": "Welke aan mij toegewezen actiepunten staan nog open?",
  "marketplace.plugin.clarify.tagline": "Industriële data en signalen",
  "marketplace.plugin.clarify.description":
    "Met Clarify lezen agents signalen, tijdreeksen en events uit de industriële data van de ingelogde Clarify-organisatie. Elke gebruiker logt via de browser in op een eigen Clarify-account.",
  "marketplace.plugin.clarify.app":
    "Industriële signalen, tijdreeksen en events, via de MCP-server van Clarify met browserlogin.",
  "marketplace.plugin.clarify.prompt.trend":
    "Hoe veranderden de temperatuursignalen op deze locatie de afgelopen 24 uur?",
  "marketplace.plugin.clarify.prompt.anomalies": "Welke signalen vielen deze week buiten hun normale bereik?",
  "marketplace.plugin.clarify.prompt.find": "Zoek de signalen die de pompdruk meten.",
  "marketplace.plugin.clerk.tagline": "Authenticatie en gebruikers",
  "marketplace.plugin.clerk.description":
    "Met Clerk maken en configureren agents Clerk-applicaties, bekijken ze authenticatie-instellingen, beheren ze gebruikers en controleren ze de DNS-records van productie-instances. Elke gebruiker logt via de browser in op een eigen Clerk-account.",
  "marketplace.plugin.clerk.app":
    "Applicaties, authenticatie-instellingen en gebruikers, via de MCP-server van Clerk met browserlogin.",
  "marketplace.plugin.clerk.prompt.apps": "Toon mijn Clerk-applicaties en hun instances.",
  "marketplace.plugin.clerk.prompt.signups": "Wie heeft zich deze week aangemeld bij mijn ontwikkelinstance?",
  "marketplace.plugin.clerk.prompt.dns": "Welke DNS-records heeft mijn productie-instance nog nodig?",
  "marketplace.plugin.clickhouse.tagline": "Alleen-lezen queries in ClickHouse Cloud",
  "marketplace.plugin.clickhouse.description":
    "Met ClickHouse Cloud tonen agents services, databases en tabellen, draaien ze alleen-lezen SELECT-queries en lezen ze back-ups, ClickPipes en kosten. Elke gebruiker logt via de browser in op een eigen ClickHouse Cloud-account, en de externe MCP-server moet voor elke service zijn ingeschakeld.",
  "marketplace.plugin.clickhouse.app":
    "Services, schema's, alleen-lezen queries en kosten, via de MCP-server van ClickHouse Cloud met browserlogin.",
  "marketplace.plugin.clickhouse.prompt.tables":
    "Welke tabellen staan in de analytics-database van mijn productieservice?",
  "marketplace.plugin.clickhouse.prompt.query": "Hoeveel events per dag hebben we vorige week opgeslagen?",
  "marketplace.plugin.clickhouse.prompt.cost": "Wat kostte mijn ClickHouse Cloud-organisatie vorige maand?",
  "marketplace.plugin.close.tagline": "Sales-CRM",
  "marketplace.plugin.close.description":
    "Met Close zoeken agents leads, contacten en kansen, lezen ze de activiteitengeschiedenis en loggen ze notities en taken. Elke gebruiker logt via de browser in op een eigen Close-account en kiest bij het inloggen de toegangsbereiken.",
  "marketplace.plugin.close.app":
    "Leads, contacten, kansen en activiteiten, via de MCP-server van Close met browserlogin.",
  "marketplace.plugin.close.prompt.stale": "Welke openstaande kansen hadden de afgelopen twee weken geen activiteit?",
  "marketplace.plugin.close.prompt.lead": "Vat de geschiedenis van de Acme-lead samen.",
  "marketplace.plugin.close.prompt.note": "Log een notitie bij deze lead met de punten uit het gesprek van vandaag.",
  "marketplace.plugin.cloudinary.tagline": "Afbeeldings- en videoassets",
  "marketplace.plugin.cloudinary.description":
    "Met Cloudinary zoeken, uploaden, taggen en ordenen agents afbeeldingen, video's en bestanden, en bouwen ze transformatie-URL's. Elke gebruiker logt via de browser in op een eigen Cloudinary-account.",
  "marketplace.plugin.cloudinary.app":
    "Assets zoeken, uploaden, taggen en mappen, via de MCP-server van Cloudinary met browserlogin.",
  "marketplace.plugin.cloudinary.prompt.find":
    "Zoek de productafbeeldingen met de tag summer in mijn Cloudinary-account.",
  "marketplace.plugin.cloudinary.prompt.upload": "Upload deze afbeelding naar de map marketing.",
  "marketplace.plugin.cloudinary.prompt.resize":
    "Geef me een URL voor deze afbeelding, aangepast naar 800 pixels breed.",
  "marketplace.plugin.coda.tagline": "Docs, pagina's en tabellen",
  "marketplace.plugin.coda.description":
    "Met Coda lezen en schrijven agents docs, pagina's en tabellen in de workspace van het ingelogde account. Elke gebruiker logt via de browser in op een eigen Coda-account.",
  "marketplace.plugin.coda.app": "Docs, pagina's en tabellen, via de MCP-server van Coda met browserlogin.",
  "marketplace.plugin.coda.prompt.summary": "Vat de doc met het projectplan in Coda samen.",
  "marketplace.plugin.coda.prompt.table": "Welke rijen in de tabel met de lanceringstracker staan nog open?",
  "marketplace.plugin.coda.prompt.page":
    "Schrijf een nieuwe pagina in deze doc met de notities van de vergadering van vandaag.",
  "marketplace.plugin.coingecko.tagline": "Cryptomarktdata",
  "marketplace.plugin.coingecko.description":
    "Met CoinGecko lezen agents actuele en historische cryptokoersen, marktkapitalisatie, handelsvolume en tokendata uit de CoinGecko API. De openbare server heeft geen account en geen sleutel nodig.",
  "marketplace.plugin.coingecko.app": "Cryptokoersen en marktdata, via de CoinGecko MCP-server zonder login.",
  "marketplace.plugin.coingecko.prompt.price": "Wat zijn de huidige koersen van Bitcoin en Ethereum in EUR?",
  "marketplace.plugin.coingecko.prompt.topMovers": "Welke van de top 100 munten bewogen de afgelopen 24 uur het meest?",
  "marketplace.plugin.coingecko.prompt.history": "Toon de dagelijkse slotkoers van Solana van de afgelopen 30 dagen.",
  "marketplace.plugin.coinmarketcap.tagline": "Cryptomarktdata en nieuws",
  "marketplace.plugin.coinmarketcap.description":
    "Met CoinMarketCap lezen agents cryptokoersen, marktdata, technische indicatoren, on-chain-metrics, marktsentiment en cryptonieuws van CoinMarketCap. Elke gebruiker logt via de browser in op een eigen CoinMarketCap-account, of verbindt met een API-sleutel. Een gratis account bevat maandelijks tegoed. De tools lezen alleen data: ze kunnen niet handelen of geld verplaatsen.",
  "marketplace.plugin.coinmarketcap.app":
    "Cryptokoersen, marktdata, indicatoren en nieuws, via de MCP-server van CoinMarketCap met browserlogin of een API-sleutel.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "Wat zijn de huidige koersen van Bitcoin en Ethereum, en hoe veranderden ze de afgelopen 7 dagen?",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "Geef me een marktoverzicht: totale marktkapitalisatie, Bitcoin-dominantie en de Fear and Greed-index.",
  "marketplace.plugin.coinmarketcap.prompt.rsi":
    "Toon de 14-daagse RSI en MACD voor Solana en vertel me wat ze suggereren.",
  "marketplace.plugin.convex.tagline": "Hulp bij het opzetten van Convex-apps",
  "marketplace.plugin.convex.description":
    "Convex geeft agents het Convex-draaiboek voor het starten van een nieuwe app of het toevoegen van Convex aan een bestaand project, plus advies over indexen, paginering en schaling. Deze adviestools hebben geen account en geen sleutel nodig.",
  "marketplace.plugin.convex.app":
    "Hulp bij het opzetten en schalen van Convex-apps, via de Convex MCP-server zonder login.",
  "marketplace.plugin.convex.prompt.newApp": "Start een nieuwe Convex-app voor een gedeelde to-dolijst met inloggen.",
  "marketplace.plugin.convex.prompt.addConvex": "Voeg Convex toe als backend van dit bestaande React-project.",
  "marketplace.plugin.convex.prompt.scaling":
    "Hoe moet ik een berichtentabel indexeren en pagineren die tot miljoenen rijen groeit?",
  "marketplace.plugin.craft.tagline": "Notities, docs en taken",
  "marketplace.plugin.craft.description":
    "Met Craft lezen, zoeken en bewerken agents documenten en taken in de Craft-ruimte die de gebruiker goedkeurt. Elke gebruiker logt via de browser in op een eigen Craft-account.",
  "marketplace.plugin.craft.app": "Documenten, zoeken en taken, via de MCP-server van Craft met browserlogin.",
  "marketplace.plugin.craft.prompt.search": "Zoek mijn Craft-notities over de Q3-roadmap.",
  "marketplace.plugin.craft.prompt.summary": "Vat de dagelijkse notities van deze week samen.",
  "marketplace.plugin.craft.prompt.tasks": "Voeg deze actiepunten als taken toe in Craft.",
  "marketplace.plugin.crustdata.tagline": "Bedrijfs- en personendata",
  "marketplace.plugin.crustdata.description":
    "Met Crustdata zoeken en verrijken agents bedrijven en personen, zoeken ze vacatures en volgen ze socialmediaberichten. Elke gebruiker logt via de browser in op een eigen Crustdata-account, en elk verzoek gebruikt tegoed van dat account.",
  "marketplace.plugin.crustdata.app":
    "Bedrijven en personen zoeken, verrijking, vacatures en berichten, via de MCP-server van Crustdata met browserlogin.",
  "marketplace.plugin.crustdata.prompt.companies":
    "Zoek fintechbedrijven in Berlijn in Series A met 50 tot 200 medewerkers.",
  "marketplace.plugin.crustdata.prompt.profile":
    "Geef me een profiel van dit bedrijf: aantal medewerkers, financiering en recente aanwervingen.",
  "marketplace.plugin.crustdata.prompt.jobs": "Voor welke engineeringfuncties zoekt dit bedrijf nu mensen?",
  "marketplace.plugin.customerio.tagline": "Data over klantberichten",
  "marketplace.plugin.customerio.description":
    "Met Customer.io lezen agents personen, segmenten, campagnes, broadcasts en berichtmetrics in de workspaces die de gebruiker kiest. Elke gebruiker logt via de browser in op een eigen Customer.io-account, en een beheerder moet MCP eerst voor het account inschakelen.",
  "marketplace.plugin.customerio.app":
    "Personen, segmenten, campagnes en berichtmetrics, via de MCP-server van Customer.io met browserlogin.",
  "marketplace.plugin.customerio.prompt.campaigns": "Hoe presteerden mijn actieve Customer.io-campagnes vorige maand?",
  "marketplace.plugin.customerio.prompt.segment": "Hoeveel mensen zitten er in het segment proefgebruikers?",
  "marketplace.plugin.customerio.prompt.person": "Toon het profiel en de recente berichten van deze klant.",
  "marketplace.plugin.dart.tagline": "Taken en projectdocs",
  "marketplace.plugin.dart.description":
    "Met Dart lezen, maken en bewerken agents taken, projecten en docs in de workspace van het ingelogde account. Elke gebruiker logt via de browser in op een eigen Dart-account.",
  "marketplace.plugin.dart.app": "Taken, projecten en docs, via de MCP-server van Dart met browserlogin.",
  "marketplace.plugin.dart.prompt.mine": "Welke Dart-taken zijn deze week aan mij toegewezen?",
  "marketplace.plugin.dart.prompt.create": "Maak Dart-taken voor elke stap van dit plan.",
  "marketplace.plugin.dart.prompt.doc": "Vat de doc met de projectbriefing in Dart samen.",
  "marketplace.plugin.datadog.tagline": "Monitoring, logs en traces",
  "marketplace.plugin.datadog.description":
    "Met Datadog doorzoeken agents logs, metrics, traces, monitors, dashboards en incidenten in de organisatie van het ingelogde account. Elke gebruiker logt via de browser in op een eigen Datadog-account op de US1-site.",
  "marketplace.plugin.datadog.app":
    "Logs, metrics, traces, monitors en incidenten, via de MCP-server van Datadog met browserlogin.",
  "marketplace.plugin.datadog.prompt.errors": "Welke services hadden het afgelopen uur de meeste fouten?",
  "marketplace.plugin.datadog.prompt.monitor": "Waarom geeft de monitor voor checkoutlatentie alarm?",
  "marketplace.plugin.datadog.prompt.incident": "Vat de openstaande incidenten en hun status samen.",
  "marketplace.plugin.datadogEu.tagline": "Monitoring, logs en traces",
  "marketplace.plugin.datadogEu.description":
    "Met Datadog EU doorzoeken agents logs, metrics, traces, monitors, dashboards en incidenten in de organisatie van het ingelogde account. Elke gebruiker logt via de browser in op een eigen Datadog-account op de EU-site (datadoghq.eu).",
  "marketplace.plugin.datadogEu.app":
    "Logs, metrics, traces, monitors en incidenten, via de EU MCP-server van Datadog met browserlogin.",
  "marketplace.plugin.datadogEu.prompt.errors": "Welke services hadden het afgelopen uur de meeste fouten?",
  "marketplace.plugin.datadogEu.prompt.monitor": "Waarom geeft de monitor voor checkoutlatentie alarm?",
  "marketplace.plugin.datadogEu.prompt.incident": "Vat de openstaande incidenten en hun status samen.",
  "marketplace.plugin.dataforseo.tagline": "SEO- en zoekdata",
  "marketplace.plugin.dataforseo.description":
    "Met DataForSEO lezen agents zoekresultaten, zoekvolumes van zoekwoorden, backlinks, rankings en on-pagedata. Elke gebruiker logt via de browser in op een eigen DataForSEO-account, en elk verzoek wordt betaald van het saldo van dat account.",
  "marketplace.plugin.dataforseo.app":
    "Zoekresultaten, zoekwoorden, backlinks en rankings, via de MCP-server van DataForSEO met browserlogin.",
  "marketplace.plugin.dataforseo.prompt.keywords": "Wat is het maandelijkse zoekvolume van deze zoekwoorden in de VS?",
  "marketplace.plugin.dataforseo.prompt.serp": "Wie staat in de top tien van Google voor deze zoekopdracht?",
  "marketplace.plugin.dataforseo.prompt.backlinks": "Vat het backlinkprofiel van dit domein samen.",
  "marketplace.plugin.dealroom.tagline": "Startup- en investeerdersdata",
  "marketplace.plugin.dealroom.description":
    "Met Dealroom zoeken agents bedrijven, investeerders, financieringsrondes en oprichters, en analyseren ze investeerders en co-investeerders. Elke gebruiker logt via de browser in op een eigen Dealroom-account, en MCP-toegang vraagt een Dealroom Premium-plek.",
  "marketplace.plugin.dealroom.app":
    "Bedrijven, investeerders, financieringsrondes en oprichters, via de MCP-server van Dealroom met browserlogin.",
  "marketplace.plugin.dealroom.prompt.rounds":
    "Welke climate tech-startups in Europa haalden dit kwartaal een Series A op?",
  "marketplace.plugin.dealroom.prompt.investor":
    "In welke bedrijven investeerde deze investeerder de afgelopen twee jaar?",
  "marketplace.plugin.dealroom.prompt.company":
    "Geef me een profiel van deze startup: financiering, investeerders en aantal medewerkers.",
  "marketplace.plugin.deepledger.tagline": "Boekhouding voor QuickBooks en Xero",
  "marketplace.plugin.deepledger.description":
    "Met DeepLedger lezen en boeken agents transacties, rapporten, debiteuren en crediteuren in QuickBooks Online, Xero en Bill.com, en helpen ze bij afstemming en maandafsluiting. Elke gebruiker logt via de browser in op een eigen DeepLedger-account.",
  "marketplace.plugin.deepledger.app":
    "Boekhouding, rapporten en maandafsluiting, via de MCP-server van DeepLedger met browserlogin.",
  "marketplace.plugin.deepledger.prompt.pnl": "Toon het winst-en-verliesrapport van vorige maand.",
  "marketplace.plugin.deepledger.prompt.uncategorized": "Welke banktransacties hebben nog geen categorie?",
  "marketplace.plugin.deepledger.prompt.receivables": "Welke facturen zijn meer dan 30 dagen te laat?",
  "marketplace.plugin.deepwiki.tagline": "Docs voor openbare GitHub-repo's",
  "marketplace.plugin.deepwiki.description":
    "Met DeepWiki lezen agents gegenereerde documentatie voor openbare GitHub-repositories en stellen ze vragen over de code. Er is geen account en geen sleutel nodig.",
  "marketplace.plugin.deepwiki.app":
    "Repositorydocumentatie en vragen over code, via de DeepWiki MCP-server zonder login.",
  "marketplace.plugin.deepwiki.prompt.architecture": "Leg de architectuur van de repository facebook/react uit.",
  "marketplace.plugin.deepwiki.prompt.whereDefined": "Waar is in vercel/next.js de routercache geïmplementeerd?",
  "marketplace.plugin.deepwiki.prompt.topics": "Toon de documentatieonderwerpen van de repository tokio-rs/tokio.",
  "marketplace.plugin.dida365.tagline": "Taken en lijsten",
  "marketplace.plugin.dida365.description":
    "Met DIDA (滴答清单) lezen, voegen en wijzigen agents taken en lijsten. Elke gebruiker logt via de browser in op een eigen DIDA-account.",
  "marketplace.plugin.dida365.app": "Taken en lijsten, via de MCP-server van DIDA met browserlogin.",
  "marketplace.plugin.dida365.prompt.today": "Welke DIDA-taken moeten vandaag klaar zijn?",
  "marketplace.plugin.dida365.prompt.capture": "Voeg deze actiepunten toe aan mijn DIDA Inbox.",
  "marketplace.plugin.dida365.prompt.week": "Welke DIDA-taken heb ik vorige week afgerond?",
  "marketplace.plugin.digitalocean.tagline": "Cloudresources en apps",
  "marketplace.plugin.digitalocean.description":
    "Met DigitalOcean vinden en gebruiken agents tools voor App Platform, Droplets, databases, Kubernetes, Spaces en netwerken via één routeradres. Elke gebruiker logt via de browser in op een eigen DigitalOcean-account.",
  "marketplace.plugin.digitalocean.app":
    "Apps, Droplets, databases en andere cloudresources, via de MCP-server van DigitalOcean met browserlogin.",
  "marketplace.plugin.digitalocean.prompt.droplets": "Toon mijn Droplets met hun regio's en groottes.",
  "marketplace.plugin.digitalocean.prompt.deploy": "Waarom is de laatste deployment van mijn App Platform-app mislukt?",
  "marketplace.plugin.digitalocean.prompt.databases":
    "Welke beheerde databases heb ik, en welk abonnement gebruikt elk?",
  "marketplace.plugin.dropbox.tagline": "Bestanden en mappen",
  "marketplace.plugin.dropbox.description":
    "Met Dropbox tonen, zoeken, lezen en uploaden agents bestanden en mappen, en maken ze deellinks. Elke gebruiker logt via de browser in op een eigen Dropbox-account.",
  "marketplace.plugin.dropbox.app":
    "Bestanden zoeken, lezen, uploaden en delen, via de MCP-server van Dropbox met browserlogin.",
  "marketplace.plugin.dropbox.prompt.find": "Zoek de nieuwste versie van het Q3-rapport in mijn Dropbox.",
  "marketplace.plugin.dropbox.prompt.summary": "Vat de pdf's in mijn map Contracts samen.",
  "marketplace.plugin.dropbox.prompt.save": "Sla dit concept op in mijn Dropbox-map Drafts.",
  "marketplace.plugin.eden.tagline": "Content en berichten van creators",
  "marketplace.plugin.eden.description":
    "Met Eden onderzoeken agents socialmediaberichten, lezen ze analyses over meerdere platforms en schrijven en plannen ze berichten, die op goedkeuring van de gebruiker wachten. Elke gebruiker logt via de browser in op een eigen Eden-account.",
  "marketplace.plugin.eden.app":
    "Berichtonderzoek, analyses, concepten en inplannen, via de MCP-server van Eden met browserlogin.",
  "marketplace.plugin.eden.prompt.trends": "Welke berichten in mijn niche presteerden deze week het best?",
  "marketplace.plugin.eden.prompt.analytics": "Hoe presteerden mijn berichten vorige maand op alle platforms?",
  "marketplace.plugin.eden.prompt.draft":
    "Schrijf drie ideeën voor berichten op basis van dit artikel en sla ze op in Eden.",
  "marketplace.plugin.era.tagline": "Persoonlijke financiën",
  "marketplace.plugin.era.description":
    "Met Era lezen agents de rekeningen, transacties en inzichten van de bankrekeningen die de gebruiker met Era verbindt. Elke gebruiker logt via de browser in op een eigen Era-account.",
  "marketplace.plugin.era.app": "Rekeningen, transacties en inzichten, via de MCP-server van Era met browserlogin.",
  "marketplace.plugin.era.prompt.spending": "Hoeveel heb ik vorige maand aan restaurants uitgegeven?",
  "marketplace.plugin.era.prompt.subscriptions": "Voor welke terugkerende abonnementen betaal ik?",
  "marketplace.plugin.era.prompt.balances": "Vat de saldo's van mijn rekeningen samen.",
  "marketplace.plugin.etoro.tagline": "Portfolio en marktdata",
  "marketplace.plugin.etoro.description":
    "Met eToro lezen agents de portfolio, posities en marktdata van de gebruiker via de eToro Public API, en zoeken ze de routes van de API op. Elke gebruiker logt via de browser in op een eigen eToro-account, en de server kan ook API-routes aanroepen die het account wijzigen, zoals orders.",
  "marketplace.plugin.etoro.app":
    "Portfolio, posities en Public API-routes, via de MCP-server van eToro met browserlogin.",
  "marketplace.plugin.etoro.prompt.portfolio": "Vat mijn eToro-portfolio samen en hoe het vandaag bewoog.",
  "marketplace.plugin.etoro.prompt.copied": "Welke traders kopieer ik, en hoe doen ze het?",
  "marketplace.plugin.etoro.prompt.routes": "Welke eToro Public API-routes geven marktdata terug?",
  "marketplace.plugin.evernote.tagline": "Notities en notitieboeken",
  "marketplace.plugin.evernote.description":
    "Met Evernote lezen, zoeken en maken agents notities. Elke gebruiker logt via de browser in op een eigen Evernote-account.",
  "marketplace.plugin.evernote.app":
    "Notities zoeken, lezen en maken, via de MCP-server van Evernote met browserlogin.",
  "marketplace.plugin.evernote.prompt.search": "Zoek mijn Evernote-notities over de keukenverbouwing.",
  "marketplace.plugin.evernote.prompt.summary": "Vat de notities samen die ik vorige week heb opgeslagen.",
  "marketplace.plugin.evernote.prompt.create": "Maak een Evernote-notitie met deze vergadernotities.",
  "marketplace.plugin.exa.tagline": "Zoeken op het web voor agents",
  "marketplace.plugin.exa.description":
    "Met Exa zoeken agents op het web en lezen ze pagina's als schone tekst. Er is geen account en geen sleutel nodig.",
  "marketplace.plugin.exa.app": "Zoeken op het web en pagina's lezen, via de Exa MCP-server zonder login.",
  "marketplace.plugin.exa.prompt.findPapers":
    "Zoek recente papers over de evaluatie van retrieval-augmented generation.",
  "marketplace.plugin.exa.prompt.companyResearch": "Zoek de officiële documentatiepagina's van de Stripe Billing API.",
  "marketplace.plugin.exa.prompt.readPage": "Lees deze blogpost en toon de kernpunten.",
  "marketplace.plugin.excalidraw.tagline": "Diagrammen in handgetekende stijl",
  "marketplace.plugin.excalidraw.description":
    "Met Excalidraw tekenen agents diagrammen in handgetekende stijl in de chat en exporteren ze naar excalidraw.com als deelbare link. Er is geen account en geen sleutel nodig.",
  "marketplace.plugin.excalidraw.app": "Diagrammen tekenen en exporteren, via de Excalidraw MCP-server zonder login.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "Teken een diagram van een webapp met een load balancer, twee API-servers en een database.",
  "marketplace.plugin.excalidraw.prompt.flow": "Schets de aanmeldflow van de landingspagina tot de eerste login.",
  "marketplace.plugin.excalidraw.prompt.export": "Exporteer dit diagram naar Excalidraw en geef me de link.",
  "marketplace.plugin.extend.tagline": "Virtuele kaarten en uitgaven",
  "marketplace.plugin.extend.description":
    "Met Extend zoeken agents virtuele kaarten, kaarttransacties en bonnetjes op in het ingelogde Extend-account. Elke gebruiker logt via de browser in op een eigen Extend-account.",
  "marketplace.plugin.extend.app":
    "Virtuele kaarten, transacties en bonnetjes opzoeken, via de MCP-server van Extend met browserlogin.",
  "marketplace.plugin.extend.prompt.cardSpend": "Welke virtuele kaarten hadden deze maand de meeste uitgaven?",
  "marketplace.plugin.extend.prompt.missingReceipts": "Toon de transacties van vorige week zonder bonnetje.",
  "marketplace.plugin.extend.prompt.cardSummary":
    "Vat de limieten en het resterende saldo van mijn actieve virtuele kaarten samen.",
  "marketplace.plugin.fal.tagline": "Generatieve mediamodellen",
  "marketplace.plugin.fal.description":
    "Met fal vinden agents modellen voor het genereren van afbeeldingen, video en audio en draaien ze die met het ingelogde fal-account. Elke gebruiker logt via de browser in op een eigen fal-account.",
  "marketplace.plugin.fal.app":
    "Modellen zoeken en afbeeldingen, video en audio genereren, via de MCP-server van fal met browserlogin.",
  "marketplace.plugin.fal.prompt.findModel": "Welke fal-modellen kunnen een productfoto omzetten in een korte video?",
  "marketplace.plugin.fal.prompt.generateImage":
    "Genereer een vierkante afbeelding van een vuurtoren bij zonsopgang in een platte illustratiestijl.",
  "marketplace.plugin.fal.prompt.modelInputs": "Welke invoer en opties heeft het FLUX-afbeeldingsmodel op fal?",
  "marketplace.plugin.fanvue.tagline": "Inzichten in creatoraccounts",
  "marketplace.plugin.fanvue.description":
    "Met Fanvue lezen agents inkomsten, abonnees, berichten en posts in het ingelogde Fanvue-creatoraccount. Elke gebruiker logt via de browser in op een eigen Fanvue-account.",
  "marketplace.plugin.fanvue.app":
    "Toegang tot inkomsten, abonnees, berichten en posts, via de MCP-server van Fanvue met browserlogin.",
  "marketplace.plugin.fanvue.prompt.earnings": "Hoe waren mijn inkomsten deze maand vergeleken met vorige maand?",
  "marketplace.plugin.fanvue.prompt.unread": "Op welke berichten van abonnees wacht nog een antwoord?",
  "marketplace.plugin.fanvue.prompt.draftPost":
    "Schrijf een conceptbijschrift voor een post die mijn nieuwe weekschema aankondigt.",
  "marketplace.plugin.fastmail.tagline": "Mail, agenda en contacten",
  "marketplace.plugin.fastmail.description":
    "Met Fastmail zoeken en lezen agents e-mail, bekijken ze agenda's en zoeken ze contacten op in het ingelogde Fastmail-account. Elke gebruiker logt via de browser in en kiest welke toegang ze geven, ook voor verzenden.",
  "marketplace.plugin.fastmail.app":
    "Toegang tot mail, agenda en contacten, via de MCP-server van Fastmail met browserlogin.",
  "marketplace.plugin.fastmail.prompt.inboxSummary": "Vat de ongelezen e-mail van vandaag in mijn inbox samen.",
  "marketplace.plugin.fastmail.prompt.calendar": "Wat staat er morgen in mijn agenda?",
  "marketplace.plugin.fastmail.prompt.draftReply":
    "Schrijf een conceptantwoord op de laatste e-mail van mijn verhuurder.",
  "marketplace.plugin.fathom.tagline": "Vergadernotities en transcripties",
  "marketplace.plugin.fathom.description":
    "Met Fathom zoeken agents opgenomen vergaderingen en lezen ze de samenvattingen, transcripties en actiepunten in het ingelogde Fathom-account. Elke gebruiker logt via de browser in op een eigen Fathom-account.",
  "marketplace.plugin.fathom.app":
    "Vergaderingen zoeken, samenvattingen, transcripties en actiepunten, via de MCP-server van Fathom met browserlogin.",
  "marketplace.plugin.fathom.prompt.lastCall": "Vat mijn laatste klantgesprek samen en toon de actiepunten.",
  "marketplace.plugin.fathom.prompt.searchMeetings":
    "Zoek de vergaderingen van deze maand waarin prijzen ter sprake kwamen.",
  "marketplace.plugin.fathom.prompt.followUp":
    "Schrijf een concept voor een opvolgmail na de vergadering van gisteren met het designteam.",
  "marketplace.plugin.feishu.tagline": "Docs, berichten en groepen",
  "marketplace.plugin.feishu.description":
    "Met Feishu lezen en bewerken agents clouddocumenten en lezen ze berichten en groepen in het ingelogde Feishu-account. Elke gebruiker logt via de browser in op een eigen Feishu-account.",
  "marketplace.plugin.feishu.app":
    "Toegang tot clouddocumenten, berichten en groepen, via de MCP-server van Feishu met browserlogin.",
  "marketplace.plugin.feishu.prompt.docSummary": "Vat het Feishu-document over het lanceringsplan voor Q3 samen.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "Wat heeft de projectgroep vandaag besproken?",
  "marketplace.plugin.feishu.prompt.draftDoc":
    "Schrijf een Feishu-document met de agenda voor de teamvergadering van volgende week.",
  "marketplace.plugin.fellow.tagline": "Vergadernotities en acties",
  "marketplace.plugin.fellow.description":
    "Met Fellow zoeken agents vergaderingen en lezen ze de samenvattingen, transcripties en actiepunten in de ingelogde Fellow-workspace. Een workspacebeheerder moet de MCP-server inschakelen, en elke gebruiker logt via de browser in.",
  "marketplace.plugin.fellow.app":
    "Vergadersamenvattingen, transcripties en actiepunten, via de MCP-server van Fellow met browserlogin.",
  "marketplace.plugin.fellow.prompt.openActions":
    "Welke actiepunten uit mijn vergaderingen van deze week staan nog open?",
  "marketplace.plugin.fellow.prompt.meetingSummary": "Vat de laatste productreview-vergadering samen.",
  "marketplace.plugin.fellow.prompt.prep":
    "Bereid gespreksonderwerpen voor mijn volgende een-op-eengesprek voor op basis van onze eerdere vergaderingen.",
  "marketplace.plugin.fireflies.tagline": "Vergadertranscripties en zoeken",
  "marketplace.plugin.fireflies.description":
    "Met Fireflies.ai doorzoeken agents vergadertranscripties en lezen ze samenvattingen en actiepunten in het ingelogde Fireflies-account. Elke gebruiker logt via de browser in op een eigen Fireflies-account.",
  "marketplace.plugin.fireflies.app":
    "Transcripties zoeken, samenvattingen en actiepunten, via de MCP-server van Fireflies.ai met browserlogin.",
  "marketplace.plugin.fireflies.prompt.recentMeetings":
    "Toon mijn vergaderingen van deze week met van elk een samenvatting in één regel.",
  "marketplace.plugin.fireflies.prompt.searchTopic":
    "Zoek wat er in mijn gesprekken met Acme is gezegd over de verlengingsdatum.",
  "marketplace.plugin.fireflies.prompt.actionItems":
    "Verzamel de aan mij toegewezen actiepunten uit de vergaderingen van gisteren.",
  "marketplace.plugin.floot.tagline": "Webapps bouwen en bewerken",
  "marketplace.plugin.floot.description":
    "Met Floot maken, bewerken, draaien en publiceren agents Floot-apps in het ingelogde Floot-account. Elke gebruiker logt via de browser in op een eigen Floot-account.",
  "marketplace.plugin.floot.app":
    "Apps maken, bewerken, draaien en publiceren, via de MCP-server van Floot met browserlogin.",
  "marketplace.plugin.floot.prompt.newApp": "Bouw een Floot-app die de wekelijkse doelen van mijn team bijhoudt.",
  "marketplace.plugin.floot.prompt.listApps": "Toon mijn Floot-apps en wanneer elk voor het laatst is gewijzigd.",
  "marketplace.plugin.floot.prompt.editApp": "Voeg een donkere-modusschakelaar toe aan mijn gewoontetracker-app.",
  "marketplace.plugin.folk.tagline": "Relatie-CRM",
  "marketplace.plugin.folk.description":
    "Met folk zoeken en wijzigen agents personen, bedrijven, notities en deals in de ingelogde folk-workspace. Elke gebruiker logt via de browser in op een eigen folk-account.",
  "marketplace.plugin.folk.app":
    "Toegang tot personen, bedrijven, notities en deals, via de MCP-server van folk met browserlogin.",
  "marketplace.plugin.folk.prompt.findContact":
    "Zoek de mensen bij Acme in mijn folk-workspace en wanneer ik hen voor het laatst sprak.",
  "marketplace.plugin.folk.prompt.addNote":
    "Voeg een notitie toe aan het folk-profiel van Jane Doe over het kennismakingsgesprek van vandaag.",
  "marketplace.plugin.folk.prompt.staleDeals": "Welke deals hadden meer dan 30 dagen geen activiteit?",
  "marketplace.plugin.freee.tagline": "Boekhouding, HR en facturen",
  "marketplace.plugin.freee.description":
    "Met freee lezen en wijzigen agents boekhouding, facturen, HR en salaris, en tijdregistratie in het ingelogde freee-account. Elke gebruiker logt via de browser in op een eigen freee-account.",
  "marketplace.plugin.freee.app":
    "Toegang tot boekhouding, facturen, HR en tijdregistratie, via de MCP-server van freee met browserlogin.",
  "marketplace.plugin.freee.prompt.monthlyPl":
    "Vat de inkomsten en uitgaven van deze maand in freee-boekhouding samen.",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "Toon de facturen waarvan de vervaldatum is verstreken.",
  "marketplace.plugin.freee.prompt.draftInvoice": "Schrijf een conceptfactuur voor 10 uur consultancy aan Example Co.",
  "marketplace.plugin.futu.tagline": "Marktdata en portfolio",
  "marketplace.plugin.futu.description":
    "Met Futu lezen agents aandelenkoersen, marktdata en portfolioposities in het ingelogde Futu-account. Elke gebruiker logt via de browser in op een eigen Futu-account.",
  "marketplace.plugin.futu.app":
    "Toegang tot koersen, marktdata en portfolio, via de MCP-server van Futu met browserlogin.",
  "marketplace.plugin.futu.prompt.quote": "Wat is de laatste koers en het dagbereik van Tencent (00700)?",
  "marketplace.plugin.futu.prompt.positions": "Vat mijn huidige posities en hun winst en verlies samen.",
  "marketplace.plugin.futu.prompt.watchlist":
    "Vergelijk de prestaties over 30 dagen van de aandelen in mijn volglijst.",
  "marketplace.plugin.gitbook.tagline": "Documentatieruimtes",
  "marketplace.plugin.gitbook.description":
    "Met GitBook zoeken en lezen agents pagina's in de documentatieruimtes van de ingelogde GitBook-organisatie. Elke gebruiker logt via de browser in op een eigen GitBook-account.",
  "marketplace.plugin.gitbook.app":
    "Documentatie zoeken en toegang tot pagina's, via de MCP-server van GitBook met browserlogin.",
  "marketplace.plugin.gitbook.prompt.searchDocs": "Zoek in onze GitBook-docs hoe API-sleutels worden vervangen.",
  "marketplace.plugin.gitbook.prompt.outdated":
    "Welke pagina's in de ruimte met de API-referentie noemen de oude v1-endpoints?",
  "marketplace.plugin.gitbook.prompt.draftPage":
    "Schrijf een concept voor een pagina Aan de slag op basis van de bestaande installatiedocs.",
  "marketplace.plugin.godaddy.tagline": "Zoeken naar domeinnamen",
  "marketplace.plugin.godaddy.description":
    "Met GoDaddy controleren agents of domeinnamen beschikbaar zijn en stellen ze namen voor op basis van zoekwoorden of een bedrijfsomschrijving. Ze lezen alleen openbare domeindata en kunnen geen domeinen kopen of DNS wijzigen. Er is geen account en geen sleutel nodig.",
  "marketplace.plugin.godaddy.app":
    "Beschikbaarheid van domeinen controleren en namen voorstellen, via de GoDaddy MCP-server zonder login.",
  "marketplace.plugin.godaddy.prompt.availability":
    "Is northwind-bakery.com beschikbaar? Controleer ook de namen met .com, .co en .shop.",
  "marketplace.plugin.godaddy.prompt.suggest": "Stel tien korte domeinnamen voor een mobiel hondentrimbedrijf voor.",
  "marketplace.plugin.godaddy.prompt.compare":
    "Welke van deze vijf namen zijn nog beschikbaar: brightdesk, deskly, workbay, tasknest, plannr?",
  "marketplace.plugin.gojiberry.tagline": "B2B-leadsignalen",
  "marketplace.plugin.gojiberry.description":
    "Met Gojiberry lezen agents B2B-leadsignalen, verrijkte leaddata en campagneresultaten in het ingelogde Gojiberry-account. Elke gebruiker logt via de browser in op een eigen Gojiberry-account.",
  "marketplace.plugin.gojiberry.app":
    "Toegang tot leadsignalen, verrijking en campagnes, via de MCP-server van Gojiberry met browserlogin.",
  "marketplace.plugin.gojiberry.prompt.newLeads": "Welke leads toonden deze week koopsignalen?",
  "marketplace.plugin.gojiberry.prompt.leadProfile": "Vat samen wat Gojiberry weet over de leads van Acme.",
  "marketplace.plugin.gojiberry.prompt.campaignResults": "Hoe presteren mijn actieve campagnes qua reacties?",
  "marketplace.plugin.grafana.tagline": "Dashboards, metrics en logs",
  "marketplace.plugin.grafana.description":
    "Met Grafana Cloud doorzoeken agents dashboards, bevragen ze metrics en logs en lezen ze alerts en incidenten in de ingelogde Grafana Cloud-stack. De gebruiker heeft de rol Cloud MCP User nodig en logt via de browser in.",
  "marketplace.plugin.grafana.app":
    "Toegang tot dashboards, metrics, logs en alerts, via de MCP-server van Grafana Labs met browserlogin.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "Welke alerts gaan nu af en sinds wanneer?",
  "marketplace.plugin.grafana.prompt.errorLogs": "Toon de foutlogs van de checkoutservice van het afgelopen uur.",
  "marketplace.plugin.grafana.prompt.findDashboard":
    "Zoek het dashboard voor API-latentie en vat de afgelopen 24 uur samen.",
  "marketplace.plugin.granola.tagline": "Zoeken in vergadernotities",
  "marketplace.plugin.granola.description":
    "Met Granola zoeken en lezen agents vergadernotities en transcripties in het ingelogde Granola-account. Elke gebruiker logt via de browser in op een eigen Granola-account.",
  "marketplace.plugin.granola.app":
    "Zoeken in vergadernotities en transcripties, via de MCP-server van Granola met browserlogin.",
  "marketplace.plugin.granola.prompt.weekRecap":
    "Geef een terugblik op mijn vergaderingen van deze week en de besluiten die we namen.",
  "marketplace.plugin.granola.prompt.findNote":
    "Zoek mijn notities van het gesprek waarin we het wervingsplan bespraken.",
  "marketplace.plugin.granola.prompt.followUp":
    "Schrijf een concept voor een opvolgmail op basis van mijn laatste vergadernotities.",
  "marketplace.plugin.greenhouse.tagline": "Werving en kandidaten",
  "marketplace.plugin.greenhouse.description":
    "Met Greenhouse lezen agents vacatures, kandidaten, sollicitaties en gespreksfeedback in het ingelogde Greenhouse-account. Elke gebruiker logt via de browser in op een eigen Greenhouse-account.",
  "marketplace.plugin.greenhouse.app":
    "Toegang tot vacatures, kandidaten, sollicitaties en feedback, via de MCP-server van Greenhouse met browserlogin.",
  "marketplace.plugin.greenhouse.prompt.openJobs":
    "Toon mijn openstaande vacatures en hoeveel actieve kandidaten elk heeft.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary":
    "Vat de gespreksfeedback voor de nieuwste backend engineer-kandidaat samen.",
  "marketplace.plugin.greenhouse.prompt.stuck": "Welke sollicitaties zitten al meer dan twee weken in dezelfde fase?",
  "marketplace.plugin.guru.tagline": "Zoeken in bedrijfskennis",
  "marketplace.plugin.guru.description":
    "Met Guru doorzoeken agents geverifieerde bedrijfskennis, beantwoorden ze vragen daarmee en schrijven ze concepten voor nieuwe kaarten in de ingelogde Guru-workspace. Elke gebruiker logt via de browser in op een eigen Guru-account.",
  "marketplace.plugin.guru.app":
    "Kennis zoeken, antwoorden en kaartconcepten, via de MCP-server van Guru met browserlogin.",
  "marketplace.plugin.guru.prompt.policy": "Wat is ons beleid voor reiskosten volgens Guru?",
  "marketplace.plugin.guru.prompt.onboarding":
    "Zoek de Guru-kaarten die een nieuwe supportmedewerker als eerste moet lezen.",
  "marketplace.plugin.guru.prompt.draftCard":
    "Schrijf een concept voor een Guru-kaart die uitlegt hoe je het wachtwoord van een klant reset.",
  "marketplace.plugin.harmonic.tagline": "Bedrijfs- en investeerdersdata",
  "marketplace.plugin.harmonic.description":
    "Met Harmonic zoeken agents bedrijven, personen en investeerders en lezen ze hun financierings- en personeelsdata met het ingelogde Harmonic-account. Elke gebruiker logt via de browser in op een eigen Harmonic-account.",
  "marketplace.plugin.harmonic.app":
    "Bedrijven, personen en investeerders zoeken, via de MCP-server van Harmonic met browserlogin.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "Zoek climate-startups in Europa in de seed-fase die de afgelopen zes maanden geld ophaalden.",
  "marketplace.plugin.harmonic.prompt.companyProfile":
    "Vat de financieringsgeschiedenis en de groei van het aantal medewerkers van Acme Robotics samen.",
  "marketplace.plugin.harmonic.prompt.founders": "Wie zijn de oprichters van Acme Robotics en waar werkten ze eerder?",
  "marketplace.plugin.helium10.tagline": "Onderzoek voor Amazon-verkopers",
  "marketplace.plugin.helium10.description":
    "Met Helium 10 onderzoeken agents Amazon-producten en zoekwoorden en lezen ze verkopersdata met het ingelogde Helium 10-account. Elke gebruiker logt via de browser in op een eigen Helium 10-account.",
  "marketplace.plugin.helium10.app":
    "Toegang tot product-, zoekwoord- en verkopersdata, via de MCP-server van Helium 10 met browserlogin.",
  "marketplace.plugin.helium10.prompt.keywords":
    "Zoek zoekwoorden met veel volume voor een roestvrijstalen waterfles op Amazon US.",
  "marketplace.plugin.helium10.prompt.productResearch":
    "Vergelijk de top 10 aanbiedingen voor yogamatten op verkoop en reviews.",
  "marketplace.plugin.helium10.prompt.listingDraft":
    "Schrijf een concept voor een producttitel en vijf opsommingspunten voor mijn bamboe snijplank.",
  "marketplace.plugin.helpscout.tagline": "Supportgesprekken en rapporten",
  "marketplace.plugin.helpscout.description":
    "Met Help Scout doorzoeken agents supportgesprekken, halen ze rapporten op en doorzoeken ze Docs-artikelen in het ingelogde Help Scout-account. De toegang is alleen-lezen, en elke gebruiker logt via de browser in.",
  "marketplace.plugin.helpscout.app":
    "Gesprekken zoeken, rapporten en zoeken in Docs, via de MCP-server van Help Scout met browserlogin.",
  "marketplace.plugin.helpscout.prompt.topIssues": "Wat waren deze week de meest voorkomende klantproblemen?",
  "marketplace.plugin.helpscout.prompt.report": "Haal het rapport over reactietijden van vorige maand op.",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "Zoek de gesprekken waarin klanten vroegen naar terugbetalingen voor jaarabonnementen.",
  "marketplace.plugin.hevy.tagline": "Trainingslogboek",
  "marketplace.plugin.hevy.description":
    "Met Hevy lezen agents je trainingen, routines, oefengeschiedenis en lichaamsmetingen. Agents kunnen ook trainingen, routines en metingen vastleggen of wijzigen, en eigen oefeningen en routinemappen toevoegen. Een community-MCP-server draait op de computer waarop OpenBot draait, met de API-sleutel van je Hevy-account. De API-sleutel vraagt Hevy Pro. Agents kunnen geen data in Hevy verwijderen.",
  "marketplace.plugin.hevy.app":
    "Trainingen, routines, oefengeschiedenis en lichaamsmetingen, via een lokale MCP-server met je Hevy API-sleutel.",
  "marketplace.plugin.hevy.prompt.week": "Vat mijn trainingen van de afgelopen week samen.",
  "marketplace.plugin.hevy.prompt.progress": "Hoe is mijn bankdrukken de afgelopen drie maanden veranderd?",
  "marketplace.plugin.hevy.prompt.routine": "Maak in Hevy een routine van drie dagen met push, pull en legs.",
  "marketplace.plugin.hex.tagline": "Dataprojecten en analyse",
  "marketplace.plugin.hex.description":
    "Met Hex zoeken agents projecten, lezen ze de resultaten en stellen ze datavragen in de ingelogde Hex-workspace. Een Team- of Enterprise-abonnement is nodig, en elke gebruiker logt via de browser in.",
  "marketplace.plugin.hex.app":
    "Projecten zoeken, resultaten en datavragen, via de MCP-server van Hex met browserlogin.",
  "marketplace.plugin.hex.prompt.findProject": "Zoek het Hex-project dat wekelijks actieve gebruikers bijhoudt.",
  "marketplace.plugin.hex.prompt.question": "Hoe veranderde de omzet per regio vorig kwartaal?",
  "marketplace.plugin.hex.prompt.explain":
    "Leg uit wat het project voor churnanalyse berekent en welke tabellen het gebruikt.",
  "marketplace.plugin.heyreach.tagline": "LinkedIn-outreachcampagnes",
  "marketplace.plugin.heyreach.description":
    "Met HeyReach lezen agents LinkedIn-outreachcampagnes, leadlijsten en gesprekken in de ingelogde HeyReach-workspace. Elke gebruiker logt via de browser in op een eigen HeyReach-account.",
  "marketplace.plugin.heyreach.app":
    "Toegang tot campagnes, leadlijsten en gesprekken, via de MCP-server van HeyReach met browserlogin.",
  "marketplace.plugin.heyreach.prompt.campaignStats":
    "Hoe doen mijn actieve campagnes qua acceptatie- en reactiepercentages?",
  "marketplace.plugin.heyreach.prompt.replies": "Toon de leads die deze week reageerden en wat ze zeiden.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "Schrijf een korte LinkedIn-opvolging voor een lead die accepteerde maar niet reageerde.",
  "marketplace.plugin.highlevel.tagline": "CRM- en marketingworkspace",
  "marketplace.plugin.highlevel.description":
    "Met HighLevel lezen en wijzigen agents contacten, gesprekken, kansen en agenda's in één HighLevel-subaccount. Elke gebruiker verbindt met een Private Integration-token en de locatie-ID van het eigen subaccount.",
  "marketplace.plugin.highlevel.app":
    "Toegang tot contacten, gesprekken, kansen en agenda's, via de MCP-server van HighLevel met een Private Integration-token.",
  "marketplace.plugin.highlevel.prompt.newLeads": "Toon de contacten die deze week zijn toegevoegd.",
  "marketplace.plugin.highlevel.prompt.pipeline": "Vat de kansen in mijn salespipeline per fase samen.",
  "marketplace.plugin.highlevel.prompt.appointments": "Welke afspraken staan er morgen in mijn agenda?",
  "marketplace.plugin.hospitable.tagline": "Beheer van kortetermijnverhuur",
  "marketplace.plugin.hospitable.description":
    "Met Hospitable lezen agents accommodaties, reserveringen, agenda's en transacties, en schrijven ze conceptantwoorden op berichten van gasten in het ingelogde hostaccount. Elke gebruiker logt via de browser in op een eigen Hospitable-account.",
  "marketplace.plugin.hospitable.app":
    "Accommodaties, reserveringen, agenda's en gastberichten, via de MCP-server van Hospitable met browserlogin.",
  "marketplace.plugin.hospitable.prompt.checkIns": "Welke gasten checken deze week in, en bij welke accommodaties?",
  "marketplace.plugin.hospitable.prompt.guestInbox": "Vat de gastberichten samen die nog een antwoord nodig hebben.",
  "marketplace.plugin.hospitable.prompt.draftReply":
    "Schrijf een conceptantwoord op de laatste vraag van een gast over parkeren.",
  "marketplace.plugin.hostinger.tagline": "Hosting, domeinen en DNS",
  "marketplace.plugin.hostinger.description":
    "Met Hostinger lezen en beheren agents websites, domeinen, DNS-records en VPS-instances in het ingelogde Hostinger-account. Elke gebruiker logt via de browser in op een eigen Hostinger-account.",
  "marketplace.plugin.hostinger.app":
    "Beheer van hosting, domeinen, DNS en VPS, via de MCP-server van Hostinger met browserlogin.",
  "marketplace.plugin.hostinger.prompt.domains": "Toon mijn domeinen en welke de komende 60 dagen verlopen.",
  "marketplace.plugin.hostinger.prompt.dns": "Toon de DNS-records van mijn hoofddomein.",
  "marketplace.plugin.hostinger.prompt.vps": "Wat zijn de status en het abonnement van elk van mijn VPS-instances?",
  "marketplace.plugin.hubspot.tagline": "CRM-records, deals en notities",
  "marketplace.plugin.hubspot.description":
    "Met HubSpot zoeken en lezen agents contacten, bedrijven, deals en tickets, en maken of wijzigen ze records, koppelingen, notities en taken. De eigen lokale server van HubSpot draait met een servicesleutel uit je HubSpot-account. De scopes van de sleutel bepalen wat agents kunnen lezen en wijzigen. De server heeft geen verwijdertools.",
  "marketplace.plugin.hubspot.app":
    "CRM zoeken, records en koppelingen wijzigen, notities en taken, via de lokale MCP-server van HubSpot met een servicesleutel.",
  "marketplace.plugin.hubspot.prompt.deals": "Vat mijn openstaande deals samen per fase en bedrag.",
  "marketplace.plugin.hubspot.prompt.contact": "Wat weten we over de contacten bij dit bedrijf?",
  "marketplace.plugin.hubspot.prompt.note":
    "Voeg in HubSpot een notitie over het gesprek van vandaag toe aan dit contact.",
  "marketplace.plugin.ibkr.tagline": "Gegevens van brokerrekeningen",
  "marketplace.plugin.ibkr.description":
    "Met IBKR lezen agents posities, saldo's, orders en marktdata voor het ingelogde Interactive Brokers-account. Elke gebruiker logt via de browser in op een eigen Interactive Brokers-account.",
  "marketplace.plugin.ibkr.app":
    "Posities, saldo's, orders en marktdata, via de MCP-server van Interactive Brokers met browserlogin.",
  "marketplace.plugin.ibkr.prompt.positions":
    "Vat mijn huidige posities en hun ongerealiseerde winst en verlies samen.",
  "marketplace.plugin.ibkr.prompt.balances": "Wat zijn mijn kasgeld en koopkracht?",
  "marketplace.plugin.ibkr.prompt.quote": "Toon de laatste koers en het dagbereik van AAPL.",
  "marketplace.plugin.ifttt.tagline": "Apps en apparaten koppelen",
  "marketplace.plugin.ifttt.description":
    "Met IFTTT voeren agents acties uit in de services en apparaten die met het ingelogde IFTTT-account zijn verbonden, zoals een Slack-bericht of slimme lampen, en maken ze applets. Elke gebruiker logt via de browser in op een eigen IFTTT-account.",
  "marketplace.plugin.ifttt.app":
    "Acties in verbonden services en applets maken, via de MCP-server van IFTTT met browserlogin.",
  "marketplace.plugin.ifttt.prompt.services": "Welke van mijn verbonden services kun je via IFTTT gebruiken?",
  "marketplace.plugin.ifttt.prompt.ideas": "Stel applets voor die nieuwe e-mailbijlagen opslaan in cloudopslag.",
  "marketplace.plugin.ifttt.prompt.draftApplet":
    "Zet een applet op die mijn verlichting bij de voordeur aanzet bij zonsondergang.",
  "marketplace.plugin.incidentio.tagline": "Incidenten en bereikbaarheid",
  "marketplace.plugin.incidentio.description":
    "Met incident.io lezen agents incidenten, alerts, bereikbaarheidsroosters en catalogusitems, en wijzigen ze incidenten in de ingelogde organisatie. Een beheerder moet de MCP-server inschakelen in Settings, en elke gebruiker logt via de browser in.",
  "marketplace.plugin.incidentio.app":
    "Incidenten, alerts, bereikbaarheidsroosters en catalogus, via de MCP-server van incident.io met browserlogin.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "Toon de openstaande incidenten en hun ernst.",
  "marketplace.plugin.incidentio.prompt.onCall": "Wie heeft nu bereikbaarheidsdienst voor het platformteam?",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "Schrijf een conceptsamenvatting van het databaseincident van gisteren voor de postmortem.",
  "marketplace.plugin.instantly.tagline": "Koude e-mailcampagnes",
  "marketplace.plugin.instantly.description":
    "Met Instantly lezen agents campagnes, leads en analyses, en schrijven ze concepten voor campagnes en leadlijsten in de ingelogde workspace. Elke gebruiker logt via de browser in op een eigen Instantly-account.",
  "marketplace.plugin.instantly.app": "Campagnes, leads en analyses, via de MCP-server van Instantly met browserlogin.",
  "marketplace.plugin.instantly.prompt.campaignStats":
    "Vergelijk de open- en reactiepercentages van mijn actieve campagnes.",
  "marketplace.plugin.instantly.prompt.leads": "Welke leads reageerden deze week, en op welke campagne?",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "Schrijf een concept voor een opvolgreeks van drie stappen voor de nieuwe SaaS-leadlijst, maar start die niet.",
  "marketplace.plugin.intercom.tagline": "Klantsupportgesprekken",
  "marketplace.plugin.intercom.description":
    "Met Intercom zoeken en lezen agents gesprekken, tickets en contacten in de ingelogde workspace. Elke gebruiker logt via de browser in op een eigen Intercom-account; dit adres is voor workspaces die in de VS worden gehost.",
  "marketplace.plugin.intercom.app":
    "Gesprekken, tickets en contacten zoeken, via de MCP-server van Intercom met browserlogin.",
  "marketplace.plugin.intercom.prompt.openConversations":
    "Vat de openstaande gesprekken van de afgelopen 24 uur samen.",
  "marketplace.plugin.intercom.prompt.customer": "Toon de recente gesprekken en tickets voor dit klant-e-mailadres.",
  "marketplace.plugin.intercom.prompt.themes":
    "Wat zijn de meest voorkomende onderwerpen in de supportgesprekken van deze week?",
  "marketplace.plugin.invideo.tagline": "AI-videogeneratie",
  "marketplace.plugin.invideo.description":
    "Met invideo genereren agents video's op basis van een script of prompt in het ingelogde invideo-account. Elke gebruiker logt via de browser in op een eigen invideo-account.",
  "marketplace.plugin.invideo.app":
    "Video's genereren uit scripts en prompts, via de MCP-server van invideo met browserlogin.",
  "marketplace.plugin.invideo.prompt.explainer":
    "Maak een uitlegvideo van 60 seconden over hoe onze app bestanden synchroniseert.",
  "marketplace.plugin.invideo.prompt.script": "Maak van deze blogpost een korte video met voice-over.",
  "marketplace.plugin.invideo.prompt.social": "Maak een verticale video van 30 seconden die onze lentesale aankondigt.",
  "marketplace.plugin.jobtread.tagline": "Projectbeheer voor de bouw",
  "marketplace.plugin.jobtread.description":
    "Met JobTread lezen en wijzigen agents opdrachten, budgetten, dagrapporten, taken en documenten in de ingelogde JobTread-organisatie. Elke gebruiker logt via de browser in op een eigen JobTread-account.",
  "marketplace.plugin.jobtread.app":
    "Opdrachten, budgetten, dagrapporten en taken, via de MCP-server van JobTread met browserlogin.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "Toon mijn actieve opdrachten en hun huidige status.",
  "marketplace.plugin.jobtread.prompt.budget":
    "Vergelijk het budget en de werkelijke kosten van de keukenverbouwing voor Smith.",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "Schrijf een concept voor het dagrapport van vandaag voor het project in Main Street op basis van deze notities.",
  "marketplace.plugin.kajabi.tagline": "Cursussen en creatorbedrijf",
  "marketplace.plugin.kajabi.description":
    "Met Kajabi lezen en beheren agents producten, cursussen, contacten en aanbiedingen op de ingelogde Kajabi-site. Het kan geen betalingen aannemen en geen e-mailbroadcasts versturen.",
  "marketplace.plugin.kajabi.app":
    "Producten, cursussen, contacten en aanbiedingen, via de MCP-server van Kajabi met browserlogin.",
  "marketplace.plugin.kajabi.prompt.products": "Toon mijn producten en cursussen en hoeveel leden elk heeft.",
  "marketplace.plugin.kajabi.prompt.contacts": "Welke contacten kwamen de afgelopen 30 dagen erbij?",
  "marketplace.plugin.kajabi.prompt.courseOutline":
    "Schrijf een concept voor de opzet van een nieuwe cursusmodule over prijzen.",
  "marketplace.plugin.kensho.tagline": "Financiële data van S&P Global",
  "marketplace.plugin.kensho.description":
    "Met Kensho lezen agents bedrijfsfinanciën van S&P Global, transcripties van kwartaalcijfergesprekken en marktdata via de Kensho LLM-ready API. Een abonnement op S&P Global of Kensho is nodig, en elke gebruiker logt via de browser in.",
  "marketplace.plugin.kensho.app":
    "Bedrijfsfinanciën, transcripties en marktdata, via de MCP-server van Kensho met browserlogin.",
  "marketplace.plugin.kensho.prompt.financials":
    "Toon de omzet en operationele marge van Microsoft over de afgelopen vijf jaar.",
  "marketplace.plugin.kensho.prompt.transcript": "Vat het laatste kwartaalcijfergesprek van Nvidia samen.",
  "marketplace.plugin.kensho.prompt.compare":
    "Vergelijk de nettoschuld van de drie grootste Amerikaanse luchtvaartmaatschappijen.",
  "marketplace.plugin.kit.tagline": "E-mailnieuwsbrieven voor creators",
  "marketplace.plugin.kit.description":
    "Met Kit lezen agents abonnees, tags, segmenten, reeksen en broadcasts, beheren ze abonnees en schrijven ze concepten voor broadcasts in het ingelogde Kit-account. Het verstuurt nooit een broadcast en vraagt een betaald Kit-abonnement.",
  "marketplace.plugin.kit.app":
    "Abonnees, tags, reeksen en broadcastconcepten, via de MCP-server van Kit met browserlogin.",
  "marketplace.plugin.kit.prompt.growth": "Hoeveel abonnees heb ik deze maand erbij, en via welke formulieren?",
  "marketplace.plugin.kit.prompt.broadcastStats":
    "Vergelijk de open- en klikpercentages van mijn laatste vijf broadcasts.",
  "marketplace.plugin.kit.prompt.draftBroadcast":
    "Schrijf een concept voor een broadcast die mijn nieuwe workshop aankondigt.",
  "marketplace.plugin.klaviyo.tagline": "E-mail- en sms-marketing",
  "marketplace.plugin.klaviyo.description":
    "Met Klaviyo lezen agents campagnes, flows, lijsten, segmenten, profielen en prestatierapporten, en schrijven ze conceptcampagnes in het ingelogde Klaviyo-account. Elke gebruiker logt via de browser in met de rol Owner, Admin of Manager.",
  "marketplace.plugin.klaviyo.app":
    "Campagnes, flows, segmenten en rapporten, via de MCP-server van Klaviyo met browserlogin.",
  "marketplace.plugin.klaviyo.prompt.campaignReport": "Welke e-mailcampagnes hadden vorige maand de hoogste omzet?",
  "marketplace.plugin.klaviyo.prompt.flows":
    "Vat de prestaties van mijn welkomstflow en flow voor verlaten winkelwagens samen.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign":
    "Schrijf een conceptcampagne per e-mail voor de nieuwe zomercollectie, maar plan die niet in.",
  "marketplace.plugin.knowify.tagline": "Opdrachtbeheer voor aannemers",
  "marketplace.plugin.knowify.description":
    "Met Knowify lezen agents opdrachten, klanten, offertes, facturen en tijdregistraties in het ingelogde Knowify-account. Elke gebruiker logt via de browser in op een eigen Knowify-account.",
  "marketplace.plugin.knowify.app":
    "Opdrachten, klanten, offertes en facturen, via de MCP-server van Knowify met browserlogin.",
  "marketplace.plugin.knowify.prompt.activeJobs": "Toon mijn actieve opdrachten en hoeveel van elk budget is gebruikt.",
  "marketplace.plugin.knowify.prompt.unpaid": "Welke facturen zijn te laat, en voor welke klanten?",
  "marketplace.plugin.knowify.prompt.estimate":
    "Schrijf een conceptofferte voor een badkamerverbouwing op basis van deze notities.",
  "marketplace.plugin.krisp.tagline": "Vergadernotities en transcripties",
  "marketplace.plugin.krisp.description":
    "Met Krisp zoeken en lezen agents vergadertranscripties, samenvattingen, actiepunten en aankomende vergaderingen in het ingelogde Krisp-account. Elke gebruiker logt via de browser in op een eigen Krisp-account.",
  "marketplace.plugin.krisp.app":
    "Vergadertranscripties, samenvattingen en actiepunten, via de MCP-server van Krisp met browserlogin.",
  "marketplace.plugin.krisp.prompt.actionItems": "Toon de actiepunten uit mijn vergaderingen van deze week.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "Vat het gesprek van gisteren met het designteam samen.",
  "marketplace.plugin.krisp.prompt.upcoming":
    "Welke vergaderingen heb ik morgen, en wat bespraken we de vorige keer met elke groep?",
  "marketplace.plugin.lark.tagline": "Docs en teamberichten",
  "marketplace.plugin.lark.description":
    "Met Lark zoeken, lezen, maken en becommentariëren agents docs, lezen ze groepschats en berichten en zoeken ze gebruikers in de ingelogde Lark-workspace. Elke gebruiker logt via de browser in op een eigen Lark-account.",
  "marketplace.plugin.lark.app": "Docs, groepschats en gebruikers zoeken, via de MCP-server van Lark met browserlogin.",
  "marketplace.plugin.lark.prompt.findDoc": "Zoek de nieuwste doc met de productroadmap en vat die samen.",
  "marketplace.plugin.lark.prompt.chatSummary": "Vat de berichten van vandaag in de groepschat van het project samen.",
  "marketplace.plugin.lark.prompt.draftDoc": "Maak een doc met vergadernotities van deze opsommingspunten.",
  "marketplace.plugin.launchdarkly.tagline": "Featureflags en experimenten",
  "marketplace.plugin.launchdarkly.description":
    "Met LaunchDarkly lezen, maken en wijzigen agents featureflags, segmenten en AI-configs in het ingelogde LaunchDarkly-account. Elke gebruiker logt via de browser in; EU- en Federal-instances worden niet ondersteund.",
  "marketplace.plugin.launchdarkly.app":
    "Featureflags, segmenten en AI-configs, via de MCP-server van LaunchDarkly met browserlogin.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "Welke featureflags zijn al 90 dagen niet gewijzigd en kunnen veilig worden opgeruimd?",
  "marketplace.plugin.launchdarkly.prompt.flagStatus": "Toon de targetingregels van de flag new-checkout in productie.",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "Maak een booleaanse flag voor de uitrol van de donkere modus, uitgezet in elke omgeving.",
  "marketplace.plugin.lemlist.tagline": "Salesoutreachcampagnes",
  "marketplace.plugin.lemlist.description":
    "Met lemlist lezen agents campagnes, leads en campagnestatistieken, en schrijven ze concepten voor reeksen en leadlijsten in het ingelogde team. Elke gebruiker logt via de browser in op een eigen lemlist-account.",
  "marketplace.plugin.lemlist.app": "Campagnes, leads en statistieken, via de MCP-server van lemlist met browserlogin.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "Vergelijk de reactiepercentages van mijn actieve campagnes.",
  "marketplace.plugin.lemlist.prompt.interested": "Welke leads zijn deze week als geïnteresseerd gemarkeerd?",
  "marketplace.plugin.lemlist.prompt.draftSequence":
    "Schrijf een concept voor een reeks van vier stappen voor oprichters van bureaus, maar start die niet.",
  "marketplace.plugin.littlebird.tagline": "Persoonlijk werkgeheugen",
  "marketplace.plugin.littlebird.description":
    "Met Littlebird doorzoeken agents het Littlebird-geheugen van de ingelogde gebruiker met vergaderingen, besluiten en eerder werk. Een Littlebird Power-abonnement of hoger is nodig, en elke gebruiker logt via de browser in.",
  "marketplace.plugin.littlebird.app":
    "Zoeken in vergaderingen, besluiten en eerder werk, via de MCP-server van Littlebird met browserlogin.",
  "marketplace.plugin.littlebird.prompt.decisions": "Wat hebben we vorige week besloten over de prijswijziging?",
  "marketplace.plugin.littlebird.prompt.recap": "Vat samen waar ik gisteren aan heb gewerkt.",
  "marketplace.plugin.littlebird.prompt.context": "Zoek wat ik met Anna heb besproken over het lanceringsplan.",
  "marketplace.plugin.localmcp.tagline": "Apps op je computer",
  "marketplace.plugin.localmcp.description":
    "Met LMCP gebruiken agents mail, agenda, bestanden en andere apps op de eigen Mac- of Windows-computer van de gebruiker via het LMCP-relay. De gebruiker moet de LMCP-app installeren en Cloud Data Forwarding inschakelen, en daarna via de browser inloggen.",
  "marketplace.plugin.localmcp.app":
    "Mail, agenda en bestanden op de computer van de gebruiker, via de MCP-server van Colibird met browserlogin.",
  "marketplace.plugin.localmcp.prompt.calendar": "Wat staat er morgen in mijn agenda?",
  "marketplace.plugin.localmcp.prompt.unreadMail": "Vat mijn ongelezen e-mails van vandaag samen.",
  "marketplace.plugin.localmcp.prompt.draftMail":
    "Schrijf een conceptantwoord op de laatste e-mail van mijn manager, maar verstuur het niet.",
  "marketplace.plugin.longbridge.tagline": "Brokerage en marktdata",
  "marketplace.plugin.longbridge.description":
    "Met Longbridge lezen agents koersen, marktdata, posities en rekeningsaldo's voor het ingelogde Longbridge-account. Elke gebruiker logt via de browser in op een eigen Longbridge-account.",
  "marketplace.plugin.longbridge.app":
    "Koersen, marktdata, posities en saldo's, via de MCP-server van Longbridge met browserlogin.",
  "marketplace.plugin.longbridge.prompt.positions": "Vat mijn posities en hun winst en verlies van vandaag samen.",
  "marketplace.plugin.longbridge.prompt.quote": "Toon de laatste koers en het handelsvolume van TSLA.",
  "marketplace.plugin.longbridge.prompt.watch": "Vergelijk de koersverandering van deze maand voor AAPL, MSFT en NVDA.",
  "marketplace.plugin.lovable.tagline": "Apps bouwen met prompts",
  "marketplace.plugin.lovable.description":
    "Met Lovable maken agents projecten, sturen ze buildverzoeken, lezen ze projectanalyses en publiceren ze projecten in de ingelogde Lovable-workspace. Elke gebruiker logt via de browser in op een eigen Lovable-account.",
  "marketplace.plugin.lovable.app":
    "Projecten maken, buildverzoeken en analyses, via de MCP-server van Lovable met browserlogin.",
  "marketplace.plugin.lovable.prompt.projects":
    "Toon mijn Lovable-projecten en wanneer elk voor het laatst is gewijzigd.",
  "marketplace.plugin.lovable.prompt.newApp":
    "Start een nieuw project voor een eenvoudige gewoontetracker met een loginpagina.",
  "marketplace.plugin.lovable.prompt.change":
    "Voeg in mijn landingspagina-project een prijssectie met drie abonnementen toe.",
  "marketplace.plugin.lusha.tagline": "B2B-contact- en bedrijfsdata",
  "marketplace.plugin.lusha.description":
    "Met Lusha zoeken en verrijken agents contacten en bedrijven met B2B-data uit het ingelogde Lusha-account. Verrijking gebruikt het Lusha-tegoed van het account.",
  "marketplace.plugin.lusha.app":
    "Contacten en bedrijven zoeken en verrijken, via de MCP-server van Lusha met browserlogin.",
  "marketplace.plugin.lusha.prompt.company": "Zoek de grootte, branche en locatie van het bedrijf Acme Robotics.",
  "marketplace.plugin.lusha.prompt.prospects":
    "Zoek marketinghoofden bij softwarebedrijven in Berlijn met 50 tot 200 medewerkers.",
  "marketplace.plugin.lusha.prompt.enrich": "Verrijk deze lijst van vijf contacten met functietitels en bedrijven.",
  "marketplace.plugin.magicpatterns.tagline": "AI-UI-prototypes",
  "marketplace.plugin.magicpatterns.description":
    "Met Magic Patterns maken en lezen agents UI-ontwerpen en prototypes in het ingelogde Magic Patterns-account. Elke gebruiker logt via de browser in op een eigen Magic Patterns-account.",
  "marketplace.plugin.magicpatterns.app":
    "UI-ontwerpen en prototypes genereren, via de MCP-server van Magic Patterns met browserlogin.",
  "marketplace.plugin.magicpatterns.prompt.dashboard":
    "Ontwerp een instellingenpagina voor een app voor projectbeheer.",
  "marketplace.plugin.magicpatterns.prompt.iterate":
    "Maak het onboardingontwerp eenvoudiger en gebruik minder stappen.",
  "marketplace.plugin.magicpatterns.prompt.code":
    "Haal de code van mijn nieuwste ontwerp op zodat ik die aan de app kan toevoegen.",
  "marketplace.plugin.magnific.tagline": "AI-tools voor afbeeldingen en video",
  "marketplace.plugin.magnific.description":
    "Met Magnific genereren, upscalen en bewerken agents afbeeldingen en video's met het ingelogde Magnific-account. Een betaald Magnific-abonnement is nodig en het gebruikt het tegoed van het account.",
  "marketplace.plugin.magnific.app":
    "Afbeeldingen en video's genereren en upscalen, via de MCP-server van Magnific met browserlogin.",
  "marketplace.plugin.magnific.prompt.heroImage":
    "Genereer een heldenafbeelding van een rustige werkplek bij zonsopgang.",
  "marketplace.plugin.magnific.prompt.upscale": "Upscale deze productfoto naar 4K.",
  "marketplace.plugin.magnific.prompt.variations": "Maak drie stijlvarianten van deze logoschets.",
  "marketplace.plugin.mailerlite.tagline": "E-mailmarketing",
  "marketplace.plugin.mailerlite.description":
    "Met MailerLite lezen agents abonnees, groepen, campagnes en automatiseringen, en schrijven ze conceptcampagnes in het ingelogde MailerLite-account. Elke gebruiker logt via de browser in op een eigen MailerLite-account.",
  "marketplace.plugin.mailerlite.app":
    "Abonnees, groepen, campagnes en automatiseringen, via de MCP-server van MailerLite met browserlogin.",
  "marketplace.plugin.mailerlite.prompt.campaignStats":
    "Vergelijk de open- en klikpercentages van mijn laatste vijf campagnes.",
  "marketplace.plugin.mailerlite.prompt.groups": "Hoeveel actieve abonnees zitten er in elke groep?",
  "marketplace.plugin.mailerlite.prompt.draftCampaign":
    "Schrijf een concept voor een nieuwsbrief over onze nieuwe functies, maar verstuur die niet.",
  "marketplace.plugin.make.tagline": "Visuele workflowautomatisering",
  "marketplace.plugin.make.description":
    "Met Make tonen, lezen en draaien agents de scenario's in de ingelogde Make-organisatie. Elke gebruiker logt via de browser in op een eigen Make-account.",
  "marketplace.plugin.make.app": "Scenario's zoeken en draaien, via de MCP-server van Make met browserlogin.",
  "marketplace.plugin.make.prompt.scenarios": "Toon mijn actieve scenario's en welke deze week zijn mislukt.",
  "marketplace.plugin.make.prompt.explain": "Leg stap voor stap uit wat mijn scenario voor het ophalen van leads doet.",
  "marketplace.plugin.make.prompt.inputs": "Welke invoer heeft mijn scenario voor het wekelijkse rapport nodig?",
  "marketplace.plugin.massive.tagline": "Marktdata voor aandelen en crypto",
  "marketplace.plugin.massive.description":
    "Met Massive lezen agents marktdata voor aandelen, opties, forex en crypto, zoals koersen, aggregaten en bedrijfsgegevens, met het ingelogde Massive-account. Elke gebruiker logt via de browser in op een eigen Massive-account.",
  "marketplace.plugin.massive.app":
    "Marktdata voor aandelen, opties, forex en crypto, via de MCP-server van Massive met browserlogin.",
  "marketplace.plugin.massive.prompt.dailyBars": "Toon de dagelijkse slotkoersen van AAPL van de afgelopen maand.",
  "marketplace.plugin.massive.prompt.compare": "Vergelijk het rendement sinds begin dit jaar van SPY, QQQ en IWM.",
  "marketplace.plugin.massive.prompt.crypto": "Wat zijn de huidige koers en het 24-uurs volume van Bitcoin?",
  "marketplace.plugin.mem.tagline": "Notities en collecties",
  "marketplace.plugin.mem.description":
    "Met Mem zoeken, lezen en maken agents notities en ordenen ze die in collecties. Elke gebruiker logt via de browser in op een eigen Mem-account.",
  "marketplace.plugin.mem.app":
    "Notities zoeken, lezen en maken, en collecties, via de MCP-server van Mem met browserlogin.",
  "marketplace.plugin.mem.prompt.findNotes": "Zoek mijn notities over de planningsvergadering voor Q3 en vat ze samen.",
  "marketplace.plugin.mem.prompt.newNote": "Maak een notitie met de actiepunten uit dit gesprek.",
  "marketplace.plugin.mem.prompt.collection": "Toon de notities in mijn collectie Research van de afgelopen maand.",
  "marketplace.plugin.mercury.tagline": "Zakelijke bankrekeningen en transacties",
  "marketplace.plugin.mercury.description":
    "Met Mercury lezen agents rekeningsaldo's, transacties, kaarten en ontvangers, en schrijven ze conceptbetaalverzoeken die in Mercury goedkeuring nodig hebben. Elke gebruiker logt via de browser in op een eigen Mercury-account.",
  "marketplace.plugin.mercury.app":
    "Saldo's, transacties, kaarten en betaalverzoeken, via de MCP-server van Mercury met browserlogin.",
  "marketplace.plugin.mercury.prompt.balances": "Wat zijn de huidige saldo's van mijn Mercury-rekeningen?",
  "marketplace.plugin.mercury.prompt.spend": "Vat de kaartuitgaven van vorige maand samen per categorie.",
  "marketplace.plugin.mercury.prompt.receipts":
    "Bij welke transacties van deze maand ontbreekt een bonnetje of een notitie?",
  "marketplace.plugin.metaAds.tagline": "Advertentiecampagnes op Facebook en Instagram",
  "marketplace.plugin.metaAds.description":
    "Met Meta Ads lezen agents de prestaties van campagnes, advertentiesets en advertenties en schrijven ze conceptwijzigingen voor campagnes in de advertentieaccounts die de gebruiker kan beheren. Elke gebruiker logt via de browser in op een eigen Meta-account.",
  "marketplace.plugin.metaAds.app":
    "Campagnerapportage en campagnebeheer, via de MCP-server van Meta met browserlogin.",
  "marketplace.plugin.metaAds.prompt.performance":
    "Hoe presteerden mijn campagnes vorige week? Toon uitgaven, resultaten en kosten per resultaat.",
  "marketplace.plugin.metaAds.prompt.underperform":
    "Welke advertentiesets hebben deze maand de hoogste kosten per resultaat?",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "Schrijf drie opties voor kop en hoofdtekst voor een nieuwe advertentie voor de lentesale.",
  "marketplace.plugin.metricool.tagline": "Social-mediaanalyse en planning",
  "marketplace.plugin.metricool.description":
    "Met Metricool lezen agents social-media- en advertentieanalyses voor verbonden merken en plannen ze berichten in de contentkalender. Elke gebruiker logt via de browser in op een eigen Metricool-account.",
  "marketplace.plugin.metricool.app":
    "Socialmedia-analyse en berichten plannen, via de MCP-server van Metricool met browserlogin.",
  "marketplace.plugin.metricool.prompt.bestPosts":
    "Welke van mijn Instagram-berichten kregen vorige maand de meeste interactie?",
  "marketplace.plugin.metricool.prompt.bestTime": "Wat zijn de beste momenten om op LinkedIn te posten voor mijn merk?",
  "marketplace.plugin.metricool.prompt.draftPost":
    "Schrijf een concept voor een bericht voor volgende dinsdag over onze productupdate, maar plan het niet in.",
  "marketplace.plugin.miro.tagline": "Borden, diagrammen en docs",
  "marketplace.plugin.miro.description":
    "Met Miro lezen agents de inhoud van borden en maken ze diagrammen, documenten en tabellen op borden waartoe de gebruiker toegang heeft. Elke gebruiker logt via de browser in op een eigen Miro-account.",
  "marketplace.plugin.miro.app": "Borden lezen en diagrammen maken, via de MCP-server van Miro met browserlogin.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "Vat de plaknotities op mijn retrospectiefbord samen.",
  "marketplace.plugin.miro.prompt.flowchart":
    "Maak op een nieuw bord een stroomdiagram van het aanmeldproces voor gebruikers.",
  "marketplace.plugin.miro.prompt.boardToSpec": "Maak van de ideeën op dit bord een korte productspecificatie.",
  "marketplace.plugin.mixpanel.tagline": "Productanalyse en rapporten",
  "marketplace.plugin.mixpanel.description":
    "Met Mixpanel bevragen agents events, funnels, retentie en opgeslagen rapporten in de projecten waartoe de gebruiker toegang heeft. Elke gebruiker logt via de browser in op een eigen Mixpanel-account.",
  "marketplace.plugin.mixpanel.app":
    "Queries voor events, funnels en retentie, via de MCP-server van Mixpanel met browserlogin.",
  "marketplace.plugin.mixpanel.prompt.signups": "Hoeveel aanmeldingen kregen we elke week dit kwartaal?",
  "marketplace.plugin.mixpanel.prompt.funnel": "Waar haken gebruikers af in de onboardingfunnel?",
  "marketplace.plugin.mixpanel.prompt.retention":
    "Vergelijk de retentie over 30 dagen van gebruikers van de laatste twee releases.",
  "marketplace.plugin.mobbin.tagline": "Referenties van echte app-UI's",
  "marketplace.plugin.mobbin.description":
    "Met Mobbin zoeken agents schermen, flows en UI-elementen van echte mobiele en webapps als ontwerpreferentie. Elke gebruiker logt via de browser in op een eigen Mobbin-account.",
  "marketplace.plugin.mobbin.app":
    "Schermen, flows en UI-elementen zoeken, via de MCP-server van Mobbin met browserlogin.",
  "marketplace.plugin.mobbin.prompt.onboarding": "Toon me onboardingflows van populaire financiële apps.",
  "marketplace.plugin.mobbin.prompt.paywall": "Zoek voorbeelden van paywallschermen op iOS.",
  "marketplace.plugin.mobbin.prompt.compare": "Vergelijk hoe drie reis-apps hun zoekscherm ontwerpen.",
  "marketplace.plugin.monarch.tagline": "Persoonlijke financiën en budgetten",
  "marketplace.plugin.monarch.description":
    "Met Monarch lezen agents rekeningen, transacties, budgetten en cashflow in het Monarch-account van de gebruiker. Elke gebruiker logt via de browser in op een eigen Monarch-account.",
  "marketplace.plugin.monarch.app":
    "Rekeningen, transacties, budgetten en cashflow, via de MCP-server van Monarch met browserlogin.",
  "marketplace.plugin.monarch.prompt.spending": "Hoeveel heb ik vorige maand uitgegeven aan uit eten gaan?",
  "marketplace.plugin.monarch.prompt.budget": "Bij welke budgetcategorieën zit ik deze maand over mijn budget?",
  "marketplace.plugin.monarch.prompt.cashFlow": "Vat mijn inkomsten en uitgaven van de afgelopen drie maanden samen.",
  "marketplace.plugin.monday.tagline": "Borden, items en updates",
  "marketplace.plugin.monday.description":
    "Met monday.com lezen agents borden en items, maken en wijzigen ze items en plaatsen ze updates in de workspaces waartoe de gebruiker toegang heeft. Een accountbeheerder moet mogelijk eerst de monday MCP-app installeren.",
  "marketplace.plugin.monday.app":
    "Borden en items lezen, items maken en updates, via de MCP-server van monday.com met browserlogin.",
  "marketplace.plugin.monday.prompt.myItems": "Welke items zijn aan mij toegewezen en moeten deze week klaar zijn?",
  "marketplace.plugin.monday.prompt.stuck": "Welke items op het bord met de productroadmap zijn vastgelopen?",
  "marketplace.plugin.monday.prompt.newItem":
    "Maak een item op het marketingbord voor de lancering van de nieuwsbrief met vrijdag als deadline.",
  "marketplace.plugin.moomoo.tagline": "Marktkoersen en brokerrekening",
  "marketplace.plugin.moomoo.description":
    "Met moomoo lezen agents marktkoersen, posities en orders, en plaatsen ze orders in de ingelogde brokerrekening. Orders gebruiken echt geld.",
  "marketplace.plugin.moomoo.app": "Marktdata, posities en orders, via de MCP-server van moomoo met browserlogin.",
  "marketplace.plugin.moomoo.prompt.quote": "Wat is de laatste koers van AAPL en hoe bewoog die vandaag?",
  "marketplace.plugin.moomoo.prompt.positions":
    "Vat mijn huidige posities en hun ongerealiseerde winst en verlies samen.",
  "marketplace.plugin.moomoo.prompt.orders": "Toon mijn openstaande orders en recente uitvoeringen.",
  "marketplace.plugin.mural.tagline": "Canvassen, plaknotities en diagrammen",
  "marketplace.plugin.mural.description":
    "Met Mural lezen agents murals en voegen ze plaknotities, tekst en diagrammen toe in de workspaces waartoe de gebruiker toegang heeft. Elke gebruiker logt via de browser in op een eigen Mural-account.",
  "marketplace.plugin.mural.app": "Murals lezen en canvassen bewerken, via de MCP-server van Mural met browserlogin.",
  "marketplace.plugin.mural.prompt.summarize": "Vat de ideeën op mijn brainstormmural samen.",
  "marketplace.plugin.mural.prompt.cluster": "Groepeer de plaknotities op deze mural in thema's.",
  "marketplace.plugin.mural.prompt.journey": "Maak op een nieuwe mural een klantreis voor onze checkout.",
  "marketplace.plugin.navan.tagline": "Reis- en onkostendata",
  "marketplace.plugin.navan.description":
    "Met Navan lezen agents reis- en onkostendata zoals uitgavenoverzichten, transacties en beleidsdetails. Elke gebruiker logt via de browser in op een eigen Navan-account.",
  "marketplace.plugin.navan.app": "Rapportage van reizen en onkosten, via de MCP-server van Navan met browserlogin.",
  "marketplace.plugin.navan.prompt.travelSpend": "Wat gaf ons team vorig kwartaal uit aan reizen?",
  "marketplace.plugin.navan.prompt.outOfPolicy": "Toon de uitgaven van vorige maand die buiten het beleid vallen.",
  "marketplace.plugin.navan.prompt.topVendors":
    "Aan welke hotels en luchtvaartmaatschappijen gaven we dit jaar het meest uit?",
  "marketplace.plugin.northbeam.tagline": "Marketingattributiedata",
  "marketplace.plugin.northbeam.description":
    "Met Northbeam lezen agents toegeschreven omzet, uitgaven en rendement op advertentie-uitgaven voor alle marketingkanalen en campagnes. Elke gebruiker logt via de browser in op een eigen Northbeam-account.",
  "marketplace.plugin.northbeam.app":
    "Rapportage van attributie en kanaalprestaties, via de MCP-server van Northbeam met browserlogin.",
  "marketplace.plugin.northbeam.prompt.roas": "Wat was de ROAS per kanaal over de afgelopen 30 dagen?",
  "marketplace.plugin.northbeam.prompt.campaigns":
    "Welke Meta-campagnes leverden vorige week de meeste toegeschreven omzet op?",
  "marketplace.plugin.northbeam.prompt.spendTrend": "Vergelijk de uitgaven en omzet van deze maand met vorige maand.",
  "marketplace.plugin.omneky.tagline": "AI-generatie van advertentiecreaties",
  "marketplace.plugin.omneky.description":
    "Met Omneky lezen agents merkdata en genereren ze advertentiecreaties met afbeeldingen en video. Genereren gebruikt Omneky-tegoed.",
  "marketplace.plugin.omneky.app":
    "Merkdata en generatie van advertentiecreaties, via de MCP-server van Omneky met browserlogin.",
  "marketplace.plugin.omneky.prompt.brand": "Vat de huisstijlrichtlijnen samen die in mijn Omneky-account staan.",
  "marketplace.plugin.omneky.prompt.imageAds": "Genereer drie opties voor afbeeldingsadvertenties voor onze zomersale.",
  "marketplace.plugin.omneky.prompt.adCopy": "Schrijf koppen voor een videoadvertentie over ons nieuwe product.",
  "marketplace.plugin.openart.tagline": "AI-afbeeldingen en video's",
  "marketplace.plugin.openart.description":
    "Met OpenArt genereren en bewerken agents afbeeldingen en video's met AI-modellen. Genereren gebruikt OpenArt-tegoed.",
  "marketplace.plugin.openart.app":
    "Afbeeldingen en video's genereren, via de MCP-server van OpenArt met browserlogin.",
  "marketplace.plugin.openart.prompt.image": "Genereer een aquarelillustratie van een vuurtoren bij zonsondergang.",
  "marketplace.plugin.openart.prompt.video": "Maak een korte video van deze productfoto die langzaam draait.",
  "marketplace.plugin.openart.prompt.variations": "Maak drie stijlvarianten van mijn laatste afbeelding.",
  "marketplace.plugin.opusclip.tagline": "Korte clips uit lange video's",
  "marketplace.plugin.opusclip.description":
    "Met OpusClip zetten agents lange video's om in korte clips en lezen ze de clips en projecten in het account van de gebruiker. Elke gebruiker logt via de browser in op een eigen OpusClip-account.",
  "marketplace.plugin.opusclip.app":
    "Clips genereren en toegang tot projecten, via de MCP-server van OpusClip met browserlogin.",
  "marketplace.plugin.opusclip.prompt.clip": "Maak korte clips van de link naar deze podcastaflevering.",
  "marketplace.plugin.opusclip.prompt.projects": "Toon mijn recente projecten en hun status.",
  "marketplace.plugin.opusclip.prompt.bestClips":
    "Welke clips uit mijn laatste project hebben de hoogste viraliteitsscore?",
  "marketplace.plugin.otter.tagline": "Vergadertranscripties en notities",
  "marketplace.plugin.otter.description":
    "Met Otter.ai zoeken en lezen agents vergadertranscripties en samenvattingen in het Otter-account van de gebruiker. De toegang is alleen-lezen.",
  "marketplace.plugin.otter.app":
    "Vergaderingen zoeken en transcripties lezen, via de MCP-server van Otter.ai met browserlogin.",
  "marketplace.plugin.otter.prompt.lastMeeting": "Vat mijn laatste vergadering samen en toon de actiepunten.",
  "marketplace.plugin.otter.prompt.search": "Zoek vergaderingen van deze maand waarin prijzen werden besproken.",
  "marketplace.plugin.otter.prompt.followUp":
    "Schrijf een concept voor een opvolgmail na het klantgesprek van gisteren.",
  "marketplace.plugin.pandadoc.tagline": "Documenten, offertes en e-handtekeningen",
  "marketplace.plugin.pandadoc.description":
    "Met PandaDoc tonen agents documenten en sjablonen, controleren ze de status van documenten en maken ze documenten op basis van sjablonen. Elke gebruiker logt via de browser in op een eigen PandaDoc-account.",
  "marketplace.plugin.pandadoc.app":
    "Toegang tot documenten en sjablonen en documenten maken, via de MCP-server van PandaDoc met browserlogin.",
  "marketplace.plugin.pandadoc.prompt.status": "Welke van mijn documenten wachten op een handtekening?",
  "marketplace.plugin.pandadoc.prompt.templates": "Toon mijn offertesjablonen.",
  "marketplace.plugin.pandadoc.prompt.draft":
    "Maak een conceptofferte voor Acme Corp op basis van mijn standaardsjabloon.",
  "marketplace.plugin.parallel.tagline": "Zoeken op het web en extractie",
  "marketplace.plugin.parallel.description":
    "Met Parallel zoeken agents op het web, halen ze inhoud uit pagina's en beantwoorden ze vragen op basis van actueel webbewijs. Zoeken en pagina-extractie hebben geen account en geen sleutel nodig.",
  "marketplace.plugin.parallel.app":
    "Zoeken op het web, pagina-extractie en antwoorden op basis van het web, via de Parallel MCP-server zonder login.",
  "marketplace.plugin.parallel.prompt.search":
    "Zoek de nieuwste release notes van PostgreSQL en vat de nieuwe functies samen.",
  "marketplace.plugin.parallel.prompt.extract": "Haal de prijstabel van deze pagina eruit.",
  "marketplace.plugin.parallel.prompt.question":
    "Welke Europese landen hebben de digitale wallet van eIDAS 2.0 tot nu toe ingevoerd? Noem je bronnen.",
  "marketplace.plugin.pennylane.tagline": "Boekhouding en facturen",
  "marketplace.plugin.pennylane.description":
    "Met Pennylane lezen agents boekhoudgegevens zoals facturen, transacties en grootboekposten. De toegang is alleen-lezen.",
  "marketplace.plugin.pennylane.app":
    "Facturen, transacties en grootboek lezen, via de MCP-server van Pennylane met browserlogin.",
  "marketplace.plugin.pennylane.prompt.unpaid": "Toon klantfacturen die te laat zijn.",
  "marketplace.plugin.pennylane.prompt.expenses": "Vat de leveranciersuitgaven van vorig kwartaal samen per categorie.",
  "marketplace.plugin.pennylane.prompt.revenue":
    "Hoe was de omzet van deze maand vergeleken met dezelfde maand vorig jaar?",
  "marketplace.plugin.picsart.tagline": "AI-tools voor afbeeldingen, video en audio",
  "marketplace.plugin.picsart.description":
    "Met Picsart genereren en bewerken agents afbeeldingen, video's en audio met AI-tools zoals achtergrondverwijdering en upscalen. Sommige tools gebruiken Picsart-tegoed.",
  "marketplace.plugin.picsart.app":
    "Afbeeldingen, video en audio genereren en bewerken, via de MCP-server van Picsart met browserlogin.",
  "marketplace.plugin.picsart.prompt.removeBg": "Verwijder de achtergrond van deze productfoto.",
  "marketplace.plugin.picsart.prompt.upscale": "Upscale deze afbeelding naar tweemaal de grootte.",
  "marketplace.plugin.picsart.prompt.generate": "Genereer een bannerafbeelding voor de opening van een koffiebar.",
  "marketplace.plugin.pipedrive.tagline": "Deals en contacten in sales-CRM",
  "marketplace.plugin.pipedrive.description":
    "Met Pipedrive zoeken en lezen agents deals, contacten en activiteiten, en maken en wijzigen ze records in de CRM van de gebruiker. Elke gebruiker logt via de browser in op een eigen Pipedrive-account.",
  "marketplace.plugin.pipedrive.app":
    "Beheer van deals, contacten en activiteiten, via de MCP-server van Pipedrive met browserlogin.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "Vat mijn openstaande deals samen per fase en waarde.",
  "marketplace.plugin.pipedrive.prompt.stale": "Welke deals hadden de afgelopen twee weken geen activiteit?",
  "marketplace.plugin.pipedrive.prompt.activity":
    "Voeg een opvolgactiviteit voor een telefoongesprek toe aan de Acme-deal voor volgende maandag.",
  "marketplace.plugin.planetscale.tagline": "Databases, branches en query-inzichten",
  "marketplace.plugin.planetscale.description":
    "Met PlanetScale tonen agents databases en branches, lezen ze schema's en query-inzichten en draaien ze queries voor zover de organisatiebeheerder dat toestaat. Elke gebruiker logt via de browser in op een eigen PlanetScale-account.",
  "marketplace.plugin.planetscale.app":
    "Toegang tot databases, branches, schema's en query-inzichten, via de MCP-server van PlanetScale met browserlogin.",
  "marketplace.plugin.planetscale.prompt.databases": "Toon mijn databases en hun branches.",
  "marketplace.plugin.planetscale.prompt.slowQueries": "Welke queries waren deze week het traagst op de main-branch?",
  "marketplace.plugin.planetscale.prompt.schema": "Toon het schema van de users-tabel op de main-branch.",
  "marketplace.plugin.planningcenter.tagline": "Kerkleden, diensten en groepen",
  "marketplace.plugin.planningcenter.description":
    "Met Planning Center lezen agents personen, dienstplannen, groepen, inschrijvingen, check-ins, agenda en giftendata in de organisatie van de gebruiker. Elke gebruiker logt via de browser in op een eigen Planning Center-account.",
  "marketplace.plugin.planningcenter.app":
    "Personen, diensten, groepen en giftendata, via de MCP-server van Planning Center met browserlogin.",
  "marketplace.plugin.planningcenter.prompt.sunday":
    "Wie staat aanstaande zondag ingeroosterd om te dienen, en wie heeft nog niet bevestigd?",
  "marketplace.plugin.planningcenter.prompt.checkins":
    "Hoe veranderde de aanwezigheid bij check-ins de afgelopen twee maanden?",
  "marketplace.plugin.planningcenter.prompt.groups": "Toon de groepen die op doordeweekse avonden samenkomen.",
  "marketplace.plugin.plaud.tagline": "Opnames, transcripties en samenvattingen",
  "marketplace.plugin.plaud.description":
    "Met Plaud zoeken agents opnames en lezen ze transcripties en AI-samenvattingen uit het Plaud-account van de gebruiker. Elke gebruiker logt via de browser in op een eigen Plaud-account.",
  "marketplace.plugin.plaud.app":
    "Opnames zoeken, transcripties en samenvattingen, via de MCP-server van Plaud met browserlogin.",
  "marketplace.plugin.plaud.prompt.latest": "Vat mijn meest recente opname samen.",
  "marketplace.plugin.plaud.prompt.search": "Zoek opnames van deze week waarin het budget ter sprake komt.",
  "marketplace.plugin.plaud.prompt.notes":
    "Schrijf conceptvergadernotities van de opname van gisteren met besluiten en actiepunten.",
  "marketplace.plugin.postman.tagline": "API-collecties en workspaces",
  "marketplace.plugin.postman.description":
    "Met Postman lezen en wijzigen agents workspaces, collecties, omgevingen en API-specificaties in het Postman-account van de gebruiker. Elke gebruiker logt via de browser in op een eigen Postman-account.",
  "marketplace.plugin.postman.app":
    "Toegang tot workspaces, collecties, omgevingen en specificaties, via de MCP-server van Postman met browserlogin.",
  "marketplace.plugin.postman.prompt.collections": "Toon de collecties in de workspace van mijn team.",
  "marketplace.plugin.postman.prompt.document": "Schrijf documentatie voor de requests in mijn collectie Payments API.",
  "marketplace.plugin.profound.tagline": "Analyse van zichtbaarheid in AI-zoekopdrachten",
  "marketplace.plugin.profound.description":
    "Met Profound lezen agents hoe een merk voorkomt in AI-antwoordmachines, inclusief zichtbaarheid, bronvermeldingen en promptdata. Elke gebruiker logt via de browser in op een eigen Profound-account.",
  "marketplace.plugin.profound.app":
    "Rapportage van zichtbaarheid, bronvermeldingen en prompts, via de MCP-server van Profound met browserlogin.",
  "marketplace.plugin.profound.prompt.visibility":
    "Hoe veranderde de zichtbaarheid van ons merk in AI-antwoorden deze maand?",
  "marketplace.plugin.profound.prompt.citations":
    "Welke domeinen worden het vaakst genoemd in antwoorden over onze categorie?",
  "marketplace.plugin.profound.prompt.competitors":
    "Vergelijk onze zichtbaarheid met die van onze drie grootste concurrenten.",
  "marketplace.plugin.public.tagline": "Brokerrekeningen en handelen",
  "marketplace.plugin.public.description":
    "Met Public lezen agents de rekeningen, portfolio, orderhistorie en marktkoersen van een Public-klant, en bekijken en plaatsen ze orders. Elke gebruiker logt via de browser in op een eigen Public-account, en een order die hiermee wordt geplaatst is een echte order met echt geld.",
  "marketplace.plugin.public.app":
    "Rekeningen, portfolio, marktdata en orders, via de MCP-server van Public met browserlogin.",
  "marketplace.plugin.public.prompt.portfolio": "Vat mijn Public-portfolio samen en hoe het vandaag bewoog.",
  "marketplace.plugin.public.prompt.quotes": "Wat zijn de laatste koersen van AAPL en MSFT?",
  "marketplace.plugin.public.prompt.orders": "Welke van mijn orders zijn deze week uitgevoerd?",
  "marketplace.plugin.pylon.tagline": "Supporttickets van klanten",
  "marketplace.plugin.pylon.description":
    "Met Pylon zoeken en wijzigen agents supporttickets, accounts en contacten in de Pylon-workspace van de ingelogde gebruiker. Een Pylon-beheerder moet eerst MCP-toegang voor de workspace inschakelen.",
  "marketplace.plugin.pylon.app":
    "Supporttickets, accounts en contacten, via de MCP-server van Pylon met browserlogin.",
  "marketplace.plugin.pylon.prompt.waiting": "Welke tickets met hoge prioriteit wachten nog op ons antwoord?",
  "marketplace.plugin.pylon.prompt.accountIssues": "Vat de openstaande tickets van het Acme-account samen.",
  "marketplace.plugin.pylon.prompt.draftReply": "Schrijf een conceptantwoord op het nieuwste ticket over loginfouten.",
  "marketplace.plugin.qonto.tagline": "Zakelijk bankieren en kaarten",
  "marketplace.plugin.qonto.description":
    "Met Qonto lezen agents zakelijke rekeningen, saldo's, kaarten en transacties, en handelen ze met Qonto-data binnen de rechten van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Qonto-account.",
  "marketplace.plugin.qonto.app": "Rekeningen, kaarten en transacties, via de MCP-server van Qonto met browserlogin.",
  "marketplace.plugin.qonto.prompt.balances": "Wat is het saldo van elk van mijn Qonto-rekeningen?",
  "marketplace.plugin.qonto.prompt.missingReceipts": "Toon de kaarttransacties van vorige maand zonder bonnetje.",
  "marketplace.plugin.qonto.prompt.spendCategories": "Vat onze uitgaven van dit kwartaal samen per categorie.",
  "marketplace.plugin.quo.tagline": "Zakelijke telefoongesprekken en sms",
  "marketplace.plugin.quo.description":
    "Met Quo (voorheen OpenPhone) lezen agents gesprekken, sms'jes, gesprekstranscripties en contacten in de Quo-workspace van de ingelogde gebruiker, en versturen ze berichten. Elke gebruiker logt via de browser in op een eigen Quo-account.",
  "marketplace.plugin.quo.app":
    "Gesprekken, berichten, transcripties en contacten, via de MCP-server van Quo met browserlogin.",
  "marketplace.plugin.quo.prompt.missedCalls": "Vat de gesprekken samen die ik gisteren heb gemist.",
  "marketplace.plugin.quo.prompt.lastCall": "Wat zei de klant in mijn laatste gesprek met Jordan?",
  "marketplace.plugin.quo.prompt.draftText":
    "Schrijf een concept voor een sms-antwoord op het nieuwste ongelezen bericht.",
  "marketplace.plugin.raindrop.tagline": "Bladwijzers en markeringen",
  "marketplace.plugin.raindrop.description":
    "Met Raindrop.io zoeken, bewaren en ordenen agents de bladwijzers, collecties, tags en markeringen van de ingelogde gebruiker. De MCP-server is in bèta en vraagt een Raindrop.io Pro-abonnement.",
  "marketplace.plugin.raindrop.app":
    "Bladwijzers, collecties, tags en markeringen, via de MCP-server van Raindrop.io met browserlogin.",
  "marketplace.plugin.raindrop.prompt.findSaved": "Zoek mijn opgeslagen artikelen over TypeScript-prestaties.",
  "marketplace.plugin.raindrop.prompt.untagged": "Welke bladwijzers in mijn collectie Unsorted hebben geen tags?",
  "marketplace.plugin.raindrop.prompt.highlights": "Vat de markeringen samen die ik deze maand heb opgeslagen.",
  "marketplace.plugin.ramp.tagline": "Uitgaven, kaarten en facturen",
  "marketplace.plugin.ramp.description":
    "Met Ramp werken agents met uitgavendata zoals transacties, kaarten en facturen als de ingelogde gebruiker, binnen de rechten van die gebruiker. Bij het inloggen kiest de gebruiker volledige of alleen-lezen toegang.",
  "marketplace.plugin.ramp.app": "Transacties, kaarten en facturen, via de MCP-server van Ramp met browserlogin.",
  "marketplace.plugin.ramp.prompt.missingReceipts":
    "Bij welke van mijn kaarttransacties van deze maand ontbreken bonnetjes?",
  "marketplace.plugin.ramp.prompt.departmentSpend":
    "Vat de uitgaven met bedrijfskaarten van vorig kwartaal samen per afdeling.",
  "marketplace.plugin.ramp.prompt.bills": "Welke facturen moeten de komende twee weken worden betaald?",
  "marketplace.plugin.readai.tagline": "Vergaderrapporten en transcripties",
  "marketplace.plugin.readai.description":
    "Met Read AI zoeken en lezen agents de vergaderrapporten, samenvattingen, transcripties en actiepunten van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Read AI-account.",
  "marketplace.plugin.readai.app":
    "Vergaderrapporten, transcripties en actiepunten, via de MCP-server van Read AI met browserlogin.",
  "marketplace.plugin.readai.prompt.yesterday": "Vat mijn vergaderingen van gisteren samen.",
  "marketplace.plugin.readai.prompt.actionItems": "Welke actiepunten zijn deze week aan mij toegewezen?",
  "marketplace.plugin.readai.prompt.decision":
    "Wat hebben we besloten over de lanceringsdatum in de laatste productsync?",
  "marketplace.plugin.readwise.tagline": "Markeringen en opgeslagen leesvoer",
  "marketplace.plugin.readwise.description":
    "Met Readwise doorzoeken agents de markeringen van de ingelogde gebruiker en lezen ze de documenten die in Readwise Reader zijn opgeslagen. Elke gebruiker logt via de browser in op een eigen Readwise-account.",
  "marketplace.plugin.readwise.app":
    "Markeringen en Reader-documenten, via de MCP-server van Readwise met browserlogin.",
  "marketplace.plugin.readwise.prompt.topicHighlights": "Zoek mijn markeringen over het vormen van gewoontes.",
  "marketplace.plugin.readwise.prompt.unread": "Wat heb ik deze week in Reader opgeslagen dat ik nog niet heb gelezen?",
  "marketplace.plugin.readwise.prompt.bookSummary":
    "Vat de markeringen uit het laatste boek dat ik heb uitgelezen samen.",
  "marketplace.plugin.refero.tagline": "Referenties voor UI-ontwerp",
  "marketplace.plugin.refero.description":
    "Met Refero doorzoeken agents een bibliotheek met schermen, flows en stijlen van echte apps en websites als ontwerpreferentie. Een Refero Pro-abonnement is nodig.",
  "marketplace.plugin.refero.app": "Zoeken naar ontwerpreferenties, via de MCP-server van Refero met browserlogin.",
  "marketplace.plugin.refero.prompt.onboarding": "Zoek onboardingschermen van fintech-apps.",
  "marketplace.plugin.refero.prompt.pricing": "Toon me prijspagina's met een schakelaar voor maandelijks en jaarlijks.",
  "marketplace.plugin.refero.prompt.emptyStates": "Zoek ontwerpen voor lege staten van een takenbeheerapp.",
  "marketplace.plugin.restream.tagline": "Livestreams en opnames",
  "marketplace.plugin.restream.description":
    "Met Restream lezen en beheren agents streamingevenementen, bestemmingen, opnames, clips en streamanalyses in het account van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Restream-account.",
  "marketplace.plugin.restream.app":
    "Evenementen, bestemmingen, opnames en analyses, via de MCP-server van Restream met browserlogin.",
  "marketplace.plugin.restream.prompt.upcoming": "Toon mijn geplande streams.",
  "marketplace.plugin.restream.prompt.viewers":
    "Welke van mijn bestemmingen had de meeste kijkers bij mijn laatste stream?",
  "marketplace.plugin.restream.prompt.recordings": "Zoek de opnames van mijn streams van vorige week.",
  "marketplace.plugin.riverside.tagline": "Opnames, clips en transcripties",
  "marketplace.plugin.riverside.description":
    "Met Riverside doorzoeken agents transcripties van opnames, maken ze clips en bewerken ze opnames in de studio's van de ingelogde gebruiker. Een Riverside Grow-abonnement of hoger is nodig.",
  "marketplace.plugin.riverside.app":
    "Opnames, clips en transcripties, via de MCP-server van Riverside met browserlogin.",
  "marketplace.plugin.riverside.prompt.findTopic":
    "Zoek waar mijn gast het in de aflevering van vorige week over prijzen had.",
  "marketplace.plugin.riverside.prompt.clipIdeas": "Stel drie korte clips voor uit mijn nieuwste opname.",
  "marketplace.plugin.riverside.prompt.transcriptSummary": "Vat de transcriptie van mijn meest recente opname samen.",
  "marketplace.plugin.roam.tagline": "Grafieknotities en pagina's",
  "marketplace.plugin.roam.description":
    "Met Roam Research zoeken, lezen en voegen agents blokken en pagina's toe in de Roam-grafieken van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Roam-account.",
  "marketplace.plugin.roam.app":
    "Grafiek doorzoeken, pagina's en blokken, via de MCP-server van Roam Research met browserlogin.",
  "marketplace.plugin.roam.prompt.dailyNotes": "Wat heb ik deze week in mijn dagnotities geschreven?",
  "marketplace.plugin.roam.prompt.backlinks": "Zoek alle blokken die linken naar [[Project Atlas]].",
  "marketplace.plugin.roam.prompt.addNotes":
    "Voeg een blok met de vergadernotities van vandaag toe aan mijn dagpagina.",
  "marketplace.plugin.runpod.tagline": "GPU-pods en serverless",
  "marketplace.plugin.runpod.description":
    "Met Runpod tonen en beheren agents pods, serverless endpoints, sjablonen en netwerkvolumes in het account van de ingelogde gebruiker. Pods en endpoints die een agent maakt, gebruiken accounttegoed.",
  "marketplace.plugin.runpod.app":
    "Pods, serverless endpoints, sjablonen en volumes, via de MCP-server van Runpod met browserlogin.",
  "marketplace.plugin.runpod.prompt.runningPods": "Toon mijn draaiende pods en hun GPU-typen.",
  "marketplace.plugin.runpod.prompt.volumes": "Welke netwerkvolumes heb ik, en in welke datacenters?",
  "marketplace.plugin.runpod.prompt.templates": "Toon de sjablonen die ik heb gemaakt.",
  "marketplace.plugin.runway.tagline": "AI-generatie van afbeeldingen en video",
  "marketplace.plugin.runway.description":
    "Met Runway genereren agents afbeeldingen en video's met Runway-modellen in het account van de ingelogde gebruiker. Elke generatie gebruikt accounttegoed.",
  "marketplace.plugin.runway.app": "Afbeeldingen en video's genereren, via de MCP-server van Runway met browserlogin.",
  "marketplace.plugin.runway.prompt.productImage":
    "Genereer een vierkante productafbeelding van een keramische mok op een houten tafel.",
  "marketplace.plugin.runway.prompt.shortVideo": "Maak een video van 5 seconden van een papieren bootje in de regen.",
  "marketplace.plugin.runway.prompt.imageToVideo":
    "Maak van deze afbeelding een korte video met een langzame camerabeweging.",
  "marketplace.plugin.ryze.tagline": "Analyse van advertentiecampagnes",
  "marketplace.plugin.ryze.description":
    "Met Ryze AI lezen en analyseren agents de prestaties van Google Ads- en Meta Ads-campagnes in de advertentieaccounts die de ingelogde gebruiker met Ryze AI verbindt.",
  "marketplace.plugin.ryze.app": "Analyse van Google Ads en Meta Ads, via de MCP-server van Ryze AI met browserlogin.",
  "marketplace.plugin.ryze.prompt.costPerConversion":
    "Welke Google Ads-campagnes hadden vorige week de hoogste kosten per conversie?",
  "marketplace.plugin.ryze.prompt.metaRoas": "Vergelijk de Meta Ads-uitgaven en ROAS van de afgelopen 30 dagen.",
  "marketplace.plugin.ryze.prompt.lowPerformers": "Welke advertentiesets presteren zo slecht dat ik ze moet nakijken?",
  "marketplace.plugin.salesloft.tagline": "Salespipeline en cadences",
  "marketplace.plugin.salesloft.description":
    "Met Salesloft lezen agents personen, accounts, cadences, gesprekken en deals in de Salesloft-workspace van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Salesloft-account.",
  "marketplace.plugin.salesloft.app":
    "Personen, accounts, cadences, gesprekken en deals, via de MCP-server van Salesloft met browserlogin.",
  "marketplace.plugin.salesloft.prompt.staleDeals": "Welke van mijn deals hadden twee weken geen activiteit?",
  "marketplace.plugin.salesloft.prompt.callSummary": "Vat mijn laatste gesprek met het Acme-account samen.",
  "marketplace.plugin.salesloft.prompt.replies": "Welke personen in mijn cadences hebben deze week gereageerd?",
  "marketplace.plugin.sanity.tagline": "Contentqueries en documenten",
  "marketplace.plugin.sanity.description":
    "Met Sanity draaien agents GROQ-queries, lezen en bewerken ze documenten en doorzoeken ze de Sanity-docs in de projecten van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Sanity-account.",
  "marketplace.plugin.sanity.app":
    "GROQ-queries, documenten en zoeken in docs, via de MCP-server van Sanity met browserlogin.",
  "marketplace.plugin.sanity.prompt.recentPosts":
    "Toon de blogberichten die deze maand zijn gepubliceerd in mijn productiedataset.",
  "marketplace.plugin.sanity.prompt.groq": "Schrijf een GROQ-query voor alle producten zonder afbeelding.",
  "marketplace.plugin.sanity.prompt.draftDoc":
    'Schrijf een concept voor een nieuw artikeldocument met de titel "Spring release notes".',
  "marketplace.plugin.scrapecreators.tagline": "Openbare social-mediadata",
  "marketplace.plugin.scrapecreators.description":
    "Met Scrape Creators lezen agents openbare profielen, berichten en reacties van socialmediaplatforms zoals TikTok, Instagram en YouTube. Bij het inloggen voert de gebruiker in de browser een Scrape Creators API-sleutel in, en elk verzoek gebruikt accounttegoed.",
  "marketplace.plugin.scrapecreators.app":
    "Openbare social-mediaprofielen en berichten, via de MCP-server van Scrape Creators met browserlogin.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts":
    "Haal de laatste 10 berichten van het Instagram-account @nasa op.",
  "marketplace.plugin.scrapecreators.prompt.followers": "Vergelijk het aantal TikTok-volgers van @nike en @adidas.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos":
    "Vat de nieuwste video's op het YouTube-kanaal van MKBHD samen.",
  "marketplace.plugin.searchatlas.tagline": "SEO-, content- en advertentiedata",
  "marketplace.plugin.searchatlas.description":
    "Met Search Atlas lezen agents SEO-, site-audit-, content- en PPC-data in het Search Atlas-account van de ingelogde gebruiker.",
  "marketplace.plugin.searchatlas.app":
    "SEO-, site-audit-, content- en PPC-data, via de MCP-server van Search Atlas met browserlogin.",
  "marketplace.plugin.searchatlas.prompt.lostRank": "Welke zoekwoorden voor mijn site zijn deze week in rang gedaald?",
  "marketplace.plugin.searchatlas.prompt.audit": "Vat de belangrijkste problemen uit mijn laatste site-audit samen.",
  "marketplace.plugin.searchatlas.prompt.outline":
    "Schrijf een concept voor de opzet van een blogbericht over lokale SEO.",
  "marketplace.plugin.semrush.tagline": "SEO- en verkeersdata",
  "marketplace.plugin.semrush.description":
    "Met Semrush lezen agents data over zoekwoorden, domeinen, backlinks en verkeer met het Semrush-account van de ingelogde gebruiker. Verzoeken gebruiken de API-eenheden van dat account.",
  "marketplace.plugin.semrush.app":
    "Data over zoekwoorden, domeinen, backlinks en verkeer, via de MCP-server van Semrush met browserlogin.",
  "marketplace.plugin.semrush.prompt.competitors":
    "Welke domeinen concurreren met notion.so in organische zoekresultaten?",
  "marketplace.plugin.semrush.prompt.longTail": "Zoek longtailzoekwoorden over hardloopschoenen met lage moeilijkheid.",
  "marketplace.plugin.semrush.prompt.backlinks": "Vergelijk de backlinkprofielen van asana.com en monday.com.",
  "marketplace.plugin.seranking.tagline": "SEO-data en site-audits",
  "marketplace.plugin.seranking.description":
    "Met SE Ranking lezen agents data over zoekwoorden, backlinks, concurrenten en site-audits met het SE Ranking-account van de ingelogde gebruiker.",
  "marketplace.plugin.seranking.app":
    "Data over zoekwoorden, backlinks, concurrenten en audits, via de MCP-server van SE Ranking met browserlogin.",
  "marketplace.plugin.seranking.prompt.rankings": "Hoe bewogen mijn gevolgde zoekwoorden deze week?",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "Op welke zoekwoorden scoort mijn grootste concurrent wel en ik niet?",
  "marketplace.plugin.seranking.prompt.auditErrors": "Toon de ernstigste fouten uit mijn laatste site-audit.",
  "marketplace.plugin.servicem8.tagline": "Opdrachten voor buitendienst",
  "marketplace.plugin.servicem8.description":
    "Met ServiceM8 zoeken en wijzigen agents opdrachten, klanten, offertes en planningen in het ServiceM8-account van de ingelogde gebruiker.",
  "marketplace.plugin.servicem8.app":
    "Opdrachten, klanten, offertes en planning, via de MCP-server van ServiceM8 met browserlogin.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "Welke opdrachten staan morgen gepland?",
  "marketplace.plugin.servicem8.prompt.openQuotes":
    "Toon de offertes die deze maand zijn verstuurd en nog niet zijn geaccepteerd.",
  "marketplace.plugin.servicem8.prompt.jobNote":
    "Schrijf een concept voor een opdrachtnotitie voor de loodgietersreparatie op King Street 12.",
  "marketplace.plugin.smartlead.tagline": "Koude e-mailcampagnes",
  "marketplace.plugin.smartlead.description":
    "Met Smartlead lezen en beheren agents e-mailcampagnes, leads en verzendaccounts, en controleren ze campagnestatistieken en bezorgbaarheid, in het Smartlead-account van de ingelogde gebruiker.",
  "marketplace.plugin.smartlead.app":
    "Campagnes, leads en bezorgbaarheid, via de MCP-server van Smartlead met browserlogin.",
  "marketplace.plugin.smartlead.prompt.replyRates": "Welke campagnes hadden vorige week het hoogste reactiepercentage?",
  "marketplace.plugin.smartlead.prompt.warmup": "Welke van mijn e-mailaccounts hebben problemen met opwarmen?",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "Schrijf een concept voor een opvolgreeks van drie stappen voor een nieuwe campagne, maar start die niet.",
  "marketplace.plugin.snaptrade.tagline": "Portfoliodata van brokers",
  "marketplace.plugin.snaptrade.description":
    "Met SnapTrade lezen agents saldo's, posities, orders en rekeningactiviteit van de brokerrekeningen die de ingelogde gebruiker met SnapTrade verbindt. Deze server is alleen-lezen en kan geen transacties plaatsen.",
  "marketplace.plugin.snaptrade.app":
    "Saldo's, posities, orders en activiteit, via de MCP-server van SnapTrade met browserlogin.",
  "marketplace.plugin.snaptrade.prompt.positions": "Vat mijn posities op al mijn verbonden brokerrekeningen samen.",
  "marketplace.plugin.snaptrade.prompt.balances": "Hoeveel geld staat er op elk van mijn brokerrekeningen?",
  "marketplace.plugin.snaptrade.prompt.activity": "Welke dividenden heb ik vorige maand ontvangen?",
  "marketplace.plugin.sonarqube.tagline": "Codekwaliteit en beveiligingsproblemen",
  "marketplace.plugin.sonarqube.description":
    "Met SonarQube Cloud lezen agents problemen, beveiligingshotspots, de status van de quality gate en metrics voor projecten in de organisaties van de ingelogde gebruiker. Dit adres is voor de EU-regio van SonarQube Cloud.",
  "marketplace.plugin.sonarqube.app":
    "Problemen, beveiligingshotspots en quality gates, via de MCP-server van SonarQube Cloud met browserlogin.",
  "marketplace.plugin.sonarqube.prompt.qualityGate": "Is de quality gate op de main-branch van mijn project geslaagd?",
  "marketplace.plugin.sonarqube.prompt.criticalIssues": "Toon de kritieke problemen in mijn project die nog openstaan.",
  "marketplace.plugin.sonarqube.prompt.hotspot":
    "Leg de nieuwste beveiligingshotspot in mijn project uit en stel een oplossing voor.",
  "marketplace.plugin.spacefast.tagline": "Pagina's publiceren als Spaces",
  "marketplace.plugin.spacefast.description":
    "Met Spacefast publiceren agents websites, rapporten en dashboards als Spaces, en tonen en wijzigen ze de Spaces van de ingelogde gebruiker.",
  "marketplace.plugin.spacefast.app":
    "Spaces publiceren en bijwerken, via de MCP-server van Spacefast met browserlogin.",
  "marketplace.plugin.spacefast.prompt.publishReport": "Publiceer dit rapport als Space.",
  "marketplace.plugin.spacefast.prompt.listSpaces": "Toon mijn Spaces en wanneer elk voor het laatst is bijgewerkt.",
  "marketplace.plugin.spacefast.prompt.bakerySite":
    "Maak een eenpagina-website voor mijn bakkerij en publiceer die als Space.",
  "marketplace.plugin.speko.tagline": "AI-spraakagents",
  "marketplace.plugin.speko.description":
    "Met Speko bouwen en beheren agents AI-spraakagents, en lezen ze hun gesprekken, sessies, kennisbanken en evaluaties, in het Speko-account van de ingelogde gebruiker.",
  "marketplace.plugin.speko.app":
    "Spraakagents, gesprekken en kennisbanken, via de MCP-server van Speko met browserlogin.",
  "marketplace.plugin.speko.prompt.listAgents": "Toon mijn spraakagents en hun telefoonnummers.",
  "marketplace.plugin.speko.prompt.todayCalls":
    "Vat de gesprekken samen die mijn supportagent vandaag heeft afgehandeld.",
  "marketplace.plugin.speko.prompt.draftPrompt":
    "Schrijf een concept voor een systeemprompt voor een spraakagent die afspraken bij de tandarts boekt.",
  "marketplace.plugin.square.tagline": "Betalingen, bestellingen en catalogus",
  "marketplace.plugin.square.description":
    "Met Square lezen en beheren agents betalingen, bestellingen, catalogusitems, klanten en voorraad in het Square-account van de ingelogde verkoper.",
  "marketplace.plugin.square.app":
    "Betalingen, bestellingen, catalogus en klanten, via de MCP-server van Square met browserlogin.",
  "marketplace.plugin.square.prompt.sales": "Wat was mijn totale omzet gisteren?",
  "marketplace.plugin.square.prompt.lowStock": "Welke catalogusitems hebben weinig voorraad?",
  "marketplace.plugin.square.prompt.regulars": "Welke klanten kwamen deze maand meer dan vijf keer langs?",
  "marketplace.plugin.statsig.tagline": "Feature gates en experimenten",
  "marketplace.plugin.statsig.description":
    "Met Statsig zoeken agents feature gates, dynamische configs, experimenten en metrics op in een Statsig-project, en schrijven ze conceptwijzigingen waarop de reviewregels van het project nog steeds van toepassing zijn. Elke gebruiker logt via de browser in op een eigen Statsig-account.",
  "marketplace.plugin.statsig.app":
    "Feature gates, experimenten en metrics opzoeken en bewerken, via de MCP-server van Statsig met browserlogin.",
  "marketplace.plugin.statsig.prompt.staleGates":
    "Welke feature gates zijn al meer dan een maand volledig uitgerold en kunnen worden opgeruimd?",
  "marketplace.plugin.statsig.prompt.experimentResults":
    "Vat de resultaten van het checkoutexperiment tot nu toe samen.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "Schrijf een concept voor een nieuwe feature gate voor de bètazoekpagina die alleen interne gebruikers target.",
  "marketplace.plugin.sunsama.tagline": "Dagplanning en taken",
  "marketplace.plugin.sunsama.description":
    "Met Sunsama lezen agents het dagplan, maken en wijzigen ze taken en subtaken en ordenen ze die in kanalen. Elke gebruiker logt via de browser in op een eigen Sunsama-account.",
  "marketplace.plugin.sunsama.app":
    "Beheer van dagplan, taken en subtaken, via de MCP-server van Sunsama met browserlogin.",
  "marketplace.plugin.sunsama.prompt.today": "Wat staat er vandaag op mijn planning, en hoeveel tijd is ingepland?",
  "marketplace.plugin.sunsama.prompt.backlog": "Welke taken in mijn backlog hebben geen tijdsschatting?",
  "marketplace.plugin.sunsama.prompt.addTask":
    "Voeg een taak voor morgen toe om het kwartaalbudget te beoordelen, met een schatting van 30 minuten.",
  "marketplace.plugin.superhuman.tagline": "E-mail en agenda",
  "marketplace.plugin.superhuman.description":
    "Met Superhuman Mail doorzoeken agents de inbox, lezen ze threads, schrijven ze conceptantwoorden en zoeken ze agenda-afspraken op in het ingelogde Superhuman-account. Concepten verschijnen in Superhuman Mail zodat de gebruiker ze kan nakijken.",
  "marketplace.plugin.superhuman.app":
    "Inbox doorzoeken, threads lezen, conceptantwoorden en agenda opzoeken, via de MCP-server van Superhuman met browserlogin.",
  "marketplace.plugin.superhuman.prompt.inboxSummary":
    "Vat de ongelezen e-mails van vanochtend samen die een antwoord nodig hebben.",
  "marketplace.plugin.superhuman.prompt.findThread":
    "Zoek de laatste thread met het designbureau over de lanceringsdatum.",
  "marketplace.plugin.superhuman.prompt.draftReply":
    "Schrijf een conceptantwoord aan Anna waarin je een afspraak op donderdagmiddag voorstelt.",
  "marketplace.plugin.superme.tagline": "Advies van ervaren mensen",
  "marketplace.plugin.superme.description":
    "Met SuperMe stellen agents vragen aan AI-profielen die professionals trainen op hun eigen teksten en werk, en krijgen ze antwoorden gebaseerd op hun ervaring. Elke gebruiker logt via de browser in op een eigen SuperMe-account.",
  "marketplace.plugin.superme.app":
    "Vragen aan AI-profielen van experts, via de MCP-server van SuperMe met browserlogin.",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "Vraag aan mensen die B2B-startups hebben geleid hoe ze hun eerste prijzen bepaalden.",
  "marketplace.plugin.superme.prompt.hiring":
    "Wat zeggen ervaren engineeringmanagers over het aannemen van de eerste platformengineer?",
  "marketplace.plugin.superme.prompt.fundraise":
    "Zoek mensen die een seedronde hebben opgehaald en vat hun advies over updates aan investeerders samen.",
  "marketplace.plugin.supermemory.tagline": "Geheugen over gesprekken heen",
  "marketplace.plugin.supermemory.description":
    "Met Supermemory slaan agents feiten en voorkeuren op en roepen ze die later op in andere gesprekken en tools. Elke gebruiker logt via de browser in op een eigen Supermemory-account.",
  "marketplace.plugin.supermemory.app":
    "Geheugen opslaan en oproepen, via de MCP-server van Supermemory met browserlogin.",
  "marketplace.plugin.supermemory.prompt.recall": "Wat weet je nog over mijn voorkeuren voor code reviews?",
  "marketplace.plugin.supermemory.prompt.save":
    "Onthoud dat de stagingdatabase volgende week naar de nieuwe regio verhuist.",
  "marketplace.plugin.supermemory.prompt.project": "Wat hebben we vorige maand besloten over het onboardingproject?",
  "marketplace.plugin.svelte.tagline": "Docs voor Svelte en SvelteKit",
  "marketplace.plugin.svelte.description":
    "Svelte geeft agents de actuele documentatie van Svelte 5 en SvelteKit, controleert Svelte-componenten op problemen en maakt Playground-links. Er is geen account en geen sleutel nodig.",
  "marketplace.plugin.svelte.app":
    "Svelte-documentatie, componentcontroles en Playground-links, via de Svelte MCP-server zonder login.",
  "marketplace.plugin.svelte.prompt.runes": "Hoe migreer ik dit component van stores naar runes?",
  "marketplace.plugin.svelte.prompt.autofix": "Controleer dit Svelte-component op problemen en stel oplossingen voor.",
  "marketplace.plugin.svelte.prompt.load": "Hoe laad ik data op de server in een SvelteKit-pagina?",
  "marketplace.plugin.syncro.tagline": "MSP-tickets en assets",
  "marketplace.plugin.syncro.description":
    "Met Syncro lezen en wijzigen agents tickets, klanten, assets en facturen in het Syncro PSA- en RMM-account. Elke gebruiker logt via de browser in op een eigen Syncro-account.",
  "marketplace.plugin.syncro.app":
    "Toegang tot tickets, klanten, assets en facturen, via de MCP-server van Syncro met browserlogin.",
  "marketplace.plugin.syncro.prompt.openTickets": "Welke openstaande tickets zijn al drie dagen niet bijgewerkt?",
  "marketplace.plugin.syncro.prompt.customerAssets": "Toon de assets van de klant Acme Dental en hun laatste check-in.",
  "marketplace.plugin.syncro.prompt.ticketNote":
    "Schrijf een concept voor een notitie bij het printerticket die de tot nu toe genomen stappen samenvat.",
  "marketplace.plugin.tableau.tagline": "Analyse in Tableau Cloud",
  "marketplace.plugin.tableau.description":
    "Met Tableau zoeken agents gepubliceerde databronnen, bevragen ze die en lezen ze werkmappen, views en Pulse-metrics in Tableau Cloud met de rechten van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Tableau Cloud-site.",
  "marketplace.plugin.tableau.app":
    "Databronnen bevragen, werkmappen en views opzoeken en Pulse-metrics, via de MCP-server van Tableau met browserlogin.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "Welke regio had vorig kwartaal de hoogste omzet in de databron Superstore?",
  "marketplace.plugin.tableau.prompt.findDashboard":
    "Zoek de dashboards over klantverloop en vertel me wie eigenaar is.",
  "marketplace.plugin.tableau.prompt.metricTrend":
    "Hoe veranderde de metric voor wekelijks actieve gebruikers de afgelopen maand?",
  "marketplace.plugin.tavily.tagline": "Zoeken op het web voor agents",
  "marketplace.plugin.tavily.description":
    "Met Tavily zoeken agents op het web, halen ze de inhoud van pagina's eruit en crawlen of mappen ze een site. Elke gebruiker logt via de browser in op een eigen Tavily-account, en zoekopdrachten gebruiken het tegoed van dat account.",
  "marketplace.plugin.tavily.app":
    "Zoeken op het web, pagina-extractie en sites crawlen, via de MCP-server van Tavily met browserlogin.",
  "marketplace.plugin.tavily.prompt.news":
    "Zoek het nieuws van deze week over EU-regelgeving voor AI en vat het samen met bronnen.",
  "marketplace.plugin.tavily.prompt.extract": "Haal de prijstabel van de prijspagina van de leverancier eruit.",
  "marketplace.plugin.tavily.prompt.siteMap":
    "Maak een kaart van de documentatiesite en toon de pagina's over authenticatie.",
  "marketplace.plugin.tessie.tagline": "Data van Tesla-voertuigen",
  "marketplace.plugin.tessie.description":
    "Met Tessie lezen agents de status van de Tesla-voertuigen van de gebruiker, zoals accu, laden, locatie en ritgeschiedenis, en sturen ze voertuigcommando's die het account toestaat. Elke gebruiker verbindt met een toegangstoken uit het eigen Tessie-account. Met het token zijn de voertuigen te bedienen, dus geef het alleen aan agents die je vertrouwt.",
  "marketplace.plugin.tessie.app":
    "Voertuigstatus, ritgeschiedenis en voertuigcommando's, via de MCP-server van Tessie met een toegangstoken.",
  "marketplace.plugin.tessie.prompt.battery": "Wat zijn het accuniveau en de actieradius van mijn auto nu?",
  "marketplace.plugin.tessie.prompt.drives": "Vat mijn ritten van vorige week samen, met afstand en gebruikte energie.",
  "marketplace.plugin.tessie.prompt.charging": "Hoeveel heb ik deze maand thuis geladen?",
  "marketplace.plugin.tinyfish.tagline": "Zoeken en browsen op het web",
  "marketplace.plugin.tinyfish.description":
    "Met TinyFish zoeken agents op het web, halen ze pagina's op en draaien ze browseragents die door sites navigeren en data eruit halen. Elke gebruiker logt via de browser in op een eigen TinyFish-account, en browser- en agentruns gebruiken het tegoed van dat account.",
  "marketplace.plugin.tinyfish.app":
    "Zoeken op het web, pagina's ophalen en browseragents, via de MCP-server van TinyFish met browserlogin.",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "Vergelijk de vermelde prijzen van dit laptopmodel op drie webwinkels.",
  "marketplace.plugin.tinyfish.prompt.extractList":
    "Verzamel de namen en data van de komende evenementen van deze conferentiesite.",
  "marketplace.plugin.tinyfish.prompt.search": "Zoek recente reviews van zit-sta-bureaus en vat ze samen.",
  "marketplace.plugin.tradingview.tagline": "Marktdata en analyses",
  "marketplace.plugin.tradingview.description":
    "Met TradingView lezen agents marktdata en analyses voor symbolen, zoals koersen en technische indicatoren, met het ingelogde TradingView-account. Het plaatst geen transacties.",
  "marketplace.plugin.tradingview.app":
    "Marktdata en technische analyse, via de MCP-server van TradingView met browserlogin.",
  "marketplace.plugin.tradingview.prompt.symbolOverview":
    "Geef me een overzicht van de koersontwikkeling van AAPL over de afgelopen maand.",
  "marketplace.plugin.tradingview.prompt.indicators":
    "Wat laten de RSI en voortschrijdende gemiddelden zien voor BTCUSD op de daggrafiek?",
  "marketplace.plugin.tradingview.prompt.compare":
    "Vergelijk de prestaties sinds begin dit jaar van de S&P 500 en de Nasdaq 100.",
  "marketplace.plugin.transcriptapi.tagline": "YouTube-transcripties",
  "marketplace.plugin.transcriptapi.description":
    "Met TranscriptAPI halen agents de transcripties van YouTube-video's op en zoeken ze YouTube-video's en -kanalen. Elke gebruiker logt via de browser in op een eigen TranscriptAPI-account, en verzoeken gebruiken het tegoed van dat account.",
  "marketplace.plugin.transcriptapi.app":
    "YouTube-transcripties en video's zoeken, via de MCP-server van TranscriptAPI met browserlogin.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "Haal de transcriptie van deze YouTube-video op en vat de hoofdpunten samen.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "Zoek wat de spreker in deze lezing over prijzen zegt, met tijdstempels.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos":
    "Toon de nieuwste video's van dit kanaal en hun onderwerpen.",
  "marketplace.plugin.truthifi.tagline": "Inzichten in beleggingsrekeningen",
  "marketplace.plugin.truthifi.description":
    "Met Truthifi lezen agents de gekoppelde beleggingsrekeningen, bezittingen, kosten en prestaties van de gebruiker. De toegang is alleen-lezen, en elke gebruiker logt via de browser in op een eigen Truthifi-account.",
  "marketplace.plugin.truthifi.app":
    "Alleen-lezen data van beleggingsrekeningen, via de MCP-server van Truthifi met browserlogin.",
  "marketplace.plugin.truthifi.prompt.allocation": "Wat is mijn huidige vermogensverdeling over alle rekeningen?",
  "marketplace.plugin.truthifi.prompt.fees": "Welke van mijn fondsen hebben de hoogste kosten?",
  "marketplace.plugin.truthifi.prompt.performance": "Hoe presteerde mijn portfolio dit jaar vergeleken met vorig jaar?",
  "marketplace.plugin.turso.tagline": "Turso Cloud-databases",
  "marketplace.plugin.turso.description":
    "Met Turso tonen en beheren agents databases in een Turso Cloud-account en draaien ze SQL erop. Elke gebruiker logt via de browser in op een eigen Turso-account.",
  "marketplace.plugin.turso.app": "Databasebeheer en SQL-queries, via de MCP-server van Turso met browserlogin.",
  "marketplace.plugin.turso.prompt.listDbs": "Toon mijn Turso-databases en de regio's waarin ze draaien.",
  "marketplace.plugin.turso.prompt.schema": "Toon het schema van de tabellen in de app-database.",
  "marketplace.plugin.turso.prompt.query":
    "Hoeveel gebruikers hebben zich de afgelopen zeven dagen aangemeld, uit de users-tabel?",
  "marketplace.plugin.twilioDocs.tagline": "Twilio API-documentatie",
  "marketplace.plugin.twilioDocs.description":
    "Met Twilio Docs doorzoeken agents de Twilio-documentatie en lezen ze volledige parameterschema's voor Twilio API-bewerkingen, zoals Messaging, Voice en Verify. Er is geen account en geen sleutel nodig.",
  "marketplace.plugin.twilioDocs.app":
    "Twilio-documentatie en API-schema's opzoeken, via de Twilio MCP-server zonder login.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "Welke parameters heeft de Twilio API nodig om een sms te versturen met een statuscallback?",
  "marketplace.plugin.twilioDocs.prompt.verify":
    "Hoe start en controleer ik een telefoonverificatie met Twilio Verify?",
  "marketplace.plugin.twilioDocs.prompt.a2p": "Wat moet ik registreren voor A2P 10DLC-berichten in de VS?",
  "marketplace.plugin.typeform.tagline": "Formulieren en reacties",
  "marketplace.plugin.typeform.description":
    "Met Typeform maken en bewerken agents formulieren, en lezen en analyseren ze reacties op formulieren in het ingelogde account. Elke gebruiker logt via de browser in op een eigen Typeform-account.",
  "marketplace.plugin.typeform.app":
    "Formulieren maken en reacties analyseren, via de MCP-server van Typeform met browserlogin.",
  "marketplace.plugin.typeform.prompt.summarizeResponses":
    "Vat de reacties op het klantfeedbackformulier van deze maand samen.",
  "marketplace.plugin.typeform.prompt.draftForm":
    "Schrijf een concept voor een aanmeldformulier voor een evenement met vijf vragen.",
  "marketplace.plugin.typeform.prompt.lowScores": "Welke respondenten gaven een score lager dan 6, en wat zeiden ze?",
  "marketplace.plugin.typefully.tagline": "Concepten voor socialmediaberichten",
  "marketplace.plugin.typefully.description":
    "Met Typefully schrijven en bewerken agents concepten, beheren ze de plaatsingswachtrij en plannen ze berichten in voor de socialmedia-accounts van de ingelogde gebruiker. Elke gebruiker logt via de browser in op een eigen Typefully-account.",
  "marketplace.plugin.typefully.app":
    "Concepten schrijven, wachtrijbeheer en inplannen, via de MCP-server van Typefully met browserlogin.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "Schrijf een concept voor een thread over wat we deze week hebben opgeleverd, op basis van deze release notes.",
  "marketplace.plugin.typefully.prompt.queue": "Welke berichten staan de komende zeven dagen in mijn wachtrij?",
  "marketplace.plugin.typefully.prompt.rewrite": "Herschrijf mijn nieuwste concept korter en duidelijker.",
  "marketplace.plugin.ubersuggest.tagline": "SEO-zoekwoordonderzoek",
  "marketplace.plugin.ubersuggest.description":
    "Met Ubersuggest lezen agents zoekwoordideeën, zoekvolume, domeinverkeer, backlinks en site-auditdata. De toegang is alleen-lezen, en elke gebruiker logt via de browser in op een eigen Ubersuggest-account.",
  "marketplace.plugin.ubersuggest.app":
    "Data over zoekwoorden, verkeer, backlinks en site-audits, via de MCP-server van NP Digital met browserlogin.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "Zoek zoekwoordideeën voor software voor projectbeheer met hun zoekvolume.",
  "marketplace.plugin.ubersuggest.prompt.competitor":
    "Wat zijn de topagina's van het domein van een concurrent op basis van geschat verkeer?",
  "marketplace.plugin.ubersuggest.prompt.backlinks":
    "Vat de backlinks van mijn site en de sterkste verwijzende domeinen samen.",
  "marketplace.plugin.upwork.tagline": "Freelanceklussen en talent",
  "marketplace.plugin.upwork.description":
    "Met Upwork zoeken agents klussen en freelancers, schrijven ze concepten voor vacatures en beoordelen ze voorstellen en contracten in het ingelogde Upwork-account. Elke gebruiker logt via de browser in op een eigen Upwork-account.",
  "marketplace.plugin.upwork.app":
    "Klussen en talent zoeken, conceptvacatures en voorstellen beoordelen, via de MCP-server van Upwork met browserlogin.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "Zoek freelance React-ontwikkelaars met sterke reviews en een tarief onder $80 per uur.",
  "marketplace.plugin.upwork.prompt.draftJob":
    "Schrijf een concept voor een vacature voor een logo-ontwerpproject van twee weken.",
  "marketplace.plugin.upwork.prompt.proposals":
    "Vat de voorstellen op mijn klus voor gegevensinvoer samen en rangschik ze.",
  "marketplace.plugin.videogen.tagline": "AI-videocreatie",
  "marketplace.plugin.videogen.description":
    "Met VideoGen maken agents video's, afbeeldingen, voice-overs en muziek op basis van een script of prompt in het ingelogde VideoGen-account. Elke gebruiker logt via de browser in op een eigen VideoGen-account.",
  "marketplace.plugin.videogen.app":
    "Video's, afbeeldingen en voice-overs genereren, via de MCP-server van VideoGen met browserlogin.",
  "marketplace.plugin.videogen.prompt.explainer":
    "Maak een uitlegvideo van 60 seconden op basis van deze productbeschrijving.",
  "marketplace.plugin.videogen.prompt.voiceover":
    "Maak een voice-over voor dit script met een rustige, duidelijke stem.",
  "marketplace.plugin.videogen.prompt.socialClip":
    "Maak van deze blogpost een korte verticale video voor social media.",
  "marketplace.plugin.vidiq.tagline": "YouTube-onderzoek en analyse",
  "marketplace.plugin.vidiq.description":
    "Met vidIQ lezen agents statistieken van YouTube-kanalen en video's, zoekwoorddata en trends. De toegang is alleen-lezen, en elke gebruiker logt via de browser in op een eigen vidIQ-account.",
  "marketplace.plugin.vidiq.app":
    "Analyse van YouTube-kanalen en zoekwoordonderzoek, via de MCP-server van vidIQ met browserlogin.",
  "marketplace.plugin.vidiq.prompt.topVideos":
    "Welke van mijn video's kregen de afgelopen 90 dagen de meeste weergaven?",
  "marketplace.plugin.vidiq.prompt.keywords":
    "Zoek zoekwoordideeën voor een video over espresso thuis met hun concurrentie.",
  "marketplace.plugin.vidiq.prompt.competitors": "Vergelijk de groei van mijn kanaal met twee vergelijkbare kanalen.",
  "marketplace.plugin.webflow.tagline": "Sites en CMS-content",
  "marketplace.plugin.webflow.description":
    "Met Webflow lezen en wijzigen agents sites, pagina's en CMS-collecties in de Webflow-workspaces die de ingelogde gebruiker toestaat. Elke gebruiker logt via de browser in op een eigen Webflow-account.",
  "marketplace.plugin.webflow.app":
    "Beheer van sites, pagina's en CMS, via de MCP-server van Webflow met browserlogin.",
  "marketplace.plugin.webflow.prompt.cmsItems":
    "Toon de conceptitems in de blogcollectie en wanneer ze voor het laatst zijn bewerkt.",
  "marketplace.plugin.webflow.prompt.seoCheck": "Welke pagina's op mijn site hebben geen metabeschrijving?",
  "marketplace.plugin.webflow.prompt.draftPost": "Maak een conceptblogbericht in het CMS op basis van deze notities.",
  "marketplace.plugin.wellnessproject.tagline": "Fitness- en gezondheidsdata",
  "marketplace.plugin.wellnessproject.description":
    "Met Wellness Project lezen en loggen agents trainingen, voeding, slaap, lichaamsmetingen en data van wearables in het ingelogde account. Elke gebruiker logt via de browser in op een eigen Wellness Project-account.",
  "marketplace.plugin.wellnessproject.app":
    "Data over trainingen, voeding, slaap en wearables, via de MCP-server van Wellness Project met browserlogin.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek":
    "Vat mijn trainingsvolume van deze week samen vergeleken met vorige week.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "Hoe is mijn slaap de afgelopen maand veranderd?",
  "marketplace.plugin.wellnessproject.prompt.logWorkout":
    "Log de training van vandaag: 5 sets van 5 squats met 100 kg.",
  "marketplace.plugin.whop.tagline": "Digitale producten en lidmaatschappen",
  "marketplace.plugin.whop.description":
    "Met Whop lezen en wijzigen agents live data in het ingelogde Whop-account, zoals producten, lidmaatschappen en betalingen, en doorzoeken ze de Whop-ontwikkelaarsdocumentatie. Elke gebruiker logt via de browser in op een eigen Whop-account.",
  "marketplace.plugin.whop.app":
    "Live Whop-data en zoeken in documentatie, via de MCP-server van Whop met browserlogin.",
  "marketplace.plugin.whop.prompt.members": "Hoeveel actieve lidmaatschappen heeft elk van mijn producten?",
  "marketplace.plugin.whop.prompt.revenue": "Vat de betalingen van de afgelopen 30 dagen samen per product.",
  "marketplace.plugin.whop.prompt.apiDocs": "Hoe verifieer ik een Whop-webhook in mijn app? Kijk in de docs.",
  "marketplace.plugin.windsor.tagline": "Marketingdata uit veel bronnen",
  "marketplace.plugin.windsor.description":
    "Met Windsor.ai bevragen agents marketing- en analysedata uit de bronnen die met het Windsor.ai-account van de gebruiker zijn verbonden, zoals Google Ads, Meta Ads, GA4 en HubSpot. Elke gebruiker logt via de browser in op een eigen Windsor.ai-account.",
  "marketplace.plugin.windsor.app":
    "Queries op marketing- en analysedata, via de MCP-server van Windsor.ai met browserlogin.",
  "marketplace.plugin.windsor.prompt.adSpend":
    "Vergelijk de advertentie-uitgaven en conversies van Google Ads en Meta Ads van vorige maand.",
  "marketplace.plugin.windsor.prompt.campaigns":
    "Welke campagnes hadden dit kwartaal de hoogste kosten per acquisitie?",
  "marketplace.plugin.windsor.prompt.traffic": "Vat de GA4-sessies per kanaal van de afgelopen 30 dagen samen.",
  "marketplace.plugin.withings.tagline": "Gezondheidsmetingen",
  "marketplace.plugin.withings.description":
    "Met Withings lezen agents het gewicht, de lichaamssamenstelling, bloeddruk, slaap en activiteitsdata van de gebruiker, en loggen ze metingen nadat de gebruiker die goedkeurt. Een actief Withings+-lidmaatschap is nodig, en elke gebruiker logt via de browser in op een eigen Withings-account.",
  "marketplace.plugin.withings.app":
    "Gewicht, bloeddruk, slaap en activiteitsdata, via de MCP-server van Withings met browserlogin.",
  "marketplace.plugin.withings.prompt.weightTrend": "Hoe is mijn gewicht de afgelopen drie maanden veranderd?",
  "marketplace.plugin.withings.prompt.bloodPressure":
    "Vat mijn bloeddrukmetingen van de afgelopen maand samen voor mijn huisarts.",
  "marketplace.plugin.withings.prompt.sleepSteps": "Sliep ik beter op dagen dat ik meer dan 8.000 stappen zette?",
  "marketplace.plugin.wix.tagline": "Wix-sites en ontwikkelaarsdocs",
  "marketplace.plugin.wix.description":
    "Met Wix doorzoeken agents de Wix-ontwikkelaarsdocumentatie, tonen ze de sites in het ingelogde account en roepen ze Wix-API's aan op een gekozen site. Elke gebruiker logt via de browser in op een eigen Wix-account.",
  "marketplace.plugin.wix.app":
    "Zoeken in Wix-documentatie, sites opzoeken en site-API-aanroepen, via de MCP-server van Wix met browserlogin.",
  "marketplace.plugin.wix.prompt.listSites":
    "Toon de sites in mijn Wix-account en wanneer elk voor het laatst is gepubliceerd.",
  "marketplace.plugin.wix.prompt.apiDocs":
    "Hoe vraag ik winkelproducten op met de Wix REST API? Toon een voorbeeldrequest.",
  "marketplace.plugin.wix.prompt.bookings": "Welke Bookings-diensten biedt mijn site aan, en wat kost elk?",
  "marketplace.plugin.wordpress.tagline": "WordPress.com-sites en berichten",
  "marketplace.plugin.wordpress.description":
    "Met WordPress.com lezen agents berichten, pagina's, reacties en site-instellingen, en schrijven ze conceptcontent op de sites van het ingelogde account. Elke gebruiker logt via de browser in op een eigen WordPress.com-account en kiest volledige of alleen-lezen toegang.",
  "marketplace.plugin.wordpress.app":
    "Toegang tot sites, berichten en reacties, via de MCP-server van WordPress.com met browserlogin.",
  "marketplace.plugin.wordpress.prompt.recentPosts": "Toon mijn tien meest recente berichten en hun publicatiestatus.",
  "marketplace.plugin.wordpress.prompt.comments": "Welke reacties op mijn site wachten op moderatie?",
  "marketplace.plugin.wordpress.prompt.draftPost":
    "Schrijf een concept voor een bericht over onze openingstijden in de lente, maar publiceer het niet.",
  "marketplace.plugin.workable.tagline": "Wervingspijplijn en HR",
  "marketplace.plugin.workable.description":
    "Met Workable zoeken agents vacatures, kandidaten en pijplijnfasen op, en lezen ze medewerker- en verlofgegevens in het ingelogde account. De Workable-rechten van de ingelogde gebruiker bepalen wat de agent kan zien en doen.",
  "marketplace.plugin.workable.app":
    "Toegang tot vacatures, kandidaten en HR-gegevens, via de MCP-server van Workable met browserlogin.",
  "marketplace.plugin.workable.prompt.openJobs":
    "Toon onze openstaande vacatures en hoeveel kandidaten er in elke fase zitten.",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "Vat de kandidaten in de gespreksfase voor de vacature van backend engineer samen.",
  "marketplace.plugin.workable.prompt.timeOff": "Wie in het team heeft volgende week verlof?",
  "marketplace.plugin.workos.tagline": "Beheer van authenticatie en SSO",
  "marketplace.plugin.workos.description":
    "Met WorkOS beheren agents organisaties, gebruikers, SSO-koppelingen en directory's, en bekijken ze recente inlogactiviteit in de ingelogde WorkOS-workspace. De agent handelt met de eigen dashboardrol van de gebruiker en gebruikt standaard de sandboxomgeving.",
  "marketplace.plugin.workos.app":
    "Beheer van organisaties, gebruikers, SSO en directory's, via de MCP-server van WorkOS met browserlogin.",
  "marketplace.plugin.workos.prompt.draftSso": "Welke SSO-koppelingen zijn nog in concept, en voor welke organisaties?",
  "marketplace.plugin.workos.prompt.directorySync": "Welke directory's zijn de afgelopen week niet gesynchroniseerd?",
  "marketplace.plugin.workos.prompt.signInActivity": "Toon verdachte inlogpogingen van de afgelopen 24 uur.",
  "marketplace.plugin.wpvibe.tagline": "Beheer van zelfgehost WordPress",
  "marketplace.plugin.wpvibe.description":
    "Met WPVibe lezen en bewerken agents berichten, media, SEO-velden, WooCommerce-data en themabestanden op een zelfgehoste WordPress-site waarop de WPVibe-plug-in draait. Elke gebruiker logt via de browser in op het eigen WPVibe-account en autoriseert de eigen site.",
  "marketplace.plugin.wpvibe.app":
    "Toegang tot WordPress-content, media en winkel, via de MCP-server van WPVibe met browserlogin.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "Welke gepubliceerde berichten hebben geen metabeschrijving?",
  "marketplace.plugin.wpvibe.prompt.draftPage":
    "Schrijf een Over ons-pagina op basis van deze notities en sla die op als concept.",
  "marketplace.plugin.wpvibe.prompt.lowStock": "Toon WooCommerce-producten met minder dan vijf stuks op voorraad.",
  "marketplace.plugin.ynab.tagline": "Budget en uitgavenoverzicht",
  "marketplace.plugin.ynab.description":
    "Met YNAB lezen agents de budgetten, categorieën, rekeningen en transacties van het ingelogde account, zodat ze vragen over uitgaven en plannen kunnen beantwoorden. Elke gebruiker logt via de browser in op een eigen YNAB-account.",
  "marketplace.plugin.ynab.app":
    "Budgetten, categorieën en transacties opzoeken, via de MCP-server van YNAB met browserlogin.",
  "marketplace.plugin.ynab.prompt.overspent": "Bij welke categorieën heb ik deze maand te veel uitgegeven?",
  "marketplace.plugin.ynab.prompt.dining": "Hoeveel gaf ik in elk van de afgelopen drie maanden uit aan uit eten gaan?",
  "marketplace.plugin.ynab.prompt.uncategorized": "Toon de transacties van de afgelopen twee weken zonder categorie.",
  "marketplace.plugin.you.tagline": "Zoeken op het web en onderzoek",
  "marketplace.plugin.you.description":
    "Met You.com zoeken agents op het web, lezen ze pagina-inhoud en doen ze onderzoek in meerdere stappen met bronvermelding. Elke gebruiker logt via de browser in op een eigen You.com-account.",
  "marketplace.plugin.you.app":
    "Zoeken op het web, pagina-inhoud en onderzoek, via de MCP-server van You.com met browserlogin.",
  "marketplace.plugin.you.prompt.news": "Wat is er deze maand veranderd in de EU-regelgeving voor AI? Noem de bronnen.",
  "marketplace.plugin.you.prompt.compare":
    "Vergelijk de huidige prijzen van de drie grootste aanbieders van beheerde Postgres.",
  "marketplace.plugin.you.prompt.readPage": "Lees dit artikel en vat de belangrijkste beweringen samen.",
  "marketplace.plugin.zapier.tagline": "Acties in verbonden apps",
  "marketplace.plugin.zapier.description":
    "Met Zapier voeren agents acties uit in de apps die de ingelogde gebruiker in Zapier heeft verbonden, zoals een rij in een spreadsheet zoeken of een e-mail opstellen. Elke gebruiker logt via de browser in op een eigen Zapier-account en kiest de acties die de agent mag gebruiken.",
  "marketplace.plugin.zapier.app": "Acties in verbonden apps, via de MCP-server van Zapier met browserlogin.",
  "marketplace.plugin.zapier.prompt.listActions": "Welke Zapier-acties kun je nu voor me gebruiken?",
  "marketplace.plugin.zapier.prompt.findRow": "Zoek de rij voor bestelling 1042 in mijn spreadsheet met bestellingen.",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "Schrijf een conceptantwoord in Gmail op het laatste bericht van het designteam, maar verstuur het niet.",
  "marketplace.plugin.zoominfo.tagline": "B2B-bedrijfs- en contactdata",
  "marketplace.plugin.zoominfo.description":
    "Met ZoomInfo zoeken agents bedrijven en contacten op, verrijken ze accountrecords en vinden ze koopsignalen in ZoomInfo-data. Elke gebruiker logt via de browser in op een eigen ZoomInfo-account, en het abonnement en de rechten van het account beperken de data.",
  "marketplace.plugin.zoominfo.app":
    "Bedrijven en contacten zoeken en verrijken, via de MCP-server van ZoomInfo met browserlogin.",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Geef me een profiel van Acme Robotics: grootte, branche en recente financiering.",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "Zoek de IT-hoofden bij logistieke bedrijven in Polen met meer dan 500 medewerkers.",
  "marketplace.plugin.zoominfo.prompt.intent": "Welke accounts op mijn lijst tonen interesse in datawarehouse-tools?",
  "marketplace.plugin.figma.auth.desktopApp": "Figma-desktopapp",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients: maak een lees- of rootclient en kopieer het MCP-token.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey":
    "Open in CoinMarketCap API > Dashboard > API Keys en kopieer je sleutel.",
  "marketplace.plugin.hevy.hint.apiKey":
    "Open op hevy.com Settings > Developer en maak een API-sleutel. Hevy Pro is nodig.",
  "marketplace.plugin.highlevel.hint.token":
    "Open in je HighLevel-subaccount Settings > Private Integrations en maak een token.",
  "marketplace.plugin.highlevel.hint.locationId":
    "Open in je HighLevel-subaccount Settings > Business Profile en kopieer de Location ID.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "Open in HubSpot Development > Keys > Service keys, maak een sleutel met de CRM-scopes die je nodig hebt en kopieer die. Een toegangstoken van een private app werkt ook.",
  "marketplace.plugin.tessie.hint.accessToken": "Open in Tessie Settings > Developer en maak een toegangstoken.",
  "marketplace.auth.apiKey": "API-sleutel",
  "marketplace.auth.personalApiKey": "Persoonlijke API-sleutel",
  "marketplace.auth.createKey": "Sleutel maken",
  "marketplace.auth.mcpToken": "MCP-token",
  "marketplace.auth.getToken": "Token ophalen",
  "marketplace.auth.privateIntegrationToken": "Private Integration-token",
  "marketplace.auth.createToken": "Token maken",
  "marketplace.auth.locationId": "Location-ID",
  "marketplace.auth.serviceKey": "Servicesleutel",
  "marketplace.auth.accessToken": "Toegangstoken",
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
} as const satisfies PartialTranslation<typeof source>;
