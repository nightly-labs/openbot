import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/site";

export const messages = {
  "error.site.absolutePath": "Pilih path absolut direktori situs.",
  "error.site.rootSymlink": "Symlink tidak diizinkan di situs yang di-host.",
  "error.site.notDirectory": "Sumber situs harus berupa direktori.",
  "error.site.outsideWorkspace": "Situs harus berada di dalam ruang kerja agen ini atau OpenBot Shared.",
  "error.site.packageJsonInvalid": "package.json situs tidak valid.",
  "error.site.astroServerOutput": "Astro harus menggunakan output statis.",
  "error.site.astroAdapter": "Adapter server Astro dan integrasi React tidak diizinkan.",
  "error.site.astroApiRoutes": "Rute API Astro dan server action tidak diizinkan.",
  "error.site.astroMiddleware": "Middleware Astro dan kode sumber server tidak diizinkan.",
  "error.site.astroNotBuilt": "Build proyek Astro terlebih dahulu. Direktori dist/ yang sudah ada diperlukan.",
  "error.site.astroDistNotDirectory": "dist/ Astro harus berupa direktori sungguhan.",
  "error.site.astroDistOutside": "dist/ Astro harus tetap berada di dalam direktori proyek.",
  "error.site.directoryOutsideRoot": "Direktori situs harus tetap berada di dalam root sumber.",
  "error.site.siteTooLarge": "Situs melebihi batas 2 MB.",
  "error.site.missingIndex": "Root situs harus berisi index.html.",
  "error.site.symlink": "Symlink tidak diizinkan: {name}",
  "error.site.unsupportedEntry": "Entri situs tidak didukung: {name}",
  "error.site.tooManyFiles": "Situs dapat berisi maksimal {limit} file.",
  "error.site.hiddenFile": "File tersembunyi tidak diizinkan: {path}",
  "error.site.unsafePath": "Path file ini tidak diizinkan: {path}",
  "error.site.secretFile": "Kredensial, kunci pribadi, dan kode sumber server tidak diizinkan: {path}",
  "error.site.fileType": "Jenis file ini tidak diizinkan: {path}",
  "error.site.fileOutsideRoot": "File situs harus tetap berada di dalam root sumber: {path}",
  "error.site.fileTooLarge": "Ada file yang melebihi batas 1 MB: {path}",
  "error.site.serverLimit": {
    other:
      "Server ini sudah mencapai batas {count} situs aktif. Untuk memublikasikan situs lain, hapus sebuah situs atau gunakan server cloud dengan paket yang memiliki lebih banyak situs.",
  },
  "error.site.sharedLimit":
    "Server-server di akun Anda yang tidak memiliki paket berbagi situs aktif, dan semuanya sudah terpakai. Untuk memublikasikan situs di sini, hapus sebuah situs di salah satu server tersebut, tambahkan pengguna ke lisensi Anda, atau gunakan server cloud dengan paket yang memiliki lebih banyak situs.",
  "error.site.accountLimit":
    "Akun Anda sudah memiliki jumlah maksimum situs aktif di semua servernya: {count}. Untuk memublikasikan situs lain, hapus sebuah situs.",
  "error.site.unlinkedLimit": {
    other:
      "Komputer ini bukan server, dan akunnya sudah mencapai batas {count} situs aktif. Untuk memublikasikan situs lain, hapus sebuah situs atau gunakan server cloud dengan paket yang memiliki lebih banyak situs.",
  },
} as const satisfies PartialTranslation<typeof source>;
