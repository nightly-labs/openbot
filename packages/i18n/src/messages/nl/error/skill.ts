import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/skill";

export const messages = {
  "error.skill.symlinks": "Vaardigheidspakketten kunnen geen symbolische links bevatten.",
  "error.skill.expandedTooLarge": "De uitgepakte vaardigheid moet kleiner zijn dan 10 MB.",
  "error.skill.irregularEntry": "Vaardigheidspakketten kunnen alleen gewone bestanden en mappen bevatten.",
  "error.skill.packageTooLarge": "Het vaardigheidspakket moet kleiner zijn dan 10 MB.",
  "error.skill.missingSkillFile": "Het vaardigheidspakket moet SKILL.md in de hoofdmap bevatten.",
  "error.skill.frontmatterMissing": "SKILL.md moet beginnen met YAML-frontmatter.",
  "error.skill.metadataInvalid": "De metadata van SKILL.md zijn ongeldig.",
  "error.skill.nameAndDescriptionRequired": "SKILL.md heeft een geldige naam en beschrijving nodig.",
  "error.skill.zipInvalid": "De gekozen ZIP is ongeldig.",
  "error.skill.fileCountInvalid": "Het vaardigheidspakket heeft een ongeldig aantal bestanden.",
  "error.skill.slugInvalid": "Van de naam van de vaardigheid kan geen geldige slug worden gemaakt.",
  "error.skill.tooManyFiles": "Een vaardigheid kan maximaal {limit} bestanden bevatten.",
  "error.skill.unsafeFile": "Het vaardigheidspakket bevat een onveilig bestand: {name}",
  "error.skill.markdownTooLarge": "SKILL.md is groter dan 256 KB.",
  "error.skill.markdownUnreadable": "SKILL.md kon niet worden gelezen.",
  "error.skill.frontmatterInvalid": "De frontmatter van SKILL.md is geen geldige YAML.",
  "error.skill.descriptionLength": "SKILL.md heeft een beschrijving van 1 tot {limit} tekens nodig.",
  "error.skill.nameMismatch": "SKILL.md heeft “name: {slug}” nodig, gelijk aan de mapnaam.",
  "error.skill.draftExpired": "Het gekozen vaardigheidspakket is verlopen. Kies het opnieuw.",
  "error.skill.localHasNoVersion": "Een lokale vaardigheid heeft geen gepubliceerde versie.",
  "error.skill.publishLocalFirst": "Publiceer lokale vaardigheden apart voordat je deze agent publiceert.",
  "error.skill.bundleMismatch": "De gedownloade vaardigheid kwam niet overeen met het ondertekende catalogusrecord.",
  "error.skill.metadataMismatch": "De metadata van de gedownloade vaardigheid komen niet overeen met de catalogus.",
  "error.skill.folderTaken": "Een andere geïnstalleerde vaardigheid gebruikt deze mapnaam.",
  "error.skill.replaceModified": "Deze vaardigheid heeft lokale wijzigingen. Bevestig het vervangen om door te gaan.",
  "error.skill.removeModified": "Deze vaardigheid heeft lokale wijzigingen. Bevestig het verwijderen om ze te wissen.",
  "error.skill.notFound": "Vaardigheid niet gevonden.",
  "error.skill.disableModified":
    "Deze vaardigheid heeft lokale wijzigingen. Sla beide kopieën bij de aanbieders op of breng ze in overeenstemming voordat je haar uitschakelt.",
  "error.skill.disableNeedsRepair": "Deze vaardigheid moet worden hersteld voordat je haar kunt uitschakelen.",
  "error.skill.enableNeedsRepair": "Deze vaardigheid moet worden hersteld voordat je haar kunt inschakelen.",
  "error.skill.providerFolderOccupied":
    "De aanbiedermap van deze vaardigheid is bezet. Verplaats de bestanden of breng ze in overeenstemming voordat je haar inschakelt.",
  "error.skill.chooseLocalAgent": "Kies eerst een lokale agent.",
  "error.skill.localLibraryUnavailable": "De lokale vaardighedenbibliotheek is niet beschikbaar.",
  "error.skill.lockInvalid": "Het record van de geïnstalleerde vaardigheid is ongeldig. Het is niet gewijzigd.",
  "error.skill.installPathSymlink": "Installatiepaden van vaardigheden kunnen geen symbolische links bevatten.",
  "error.skill.duplicateSlug": "Twee vaardigheden heten “{slug}”. Geef er een een andere naam voordat je publiceert.",
  "error.skill.publishNeedsRepair": "{name} heeft lokale wijzigingen of moet worden hersteld voordat je publiceert.",
  "error.skill.publishUntracked":
    "{name} is geïnstalleerd vóór het bijhouden van exacte versies. Werk de vaardigheid bij of herstel haar voordat je publiceert.",
  "error.skill.tooManySkills": "Een agent kan maximaal {limit} vaardigheden hebben.",
  "error.skill.ownSkillExists":
    "Deze agent heeft al een eigen vaardigheid met de naam {slug}. Vraag de agent om die vaardigheid te hernoemen of te verwijderen en voeg deze vaardigheid daarna opnieuw toe.",
  "error.skill.ownCopyOlder":
    "De eigen vaardigheid {slug} van deze agent is een oudere revisie van deze vaardigheid. Vervang de bestanden ervan door deze revisie en voeg de vaardigheid daarna opnieuw toe.",
  "error.skill.managedSlug":
    "OpenBot geeft elke agent een eigen vaardigheid {slug}. Geef deze vaardigheid een andere naam.",
  "error.skill.templateMarkdownTooLarge":
    "{name}: SKILL.md is groter dan 64 KB. Maak het korter voordat je publiceert.",
  "error.skill.localNoRevisions": "De lokale vaardigheid heeft geen gepubliceerde revisies.",
  "error.skill.localNotFound":
    "Deze lokale vaardigheid bestaat niet. Controleer de ID in de lijst met lokale vaardigheden.",
  "error.skill.localRevisionNotFound":
    "Deze lokale vaardigheid heeft geen revisie {revision}. De nieuwste revisie is {latest}.",
  "error.skill.localRevisionAhead":
    "Revisie {revision} van deze vaardigheid bestaat nog niet. De nieuwste revisie is {latest}. Zet expectedRevision op {latest}.",
  "error.skill.localRevisionChanged":
    "Deze vaardigheid is gewijzigd na revisie {revision}. De nieuwste revisie is {latest}. Lees die voordat je haar herziet.",
  "error.skill.localNameTaken": "Er bestaat al een lokale vaardigheid met deze naam. Herzie die in plaats daarvan.",
  "error.skill.localNameClash":
    "Deze naam en de lokale vaardigheid “{name}” worden allebei “{slug}”. Herzie die vaardigheid om haar te wijzigen. Wijzig de Latijnse letters of cijfers in deze naam om een nieuwe vaardigheid toe te voegen.",
  "error.skill.localKeepName": "Wijzig de naam van de vaardigheid niet als je haar herziet.",
  "error.skill.localRelativeFolder": "Gebruik een relatieve vaardigheidsmap in de huidige werkruimte van de agent.",
  "error.skill.localSourceOutside": "De bron van de vaardigheid moet in de werkruimte van de agent staan.",
  "error.skill.localSourceNotFolder": "De bron van de vaardigheid moet een map zijn.",
  "error.skill.localMissingSkillFile": "De vaardigheidsmap heeft SKILL.md in de hoofdmap nodig.",
  "error.skill.pathSymlink": "Paden van vaardigheden kunnen geen symbolische links bevatten.",
  "error.skill.folderNotRead": "{provider} leest {folder} niet. Kopieer deze map naar {target}.",
  "error.skill.githubLinkInvalid": "Plak een link naar een GitHub-repository of -map.",
  "error.skill.githubNotFound": "OpenBot kan {repository} niet openen. De repository is privé of bestaat niet.",
  "error.skill.githubNoSkills": "Er staat geen SKILL.md in {folder}.",
  "error.skill.githubUnavailable": "OpenBot kan GitHub nu niet lezen. Probeer het later opnieuw.",
  "error.skill.githubRateLimited":
    "GitHub beperkt hoe vaak OpenBot het zonder account kan lezen. Probeer het over een uur opnieuw.",
  "error.skill.githubTooLarge": "OpenBot kan niet alle bestanden van {repository} lezen. De repository is te groot.",
  "error.skill.githubHostTooOld": "Werk deze server bij om vaardigheden van GitHub toe te voegen.",
  "error.skill.publishGithub":
    "{name} komt van GitHub. Je kunt alleen vaardigheden publiceren die je zelf hebt gemaakt.",
} as const satisfies PartialTranslation<typeof source>;
