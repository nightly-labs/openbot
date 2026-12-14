import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/skill";

export const messages = {
  "error.skill.symlinks": "Pacotes de habilidade não podem ter links simbólicos.",
  "error.skill.expandedTooLarge": "A habilidade expandida deve ter menos de 10 MB.",
  "error.skill.irregularEntry": "Pacotes de habilidades só podem conter arquivos e pastas comuns.",
  "error.skill.packageTooLarge": "O pacote da habilidade precisa ter menos de 10 MB.",
  "error.skill.missingSkillFile": "O pacote da habilidade precisa ter SKILL.md na raiz.",
  "error.skill.frontmatterMissing": "O SKILL.md deve começar com um frontmatter YAML.",
  "error.skill.metadataInvalid": "Os metadados do SKILL.md são inválidos.",
  "error.skill.nameAndDescriptionRequired": "O SKILL.md precisa de um nome e uma descrição válidos.",
  "error.skill.zipInvalid": "O ZIP escolhido não é válido.",
  "error.skill.fileCountInvalid": "O pacote da habilidade tem um número inválido de arquivos.",
  "error.skill.slugInvalid": "O nome da habilidade não pode formar um slug válido.",
  "error.skill.tooManyFiles": "Uma habilidade comporta no máximo {limit} arquivos.",
  "error.skill.unsafeFile": "O pacote da habilidade inclui um arquivo inseguro: {name}",
  "error.skill.markdownTooLarge": "O SKILL.md é maior que 256 KB.",
  "error.skill.markdownUnreadable": "Não foi possível ler o SKILL.md.",
  "error.skill.frontmatterInvalid": "O frontmatter do SKILL.md não é um YAML válido.",
  "error.skill.descriptionLength": "O SKILL.md precisa de uma descrição de 1 a {limit} caracteres.",
  "error.skill.nameMismatch": "O SKILL.md precisa de “name: {slug}”, igual ao nome da pasta dele.",
  "error.skill.draftExpired": "O pacote de habilidade selecionado expirou. Escolha-o de novo.",
  "error.skill.localHasNoVersion": "Uma habilidade local não tem versão publicada.",
  "error.skill.publishLocalFirst": "Antes de publicar este agente, publique as habilidades locais à parte.",
  "error.skill.bundleMismatch": "A habilidade baixada não correspondeu ao registro assinado do catálogo.",
  "error.skill.metadataMismatch": "Os metadados da habilidade baixada não coincidem com o catálogo.",
  "error.skill.folderTaken": "Já há outra habilidade instalada com este nome de pasta.",
  "error.skill.replaceModified": "Esta habilidade tem alterações locais. Confirme a troca para continuar.",
  "error.skill.removeModified": "Esta habilidade tem alterações locais. Confirme a remoção para apagá-las.",
  "error.skill.notFound": "Não encontramos a habilidade.",
  "error.skill.disableModified":
    "Esta habilidade tem alterações locais. Salve ou reconcilie as duas cópias do provedor antes de desativá-la.",
  "error.skill.disableNeedsRepair": "Esta habilidade precisa de reparo antes de poder ser desativada.",
  "error.skill.enableNeedsRepair": "Esta habilidade precisa de reparo antes de poder ser ativada.",
  "error.skill.providerFolderOccupied":
    "A pasta do provedor desta habilidade está ocupada. Mova ou reconcilie os arquivos dela antes de ativá-la.",
  "error.skill.chooseLocalAgent": "Escolha primeiro um agente local.",
  "error.skill.localLibraryUnavailable": "A biblioteca local de habilidades está indisponível.",
  "error.skill.lockInvalid": "O registro da habilidade instalada é inválido. Ele foi deixado sem alterações.",
  "error.skill.installPathSymlink": "Caminhos de instalação de habilidades não podem conter links simbólicos.",
  "error.skill.duplicateSlug": "Duas habilidades se chamam “{slug}”. Renomeie uma delas antes de publicar.",
  "error.skill.publishNeedsRepair": "{name} tem alterações locais ou precisa de reparo antes de ser publicada.",
  "error.skill.publishUntracked":
    "{name} foi instalada antes do rastreamento de versão exata. Atualize-a ou repare-a antes de publicar.",
  "error.skill.tooManySkills": "Cada agente pode ter até {limit} habilidades.",
  "error.skill.ownSkillExists":
    "Este agente já tem uma habilidade própria chamada {slug}. Peça ao agente para renomear ou excluir essa habilidade e depois adicione esta habilidade de novo.",
  "error.skill.managedSlug":
    "O OpenBot dá a cada agente sua própria habilidade {slug}. Dê outro nome a esta habilidade.",
  "error.skill.templateMarkdownTooLarge": "{name}: o SKILL.md é maior que 64 KB. Encurte-o antes de publicar.",
  "error.skill.localNoRevisions": "A habilidade local ainda não tem revisões publicadas.",
  "error.skill.localNotFound": "Esta habilidade local não existe. Confira o ID dela na lista de habilidades locais.",
  "error.skill.localRevisionNotFound":
    "Esta habilidade local não tem a revisão {revision}. A revisão mais recente é {latest}.",
  "error.skill.localRevisionAhead":
    "A revisão {revision} desta habilidade ainda não existe. A revisão mais recente é {latest}. Defina expectedRevision como {latest}.",
  "error.skill.localRevisionChanged":
    "Esta habilidade mudou depois da revisão {revision}. A revisão mais recente é {latest}. Leia-a antes de revisá-la.",
  "error.skill.localNameTaken": "Já existe uma habilidade local com este nome. Revise-a em vez disso.",
  "error.skill.localNameClash":
    'Este nome e a habilidade local "{name}" viram "{slug}". Para alterar essa habilidade, revise-a. Para adicionar uma nova habilidade, mude as letras latinas ou os números deste nome.',
  "error.skill.localKeepName": "Mantenha o nome da habilidade inalterado ao revisá-la.",
  "error.skill.localRelativeFolder":
    "Use uma pasta de habilidade relativa dentro do espaço de trabalho do agente atual.",
  "error.skill.localSourceOutside": "A origem da habilidade precisa estar no espaço de trabalho do agente.",
  "error.skill.localSourceNotFolder": "A origem da habilidade precisa ser uma pasta.",
  "error.skill.localMissingSkillFile": "A pasta da habilidade precisa ter SKILL.md na raiz.",
  "error.skill.pathSymlink": "Caminhos de habilidades não podem conter links simbólicos.",
  "error.skill.folderNotRead": "O {provider} não lê {folder}. Copie esta pasta para {target}.",
  "error.skill.githubLinkInvalid": "Cole um link para um repositório ou pasta do GitHub.",
  "error.skill.githubNotFound": "O OpenBot não consegue abrir {repository}. O repositório é privado ou não existe.",
  "error.skill.githubNoSkills": "Não há SKILL.md em {folder}.",
  "error.skill.githubUnavailable": "O OpenBot não consegue ler o GitHub agora. Tente novamente mais tarde.",
  "error.skill.githubRateLimited":
    "O GitHub limita a frequência com que o OpenBot pode lê-lo sem uma conta. Tente novamente em uma hora.",
  "error.skill.githubTooLarge":
    "O OpenBot não consegue ler todos os arquivos de {repository}. O repositório é grande demais.",
  "error.skill.githubHostTooOld": "Atualize este servidor para adicionar habilidades do GitHub.",
  "error.skill.skillmdUnavailable": "O OpenBot não consegue usar o SkillMD agora. Verifique a conexão e tente de novo.",
  "error.skill.skillmdBadResponse": "O SkillMD enviou uma resposta que o OpenBot não consegue ler.",
  "error.skill.skillmdNotVerified":
    "Esta habilidade não é verificada. O OpenBot instala apenas habilidades verificadas do SkillMD.",
  "error.skill.skillmdHostTooOld": "Atualize este servidor para pesquisar no SkillMD.",
  "error.skill.publishGithub": "{name} vem do GitHub. Você só pode publicar as habilidades que criou.",
} as const satisfies PartialTranslation<typeof source>;
