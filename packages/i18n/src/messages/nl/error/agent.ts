import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.followUpsChange": "Kan de proactiviteit niet wijzigen. Controleer je toegang en probeer het opnieuw.",
  "error.agent.followUpsStale": "De proactiviteit is gewijzigd op een ander apparaat. Laad de gegevens opnieuw.",
  "error.agent.followUpsRead": "Kan de proactiviteit niet laden.",
  "error.agent.historyUnavailable":
    "De geschiedenis is niet beschikbaar voor dit verzoek. Lees de recente geschiedenis opnieuw, of gebruik channel_history voor werk in een kanaal.",
  "error.agent.historyArgumentsInvalid":
    "Onjuiste geschiedenisargumenten: {detail} Corrigeer de argumenten en probeer het opnieuw. openbot.tool_describe geeft het schema.",
  "error.agent.browserArgumentsInvalid":
    "Onjuiste browserargumenten voor {tool}: {detail} {hint}Corrigeer de argumenten en probeer het opnieuw. openbot.tool_describe geeft het schema.",
  "error.agent.browserArgumentsInvalidUser":
    "De agent gebruikte ongeldige browserargumenten. Hij corrigeert de aanroep en gaat verder.",
  "error.agent.browserArgumentsHintUrlWithoutTab":
    "Voor een nieuwe pagina roep open aan met alleen url. Voor een bestaand tabblad roep list_tabs aan, daarna navigate met tabId en url. ",
  "error.agent.toolRequestInvalid":
    "Ongeldige argumenten voor het zoeken naar tools. Gebruik het opgegeven schema en een oorspronkelijke, volledige toolnaam.",
  "error.agent.toolCallArgumentsNotObject":
    "De tool is niet uitgevoerd. In tool_call moet arguments een JSON-object zijn, geen tekst. Stuur de aanroep opnieuw met arguments als object.",
  "error.agent.toolCallDiscoveryTool":
    "De tool is niet uitgevoerd. tool_call kan openbot.tool_search en openbot.tool_describe niet uitvoeren. Roep ze direct aan met dezelfde argumenten.",
  "error.agent.toolCallEnvelopeKeys":
    "De tool is niet uitgevoerd. tool_call accepteert alleen name en arguments. Zet de argumenten van de tool in arguments, als object, en stuur de aanroep opnieuw.",
  "error.agent.toolCallMissingName":
    "De tool is niet uitgevoerd. De tool_call heeft geen name. Zet in name de gekwalificeerde naam die tool_search geeft, zoals openbot.history_read, en stuur de aanroep opnieuw.",
  "error.agent.toolCallUnknownTool":
    "De tool is niet uitgevoerd. tool_call heeft geen tool met deze naam gevonden. Gebruik de exacte gekwalificeerde naam die tool_search geeft, zoals openbot_browser.snapshot.",
  "error.agent.toolCallUnknownToolSuggest":
    "De tool is niet uitgevoerd. tool_call heeft geen tool met deze naam gevonden. De gekwalificeerde naam is mogelijk {name}. Als dat zo is, stuur de aanroep dan opnieuw met die naam.",
  "error.agent.toolCallNullValue":
    "De tool is niet uitgevoerd. {name} heeft bij {paths} een object of een lijst nodig, maar elk van deze lijstitems kwam aan als null. Stuur de aanroep opnieuw en geef elk van deze items als tekenreeks met de JSON ervan.",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe heeft geen OpenBot-tool met de naam {names} gevonden. Het beschrijft alleen de OpenBot- en browsertools die openbot.tool_search toont, geen MCP-tools.",
  "error.agent.toolDescribeDiscoveryNames":
    "Roep {names} rechtstreeks aan. tool_describe beschrijft de zoektools niet.",
  "error.agent.routineScheduleArgumentsInvalid":
    "De planning van de routine is ongeldig: {detail} Corrigeer de planning en probeer het opnieuw. openbot.tool_describe geeft het schema.",
  "error.agent.approvalWhileDeleting": "Je kunt geen toestemming geven terwijl de agent wordt verwijderd.",
  "error.agent.accessLocalOnly": "Toegang van de agent kun je alleen wijzigen op de computer waarop de agent draait.",
  "error.agent.duplicateCleanupFailed":
    "Dupliceren van de agent is mislukt en de onvolledige kopie kon niet worden verwijderd.",
  "error.agent.commitEffectsFailed": "De transactie is doorgevoerd, maar de opgeslagen effecten ervan zijn mislukt.",
  "error.agent.settingsLocalOnly":
    "Instellingen van de agent kun je alleen wijzigen op de computer waarop de agent draait.",
  "error.agent.skillsLocalOnly": "Vaardigheden kun je alleen wijzigen op de computer waarop de agent draait.",
  "error.agent.addLocalOnly": "Agents kun je alleen toevoegen op de computer waarop ze draaien.",
  "error.agent.joinedServerUpdate": "Een agent op een server waaraan je deelneemt, kun je hier niet bijwerken.",
  "error.agent.searchQueryRequired": "Een zoekopdracht is verplicht.",
  "error.agent.searchTimedOut": "Het zoeken duurde te lang. Gebruik specifiekere woorden en probeer het opnieuw.",
  "error.agent.searchBusy": "Er lopen nu te veel zoekopdrachten. Probeer het zo opnieuw.",
  "error.agent.messageTooLong": "Het bericht is te lang.",
  "error.agent.messageOrAttachmentRequired": "Een bericht of bijlage is verplicht.",
  "error.agent.promptAnswersTooLong": "De antwoorden op de prompt zijn te lang.",
  "error.agent.gone": "Deze agent bestaat niet meer.",
  "error.agent.instructionsTooLarge":
    "Het instructiebestand is te groot om hier te openen. Kort het in met een teksteditor.",
  "error.agent.instructionsOutside":
    "Het instructiebestand verwijst naar een plek buiten de werkruimte van de agent, dus OpenBot opent het niet.",
  "error.agent.instructionsReadFailed": "Kan het instructiebestand niet lezen.",
  "error.agent.instructionsSaveFailed": "Kan het instructiebestand niet opslaan.",
  "error.agent.profileGenerationBusy": "Er wordt al een profiel gemaakt. Probeer het zo opnieuw.",
  "error.agent.instructionsChanged":
    "De agent heeft het instructiebestand gewijzigd. Je laatste wijziging is niet opgeslagen. Breng deze opnieuw aan.",
  "error.agent.initialMessageRequired": "Een eerste bericht is verplicht.",
  "error.agent.initialMessageTooLong": "Het eerste bericht is te lang.",
  "error.agent.setupCleanupFailed":
    "Instellen van de agent is mislukt en de onvolledige agent kon niet worden verwijderd.",
  "error.agent.modelUnavailable": "Het gekozen model van de agent is niet beschikbaar.",
  "error.agent.modelProviderNotConnected":
    "Het gekozen model “{model}” van de agent is niet beschikbaar: {provider} is niet verbonden.",
  "error.agent.modelProviderFailed":
    "Het gekozen model “{model}” van de agent is niet beschikbaar. {provider} heeft een fout: {detail}",
  "error.agent.modelProviderFailedCheck":
    "Het gekozen model “{model}” van de agent is niet beschikbaar. Controleer {provider} in Serverinstellingen > Aanbieders en probeer het daarna opnieuw. Laatste fout: {detail}",
  "error.agent.modelProviderSignInRequired":
    "Het gekozen model “{model}” van de agent is niet beschikbaar: {provider} vraagt om aanmelding. Meld je aan bij {provider} en probeer het opnieuw.",
  "error.agent.modelProviderNotInstalled":
    "Het gekozen model “{model}” van de agent is niet beschikbaar: {provider} is niet geïnstalleerd.",
  "error.agent.modelProviderOutdated":
    "Het gekozen model “{model}” van de agent is niet beschikbaar: {provider} heeft een update nodig.",
  "error.agent.modelListEmpty":
    "Het gekozen model “{model}” van de agent is niet beschikbaar: {provider} gaf geen modellen. Laatste fout: {detail}",
  "error.agent.modelListEmptyNoError":
    "Het gekozen model “{model}” van de agent is niet beschikbaar: {provider} gaf geen modellen.",
  "error.agent.modelNotInProviderList":
    "Het gekozen model “{model}” van de agent is niet beschikbaar: {provider} biedt het niet aan.",
  "error.agent.modelVariantNotListed":
    "Het gekozen model “{model}” van de agent is niet beschikbaar: {provider} biedt het niet aan. Gebruik een van deze waarden die {provider} voor dit model aanbiedt: {models}.",
  "error.agent.modelProviderMismatch": "Het gekozen model hoort niet bij die aanbieder.",
  "error.agent.modelNotListed": "Model “{model}” is niet beschikbaar. Beschikbare modellen: {models}.",
  "error.agent.providerNotListed":
    "Er is nu geen model van {provider} beschikbaar. Roep list_models aan om de beschikbare modellen te zien.",
  "error.agent.providerNotReady": "{provider} kan nu niet werken: {reason} De gebruiker lost dit op in {settings}.",
  "error.agent.providerOff": "{provider} staat uit. De gebruiker zet het aan in {settings}.",
  "error.agent.creatorModelNotListed":
    "Je model ‘{model}’ staat nu niet in de modellijst, dus de nieuwe agent kan er niet mee starten. Probeer het over een paar seconden opnieuw, of zet provider en model op een model dat list_models toont.",
  "error.agent.reasoningEffortUnsupported":
    "Model “{model}” ondersteunt redeneerniveau “{effort}” niet. Ondersteunde niveaus: {efforts}.",
  "error.agent.reasoningEffortNotConfigurable":
    "Model “{model}” heeft geen instelling voor het redeneerniveau, dus je kunt het niveau niet wijzigen.",
  "error.agent.noStartingModelInSettings":
    "{provider} heeft geen model beschikbaar, en geen andere aanbieder waarbij je bent ingelogd heeft er een. Log in bij een aanbieder, of wijzig de standaardaanbieder in Serverinstellingen → Aanbieders.",
  "error.agent.noStartingModel":
    "{provider} heeft geen model beschikbaar, en geen andere aanbieder waarbij je bent ingelogd heeft er een. Log in bij een aanbieder, of wijzig de standaardaanbieder in Aanbieders en machtigingen.",
  "error.agent.waitBeforeProviderChange":
    "Wacht tot de actieve beurt en de wachtrij klaar zijn voordat je de aanbieder wijzigt.",
  "error.agent.waitForTasksBeforeProviderChange":
    "Er draaien taken van deze agent. Wacht tot ze klaar zijn, of stop ze, voordat je de aanbieder wijzigt.",
  "error.agent.waitBeforeClearContext":
    "Wacht tot de actieve beurt en de wachtrij klaar zijn voordat je een nieuwe chat start.",
  "error.agent.waitBeforeCompactContext":
    "Wacht tot de actieve beurt en de wachtrij klaar zijn voordat je de context comprimeert.",
  "error.agent.waitBeforeDeleteHistory":
    "Wacht tot de actieve beurt en de wachtrij klaar zijn voordat je de geschiedenis wist.",
  "error.agent.compactContextUnavailable": "Deze agent kan de context nu niet comprimeren.",
  "error.agent.unknown": "Onbekende agent: {id}",
  "error.agent.onlyUserWidensSettings":
    "Alleen de gebruiker kan een agent Volledige toegang geven of Computerbesturing aanzetten. Vraag de gebruiker om dit te wijzigen in de instellingen van de agent.",
  "error.agent.queuedMessageCreateFailed": "Kan het bericht in de wachtrij niet maken.",
  "error.agent.messageUnavailable": "Het bericht is niet meer beschikbaar.",
  "error.agent.hostLimit": "Een host kan maximaal {limit} agents hebben.",
  "error.agent.changedWhileDuplicating": "De agent is gewijzigd terwijl hij werd gedupliceerd. Probeer het opnieuw.",
  "error.agent.duplicatedAgentGone": "De gedupliceerde agent bestaat niet meer.",
  "error.agent.stateCorrupt":
    "De status van de agent is beschadigd of komt van een nieuwere versie van OpenBot; OpenBot overschrijft deze niet.",
  "error.agent.oldRoleField":
    "Opgeslagen agentprofielen gebruiken het oude rolveld; werk de gegevens bij voordat je OpenBot start.",
  "error.agent.duplicateIds": "De status van de agents bevat dubbele agent-id’s; OpenBot overschrijft deze niet.",
  "error.agent.copyNameFailed": "OpenBot kon geen unieke naam voor de kopie van de agent maken.",
  "error.agent.endpointRemoved":
    "Het endpoint dat deze agent gebruikte, is verwijderd. Kies een ander model voor de agent.",
  "error.agent.turnStalled":
    "{provider} reageerde niet meer, dus OpenBot heeft deze beurt beëindigd. Stuur het bericht opnieuw, of kies een ander model.",
  "error.agent.stepStalled":
    "De stap “{detail}” kwam lange tijd niet verder, dus OpenBot heeft deze beurt beëindigd. Stuur het bericht opnieuw.",
  "error.agent.promptCancelled":
    "{provider} heeft dit bericht geannuleerd voordat het begon. Stuur het bericht opnieuw.",
  "error.agent.toolLoopStopped":
    "{provider} herhaalde een mislukte stap vele keren, dus OpenBot heeft deze beurt gestopt. Stuur het bericht opnieuw of kies een ander model.",
  "error.agent.repeatedStepStopped":
    "{provider} herhaalde dezelfde stap vele keren, dus OpenBot heeft deze beurt gestopt. Stuur het bericht opnieuw of kies een ander model.",
  "error.agent.answerCutOff":
    "De agent stopte voordat het antwoord klaar was, dus het antwoord is niet volledig. Stuur het bericht opnieuw.",
  "error.agent.compactionConnectionLost":
    "De verbinding viel weg terwijl de agent zijn context comprimeerde, dus de taak is gestopt. Controleer je internetverbinding en stuur dan een bericht om verder te gaan.",
  "error.agent.compactionConnectionLostAddress":
    "De verbinding viel weg terwijl de agent zijn context comprimeerde, dus de taak is gestopt. Controleer je internetverbinding. Controleer ook of {variable} onder Variabelen in de instellingen van {provider} het API-adres van je modeldienst is (vaak eindigend op /v1). Stuur daarna een bericht.",
  "error.agent.compactionLoopStopped":
    "{provider} heeft de context steeds opnieuw gecomprimeerd, en elke keer bleef die te vol om door te gaan. Daarom heeft OpenBot deze beurt gestopt. Kies een model met een groter contextvenster. Als jij of de agent hebt gewijzigd wanneer {provider} comprimeert, maak die wijziging dan ongedaan.",
  "error.agent.compactionLoopFreshSession":
    "{provider} heeft de context steeds opnieuw gecomprimeerd, en elke keer bleef die te vol om door te gaan. Daarom heeft OpenBot deze beurt gestopt. Je volgende bericht start een nieuwe {provider}-sessie in deze chat. De agent kan details van zijn eerdere werk vergeten, dus herhaal wat belangrijk is.",
  "error.agent.compactionRepeatStopped":
    "{provider} moest deze chat in één beurt steeds opnieuw inkorten, omdat een bestand of een toolresultaat niet in het contextvenster van het model past. OpenBot heeft deze beurt gestopt. Vraag de agent een kleiner deel van het bestand te lezen, of kies een model met een groter contextvenster.",
  "error.agent.selectedGone": "De gekozen agent bestaat niet meer.",
  "error.agent.profileEndpointsChanged":
    "De aangepaste endpoints zijn gewijzigd tijdens het maken. Probeer het opnieuw.",
  "error.agent.profileInvalid": "De aanbieder gaf een ongeldig profiel terug. Probeer je prompt aan te passen.",
  "error.agent.profileSectionUnavailable":
    "De gemaakte sectie is niet beschikbaar. Probeer het opnieuw of kies zelf een sectie.",
  "error.agent.profileTimedOut": "Het maken van het profiel duurde te lang. Probeer het opnieuw.",
  "error.agent.profileDisconnected": "De verbinding met de aanbieder werd verbroken tijdens het maken van het profiel.",
  "error.agent.profileToolUse": "De aanbieder probeerde een tool te gebruiken. Probeer je prompt aan te passen.",
  "error.agent.profileFailed": "De aanbieder kon geen profiel maken. Probeer het opnieuw.",
  "error.agent.profileTooLarge": "Het gemaakte profiel is te groot. Probeer een kortere prompt.",
  "error.agent.profileNotStarted": "De aanbieder kon het maken van het profiel niet starten.",
  "error.agent.deletionBusy": "De agent wordt al verwijderd.",
  "error.agent.stopBeforeDelete": "Stop de agent en annuleer de berichten in de wachtrij voordat je hem verwijdert.",
  "error.agent.deleteIncomplete":
    "De gegevens van de agent konden niet volledig worden verwijderd. Probeer de agent opnieuw te verwijderen.",
  "error.agent.deleteFolderInUse":
    "Werk van een andere agent gebruikt de map van deze agent nog. Verwijder deze agent opnieuw als dat werk klaar is, of nadat je OpenBot opnieuw start.",
  "error.agent.deleteFolderLocked":
    "Een ander programma gebruikt de map van deze agent nog, bijvoorbeeld een programma dat de agent heeft gestart. Sluit dat programma of start de computer waarop deze agent draait opnieuw op en verwijder de agent daarna opnieuw.",
  "error.agent.deleteFolderNoPermission":
    "OpenBot heeft geen toestemming om enkele bestanden in de map van deze agent te verwijderen. Vraag de beheerder van de computer waarop deze agent draait om ze te verwijderen en verwijder de agent daarna opnieuw.",
  "error.agent.deleteWhenFolderFree":
    "Werk van een andere agent gebruikt de map van deze agent nog. OpenBot verwijdert deze agent als dat werk klaar is.",
  "error.agent.duplicationBusy": "Deze agent wordt al gedupliceerd.",
  "error.agent.waitBeforeDuplicate": "Wacht tot de agent klaar is en de wachtrij leeg is voordat je hem dupliceert.",
  "error.agent.saveOtherAgent": "Deze opslag hoort bij een andere agent.",
  "error.agent.savedGone": "De opgeslagen agent bestaat niet meer.",
  "error.agent.storedProfileUnreadable":
    "Een opgeslagen agentprofiel heeft een onleesbare waarde voor “{field}”; werk de gegevens bij voordat je OpenBot start.",
  "error.agent.storedProfileUnreadableId":
    "Opgeslagen agentprofiel {id} heeft een onleesbare waarde voor “{field}”; werk de gegevens bij voordat je OpenBot start.",
  "error.agent.queueEditRejected": "Wijziging van de wachtrij geweigerd: {reason}",
  "error.agent.computerUseLocalOnly": "Computerbesturing kun je alleen wijzigen op de computer waarop de agent draait.",
  "error.agent.automationLocalOnly": "Lokale scripts kun je alleen toestaan op de computer waarop de agent draait.",
  "error.agent.newChatLocalOnly": "Alleen de computer waarop de agent draait, kan de agent nieuwe chats laten starten.",
  "error.agent.quickAcknowledgementLocalOnly":
    "Alleen de computer waarop de agent draait, kan deze instelling wijzigen.",
  "error.agent.sideQuestionBusy": "Er lopen te veel zijvragen. Probeer het zo opnieuw.",
  "error.agent.sideQuestionFailed": "De agent kon de zijvraag niet beantwoorden. Probeer het opnieuw.",
  "error.agent.webSearchSignIn": "Zoeken op het web vereist een Codex-aanmelding met een ChatGPT-account.",
  "error.agent.webSearchBusy": "Er lopen te veel zoekopdrachten en zijvragen. Probeer het zo opnieuw.",
  "error.agent.webSearchFailed": "De webzoekopdracht is niet voltooid. Probeer het opnieuw.",
  "error.agent.busyMessageModeLocalOnly":
    "Wat berichten doen terwijl de agent werkt, kun je alleen instellen op de computer waarop de agent draait.",
  "error.agent.backupModelsLocalOnly": "Reservemodellen kun je alleen instellen op de computer waarop de agent draait.",
  "error.agent.backupModelsAtLimit":
    "Geen reservemodel kan het nu overnemen: elk model heeft zijn gebruikslimiet bereikt of is kort geleden mislukt. Modellen van één account kunnen een limiet delen. Voeg een reservemodel van een andere provider of een ander account toe om nu verder te gaan, of wacht tot de limiet wordt hersteld.",
  "error.agent.backupModelsWorkspaceOnly":
    "Geen reservemodel kan het nu overnemen: op Windows en Linux werken de reservemodellen van deze agent niet met Alleen werkruimte. Zet Machtigingen op Volledige toegang in de agentinstellingen, voeg een reservemodel van Claude of ChatGPT toe om nu verder te gaan, of wacht tot de limiet wordt hersteld.",
  "error.agent.taskLimitLocalOnly": "De takenlimiet kun je alleen instellen op de computer waarop de agent draait.",
  "error.agent.localScriptsOff": "Deze agent staat geen lokale scripts toe.",
  "error.agent.localScriptsRateLimited":
    "Lokale scripts hebben deze agent het afgelopen uur {limit} verzoeken voor berichten of routines gestuurd. Probeer het later opnieuw.",
  "error.agent.automationOff": "Deze agent staat niet toe dat lokale scripts de routines uitvoeren.",
  "error.agent.automationPayloadTooLong": "De payload is langer dan {limit} tekens.",
  "error.agent.automationRateLimited":
    "Lokale scripts hebben de routines van deze agent het afgelopen uur {limit} keer uitgevoerd. Probeer het later opnieuw.",
  "error.agent.workspaceOnlyMacOnly":
    "Alleen werkruimte is voor deze aanbieder alleen beschikbaar op macOS. Kies Volledige toegang in de instellingen van de agent.",
  "error.agent.lowMemory":
    "Deze server heeft weinig geheugen. Je bericht wacht in de wachtrij en start zodra er geheugen vrij is. Met een groter abonnement krijgt de server meer geheugen.",
  "error.agent.lowMemoryServer":
    "Deze server heeft weinig geheugen. Je bericht wacht in de wachtrij en start zodra er geheugen vrij is.",
  "error.agent.workspaceOnlyToolMissing":
    "Alleen werkruimte heeft {tool} nodig, maar OpenBot heeft dit niet gevonden. Installeer het, of kies Volledige toegang in de instellingen van de agent.",
  "error.agent.codexSandboxUnavailable":
    "Alleen werkruimte heeft de Codex-sandbox nodig, maar Codex kan die op deze computer niet starten, dus de opdrachten van de agent mislukken. Kies Eerst vragen of Volledige toegang in de instellingen van de agent.",
  "error.agent.codexSandboxLinkRefused":
    "‘Alleen werkruimte’ kan een map van deze agent niet gebruiken, omdat het pad via een koppeling loopt die een agent met ‘Alleen werkruimte’ kan wijzigen. Verwijder die koppeling of kies ‘Eerst vragen’ of ‘Volledige toegang’ in de agentinstellingen.",
  "error.agent.claudeSandboxUnavailable":
    "Alleen werkruimte heeft de Claude-sandbox nodig, maar Claude kan die op deze computer niet starten: {reason}. Kies Volledige toegang of een andere aanbieder in de instellingen van de agent.",
  "error.agent.claudeNoSandbox":
    "Claude kan op deze computer geen sandbox gebruiken, dus Alleen werkruimte werkt er niet mee. Kies Volledige toegang of een andere aanbieder in de instellingen van de agent.",
  "error.agent.claudeSandboxBlocked":
    "Alleen werkruimte heeft de Claude-sandbox nodig, maar Claude kan die op deze computer niet starten, dus de opdrachten van de agent mislukken. Kies Volledige toegang of een andere aanbieder in de instellingen van de agent.",
  "error.agent.screenCaptureOff":
    "Schermopname staat uit voor deze agent. De gebruiker kan Computerbesturing aanzetten in de instellingen van de agent.",
  "error.agent.screenCaptureUnavailable": "Schermopname is niet beschikbaar op deze computer.",
  "error.agent.screenCaptureShared":
    "Schermopname werkt niet in een gesprek in Slack, Discord of Telegram, omdat andere mensen de bestanden krijgen.",
  "error.agent.screenCaptureDeclined": "De gebruiker heeft deze schermopname niet toegestaan. Er is niets opgenomen.",
  "error.agent.creditMediaDeclined":
    "De gebruiker heeft deze generatie niet toegestaan. Er zijn geen credits gebruikt.",
  "error.agent.creditMediaNotSaved": "Het bestand is gemaakt, maar OpenBot kon het niet in de chat opslaan.",
  "error.agent.mcpServerDeclined":
    "De gebruiker heeft deze wijziging van de MCP-server niet toegestaan. Er is niets gewijzigd.",
  "error.agent.mcpToolDeclined": "De gebruiker heeft deze MCP-toolaanroep niet toegestaan. De tool is niet uitgevoerd.",
  "error.agent.mcpServerNotSaved": "De MCP-server reageerde niet, dus is hij niet opgeslagen. {error}",
  "error.agent.mcpServerKeysMove":
    "De MCP-server {name} bewaart sleutels voor de huidige server. Vraag de gebruiker om het adres, de opdracht, de argumenten of het transport te wijzigen in Marktplaats, Apps, {name}.",
  "error.agent.mcpServerHeadersNeedHttp":
    "De MCP-server {name} voert een lokale opdracht uit en neemt dus geen headers aan. Vraag de gebruiker de sleutels in te voeren in Marktplaats, Apps, {name}.",
  "error.agent.mcpServerHeadersNeedPerson":
    "Alleen de gebruiker van deze OpenBot kan in een chat met jou de sleutels van de MCP-server {name} geven. Vraag de gebruiker ze in te voeren in Marktplaats, Apps, {name}.",
  "error.agent.mcpServerBuiltIn":
    "{name} is een onderdeel van OpenBot, dus de MCP-tools kunnen deze niet testen, aan- of uitzetten of verwijderen. De gebruiker beheert deze op de computer waarop OpenBot draait: de GitHub-koppeling in Marktplaats, Apps, GitHub, en PC-besturing in Instellingen, PC-besturing.",
  "error.agent.mcpServerUnknown": "Er is geen MCP-server met de naam {name}. Roep list_mcp_servers aan voor de namen.",
  "error.agent.screenCaptureWindowMissing":
    "Dat venster is nu niet open. Roep list_capture_sources aan voor de huidige venster-id’s.",
  "error.agent.screenCaptureDisplayMissing":
    "Dat beeldscherm is nu niet verbonden. Roep list_capture_sources aan voor de huidige beeldscherm-id’s.",
  "error.agent.screenCaptureRegionOutside":
    "Het gebied valt niet binnen één beeldscherm. Gebruik bureaubladpunten binnen de grenzen van één beeldscherm uit list_capture_sources.",
  "error.agent.screenCapturePermissionMissing":
    "OpenBot heeft geen toestemming voor schermopname. Vraag de gebruiker om Systeeminstellingen > Privacy en beveiliging > Scherm- en systeemaudio-opname te openen, OpenBot aan te zetten en OpenBot daarna te stoppen en opnieuw te openen.",
  "error.agent.screenCaptureListPermission":
    "OpenBot heeft nog geen toestemming voor schermopname en kan de vensters daarom niet tonen. Roep capture_screen aan met target screen om een scherm vast te leggen. De gebruiker keurt de opname eerst goed, daarna kan macOS de gebruiker om toestemming vragen.",
  "error.agent.screenCaptureEmptyWindows":
    "Windows gaf een leeg beeld. Vraag de gebruiker om de computer te ontgrendelen en beschermde inhoud te sluiten. Ook een beleid van de organisatie kan schermopname blokkeren.",
  "error.agent.screenCaptureFailed": "De schermopname is mislukt. Probeer het opnieuw.",
  "error.agent.screenCaptureDenied":
    "Je bureaublad heeft OpenBot geen schermafbeelding laten maken. Sta schermafbeeldingen voor OpenBot toe in de privacyinstellingen van je bureaublad en probeer het opnieuw.",
  "error.agent.terminalNoAgent": "De map van deze agent staat niet op deze computer.",
  "error.agent.terminalFailed": "De terminal kon niet starten.",
  "error.agent.retryUnavailable": "Deze beurt kan nu niet opnieuw worden geprobeerd.",
  "error.agent.retryModelUnavailable": "Dit model is nu niet beschikbaar voor deze agent.",
  "error.agent.memorySourceAccount": "Log eerst in bij de geheugen-app voor deze agent.",
} as const satisfies PartialTranslation<typeof source>;
