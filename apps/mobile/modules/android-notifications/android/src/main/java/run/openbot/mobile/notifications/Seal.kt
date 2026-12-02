package run.openbot.mobile.notifications

import android.util.Base64
import java.nio.ByteBuffer
import java.security.MessageDigest
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

internal class SealedBytes(val body: ByteArray, val tag: ByteArray) {
  val nonce: ByteArray get() = body.copyOfRange(0, Seal.NONCE_BYTES)
  val cipher: ByteArray get() = body.copyOfRange(Seal.NONCE_BYTES, body.size)
}

internal object Seal {
  const val NONCE_BYTES = 16
  private const val TAG_BYTES = 16
  private const val BLOCK_BYTES = 32

  fun read(sealed: String): SealedBytes? {
    val bytes = decodeBase64Url(sealed) ?: return null
    if (bytes.size <= NONCE_BYTES + TAG_BYTES) return null
    return SealedBytes(bytes.copyOfRange(0, bytes.size - TAG_BYTES), bytes.copyOfRange(bytes.size - TAG_BYTES, bytes.size))
  }

  fun open(sealed: SealedBytes, seal: ByteArray, tag: ByteArray): String? {
    val expected = hmac(tag, sealed.body).copyOf(TAG_BYTES)
    if (!MessageDigest.isEqual(expected, sealed.tag)) return null
    val nonce = sealed.nonce
    val cipher = sealed.cipher
    val plain = ByteArray(cipher.size)
    var offset = 0
    var counter = 0
    while (offset < cipher.size) {
      val stream = hmac(seal, nonce + ByteBuffer.allocate(4).putInt(counter).array())
      for (index in 0 until minOf(BLOCK_BYTES, cipher.size - offset)) {
        plain[offset + index] = (cipher[offset + index].toInt() xor stream[index].toInt()).toByte()
      }
      offset += BLOCK_BYTES
      counter += 1
    }
    return String(plain, Charsets.UTF_8)
  }

  fun decodeBase64Url(value: String): ByteArray? = try {
    Base64.decode(value, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
  } catch (error: IllegalArgumentException) {
    null
  }

  private fun hmac(key: ByteArray, data: ByteArray): ByteArray {
    val mac = Mac.getInstance("HmacSHA256")
    mac.init(SecretKeySpec(key, "HmacSHA256"))
    return mac.doFinal(data)
  }
}
