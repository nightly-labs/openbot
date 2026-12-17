import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld":
    "Deze server ondersteunt E-mail niet. Werk OpenBot bij op de computer waarop de server draait.",
  "error.email.tooLargeToSend": "Deze e-mail is te groot om naar deze client te sturen.",
  "error.email.auth": "De mailserver accepteert deze gebruikersnaam en dit wachtwoord niet.",
  "error.email.appPassword":
    "Deze provider heeft een app-wachtwoord nodig, niet je normale wachtwoord. Maak een app-wachtwoord in je accountinstellingen en gebruik het hier.",
  "error.email.oauthOnly":
    "Deze provider accepteert alleen een eigen aanmelding, geen wachtwoord. OpenBot kan er nog niet mee verbinden.",
  "error.email.network":
    "OpenBot kan geen verbinding maken met de mailserver. Controleer de servernaam, de poort en de internetverbinding.",
  "error.email.tls":
    "De mailserver gaf geen geldige beveiligde verbinding. Controleer de servernaam en de beveiligingsinstelling.",
  "error.email.timeout": "De mailserver antwoordde niet op tijd. Probeer het opnieuw.",
  "error.email.server": "De mailserver weigerde het verzoek. Probeer het later opnieuw.",
  "error.email.keywords": "Deze mailserver kan geen tags op berichten bewaren.",
  "error.email.duplicate": "Dit bestaat al.",
  "error.email.limit":
    "Deze server heeft het maximale aantal mailboxen. Verwijder er een voordat je er nog een toevoegt.",
  "error.email.missing": "Dit bestaat niet meer. Laad de e-mail opnieuw.",
  "error.email.tooLarge": "De bestanden zijn te groot. Verstuur minder of kleinere bestanden.",
  "error.email.filesGone":
    "De bijgevoegde bestanden staan niet meer op de server. Verwijder ze en voeg ze opnieuw toe.",
  "error.email.secretStorage": "OpenBot kan het mailwachtwoord niet op deze computer opslaan.",
  "error.email.saveFailed": "OpenBot kan de e-mailinstellingen niet op deze computer opslaan.",
  "error.email.noReply": "Het model heeft geen antwoord geschreven. Probeer het opnieuw.",
} as const satisfies PartialTranslation<typeof source>;
