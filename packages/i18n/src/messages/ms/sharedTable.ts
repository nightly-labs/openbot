import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/sharedTable";

export const messages = {
  "sharedTable.title": "Jadual",
  "sharedTable.description": "Perkara yang disimpan oleh ejen antara tugasan, dengan ejen yang memulakan setiap set rekod",
  "sharedTable.close": "Tutup jadual",
  "sharedTable.loading": "Memuatkan jadual…",
  "sharedTable.empty":
    "Belum ada jadual. Ejen membuatnya sendiri apabila tugasan memerlukan rekod antara giliran, dan setiap ejen boleh menggunakannya.",
  "sharedTable.loadFailed": "Tidak dapat memuatkan jadual.",
  "sharedTable.deleteFailed": "Tidak dapat memadamkan ini.",
  "sharedTable.madeOutside": "Dibuat di luar OpenBot · mana-mana ejen boleh memadamkannya",
  "sharedTable.keptBy": "Disimpan oleh {name}",
  "sharedTable.keptByDeleted": "Disimpan oleh ejen yang tidak lagi wujud",
  "sharedTable.deleteName": "Padam {name}",
  "sharedTable.confirmDelete": "Padamkan ini untuk setiap ejen? Rekod tidak dapat dipulihkan.",
  "sharedTable.notCounted": "tidak dikira",
  "sharedTable.records": { other: "{count} rekod" },
} as const satisfies PartialTranslation<typeof source>;
