package run.openbot.mobile.wear.interop

import kotlin.system.exitProcess
import run.openbot.mobile.wear.core.Base64Url
import run.openbot.mobile.wear.core.WatchCrypto
import run.openbot.mobile.wear.core.WatchJson
import run.openbot.mobile.wear.core.WatchSigningKey

private const val PROOF_SAMPLES = 64

private fun argument(value: String): String =
  Base64Url.decode(value)?.toString(Charsets.UTF_8) ?: throw IllegalArgumentException("invalid argument")

private fun emit(fields: List<Pair<String, String>>) {
  println(WatchJson.obj(fields))
}

private fun seal(arguments: List<String>) {
  val (watchKey, hostId, ticketId, watchSessionId, command) = arguments.take(5).map(::argument)
  val ts = argument(arguments[5]).toLong()
  val key = WatchSigningKey.software()
  val id = Base64Url.random(16)
  val responseKey = Base64Url.random(WatchCrypto.RESPONSE_KEY_BYTES)
  val plaintext = WatchCrypto.requestPlaintext(id, ts, responseKey, command)
  val sealed = WatchCrypto.sealRequest(watchKey, hostId, ticketId, plaintext)
  val digest = WatchCrypto.sealedDigest(sealed)
  val proofMessage = WatchCrypto.proofMessage(hostId, ticketId, digest, ts)
  val ticketProofMessage = WatchCrypto.ticketProofMessage(watchSessionId, hostId, ts)
  val restored =
    Base64Url.encode(WatchCrypto.rawPublicKey(WatchCrypto.publicKeyFromRaw(Base64Url.decode(key.publicKey)!!)))
  val proofs = List(PROOF_SAMPLES) { key.proof(proofMessage) }
  emit(
    listOf(
      "publicKey" to WatchJson.string(key.publicKey),
      "restoredPublicKey" to WatchJson.string(restored),
      "id" to WatchJson.string(id),
      "responseKey" to WatchJson.string(responseKey),
      "sealed" to WatchJson.string(sealed),
      "digest" to WatchJson.string(digest),
      "proofMessage" to WatchJson.string(proofMessage),
      "proof" to WatchJson.string(proofs.first()),
      "proofs" to WatchJson.array(proofs),
      "ticketProofMessage" to WatchJson.string(ticketProofMessage),
      "ticketProof" to WatchJson.string(key.proof(ticketProofMessage)),
    ),
  )
}

private fun open(arguments: List<String>) {
  val (responseKey, id, sealed) = arguments.take(3).map(::argument)
  val plaintext = WatchCrypto.openReply(responseKey, id, sealed).toString(Charsets.UTF_8)
  val openedWithWrongId = runCatching { WatchCrypto.openReply(responseKey, "wrong-request-id", sealed) }.isSuccess
  val middle = sealed.length / 2
  val tampered = sealed.substring(0, middle) + (if (sealed[middle] == 'A') 'B' else 'A') + sealed.substring(middle + 1)
  val openedTampered = runCatching { WatchCrypto.openReply(responseKey, id, tampered) }.isSuccess
  emit(
    listOf(
      "plaintext" to WatchJson.string(plaintext),
      "openedWithWrongId" to openedWithWrongId.toString(),
      "openedTampered" to openedTampered.toString(),
    ),
  )
}

private fun stringify(arguments: List<String>) {
  emit(listOf("strings" to WatchJson.array(arguments.map(::argument).map(WatchJson::string))))
}

private fun hkdf(arguments: List<String>) {
  val (secret, salt, info) = arguments.take(3).map { Base64Url.decode(it) ?: throw IllegalArgumentException("invalid") }
  val length = argument(arguments[3]).toInt()
  emit(listOf("okm" to WatchJson.string(Base64Url.encode(WatchCrypto.hkdfSha256(secret, salt, info, length)))))
}

fun main(arguments: Array<String>) {
  val rest = arguments.drop(1)
  when (arguments.firstOrNull()) {
    "seal" -> seal(rest)
    "open" -> open(rest)
    "stringify" -> stringify(rest)
    "hkdf" -> hkdf(rest)
    else -> {
      System.err.println("unknown mode")
      exitProcess(2)
    }
  }
}
