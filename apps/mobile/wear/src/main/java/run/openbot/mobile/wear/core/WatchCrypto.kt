package run.openbot.mobile.wear.core

import java.math.BigInteger
import java.security.AlgorithmParameters
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.PrivateKey
import java.security.SecureRandom
import java.security.Signature
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.ECParameterSpec
import java.security.spec.ECPoint
import java.security.spec.ECPublicKeySpec
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

class WatchCryptoException(message: String) : Exception(message)

object Base64Url {
  private val random = SecureRandom()

  fun encode(bytes: ByteArray): String = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)

  fun decode(text: String): ByteArray? {
    if (!text.all { it in 'A'..'Z' || it in 'a'..'z' || it in '0'..'9' || it == '-' || it == '_' }) return null
    return try {
      Base64.getUrlDecoder().decode(text)
    } catch (_: IllegalArgumentException) {
      null
    }
  }

  fun randomBytes(byteCount: Int): ByteArray = ByteArray(byteCount).also { random.nextBytes(it) }

  fun random(byteCount: Int): String = encode(randomBytes(byteCount))
}

object WatchJson {
  fun string(value: String): String {
    val out = StringBuilder(value.length + 2)
    out.append('"')
    var index = 0
    while (index < value.length) {
      val char = value[index]
      when {
        char == '"' -> out.append("\\\"")
        char == '\\' -> out.append("\\\\")
        char == '\b' -> out.append("\\b")
        char == '\u000C' -> out.append("\\f")
        char == '\n' -> out.append("\\n")
        char == '\r' -> out.append("\\r")
        char == '\t' -> out.append("\\t")
        char.code < 0x20 -> out.append(unicodeEscape(char))
        Character.isHighSurrogate(char) && index + 1 < value.length && Character.isLowSurrogate(value[index + 1]) -> {
          out.append(char).append(value[index + 1])
          index += 1
        }
        Character.isSurrogate(char) -> out.append(unicodeEscape(char))
        else -> out.append(char)
      }
      index += 1
    }
    return out.append('"').toString()
  }

  fun obj(fields: List<Pair<String, String>>): String =
    fields.joinToString(separator = ",", prefix = "{", postfix = "}") { "${string(it.first)}:${it.second}" }

  fun array(items: List<String>): String = items.joinToString(separator = ",", prefix = "[", postfix = "]") { string(it) }

  private fun unicodeEscape(char: Char): String = "\\u" + char.code.toString(16).padStart(4, '0')
}

object WatchCrypto {
  const val REQUEST_INFO = "openbot-watch-request-v1"
  const val PROOF_LABEL = "openbot-watch-request-v1"
  const val TICKET_PROOF_LABEL = "openbot-watch-ticket-v1"
  const val ENVELOPE_VERSION = 1
  const val RESPONSE_KEY_BYTES = 32
  private const val IV_BYTES = 12
  private const val TAG_BYTES = 16
  private const val COORDINATE_BYTES = 32
  private const val RAW_PUBLIC_KEY_BYTES = 65
  private const val CURVE = "secp256r1"

  fun requestNonce(hostId: String, ticketId: String): String = "$hostId\n$ticketId"

  fun proofMessage(hostId: String, ticketId: String, sealedDigest: String, ts: Long): String =
    "[${WatchJson.string(PROOF_LABEL)},${WatchJson.string(hostId)},${WatchJson.string(ticketId)},${WatchJson.string(sealedDigest)},$ts]"

  fun ticketProofMessage(watchSessionId: String, hostId: String, ts: Long): String =
    "[${WatchJson.string(TICKET_PROOF_LABEL)},${WatchJson.string(watchSessionId)},${WatchJson.string(hostId)},$ts]"

  fun sealedDigest(sealed: String): String =
    Base64Url.encode(MessageDigest.getInstance("SHA-256").digest(sealed.toByteArray(Charsets.UTF_8)))

