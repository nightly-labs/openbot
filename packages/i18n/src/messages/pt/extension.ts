import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "O OpenBot não consegue se conectar a {host} neste navegador. Verifique se a extensão pode acessar {host} nas configurações de Acesso ao site e se nenhum firewall, VPN ou política da empresa bloqueia o acesso. Depois tente de novo.",
  "extension.signIn.accessOff": "O Chrome bloqueia o OpenBot",
  "extension.signIn.accessOffDetail": "O acesso a {host} está desativado.",
  "extension.signIn.allow": "Permitir",
  "extension.signIn.cannotReach": "Não foi possível acessar o OpenBot",
  "extension.signIn.tipVpn": "Desative sua VPN ou proxy.",
  "extension.signIn.tipIt": "Peça à equipe de TI para permitir {host}.",
  "extension.signIn.tipFirewall": "Libere o Chrome no seu firewall.",
  "extension.signIn.connected": "Conectado ao OpenBot",
  "extension.home.settings": "Configurações",
  "extension.browser.shareTabs": "Compartilhar abas do navegador",
  "extension.browser.shareTabsDescription":
    "Permite que agentes vejam títulos e endereços das abas abertas sem parâmetros de consulta e perguntem antes de usar uma aba.",
  "extension.signIn.withApp": "Enviar para meus apps OpenBot",
  "extension.signIn.appDescription": "Enviamos um pedido de entrada ao OpenBot no seu computador e no seu celular.",
  "extension.signIn.email": "E-mail",
  "extension.signIn.approveTitle": "Aprove no seu dispositivo",
  "extension.signIn.approveBody": "Abra o OpenBot em um dos seus dispositivos e escolha este número.",
  "extension.signIn.number": "Número {value}",
  "extension.signIn.deniedTitle": "Pedido negado",
  "extension.signIn.deniedBody": "Alguém negou no app OpenBot. Ninguém entrou.",
  "extension.signIn.blockedTitle": "Número errado",
  "extension.signIn.blockedBody": "Alguém escolheu outro número no app OpenBot. Ninguém entrou.",
  "extension.signIn.expiredTitle": "Pedido expirado",
  "extension.signIn.expiredBody": "Ninguém respondeu em 5 minutos. Ninguém entrou.",
  "extension.signIn.rateLimited": "Pedidos de entrada demais. Tente novamente em {minutes} min.",
  "extension.signIn.appHint":
    "Só os apps do OpenBot com o e-mail que você digitou recebem o pedido. No OpenBot, confira o e-mail em Configurações → Perfil. Se os pedidos de entrada estiverem pausados lá, clique em Reativar.",
} as const satisfies PartialTranslation<typeof source>;
