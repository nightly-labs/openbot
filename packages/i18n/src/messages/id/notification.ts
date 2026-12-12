import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/notification";

export const messages = {
  "notification.needsInput": "Memerlukan masukan Anda.",
  "notification.needsApproval": "Memerlukan persetujuan Anda.",
  "notification.needsBrowserStep": "Memerlukan Anda menyelesaikan langkah di browser.",
  "notification.waitsForSignIn": "Menunggu masuk ke {provider}.",
  "notification.needsApprovalFor": "Memerlukan persetujuan Anda: {action}",
  "notification.finished": "Selesai bekerja.",
  "notification.workflowApproval": "Sebuah langkah menunggu persetujuan Anda.",
  "notification.workflowOutput": "Alur kerja memiliki hasil baru.",
  "notification.failed": "Berhenti karena kesalahan.",
  "notification.subagentFailed": "Subagen berhenti karena kesalahan.",
  "notification.subagentFailedFor": "Subagen berhenti karena kesalahan: {task}",
  "notification.channelTitle": "{agent} di {channel}",
  "notification.channelMessage": "Mengirim pesan.",
  "notification.usageLimit.title": "Akun {provider} mencapai batasnya",
  "notification.usageLimit.body": { other: "{count} agen menunggu. OpenBot akan mencoba lagi nanti." },
  "notification.usageLimit.bodyResets": { other: "{count} agen menunggu. Direset {reset}." },
  "notification.machineAlert.disk": "{server}: disk {percent} penuh",
  "notification.machineAlert.memory": "{server}: memori {percent} terpakai",
  "notification.machineAlert.cpu": "{server}: CPU {percent} sibuk",
  "notification.machineAlert.body": "Melewati batas peringatan {level}. Lihat Pengaturan server > Penyimpanan.",
  "notification.test": "Notifikasi berfungsi.",
  "notification.welcome": "OpenBot akan memberi tahu Anda di sini saat agen memerlukan Anda.",
  "notification.toast.region": "Notifikasi",
  "notification.toast.close": "Tutup notifikasi",
} as const satisfies PartialTranslation<typeof source>;
