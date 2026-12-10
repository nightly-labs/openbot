import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "Zon waktu setempat tidak sah.",
  "error.marketplace.installedAgentMissing": "Ejen yang dipasang tidak lagi wujud.",
  "error.marketplace.differentListing": "Ejen setempat ini dipasang daripada ejen pasaran yang berbeza.",
  "error.marketplace.marketplaceAvatarInvalid": "Avatar ejen pasaran tidak sah.",
  "error.marketplace.shareCardInvalid": "Kad kongsi tidak sah.",
  "error.marketplace.cannotPublish": "Ejen ini tidak dapat diterbitkan.",
  "error.marketplace.templateName": {
    other: "Berikan ejen ini nama sepanjang 1 hingga {count} aksara.",
  },
  "error.marketplace.templateRole": {
    other: "Peranan lebih panjang daripada {count} aksara. Pendekkannya.",
  },
  "error.marketplace.templateNoInstructions": "Tambahkan arahan pada ejen ini sebelum menerbitkannya.",
  "error.marketplace.templateInstructions": {
    other: "Arahan lebih panjang daripada {count} aksara. Pendekkannya.",
  },
  "error.marketplace.templateAvatar": "Avatar ejen ini tidak sah. Pilihnya semula dalam tetapan ejen.",
  "error.marketplace.templateSkills": {
    other: "Satu ejen boleh menerbitkan sehingga {count} kemahiran. Buang sebahagian daripadanya.",
  },
  "error.marketplace.templateLocalSkills": {
    other: "Satu ejen boleh menerbitkan sehingga {count} kemahiran setempat. Buang sebahagian daripadanya.",
  },
  "error.marketplace.templateSkill": 'Kemahiran "{name}" tidak dapat diterbitkan. Semak nama dan SKILL.md nya.',
  "error.marketplace.templateRoutines": {
    other: "Satu ejen boleh menerbitkan sehingga {count} rutin. Buang sebahagian daripadanya.",
  },
  "error.marketplace.templateRoutine": {
    other: 'Rutin "{name}" memerlukan nama sehingga {count} aksara dan satu arahan.',
  },
  "error.marketplace.templateRoutineNoName": "tanpa nama",
  "error.marketplace.templateTooLarge":
    "Ejen ini terlalu besar untuk diterbitkan. Pendekkan arahan, kemahiran atau rutinnya.",
  "error.marketplace.linkInvalid": "Pautan ejen tidak sah.",
  "error.marketplace.changedSinceOpened":
    "Ejen ini berubah selepas anda membukanya. Buka pautan itu semula untuk menyemak versi baharu.",
  "error.marketplace.avatarInvalid": "Avatar ejen tidak sah.",
  "error.marketplace.secretInName": "Buang rahsia atau alamat e-mel daripada nama sebelum menerbitkan.",
  "error.marketplace.secretInTitle": "Buang rahsia atau alamat e-mel daripada tajuk sebelum menerbitkan.",
  "error.marketplace.secretInInstructions":
    "Buang rahsia atau alamat e-mel daripada arahan sebelum menerbitkan.",
  "error.marketplace.secretInRoutine":
    'Buang rahsia atau alamat e-mel daripada rutin "{name}" sebelum menerbitkan.',
  "error.marketplace.secretInSkill": 'Buang rahsia atau alamat e-mel daripada kemahiran "{name}" sebelum menerbitkan.',
  "error.marketplace.catalogLoadFailed": "Pasaran tidak dapat dimuatkan. Cuba lagi.",
  "error.marketplace.templateUnreadable": "Ejen kongsi ini tidak dapat dibaca. Pemiliknya mungkin telah membuangnya.",
} as const satisfies PartialTranslation<typeof source>;
