import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/computerUse";

export const messages = {
  "computerUse.permission.screenRecording.title": "Gravação de tela",
  "computerUse.permission.screenRecording.description": "Permite que o OpenBot veja as janelas dos apps.",
  "computerUse.permission.screenRecording.stillMissing":
    "Se a chave já estiver ativada, remova o OpenBot de Gravação de tela e áudio do sistema com − e adicione-o de novo. Depois, reinicie o OpenBot.",
  "computerUse.permission.screenRecording.pane": "Gravação de tela e áudio do sistema",
  "computerUse.permission.accessibility.title": "Acessibilidade",
  "computerUse.permission.accessibility.description": "Deixa o OpenBot clicar e digitar.",
  "computerUse.permission.accessibility.stillMissing":
    "Se a chave já estiver ativada, remova o OpenBot de Acessibilidade com − e adicione-o de novo.",
  "computerUse.permission.accessibility.pane": "Acessibilidade",
  "computerUse.error.check": "O OpenBot não pôde verificar o Uso do computador.",
  "computerUse.error.openSettings": "O OpenBot não pôde abrir os Ajustes do Sistema.",
  "computerUse.error.startDriver": "O OpenBot não conseguiu iniciar o driver do Uso do computador.",
  "computerUse.checkAgain": "Verificar de novo",
  "computerUse.checking": "Conferindo o Uso do computador",
  "computerUse.unavailable.title": "O Uso do computador ainda está indisponível",
  "computerUse.permissions.title": "Permissões de sistema",
  "computerUse.permissions.description": "O macOS gerencia as permissões.",
  "computerUse.browserProfileAccess.title": "Usar perfis do navegador com sessão iniciada",
  "computerUse.browserProfileAccess.description":
    "Todos os agentes com permissão para usar este computador podem acessar suas contas no Chrome e em outros navegadores compatíveis por meio da depuração remota. Alterar esta configuração reinicia o uso do computador.",
  "computerUse.ready.title": "O Uso do computador já pode ser usado",
  "computerUse.ready.description":
    "O OpenBot pode ver e interagir com os apps neste computador. Este sistema não pede nenhuma permissão extra.",
  "computerUse.limited.title": "O Uso do computador está limitado nesta área de trabalho",
  "computerUse.openSettingsFailed.title": "Falha ao abrir os Ajustes do Sistema",
  "computerUse.restartRequired.title": "Reinicialização necessária",
  "computerUse.restartRequired.description":
    "O macOS ainda bloqueia cliques e digitação. Se isso voltar após reiniciar, remova o OpenBot de Acessibilidade e adicione-o de novo.",
  "computerUse.restartRequired.action": "Reiniciar o OpenBot",
  "computerUse.compact.title": "Ativar o Uso do computador",
  "computerUse.compact.description": "Permita que o OpenBot veja e interaja com os apps neste computador.",
  "computerUse.granted": "Liberada",
  "computerUse.opening": "Abrindo…",
  "computerUse.manage": "Gerenciar",
  "computerUse.grant": "Permitir",
  "computerUse.manageLabel": "Gerenciar {permission}",
  "computerUse.grantLabel": "Permitir {permission}",
  "computerUse.help.title": "Ative {permission}",
  "computerUse.help.enabled": "Permissão de {permission} ativada",
  "computerUse.help.enableApp": "Ative a chave ao lado de {name}.",
  "computerUse.help.ifMissing": "Se o app não estiver na lista, arraste-o para ela.",
  "computerUse.help.select": "Pressione {shortcut} para selecionar uma área.",
  "computerUse.help.reopen": "Se o macOS solicitar, encerre e abra {name} novamente.",
  "computerUse.help.dragLabel": "Arraste {name} para os Ajustes do Sistema ou pressione para mostrá-lo no Finder",
  "computerUse.help.showInFinder": "Revelar no Finder",
  "computerUse.help.revealFailed": "Falha ao mostrar o aplicativo no Finder.",
  "computerUse.help.dragFailed": "Falha ao arrastar o aplicativo.",
  "computerUse.highlight.working": "O OpenBot trabalha em {title}",
} as const satisfies PartialTranslation<typeof source>;
