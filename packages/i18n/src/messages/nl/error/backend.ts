import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "Events zijn niet beschikbaar op deze host.",
  "error.backend.databaseIntegrity": "De database van OpenBot heeft de integriteitscontrole niet doorstaan.",
  "error.backend.creditsHoldAdminOnly":
    "Alleen een eigenaar of beheerder van deze server kan agents credits laten gebruiken.",
  "error.backend.creditsHoldShort": "Er zijn nog niet genoeg credits.",
  "error.backend.creditsHoldAgentsOff":
    "Agents op deze server kunnen geen credits gebruiken. Vraag een eigenaar of beheerder van de server om dit aan te zetten.",
  "error.backend.webhookRouteLimit": "Een host kan maximaal {limit} webhookroutines hebben.",
  "error.backend.webhookSettingsInvalid": "Controleer de webhookinstellingen en probeer het opnieuw.",
  "error.backend.webhookSenderSecretInvalid":
    "Plak het volledige ondertekeningsgeheim van de afzender. Het heeft 16 tot 1024 tekens en geen spaties.",
  "error.backend.webhookRouteUnavailable":
    "De openbare webhookroute is niet klaar. Controleer de verbinding met de host en probeer het opnieuw.",
  "error.backend.webhookTestUnavailable":
    "De host kan het testevent nu niet aannemen. Zorg dat de host is ingelogd en probeer het opnieuw.",
  "error.backend.webhookTestFailed": "Het testevent heeft de routine niet bereikt. Probeer het opnieuw.",
  "error.backend.browserViewRemoteOnly": "Een live browserweergave is alleen voor een externe host.",
  "error.backend.browserViewUnsupported": "Deze externe host ondersteunt geen live browserweergave.",
  "error.backend.browserViewLimit": "Er zijn te veel browserweergaven open op deze host.",
  "error.backend.browserViewEnded": "De live weergave van deze pagina is beëindigd.",
  "error.backend.browserViewFailed": "De live weergave van deze pagina is mislukt.",
  "error.backend.windowTemporarilyUnavailable": "Het venster van OpenBot is tijdelijk niet beschikbaar.",
  "error.backend.windowUnavailable": "Het venster van OpenBot is niet beschikbaar.",
  "error.backend.sunshineApiHttp": "Sunshine-API is mislukt met HTTP {status}.",
  "error.backend.sunshinePortsUnavailable": "Kan geen vrije Sunshine-poortgroep reserveren voor extern bureaublad.",
  "error.backend.moonlightPortsUnavailable":
    "Kan geen vrij Moonlight WebRTC-poortbereik reserveren voor extern bureaublad.",
  "error.backend.iceServerNoPort": "De ICE-server van extern bureaublad heeft geen poort gekregen.",
  "error.backend.remoteDesktopStoppedWhileStarting": "De runtime van extern bureaublad is gestopt tijdens het starten.",
  "error.backend.sunshineNotStarted": "Sunshine is niet gestart op een gereserveerde poortgroep.",
  "error.backend.moonlightNoHost": "Moonlight heeft geen gekoppelde lokale host.",
  "error.backend.sunshineNoDesktop": "Sunshine heeft de Desktop-app niet gepubliceerd.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine gaf onduidelijke lokale koppelverzoeken terug.",
  "error.backend.sunshineNoPairingRequest": "Sunshine heeft het verwachte lokale koppelverzoek niet ontvangen.",
  "error.backend.moonlightPairingHttp": "Koppelen met Moonlight is mislukt met HTTP {status}.",
  "error.backend.moonlightRejectedPairing": "Moonlight heeft het koppelen met Sunshine geweigerd.",
  "error.backend.moonlightNoPin": "Moonlight heeft geen koppelpincode teruggegeven.",
  "error.backend.moonlightPairingIncomplete": "Koppelen met Moonlight is niet voltooid.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web is geen ingebouwde build van OpenBot.",
  "error.backend.moonlightEmptyResponse": "Moonlight gaf een leeg antwoord terug.",
  "error.backend.remoteDesktopTimeout": "Het verzoek voor extern bureaublad duurde te lang.",
  "error.backend.moonlightApiHttp": "Moonlight-API is mislukt met HTTP {status}.",
  "error.backend.sunshineExited": "Sunshine is gestopt voordat de HTTPS-API op poort {port} klaar was.",
  "error.backend.sunshineNoAnswer": "Sunshine reageerde niet.",
  "error.backend.sunshineTlsUnexpected": "Sunshine gaf een onverwacht TLS-certificaat terug.",
  "error.backend.moonlightWebExited": "Moonlight Web is gestopt voordat {url} klaar was.",
  "error.backend.moonlightWebNotReady": "Moonlight Web is niet klaar geworden.",
  "error.backend.channelDeleteUnsupported": "Deze server ondersteunt het verwijderen van kanalen niet.",
  "error.backend.browserNavigateUnsupported":
    "Deze externe host ondersteunt geen navigatie via de adresbalk in een bestaand tabblad.",
  "error.backend.browserUserControlBusy":
    "Dit browsertabblad wacht op een geheim. Beantwoord eerst het verzoek om het geheim.",
  "error.backend.browserTeachBusy":
    "Iemand anders bestuurt dit browsertabblad. Probeer het opnieuw wanneer die persoon klaar is.",
  "error.backend.browserTeachUnavailable": "Dit browsertabblad heeft geen agent die een taak kan leren.",
  "error.backend.browserTeachUnsupported": "Deze externe host ondersteunt de opname van een taak niet.",
  "error.backend.browserUserControlUnsupported":
    "Deze externe host ondersteunt het overnemen van een browsertabblad niet.",
  "error.backend.browserSignInUnsupported": "Deze externe host kan geen inlog van deze computer overnemen.",
  "error.backend.browserSignInOpenFailed": "OpenBot kon het inlogvenster niet openen.",
  "error.backend.browserSignInLoadFailed":
    "OpenBot kon de pagina in het inlogvenster niet laden. Controleer de internetverbinding en open het inlogvenster daarna opnieuw.",
  "error.backend.browserSignInReadFailed": "OpenBot kon de inlog niet uit het venster lezen.",
  "error.backend.browserSignInSitePrompt":
    "Deze site vraagt om een eigen gebruikersnaam en wachtwoord. OpenBot kan dit soort aanmelding niet vanaf deze computer versturen.",
  "error.backend.browserStopUnsupported": "Deze externe host kan het laden van een pagina niet stoppen.",
  "error.backend.browserLocationFailed": "Kan de locatie voor de pagina niet instellen.",
  "error.backend.browserPermissionsUnsupported": "Deze externe host kan geen locatieverzoeken beantwoorden.",
  "error.backend.browserLocationRequired": "Stuur de locatie van het apparaat om het verzoek toe te staan.",
  "error.backend.browserHttpSignInInactive":
    "Deze site vraagt niet meer om in te loggen. Laad de pagina opnieuw om het nog eens te proberen.",
  "error.backend.browserHttpSignInUnsupported": "Deze externe host kan geen login voor een site overnemen.",
  "error.backend.browserElementNotesUnavailable":
    "Notities bij pagina-elementen zijn niet beschikbaar op dit tabblad of deze host.",
  "error.backend.sharedDataLocalOnly": "Gedeelde gegevens worden beheerd op de computer waarop deze agents draaien.",
  "error.backend.browserUrlProtocol": "Alleen HTTP(S)-URL’s zijn toegestaan in de browser.",
  "error.backend.sunshineNotReady": "Sunshine is niet klaar geworden.",
  "error.backend.sunshineNotReadyReason": "Sunshine is niet klaar geworden. {reason}",
  "error.backend.channelLeadModelUnavailable": "Het model van de kanaalleider is niet beschikbaar.",
  "error.backend.contextCompactionIneffective":
    "Comprimeren maakt deze chat niet kleiner: na twee keer comprimeren gebruikt hij nog {percent}% van het contextvenster van het model, dus OpenBot stopt met comprimeren. Tools en instructies gebruiken het grootste deel van het venster. Zet de MCP-servers of computerbediening uit die deze agent niet nodig heeft, of kies een model met een groter venster. Start daarna een nieuwe chat.",
  "error.backend.contextCompactionStopped":
    "Twee compressies van deze chat zijn na elkaar mislukt, dus OpenBot comprimeert hem niet meer automatisch. Elke poging stuurt de hele chat naar het model en gebruikt je abonnementslimiet. Kies ‘Nu comprimeren’ om het opnieuw te proberen, of start een nieuwe chat.",
  "error.backend.contextCompactionRetrying":
    "De provider kon deze chat niet comprimeren en probeert het opnieuw. Nieuwe berichten in deze chat wachten tot het comprimeren klaar is. Als het niet snel klaar is, stopt OpenBot het en verstuurt je berichten.",
  "error.backend.contextCompactionFailed":
    "Het comprimeren van deze chat is mislukt. De chat is niet gewijzigd. Wachtende berichten gaan nu naar de agent.",
  "error.backend.contextCompactionTimedOut":
    "Het comprimeren van deze chat duurde te lang, dus OpenBot heeft het gestopt. De chat is niet gewijzigd. Wachtende berichten gaan nu naar de agent.",
  "error.backend.providerModelAtCapacity":
    "Het model zit aan zijn capaciteit. De provider probeert het over een paar minuten opnieuw. Stop de beurt en kies een ander model om nu door te gaan.",
  "error.backend.providerRetrying":
    "De provider kon dit verzoek {attempts} keer niet uitvoeren en probeert het opnieuw. Als de agent niet verdergaat, stop dan de beurt.",
  "error.backend.providerRetryingLargeContext":
    "De provider kon dit verzoek {attempts} keer niet uitvoeren en probeert het opnieuw. Deze chat gebruikt {percent}% van het contextvenster van het model. Als de agent niet verdergaat, stop dan de beurt: OpenBot comprimeert de chat dan voor het volgende bericht.",
  "error.backend.sharedDataUnavailable": "Gedeelde gegevens zijn niet beschikbaar.",
  "error.backend.shuttingDown": "OpenBot wordt afgesloten.",
  "error.backend.channelUnconfirmedStart":
    "Het kanaal heeft een start van een opdracht die niet is bevestigd. Controleer het resultaat voordat je het verwijdert.",
  "error.backend.channelNotFound": "Kanaal niet gevonden.",
  "error.backend.channelMemberUnavailable": "Een lid van het kanaal is niet beschikbaar.",
  "error.backend.channelInstructionsTooLong":
    "Kort de instructies in tot 2.000 tekens. Langere instructies worden niet opgeslagen.",
  "error.backend.channelWaitBeforeNewConversation":
    "Wacht tot het werk in dit kanaal stopt en start dan een nieuw gesprek.",
  "error.backend.channelWaitBeforeCompact": "Wacht tot het werk in dit kanaal stopt en comprimeer het dan.",
  "error.backend.channelWaitBeforeDeleteHistory": "Wacht tot het werk in dit kanaal stopt en wis dan de geschiedenis.",
  "error.backend.channelCompactUnavailable":
    "Geen lid van dit kanaal kan zijn context nu comprimeren. Een lid moet eerst in het kanaal antwoorden, en zijn provider moet comprimeren ondersteunen.",
  "error.backend.channelCompactNoSession":
    "De leden van dit kanaal hebben nog geen gesprek om te comprimeren. Comprimeer het nadat een lid in het kanaal heeft geantwoord.",
  "error.backend.channelCompactNotSupported":
    "Geen lid van dit kanaal kan op verzoek comprimeren. Leden die het ondersteunen, comprimeren hun context automatisch als die bijna vol is.",
  "error.backend.channelCompactProviderUnavailable":
    "De aanbieder van de kanaalleden werkt nu niet. Vernieuw de aanbieders en comprimeer het kanaal daarna opnieuw.",
  "error.backend.channelArchived": "Herstel dit kanaal voordat je berichten stuurt of taken wijzigt.",
  "error.backend.channelArchiveRunning": "Stop het lopende werk in dit kanaal en verwijder het daarna.",
  "error.backend.channelReferenceUnavailable": "Het genoemde kanaalbericht is niet beschikbaar.",
  "error.backend.channelTaskNotFound": "Kanaaltaak niet gevonden.",
  "error.backend.channelTaskComplete": "Deze taak is al voltooid.",
  "error.backend.channelTaskNotStopped": "Alleen een gestopte of mislukte taak kan worden geannuleerd.",
  "error.backend.channelSelectAgent": "Kies een agent.",
  "error.backend.channelLeadRequired": "Kies een beschikbare kanaalleider of wijs deze taak toe aan een lid.",
  "error.backend.channelRoutingTooLong":
    "Dit verzoek overschrijdt de contextlimiet voor routering. Kies een lid of stuur een korter verzoek.",
  "error.backend.channelTaskMemberRequired": "Kies een lid voor deze taak.",
  "error.backend.channelTaskStopped": "Gestopt. Ga verder of wijs deze taak opnieuw toe.",
  "error.backend.channelSteerUnconfirmed":
    "De agent heeft niet bevestigd dat hij je nieuwe bericht heeft ontvangen. Bekijk zijn laatste antwoord en ga dan verder of wijs deze taak opnieuw toe.",
  "error.backend.channelRoutingUnreadable": "De leider kon dit bericht niet toewijzen. Wijs het toe aan een lid.",
  "error.backend.channelRoutingFailed": "Routering is mislukt. Kies een lid of probeer het opnieuw.",
  "error.backend.channelLeadTimedOut": "De kanaalleider reageerde niet op tijd. Kies een lid of probeer het opnieuw.",
  "error.backend.channelLeadFailed":
    "De kanaalleider kon dit bericht niet doorsturen. Kies een lid of probeer het opnieuw.",
  "error.backend.channelLeadBusy":
    "Het model van de kanaalleider is nu bezet. Probeer het over een paar minuten opnieuw, of kies een lid.",
  "error.backend.channelLeadOffline":
    "Het model van de kanaalleider verloor de verbinding. Probeer het opnieuw, of kies een lid.",
  "error.backend.channelLeadSignIn":
    "De aanmelding bij de provider van de kanaalleider is verlopen. Meld je opnieuw aan, of kies een lid.",
  "error.backend.channelLeadModelGone":
    "Het model van de kanaalleider is niet beschikbaar. Kies een ander model voor de leider, of kies een lid.",
  "error.backend.channelLeadRefused":
    "Het model van de kanaalleider weigerde dit verzoek. Kies een lid, of een ander model voor de leider.",
  "error.backend.channelLeadNotPermitted":
    "De provider van de kanaalleider weigerde toegang voor dit account. Controleer het account, of kies een lid.",
  "error.backend.channelLeadBilling":
    "Het account van de kanaalleider heeft geen tegoed, of het abonnement bevat dit model niet. Controleer het abonnement, of kies een lid.",
  "error.backend.channelLeadUsageLimit":
    "Het model van de kanaalleider heeft zijn gebruikslimiet bereikt. Kies een lid, of kies een ander model voor de leider.",
  "error.backend.channelLeadBlocked":
    "De provider van de kanaalleider blokkeerde dit verzoek. Wijzig het verzoek, of kies een lid.",
  "error.backend.channelLeadNoAnswer":
    "Het model van de kanaalleider gaf geen antwoord. Probeer het opnieuw, of kies een lid.",
  "error.backend.channelLeadProviderError":
    "De provider van de kanaalleider had een fout. Probeer het over een paar minuten opnieuw, of kies een lid.",
  "error.backend.channelLeadStopped":
    "Het model van de kanaalleider stopte voordat het antwoordde. Probeer het opnieuw, of kies een lid.",
  "error.backend.channelRequestMemberRequired": "Kies een lid voor dit verzoek.",
  "error.backend.channelDeliveryNotCreated": "De bezorging in het kanaal is niet gemaakt.",
  "error.backend.channelAssignmentStopped": "Deze kanaalopdracht is gestopt of vervangen.",
  "error.backend.channelAssigneeUnavailable": "De toegewezen agent is niet beschikbaar.",
  "error.backend.channelAssigneeRemoved": "Het toegewezen lid is verwijderd.",
  "error.backend.channelAssigneeReassign": "Het toegewezen lid is niet beschikbaar. Wijs deze taak opnieuw toe.",
  "error.backend.channelAssignmentChanged": "Deze kanaalopdracht is gewijzigd.",
  "error.backend.channelMemberRequired": "Kies een beschikbaar lid van dit kanaal.",
  "error.backend.memoryEssentialBudget":
    "De essentiële herinneringen overschrijden de promptlimiet. Stel een item in op zoeken wanneer nodig en probeer het opnieuw.",
  "error.backend.memorySelectionConflict": "Het geheugen is gewijzigd. Laad het opnieuw en probeer het nog eens.",
  "error.backend.memorySelectionUserControlled":
    "De gebruiker bepaalt deze geheugenselectie. Behoud de keuze van de gebruiker.",
  "error.backend.memorySearchQuery": "Voer een of meer zoekwoorden in, tot 256 tekens.",
  "error.backend.memoryOperationFailed": "De geheugenbewerking is mislukt. Probeer het opnieuw.",
  "error.backend.memoryGone": "Deze herinnering bestaat niet meer.",
  "error.backend.routineGone": "Deze routine bestaat niet meer.",
  "error.backend.routineCheckScriptInvalid":
    "Het controlescript moet de naam zijn van een bestand in de scriptmap van de agent.",
  "error.backend.routineRunGone": "Deze routine-uitvoering bestaat niet meer.",
  "error.backend.routineRunFailedNoReason":
    "De run is gestopt met een fout, maar zonder reden. Open de run om te zien wat de agent deed.",
  "error.backend.turnNotStarted": "De aanbieder heeft deze beurt niet gestart.",
  "error.backend.turnStartUnconfirmed":
    "{provider} heeft niet op tijd bevestigd dat dit bericht is gestart. OpenBot stuurt het niet opnieuw, zodat het werk niet twee keer wordt uitgevoerd. OpenBot wacht tot 5 minuten tot de agent begint.",
  "error.backend.turnStartAbandoned":
    "De agent heeft dit bericht niet binnen 5 minuten gestart. Stuur het bericht opnieuw.",
  "error.backend.routineResultConnectionOff":
    "Deze berichtenverbinding staat uit of is verwijderd. Kies een andere plek.",
  "error.backend.routineResultNoDelivery": "Deze run heeft geen antwoord om opnieuw te sturen.",
  "error.backend.channelMemoryLimit": "Een kanaal kan maximaal {limit} herinneringen hebben.",
  "error.backend.channelRoutineLimit": "Een kanaal kan maximaal {limit} routines hebben.",
  "error.backend.agentRoutineLimit": "Een agent kan maximaal {limit} routines hebben.",
  "error.backend.agentMemoryLimit": "Een agent kan maximaal {limit} herinneringen hebben.",
  "error.backend.agentMemoryLimitReached":
    "Je hebt {saved} van {limit} herinneringen. Maak ruimte: werk één herinnering bij via memoryId met de gecombineerde tekst van twee verwante herinneringen en vergeet dan de andere, of vergeet een herinnering die niet meer klopt. Probeer het daarna opnieuw.",
  "error.backend.agentMemoryArchivesLeastUsed":
    "Je hebt {saved} van {limit} herinneringen. Als deze herinnering wordt opgeslagen, gaat de minst recent gebruikte herinnering naar het archief. search_memories vindt ook gearchiveerde herinneringen en zet ze terug.",
  "error.backend.agentMemoryArchiveFull":
    "Deze agent heeft {limit} herinneringen en geen ervan kan naar het archief. Verwijder of archiveer eerst een herinnering.",
  "error.backend.agentMemoryLimitExceeded":
    "Je hebt {saved} herinneringen en de limiet is {limit}. De gebruiker heeft de limiet lager ingesteld dan het aantal opgeslagen herinneringen. Vergeet geen herinneringen om ruimte te maken. Vertel de gebruiker dat deze herinnering niet is opgeslagen.",
  "error.backend.channelHistoryArriving": "Er komt nog een gedeeld bericht binnen. Ga verder als het compleet is.",
  "error.backend.channelHistoryLeadRequired": "Kies een kanaalleider om de gedeelde geschiedenis voor te bereiden.",
  "error.backend.channelHistoryInvalid":
    "De samenvatting van de geschiedenis is ongeldig. Ga verder om het opnieuw te proberen.",
  "error.backend.channelContextTooLong":
    "Deze opdracht overschrijdt de gedeelde contextlimiet. Stuur een korter verzoek of wijs de opdracht opnieuw toe.",
  "error.backend.draftAttachmentLimit": "Bewaar maximaal {limit} conceptbijlagen.",
  "error.backend.recipientRequired": "Minstens één ontvanger is verplicht.",
  "error.backend.recipientLimit": "Een bericht kan maximaal {limit} ontvangers hebben.",
  "error.backend.attachmentDraftGone":
    "Een bijgevoegd bestand is niet meer beschikbaar. Verwijder het en voeg het opnieuw toe.",
  "error.backend.attachmentInQueueEdit": "Een bijlage hoort bij een wijziging in de wachtrij.",
  "error.backend.messageEmpty": "Het bericht mag niet leeg zijn.",
  "error.backend.attachLimit": "Voeg maximaal {limit} bestanden toe.",
  "error.backend.queuedMessageNotFound": "Het bericht in de wachtrij is niet gevonden.",
  "error.backend.cancelQueuedOnly": "Alleen berichten in de wachtrij kunnen worden geannuleerd.",
  "error.backend.messageBeingEdited": "Dit bericht wordt bewerkt. Sla de wijziging eerst op of annuleer deze.",
  "error.backend.queuedMessageUnavailable": "Dit bericht in de wachtrij is niet meer beschikbaar.",
  "error.backend.editedOnOtherDevice": "Dit bericht wordt op een ander apparaat bewerkt.",
  "error.backend.editUnavailable": "Deze wijziging is niet meer beschikbaar.",
  "error.backend.attachmentInOtherEdit": "Een bijlage hoort bij een andere wijziging.",
  "error.backend.messageBeingSaved": "Dit bericht wordt opgeslagen. Probeer het opnieuw als dit klaar is.",
  "error.backend.editQueuedOnly": "Alleen berichten in de wachtrij kunnen worden bewerkt.",
  "error.backend.attachmentNotInMessage": "Een bijlage hoort niet bij het bericht in de wachtrij.",
  "error.backend.queueOrderStale":
    "De volgorde van de wachtrij is verouderd. Vernieuw de wachtrij en probeer het opnieuw.",
  "error.backend.fileGone": "Het bestand bestaat niet of is al verwijderd.",
  "error.backend.managedAttachmentChanged": "Beheerde bijlage ontbreekt of is gewijzigd: {name}",
  "error.backend.mailboxStateCorrupt":
    "De status van de postbus is beschadigd of komt van een nieuwere versie van OpenBot; OpenBot overschrijft deze niet.",
  "error.backend.recipientDeleting": "De ontvanger wordt verwijderd. Probeer het opnieuw als dit klaar is.",
  "error.backend.recipientHidden": "Deze agent is verborgen. Herstel de agent om berichten te sturen.",
  "error.backend.agentIdUnknown":
    "Geen agent heeft de id {id}. Haal de id's op met openbot.list_agents en probeer het opnieuw.",
  "error.backend.agentIdNear":
    "Geen agent heeft de id {id}. Agent {name} heeft de id {nearId}, die bijna gelijk is. Bedoel je die agent, probeer het dan opnieuw met die id.",
  "error.backend.attachBetween": "Voeg tussen 1 en {limit} bestanden toe.",
  "error.backend.attachmentNotFile": "Bijlage is geen bestand: {path}",
  "error.backend.generatedImageTooLarge": "De gemaakte afbeelding is groter dan de limiet van 100 MB.",
  "error.backend.generatedVideoTooLarge": "De gemaakte video is groter dan de limiet van 100 MB.",
  "error.backend.videoGenerationFailed": "Het maken van de video is mislukt.",
  "error.backend.videoGenerationNoVideo": "Het maken van de video gaf geen video terug.",
  "error.backend.videoGenerationInterrupted": "Het maken van de video is onderbroken.",
  "error.backend.grokVideoNoQuota":
    "Je Grok-account kan geen video's maken. Maak de video in plaats daarvan met credits.",
  "error.backend.attachmentNotRegularFile": "Alleen gewone bestanden kunnen worden bijgevoegd: {name}",
  "error.backend.attachmentCopyFailed": "OpenBot kon {name} niet kopiëren.",
  "error.backend.routineNameRequired": "Een naam voor de routine is verplicht.",
  "error.backend.routineNameTooLong": "De naam van de routine is te lang.",
  "error.backend.routineInstructionRequired": "Een instructie voor de routine is verplicht.",
  "error.backend.routineInstructionTooLong": "De instructie van de routine is te lang.",
  "error.backend.routineScheduleInvalid": "De planning van de routine is ongeldig.",
  "error.backend.routineIntervalTooShort":
    "Intervallen van routines moeten minstens {minutes} minuten zijn. Gebruik {minutes} minuten of meer, of een dagelijkse, wekelijkse of cron-planning.",
  "error.backend.routineIntervalTooShortFixed":
    "Intervallen van routines moeten minstens {minutes} minuten zijn. Gebruik {minutes} minuten of meer, of een vast tijdstip.",
  "error.backend.routineCronTooOften": "Aangepaste planningen mogen niet vaker draaien dan elke {minutes} minuten.",
  "error.backend.routineAnchorInvalid": "Het ankerpunt van het interval van de routine is ongeldig.",
  "error.backend.routineNoOccurrence": "De planning heeft geen moment binnen de komende vijf jaar.",
  "error.backend.routineOncePassed":
    "Het tijdstip van deze eenmalige routine ligt in het verleden. Kies een latere datum of tijd.",
  "error.backend.routineTimezoneInvalid": "De tijdzone van de routine is ongeldig.",
  "error.backend.routineCronFields": "Aangepaste planningen moeten vijf cron-velden gebruiken.",
  "error.backend.routineCronValueInvalid": "De cron-waarde voor {field} is ongeldig.",
  "error.backend.routineCronFieldEmpty": "Het cron-veld {field} is leeg.",
  "error.backend.routineDeletionBusy": "Er wordt al een andere routine van deze agent verwijderd.",
  "error.backend.routineWaitForAgent": "Wacht tot de bewerking van de agent klaar is voordat je een routine uitvoert.",
  "error.backend.routineRunStarting": "Deze run van de routine start nog. Probeer het opnieuw als de beurt is gestart.",
  "error.backend.routineRunNoSession":
    "OpenBot kan de actieve run van de routine niet onderbreken, omdat de sessie bij de aanbieder niet beschikbaar is.",
  "error.backend.interruptSelf": "Een agent kan zichzelf niet onderbreken.",
  "error.backend.interruptOtherWork":
    "Deze agent werkt aan een taak die jouw bericht niet heeft gestart. Alleen de gebruiker of de afzender van die taak kan deze stoppen.",
  "error.backend.interruptSharedWork":
    "De beurt van deze agent werkt aan je bericht en ook aan een bericht van de gebruiker of een andere agent. Alleen de gebruiker kan hem stoppen, met Agent stoppen in de chat van die agent.",
  "error.backend.interruptStarting": "Deze agent start nog een beurt. Probeer het opnieuw als de beurt is gestart.",
  "error.backend.interruptNoSession":
    "OpenBot kan deze agent niet onderbreken, omdat de sessie bij de aanbieder niet beschikbaar is.",
  "error.backend.memoryTextRequired": "Tekst voor de herinnering is verplicht.",
  "error.backend.memoryTextTooLong": "De tekst van de herinnering is te lang.",
  "error.backend.mcpServerGone": "Deze MCP-server bestaat niet meer.",
  "error.backend.routineFlowLinkGone": "Deze verbinding bestaat niet meer.",
  "error.backend.routineFlowSameAgent": "Een agent kan geen werk aan zichzelf overdragen.",
  "error.backend.routineFlowIntoOwner":
    "De routine begint bij de eigen agent, dus die agent kan geen werk van een andere agent overnemen.",
  "error.backend.routineFlowNotOnPath":
    "Deze agent hoort nog niet bij de routine. Verbind de agent eerst met de routine.",
  "error.backend.routineFlowDuplicate": "Deze agents zijn al verbonden in deze routine.",
  "error.backend.routineFlowCycle": "Deze verbinding zou een lus maken.",
  "error.backend.routineFlowLinkLimit": "Een routine kan maximaal {limit} verbindingen hebben.",
  "error.backend.agentWaitLimit":
    "Deze agent heeft al {count} open wachtpunten. Sluit een wachtpunt met openbot.close_wait voordat je een nieuw opent.",
  "error.backend.agentWaitGone":
    "Dit wachtpunt is niet open. De agent heeft het gesloten, of iemand heeft het geannuleerd.",
  "error.backend.agentWaitNoRequest":
    "Een wachtpunt heeft een bericht nodig om verder te gaan. Deze beurt heeft geen bericht.",
  "error.backend.agentWaitOwnChatOnly":
    "Open een wachtpunt in je eigen chat of in een zijthread. Een kanaal- of berichtengesprek kan niet wachten.",
  "error.backend.agentWaitNoteRequired": "Geef een korte notitie die zegt waarvoor het wachtpunt is.",
  "error.backend.agentWaitRoutineGone": "Deze agent heeft geen routine met deze id.",
  "error.backend.agentWaitNoRoutine":
    "Alleen een run van een van je routines wekt een wachtpunt, en je hebt geen routine. Maak er een met openbot.create_routine en open dan het wachtpunt.",
  "error.backend.markUnreadRemoteUnsupported":
    "Een bericht als ongelezen markeren is alleen beschikbaar voor agents op deze computer.",
  "error.backend.messageDeleteUnsupported": "Deze server ondersteunt het verwijderen van berichten niet.",
  "error.backend.messageDeleteNotFound": "Dit bericht staat niet in de chat.",
  "error.backend.messageDeleteBusy": "Dit bericht hoort bij een lopende beurt. Verwijder het als de beurt klaar is.",
  "error.backend.messageDeleteForbidden": "Je kunt alleen berichten verwijderen die je zelf hebt verzonden.",
  "error.backend.messagePinNotFound": "Dit bericht staat niet in de chat.",
  "error.backend.messagePinLimit":
    "Deze chat heeft 50 vastgemaakte berichten. Maak er één los voordat je een ander vastmaakt.",
  "error.backend.routineFlowHandoffFailed": "De routine kon het werk niet aan deze agent doorgeven.",
  "error.backend.mcpServerLimit": "OpenBot bewaart maximaal {limit} MCP-servers.",
  "error.backend.mcpServerNameTaken": "Er bestaat al een MCP-server met de naam {name}.",
  "error.backend.mcpServerInvalid": "OpenBot kan deze MCP-serverconfiguratie niet opslaan.",
  "error.backend.mcpHeaderNameInvalid":
    "Headernamen mogen geen spaties of tekens zoals : ( ) / bevatten. Gebruik een naam zoals Authorization en zet de sleutel of het token bij Waarde.",
  "error.backend.mcpServerNoAnswer": "De server reageerde niet binnen {seconds} seconden.",
  "error.backend.mcpServerNoAnswerWithOutput":
    "De server reageerde niet binnen {seconds} seconden. Hij schreef: {detail}",
  "error.backend.mcpSignInNotAccepted": "De server heeft die inlog niet geaccepteerd.",
  "error.backend.mcpSignInGrantRefused":
    "De server heeft de aanmelding niet geaccepteerd. Meld je opnieuw aan. Als het probleem blijft, controleer dan of je account op dezelfde site of in dezelfde regio staat als deze app.",
  "error.backend.mcpSignInAccountRefused":
    "De server heeft het account geweigerd waarmee je bent ingelogd. Controleer of dit account de dienst mag gebruiken. Log uit en log opnieuw in om een ander account te gebruiken.",
  "error.backend.mcpSignInClientRefused":
    "De inlogserver heeft OpenBot niet geaccepteerd bij het voltooien van de aanmelding. Meld je opnieuw aan: OpenBot registreert zich dan opnieuw bij de server.",
  "error.backend.googleSignInNeedsAccount":
    "Meld je eerst aan bij je OpenBot-account. OpenBot heeft het nodig om een Google-aanmelding te voltooien.",
  "error.backend.googleSignInUnavailable":
    "OpenBot kon de Google-aanmelding niet voltooien. Probeer het later opnieuw.",
  "error.backend.googleMcpDailyLimit":
    "{service} heeft de OpenBot-limiet van vandaag voor dit Google-account bereikt. Morgen werkt het weer.",
  "error.backend.googleMcpLimited":
    "Google beperkt het gebruik van {service} op dit moment. Probeer het later opnieuw.",
  "error.backend.googleAppsLimitReached":
    "{service} is gestopt: deze server heeft zijn maandelijkse creditlimiet voor Google-apps gebruikt. Een eigenaar of beheerder kan de limiet wijzigen in Serverinstellingen > Google-apps.",
  "error.backend.googleAppsNoCredits":
    "{service} is gestopt: deze server heeft niet genoeg credits voor meer aanroepen van Google-apps. Een eigenaar of beheerder kan credits kopen in Serverinstellingen > Google-apps.",
  "error.backend.googleAppsCreditsUnavailable":
    "OpenBot kan nu geen credits krijgen voor aanroepen van {service}. Probeer het later opnieuw.",
  "error.backend.googleAppsMonthlyLimit":
    "Deze server heeft deze maand geen betaalde aanroepen van Google-apps meer. Voeg credits toe en probeer het opnieuw.",
  "error.backend.mcpSignInAppRefused":
    "De inlogserver heeft de inlog-app van deze server niet geaccepteerd. Controleer de client-ID en het clientgeheim van de inlog-app en log daarna opnieuw in.",
  "error.backend.mcpSignInAppSecretMissing":
    "De inlogserver heeft een clientgeheim nodig. Voer het clientgeheim in bij de inlog-app van deze server en log daarna opnieuw in.",
  "error.backend.mcpCommandNotFound": "Opdracht niet gevonden: {command}",
  "error.backend.mcpProviderLimit":
    "Deze agent kan maar een beperkt aantal MCP-servers gebruiken. Zet een MCP-server uit die de agent niet nodig heeft om deze server te gebruiken.",
  "error.backend.mcpRegistrationRefused":
    "De inlogserver accepteert OpenBot nog niet als app. Dit ligt niet aan je account. Gebruik een andere manier om te verbinden, zoals een lokale MCP-server.",
  "error.backend.mcpRegistrationUnavailable":
    "De inlogserver kan OpenBot niet als app registreren. Dit ligt niet aan je account. Sla deze server op in Marktplaats, Apps, en voeg er daarna een inlog-app aan toe om te verbinden.",
  "error.backend.mcpSignInAppNeeded":
    "De inlogserver kan OpenBot niet als app registreren. Dit ligt niet aan je account. Open deze server in Marktplaats, Apps, klik op Verbinding testen en voeg daarna een inlog-app toe om te verbinden.",
  "error.backend.mcpSignInAbandonedGeneric": "Het inloggen is afgebroken.",
  "error.backend.mcpSignInForgotten": "De MCP-inlog is vergeten terwijl deze bezig was.",
  "error.backend.mcpSignInAbandoned": "Het inloggen bij MCP is afgebroken.",
  "error.backend.mcpSignInNoBrowser": "Deze MCP-inlog kan geen browser openen.",
  "error.backend.mcpSignInNotWebPage": "Het inlogadres is geen webpagina.",
  "error.backend.mcpSignInRequired":
    "Deze server vraagt je om in te loggen. Kies Inloggen om verder te gaan in je browser.",
  "error.backend.mcpSignInOnHost": "Deze server vraagt om in te loggen. Log in via OpenBot op de hostcomputer.",
  "error.backend.mcpSignInNeedsHttps":
    "Deze server vraagt om in te loggen, en OpenBot logt alleen in via https. Wijzig de URL in {url}.",
  "error.backend.mcpSignInOtherAddress":
    "Deze server meldt alleen aan op {url}. Wijzig de URL in dit adres en meld je daarna opnieuw aan.",
  "error.backend.mcpSignInCancelled": "Het inloggen is geannuleerd.",
  "error.backend.mcpSignInTimedOut": "Het inloggen is niet afgerond in de browser.",
  "error.backend.mcpSignInRefused": "De inlogpagina weigerde de toegang. Log opnieuw in.",
  "error.backend.mcpSignInResponseTimedOut": "Het antwoord op het inloggen kwam niet op tijd.",
  "error.backend.mcpSignInMetadataUnreadable":
    "OpenBot kon de inloggegevens van deze server niet lezen. Controleer het serveradres en probeer het opnieuw.",
  "error.backend.mcpSignInAnswerUnreadable":
    "De inlogserver stuurde een antwoord dat OpenBot niet kan lezen. Als de dienst je een API-sleutel of token geeft, voeg die dan toe aan de instellingen van deze server en test de verbinding opnieuw.",
  "error.backend.mcpServerExited":
    "De server is gestopt voordat hij antwoordde. Voer de opdracht uit in een terminal om de fout te zien.",
  "error.backend.mcpServerExitedWithOutput": "De server is gestopt voordat hij antwoordde. Hij schreef: {detail}",
  "error.backend.mcpServerDownloadFailed":
    "De server is niet gestart, omdat de download is mislukt. Controleer de internetverbinding en probeer het opnieuw.",
  "error.backend.mcpServerFailedToStart": "De server is niet gestart: {reason}",
  "error.backend.mcpServerProgramMissing":
    "OpenBot kon de MCP-server {name} niet starten, omdat het programma ervan niet is geïnstalleerd op de computer waarop OpenBot draait. Installeer de app die {name} levert op die computer, of zet {name} uit in Marktplaats, Apps.",
  "error.backend.mcpServerToolSchemaUnsupported":
    "{provider} kan de MCP-server {name} niet gebruiken, omdat de tool {tool} een invoerformaat heeft dat {provider} niet ondersteunt. {provider}-agenten werken zonder {name}. Agenten met andere providers kunnen hem nog gebruiken.",
  "error.backend.mcpServerToolCheckPending":
    "{provider}-agenten gebruiken de MCP-server {name} niet in deze chat, omdat {name} zijn toollijst niet op tijd heeft gestuurd. Een latere chat kan {name} gebruiken zodra OpenBot de tools heeft gecontroleerd.",
  "error.backend.mcpServerStartAbandoned":
    "{provider} stopte met wachten voordat de server was gestart, dus de agents ervan krijgen de tools van deze server niet.",
  "error.backend.mcpServerStoppedDuringCall": "De MCP-server stopte voordat hij op deze aanroep antwoordde.",
  "error.backend.mcpToolSchemaRefused":
    "De tool {tool} heeft een invoerformaat dat deze provider niet kan lezen. Agents met andere providers krijgen de server nog steeds.",
  "error.backend.mcpServerSignInForProvider":
    "{provider} kon de MCP-server {name} niet gebruiken, omdat de server om inloggen vraagt. Open {name} in Marktplaats, Apps, en kies Inloggen.",
  "error.backend.mcpServerKeyForProvider":
    "{provider} kon de MCP-server {name} niet gebruiken, omdat de server om een sleutel vraagt. Open {name} in Marktplaats, Apps, kies Bewerken en vul bij Headers de juiste sleutel in.",
  "error.backend.mcpServerFailedForProvider":
    "{provider} kon de MCP-server {name} niet starten. Open {name} in Marktplaats, Apps, en kies Verbinding testen om de oorzaak te zien.",
  "error.backend.mcpServerFailedInProvider":
    "{provider} kon de MCP-server {name} niet starten. De tools ervan zijn niet beschikbaar voor {provider}. {provider} start de server zelf, dus de verbindingstest in OpenBot kan slagen. Begin een nieuwe chat om het opnieuw te proberen.",
  "error.backend.mcpServerTimedOutInProvider":
    "{provider} kon de MCP-server {name} niet starten, omdat de server niet op tijd antwoordde. Begin een nieuwe chat om het opnieuw te proberen.",
  "error.backend.mcpServerUnavailableInProvider":
    "{provider} kon de MCP-server {name} niet starten, omdat de server nu niet beschikbaar is. Wacht een paar minuten en begin dan een nieuwe chat om het opnieuw te proberen.",
  "error.backend.mcpServerUnreachableInProvider":
    "{provider} kon de MCP-server {name} niet bereiken. Open {name} in Marktplaats, Apps, en controleer of het adres klopt en of de server draait. Begin daarna een nieuwe chat om het opnieuw te proberen.",
  "error.backend.mcpServerProgramNotFoundForProvider":
    "{provider} kon de MCP-server {name} niet starten, omdat OpenBot het programma ervan niet heeft gevonden. Start een nieuwe chat om het opnieuw te proberen. Start hij nog steeds niet, open dan {name} in Marktplaats, Apps, kies Bewerken en controleer de opdracht.",
  "error.backend.mcpServerNameConflictForProvider":
    "{provider} kan de MCP-server {name} niet gebruiken, omdat een andere MCP-server voor {provider} dezelfde naam heeft. Open {name} in Marktplaats, Apps, kies Bewerken en geef hem een andere naam.",
  "error.backend.mcpServerWorkingDirectoryForProvider":
    "{provider} kan de MCP-server {name} niet starten, omdat {provider} geen server in een werkmap kan starten. Agenten met andere providers kunnen {name} nog gebruiken.",
  "error.backend.mcpServerOverLimitForProvider":
    "{provider}-agenten krijgen de MCP-server {name} niet, omdat ze maar een beperkt aantal MCP-servers kunnen gebruiken. Zet een MCP-server uit die de agenten niet nodig hebben om {name} te gebruiken.",
  "error.backend.mcpServerConnectionForProvider":
    "{provider} kon de MCP-server {name} niet gebruiken, omdat OpenBot de verbinding niet kon voorbereiden. Start OpenBot opnieuw en probeer het nog eens.",
  "error.backend.githubToolsNotStarted":
    "{provider} kon de GitHub-tools niet ophalen, omdat GitHub niet antwoordde. Open GitHub in Marktplaats, Apps, en verbind het opnieuw als daarom wordt gevraagd. Begin daarna een nieuwe chat om het opnieuw te proberen.",
  "error.backend.computerUseNotStarted":
    "{provider} kon PC-besturing niet starten, dus agents kunnen nu geen andere apps gebruiken. Begin een nieuwe chat om het opnieuw te proberen. Als het weer mislukt, start OpenBot opnieuw en controleer de instelling in Instellingen, PC-besturing.",
  "error.backend.mcpOAuthProxyUnavailable":
    "OpenBot kon de lokale inlogverbinding voor deze server niet starten. Start OpenBot opnieuw en probeer het nog eens.",
  "error.backend.mcpOAuthSignInNeeded":
    "De inlog bij deze MCP-server is verlopen. De gebruiker moet opnieuw inloggen in OpenBot.",
  "error.backend.mcpServerUnreachable": "OpenBot kan de server niet bereiken. Controleer de URL en je netwerk.",
  "error.backend.mcpServerCertificateUntrusted":
    "OpenBot vertrouwt het beveiligingscertificaat van deze server niet. Zorg dat de computer waarop OpenBot draait het vertrouwt. Heb je het vertrouwd nadat OpenBot was gestart, sluit OpenBot dan op die computer af en open het opnieuw.",
  "error.backend.mcpLocalServerOff":
    "Er reageert geen server op {address} op deze computer. Start de server, of zet hem aan in de app die hem draait, en probeer het opnieuw.",
  "error.backend.mcpServerBlocked":
    "Deze computer heeft de verbinding met de server geblokkeerd. Controleer je firewall of beveiligingssoftware en probeer het opnieuw.",
  "error.backend.mcpServerIncompatible":
    "Er reageerde iets op dit adres, maar niet als MCP-server via Streamable HTTP. Controleer de URL en werk de app bij die de server draait.",
  "error.backend.mcpServerKeyNotAccepted":
    "De server heeft de API-sleutel niet geaccepteerd. Controleer de sleutel en probeer het opnieuw.",
  "error.backend.mcpRemoteBridge":
    "{reason} Deze opdracht draait de mcp-remote-brug. Kies in plaats daarvan Streamable HTTP met de URL {url}, dan logt OpenBot je in.",
  "error.backend.oauthNotHttps": "Het OAuth-endpoint {origin} is geen https, dus de inloggegevens zijn niet verstuurd.",
  "error.backend.oauthTooManyRedirects": "Het OAuth-endpoint heeft te vaak doorgestuurd.",
  "error.backend.oauthRedirectOrigin":
    "Het OAuth-endpoint stuurde door naar {origin}, dus de inloggegevens zijn niet doorgegeven.",
  "error.backend.oauthTimedOut": "Het OAuth-endpoint {origin} gaf niet op tijd antwoord.",
  "error.backend.oauthResponseTooLarge": "Het OAuth-endpoint {origin} stuurde een te groot antwoord.",
  "error.backend.oauthResponseUnreadable": "Het antwoord van het OAuth-endpoint {origin} kon niet worden gelezen.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "Het OAuth-endpoint {origin} staat op een privénetwerk, maar de MCP-server is openbaar, dus de inloggegevens zijn niet verstuurd.",
  "error.backend.sidebarSectionLimit": "Een server kan maximaal {limit} zijbalksecties hebben.",
  "error.backend.sectionNameRequired": "Een naam voor de sectie is verplicht.",
  "error.backend.sectionNameTooLong": "De naam van de sectie is te lang.",
  "error.backend.sidebarFolderTooDeep": "Mappen kunnen maar drie niveaus diep zijn.",
  "error.backend.sidebarFolderMoveInvalid": "Deze map kan daar niet naartoe worden verplaatst.",
  "error.backend.libraryFolderName": "Een mapnaam moet 1 tot {limit} tekens hebben.",
  "error.backend.libraryFolderLimit": "Een server kan maximaal {limit} bibliotheekmappen hebben.",
  "error.backend.libraryFolderFileLimit": "Er staan te veel bestanden in bibliotheekmappen.",
  "error.backend.libraryFolderTooDeep": "Bibliotheekmappen kunnen maar {limit} niveaus diep gaan.",
  "error.backend.libraryFolderGone": "De map bestaat niet of is al verwijderd.",
  "error.backend.libraryFolderOtherAgent": "Een bestand kan alleen naar een map van zijn agent.",
  "error.backend.libraryFolderMoveInvalid": "Deze map kan daar niet naartoe worden verplaatst.",
  "error.backend.dashboardCardLimit": "Het Dashboard kan maar {limit} kaarten bevatten.",
  "error.backend.dashboardCardGone": "De kaart bestaat niet of is al verwijderd.",
  "error.backend.customWidgetLimit": "Deze server kan maar {limit} widgets voor het beginscherm bewaren.",
  "error.backend.customWidgetGone": "De widget bestaat niet of is al verwijderd.",
  "error.backend.customWidgetPictureGone": "De afbeelding van de widget bestaat niet of is al vervangen.",
  "error.backend.dashboardCardSize": "De kaart kan deze grootte niet hebben.",
  "error.backend.dashboardChart": "De grafiek op de kaart is ongeldig.",
  "error.backend.dashboardContent": "De titel of inhoud van de kaart is leeg of te lang.",
  "error.backend.dashboardRefresh":
    "De automatische update heeft een opdracht en een interval van 10 seconden tot 1 dag nodig.",
  "error.backend.dashboardPageLimit": "Het Dashboard kan maar {limit} pagina's bevatten.",
  "error.backend.dashboardPageGone": "De pagina bestaat niet of is al verwijderd.",
  "error.backend.dashboardPagePublishUnavailable": "Meld je aan bij OpenBot om een pagina te publiceren.",
  "error.backend.dashboardPageContent":
    "De titel of tekst van de pagina is leeg of te lang, of de bronnen of routine zijn ongeldig.",
  "error.backend.dashboardPageMasked":
    "OpenBot verbergt geheimen wanneer het een pagina toont en zou een deel van de tekst in {field} verbergen op regel {line}, teken {column}. Daar kan een opgeslagen wachtwoord, pincode of sleutel deel zijn van een woord of een kleur, of kan een veld een geheime naam hebben zoals key. Wijzig dat deel en schrijf de pagina daarna opnieuw.",
  "error.backend.workflowFolderLimit": "Een server kan maximaal {limit} workflowmappen hebben.",
  "error.backend.workflowFolderPlacementLimit": "Er staan te veel workflows in mappen.",
  "error.backend.sectionNameDuplicate": "Namen van secties moeten uniek zijn.",
  "error.backend.directMessageRequired": "Schrijf eerst een bericht.",
  "error.backend.directMessageTooLong": "Een direct bericht kan maximaal {limit} tekens hebben.",
  "error.backend.directMessageSelf": "Je kunt geen direct bericht naar jezelf sturen.",
  "error.backend.readBoundaryUnavailable": "De leesgrens is niet meer beschikbaar.",
  "error.backend.sharedFileOutside": "Een gedeeld bestand moet in de gedeelde map staan.",
  "error.backend.sharedPathIsFolder": "Het gedeelde pad is een map, geen bestand.",
  "error.backend.pathIsFolder":
    "Deze link verwijst naar een map, niet naar een bestand. Vraag de agent om een link naar een bestand in de map.",
  "error.backend.spreadsheetTooLarge": "Deze werkmap is te groot om hier te bewerken. Open hem in een andere app.",
  "error.backend.spreadsheetSheetMissing": "Dit blad staat niet meer in de werkmap. Open het bestand opnieuw.",
  "error.backend.spreadsheetEditFailed": "OpenBot kon deze werkmap niet wijzigen.",
  "error.backend.sharedPathNotFile": "Het gedeelde pad is geen bestand.",
  "error.backend.workspaceFileOutside": "Een werkruimtebestand moet in de werkruimte van de agent staan.",
  "error.backend.workspacePathNotFile": "Het werkruimtepad is geen bestand.",
  "error.backend.workspacePathNotDirectory": "Het werkruimtepad is geen map.",
  "error.backend.workspacePathMissing": "Er bestaat niets op {path} in de werkruimte {root} van de agent.",
  "error.backend.workspacePathMissingForMember": "Er bestaat niets op {path} in de werkruimte van de agent.",
  "error.backend.useChannelTaskControls": "Gebruik de knoppen voor kanaaltaken voor deze opdracht.",
  "error.backend.editFinished": "Deze wijziging is al klaar.",
  "error.backend.editCancelled": "Deze wijziging is geannuleerd, dus het bericht behoudt de oorspronkelijke tekst.",
  "error.backend.editSaved": "Deze wijziging is al opgeslagen.",
  "error.backend.editSavedDifferent":
    "Deze wijziging is al opgeslagen met een andere inhoud. Je wijzigingen zijn niet opgeslagen.",
  "error.backend.useChannelTaskControlsWork": "Gebruik de knoppen voor kanaaltaken voor werk in een kanaal.",
  "error.backend.steerTurnChanged": "De actieve beurt is gewijzigd voordat dit bericht kon bijsturen.",
  "error.backend.steerUnsupported":
    "Deze aanbieder kan een lopende beurt niet bijsturen. Je bericht blijft in de wachtrij.",
  "error.backend.steerRoutineRun": "Er draait nu een routine. Je bericht blijft in de wachtrij en start na de routine.",
  "error.backend.steerQueuedOnly": "Alleen berichten in de wachtrij kunnen bijsturen.",
  "error.backend.promptInactive": "Deze prompt is niet meer actief.",
  "error.backend.promptAnswerMismatch": "Een antwoord op de prompt past niet bij een actieve vraag.",
  "error.backend.uiBlockAnswerInvalid": "Dit antwoord past niet bij het blok van de agent.",
  "error.backend.uiBlockActionNotAllowed": "Alleen de eigenaar van de server of een beheerder kan deze actie kiezen.",
  "error.backend.approvalInactive": "Deze goedkeuring is niet meer actief.",
  "error.backend.approvalOwnerOnly": "Alleen de eigenaar van de server kan deze actie goedkeuren.",
  "error.backend.feedbackNeedsPhone":
    "Alleen de OpenBot-app op de telefoon kan dit rapport sturen, omdat die de versie en het ondersteuningslog van de telefoon toevoegt. Open deze chat op de telefoon. Zie je dit bericht daar, werk dan de telefoon-app bij.",
  "error.backend.takeoverInactive": "Deze overname van de browser is niet meer actief.",
  "error.backend.authSubmitting": "De verificatie wordt al verstuurd.",
  "error.backend.apiKeyListFailed": "OpenBot kon de opgeslagen API-sleutels niet lezen.",
  "error.backend.apiKeySaveFailed": "OpenBot kon de API-sleutel niet opslaan. Probeer het opnieuw.",
  "error.backend.apiKeySaving": "De API-sleutel wordt al opgeslagen.",
  "error.backend.apiKeyAnswerUnreadable":
    "OpenBot kon de API-sleutel niet lezen. Voer een sleutel van maximaal 8.000 tekens in en kies wie hem mag gebruiken.",
  "error.backend.vaultItemSaving": "Het Kluis-item wordt al opgeslagen.",
  "error.backend.authRequestInactive": "Dit beveiligde verificatieverzoek is niet meer actief.",
  "error.backend.secureAuthUnavailable": "Beveiligde verificatie is niet beschikbaar.",
  "error.backend.browserUrlRequired": "Een URL voor de browser is verplicht.",
  "error.backend.browserUrlTooLong": "De URL voor de browser is te lang.",
  "error.backend.browserTabLimit": "De browser kan maximaal {limit} open tabbladen hebben.",
  "error.backend.browserProfileMissing":
    "Het browserprofiel van deze agent bestaat niet meer. Kies een ander profiel in de instellingen van de agent.",
  "error.backend.browserProfileNotFound": "Dit browserprofiel bestaat niet meer.",
  "error.backend.browserProfileNameTaken": "Er bestaat al een browserprofiel met deze naam.",
  "error.backend.browserSessionInUse": "Een tabblad gebruikt deze browsersessie nog. Probeer het opnieuw.",
  "error.backend.browserProfileLimit": "Je kunt maximaal {limit} browserprofielen hebben.",
  "error.backend.browserProxyNotFound": "Deze proxy bestaat niet meer.",
  "error.backend.browserProxyAddressInvalid":
    "Typ een proxyadres zoals socks5://host:1080 of http://user:password@host:3128.",
  "error.backend.browserProxyLimit": "Je kunt maximaal {limit} proxy's hebben.",
  "error.backend.browserProxyTaken": "Er bestaat al een proxy met dit adres.",
  "error.backend.browserProxyChanged":
    "Deze proxy is gewijzigd nadat je hem opende. Bekijk hem opnieuw en probeer het nog eens.",
  "error.backend.browserProxyUnreachable": "De proxy {name} reageert niet, dus de pagina is niet geopend.",
  "error.backend.browserProxySignInRefused":
    "De proxy {name} heeft de aanmelding geweigerd, dus de pagina is niet geopend.",
  "error.backend.browserSystemProxyFailed":
    "De proxy in de instellingen van de computer waarop OpenBot draait reageert niet of heeft de verbinding geweigerd, dus de pagina is niet geopend. Controleer de proxy-instellingen van die computer.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "De site of de proxy in de instellingen van de computer waarop OpenBot draait heeft de verbinding zonder antwoord gesloten, dus de pagina is niet geopend. Als geen enkele site opent, controleer dan de proxy-instellingen van die computer.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "De site of de proxy van dit browserprofiel heeft de verbinding zonder antwoord gesloten, dus de pagina is niet geopend. Als geen enkele site opent, controleer dan de proxy van het profiel.",
  "error.backend.browserProxyComputerUnreachable":
    "De computer van dit profiel reageert niet, dus de pagina is niet geopend.",
  "error.backend.browserProxyMemberComputerOffline":
    "De computer van {name} is offline, dus de pagina is niet geopend. Open OpenBot op die computer. Een eigenaar of beheerder kan de proxy van dit browserprofiel ook op ‘Automatisch’ zetten.",
  "error.backend.browserProxyComputerOffline":
    "De computer van dit profiel is offline, dus de pagina is niet geopend. Open OpenBot op die computer. Een eigenaar of beheerder kan de proxy van dit browserprofiel ook op ‘Automatisch’ zetten.",
  "error.backend.browserProxyComputerSiteNotFound":
    "De computer van dit profiel vindt deze site niet, dus de pagina is niet geopend. Controleer het adres. Als geen enkele site opent, controleer dan de internetverbinding van die computer.",
  "error.backend.browserProxyComputerSiteNoAnswer":
    "Deze site reageert niet op de computer van dit profiel, dus de pagina is niet geopend. Probeer het later opnieuw. Als geen enkele site opent, controleer dan de internetverbinding van die computer.",
  "error.backend.browserProxyComputerLocalAddress":
    "De computer die dit profiel gebruikt, opent alleen openbare sites. Hij opent geen adressen in een lokaal netwerk, dus de pagina is niet geopend.",
  "error.backend.browserCertificateUntrusted":
    "Het beveiligingscertificaat van deze site wordt niet vertrouwd, dus de pagina is niet geopend.",
  "error.backend.browserLowMemory":
    "Deze server heeft weinig geheugen, dus de browser kan geen tabblad meer openen. Sluit een tabblad, of wacht tot andere agents klaar zijn.",
  "error.backend.browserNoMemory":
    "Deze server heeft bijna geen geheugen meer, dus de browser kan nu geen tabblad openen. Wacht tot andere agents klaar zijn en probeer het dan opnieuw.",
  "error.backend.browserOpenFailed": "Kan {url} niet openen: {reason}",
  "error.backend.popupSecureInput":
    "Pop-ups worden geblokkeerd tijdens beveiligde invoer. Rond de beveiligde invoer af of annuleer deze, en probeer het opnieuw vanaf de pagina.",
  "error.backend.popupUnsupportedType":
    "Dit type pop-up wordt niet ondersteund. Gebruik een gewone link of inlogknop op de pagina.",
  "error.backend.popupUnsupportedAddress":
    "Deze pop-up gebruikt een adres dat niet wordt ondersteund. Gebruik een inlogoptie via HTTP of HTTPS op de pagina.",
  "error.backend.popupTabLimit":
    "Het maximumaantal browsertabbladen is bereikt. Sluit een tabblad en probeer het opnieuw vanaf de pagina.",
  "error.backend.popupLoadFailed":
    "De pop-up kon niet laden. Probeer opnieuw in te loggen vanaf de oorspronkelijke pagina.",
  "error.backend.browserTabNotFound": "Browsertabblad niet gevonden.",
  "error.backend.authActive": "Verificatie is al actief.",
  "error.backend.authWebPageRequired": "Beveiligde verificatie vereist HTTP/HTTPS.",
  "error.backend.authDigitsRange": "Verificatiecodes moeten 4–12 cijfers hebben.",
  "error.backend.authExpired": "Het verificatieverzoek is verlopen.",
  "error.backend.authDigitsRequired": "Voer het gevraagde aantal cijfers in.",
  "error.backend.browserViewProtected": "De browserweergave is beveiligd tijdens de verificatie.",
  "error.backend.browserPreviewPageChanged":
    "De browserpagina is gewijzigd tijdens de voorvertoning. Probeer het opnieuw.",
  "error.backend.browserInputProtected": "Browserinvoer is beveiligd tijdens de verificatie.",
  "error.backend.mcpServerHttpCredentials":
    "De server antwoordde met {status}. Controleer de API-sleutel of andere inloggegevens.",
  "error.backend.mcpServerHttpUrl":
    "De server antwoordde met {status}. Controleer de URL. De link kan onjuist, verlopen of verwijderd zijn.",
  "error.backend.mcpServerTemporaryFailure": "{host} heeft nu een probleem. Probeer het over een paar minuten opnieuw.",
  "error.backend.mcpServerBlocksNetwork":
    "{host} blokkeert verbindingen vanaf het netwerk van de computer waarop OpenBot draait. Opnieuw inloggen helpt niet. Probeer het later opnieuw of gebruik een ander netwerk.",
  "error.backend.mcpServerBearerKey":
    "Deze server gebruikt een API-sleutel, geen aanmelding. Zet bij Headers de sleutel op Authorization en de waarde op Bearer, een spatie en je API-sleutel.",
  "error.backend.mcpSignInAppUrl": "De inlogapp heeft een geldige server-URL nodig.",
  "error.backend.mcpSignInAppClientId": "Voer de client-ID van de inlogapp in.",
  "error.backend.mcpSignInAppIssuerChanged":
    "De inlogserver van deze MCP-server is gewijzigd, dus OpenBot heeft de inlogapp niet verstuurd. Als de wijziging klopt, verwijder je de inlogapp en voeg je deze opnieuw toe.",
  "error.backend.mcpSignInAppNoServer": "Sla deze MCP-server op als URL-server voordat je een inlogapp toevoegt.",
  "error.backend.mcpSignInAppUnavailable": "Deze computer kan geen inlogapp bewaren.",
  "error.backend.taskMoveRefused":
    "Alleen een bericht dat je alleen naar deze agent hebt gestuurd, kan als taak draaien.",
  "error.backend.taskNotFound": "Deze taak is niet beschikbaar.",
  "error.backend.taskClosed": "Deze taak is gesloten. Open de taak opnieuw om een bericht te sturen.",
  "error.backend.taskStillRunning": "Deze taak draait nog. Wacht tot de taak stopt en sluit hem dan.",
  "error.backend.threadNotFound": "Deze thread is niet beschikbaar.",
  "error.backend.threadStillRunning": "Deze thread draait nog. Stop de thread en probeer het opnieuw.",
  "error.backend.threadArchived": "Deze thread is gearchiveerd. Herstel de thread om een bericht te sturen.",
  "error.backend.threadTitleRequired": "Geef de thread een korte titel.",
  "error.backend.threadOpenLimitReached":
    "Deze agent heeft {count} open threads. Archiveer een thread en start of herstel dan een andere.",
  "error.backend.threadRemoteUnsupported": "Threads zijn alleen beschikbaar voor agents op deze computer.",
  "error.backend.branchSourceBusy": "Stop de huidige beurt voordat je een aftakking van deze chat maakt.",
  "error.backend.branchMessageNotFound": "Je kunt alleen aftakken vanaf een voltooid antwoord van de agent.",
  "error.backend.branchRemoteUnsupported": "Aftakkingen zijn alleen beschikbaar voor agents op deze computer.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "Vraag de agent om deze melding te verwijderen.",
  "error.backend.threadMoveRefused":
    "Alleen een bericht dat je alleen naar deze agent hebt gestuurd, kan in een nieuwe thread draaien.",
  "error.backend.taskTitleRequired": "Geef de taak een korte titel.",
  "error.backend.taskToolInvalid":
    "Geef de taak een titel van maximaal 120 tekens en een korte opdracht die zegt wat er moet gebeuren.",
  "error.backend.taskControlInvalid":
    "Geef de taskId van een taak die je hebt gestart. Een bericht heeft ook tekst nodig.",
  "error.backend.taskOwnChatOnly":
    "Start een taak alleen vanuit je eigen chat. Een kanaal, een berichtengesprek of een andere taak kan er geen starten.",
  "error.backend.taskUnfinishedLimit":
    "Deze agent heeft al {count} onvoltooide taken. Start een nieuwe taak wanneer er een klaar is.",
  "error.backend.taskOpenLimitReached":
    "Deze agent heeft {count} open taken. Sluit een taak en start of open dan een andere.",
  "error.backend.taskRemoteUnsupported": "Taken zijn alleen beschikbaar voor agents op deze computer.",
  "error.backend.taskMessageFailed": "OpenBot kon het bericht niet naar de taak sturen. Probeer het later opnieuw.",
  "error.backend.taskStartFailed": "OpenBot kon de taak niet starten. Doe het werk in plaats daarvan in deze beurt.",
  "error.backend.uiBlockActionRunning": "OpenBot is hier nog mee bezig. Wacht tot het klaar is.",
  "error.backend.gmailDraftChanged":
    "Het concept is gewijzigd nadat OpenBot het liet zien, dus het is niet verzonden. Vraag de agent het opnieuw te tonen.",
  "error.backend.gmailSendFailed": "Gmail heeft het concept niet verzonden: {reason}",
  "error.backend.outlookSendFailed": "Outlook heeft het concept niet verzonden: {reason}",
  "error.backend.memorySourceSignedOut":
    "{name} is niet ingelogd voor deze agent. Vraag de gebruiker om opnieuw in te loggen in je instellingen.",
  "error.backend.memorySourceUnavailable":
    "{name} is niet beschikbaar voor deze agent. Vraag de gebruiker om opnieuw verbinding te maken in je instellingen.",
  "error.backend.webhookDomainInvalid": "Voer een domeinnaam in, bijvoorbeeld hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "OpenBot kon https://{domain} niet bereiken. Controleer het DNS-record en het TLS-certificaat en probeer het opnieuw.",
  "error.backend.webhookDomainNotForwarded":
    "{domain} stuurt webhookverzoeken niet ongewijzigd naar hooks.openbot.run. Controleer de proxy en probeer het opnieuw.",
  "error.backend.dashboardPageChanged": "De dashboardpagina is gewijzigd. Controleer deze en probeer het opnieuw.",
} as const satisfies PartialTranslation<typeof source>;
