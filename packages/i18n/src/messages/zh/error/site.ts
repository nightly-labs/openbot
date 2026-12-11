import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/site";

export const messages = {
  "error.site.absolutePath": "请选择网站目录的绝对路径。",
  "error.site.rootSymlink": "托管网站中不允许使用符号链接。",
  "error.site.notDirectory": "网站源必须是目录。",
  "error.site.outsideWorkspace": "网站必须位于该助手的工作区或 OpenBot Shared 内。",
  "error.site.packageJsonInvalid": "该网站的 package.json 无效。",
  "error.site.astroServerOutput": "Astro 需要使用静态输出。",
  "error.site.astroAdapter": "不允许使用 Astro 服务器适配器和 React 集成。",
  "error.site.astroApiRoutes": "不允许使用 Astro API 路由和服务器操作。",
  "error.site.astroMiddleware": "不允许使用 Astro 中间件和服务器源码。",
  "error.site.astroNotBuilt": "请先构建 Astro 项目。它需要已有的 dist/ 目录。",
  "error.site.astroDistNotDirectory": "Astro 的 dist/ 必须是真实的目录。",
  "error.site.astroDistOutside": "Astro 的 dist/ 需要放在项目目录里。",
  "error.site.directoryOutsideRoot": "网站目录必须位于源根目录内。",
  "error.site.siteTooLarge": "该网站超过 2 MB 的上限。",
  "error.site.missingIndex": "网站根目录必须包含 index.html。",
  "error.site.symlink": "不支持符号链接：{name}",
  "error.site.unsupportedEntry": "不支持的网站条目：{name}",
  "error.site.tooManyFiles": "一个网站最多可以包含 {limit} 个文件。",
  "error.site.hiddenFile": "不允许使用隐藏文件：{path}",
  "error.site.unsafePath": "不允许使用此文件路径：{path}",
  "error.site.secretFile": "不允许包含凭据、私钥和服务器源码：{path}",
  "error.site.fileType": "不允许使用此文件类型：{path}",
  "error.site.fileOutsideRoot": "网站文件必须位于源根目录内：{path}",
  "error.site.fileTooLarge": "有文件超过 1 MB 的上限：{path}",
  "error.site.serverLimit": {
    one: "该服务器已达到 {count} 个活跃站点的上限。要发布其他站点，请删除一个站点，或使用站点更多套餐的云服务器。",
    other: "该服务器已达到 {count} 个活跃站点的上限。要发布其他站点，请删除一个站点，或使用站点更多套餐的云服务器。",
  },
  "error.site.sharedLimit":
    "您账户中没有套餐的服务器共享其活跃站点，且已全部占用。要在此发布站点，请删除这些服务器之一上的站点、为许可证添加用户，或使用套餐包含更多站点的云服务器。",
  "error.site.accountLimit": "您的账户在其所有服务器上的活跃站点已达上限：{count}。要发布另一个站点，请删除一个站点。",
  "error.site.unlinkedLimit": {
    one: "该电脑不是服务器，其账户已达到 {count} 个活跃站点的上限。要发布其他站点，请删除一个站点，或使用站点更多套餐的云服务器。",
    other:
      "该电脑不是服务器，其账户已达到 {count} 个活跃站点的上限。要发布其他站点，请删除一个站点，或使用站点更多套餐的云服务器。",
  },
} as const satisfies PartialTranslation<typeof source>;
