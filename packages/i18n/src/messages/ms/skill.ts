import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/skill";

export const messages = {
  "skill.title": "Kemahiran",
  "skill.close": "Tutup kemahiran",
  "skill.detailsDescription": "Butiran {name}",
  "skill.assignedDescription": "Kemahiran yang diberikan kepada {name}",
  "skill.addFromMarketplace": "Tambah daripada marketplace",
  "skill.limitReached":
    "Ejen ini telah mencapai had {limit} kemahiran. Buang satu kemahiran sebelum menambah yang lain.",
  "skill.managedOnHost": "Kemahiran untuk ejen ini diuruskan pada hos.",
  "skill.loading": "Memuatkan kemahiran…",
  "skill.loadingDetails": "Memuatkan butiran…",
  "skill.emptyEnabled": "Ejen ini tiada kemahiran yang didayakan.",
  "skill.emptyAssigned": "Ejen ini belum mempunyai kemahiran yang diberikan.",
  "skill.folderSkill": "OpenBot tidak memasang kemahiran ini. Sunting atau buangnya dalam {location}.",
  "skill.moreFor": "Lagi untuk {name}",
  "skill.update": "Kemas kini",
  "skill.updateName": "Kemas kini {name}",
  "skill.enableName": "Dayakan {name}",
  "skill.repair": "Baiki",
  "skill.uninstall": "Nyahpasang",
  "skill.version": "v{version}",
  "skill.versionUpdate": "v{installed} · v{available} tersedia",

  "skill.loadFailed": "Tidak dapat memuatkan kemahiran.",
  "skill.loadDetailsFailed": "Tidak dapat memuatkan butiran kemahiran.",
  "skill.enableFailed": "Tidak dapat mendayakan kemahiran.",
  "skill.disableFailed": "Tidak dapat melumpuhkan kemahiran.",
  "skill.removeFailed": "Tidak dapat membuang kemahiran.",
  "skill.updateFailed": "Tidak dapat mengemas kini kemahiran.",

  "skill.confirm.replaceTitle": "Gantikan perubahan tempatan?",
  "skill.confirm.removeTitle": "Buang kemahiran ini?",
  "skill.confirm.replaceBody":
    "Mengemas kini kemahiran ini menggantikan fail tempatan dengan pakej kemahiran terkini. Suntingan anda dalam folder kemahiran ini akan hilang.",
  "skill.confirm.removeModifiedBody":
    "Kemahiran ini mempunyai perubahan tempatan dalam ruang kerja ejen. Buang akan memadam fail tersebut. Mesej sembang asal kekal.",
  "skill.confirm.removeBody": "OpenBot akan membuang kemahiran ini daripada ejen. Sejarah sembang kekal.",
  "skill.confirm.replace": "Gantikan kemahiran",
  "skill.confirm.remove": "Buang kemahiran",

  "skill.unavailable.readOnly": "Kemahiran jauh adalah baca sahaja.",
  "skill.unavailable.add": "Tambah kemahiran ini untuk mencubanya.",
  "skill.unavailable.repair": "Baiki kemahiran ini untuk mencubanya.",
  "skill.unavailable.updateVersion": "Kemas kini kemahiran ini untuk mencuba versi ini.",
  "skill.unavailable.updateRevision": "Kemas kini kemahiran ini untuk mencuba semakan ini.",
  "skill.unavailable.saving": "Tunggu kemahiran ini selesai disimpan, kemudian cuba lagi.",
  "skill.unavailable.composer": "Penggubah ejen tidak tersedia.",

  "skill.toolbar.source": "Sumber kemahiran",
  "skill.toolbar.all": "Semua",
  "skill.toolbar.local": "Tempatan",
  "skill.toolbar.enabled": "Didayakan",
  "skill.toolbar.create": "Cipta kemahiran",

  "skill.local.loadFailed": "Tidak dapat memuatkan kemahiran tempatan.",
  "skill.local.toggleFailed": "Tidak dapat menukar status kemahiran.",
  "skill.local.addFailed": "Tidak dapat menambah kemahiran tempatan.",
  "skill.local.back": "Kembali ke kemahiran tempatan",
  "skill.local.added": "Ditambah",
  "skill.local.add": "Tambah kemahiran",
  "skill.local.loading": "Memuatkan kemahiran tempatan…",
  "skill.local.empty": "Belum ada kemahiran tempatan.",

  "skill.preview.label": "Pratonton {name}",
  "skill.preview.creator": "Oleh {name}",
  "skill.preview.examplePrompt": "Bantu saya menggunakan kemahiran ini.",
  "skill.preview.try": "Cuba kemahiran",
  "skill.preview.linkFailed": "Tidak dapat membuka pautan.",

  "skill.marketplace.changed": { other: "{name} ditukar pada {count} ejen." },
  "skill.marketplace.updated": { other: "{name} dikemas kini pada {count} ejen." },
  "skill.marketplace.undone": "Perubahan kepada {name} dibatalkan.",
  "skill.marketplace.confirmAgents": "Ejen: {agents}.",
  "skill.marketplace.limitReason": "Satu ejen boleh mempunyai sehingga {limit} kemahiran.",
  "skill.marketplace.cannotRemove": "OpenBot tidak dapat membuang kemahiran terbina dalam atau kemahiran yang tidak dipasangnya.",
} as const satisfies PartialTranslation<typeof source>;
