import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/update";

export const messages = {
  "error.update.unsupported": "Updates zijn beschikbaar in geïnstalleerde desktopbuilds.",
  "error.update.reinstallToUpdate":
    "Deze OpenBot-kopie is beschadigd en kan zichzelf niet bijwerken. Download OpenBot en voer het installatieprogramma uit om hem te herstellen. Je agents en chats blijven bewaard.",
  "error.update.notReady": "Er is geen update klaar om te installeren.",
  "error.update.restartFailed": "OpenBot kon niet herstarten om de update te installeren.",
  "error.update.downloadStalled": "De download van de update reageert niet meer. Probeer het opnieuw.",
  "error.update.downloadStopped":
    "De download van de update is gestopt. Controleer de internetverbinding en probeer het opnieuw.",
  "error.update.installFailed":
    "Kan de update niet installeren. Stop OpenBot, open het opnieuw en probeer het nog eens.",
  "error.update.notInstalled":
    "Bij de laatste herstart is de update niet geïnstalleerd. Start opnieuw om het nog eens te proberen.",
  "error.update.notInstalledAgain":
    "De update is opnieuw niet geïnstalleerd. Start opnieuw om de downloadpagina te openen en installeer OpenBot vanaf daar.",
  "error.update.needsAdministrator":
    "OpenBot kon de update niet zelf installeren, omdat macOS om een beheerderswachtwoord vraagt om OpenBot te vervangen. Klik op deze computer op Herstarten en voer dan het wachtwoord in.",
  "error.update.downloadFailed": "Kan de update niet downloaden. Probeer het opnieuw.",
  "error.update.signatureNotConfirmed":
    "OpenBot kan de update niet verifiëren. Probeer het opnieuw. Blijft deze fout terugkomen, download OpenBot dan via openbot.run/download.",
  "error.update.checkFailed": "Kan niet controleren op updates. Probeer het opnieuw.",
  "error.update.checkStalled": "De controle op updates reageert niet meer. Probeer het opnieuw.",
  "error.update.checkOffline":
    "Kan de updateservice niet bereiken. Controleer je internetverbinding en probeer het opnieuw.",
  "error.update.checkUnavailable":
    "De updateservice reageerde niet. OpenBot probeert het over een paar minuten zelf opnieuw.",
  "error.update.checkNoRelease":
    "Er is geen gepubliceerde update gevonden voor dit platform. OpenBot probeert het over een paar minuten zelf opnieuw.",
  "error.update.managedByNix": "Nix installeert updates voor deze kopie van OpenBot. Werk hem bij met Nix.",
  "error.update.managedByHost":
    "Updates op deze Mac worden door de host geïnstalleerd. De update blijft klaarstaan tot het onderhoud van de host draait.",
  "error.update.siblingSession":
    "Er draait nog een andere OpenBot-sessie vanuit deze app. Stop OpenBot eerst in alle andere macOS-gebruikersaccounts en installeer de update dan opnieuw.",
  "error.update.siblingSessionSameAccount":
    "Er draait nog een ander OpenBot-proces in dit gebruikersaccount. Stop het en installeer de update dan opnieuw.",
  "error.update.siblingCheckFailed":
    "Kan andere OpenBot-sessies niet controleren. Probeer het opnieuw voordat je installeert.",
  "error.update.readOnlyLocation":
    "OpenBot kan vanaf deze locatie geen updates installeren. Sluit OpenBot af. Sleep OpenBot in de Finder naar de map Apps (staat het er al, sleep het er dan uit en weer in). Open OpenBot daarna en installeer de update opnieuw.",
  "error.update.appImageMissing":
    "OpenBot kan de update niet installeren, omdat het AppImage-bestand is verplaatst, hernoemd of vervangen. Sluit OpenBot af en open het AppImage-bestand opnieuw.",
  "error.update.appImageReadOnly":
    "OpenBot kan geen updates installeren in de map van het AppImage-bestand. Sluit OpenBot af, verplaats het AppImage-bestand naar een map in je thuismap, open het en installeer de update opnieuw.",
  "error.update.remoteDisabled": "Updates door serverbeheerders staan uit op deze computer.",
  "error.update.restartStarted": "OpenBot herstart al om de update te installeren.",
  "error.update.alreadyRestarting": "OpenBot herstart al.",
} as const satisfies PartialTranslation<typeof source>;
