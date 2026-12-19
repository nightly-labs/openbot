import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot kon geen MCP-servers registreren in de configuratie van Codex. Controleer of je Codex-config.toml geldig en beschrijfbaar is en start OpenBot opnieuw.",
  "error.provider.computerUseConfig":
    "OpenBot kon Computerbesturing niet registreren in de configuratie van Codex. Controleer of je Codex-config.toml geldig en beschrijfbaar is en start OpenBot opnieuw. Je kunt Computerbesturing uitzetten in de instellingen van de teamgenoot om zonder door te gaan.",
  "error.provider.codexUnresponsive": "Codex reageerde niet meer, dus OpenBot heeft het proces beëindigd.",
  "error.provider.acpUnresponsive": "{provider} reageerde niet op tijd, dus OpenBot heeft het proces beëindigd.",
  "error.provider.acpSignInLost":
    "{provider} is zijn aanmelding kwijt, dus OpenBot heeft het proces beëindigd. Stuur je bericht opnieuw.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} heeft een bericht geweigerd, dus OpenBot heeft het proces beëindigd. Stuur je bericht opnieuw.",
  "error.provider.acpServerLost": "{provider} heeft de verbinding verloren. Stuur je bericht opnieuw.",
  "error.provider.acpServerLostEnded":
    "{provider} heeft de verbinding verloren, dus OpenBot heeft het proces beëindigd.",
  "error.provider.acpSettingsTimedOut": "{provider} reageerde niet op tijd. Probeer het zo opnieuw.",
  "error.provider.acpPlanUsedUp":
    "{provider} meldt dat je abonnement op is. Kies een ander model of upgrade je {provider}-abonnement.",
  "error.provider.acpMcpNotLoaded":
    "{provider} heeft de tools van OpenBot niet geladen, dus deze agent kan ze niet gebruiken en zijn teamgenoten niet bereiken. Een teambeleid van {provider} kan lokale MCP-servers blokkeren. Vraag je teambeheerder om ze toe te staan en probeer het opnieuw.",
  "error.provider.acpToolsNotLoaded":
    "{provider} heeft dit bericht zonder de tools van OpenBot uitgevoerd, dus de agent kon zijn teamgenoten niet bereiken, de browser niet gebruiken en geen bestanden bijvoegen. Probeer het opnieuw.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} kon de MCP-server {name} niet starten, dus het antwoord is gestopt. Deze server staat in je eigen {provider}-instellingen, niet in OpenBot. Verwijder of herstel de server daar en start dan een nieuwe chat.",
  "error.provider.endpointsReadOnly":
    "De opgeslagen endpoints zijn geschreven door een nieuwere versie van OpenBot, of het bestand kan niet worden gelezen. Werk OpenBot bij om ze te wijzigen.",
  "error.provider.endpointNoSecureStorage":
    "Deze computer heeft geen beveiligde opslag, dus een API-sleutel of header kan niet worden opgeslagen. Verwijder ze, of gebruik een endpoint dat geen inloggegevens nodig heeft.",
  "error.provider.endpointDuplicate":
    "Er is al een endpoint met deze aanbieder-ID opgeslagen. Verwijder het eerst, of gebruik een andere ID.",
  "error.provider.endpointNotSaved": "Dit endpoint is niet opgeslagen. Vernieuw de lijst en probeer het opnieuw.",
  "error.provider.endpointKeyForNewAddress":
    "Het adres heeft een nieuwe host of poort. Voer de API-sleutel en de headers opnieuw in, zodat de opgeslagen gegevens er niet naartoe gaan.",
  "error.provider.endpointSecretUnreadable":
    "Deze computer kan de opgeslagen API-sleutel en headers niet lezen. Voer de API-sleutel en de headers opnieuw in, zodat er niets verloren gaat.",
  "error.provider.discoveryTimeout": "{host} reageerde niet op tijd.",
  "error.provider.discoveryUnreachable": "OpenBot kon geen verbinding maken met {host}.",
  "error.provider.discoveryRedirect":
    "{host} stuurde een doorverwijzing. Voer het uiteindelijke adres van de server in.",
  "error.provider.discoveryRefused": "{host} heeft het verzoek geweigerd. Controleer de API-sleutel en de headers.",
  "error.provider.discoveryHttp": "{host} antwoordde met HTTP {status}.",
  "error.provider.discoveryTooLarge": "De modellenlijst van {host} is te groot.",
  "error.provider.discoveryInvalid": "{host} stuurde geen OpenAI-compatibele modellenlijst.",
  "error.provider.detectionSettingsReadOnly":
    "De detectie-instellingen zijn geschreven door een nieuwere versie van OpenBot, of het bestand kan niet worden gelezen. Werk OpenBot bij om ze te wijzigen.",
  "error.provider.detectionEntryInvalid":
    "Een adres moet een http://- of https://-URL zonder wachtwoord zijn, en een map moet een absoluut pad zijn.",
  "error.provider.detectionEntriesTooMany": "Er zijn te veel adressen of mappen.",
  "error.provider.credentialFileUnreadable": "Het bestand met inloggegevens van de aanbieder is onleesbaar.",
  "error.provider.credentialFileTooLarge": "Het bestand met inloggegevens van de aanbieder is te groot.",
  "error.provider.environmentNameInvalid":
    "{name} is geen geldige variabelenaam. Gebruik letters, cijfers en _, en begin niet met een cijfer.",
  "error.provider.environmentNameReserved": "OpenBot stelt {name} in voor deze provider. Verwijder deze variabele.",
  "error.provider.environmentNameDuplicate": "{name} staat meer dan één keer in de lijst.",
  "error.provider.environmentValueTooLong": "De waarde van {name} is te lang.",
  "error.provider.environmentTooMany": "Een provider kan hoogstens {limit} variabelen hebben.",
  "error.provider.environmentSecretsTooLarge":
    "De gevoelige waarden zijn samen te lang. Sla kortere of minder waarden op.",
  "error.provider.archiveSpecialFile": "Het runtime-archief bevat een link of speciaal bestand.",
  "error.provider.archiveUnsafePath": "Het runtime-archief bevat een onveilig pad.",
  "error.provider.runtimeSpecialFile": "De runtime bevat een link of speciaal bestand.",
  "error.provider.codexArchivePath": "Het Codex-archief heeft een onverwacht pad.",
  "error.provider.codexVersionUnexpected": "Onverwachte versie van de Codex-runtime.",
  "error.provider.claudeArchivePath": "Het Claude-archief heeft een onverwacht pad.",
  "error.provider.claudePackageMismatch": "Het Claude-pakket komt niet overeen met de runtimecatalogus.",
  "error.provider.claudeChecksum": "Checksum van de Claude-runtime komt niet overeen.",
  "error.provider.claudeLicenseChecksum": "Checksum van de Claude-licentie komt niet overeen.",
  "error.provider.opencodeArchivePath": "Het OpenCode-archief heeft een onverwacht pad.",
  "error.provider.opencodePackageMismatch": "Het OpenCode-pakket komt niet overeen met de runtimecatalogus.",
  "error.provider.opencodeChecksum": "Checksum van de OpenCode-runtime komt niet overeen.",
  "error.provider.opencodeLicenseChecksum": "Checksum van de OpenCode-licentie komt niet overeen.",
  "error.provider.grokChecksum": "Checksum van de Grok-runtime komt niet overeen.",
  "error.provider.grokLicenseChecksum": "Checksum van de Grok-licentie komt niet overeen.",
  "error.provider.grokNoticesChecksum": "Checksum van de Grok-kennisgevingen komt niet overeen.",
  "error.provider.bunArchivePath": "Het Bun-archief heeft een onverwacht pad.",
  "error.provider.bunPackageMismatch": "Het Bun-pakket komt niet overeen met de runtimecatalogus.",
  "error.provider.bunChecksum": "Checksum van de Bun-runtime komt niet overeen.",
  "error.provider.bunLicenseChecksum": "Checksum van de Bun-licentie komt niet overeen.",
  "error.provider.bunxDamaged": "De runner van de Bun-pakketbeheerder ontbreekt of is beschadigd.",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot kon de releasebronnen van de aanbieder niet bereiken. Controleer de verbinding en probeer het opnieuw.",
  "error.provider.runtimesUnsupported": "Runtimes van aanbieders zijn niet beschikbaar op dit platform.",
  "error.provider.closing": "OpenBot wordt gesloten.",
  "error.provider.cliOverride": "Verwijder het expliciet ingestelde CLI-pad voordat je bijwerkt in OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "De update van de runtime is niet voltooid.",
  "error.provider.downloadHttp": "Download van de runtime is mislukt met HTTP {status}.",
  "error.provider.downloadNoData": "Download van de runtime gaf geen gegevens.",
  "error.provider.downloadStalled":
    "De download is gestopt omdat er een minuut lang geen gegevens binnenkwamen. Controleer de internetverbinding en probeer het opnieuw.",
  "error.provider.downloadUnreachable":
    "OpenBot kon een runtimebestand niet downloaden. Controleer de internetverbinding en probeer het opnieuw.",
  "error.provider.downloadSize": "De download van de runtime heeft een onverwachte grootte.",
  "error.provider.downloadIntegrity": "De download van de runtime heeft de integriteitscontrole niet doorstaan.",
  "error.provider.runtimeReplacing":
    "De runtime kon niet worden geïnstalleerd, omdat een andere instantie hem vervangt.",
  "error.provider.runtimeFilesInUse":
    "De runtime kon niet worden geïnstalleerd, omdat een ander programma de bestanden open heeft. Sluit het en probeer het opnieuw.",
  "error.provider.runtimeInstallFailed":
    "De download is voltooid, maar OpenBot kon de bestanden niet installeren. Antivirussoftware of een ander programma kan ze blokkeren. Probeer het opnieuw.",
  "error.provider.runtimeSetupFailed": "OpenBot kon het instellen niet voltooien. Probeer het opnieuw.",
  "error.provider.metadataHttp": "Download van de runtime-metadata is mislukt met HTTP {status}.",
  "error.provider.metadataIntegrity": "De runtime-metadata hebben de integriteitscontrole niet doorstaan.",
  "error.provider.diskSpace": "Er is niet genoeg vrije schijfruimte voor deze aanbieder.",
  "error.provider.unexpectedVersion": "De runtime van de aanbieder gaf een onverwachte versie.",
  "error.provider.metadataNoData": "Download van de runtime-metadata gaf geen gegevens.",
  "error.provider.metadataTooLarge": "De runtime-metadata zijn te groot.",
  "error.provider.requestFailed": "OpenBot kon {url} niet downloaden. {reason}",
  "error.provider.installRecordMismatch": "Het installatierecord van de runtime komt niet overeen.",
  "error.provider.runtimeChecksum": "Checksum van de runtime van de aanbieder komt niet overeen.",
  "error.provider.codexReleaseShape": "De Codex-release heeft een onverwachte vorm.",
  "error.provider.codexReleaseNoDownload": "De Codex-release heeft geen controleerbare download voor deze computer.",
  "error.provider.claudeReleaseShape": "De Claude-release heeft een onverwachte vorm.",
  "error.provider.grokReleaseVersion": "De Grok-release heeft een onverwachte versie.",
  "error.provider.blockedListShape": "De lijst met geblokkeerde versies heeft een onverwachte vorm.",
  "error.provider.releaseNoDownload": "De release van {name} heeft geen controleerbare download.",
  "error.provider.releaseSizeUnknown": "De grootte van de releasedownload is onbekend.",
  "error.provider.releaseMetadataNotObject": "De metadata van de release zijn geen JSON-object.",
  "error.provider.releaseCheckHttp": "De controle op releases is mislukt met HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "De metadata van de release zijn te groot.",
  "error.provider.idInvalid": "Een aanbieder-ID mag alleen kleine letters, cijfers, `-` of `_` bevatten.",
  "error.provider.baseUrlInvalid": "De basis-URL is geen URL.",
  "error.provider.baseUrlProtocol": "De basis-URL moet beginnen met http:// of https://.",
  "error.provider.baseUrlCredentials":
    "De basis-URL mag geen gebruikersnaam of wachtwoord bevatten. Zet de inloggegevens in een header.",
  "error.provider.modelsRequired": "Minstens één model is verplicht.",
  "error.provider.modelsTooMany": "Er zijn te veel modellen.",
  "error.provider.modelIdCharacter": "Een model-ID bevat een onbruikbaar teken.",
  "error.provider.modelIdDuplicate": "Twee modellen hebben dezelfde ID.",
  "error.provider.contextWindowInvalid":
    "Het contextvenster van een model moet een geheel aantal tokens zijn van {min} tot {max}.",
  "error.provider.maxOutputInvalid":
    "De maximale output van een model moet een geheel aantal tokens zijn van {min} tot {max}.",
  "error.provider.maxOutputAboveWindow": "De maximale output van een model moet kleiner zijn dan zijn contextvenster.",
  "error.provider.reasoningEffortsInvalid": "De redeneerniveaus van een model zijn niet geldig.",
  "error.provider.inputsInvalid": "De invoersoorten van een model zijn niet geldig.",
  "error.provider.headersTooMany": "Er zijn te veel headers.",
  "error.provider.headerNameCharacter": "Een headernaam bevat een teken dat HTTP niet toestaat.",
  "error.provider.headerNameTooLong": "Een headernaam is te lang.",
  "error.provider.headerNameDuplicate": "Twee headers hebben dezelfde naam.",
  "error.provider.headerValueInvalid": "Een headerwaarde ontbreekt of is te lang.",
  "error.provider.headerValueMissing": "De header {name} heeft een waarde nodig.",
  "error.provider.apiKeyTooLong": "De API-sleutel is te lang.",
  "error.provider.localOnly": "Aanbieders kun je alleen wijzigen op de computer waarop de agents draaien.",
  "error.provider.keyRequired": "Een sleutel van de aanbieder is verplicht.",
  "error.provider.keyTooLong": "De sleutel van de aanbieder is te lang.",
  "error.provider.keyInvalidCharacters":
    "De sleutel van de aanbieder bevat een spatie of een teken dat een sleutel niet kan bevatten.",
  "error.provider.noModel": "De gekozen aanbieder heeft geen beschikbaar model.",
  "error.provider.noModelNamed": "{provider} heeft geen model beschikbaar.",
  "error.provider.acpModelsNotLoaded": "{provider} kon zijn modellen niet laden. Stuur je bericht opnieuw.",
  "error.provider.acpNoModels": "ACP CLI heeft geen ACP-modellen aangeboden. OpenBot raadt geen reservemodel.",
  "error.provider.endpointRemoveBusy":
    "Wacht tot de actieve beurt en de wachtrij klaar zijn voordat je dit endpoint verwijdert.",
  "error.provider.codexOutdated": "Codex CLI {version} is te oud. OpenBot vereist 0.156.0 of nieuwer.",
  "error.provider.codexNotStarted": "Codex CLI is gevonden, maar kon niet worden gestart.",
  "error.provider.codexNotStartedHint":
    "Codex CLI is gevonden, maar kon niet worden gestart. Voer `codex --version` uit in een nieuwe terminal.",
  "error.provider.codexManagedNotStarted":
    "ChatGPT is gedownload, maar kon niet worden gestart. Download het opnieuw in OpenBot.",
  "error.provider.codexMissing": "ChatGPT is niet gedownload. Download het in OpenBot om door te gaan.",
  "error.provider.claudeOutdated": "Claude Code {version} is te oud. OpenBot vereist 2.1.232 of nieuwer.",
  "error.provider.claudeNotStarted": "Claude CLI is gevonden, maar kon niet worden gestart.",
  "error.provider.claudeNotStartedHint":
    "Claude CLI is gevonden, maar kon niet worden gestart. Voer `claude --version` uit in een nieuwe terminal.",
  "error.provider.claudeManagedNotStarted":
    "Claude is gedownload, maar kon niet worden gestart. Download het opnieuw in OpenBot.",
  "error.provider.claudeMissing": "Claude is niet gedownload. Download het in OpenBot om door te gaan.",
  "error.provider.grokOutdated": "Grok CLI {version} is te oud. OpenBot vereist 1.0.5 of nieuwer.",
  "error.provider.grokNotStarted": "Grok CLI is gevonden, maar kon niet worden gestart.",
  "error.provider.grokNotStartedHint":
    "Grok CLI is gevonden, maar kon niet worden gestart. Voer `grok --version` uit in een nieuwe terminal.",
  "error.provider.grokMissing": "Grok is niet gedownload. Download het in OpenBot om door te gaan.",
  "error.provider.opencodeNotStarted": "OpenCode kon niet starten. Voer `opencode --version` uit in een terminal.",
  "error.provider.opencodeMissing": "OpenCode is niet gedownload. Download het in OpenBot om door te gaan.",
  "error.provider.codexVersionUnreadable": "Kan de versie van Codex CLI niet lezen.",
  "error.provider.claudeVersionUnreadable": "Kan de versie van Claude CLI niet lezen.",
  "error.provider.grokVersionUnreadable": "Kan de versie van Grok CLI niet lezen.",
  "error.provider.opencodeVersionUnreadable": "Kan de versie van OpenCode CLI niet lezen.",
  "error.provider.bunVersionUnreadable": "Kan de versie van de Bun-runtime niet lezen.",
  "error.provider.connectBeforeProfile": "Verbind de gekozen aanbieder voordat je een profiel maakt.",
  "error.provider.cliNotReady": "{provider} CLI is niet klaar of niet ingelogd.",
  "error.provider.cliTimedOut":
    "{provider} reageerde niet op tijd. De computer is misschien bezet. OpenBot probeert het opnieuw.",
  "error.provider.cliTimedOutRefresh":
    "{provider} reageerde niet op tijd. De computer is misschien bezet. Vernieuw de aanbieders om het opnieuw te proberen.",
  "error.provider.stoppedBeforeStart": "{provider} stopte voordat dit bericht begon. Stuur het bericht opnieuw.",
  "error.provider.sessionStartTimedOut":
    "{provider} opende niet op tijd een nieuwe chat, dus dit bericht is niet begonnen. Open op de computer waarop OpenBot draait Aanbieders, kies {provider} en klik op Herstarten. Probeer het daarna opnieuw.",
  "error.provider.sessionResumeTimedOut":
    "{provider} opende deze chat niet op tijd, dus dit bericht is niet begonnen. Open op de computer waarop OpenBot draait Aanbieders, kies {provider} en klik op Herstarten. Probeer het daarna opnieuw.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} opende deze chat niet op tijd, dus dit bericht is niet begonnen. Stuur het bericht opnieuw.",
  "error.provider.serviceUnreachable":
    "{provider} kan geen verbinding maken met zijn service. Controleer je internetverbinding. OpenBot probeert het opnieuw.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} kan geen verbinding maken met zijn service. Controleer je internetverbinding en vernieuw daarna de aanbieders.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} kan geen verbinding maken met zijn service. Controleer je internetverbinding en probeer het daarna opnieuw.",
  "error.provider.acpStartTimedOut":
    "{provider} was niet binnen {seconds} s klaar met starten. De computer is misschien bezet.",
  "error.provider.acpModelsTimedOut":
    "{provider} gaf de modellen niet binnen {seconds} s. De computer is misschien bezet.",
  "error.provider.startStopped":
    "{provider} is meerdere keren achter elkaar niet gestart, dus OpenBot probeert het niet meer. Vernieuw de aanbieders om het opnieuw te proberen.",
  "error.provider.startPaused":
    "{provider} is meerdere keren achter elkaar niet gestart. OpenBot probeert het opnieuw bij het volgende bericht of de volgende routine. Vernieuw de providers om het nu te proberen.",
  "error.provider.tempDiskSpace":
    "{provider} heeft minstens 1 GB vrije schijfruimte nodig om te starten. Maak ruimte vrij en vernieuw daarna de aanbieders.",
  "error.provider.noCodeSignIn": "Bij {provider} kun je niet inloggen met een code.",
  "error.provider.codeLoginNoLink": "De aanbieder toonde geen inloglink. Probeer het opnieuw.",
  "error.provider.hostSignInEnded": "{provider} heeft het inloggen niet afgerond. Probeer het opnieuw.",
  "error.provider.codeLoginNotWaiting": "Er wacht geen inlog op een code. Start het inloggen opnieuw.",
  "error.provider.codeLoginBadCode": "Plak de code die de inlogpagina toont.",
  "error.provider.codeLoginRefused": "De aanbieder heeft de code niet geaccepteerd. Start het inloggen opnieuw.",
  "error.provider.codeLoginUnsupported":
    "Deze server kan niet inloggen met een geplakte code. Log in op de servercomputer, in de browser daar.",
  "error.provider.claudeLoginNotSaved":
    "Claude kan de aanmelding niet opslaan op de Mac. Start de Mac waarop OpenBot draait opnieuw op en verbind Claude daarna opnieuw.",
  "error.provider.cliBusyRetry":
    "De {provider} CLI werkt aan een beurt. Wacht tot die klaar is en probeer het opnieuw.",
  "error.provider.cliSigningIn":
    "De {provider} CLI is bezig met inloggen. Rond het inloggen af of annuleer het, en werk dan bij.",
  "error.provider.cliBusyUpdate": "De {provider} CLI werkt aan een beurt. Wacht tot die klaar is en werk dan bij.",
  "error.provider.cliSelectFailed": "OpenBot kon de geïnstalleerde beheerde CLI niet selecteren.",
  "error.provider.noAuthenticatedAccount": "{provider} gaf geen geverifieerd account terug.",
  "error.provider.codexModelProvider":
    "Codex op deze computer gebruikt een andere modelaanbieder, en die aanbieder gebruikt geen ChatGPT-aanmelding of OpenAI-API-sleutel. ChatGPT-agents kunnen die aanbieder nu gebruiken. Zet de modelaanbieder van Codex terug op OpenAI om je ChatGPT-account te gebruiken.",
  "error.provider.signInExpired": "Je inlog bij {provider} is verlopen. Log opnieuw in om door te gaan.",
  "error.provider.cliActivateFailed": "OpenBot kon de beheerde CLI niet activeren.",
  "error.provider.noMainlandChinaSignIn": "{provider} heeft geen aanmelding voor het Chinese vasteland.",
  "error.provider.cliNewVersionNotStarted": "De nieuwe versie is niet gestart.",
  "error.provider.cliBusyReconnect":
    "De {provider} CLI werkt aan een beurt. Wacht tot die klaar is en verbind dan opnieuw.",
  "error.provider.cliBusySignOut":
    "De {provider}-CLI verwerkt een beurt. Wacht tot die klaar is en verbreek dan de verbinding.",
  "error.provider.opencodeCredentialsRejected":
    "De modelaanbieder heeft de API-sleutel geweigerd. Corrigeer de OpenCode-sleutel in Instellingen, of de sleutel van de aanbieder met `opencode auth login`. Probeer het daarna opnieuw of kies een ander model.\n{detail}",
  "error.provider.opencodeAuthRequired":
    "OpenCode heeft geen inlog voor de modelaanbieder “{provider}”. Kies een model met het label Gratis, of verbind de aanbieder: plak een OpenCode Go-sleutel in de OpenCode-instellingen, of voer `opencode auth login` uit in een terminal. Probeer het daarna opnieuw.",
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode heeft geen inlog voor de aanbieder van dit model. Kies een model met het label Gratis, of verbind de aanbieder: plak een OpenCode Go-sleutel in de OpenCode-instellingen, of voer `opencode auth login` uit in een terminal. Probeer het daarna opnieuw.",
  "error.provider.opencodeProviderRefused":
    "De modelaanbieder \"{provider}\" heeft het verzoek geweigerd. OpenCode heeft een sleutel voor deze aanbieder, dus je netwerk kan de oorzaak zijn: sommige aanbieders blokkeren VPN's, proxy's of bepaalde landen. Zet de VPN uit of gebruik een ander netwerk en probeer het opnieuw. Als de fout blijft, is de sleutel mogelijk onjuist: voer `opencode auth login` uit in een terminal en voer de sleutel opnieuw in.",
  "error.provider.opencodeProviderKeyRefused":
    'De modelaanbieder "{provider}" heeft de API-sleutel geweigerd die OpenCode voor deze aanbieder heeft. Voer `opencode auth login` uit in een terminal en voer de juiste sleutel voor deze aanbieder in. Probeer het daarna opnieuw.',
  "error.provider.opencodeFreeModelRefused":
    "OpenCode heeft dit gratis model geweigerd. Sommige gratis modellen zijn niet in elk land beschikbaar. Kies een ander model met het label Gratis, of plak een OpenCode Go-sleutel in de OpenCode-instellingen en kies een OpenCode Go-model.",
  "error.provider.customEndpointKeyRefused":
    "Het endpoint “{provider}” heeft zijn API-sleutel of headers geweigerd. Voer ze opnieuw in bij Serverinstellingen → Aanbieders en probeer het daarna opnieuw.",
  "error.provider.customEndpointAccessRefused":
    "Het endpoint “{provider}” heeft het verzoek geweigerd. Zijn API-sleutel of headers kunnen onjuist zijn, of zijn account mag dit model niet gebruiken. Controleer ze bij Serverinstellingen → Aanbieders of kies een ander model. Probeer het daarna opnieuw.",
  "error.provider.customEndpointKeyMissing":
    "Het endpoint “{provider}” heeft een API-sleutel nodig. Voeg de sleutel toe bij Serverinstellingen → Aanbieders en probeer het daarna opnieuw.",
  "error.provider.customEndpointEffortRefused":
    "Het endpoint “{provider}” heeft het redeneerniveau van dit model geweigerd. Bewerk “{provider}” bij Serverinstellingen → Aanbieders. Houd bij Redeneerniveau alleen de niveaus die dit model accepteert, of kies Geen redenering. Probeer het daarna opnieuw.",
  "error.provider.customEndpointNotFound":
    "OpenBot kan {host}, het adres van het endpoint “{provider}”, niet vinden. Controleer de basis-URL bij Serverinstellingen → Aanbieders. Klopt het adres, controleer dan de netwerkverbinding van de computer waarop OpenBot draait. Probeer het daarna opnieuw.\n{detail}",
  "error.provider.customEndpointRefused":
    "Het endpoint “{provider}” op {host} heeft de verbinding niet geaccepteerd, of heeft hem gesloten. Controleer dat de server draait en dat geen firewall of proxy hem blokkeert. Probeer het daarna opnieuw.\n{detail}",
  "error.provider.customEndpointCertificate":
    "De computer waarop OpenBot draait, vertrouwt het beveiligingscertificaat van het endpoint “{provider}” op {host} niet. Gebruik bij Serverinstellingen → Aanbieders een adres met een vertrouwd certificaat, of voeg het certificaat toe aan die computer. Probeer het daarna opnieuw.\n{detail}",
  "error.provider.customEndpointUnreachable":
    "OpenBot kon geen verbinding maken met het endpoint “{provider}” op {host}. Controleer de basis-URL bij Serverinstellingen → Aanbieders en de netwerkverbinding van de computer waarop OpenBot draait. Probeer het daarna opnieuw.\n{detail}",
  "error.provider.opencodeKeyExpired":
    "Je OpenCode-API-sleutel is verlopen. Maak een nieuwe sleutel in OpenCode Console, plak hem in de OpenCode-instellingen en probeer het opnieuw.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go heeft je opgeslagen API-sleutel geweigerd. De sleutel is misschien verlopen. Maak een nieuwe sleutel in OpenCode Console, plak hem in de OpenCode-instellingen en probeer het opnieuw.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode heeft niet de sleutel gebruikt die je in OpenBot hebt opgeslagen. Het gebruikte een andere OpenCode Go-sleutel die OpenCode zelf bewaart, en OpenCode Go heeft die sleutel geweigerd. Voer `opencode auth logout opencode-go` uit in een terminal op de computer waarop de agent draait en kies de sleutel om die sleutel te verwijderen. Probeer het daarna opnieuw.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go heeft het verzoek geweigerd. Een nieuwe API-sleutel lost dit niet op. Je OpenCode Go-abonnement is misschien niet actief, of OpenCode Go blokkeert misschien je netwerk: sommige diensten blokkeren vpn's, proxy's of bepaalde landen. Controleer in OpenCode Console of je abonnement actief is, of zet de vpn uit, en probeer het opnieuw. Je kunt ook een ander model kiezen.",
  "error.provider.opencodeServiceFailure":
    "OpenCode kon deze beurt niet voltooien, omdat de lokale service is mislukt. Probeer het opnieuw. Blijft de fout, verbind OpenCode dan opnieuw in Instellingen.",
  "error.provider.opencodeStorageFailure":
    "OpenCode kon deze beurt niet in zijn eigen opslag bewaren, dus de beurt is gestopt. Stuur je bericht opnieuw. Gebeurt dit vaak, laat dan minder OpenCode-agents tegelijk werken en controleer of de schijf vrije ruimte heeft.",
  "error.provider.opencodeEventTooLarge":
    "OpenCode is gestopt, omdat een agent een bestand opende dat te groot is voor OpenCode. Daardoor stopte het werk van alle OpenCode-agents tegelijk. Stuur je bericht opnieuw. Vraag je agents om geen bestanden groter dan ongeveer 7 MB te openen.",
  "error.provider.opencodeStillStarting": "OpenCode is niet op tijd klaar met laden. OpenBot probeert het opnieuw.",
  "error.provider.opencodeRateLimited":
    "De modelaanbieder heeft het verzoek geweigerd vanwege de limiet op het aantal verzoeken. Wacht een paar minuten of kies een ander model, en probeer het opnieuw.\n{detail}",
  "error.provider.opencodeBilling":
    "De modelaanbieder heeft het verzoek geweigerd vanwege de facturering van het account. Wachten lost dit niet op. Voeg een betaalmethode of tegoed toe in het account van de aanbieder, of kies een ander model.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "De modelaanbieder van OpenCode meldde een ongeldig uploadverzoek. Kies een ander model en ga verder. Controleer opgeslagen routines voordat je ze opnieuw maakt.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Dit model kan een bestand of afbeelding in deze chat niet lezen. OpenBot heeft een nieuwe OpenCode-sessie gestart met de chatgeschiedenis. Stuur je bericht opnieuw zonder het bestand, of kies een model dat bestanden kan lezen. Heb je dit model aan een eigen aanbieder toegevoegd, schakel dan in de instellingen bij ‘Accepteert’ ‘Afbeeldingen’ uit.",
  "error.provider.opencodeOutOfMemory":
    "De modelserver heeft niet genoeg geheugen voor deze chat. Begin een nieuwe chat, of laad het model met een kleinere contextlengte en vul hetzelfde venster in bij de providerinstellingen in OpenBot.",
  "error.provider.opencodeContextTooSmall":
    "Deze chat past niet in het contextvenster van het model. Laad het model in Ollama of LM Studio met een grotere contextlengte, en vul hetzelfde venster in bij de providerinstellingen in OpenBot. Of kies een groter model.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "Het abonnement van de modelaanbieder accepteert maar {limit} tokens per minuut. Dit bericht heeft {requested} tokens nodig, omdat het ook de instructies en tools van de agent bevat. Wachten of een korter bericht lost dit niet op. Kies een ander model, of een groter abonnement in het account van de aanbieder.",
  "error.provider.opencodeFreeLimit":
    "De gratis OpenCode-modellen hebben hun gebruikslimiet bereikt. Alle gratis modellen delen deze limiet. Plak een OpenCode Go-sleutel in de OpenCode-instellingen om door te gaan, of kies een model van een andere aanbieder.",
  "error.provider.opencodeFreeLimitResetMinutes": {
    one: "De gratis OpenCode-modellen hebben hun gebruikslimiet bereikt. Alle gratis modellen delen deze limiet, en die is niet aan een account gekoppeld. De limiet wordt over ongeveer {count} minuut gereset. Plak een OpenCode Go-sleutel in de OpenCode-instellingen om nu door te gaan, of kies een model van een andere aanbieder.",
    other:
      "De gratis OpenCode-modellen hebben hun gebruikslimiet bereikt. Alle gratis modellen delen deze limiet, en die is niet aan een account gekoppeld. De limiet wordt over ongeveer {count} minuten gereset. Plak een OpenCode Go-sleutel in de OpenCode-instellingen om nu door te gaan, of kies een model van een andere aanbieder.",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    one: "De gratis OpenCode-modellen hebben hun gebruikslimiet bereikt. Alle gratis modellen delen deze limiet, en die is niet aan een account gekoppeld. De limiet wordt over ongeveer {count} uur gereset. Plak een OpenCode Go-sleutel in de OpenCode-instellingen om nu door te gaan, of kies een model van een andere aanbieder.",
    other:
      "De gratis OpenCode-modellen hebben hun gebruikslimiet bereikt. Alle gratis modellen delen deze limiet, en die is niet aan een account gekoppeld. De limiet wordt over ongeveer {count} uur gereset. Plak een OpenCode Go-sleutel in de OpenCode-instellingen om nu door te gaan, of kies een model van een andere aanbieder.",
  },
  "error.provider.opencodeProviderFailed":
    "De modelaanbieder had een storing aan zijn kant. Het ligt niet aan je verbinding. Probeer het later opnieuw of kies een ander model.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Dit model is niet beschikbaar voor je. Kies een ander model voor deze agent.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "Het antwoord van het model werd afgebroken of was ongeldig. Stuur je bericht opnieuw of kies een ander model.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "Het antwoord van het model was drie keer langer dan de outputlimiet, dus de beurt is gestopt. Kies een lager denkniveau of een ander model en stuur je bericht opnieuw.",
  "error.provider.opencodeOutputLimitEndpoint":
    "Het antwoord van het model was drie keer langer dan de outputlimiet, dus de beurt is gestopt. Open in Instellingen Eigen aanbieder, klik bij dit endpoint op Bewerken en stel een grotere Max. output in voor dit model. Of kies een lager denkniveau of een ander model.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode kon de redenering van dit model bij dit denkniveau niet lezen. Kies een lager denkniveau of een ander model en stuur je bericht dan opnieuw.",
  "error.provider.opencodeModelNotServed":
    "De modelaanbieder biedt dit model nu niet aan je account aan. Kies een ander model en stuur je bericht daarna opnieuw.",
  "error.provider.opencodeSafetyBlocked":
    "De modelaanbieder heeft dit bericht geblokkeerd vanwege zijn veiligheidsregels. Stuur je verzoek opnieuw met andere woorden. Als hij ook je volgende berichten blokkeert, start dan een nieuwe chat of kies een ander model.",
  "error.provider.opencodeNetwork":
    "OpenCode kon geen verbinding maken met de modelaanbieder. Controleer de netwerkverbinding van de computer waarop OpenBot draait en probeer het opnieuw.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT bereidt na een eerdere start nog de lokale geschiedenis voor. Wacht een paar minuten en probeer het opnieuw.",
  "error.provider.codexWorkspaceMissing":
    "{provider} heeft de gekozen werkruimte niet geaccepteerd. Log opnieuw in en kies je persoonlijke account of een andere werkruimte.",
  "error.provider.codexThreadInUse":
    "Een andere Codex-app heeft deze chat open, zoals de Codex-desktopapp, de Codex CLI of een IDE-extensie. Maar één app tegelijk kan naar een Codex-chat schrijven. Sluit de chat in die app en stuur je bericht dan opnieuw.",
  "error.provider.realtimeLimitZero":
    "Linux heeft de provider gestopt, omdat OpenBot een realtime-CPU-limiet van 0 heeft. De limiet komt van je systeem. Installeer en start rtkit (`rtkit-daemon`), voer `systemctl --user restart xdg-desktop-portal` uit en start OpenBot daarna opnieuw. Alleen xdg-desktop-portal opnieuw starten helpt niet zolang rtkit ontbreekt.",
  "error.provider.cpuUnsupported":
    "De processor van deze computer kan deze aanbieder niet uitvoeren. Gebruik een andere aanbieder.",
  "error.provider.largeMemoryPages":
    "Deze aanbieder kan niet draaien op deze Linux-kernel, omdat de kernel geheugenpagina’s groter dan 4 KiB gebruikt, zoals op Raspberry Pi 5 of Asahi Linux. Gebruik een kernel met pagina’s van 4 KiB of een andere aanbieder.",
  "error.provider.ipv6Missing":
    "Deze aanbieder heeft IPv6 nodig, en IPv6 staat uit op deze computer. Zet IPv6 aan en probeer het opnieuw. Verwijder in WSL ipv6.disable=1 uit .wslconfig en voer wsl --shutdown uit.",
  "error.provider.windowsBlocked":
    "Windows-beveiligingsinstellingen, zoals Slim app-beheer, hebben het starten van deze provider verhinderd. Gebruik een andere provider.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode kon de database niet openen, omdat een nieuwere versie van OpenCode deze heeft gewijzigd. Werk OpenCode bij naar versie 2 of nieuwer en probeer het opnieuw.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok is niet gestart, omdat de instelling allowed_models in de configuratie het standaardmodel niet bevat. Voeg het standaardmodel toe aan allowed_models, of verwijder allowed_models, en probeer het daarna opnieuw.",
  "error.provider.opencodeNoAnswer":
    "Het OpenCode-model beëindigde de beurt zonder antwoord. Probeer het opnieuw, of kies een ander model.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "Het OpenCode-model beëindigde de beurt na het redeneren, zonder antwoord. Probeer het opnieuw, of kies een ander model.",
  "error.provider.opencodeToolCallsAsText":
    "Het OpenCode-model schreef zijn acties als tekst en voerde ze niet uit. Probeer het opnieuw, of kies een ander model.",
  "error.provider.acpNoAnswer":
    "{provider} beëindigde de beurt zonder antwoord. Stuur het bericht opnieuw, of begin een nieuwe chat.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} kreeg de resultaten van zijn teamgenoten en beëindigde daarna de beurt zonder antwoord. Vraag de agent om verder te gaan.",
  "error.provider.noAnswerAfterSteps":
    "{provider} voerde enkele stappen uit en beëindigde de beurt daarna zonder antwoord. Vraag de agent wat hij deed voordat je hetzelfde verzoek opnieuw stuurt.",
  "error.provider.stepsWithoutAnswer":
    "{provider} voerde enkele stappen uit, maar gaf geen antwoord. Vraag de agent wat hij deed voordat je het opnieuw probeert.",
  "error.provider.acpRefusedNoReason": "{provider} stopte zonder antwoord. Stuur het bericht opnieuw.",
  "error.provider.channelNoAnswer":
    "{provider} beëindigde de beurt zonder antwoord. Klik in het kanaal op Doorgaan om de taak opnieuw uit te voeren, of op Opnieuw toewijzen om hem aan een ander lid te geven.",
  "error.provider.acpProcessStopped": "{provider} stopte voordat het antwoordde. Stuur het bericht opnieuw.",
  "error.provider.acpProcessStoppedWithOutput":
    "{provider} stopte voordat het antwoordde. Stuur het bericht opnieuw. Het schreef: {detail}",
  "error.provider.lowMemoryStopped":
    "{provider} stopte terwijl deze server weinig geheugen had. Laat minder agents tegelijk werken en stuur het bericht daarna opnieuw.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} stopte terwijl deze server weinig geheugen had. Laat minder agents tegelijk werken en stuur het bericht daarna opnieuw. Met een groter abonnement krijgt de server meer geheugen.",
  "error.provider.chatgptPageFailed": "OpenBot kon de verbindingspagina van ChatGPT niet openen.",
  "error.provider.noneReady": "Er is geen agentaanbieder klaar.",
  "error.provider.claudeTurnActive": "Wacht op de actieve Claude-beurt voordat je de context vernieuwt.",
  "error.provider.codexLoginRequired": "Codex vereist inloggen met een ChatGPT-abonnement. Voer `codex login` uit.",
  "error.provider.cliUpdateFailed": "OpenBot kon de {provider} CLI niet bijwerken. {reason}",
  "error.provider.tryAgain": "Probeer het opnieuw.",
  "error.provider.noAgentProcess": "{provider} heeft geen proces dat draait voor deze agent.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} is gestopt voordat het proces van de agent startte.",
  "error.provider.archiveUnreadable":
    "Het runtime-archief kan niet worden gelezen of gebruikt een niet-ondersteunde indeling.",
  "error.provider.antigravityMissing": "Gemini is niet gedownload. Download het in OpenBot om door te gaan.",
  "error.provider.antigravityNotStarted": "De Gemini-server is gevonden, maar de versie kan niet worden gelezen.",
  "error.provider.antigravityOverrideInvalid":
    "De Gemini-server in OPENBOT_ANTIGRAVITY_PATH ontbreekt of is niet uitvoerbaar. Corrigeer het pad of verwijder de variabele en start OpenBot daarna opnieuw.",
  "error.provider.antigravityVersionUnreadable": "Kan de versie van de Gemini-server niet lezen.",
  "error.provider.antigravitySignIn": "Log in met Google om Gemini te gebruiken.",
  "error.provider.antigravityModelAtCapacity":
    "Google heeft nu geen vrije capaciteit voor dit Gemini-model. Het quotum van je abonnement is niet de oorzaak. Probeer het over een paar minuten opnieuw, of kies een ander model.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini heeft het verzoek geweigerd, omdat een limiet op het aantal verzoeken of het quotum van het abonnement is bereikt. Wacht een paar minuten of kies een ander model, en probeer het opnieuw.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google meldt dat een gebruikslimiet van Gemini is bereikt. De limiet kan voor één model gelden, dus de gebruikspagina van je abonnement kan meer resterend tonen. Kies een ander Gemini-model, of wacht tot de limiet wordt gereset.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google heeft een groep modellen in je abonnement geblokkeerd tot de limiet wordt gereset. Een ander Gemini-model kan dezelfde limiet hebben. Wacht op de reset, of kies een model van een andere provider.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini kan dit model nu niet gebruiken. Kies een ander model en probeer het opnieuw.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "De Gemini-service van Google heeft het verzoek niet voltooid. Probeer het over een paar minuten opnieuw.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google heeft de Gemini-aanmelding voor dit verzoek niet geaccepteerd. Stuur je bericht opnieuw. Blijft de fout, verbind Gemini dan opnieuw in Instellingen.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini kan het invoerformaat van een tool uit een van je apps niet lezen, dus deze agent heeft niet geantwoord. Zet in Marktplaats, Apps steeds één app uit en stuur je bericht opnieuw, of kies een model van een andere aanbieder.",
  "error.provider.antigravityRequestRejected":
    "Gemini heeft dit verzoek geweigerd. Kies een ander model en stuur je bericht opnieuw. Mislukt het weer, start dan een nieuwe chat.\n{detail}",
  "error.provider.antigravityNetwork":
    "Gemini heeft de verbinding met Google verloren. Stuur je bericht opnieuw. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini heeft dit verzoek geweigerd zonder de oorzaak te geven. Een item in de chatgeschiedenis kan de oorzaak zijn, zoals een afbeelding die de agent heeft geopend. OpenBot heeft een nieuwe Gemini-sessie gestart met de chatgeschiedenis. Probeer het opnieuw. Blijft de fout, kies dan een ander model.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini kon de opgeslagen geschiedenis van deze chat niet lezen. OpenBot heeft een nieuwe Gemini-sessie met de chatgeschiedenis gestart. Stuur je bericht opnieuw.",
  "error.provider.acpTurnStuck":
    "{provider} heeft de vorige beurt niet afgerond en heeft dit bericht daarom niet aangenomen. OpenBot heeft een nieuwe {provider}-sessie gestart met de chatgeschiedenis. Stuur je bericht opnieuw.",
  "error.provider.antigravityLicenseRefused":
    "Google meldt dat je account geen licentie heeft voor dit model. Kies een ander model en stuur je bericht opnieuw.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google staat Gemini niet toe vanaf de netwerklocatie van de computer waarop deze agent draait. Gebruik Gemini op een andere computer, of kies een andere aanbieder voor deze agent.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini is gestopt door een fout. Stuur je bericht opnieuw. Stopt het weer, kies dan een ander model of een andere provider.",
  "error.provider.antigravityConnectionLost":
    "Gemini is de verbinding met zijn agent kwijtgeraakt en is gestopt. Stuur een bericht om verder te gaan.",
  "error.provider.grokServiceFailure":
    "De Grok-service is druk of heeft een fout. Probeer het over een paar minuten opnieuw of kies een ander model.",
  "error.provider.grokConnectionFailed":
    "Grok kan geen verbinding maken met zijn service. Controleer je internetverbinding en stuur het bericht daarna opnieuw.",
  "error.provider.grokRefused":
    "Het Grok-model heeft dit verzoek geweigerd. Wijzig het verzoek of kies een ander model voor deze agent en probeer het daarna opnieuw.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Op een Windows-host opent Gemini de Google-pagina op de host zelf. Verbind Gemini op de hostcomputer.",
  "error.provider.cursorArchivePath": "Het Cursor-archief bevat een onverwacht bestand.",
  "error.provider.cursorChecksum": "Checksum van de Cursor-runtime komt niet overeen.",
  "error.provider.cursorReleaseShape": "De Cursor-release heeft een onverwachte vorm.",
  "error.provider.cursorMissing": "Cursor is niet gedownload. Download het in OpenBot om door te gaan.",
  "error.provider.cursorNotStarted": "De Cursor-agent is gevonden, maar de versie kan niet worden gelezen.",
  "error.provider.cursorVersionUnreadable": "Kan de versie van de Cursor-agent niet lezen.",
  "error.provider.cursorSignIn": "Log in met Cursor of stel CURSOR_API_KEY in om Cursor te gebruiken.",
  "error.provider.cursorSignInUnusable":
    "Cursor kon met je aanmelding geen verbinding maken met zijn server. Controleer je internetverbinding en log daarna opnieuw in bij Cursor.",
  "error.provider.copilotAccountRefused":
    "GitHub staat niet toe dat dit account de Copilot CLI gebruikt. Opnieuw inloggen helpt niet. Vraag de beheerder van je GitHub-organisatie om het Copilot CLI-beleid aan te zetten, of controleer je Copilot-abonnement.",
  "error.provider.cursorNoModels":
    "Cursor heeft zijn lijst met modellen niet gestuurd. Kies 'Verbinden' om opnieuw aan te melden bij Cursor. Blijft dit bericht staan, controleer dan of je Cursor-abonnement modellen bevat.",
  "error.provider.geminiNoModels":
    "Gemini heeft zijn lijst met modellen niet gestuurd. Kies 'Verbinden' om opnieuw aan te melden met Google. Blijft dit bericht staan, controleer dan of je Google-account Gemini kan gebruiken.",
  "error.provider.clineArchivePath": "Het Cline-archief heeft een onverwacht pad.",
  "error.provider.clinePackageMismatch": "Het Cline-pakket komt niet overeen met de runtimecatalogus.",
  "error.provider.clineChecksum": "Checksum van de Cline-runtime komt niet overeen.",
  "error.provider.clineLicenseChecksum": "Checksum van de Cline-licentie komt niet overeen.",
  "error.provider.clineMissing": "Cline is niet gedownload. Download het in OpenBot om door te gaan.",
  "error.provider.clineOutdated": "Cline CLI {version} is te oud. OpenBot vereist 3.0.68 of nieuwer.",
  "error.provider.clineNotStarted": "Cline kon niet starten. Voer `cline --version` uit in een terminal.",
  "error.provider.clineVersionUnreadable": "Kan de versie van Cline CLI niet lezen.",
  "error.provider.clineSignIn": "Log in met Cline of stel CLINE_API_KEY in om Cline te gebruiken.",
  "error.provider.kimiArchivePath": "Het Kimi-archief heeft een onverwacht pad.",
  "error.provider.kimiChecksum": "Checksum van de Kimi-runtime komt niet overeen.",
  "error.provider.kimiLicenseChecksum": "Checksum van de Kimi-licentie komt niet overeen.",
  "error.provider.kimiMissing": "Kimi is niet gedownload. Download het in OpenBot om door te gaan.",
  "error.provider.kimiOutdated": "Kimi CLI {version} is te oud. OpenBot vereist 1.52.0 of nieuwer.",
  "error.provider.kimiNotStarted": "Kimi kon niet starten. Voer `kimi --version` uit in een terminal.",
  "error.provider.kimiVersionUnreadable": "Kan de versie van Kimi CLI niet lezen.",
  "error.provider.kimiSignIn": "Log in met Kimi Code om Kimi te gebruiken.",
  "error.provider.devinSignIn": "Log in met Devin om Devin te gebruiken.",
  "error.provider.copilotSignIn": "Log in met GitHub of stel COPILOT_GITHUB_TOKEN in om GitHub Copilot te gebruiken.",
  "error.provider.mistralSignIn": "Log in met Mistral of stel MISTRAL_API_KEY in om Mistral te gebruiken.",
  "error.provider.hermesMissing": "Hermes Agent is niet geïnstalleerd. Installeer het en probeer het opnieuw.",
  "error.provider.hermesNotStarted": "Hermes Agent kon niet starten. Voer `hermes --version` uit in een terminal.",
  "error.provider.hermesVersionUnreadable": "De versie van Hermes Agent kan niet worden gelezen.",
  "error.provider.hermesSignIn":
    "Log in met Nous Portal of voer `hermes setup` uit in een terminal om Hermes te gebruiken.",
  "error.provider.hermesTurnFailed":
    "Hermes kon deze beurt niet afmaken. Als het antwoord een reden geeft, volg die dan. Zo niet, dan is een MCP-server van deze agent misschien niet beschikbaar: controleer hem in Marktplaats, Apps, en stuur je bericht opnieuw.",
  "error.provider.hermesProviderFailed":
    "Hermes kon deze beurt niet afmaken, omdat zijn modelaanbieder een fout gaf. Volg het bericht van de aanbieder hieronder, of kies een ander model voor deze agent, en stuur je bericht opnieuw.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes heeft dit bericht geweigerd voordat het begon. Stuur het opnieuw. Als Hermes elk bericht weigert, start OpenBot dan opnieuw op de computer waarop deze agent draait.",
  "error.provider.hermesConnectionLost":
    "Hermes heeft tijdens dit bericht de verbinding verloren en weet dus niet of het werk klaar is. Controleer wat de agent heeft gedaan voordat je het bericht opnieuw stuurt.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes kon niet naar dat model overschakelen. Controleer de model- en providernaam in je bericht, of kies in de modelkiezer een model voor deze agent.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot kon dit model niet gebruiken: het model accepteerde de denkinstelling niet. Selecteer een ander model voor deze agent en verstuur je bericht opnieuw.",
  "error.provider.copilotAnswerIncomplete":
    "Het model stopte voordat het antwoord klaar was. Verstuur je bericht opnieuw of selecteer een ander model voor deze agent.",
  "error.provider.usageLimitReached": "Het account heeft de gebruikslimiet bereikt.",
  "error.provider.claudeContextFull":
    "Deze chat is te lang geworden voor Claude. OpenBot heeft een nieuwe Claude Code-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.codexContextFull":
    "Deze chat is te lang geworden voor {provider}. OpenBot heeft een nieuwe {provider}-sessie gestart met de recente chatgeschiedenis. Stuur je bericht opnieuw. Als deze melding terugkomt, open dan de instellingen van de agent en start een nieuwe chat.",
  "error.provider.codexContextRestarted":
    "Deze chat is te lang geworden voor {provider}. OpenBot heeft een nieuwe {provider}-sessie gestart met de recente chatgeschiedenis en je bericht opnieuw verstuurd.",
  "error.provider.claudeApiKeyNoCredit":
    "De Anthropic-API-sleutel heeft geen API-tegoed. Een Claude-abonnement betaalt geen verzoeken met een API-sleutel. Voeg tegoed toe in de Anthropic Console, of log bij Instellingen in bij Claude en kies het Claude-account in het modelmenu van de agent.",
  "error.provider.claudeAccountNoCredit":
    "Het tegoed van je Claude-account is te laag. Sommige verzoeken, zoals de snelle modus, gebruiken gebruikstegoed, ook als je Claude-abonnement nog gebruik over heeft. Voeg gebruikstegoed toe in je Claude-account, of kies een ander model in het modelmenu van de agent.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code gebruikt een Anthropic API-sleutel die niet geldig is in plaats van je Claude-abonnement. Verwijder de sleutel uit de Claude Code-instellingen of de omgevingsvariabelen en start OpenBot daarna opnieuw.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code stuurt verzoeken naar {host}, niet naar Anthropic: de Claude Code-instellingen of de omgevingsvariabelen geven dit API-adres op. {host} weigerde het verzoek vanwege het tegoed van het account, niet vanwege je Claude-abonnement. Voeg tegoed toe aan je {host}-account, of kies een ander model in het modelmenu van de agent.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "De Claude-dienst heeft dit verzoek geblokkeerd. Meestal is dit een kort probleem bij Claude, geen probleem met je account. Stuur het bericht over een paar minuten opnieuw.",
  "error.provider.foreignReasoning":
    "{provider} heeft het eerdere redeneren in deze chat niet geaccepteerd, omdat een ander account of een andere API-sleutel het heeft ontvangen. OpenBot heeft een nieuwe {provider}-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.blankHistoryText":
    "Het model heeft deze chat niet geaccepteerd, omdat de opgeslagen geschiedenis een leeg bericht bevat. OpenBot heeft een nieuwe {provider}-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.codexHistoryItemMissing":
    "Codex kon deze chat niet voortzetten, omdat een item in de opgeslagen geschiedenis ontbreekt. OpenBot heeft een nieuwe Codex-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.codexRequestRefused":
    "{provider} heeft het verzoek voor deze chat geweigerd zonder de oorzaak te geven. Dit kan gebeuren in een lange chat met veel afbeeldingen. OpenBot heeft een nieuwe {provider}-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.codexSafetyBlocked":
    "{provider} heeft dit bericht geblokkeerd vanwege zijn veiligheidsregels: {reason} De agent ziet dit bericht nu niet meer, dus het houdt je volgende berichten niet tegen. Stuur je verzoek opnieuw met andere woorden.",
  "error.provider.codexSafetyBlockedKept":
    "{provider} heeft dit bericht geblokkeerd vanwege zijn veiligheidsregels: {reason} Als {provider} ook je volgende berichten blokkeert, start dan een nieuwe chat.",
  "error.provider.claudeSafetyBlocked":
    "{provider} heeft dit bericht geblokkeerd vanwege zijn veiligheidsregels. De agent ziet dit bericht nu niet meer, dus het houdt je volgende berichten niet tegen. Stuur je verzoek opnieuw met andere woorden.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} heeft dit bericht geblokkeerd vanwege zijn veiligheidsregels. Als {provider} ook je volgende berichten blokkeert, start dan een nieuwe chat.",
  "error.provider.codexAudioRefused":
    "Dit model kan geen audio beluisteren, dus het accepteerde het geluid in deze chat niet. OpenBot heeft een nieuwe Codex-sessie gestart met de chatgeschiedenis. Stuur je verzoek opnieuw en vraag de agent om zonder het geluid te werken om verder te gaan. Kies in het modelmenu van de agent een model dat audio kan beluisteren om geluid te controleren.",
  "error.provider.codexAudioUnreadable":
    "Het model kon het geluid in deze chat niet lezen. OpenBot heeft een nieuwe Codex-sessie gestart met de chatgeschiedenis. Probeer het opnieuw. Stuurde je een audiobestand, stuur dan een ander.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex kon de instellingen van je ChatGPT-account niet laden, dus de agent is gestopt. Probeer het opnieuw. Als hij weer stopt, kies dan Opnieuw verbinden voor ChatGPT in Serverinstellingen → Aanbieders.",
  "error.provider.imageTooSmall":
    "Het model accepteerde een afbeelding in deze chat niet, omdat de afbeelding te klein is. OpenBot heeft een nieuwe {provider}-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.imageTooLarge":
    "Het model accepteerde een afbeelding in deze chat niet, omdat de afbeelding te groot is. OpenBot heeft een nieuwe {provider}-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.imageCountLimit":
    "Het model accepteerde deze chat niet, omdat de chat te veel afbeeldingen bevat. OpenBot heeft een nieuwe {provider}-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.imageCountLimitRepeated":
    "Het model accepteerde deze chat opnieuw niet: de chat bevat te veel afbeeldingen. Een taak opent meer afbeeldingen dan dit model accepteert, dus een nieuwe sessie helpt niet. Kies Nieuwe chat en vraag de agent per stap minder afbeeldingen te openen, of kies een model voor meer afbeeldingen.",
  "error.provider.imageUnreadable":
    "Het model kon een afbeelding in deze chat niet lezen. OpenBot heeft een nieuwe {provider}-sessie gestart met de chatgeschiedenis. Probeer het opnieuw. Stuurde je een afbeelding, stuur dan een andere.",
  "error.provider.requestTooLarge":
    "Deze chat is te groot geworden om naar het model te sturen. Afbeeldingen in de chat zijn vaak de oorzaak. OpenBot heeft een nieuwe {provider}-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.opencodeSessionRejected":
    "OpenCode heeft het verzoek geweigerd zonder de oorzaak te geven. Dit kan gebeuren in een lange chat of na een modelwijziging. OpenBot heeft een nieuwe OpenCode-sessie gestart met de chatgeschiedenis. Probeer het opnieuw. Blijft de fout, kies dan een ander model of een lager niveau.",
  "error.provider.opencodeInputRefused":
    "Het model heeft de inhoud van deze chat geweigerd zonder de oorzaak te geven. Een bestand in de chat, zoals een pdf of een afbeelding, kan de oorzaak zijn. OpenBot heeft een nieuwe OpenCode-sessie gestart met de chatgeschiedenis. Stuur je bericht opnieuw zonder het bestand, of kies een ander model.",
  "error.provider.opencodeCompactionFailed":
    "Het model kon deze lange chat niet samenvatten om ruimte te maken in het contextvenster. OpenBot heeft een nieuwe OpenCode-sessie gestart met de chatgeschiedenis. Probeer het opnieuw. Blijft de fout, kies dan een sterker model.",
  "error.provider.museMcpStartupFault":
    "Muse kon een MCP-server niet starten en heeft MCP in deze sessie geblokkeerd. OpenBot heeft een nieuwe Muse-sessie gestart met de chatgeschiedenis. Probeer het opnieuw. Blijft de fout, zet dan Computerbesturing of de mislukte MCP-server uit voor deze agent.",
  "error.provider.claudeSessionMissing":
    "Claude Code heeft de opgeslagen sessie van deze chat niet gevonden. OpenBot heeft een nieuwe Claude Code-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.claudeMcpHistoryRefused":
    "Het model kon een eerdere toolaanroep in deze chat niet lezen. OpenBot heeft een nieuwe Claude Code-sessie met de chatgeschiedenis gestart. Probeer het opnieuw. Als de fout blijft, kies dan een ander model.",
  "error.provider.opencodeSessionMissing":
    "OpenCode heeft de opgeslagen sessie van deze chat niet gevonden. OpenBot heeft een nieuwe OpenCode-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.sessionTurnLimit":
    "De modeldienst staat maar een vast aantal beurten per sessie toe, en deze chat heeft dat bereikt. OpenBot heeft een nieuwe {provider}-sessie gestart met de chatgeschiedenis. Probeer het opnieuw.",
  "error.provider.grokSignIn": "Voer `grok login` uit of stel XAI_API_KEY in om Grok te gebruiken.",
  "error.provider.acpSignInNoStart":
    "De aanbieder is niet gestart, dus het inloggen kon niet beginnen. Probeer het opnieuw of start OpenBot opnieuw.",
  "error.provider.acpSignInTimedOut": "Het inloggen duurde te lang.",
  "error.provider.acpSignInStopped": "Het inloggen is gestopt voordat het klaar was.",
  "error.provider.geminiNoBrowserUseCode":
    "Deze computer heeft geen browser voor de Google-aanmelding. Kies ‘Inloggen met code’, open de link op een willekeurig apparaat en plak daarna de code.",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini kan zijn aanmeldpagina alleen tonen op de computer waarop het draait. Kies ‘Inloggen met code’, open de link op een willekeurig apparaat en plak daarna de code.",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini kan zijn aanmeldpagina alleen tonen op de computer waarop het draait. Kies ‘Account toevoegen met code’, open de link op een willekeurig apparaat en plak daarna de code.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini kon de inlogpagina niet openen. Installeer een browser en xdg-utils en verbind vanuit een desktopsessie op deze host. Een server zonder desktop kan deze inlog niet afronden.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini kon de inlogpagina niet in je browser openen. Controleer je standaardbrowser en verbind daarna opnieuw.",
  "error.provider.acpSignInFailed": "Het inloggen is niet voltooid.",
  "error.provider.acpSignInFailedReason": "Het inloggen is niet voltooid: {reason}",
  "error.provider.acpSignInNetwork":
    "Het inloggen kon de server van de provider niet bereiken. Controleer de netwerkverbinding en de DNS-instellingen van de computer waarop OpenBot draait en probeer het opnieuw.",
  "error.provider.acpSignOutFailed": "Het uitloggen is niet voltooid.",
  "error.provider.acpSignOutFailedReason": "Het uitloggen is niet voltooid: {reason}",
  "error.provider.acpSignInMethodMissing":
    "Deze aanbieder biedt deze inlog niet aan op deze computer. Werk de aanbieder bij en probeer het opnieuw.",
  "error.provider.httpsSignInLinkOnly": "Alleen HTTPS-inloglinks kunnen in de browser worden geopend.",
  "error.provider.geminiKeyRefused":
    "Gemini heeft de opgeslagen API-sleutel geweigerd. Vervang of verwijder de sleutel in Instellingen en verbind opnieuw.",
  "error.provider.geminiKeyRateLimited":
    "Gemini heeft het verzoek geweigerd, omdat je opgeslagen Gemini API-sleutel een limiet op het aantal verzoeken of zijn quotum heeft bereikt. De sleutel wordt gebruikt in plaats van je Google-abonnement. Wacht een paar minuten of kies een ander model, en probeer het opnieuw. Verwijder de sleutel in Instellingen om je Google-abonnement te gebruiken.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Je opgeslagen Gemini API-sleutel heeft geen quotum voor dit model. De sleutel wordt gebruikt in plaats van je Google-abonnement. Kies een ander model, of verwijder de sleutel in Instellingen om je Google-abonnement te gebruiken.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini kan het instellingenbestand van dit account niet openen en kan dus niet inloggen. Verwijder dit account en voeg het opnieuw toe.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini kan zijn instellingenbestand op deze computer niet openen en kan dus niet inloggen. Sluit de andere apps die Gemini gebruiken en sluit en open OpenBot daarna opnieuw.",
  "error.provider.geminiVerificationRequired":
    "Google moet je account verifiëren voordat Gemini kan antwoorden. Verifieer je Google-account in een browser en stuur je bericht daarna opnieuw.",
  "error.provider.keyProviderRefused":
    "{provider} heeft de opgeslagen API-sleutel geweigerd. Vervang of verwijder de sleutel in Instellingen en probeer het opnieuw.",
  "error.provider.keyProviderNoBalance":
    "Het {provider}-account van de opgeslagen API-sleutel heeft geen saldo. Voeg tegoed toe aan het account en probeer het opnieuw.",
  "error.provider.keyProviderLowCredit":
    "Het {provider}-account van de opgeslagen API-sleutel heeft niet genoeg tegoed voor een antwoord van dit model. Voeg tegoed toe aan het account of kies een ander model en probeer het opnieuw.",
  "error.provider.modelServiceRefused":
    "De modeldienst heeft het verzoek geweigerd. Kies een ander model of controleer je toegang tot dit model bij de dienst.",
  "error.provider.modelServiceRefusedReason":
    "De modeldienst heeft het verzoek geweigerd: {reason}. Kies een ander model of controleer je toegang tot dit model bij de dienst.",
  "error.provider.messageTooLarge":
    "OpenBot heeft {provider} gestopt, omdat het een bericht groter dan {limit} MB stuurde.",
  "error.provider.customAgentIdInvalid":
    "Een agent-ID mag alleen kleine letters, cijfers of `-` bevatten, en mag niet de ID van een ingebouwde aanbieder zijn.",
  "error.provider.customAgentEnvInvalid":
    "Een variabelenaam mag alleen letters, cijfers of `_` bevatten en mag niet met een cijfer beginnen. Gebruik elke naam één keer, maximaal 16 namen.",
  "error.provider.customAgentUsagePromptInvalid": "Een gebruiksopdracht moet één regel van maximaal 256 tekens zijn.",
  "error.provider.customAgentCommandInvalid":
    "De opdracht moet een volledig pad zijn, een pad dat begint met ~/, of een opdrachtnaam zonder spaties.",
  "error.provider.customAgentArgsInvalid": "Een argument mag geen regeleinde bevatten. Gebruik maximaal 32 argumenten.",
  "error.provider.customAgentWindowsScript":
    "Een .cmd- of .bat-opdracht accepteert alleen letters, cijfers en - _ . , : = @ + / \\ in de argumenten.",
  "error.provider.customAgentNotFound": "OpenBot kan {command} niet vinden. Voer het volledige pad van de opdracht in.",
  "error.provider.customAgentCheckTimedOut": "De agent reageerde niet binnen 20 seconden.",
  "error.provider.customAgentCheckStopped": "De agent is gestopt voordat hij antwoordde.",
  "error.provider.customAgentProtocolVersion": "De agent gebruikt ACP-versie {version}. OpenBot gebruikt versie 1.",
  "error.provider.customAgentCheckFailed": "De agent antwoordde niet als een ACP-agent.",
  "error.provider.customAgentRemoveBusy":
    "Wacht tot de actieve beurt en de wachtrij klaar zijn voordat je deze aangepaste agent verwijdert.",
  "error.provider.customAgentNone": "Er is geen aangepaste agent opgeslagen.",
  "error.provider.customAgentMissing": "Deze aangepaste agent is nu niet opgeslagen. Kies een ander model.",
  "error.provider.customAgentSignIn": "Log in met de eigen opdracht van de agent en probeer het opnieuw.",
  "error.provider.customAgentsReadOnly":
    "De opgeslagen aangepaste agents zijn geschreven door een nieuwere versie van OpenBot, of het bestand kan niet worden gelezen. Werk OpenBot bij om ze te wijzigen.",
  "error.provider.customAgentNoSecureStorage":
    "Deze computer heeft geen beveiligde opslag, dus omgevingswaarden kunnen niet worden opgeslagen. Verwijder ze en probeer het opnieuw.",
  "error.provider.customAgentNotSaved":
    "Deze aangepaste agent is niet opgeslagen. Vernieuw de lijst en probeer het opnieuw.",
  "error.provider.customAgentWorkspaceOnly":
    "{reason}. ‘Alleen werkruimte’ blokkeert dit. Probeer ‘Volledige toegang’.",
  "error.provider.customAgentModelsNotListed": "{agent} heeft zijn modellen niet getoond. {reason}",
  "error.provider.customAgentTooMany": "Je kunt maximaal {count} aangepaste agents opslaan.",
  "error.provider.customAgentEnvValueMissing": "Voer een waarde in voor {name}.",
  "error.provider.off": "{provider} staat uit in OpenBot. Zet het eerst aan in de instellingen voor aanbieders.",
  "error.provider.inUse":
    "Een agent gebruikt {provider}. Wijzig het model van de agent voordat je deze aanbieder uitzet.",
  "error.provider.useBusy": "Wacht tot de controle van de aanbieder of het inloggen klaar is en probeer het opnieuw.",
  "error.provider.useSettingsReadOnly":
    "De opgeslagen instellingen voor aanbieders kunnen niet worden gelezen. Werk OpenBot bij voordat je ze wijzigt.",
  "error.provider.useChangeFailed": "OpenBot kon de instelling van de aanbieder niet wijzigen.",
  "error.provider.accountsUnsupported": "{provider} kan maar één account hebben.",
  "error.provider.accountPoolUnsupported":
    "{provider} kan agents niet over accounts verdelen. Kies het account van elke agent.",
  "error.provider.accountNeedsConnection": "Verbind {provider} voordat je nog een account toevoegt.",
  "error.provider.usageResetUnsupported": "{provider} kan gebruikslimieten niet resetten.",
  "error.provider.signOutUnsupported": "OpenBot kan de {provider}-aanmelding niet verbreken.",
  "error.provider.usageResetNotConnected": "Log opnieuw in bij dit {provider}-account voordat je het gebruik reset.",
  "error.provider.accountLimit": "{provider} kan maximaal {limit} accounts hebben.",
  "error.provider.accountNotFound":
    "Dit {provider}-account staat niet op deze computer. Vernieuw en probeer het opnieuw.",
  "error.provider.accountAlreadyAdded": "Dit {provider}-account is al verbonden.",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google heeft een {provider}-account gebruikt dat al verbonden is. Google gebruikt het account waarmee je in je webbrowser bent ingelogd. Kies Account toevoegen met code om een ander account toe te voegen, en kies daarna het account op de Google-pagina.",
  "error.provider.accountDefault": "Het eerste {provider}-account kan niet worden verwijderd.",
  "error.provider.accountUsesKey":
    "Dit {provider}-account gebruikt de opgeslagen API-sleutel en heeft geen inlog. Wijzig de sleutel in Serverinstellingen → Aanbieders.",
  "error.provider.accountNeedsKey":
    "Een nieuw {provider}-account heeft een API-sleutel nodig. Werk OpenBot op dit apparaat bij en voeg het account dan opnieuw toe.",
  "error.provider.accountKeyRefused":
    "{provider} heeft deze API-sleutel niet geaccepteerd. Controleer de sleutel en probeer het opnieuw.",
  "error.provider.accountKeyUnreachable":
    "OpenBot kon {provider} niet bereiken om de API-sleutel te controleren. Controleer de internetverbinding en probeer het opnieuw.",
  "error.provider.accountKeySignedOut":
    "{provider} accepteert de API-sleutel van dit account niet meer. Geef het account een nieuwe sleutel.",
  "error.provider.accountInUse": "Een agent op dit account is aan het werk. Probeer het opnieuw als de agent stopt.",
  "error.provider.accountsReadOnly":
    "De opgeslagen accounts van aanbieders kunnen niet worden gelezen. Werk OpenBot bij voordat je ze wijzigt.",
  "error.provider.accountSignedOut": "Dit {provider}-account is uitgelogd. Log opnieuw in.",
  "error.provider.sessionSettingUnavailable":
    "Deze instelling is niet beschikbaar in de huidige sessie van de aanbieder.",
  "error.provider.sessionSettingInvalid": "Deze waarde is niet beschikbaar voor de instelling.",
  "error.provider.sessionSettingsBusy": "Wacht tot de huidige beurt klaar is voordat je een sessie-instelling wijzigt.",
  "error.provider.sessionSettingsTimedOut": "De sessie van de agent reageerde niet op tijd. Probeer het opnieuw.",
  "error.provider.piOutdated":
    "Pi {version} is te oud. Installeer Pi 1.1.0 of nieuwer voor native ondersteuning van RPC en MCP.",
  "error.provider.nativeMissing": "De {provider} CLI is niet geïnstalleerd. Download hem in Instellingen.",
  "error.provider.nativeNotStarted":
    "OpenBot heeft de {provider} gevonden die je hebt geïnstalleerd, maar die is niet gestart. Werk {provider} bij of installeer hem opnieuw en probeer het dan opnieuw.",
  "error.provider.nativeManagedNotStarted":
    "{provider} is niet gestart op de computer waarop deze server draait. Start OpenBot opnieuw op die computer. Start hij dan nog steeds niet, kies dan Help > Meld een probleem.",
  "error.provider.nativeVersionUnreadable": "De versie van de {provider} CLI kon niet worden gelezen.",
  "error.provider.piSessionBusy": "Wacht tot de huidige Pi-beurt klaar is.",
  "error.provider.acpSessionBusy": "{provider} rondt nog een gestopte beurt af. Probeer het zo opnieuw.",
  "error.provider.acpSettingsConflict":
    "{provider} heeft deze chat gewijzigd terwijl OpenBot de instellingen toepaste. Probeer het opnieuw.",
  "error.provider.acpSessionStale":
    "{provider} kon de nieuwste versie van deze chat niet laden. Stuur je bericht opnieuw.",
  "error.provider.acpModelNotOffered":
    "{provider} biedt {model} nu niet aan. Kies een ander model voor deze agent en probeer het opnieuw.",
  "error.provider.piStopped": "Pi draait niet. Verbind Pi en probeer het opnieuw.",
  "error.provider.piStartTimeout":
    "{provider} deed er te lang over om te starten. Start {provider} opnieuw om het nog eens te proberen.",
  "error.provider.piSessionMissing": "Het Pi-sessiebestand is niet beschikbaar op deze computer.",
  "error.provider.piResumeCancelled": "Pi heeft het hervatten van de sessie geannuleerd. Probeer het opnieuw.",
  "error.provider.piSessionIdentity": "Pi gaf een andere sessie terug. De opgeslagen sessie is niet vervangen.",
  "error.provider.piExtensionFailed":
    "Pi is gestopt omdat een extensie niet kon worden geladen. Verwijder of werk deze extensie bij en probeer het opnieuw. {detail}",
  "error.provider.piThreadStopped":
    "Pi is onverwacht gestopt voordat deze beurt klaar was. Stuur een bericht om verder te gaan.",
  "error.provider.piModelInvalid": "Kies een Pi-model dat de aanbieder bevat.",
  "error.provider.piToolInvalid": "De tool gaf een ongeldig resultaat terug.",
  "error.provider.piSignIn": "Gebruik /login in Pi op de hostcomputer. Sluit Pi als het inloggen klaar is.",
  "error.provider.museBusy": "De Muse-sessie is bezet.",
  "error.provider.museStopped": "De Muse-client draait niet.",
  "error.provider.museUnexpectedProvider": "Muse gaf een onverwachte modelaanbieder terug.",
  "error.provider.museNoActiveTurn": "Muse heeft geen actieve beurt om bij te sturen.",
  "error.provider.museInvalidProtocol": "Muse gaf een ongeldig protocolantwoord terug.",
  "error.provider.museNotStarted": "Muse is niet gestart.",
  "error.provider.museNativeWindows": "Muse vereist een native uitvoerbaar bestand op Windows.",
  "error.provider.museStartTimeout": "Het initialiseren van Muse duurde te lang.",
  "error.provider.museStartStopped": "Muse is gestopt tijdens het initialiseren.",
  "error.provider.museProtocolVersion": "Niet-ondersteunde protocolversie van Muse.",
  "error.provider.museHistoryRequired": "Muse moet de sessiegeschiedenis bewaren.",
  "error.provider.museRequestUnsupported": "Niet-ondersteund serververzoek van Muse.",
  "error.provider.museConnectionFailed":
    "Verbinding met Muse is mislukt. Hervat het gesprek om de opgeslagen geschiedenis te herstellen.",
  "error.provider.museChatStopped": "Muse is tijdens dit antwoord gestopt. Stuur je bericht opnieuw.",
  "error.provider.museUnknownSession": "Onbekende Muse-sessie.",
  "error.provider.museInvalidToolResult": "Ongeldig resultaat van een OpenBot-tool.",
  "error.provider.museMcpRequired": "Muse moet MCP-servers per sessie ondersteunen.",
  "error.provider.museSessionMismatch": "Muse gaf een andere sessie terug.",
  "error.provider.museCompactRejected": "Muse heeft het comprimeren niet geaccepteerd.",
  "error.provider.museTurnMismatch": "Muse gaf een andere beurt terug.",
  "error.provider.museHistoryMismatch": "De geschiedenis van Muse loopt over sessies heen.",
  "error.provider.museRecoveryFailed": "Muse kon de ontbrekende events niet herstellen.",
  "error.provider.museHistoryStalled": "De geschiedeniscursor van Muse is niet verder gegaan.",
  "error.provider.museApprovalUnavailable": "Muse bood dit goedkeuringsantwoord niet aan.",
  "error.provider.museHistoryOwner": "De geschiedenis van Muse hoort bij een andere sessie.",
  "error.provider.museHistoryMissing": "Muse gaf geen sessiegeschiedenis terug.",
  "error.provider.museEmptyInput": "Muse heeft tekst of een afbeelding nodig.",
  "error.provider.museMethodUnsupported": "Muse ondersteunt {method} niet.",
  "error.provider.museTurnFailed": "De Muse-beurt is mislukt.",
  "error.provider.museModelUnavailable":
    "Muse kan dit model niet gebruiken. Muse is mogelijk niet beschikbaar in het land waar deze agent draait, of dit account heeft geen toegang tot het model. Kies een ander model en probeer het opnieuw.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse kon dit verzoek niet voltooien. Muse gebruikt je opgeslagen Meta API-sleutel, niet je login. Vervang de sleutel, of verwijder hem in Instellingen om je login te gebruiken.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse kan geen profiel maken zonder toegang tot externe tools. Gebruik een andere aanbieder om het profiel te maken en kies daarna Muse voor de agent.",
  "error.provider.museAuthUnverified":
    "De verificatie van Muse is niet bevestigd. Verbind op de hostcomputer, of stel een Meta-API-sleutel in.",
  "error.provider.museSignIn": "Log in bij Muse op de hostcomputer om door te gaan.",
  "error.provider.inceptionSignIn": "Voeg een Inception-API-sleutel toe om door te gaan.",
  "error.provider.deepseekSignIn": "Voeg een DeepSeek-API-sleutel toe om door te gaan.",
  "error.provider.openrouterKeyLimit":
    "Dit verzoek overschrijdt de bestedingslimiet van de opgeslagen OpenRouter-API-sleutel. Controleer de limiet op de pagina Keys in OpenRouter.",
  "error.provider.openrouterInFlightBudget":
    "Je actieve verzoeken hebben de tijdelijke bestedingslimiet van OpenRouter bereikt. Wacht even en probeer het opnieuw.",
  "error.provider.openrouterCreditLimit":
    "OpenRouter heeft dit verzoek geweigerd. Controleer in OpenRouter de limiet van de API-sleutel onder Keys en het saldo onder Credits. Je kunt ook een goedkoper model proberen.",
  "error.provider.openrouterSignIn": "Voeg een OpenRouter-API-sleutel toe om door te gaan.",
  "error.provider.terminalLoginFailed":
    "De inlogterminal kon niet openen. Open de CLI van de aanbieder op deze host, log daar in en vernieuw daarna de aanbieders.",
  "error.provider.nativeArchiveInvalid": "De download van de aanbieder bevat geen geldige installatie.",
  "error.provider.nativeChecksum": "De installatie van de aanbieder heeft de integriteitscontrole niet doorstaan.",
  "error.provider.registryUnavailable": "Het ACP-register is niet beschikbaar. Probeer het opnieuw.",
  "error.provider.registryInvalid": "Het ACP-register gaf ongeldige gegevens terug.",
  "error.provider.registryMissing": "Deze agent staat niet in het ACP-register.",
  "error.provider.registryBusy": "Er loopt al een installatie voor deze agent.",
  "error.provider.registryCancelled": "De installatie van de agent is geannuleerd.",
  "error.provider.registryPrerequisite": "Installeer {tool} op de host voordat je deze agent installeert.",
  "error.provider.registryBindingChanged":
    "De aangepaste agent is gewijzigd tijdens de installatie. Probeer het opnieuw.",
  "error.provider.registryInstallFailed":
    "De installatie van de agent is mislukt. De vorige installatie is ongewijzigd.",
  "error.provider.hermesInstallFailed":
    "Hermes Agent is niet geïnstalleerd. Probeer het opnieuw, of gebruik de installatiegids.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent heeft git en curl nodig. Installeer ze en probeer het opnieuw.",
  "error.provider.registryRemoveBusy":
    "Wacht tot de installatie van de agent en het actieve ACP-werk klaar zijn voordat je de agent verwijdert.",
} as const satisfies PartialTranslation<typeof source>;