  fun requestPlaintext(id: String, ts: Long, responseKey: String, command: String): ByteArray =
    WatchJson.obj(
      listOf(
        "id" to WatchJson.string(id),
        "ts" to ts.toString(),
        "responseKey" to WatchJson.string(responseKey),
        "command" to WatchJson.string(command),
      ),
    ).toByteArray(Charsets.UTF_8)

  fun sealRequest(hostWatchKey: String, hostId: String, ticketId: String, plaintext: ByteArray): String {
    val raw = Base64Url.decode(hostWatchKey)
    if (raw == null || raw.size != RAW_PUBLIC_KEY_BYTES || raw[0] != 4.toByte()) {
      throw WatchCryptoException("invalidKey")
    }
    val generator = KeyPairGenerator.getInstance("EC")
    generator.initialize(ECGenParameterSpec(CURVE))
    val ephemeral = generator.generateKeyPair()
    val ephemeralPublic = ephemeral.public as ECPublicKey
    val recipient =
      try {
        publicKeyFromRaw(raw, ephemeralPublic.params)
      } catch (error: Exception) {
        throw WatchCryptoException("invalidKey")
      }
    val ephemeralRaw = rawPublicKey(ephemeralPublic)
    val agreement = KeyAgreement.getInstance("ECDH")
    agreement.init(ephemeral.private)
    agreement.doPhase(recipient, true)
    val shared = agreement.generateSecret()
    val key = hkdfSha256(shared, ephemeralRaw, REQUEST_INFO.toByteArray(Charsets.UTF_8), 32)
    val iv = Base64Url.randomBytes(IV_BYTES)
    val sealed = aesGcm(Cipher.ENCRYPT_MODE, key, iv, requestNonce(hostId, ticketId).toByteArray(Charsets.UTF_8), plaintext)
    val envelope =
      WatchJson.obj(
        listOf(
          "v" to ENVELOPE_VERSION.toString(),
          "epk" to WatchJson.string(Base64Url.encode(ephemeralRaw)),
          "iv" to WatchJson.string(Base64Url.encode(iv)),
          "ct" to WatchJson.string(Base64Url.encode(sealed)),
        ),
      )
    return Base64Url.encode(envelope.toByteArray(Charsets.UTF_8))
  }

  fun openReply(responseKey: String, requestId: String, sealed: String): ByteArray {
    val key = Base64Url.decode(responseKey)
    if (key == null || key.size != RESPONSE_KEY_BYTES) throw WatchCryptoException("invalidKey")
    val bytes = Base64Url.decode(sealed)
    if (bytes == null || bytes.size <= IV_BYTES + TAG_BYTES) throw WatchCryptoException("invalidValue")
    return aesGcm(
      Cipher.DECRYPT_MODE,
      key,
      bytes.copyOfRange(0, IV_BYTES),
      requestId.toByteArray(Charsets.UTF_8),
      bytes.copyOfRange(IV_BYTES, bytes.size),
    )
  }

  fun sealReply(responseKey: String, requestId: String, reply: ByteArray): String {
    val key = Base64Url.decode(responseKey)
    if (key == null || key.size != RESPONSE_KEY_BYTES) throw WatchCryptoException("invalidKey")
    val iv = Base64Url.randomBytes(IV_BYTES)
    return Base64Url.encode(iv + aesGcm(Cipher.ENCRYPT_MODE, key, iv, requestId.toByteArray(Charsets.UTF_8), reply))
  }

  fun proof(privateKey: PrivateKey, message: String): String {
    val signature = Signature.getInstance("SHA256withECDSA")
    signature.initSign(privateKey)
    signature.update(message.toByteArray(Charsets.UTF_8))
    return Base64Url.encode(derToP1363(signature.sign()))
  }

  fun rawPublicKey(key: ECPublicKey): ByteArray =
    byteArrayOf(4) + fixed(key.w.affineX) + fixed(key.w.affineY)

