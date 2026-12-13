import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Selecionar",
  "mobile.shared.crop.label": "Enquadramento da foto",
  "mobile.shared.crop.hint": "Arraste para mover a foto. Faça o gesto de pinça para dimensioná-la.",
  "mobile.shared.splash.loading": "Carregando a conta",
  "mobile.shared.photo.openFailed": "Não foi possível abrir esta foto. Tente de novo.",
  "mobile.shared.photo.tooLarge":
    "O OpenBot não conseguiu reduzir esta foto o bastante. Escolha uma foto mais simples.",
  "mobile.shared.save.changes": "Salvar as alterações",
  "mobile.shared.permission.openSettings": "Abrir Ajustes",
  "mobile.shared.permission.notNow": "Agora não",
  "mobile.shared.permission.camera.title": "O acesso à câmera está desativado",
  "mobile.shared.permission.camera.body": "Ative a câmera para o OpenBot em Ajustes para ler códigos e tirar fotos.",
  "mobile.shared.permission.microphone.title": "O microfone está desativado",
  "mobile.shared.permission.microphone.body": "Ative o microfone para o OpenBot em Ajustes para ditar e falar.",
  "mobile.shared.permission.photos.title": "O acesso às fotos está desativado",
  "mobile.shared.permission.photos.body":
    "Ative o acesso às fotos para o OpenBot em Ajustes para salvar e anexar fotos.",
  "mobile.shared.permission.notifications.title": "As notificações estão desativadas",
  "mobile.shared.permission.notifications.body":
    "Ative as notificações para o OpenBot em Ajustes para receber respostas e pedidos.",
  "mobile.shared.permission.location.title": "O acesso à localização está desativado",
  "mobile.shared.permission.location.body":
    "Ative o acesso à localização para o OpenBot em Ajustes para compartilhar sua localização.",
  "mobile.shared.unavailable.permissionTitle": "Indisponível para sua função",
  "mobile.shared.unavailable.permissionBody": "Peça a um proprietário ou administrador deste servidor.",
  "mobile.shared.unavailable.updateTitle": "Este servidor precisa de uma atualização",
  "mobile.shared.unavailable.updateBody": "Atualize o OpenBot neste servidor para usar isto no seu celular.",
  "mobile.shared.unavailable.offlineTitle": "Este servidor está offline",
  "mobile.shared.unavailable.offlineBody": "Isto aparece quando o servidor se conectar.",
} as const satisfies PartialTranslation<typeof source>;
