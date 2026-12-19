import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/skill";

export const messages = {
  "error.skill.symlinks": "Un pacchetto skill non può includere link simbolici.",
  "error.skill.expandedTooLarge": "Una volta espansa, la skill deve occupare meno di 10 MB.",
  "error.skill.irregularEntry": "Un pacchetto skill ammette soltanto file e cartelle ordinari.",
  "error.skill.packageTooLarge": "Il pacchetto della skill deve pesare meno di 10 MB.",
  "error.skill.missingSkillFile": "Il pacchetto skill deve contenere SKILL.md nella sua radice.",
  "error.skill.frontmatterMissing": "SKILL.md deve aprirsi con il frontmatter YAML.",
  "error.skill.metadataInvalid": "Metadati di SKILL.md non validi.",
  "error.skill.nameAndDescriptionRequired": "In SKILL.md servono un nome e una descrizione validi.",
  "error.skill.zipInvalid": "Il ZIP selezionato non è valido.",
  "error.skill.fileCountInvalid": "Il pacchetto della skill ha un numero di file non valido.",
  "error.skill.slugInvalid": "Dal nome della skill non si può ricavare uno slug valido.",
  "error.skill.tooManyFiles": "Una skill non può avere più di {limit} file.",
  "error.skill.unsafeFile": "Il pacchetto della skill contiene un file non sicuro: {name}",
  "error.skill.markdownTooLarge": "SKILL.md supera 256 KB.",
  "error.skill.markdownUnreadable": "SKILL.md non è leggibile.",
  "error.skill.frontmatterInvalid": "Il frontmatter di SKILL.md non è YAML valido.",
  "error.skill.descriptionLength": "In SKILL.md la descrizione deve avere da 1 a {limit} caratteri.",
  "error.skill.nameMismatch": 'SKILL.md richiede "name: {slug}", identico al nome della sua cartella.',
  "error.skill.draftExpired": "Il pacchetto della skill selezionato è scaduto. Selezionalo di nuovo.",
  "error.skill.localHasNoVersion": "Una skill locale non ha alcuna versione pubblicata.",
  "error.skill.publishLocalFirst": "Pubblica separatamente le skill locali prima di pubblicare questo agente.",
  "error.skill.bundleMismatch": "La skill scaricata non corrisponde alla sua voce firmata nel catalogo.",
  "error.skill.metadataMismatch": "I metadati della skill scaricata sono diversi da quelli del catalogo.",
  "error.skill.folderTaken": "Un’altra skill installata usa questo nome di cartella.",
  "error.skill.replaceModified": "Questa skill contiene modifiche locali. Per proseguire, conferma la sostituzione.",
  "error.skill.removeModified": "Questa skill contiene modifiche locali. Conferma la rimozione per cancellarle.",
  "error.skill.notFound": "Nessuna skill trovata.",
  "error.skill.disableModified":
    "Questa skill contiene modifiche locali. Prima di disattivarla, salva o riconcilia le due copie del provider.",
  "error.skill.disableNeedsRepair": "Questa skill va riparata prima di poter essere disattivata.",
  "error.skill.enableNeedsRepair": "Questa skill va riparata prima di poter essere attivata.",
  "error.skill.providerFolderOccupied":
    "La cartella del provider per questa skill è già in uso. Prima di attivarla, sposta o riconcilia i file che contiene.",
  "error.skill.chooseLocalAgent": "Come primo passo, scegli un agente locale.",
  "error.skill.localLibraryUnavailable": "La libreria di skill locale non è disponibile.",
  "error.skill.lockInvalid": "La voce della skill installata non è valida. È stata lasciata invariata.",
  "error.skill.installPathSymlink": "Nei percorsi di installazione delle skill non sono ammessi link simbolici.",
  "error.skill.duplicateSlug": "Due skill si chiamano «{slug}». Rinomina una delle due prima di pubblicare.",
  "error.skill.publishNeedsRepair": "Prima di pubblicare, {name} richiede una riparazione oppure ha modifiche locali.",
  "error.skill.publishUntracked":
    "{name} è stata installata prima del tracciamento della versione esatta. Aggiornala o riparala prima di pubblicarla.",
  "error.skill.tooManySkills": "Un agente può avere al massimo {limit} skill.",
  "error.skill.ownSkillExists":
    "Questo agente ha già una propria skill chiamata {slug}. Chiedi all'agente di rinominare o eliminare quella skill, poi aggiungi di nuovo questa skill.",
  "error.skill.ownCopyOlder":
    "La skill {slug} di questo agente è una revisione precedente di questa skill. Sostituisci i suoi file con questa revisione, poi aggiungi di nuovo la skill.",
  "error.skill.managedSlug": "OpenBot dà a ogni agente la propria skill {slug}. Dai un altro nome a questa skill.",
  "error.skill.templateMarkdownTooLarge": "{name}: SKILL.md supera 64 KB. Accorcialo prima di pubblicare.",
  "error.skill.localNoRevisions": "La skill locale non ha alcuna revisione pubblicata.",
  "error.skill.localNotFound": "Questa skill locale non esiste. Controlla il suo ID nell’elenco delle skill locali.",
  "error.skill.localRevisionNotFound":
    "Questa skill locale non ha la revisione {revision}. La sua ultima revisione è {latest}.",
  "error.skill.localRevisionAhead":
    "La revisione {revision} di questa skill non esiste ancora. La sua ultima revisione è {latest}. Imposta expectedRevision a {latest}.",
  "error.skill.localRevisionChanged":
    "Questa skill è cambiata dopo la revisione {revision}. La sua ultima revisione è {latest}. Leggila prima di rivederla.",
  "error.skill.localNameTaken": "Esiste già una skill locale con questo nome. Rivedila invece.",
  "error.skill.localNameClash":
    'Questo nome e la skill locale "{name}" diventano entrambi "{slug}". Per cambiare quella skill, rivedila. Per aggiungere una nuova skill, cambia le lettere latine o le cifre di questo nome.',
  "error.skill.localKeepName": "Lascia invariato il nome della skill quando la revisioni.",
  "error.skill.localRelativeFolder":
    "Usa una cartella di skill relativa all’interno del workspace dell’agente attuale.",
  "error.skill.localSourceOutside": "L'origine della skill deve essere dentro il workspace dell'agente.",
  "error.skill.localSourceNotFolder": "L’origine della skill deve essere una cartella.",
  "error.skill.localMissingSkillFile": "La cartella della skill richiede SKILL.md nella sua radice.",
  "error.skill.pathSymlink": "Nei percorsi delle skill non sono ammessi link simbolici.",
  "error.skill.folderNotRead": "{provider} ignora {folder}. Copia questa cartella in {target}.",
  "error.skill.githubLinkInvalid": "Incolla un link a un repository o a una cartella di GitHub.",
  "error.skill.githubNotFound": "OpenBot non può aprire {repository}. Il repository è privato o non esiste.",
  "error.skill.githubNoSkills": "Non c'è nessun SKILL.md in {folder}.",
  "error.skill.githubUnavailable": "OpenBot non può leggere GitHub ora. Riprova più tardi.",
  "error.skill.githubRateLimited":
    "GitHub limita quanto spesso OpenBot può leggerlo senza un account. Riprova tra un'ora.",
  "error.skill.githubTooLarge": "OpenBot non può leggere tutti i file di {repository}. Il repository è troppo grande.",
  "error.skill.githubHostTooOld": "Aggiorna questo server per aggiungere skill da GitHub.",
  "error.skill.publishGithub": "{name} proviene da GitHub. Puoi pubblicare solo le skill che hai creato.",
} as const satisfies PartialTranslation<typeof source>;
