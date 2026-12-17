import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/link";

export const messages = {
  "mobile.link.connectFailed": "O OpenBot não conseguiu conectar. Tente de novo.",
  "mobile.link.invite.signInTitle": "Entre para participar deste servidor",
  "mobile.link.invite.signInDescription":
    "Leia o código QR no OpenBot do seu computador. Depois você poderá revisar o convite.",
  "mobile.link.invite.cancel": "Cancelar o convite",
  "mobile.link.pairing.title": "Conectar o celular",
  "mobile.link.pairing.alreadySignedIn":
    "Você já está conectado. Saia da conta em Configurações antes de conectar outra.",
  "mobile.link.pairing.description": "Continue só se você pediu este link do Conectar celular no seu computador.",
  "mobile.link.pairing.accountService":
    "Este link se conecta ao serviço de contas em {origin}, não ao serviço de contas do OpenBot.",
  "mobile.link.pairing.connect": "Conectar",
  "mobile.link.plugin.title": "Abrir a página do plugin",
  "mobile.link.plugin.description": "Abra este plugin no site do OpenBot.",
  "mobile.link.plugin.openFailed": "Falha ao abrir a página do plugin.",
  "mobile.link.plugin.view": "Exibir plugin",
  "mobile.link.email.title": "Abra este e-mail em um computador",
  "mobile.link.email.description":
    "A página de e-mail fica no OpenBot do seu computador. Você também pode abrir o e-mail em um navegador.",
  "mobile.link.email.browser": "Abrir no navegador",
  "mobile.link.email.openFailed": "Não foi possível abrir o e-mail no navegador.",
  "mobile.link.unavailable.title": "Link não disponível",
  "mobile.link.unavailable.description":
    "Este link é inválido, não está mais disponível ou não é compatível com o celular.",
  "mobile.link.unavailable.home": "Ir para o início",
  "mobile.link.template.signInTitle": "Entre para adicionar este agente",
  "mobile.link.template.signInDescription":
    "Leia o código QR no OpenBot do seu computador. Depois você poderá revisar o agente antes de adicioná-lo.",
  "mobile.link.template.loading": "Carregando o agente…",
  "mobile.link.template.creator": "Criado por {name}",
  "mobile.link.template.section.instructions": "Instruções",
  "mobile.link.template.section.skills": "Habilidades",
  "mobile.link.template.section.noSkills": "Sem habilidades.",
  "mobile.link.template.section.routines": "Rotinas",
  "mobile.link.template.section.noRoutines": "Sem rotinas.",
  "mobile.link.template.skill.local": "Habilidade local (apenas SKILL.md)",
  "mobile.link.template.skill.marketplace": "Habilidade da loja, versão {version}",
  "mobile.link.template.server.title": "Incluir no servidor",
  "mobile.link.template.server.footer": "Só aparecem os servidores em que você é proprietário ou administrador.",
  "mobile.link.template.server.updateRequired":
    "Para adicionar agentes compartilhados, atualize o OpenBot neste servidor.",
  "mobile.link.template.server.none":
    "Só proprietários e administradores de um servidor podem adicionar um agente compartilhado.",
  "mobile.link.template.install.action": "Incluir agente",
  "mobile.link.template.install.pending": "Incluindo…",
  "mobile.link.template.install.failed": "Falha ao adicionar o agente.",
  "mobile.link.template.notFound.title": "Agente não localizado",
  "mobile.link.template.notFound.description": "Este agente compartilhado não existe, ou o criador dele o despublicou.",
  "mobile.link.template.error.title": "Falha ao carregar o agente",
  "mobile.link.template.error.loadFailed": "Não foi possível ler o agente compartilhado. Tente de novo.",
  "mobile.link.template.error.unsupported":
    "Este servidor não aceita agentes compartilhados. Atualize o OpenBot no computador que roda o servidor.",
} as const satisfies PartialTranslation<typeof source>;
