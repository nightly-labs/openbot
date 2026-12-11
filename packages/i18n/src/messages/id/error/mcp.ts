import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/mcp";

export const messages = {
  "error.mcp.redirectByName": "Alamat ini tidak dapat dijangkau berdasarkan nama.",
  "error.mcp.redirectNotSignIn": "Alamat ini bukan bagian dari proses masuk.",
  "error.mcp.redirectRefused": "Proses masuk ditolak. Kembali ke OpenBot dan coba lagi.",
  "error.mcp.redirectNoSignIn": "Proses masuk ini sudah tidak aktif. Kembali ke OpenBot dan mulai proses masuk lagi.",
  "error.mcp.redirectNotWaiting":
    "OpenBot di komputer ini tidak sedang menunggu proses masuk ini. Jika Anda memulainya di aplikasi web OpenBot, di aplikasi ponsel, atau di komputer lain, salin alamat lengkap halaman ini dari bilah alamat dan tempelkan di jendela masuk di sana. Jika Anda memulainya di komputer ini, kembali ke OpenBot dan mulai proses masuk lagi.",
  "error.mcp.redirectSignedIn": "OpenBot sudah masuk. Anda dapat menutup jendela ini.",
  "error.mcp.redirectNotSaved": "Proses masuk tidak selesai. Kembali ke OpenBot untuk melihat penyebabnya.",
  "error.mcp.signInFileUnreadable": "File masuk MCP tidak dapat dibaca.",
  "error.mcp.signInFileTooLarge": "File masuk MCP terlalu besar.",
  "error.mcp.unsupported": "Server MCP tidak didukung oleh server ini.",
  "error.mcp.signInOnHost": "Masuk ke server MCP hanya dapat dilakukan di OpenBot pada komputer host.",
  "error.mcp.signInPageOnServer":
    "Halaman masuk ini hanya terbuka di server. Minta pemilik atau admin server untuk masuk.",
  "error.mcp.signInPageOnServerSwitch":
    "Halaman masuk ini hanya terbuka di server. Beralih ke server ini, lalu pilih Masuk lagi.",
  "error.mcp.signInAppUnsupported": "Server ini tidak mendukung aplikasi masuk. Perbarui OpenBot di host.",
  "error.mcp.redirectRelayed": "OpenBot telah mengirim proses masuk ke server. Anda dapat menutup jendela ini.",
  "error.mcp.relayEnded": "Proses masuk ini telah berakhir. Mulai lagi.",
  "error.mcp.signInLinkNotReady": "Halaman masuk belum terbuka. Coba lagi sebentar lagi.",
  "error.mcp.relayNoState":
    "Halaman masuk server tidak melindungi alamat kembalinya, jadi OpenBot tidak membukanya di komputer ini.",
  "error.mcp.relayAddressInvalid": "Ini bukan alamat di akhir proses masuk ini. Salin alamat lengkap dari browser.",
} as const satisfies PartialTranslation<typeof source>;
