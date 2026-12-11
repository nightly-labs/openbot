import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "Zona waktu lokal tidak valid.",
  "error.marketplace.installedAgentMissing": "Agen yang diinstal sudah tidak ada.",
  "error.marketplace.differentListing": "Agen lokal ini diinstal dari agen Marketplace yang berbeda.",
  "error.marketplace.marketplaceAvatarInvalid": "Avatar agen Marketplace tidak valid.",
  "error.marketplace.shareCardInvalid": "Kartu berbagi tidak valid.",
  "error.marketplace.cannotPublish": "Agen ini tidak dapat dipublikasikan.",
  "error.marketplace.templateName": { other: "Beri agen ini nama sepanjang 1 hingga {count} karakter." },
  "error.marketplace.templateRole": { other: "Peran lebih panjang dari {count} karakter. Persingkat." },
  "error.marketplace.templateNoInstructions": "Tambahkan instruksi ke agen ini sebelum memublikasikannya.",
  "error.marketplace.templateInstructions": { other: "Instruksi lebih panjang dari {count} karakter. Persingkat." },
  "error.marketplace.templateAvatar": "Avatar agen ini tidak valid. Pilih lagi di pengaturan agen.",
  "error.marketplace.templateSkills": { other: "Agen dapat memublikasikan hingga {count} skill. Hapus sebagian." },
  "error.marketplace.templateLocalSkills": {
    other: "Agen dapat memublikasikan hingga {count} skill lokal. Hapus sebagian.",
  },
  "error.marketplace.templateSkill": 'Skill "{name}" tidak dapat dipublikasikan. Periksa nama dan SKILL.md-nya.',
  "error.marketplace.templateRoutines": {
    other: "Agen dapat memublikasikan hingga {count} rutinitas. Hapus sebagian.",
  },
  "error.marketplace.templateRoutine": {
    other: 'Rutinitas "{name}" memerlukan nama hingga {count} karakter dan sebuah instruksi.',
  },
  "error.marketplace.templateRoutineNoName": "tanpa nama",
  "error.marketplace.templateTooLarge":
    "Agen ini terlalu besar untuk dipublikasikan. Persingkat instruksi, skill, atau rutinitasnya.",
  "error.marketplace.linkInvalid": "Tautan agen tidak valid.",
  "error.marketplace.changedSinceOpened":
    "Agen ini berubah setelah Anda membukanya. Buka tautan lagi untuk meninjau versi baru.",
  "error.marketplace.avatarInvalid": "Avatar agen tidak valid.",
  "error.marketplace.secretInName": "Hapus rahasia atau alamat email dari nama sebelum memublikasikan.",
  "error.marketplace.secretInTitle": "Hapus rahasia atau alamat email dari judul sebelum memublikasikan.",
  "error.marketplace.secretInInstructions": "Hapus rahasia atau alamat email dari instruksi sebelum memublikasikan.",
  "error.marketplace.secretInRoutine":
    'Hapus rahasia atau alamat email dari rutinitas "{name}" sebelum memublikasikan.',
  "error.marketplace.secretInSkill": 'Hapus rahasia atau alamat email dari skill "{name}" sebelum memublikasikan.',
  "error.marketplace.savedSecretInName":
    "Ada kata dalam nama yang merupakan atau mengandung kata sandi atau rahasia lain yang disimpan OpenBot. Ubah kata atau rahasia tersebut, lalu publikasikan lagi.",
  "error.marketplace.savedSecretInTitle":
    "Ada kata dalam judul yang merupakan atau mengandung kata sandi atau rahasia lain yang disimpan OpenBot. Ubah kata atau rahasia tersebut, lalu publikasikan lagi.",
  "error.marketplace.savedSecretInInstructions":
    "Ada kata dalam instruksi yang merupakan atau mengandung kata sandi atau rahasia lain yang disimpan OpenBot. Ubah kata atau rahasia tersebut, lalu publikasikan lagi.",
  "error.marketplace.savedSecretInRoutine":
    'Ada kata dalam rutinitas "{name}" yang merupakan atau mengandung kata sandi atau rahasia lain yang disimpan OpenBot. Ubah kata atau rahasia tersebut, lalu publikasikan lagi.',
  "error.marketplace.savedSecretInSkill":
    'Ada kata dalam skill "{name}" yang merupakan atau mengandung kata sandi atau rahasia lain yang disimpan OpenBot. Ubah kata atau rahasia tersebut, lalu publikasikan lagi.',
  "error.marketplace.catalogLoadFailed": "Marketplace tidak dapat dimuat. Coba lagi.",
  "error.marketplace.templateUnreadable":
    "Agen yang dibagikan ini tidak dapat dibaca. Pemiliknya mungkin telah menghapusnya.",
} as const satisfies PartialTranslation<typeof source>;
