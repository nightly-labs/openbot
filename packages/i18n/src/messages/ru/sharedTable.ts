import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/sharedTable";

export const messages = {
  "sharedTable.title": "Таблицы",
  "sharedTable.description":
    "То, что агенты хранят между задачами, с указанием агента, который начал каждый набор записей",
  "sharedTable.close": "Скрыть таблицы",
  "sharedTable.loading": "Таблицы загружаются…",
  "sharedTable.empty":
    "Таблиц пока нет. Агент создаёт таблицу сам, когда задаче нужны записи между ходами, и ею может пользоваться любой агент.",
  "sharedTable.loadFailed": "Таблицы не загрузились.",
  "sharedTable.deleteFailed": "Не удалось удалить.",
  "sharedTable.madeOutside": "Создано вне OpenBot · удалить может любой агент",
  "sharedTable.keptBy": "Хранит: {name}",
  "sharedTable.keptByDeleted": "Принадлежит агенту, которого больше нет",
  "sharedTable.deleteName": "Удалить «{name}»",
  "sharedTable.confirmDelete": "Удалить для всех агентов? Записи нельзя будет восстановить.",
  "sharedTable.notCounted": "не учитывается",
  "sharedTable.records": {
    one: "Записей: {count}",
    few: "Записей: {count}",
    many: "Записей: {count}",
    other: "Записей: {count}",
  },
} as const satisfies PartialTranslation<typeof source>;
