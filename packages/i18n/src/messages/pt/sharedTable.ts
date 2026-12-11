import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/sharedTable";

export const messages = {
  "sharedTable.title": "Tabelas",
  "sharedTable.description":
    "O que os agentes guardam entre as tarefas, com o agente que iniciou cada conjunto de registros",
  "sharedTable.close": "Fechar as tabelas",
  "sharedTable.loading": "Carregando as tabelas…",
  "sharedTable.empty":
    "Nenhuma tabela ainda. Um agente cria uma sozinho quando uma tarefa precisa de registros entre os turnos, e todos os agentes podem usá-la.",
  "sharedTable.loadFailed": "Falha ao carregar as tabelas.",
  "sharedTable.deleteFailed": "Não foi possível excluir isto.",
  "sharedTable.madeOutside": "Criada fora do OpenBot · qualquer agente pode apagá-la",
  "sharedTable.keptBy": "Guardada por {name}",
  "sharedTable.keptByDeleted": "Guardada por um agente que já não existe",
  "sharedTable.deleteName": "Apagar {name}",
  "sharedTable.confirmDelete": "Excluir isto para todos os agentes? Não é possível recuperar os registros.",
  "sharedTable.notCounted": "não contado",
  "sharedTable.records": {
    one: "{count} registro",
    other: "{count} registros",
  },
} as const satisfies PartialTranslation<typeof source>;
