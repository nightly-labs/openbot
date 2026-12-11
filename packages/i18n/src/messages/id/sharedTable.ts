import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/sharedTable";

export const messages = {
  "sharedTable.title": "Tabel",
  "sharedTable.description": "Yang disimpan agen di antara tugas, beserta agen yang memulai setiap kumpulan catatan",
  "sharedTable.close": "Tutup tabel",
  "sharedTable.loading": "Memuat tabel…",
  "sharedTable.empty":
    "Belum ada tabel. Agen membuatnya sendiri saat tugas memerlukan catatan di antara giliran, dan setiap agen dapat menggunakannya.",
  "sharedTable.loadFailed": "Tidak dapat memuat tabel.",
  "sharedTable.deleteFailed": "Tidak dapat menghapus ini.",
  "sharedTable.madeOutside": "Dibuat di luar OpenBot · agen mana pun dapat menghapusnya",
  "sharedTable.keptBy": "Disimpan oleh {name}",
  "sharedTable.keptByDeleted": "Disimpan oleh agen yang sudah tidak ada",
  "sharedTable.deleteName": "Hapus {name}",
  "sharedTable.confirmDelete": "Hapus ini untuk semua agen? Catatan tidak dapat dipulihkan.",
  "sharedTable.notCounted": "tidak dihitung",
  "sharedTable.records": { other: "{count} catatan" },
} as const satisfies PartialTranslation<typeof source>;
