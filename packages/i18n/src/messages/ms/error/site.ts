import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/site";

export const messages = {
  "error.site.absolutePath": "Pilih laluan direktori tapak mutlak.",
  "error.site.rootSymlink": "Symlink tidak dibenarkan dalam tapak terhos.",
  "error.site.notDirectory": "Sumber tapak mestilah direktori.",
  "error.site.outsideWorkspace": "Tapak mestilah berada di dalam ruang kerja ejen ini atau OpenBot Shared.",
  "error.site.packageJsonInvalid": "package.json tapak tidak sah.",
  "error.site.astroServerOutput": "Astro mesti menggunakan output statik.",
  "error.site.astroAdapter": "Penyesuai pelayan Astro dan penyepaduan React tidak dibenarkan.",
  "error.site.astroApiRoutes": "Laluan API Astro dan tindakan pelayan tidak dibenarkan.",
  "error.site.astroMiddleware": "Perisian tengah Astro dan sumber pelayan tidak dibenarkan.",
  "error.site.astroNotBuilt": "Bina projek Astro terlebih dahulu. Direktori dist/ sedia adanya diperlukan.",
  "error.site.astroDistNotDirectory": "dist/ Astro mestilah direktori sebenar.",
  "error.site.astroDistOutside": "dist/ Astro mesti kekal di dalam direktori projek.",
  "error.site.directoryOutsideRoot": "Direktori tapak mesti kekal di dalam akar sumber.",
  "error.site.siteTooLarge": "Tapak melebihi had 2 MB.",
  "error.site.missingIndex": "Akar tapak mesti mengandungi index.html.",
  "error.site.symlink": "Symlink tidak dibenarkan: {name}",
  "error.site.unsupportedEntry": "Entri tapak tidak disokong: {name}",
  "error.site.tooManyFiles": "Sesebuah tapak boleh mengandungi paling banyak {limit} fail.",
  "error.site.hiddenFile": "Fail tersembunyi tidak dibenarkan: {path}",
  "error.site.unsafePath": "Laluan fail ini tidak dibenarkan: {path}",
  "error.site.secretFile": "Kelayakan, kunci peribadi dan sumber pelayan tidak dibenarkan: {path}",
  "error.site.fileType": "Jenis fail ini tidak dibenarkan: {path}",
  "error.site.fileOutsideRoot": "Fail tapak mesti kekal di dalam akar sumber: {path}",
  "error.site.fileTooLarge": "Satu fail melebihi had 1 MB: {path}",
  "error.site.serverLimit": {
    other:
      "Pelayan ini telah mencapai had {count} tapak aktifnya. Untuk menerbitkan tapak lain, padam satu tapak atau gunakan pelayan awan dengan pelan yang mempunyai lebih banyak tapak.",
  },
  "error.site.sharedLimit":
    "Pelayan bagi akaun anda yang tiada pelan berkongsi tapak aktifnya, dan semuanya sedang digunakan. Untuk menerbitkan tapak di sini, padam satu tapak pada salah satu pelayan ini, tambahkan pengguna pada lesen anda, atau gunakan pelayan awan dengan pelan yang mempunyai lebih banyak tapak.",
  "error.site.accountLimit":
    "Akaun anda mempunyai bilangan maksimum tapak aktif pada semua pelayannya: {count}. Untuk menerbitkan tapak lain, padam satu tapak.",
  "error.site.unlinkedLimit": {
    other:
      "Komputer ini bukan pelayan, dan akaunnya telah mencapai had {count} tapak aktifnya. Untuk menerbitkan tapak lain, padam satu tapak atau gunakan pelayan awan dengan pelan yang mempunyai lebih banyak tapak.",
  },
} as const satisfies PartialTranslation<typeof source>;
