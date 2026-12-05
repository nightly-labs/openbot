import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/mcp";

export const messages = {
  "error.mcp.redirectByName": "Alamat ini tidak boleh dicapai melalui nama.",
  "error.mcp.redirectNotSignIn": "Alamat ini bukan sebahagian daripada log masuk.",
  "error.mcp.redirectRefused": "Log masuk telah ditolak. Kembali ke OpenBot dan cuba lagi.",
  "error.mcp.redirectNoSignIn": "Log masuk ini tidak lagi aktif. Kembali ke OpenBot dan mulakan log masuk semula.",
  "error.mcp.redirectNotWaiting":
    "OpenBot pada komputer ini tidak menunggu log masuk ini. Jika anda memulakannya dalam aplikasi web OpenBot, dalam aplikasi telefon atau pada komputer lain, salin alamat penuh halaman ini daripada bar alamat dan tampalkannya dalam tetingkap log masuk di sana. Jika anda memulakannya pada komputer ini, kembali ke OpenBot dan mulakan log masuk semula.",
  "error.mcp.redirectSignedIn": "OpenBot telah dilog masuk. Anda boleh menutup tetingkap ini.",
  "error.mcp.redirectNotSaved": "Log masuk tidak selesai. Kembali ke OpenBot untuk melihat sebabnya.",
  "error.mcp.signInFileUnreadable": "Fail log masuk MCP tidak dapat dibaca.",
  "error.mcp.signInFileTooLarge": "Fail log masuk MCP terlalu besar.",
  "error.mcp.unsupported": "Pelayan MCP tidak disokong oleh pelayan ini.",
  "error.mcp.signInOnHost": "Log masuk ke pelayan MCP hanya berfungsi dalam OpenBot pada komputer hos.",
  "error.mcp.signInPageOnServer":
    "Halaman log masuk ini hanya terbuka pada pelayan. Minta pemilik atau pentadbir pelayan untuk log masuk.",
  "error.mcp.signInPageOnServerSwitch":
    "Halaman log masuk ini hanya terbuka pada pelayan. Tukar ke pelayan ini, kemudian pilih Log masuk semula.",
  "error.mcp.signInAppUnsupported": "Pelayan ini tidak menyokong aplikasi log masuk. Kemas kini OpenBot pada hos.",
  "error.mcp.redirectRelayed": "OpenBot menghantar log masuk ke pelayan. Anda boleh menutup tetingkap ini.",
  "error.mcp.relayEnded": "Log masuk ini telah tamat. Mulakannya semula.",
  "error.mcp.signInLinkNotReady": "Halaman log masuk belum terbuka lagi. Cuba lagi sebentar lagi.",
  "error.mcp.relayNoState":
    "Halaman log masuk pelayan tidak melindungi alamat kembalinya, jadi OpenBot tidak membukanya pada komputer ini.",
  "error.mcp.relayAddressInvalid":
    "Ini bukan alamat di penghujung log masuk ini. Salin alamat penuh daripada pelayar.",
} as const satisfies PartialTranslation<typeof source>;
