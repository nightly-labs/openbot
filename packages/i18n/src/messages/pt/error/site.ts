import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/site";

export const messages = {
  "error.site.absolutePath": "Informe o caminho absoluto do diretório do site.",
  "error.site.rootSymlink": "Sites hospedados não aceitam links simbólicos.",
  "error.site.notDirectory": "A origem do site precisa ser um diretório.",
  "error.site.outsideWorkspace": "O site precisa estar no espaço de trabalho deste agente ou no OpenBot Shared.",
  "error.site.packageJsonInvalid": "O package.json do site não é válido.",
  "error.site.astroServerOutput": "O Astro precisa usar saída estática.",
  "error.site.astroAdapter": "Adaptadores de servidor do Astro e a integração com React não são permitidos.",
  "error.site.astroApiRoutes": "Rotas de API e ações de servidor do Astro não são permitidas.",
  "error.site.astroMiddleware": "Middleware e código-fonte de servidor do Astro não são permitidos.",
  "error.site.astroNotBuilt": "Compile o projeto Astro primeiro. O diretório dist/ existente dele é obrigatório.",
  "error.site.astroDistNotDirectory": "O dist/ do Astro precisa ser um diretório de verdade.",
  "error.site.astroDistOutside": "O dist/ do Astro deve ficar dentro do diretório do projeto.",
  "error.site.directoryOutsideRoot": "Os diretórios do site devem ficar dentro da raiz de origem.",
  "error.site.siteTooLarge": "O site passa do limite de 2 MB.",
  "error.site.missingIndex": "A raiz do site precisa conter index.html.",
  "error.site.symlink": "Links simbólicos não são aceitos: {name}",
  "error.site.unsupportedEntry": "Item do site não compatível: {name}",
  "error.site.tooManyFiles": "Um site comporta no máximo {limit} arquivos.",
  "error.site.hiddenFile": "Arquivos ocultos não são aceitos: {path}",
  "error.site.unsafePath": "Este caminho de arquivo não é aceito: {path}",
  "error.site.secretFile": "Credenciais, chaves privadas e código-fonte de servidor não são permitidos: {path}",
  "error.site.fileType": "Este tipo de arquivo não é aceito: {path}",
  "error.site.fileOutsideRoot": "Os arquivos do site devem ficar dentro da raiz de origem: {path}",
  "error.site.fileTooLarge": "Um arquivo passa do limite de 1 MB: {path}",
  "error.site.serverLimit": {
    one: "Este servidor atingiu o limite de {count} site ativo. Para publicar outro site, exclua um site ou use um servidor na nuvem com um plano que tenha mais sites.",
    other:
      "Este servidor atingiu o limite de {count} sites ativos. Para publicar outro site, exclua um site ou use um servidor na nuvem com um plano que tenha mais sites.",
  },
  "error.site.sharedLimit":
    "Os servidores da sua conta sem plano compartilham seus sites ativos, e todos estão em uso. Para publicar um site aqui, exclua um site em um desses servidores, adicione usuários à sua licença ou use um servidor na nuvem com um plano que tenha mais sites.",
  "error.site.accountLimit":
    "Sua conta tem o número máximo de sites ativos em todos os seus servidores: {count}. Para publicar outro site, exclua um site.",
  "error.site.unlinkedLimit": {
    one: "Este computador não é um servidor, e a conta dele atingiu o limite de {count} site ativo. Para publicar outro site, exclua um site ou use um servidor na nuvem com um plano que tenha mais sites.",
    other:
      "Este computador não é um servidor, e a conta dele atingiu o limite de {count} sites ativos. Para publicar outro site, exclua um site ou use um servidor na nuvem com um plano que tenha mais sites.",
  },
} as const satisfies PartialTranslation<typeof source>;
