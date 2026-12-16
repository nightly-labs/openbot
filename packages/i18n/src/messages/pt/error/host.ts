import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/host";

export const messages = {
  "error.host.iceServersMissing": "O Signal remoto não forneceu servidores ICE.",
  "error.host.keyRotationUnavailable": "Este servidor não pode alterar a chave sem o serviço de contas.",
  "error.host.keyRotationRefused":
    "O serviço de contas não aceitou a nova chave do servidor. A chave atual continua em uso.",
  "error.host.webRtcNotConfigured": "O serviço de anfitrião WebRTC não está configurado.",
  "error.host.runtimeNotInstalled": "O ambiente da área de trabalho remota não está instalado.",
  "error.host.setupUnavailable": "A configuração de permissões está indisponível.",
  "error.host.accountChangedDuringUpdate": "A conta conectada mudou enquanto este servidor era atualizado.",
  "error.host.nameBeforePublish": "Antes de publicar este OpenBot, dê um nome a ele.",
  "error.host.memberNotFound": "Esse membro remoto não existe.",
  "error.host.publishBeforeInvite": "Para criar um convite, primeiro torne este OpenBot público.",
  "error.host.teamAccessUnavailable": "O acesso à sua equipe está indisponível.",
  "error.host.ownerIdentityUnavailable": "A identidade do dono do computador anfitrião está indisponível.",
  "error.host.reserveAddressFailed": "Falha ao reservar o endereço público.",
  "error.host.publishFailed": "Falha ao publicar este OpenBot.",
  "error.host.mobileConnectPublishFailed": "Não foi possível publicar este OpenBot para o Mobile Connect.",
  "error.host.mobileConnectHostChanged": "O computador anfitrião do Mobile Connect mudou. Tente novamente.",
  "error.host.mobileConnectHostMismatch": "Sua conta tem outra chave para este servidor. Tente novamente.",
  "error.host.noServer": "Este computador não tem nenhum servidor para alterar.",
  "error.host.identityLocalOnly":
    "O nome e o logotipo do servidor só podem ser alterados no computador em que ele roda.",
  "error.host.timezoneInvalid": "Este fuso horário não é conhecido.",
  "error.host.signalHomeUnknown": "Este servidor do Signal não está disponível.",
  "error.host.turnLimitInvalid": "Este limite de threads não é válido.",
  "error.host.agentLimitInvalid": "Este limite de agentes não é válido.",
  "error.host.maintenanceInterrupted":
    "A manutenção do computador anfitrião foi interrompida. Verifique o aplicativo e redefina o estado do computador anfitrião antes de tentar de novo.",
  "error.host.updateFailed":
    "A atualização do computador anfitrião falhou durante {phase}. Verifique a propriedade do pacote, a assinatura, o status dos tenants e o espaço livre em disco antes de redefinir o estado.",
  "error.host.tenantsNotIdle": "Os tenants não ficaram ociosos por cinco minutos dentro de duas horas.",
  "error.host.tenantShutdownTimeout":
    "O desligamento dos tenants excedeu o tempo limite. Nenhuma substituição do aplicativo foi iniciada.",
  "error.host.tenantHealthMissing":
    "Os relatórios de saúde dos tenants estão ausentes ou indicam problemas após a reinicialização. Inspecione as sessões dos tenants antes de outra atualização.",
  "error.host.sharedInstructionsInvalid": "Este texto não é válido ou é longo demais.",
  "error.host.personalityInvalid": "Este estilo de resposta não é conhecido.",
} as const satisfies PartialTranslation<typeof source>;
