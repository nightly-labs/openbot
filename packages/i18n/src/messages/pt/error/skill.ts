import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/skill";

export const messages = {
  "error.skill.symlinks": "Pacotes de habilidades não podem conter links simbólicos.",
  "error.skill.expandedTooLarge": "A habilidade descompactada deve ter menos de 10 MB.",
  "error.skill.irregularEntry": "Pacotes de habilidades podem conter somente arquivos e pastas comuns.",
  "error.skill.packageTooLarge": "O pacote da habilidade deve ter menos de 10 MB.",
  "error.skill.missingSkillFile": "O pacote da habilidade deve conter SKILL.md na raiz.",
  "error.skill.frontmatterMissing": "SKILL.md deve começar com um cabeçalho YAML.",
  "error.skill.metadataInvalid": "Os metadados de SKILL.md são inválidos.",
  "error.skill.nameAndDescriptionRequired": "SKILL.md precisa de um nome e uma descrição válidos.",
  "error.skill.zipInvalid": "O ZIP selecionado é inválido.",
  "error.skill.fileCountInvalid": "O pacote da habilidade tem uma quantidade inválida de arquivos.",
  "error.skill.slugInvalid": "O nome da habilidade não forma um slug válido.",
  "error.skill.tooManyFiles": "Uma habilidade pode conter no máximo {limit} arquivos.",
  "error.skill.unsafeFile": "O pacote da habilidade contém um arquivo inseguro: {name}",
  "error.skill.markdownTooLarge": "SKILL.md tem mais de 256 KB.",
  "error.skill.markdownUnreadable": "Não foi possível ler SKILL.md.",
  "error.skill.frontmatterInvalid": "O cabeçalho de SKILL.md não é um YAML válido.",
  "error.skill.descriptionLength": "SKILL.md precisa de uma descrição de 1 a {limit} caracteres.",
  "error.skill.nameMismatch": 'SKILL.md precisa de "name: {slug}", igual ao nome da pasta.',
  "error.skill.draftExpired": "O pacote de habilidade selecionado expirou. Escolha-o novamente.",
  "error.skill.localHasNoVersion": "Uma habilidade local não tem uma versão publicada.",
  "error.skill.publishLocalFirst": "Publique as habilidades locais separadamente antes de publicar este agente.",
  "error.skill.bundleMismatch": "A habilidade baixada não corresponde ao registro assinado no catálogo.",
  "error.skill.metadataMismatch": "Os metadados da habilidade baixada não correspondem ao catálogo.",
  "error.skill.folderTaken": "Outra habilidade instalada usa este nome de pasta.",
  "error.skill.replaceModified": "Esta habilidade tem alterações locais. Confirme a substituição para continuar.",
  "error.skill.removeModified": "Esta habilidade tem alterações locais. Confirme a remoção para excluí-las.",
  "error.skill.notFound": "Habilidade não encontrada.",
  "error.skill.disableModified":
    "Esta habilidade tem alterações locais. Salve ou concilie as duas cópias dos provedores antes de desativá-la.",
  "error.skill.disableDifferentChanges":
    "Esta habilidade foi alterada de duas formas diferentes. Peça ao agente para manter só uma versão e desative a habilidade de novo.",
  "error.skill.disableNeedsRepair": "Esta habilidade precisa ser reparada antes de ser desativada.",
  "error.skill.enableNeedsRepair": "Esta habilidade precisa ser reparada antes de ser ativada.",
  "error.skill.providerFolderOccupied":
    "A pasta desta habilidade no provedor está ocupada. Mova ou concilie os arquivos antes de ativá-la.",
  "error.skill.chooseLocalAgent": "Escolha um agente local primeiro.",
  "error.skill.localLibraryUnavailable": "A biblioteca de habilidades locais está indisponível.",
  "error.skill.lockInvalid": "O registro da habilidade instalada é inválido. Ele não foi alterado.",
  "error.skill.installPathSymlink": "Os caminhos de instalação de habilidades não podem conter links simbólicos.",
  "error.skill.duplicateSlug": 'Duas habilidades se chamam "{slug}". Renomeie uma delas antes de publicar.',
  "error.skill.publishNeedsRepair": "{name} tem alterações locais ou precisa de reparos antes de publicar.",
  "error.skill.publishUntracked":
    "{name} foi instalada antes do controle exato de versões. Atualize ou repare a habilidade antes de publicar.",
  "error.skill.tooManySkills": "Um agente pode ter até {limit} habilidades.",
  "error.skill.ownSkillExists":
    "Este agente já tem uma habilidade própria chamada {slug}. Peça ao agente para renomear ou excluir essa habilidade e depois adicione esta habilidade de novo.",
  "error.skill.managedSlug":
    "O OpenBot dá a cada agente sua própria habilidade {slug}. Dê outro nome a esta habilidade.",
  "error.skill.templateMarkdownTooLarge": "{name}: SKILL.md tem mais de 64 KB. Encurte o texto antes de publicar.",
  "error.skill.localNoRevisions": "A habilidade local não tem revisões publicadas.",
  "error.skill.localNotFound": "Esta habilidade local não existe. Confira o ID dela na lista de habilidades locais.",
  "error.skill.localRevisionNotFound":
    "Esta habilidade local não tem a revisão {revision}. A revisão mais recente é {latest}.",
  "error.skill.localRevisionAhead":
    "A revisão {revision} desta habilidade ainda não existe. A revisão mais recente é {latest}. Defina expectedRevision como {latest}.",
  "error.skill.localRevisionChanged":
    "Esta habilidade mudou depois da revisão {revision}. A revisão mais recente é {latest}. Leia-a antes de revisá-la.",
  "error.skill.localNameTaken": "Já existe uma habilidade local com este nome. Revise a habilidade existente.",
  "error.skill.localNameClash":
    'Este nome e a habilidade local "{name}" viram "{slug}". Para alterar essa habilidade, revise-a. Para adicionar uma nova habilidade, mude as letras latinas ou os números deste nome.',
  "error.skill.localKeepName": "Mantenha o nome da habilidade ao revisá-la.",
  "error.skill.localRelativeFolder":
    "Use uma pasta de habilidade com caminho relativo dentro do espaço de trabalho do agente atual.",
  "error.skill.localSourceOutside": "A origem da habilidade deve estar dentro do espaço de trabalho do agente.",
  "error.skill.localSourceNotFolder": "A origem da habilidade deve ser uma pasta.",
  "error.skill.localMissingSkillFile": "A pasta da habilidade precisa de SKILL.md na raiz.",
  "error.skill.pathSymlink": "Os caminhos de habilidades não podem conter links simbólicos.",
  "error.skill.folderNotRead": "{provider} não lê {folder}. Copie esta pasta para {target}.",
  "error.skill.githubLinkInvalid": "Cole um link para um repositório ou pasta do GitHub.",
  "error.skill.githubNotFound": "O OpenBot não consegue abrir {repository}. O repositório é privado ou não existe.",
  "error.skill.githubNoSkills": "Não há SKILL.md em {folder}.",
  "error.skill.githubUnavailable": "O OpenBot não consegue ler o GitHub agora. Tente novamente mais tarde.",
  "error.skill.githubRateLimited":
    "O GitHub limita a frequência com que o OpenBot pode lê-lo sem uma conta. Tente novamente em uma hora.",
  "error.skill.githubTooLarge":
    "O OpenBot não consegue ler todos os arquivos de {repository}. O repositório é grande demais.",
  "error.skill.githubHostTooOld": "Atualize este servidor para adicionar habilidades do GitHub.",
  "error.skill.publishGithub": "{name} vem do GitHub. Você só pode publicar as habilidades que criou.",
} as const satisfies PartialTranslation<typeof source>;
