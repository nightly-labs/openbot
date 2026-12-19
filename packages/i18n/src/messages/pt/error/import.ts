import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/import";

export const messages = {
  "error.import.manifestNotJson": "{manifest} não contém JSON válido.",
  "error.import.notAgentExport": "{manifest} não é uma exportação de agentes do OpenBot.",
  "error.import.newerExportSkill":
    "Esta exportação foi feita por uma habilidade de exportação mais nova. Atualize o OpenBot e tente novamente.",
  "error.import.noAgents": "Não há agentes na exportação.",
  "error.import.tooManyAgents": "A exportação tem mais de {limit} agentes.",
  "error.import.tooManyChannels": "A exportação tem mais de {limit} canais.",
  "error.import.channelSkipped": "{name}: o canal foi ignorado porque nenhum dos agentes dele está na exportação.",
  "error.import.membersLeftOut": "{name}: os membros que não são agentes desta exportação ficaram de fora.",
  "error.import.leadNotMember": "{name}: o líder não é um membro, então o canal fica sem líder.",
  "error.import.routineLimit": "{name}: somente as primeiras {limit} rotinas foram importadas.",
  "error.import.routineInvalid":
    "{name}: a rotina “{routine}” foi ignorada porque o nome, o texto ou o agendamento dela é inválido.",
  "error.import.memoriesSkipped":
    "{name}: {skipped} memórias foram ignoradas porque estão vazias ou têm mais de {limit} caracteres.",
  "error.import.memoryLimit": "{name}: somente as primeiras {limit} memórias foram importadas.",
  "error.import.manifestMissing": "A exportação precisa incluir {manifest}.",
  "error.import.skillFolderMissing": "{name}: a pasta de habilidade {skill} não tem SKILL.md.",
  "error.import.avatarSkipped": "{name}: o avatar foi ignorado porque não é um PNG, JPEG ou WebP com menos de 512 KB.",
  "error.import.exportClosed": "A exportação não está mais aberta. Escolha-a de novo.",
  "error.import.agentNotInExport": "A seleção cita um agente que não está na exportação.",
  "error.import.channelNotInExport": "A seleção cita um canal que não está na exportação.",
  "error.import.serverAgentLimit": "Cada servidor comporta no máximo {limit} agentes.",
  "error.import.exportChanged": "A exportação mudou depois de verificada. Escolha-a de novo.",
  "error.import.noMembersImported": "Nenhum dos agentes dele foi importado.",
  "error.import.leadNotImported": "{name}: o líder dele não foi importado, então ele fica sem líder.",
  "error.import.routineSkipped": "{name}: a rotina “{routine}” foi ignorada. {reason}",
  "error.import.fileRenamed": "{name}: {file} já existe, então esta cópia foi salva como {saved}.",
  "error.import.fileSkipped": "{name}: o arquivo {file} foi ignorado. {reason}",
  "error.import.chooseZip": "Escolha um arquivo com extensão .zip.",
  "error.import.unsafeFile": "A exportação inclui um arquivo inseguro: {name}",
  "error.import.tooManyFiles": "A exportação deve ter no máximo {limit} arquivos.",
  "error.import.diskSpace":
    "{name}: os arquivos precisam de {size} GB de espaço livre em disco, e há {free} GB livres. Libere espaço e importe o agente novamente.",
  "error.import.remoteExpandedTooLarge":
    "A exportação descompactada deve ter menos de 500 MB e menos de {limit} arquivos.",
  "error.import.zipInvalid":
    "O arquivo selecionado não é um .zip válido. Se o Grok Bot ainda está salvando, aguarde e escolha-o de novo.",
  "error.import.entryDamaged": "O arquivo está danificado na exportação.",
  "error.import.foldersSkipped":
    "{number} arquivos nas pastas .git e node_modules ficam de fora. Uma ferramenta pode criá-los de novo.",
  "error.import.empty": "Não há nada na exportação.",
  "error.import.remoteZipTooLarge":
    "Para importar em um servidor em que você entrou, a exportação deve ser um .zip com menos de 100 MB.",
  "error.import.hostBusy": "O servidor está lendo outras exportações. Tente de novo em alguns minutos.",
  "error.import.uploadDiskSpace":
    "A exportação precisa de {size} GB de espaço livre no servidor, e há {free} GB livres. Libere espaço no servidor e escolha a exportação novamente.",
  "error.import.remoteZipTooLargeOldHost":
    "Este servidor aceita uma exportação de até 100 MB. Atualize o OpenBot no servidor para importar uma exportação maior.",
  "error.import.skillKept":
    "{name}: o servidor já tem a habilidade “{skill}”, então o agente usa essa habilidade. Peça a um administrador que a atualize.",
  "error.import.skillRenamed":
    '{name}: o nome da habilidade "{skill}" é parecido demais com o de outra habilidade, por isso ela é salva como "{renamed}".',
  "error.import.transferRemoteTooLarge":
    "Um arquivo de transferência para um servidor ao qual você se conectou deve ter menos de 100 MB. Desative os arquivos do espaço de trabalho ou exporte menos agentes.",
  "error.import.transferNotFile": "Este arquivo não é um arquivo de transferência do OpenBot.",
  "error.import.transferNewer":
    "Uma versão mais nova do OpenBot criou este arquivo. Atualize o OpenBot e tente de novo.",
  "error.import.transferEmpty": "O arquivo não contém agentes nem configurações.",
  "error.import.transferTooLarge":
    "Um arquivo de transferência deve ter menos de 2 GB e de 50.000 arquivos. Desative os arquivos do espaço de trabalho ou exporte menos agentes.",
  "error.import.transferOverLimit":
    "Um arquivo de transferência deve ter menos de 64 GB e de 500.000 arquivos. Desative os arquivos do espaço de trabalho ou exporte menos agentes.",
  "error.import.transferHostUpdate":
    "Este servidor aceita arquivos de transferência com menos de 2 GB e de 50.000 arquivos. Atualize o servidor para enviar um arquivo maior.",
  "error.import.transferAgentInvalid": "O agente {number} no arquivo é inválido e por isso foi ignorado.",
  "error.import.transferSettingsInvalid":
    "As configurações do app no arquivo são inválidas e por isso não foram importadas.",
  "error.import.transferModelMissing":
    "{name}: o modelo “{model}” ainda não está disponível aqui, então o agente usa o modelo padrão. Escolha o modelo de novo quando o provedor dele estiver pronto.",
  "error.import.transferSettingSkipped": "{name} não foi importado. {reason}",
  "error.import.transferRunsSkipped": '{name}: o histórico de execuções da rotina "{routine}" não é importado.',
  "error.import.transferSharedSkillsSkipped":
    "Não foi possível ler as habilidades compartilhadas, então elas não estão no arquivo.",
  "error.import.transferSharedSkillsNotAdded":
    "Não foi possível adicionar a este servidor as habilidades compartilhadas do arquivo.",
  "error.import.transferMemberPreferencesSkipped": {
    one: "Não foi possível salvar as escolhas de {count} membro.",
    other: "Não foi possível salvar as escolhas de {count} membros.",
  },
  "error.import.transferSharedSkillExists":
    "Já existe neste servidor uma habilidade compartilhada com este nome e outros arquivos.",
  "error.import.transferServerPreferencesSkipped": {
    one: "{count} preferência do servidor no arquivo não é válida aqui, então não é importada.",
    other: "{count} preferências do servidor no arquivo não são válidas aqui, então não são importadas.",
  },
  "error.import.transferRoutineFlowSkipped": "A importação deixou de fora um fluxo de rotina. {reason}",
  "error.import.transferCustomAgentCommand":
    "{name}: agentes personalizados não são importados, porque executam um comando. Verifique o comando “{command}” e adicione o agente de novo em Configurações.",
  "error.import.transferSkillLimit":
    "{name}: só as primeiras {limit} de suas {total} habilidades estão no arquivo, porque um agente pode ter {limit} habilidades.",
  "error.import.transferFilesGone":
    "{number} arquivos foram excluídos durante a exportação, então não estão no arquivo.",
  "error.import.transferFileBusy":
    "Outro programa está usando “{item}”, então a exportação não consegue lê-lo. Feche esse programa e tente de novo.",
  "error.import.transferFileNoAccess":
    "O OpenBot não tem permissão para ler “{item}”. Altere as permissões e tente de novo.",
  "error.import.transferFilePathLong":
    "O caminho de “{item}” é longo demais, então a exportação não consegue lê-lo. Mova-o ou renomeie-o para encurtar o caminho e tente de novo.",
  "error.import.transferFileUnreadable":
    "A exportação não consegue ler “{item}”. Feche os programas que o usam ou mova-o para fora desta pasta e tente de novo.",
  "error.import.transferProviderKey": "{name}: digite a chave de API de novo em Configurações.",
  "error.import.transferAgentEnv": "{name}: digite os valores de {names} de novo em Configurações.",
  "error.import.transferMcpValues":
    "{name}: o servidor MCP foi adicionado desativado. Verifique o comando, digite os valores e o endereço completo de novo e ative-o na Loja, Apps.",
  "error.import.transferMcpSignIn":
    "{name}: o app foi adicionado desativado. Conecte-o de novo e ative-o na Loja, Apps.",
  "error.import.transferValuesCleared":
    "{name}: valores que podem conter um segredo foram removidos dos argumentos ou do endereço. Digite-os de novo em Configurações.",
  "error.import.transferSharedKept": "{number} arquivos da pasta Shared já estão aqui, então são mantidos como estão.",
  "error.import.transferPartSkipped":
    "Algumas partes do arquivo não puderam ser importadas. As outras partes estão neste servidor, então não importe o arquivo de novo.",
} as const satisfies PartialTranslation<typeof source>;
