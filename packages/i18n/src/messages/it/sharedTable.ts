import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/sharedTable";

export const messages = {
  "sharedTable.title": "Tabelle condivise",
  "sharedTable.description":
    "Ciò che gli agenti conservano tra un’attività e l’altra, con l’agente che ha avviato ogni gruppo di record",
  "sharedTable.close": "Chiudi l’elenco delle tabelle",
  "sharedTable.loading": "Caricamento tabelle in corso…",
  "sharedTable.empty":
    "Ancora nessuna tabella. Un agente ne crea una da sé quando un’attività richiede record tra un turno e l’altro, e ogni agente può usarla.",
  "sharedTable.loadFailed": "Non è stato possibile caricare le tabelle.",
  "sharedTable.deleteFailed": "Non è stato possibile eliminare questo elemento.",
  "sharedTable.madeOutside": "Creata fuori da OpenBot · ogni agente può eliminarla",
  "sharedTable.keptBy": "Conservata da {name}",
  "sharedTable.keptByDeleted": "Conservata da un agente che non esiste più",
  "sharedTable.deleteName": "Cancella {name}",
  "sharedTable.confirmDelete": "Eliminarla per tutti gli agenti? I record non si possono recuperare.",
  "sharedTable.notCounted": "non conteggiati",
  "sharedTable.records": {
    one: "{count} record",
    many: "{count} di record",
    other: "{count} record",
  },
} as const satisfies PartialTranslation<typeof source>;
