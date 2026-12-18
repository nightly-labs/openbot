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
  "error.email.senderRefused":
    "De mailserver laat deze mailbox niet verzenden vanaf dit adres. Kies een ander Van-adres.",
  "error.email.recipientRefused": "De mailserver weigerde een ontvanger. Controleer de adressen bij Aan, Cc en Bcc.",
  "error.email.messageRefused":
    "De mailserver weigerde deze e-mail en verstuurde hem niet. Pas de e-mail aan of vraag je mailprovider waarom.",
  "error.email.busy":
    "De mailserver kan deze e-mail nu niet aannemen, dus hij is niet verstuurd. Probeer het later opnieuw.",
  "error.email.maybeSent":
    "De mailserver bevestigde deze e-mail niet, dus misschien is hij al verstuurd. Vraag het een ontvanger voordat je hem opnieuw verstuurt.",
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
