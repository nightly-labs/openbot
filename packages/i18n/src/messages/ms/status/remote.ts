import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/remote";

export const messages = {
  "status.remote.setupMacOnly": "Persediaan kebenaran tersedia pada macOS.",
  "status.remote.setupInstallHost": "Pasang komponen hos desktop jauh, kemudian semak semula.",
  "status.remote.setupUpdateRuntime": "Kemas kini masa jalan desktop jauh untuk menyemak kebenaran macOS.",
  "status.remote.setupCheckFailed":
    "Sunshine tidak dapat melengkapkan semakan kebenaran. Semak sesi hos, kemudian cuba lagi.",
  "status.remote.setupServiceFailed":
    "Perkhidmatan desktop jauh tidak dapat dimulakan. Pastikan pengguna macOS ini mempunyai sesi GUI yang aktif.",
  "status.remote.connectingSunshine": "Menyambung melalui Sunshine…",
  "status.remote.switchingMonitor": "Menukar monitor kongsi…",
  "status.remote.controlConnected": "Kawalan jauh disambungkan.",
  "status.remote.controlFailed": "Kawalan jauh gagal.",
  "status.remote.stagePreferences": "Memuatkan keutamaan sembang setempat: {reason}",
  "status.remote.stageConnection": "Menyambung ke desktop: {reason}",
  "status.remote.stageCompatibility": "Menyemak keserasian desktop: {reason}",
  "status.remote.stageAgents": "Memuatkan ejen: {reason}",
  "status.remote.stageReads": "Memuatkan status bacaan: {reason}",
  "status.remote.suspendedDetail": "Kemas kini OpenBot Mobile atau aplikasi desktop sebelum menyambung.\n{detail}",
  "status.remote.cooldownDetail":
    "Sambungan gagal selepas {limit} percubaan. Mencuba semula dalam {minutes}:{seconds}.\n{detail}",
  "status.remote.cooldown": "Sambungan gagal selepas {limit} percubaan. Mencuba semula dalam {minutes}:{seconds}.",
  "status.remote.connectionLostDetail": {
    other: "Sambungan terputus. Mencuba semula dalam {count}s.\n{detail}",
  },
  "status.remote.connectionLost": {
    other: "Sambungan terputus. Mencuba semula dalam {count}s.",
  },
  "status.remote.attemptFailedDetail": {
    other: "Percubaan sambungan gagal. Mencuba semula dalam {count}s.\n{detail}",
  },
  "status.remote.attemptFailed": {
    other: "Percubaan sambungan gagal. Mencuba semula dalam {count}s.",
  },
  "status.remote.reconnectingDetail": {
    other: "Menyambung semula {attempt}/{count}\n{detail}",
  },
  "status.remote.reconnecting": { other: "Menyambung semula {attempt}/{count}" },
  "status.remote.messageCut":
    "[{size} MB daripada mesej ini tidak ditunjukkan pada peranti ini. Bukanya pada komputer yang menjalankan pelayan untuk membaca kesemuanya.]",
} as const satisfies PartialTranslation<typeof source>;
