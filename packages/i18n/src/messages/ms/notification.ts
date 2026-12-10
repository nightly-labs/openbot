import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/notification";

export const messages = {
  "notification.needsInput": "Perlukan input anda.",
  "notification.needsApproval": "Perlukan kelulusan anda.",
  "notification.needsBrowserStep": "Perlukan anda melengkapkan satu langkah dalam pelayar.",
  "notification.waitsForSignIn": "Menunggu log masuk {provider}.",
  "notification.needsApprovalFor": "Perlukan kelulusan anda: {action}",
  "notification.finished": "Selesai bekerja.",
  "notification.workflowApproval": "Satu langkah menunggu kelulusan anda.",
  "notification.workflowOutput": "Aliran kerja mempunyai hasil baharu.",
  "notification.failed": "Berhenti dengan ralat.",
  "notification.subagentFailed": "Sub-ejen berhenti dengan ralat.",
  "notification.subagentFailedFor": "Sub-ejen berhenti dengan ralat: {task}",
  "notification.channelTitle": "{agent} dalam {channel}",
  "notification.channelMessage": "Menghantar mesej.",
  "notification.usageLimit.title": "Akaun {provider} mencapai hadnya",
  "notification.usageLimit.body": { other: "{count} ejen menunggu. OpenBot akan cuba lagi nanti." },
  "notification.usageLimit.bodyResets": { other: "{count} ejen menunggu. Ditetapkan semula {reset}." },
  "notification.machineAlert.disk": "{server}: cakera {percent} penuh",
  "notification.machineAlert.memory": "{server}: memori {percent} digunakan",
  "notification.machineAlert.cpu": "{server}: CPU {percent} sibuk",
  "notification.machineAlert.body": "Melepasi tahap amaran {level}. Lihat Tetapan pelayan > Storan.",
  "notification.test": "Pemberitahuan berfungsi.",
  "notification.welcome": "OpenBot akan memaklumkan anda di sini apabila ejen memerlukan anda.",
  "notification.toast.region": "Pemberitahuan",
  "notification.toast.close": "Tutup pemberitahuan",
} as const satisfies PartialTranslation<typeof source>;