  fun publicKeyFromRaw(raw: ByteArray, params: ECParameterSpec = p256()): ECPublicKey {
    if (raw.size != RAW_PUBLIC_KEY_BYTES || raw[0] != 4.toByte()) throw WatchCryptoException("invalidKey")
    val point =
      ECPoint(
        BigInteger(1, raw.copyOfRange(1, 1 + COORDINATE_BYTES)),
        BigInteger(1, raw.copyOfRange(1 + COORDINATE_BYTES, RAW_PUBLIC_KEY_BYTES)),
      )
    return KeyFactory.getInstance("EC").generatePublic(ECPublicKeySpec(point, params)) as ECPublicKey
  }

  fun derToP1363(der: ByteArray): ByteArray {
    var offset = 0
    fun readLength(): Int {
      val first = der[offset++].toInt() and 0xFF
      if (first < 0x80) return first
      var length = 0
      repeat(first and 0x7F) { length = (length shl 8) or (der[offset++].toInt() and 0xFF) }
      return length
    }
    fun readInteger(): ByteArray {
      if (der[offset++] != 0x02.toByte()) throw WatchCryptoException("invalidValue")
      val length = readLength()
      val value = der.copyOfRange(offset, offset + length)
      offset += length
      return fixed(BigInteger(1, value))
    }
    if (der[offset++] != 0x30.toByte()) throw WatchCryptoException("invalidValue")
    readLength()
    return readInteger() + readInteger()
  }

  fun hkdfSha256(secret: ByteArray, salt: ByteArray, info: ByteArray, length: Int): ByteArray {
    val extract = Mac.getInstance("HmacSHA256")
    extract.init(SecretKeySpec(salt, "HmacSHA256"))
    val pseudoRandomKey = extract.doFinal(secret)
    val expand = Mac.getInstance("HmacSHA256")
    expand.init(SecretKeySpec(pseudoRandomKey, "HmacSHA256"))
    val output = ByteArray(length)
    var previous = ByteArray(0)
    var written = 0
    var counter = 1
    while (written < length) {
      expand.update(previous)
      expand.update(info)
      expand.update(counter.toByte())
      previous = expand.doFinal()
      val count = minOf(previous.size, length - written)
      System.arraycopy(previous, 0, output, written, count)
      written += count
      counter += 1
    }
    return output
  }

  private fun aesGcm(mode: Int, key: ByteArray, iv: ByteArray, aad: ByteArray, input: ByteArray): ByteArray {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(mode, SecretKeySpec(key, "AES"), GCMParameterSpec(TAG_BYTES * 8, iv))
    cipher.updateAAD(aad)
    return cipher.doFinal(input)
  }

  private fun p256(): ECParameterSpec {
    val parameters = AlgorithmParameters.getInstance("EC")
    parameters.init(ECGenParameterSpec(CURVE))
    return parameters.getParameterSpec(ECParameterSpec::class.java)
  }

  private fun fixed(value: BigInteger): ByteArray {
    val bytes = value.toByteArray()
    return when {
      bytes.size == COORDINATE_BYTES -> bytes
      bytes.size > COORDINATE_BYTES -> bytes.copyOfRange(bytes.size - COORDINATE_BYTES, bytes.size)
      else -> ByteArray(COORDINATE_BYTES - bytes.size) + bytes
    }
  }
}

class WatchSigningKey(private val privateKey: PrivateKey, val publicKey: String) {
  fun proof(message: String): String = WatchCrypto.proof(privateKey, message)

  companion object {
    fun software(): WatchSigningKey {
      val generator = KeyPairGenerator.getInstance("EC")
      generator.initialize(ECGenParameterSpec("secp256r1"))
      val pair = generator.generateKeyPair()
      return WatchSigningKey(pair.private, Base64Url.encode(WatchCrypto.rawPublicKey(pair.public as ECPublicKey)))
    }
  }
}
