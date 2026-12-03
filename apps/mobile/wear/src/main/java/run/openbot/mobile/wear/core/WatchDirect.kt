package run.openbot.mobile.wear.core

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONException
import org.json.JSONObject

sealed class WatchDirectFailure : Exception() {
  data object Network : WatchDirectFailure()

  data class Status(val code: Int) : WatchDirectFailure()

  data object SessionEnded : WatchDirectFailure()

  data object Invalid : WatchDirectFailure()

  val fallsBackToPhone: Boolean
    get() = this is Network || (this is Status && (code == 503 || code == 504))
}

class WatchDirect(
  private val timeoutMs: Int = REQUEST_TIMEOUT_MS,
  private val loadKey: () -> WatchSigningKey? = { WatchKeychain.signingKey() },
) {
  companion object {
    const val REQUEST_TIMEOUT_MS = 25_000
    const val RELAY_PATH = "/v1/watch/request"
    const val TICKET_PATH = "/v2/remote/watch/ticket"
    const val TICKET_MARGIN_MS = 60_000L

    fun now(): Long = System.currentTimeMillis()

    fun ticketId(jwt: String): String? {
      val parts = jwt.split(".")
      if (parts.size != 3) return null
      val payload = Base64Url.decode(parts[1]) ?: return null
      return try {
        (JSONObject(payload.toString(Charsets.UTF_8)).present("jti") as? String)?.takeIf { it.isNotEmpty() }
      } catch (_: JSONException) {
        null
      }
    }

    fun relayUrl(signalUrl: String): URL? =
      try {
        val uri = URI(signalUrl)
        if (uri.scheme != "https" && uri.scheme != "wss") {
          null
        } else {
          URI("https", uri.rawUserInfo, uri.host, uri.port, RELAY_PATH, null, null).toURL()
        }
      } catch (_: Exception) {
        null
      }

    fun ticketUrl(authUrl: String): URL? =
      try {
        val uri = URI(authUrl)
        if (uri.scheme != "https" || uri.host == null) null else uri.resolve(TICKET_PATH).toURL()
      } catch (_: Exception) {
        null
      }
  }

  private class Ticket(val ticket: String, val jti: String, val expiresAtMs: Double, val relayUrl: URL)

  private val mutex = Mutex()
  private val tickets = mutableMapOf<String, Ticket>()
  private var signingKey: WatchSigningKey? = null

  suspend fun reset() {
    mutex.withLock {
      tickets.clear()
      signingKey = null
    }
  }

  suspend fun run(command: WatchCommand, server: WatchDirectServer, credentials: WatchDirectCredentials): WatchResult =
    try {
      send(command, server, credentials)
    } catch (failure: WatchDirectFailure.Status) {
      if (failure.code != 401) throw failure
      mutex.withLock { tickets.remove(ticketKey(credentials, server)) }
      send(command, server, credentials)
    }

  private suspend fun send(
    command: WatchCommand,
    server: WatchDirectServer,
    credentials: WatchDirectCredentials,
  ): WatchResult {
    val commandJson = command.json()
    val ticket = ticket(server, credentials)
    val key = key()
    val id = Base64Url.random(16)
    val responseKey = Base64Url.random(WatchCrypto.RESPONSE_KEY_BYTES)
    val ts = now()
    val plaintext = WatchCrypto.requestPlaintext(id, ts, responseKey, commandJson)
    val sealed =
      try {
        WatchCrypto.sealRequest(server.watchKey, server.hostId, ticket.jti, plaintext)
      } catch (_: Exception) {
        throw WatchDirectFailure.Invalid
      }
    val message = WatchCrypto.proofMessage(server.hostId, ticket.jti, WatchCrypto.sealedDigest(sealed), ts)
    val body =
      WatchJson.obj(
        listOf(
          "v" to "1",
          "ts" to ts.toString(),
          "sealed" to WatchJson.string(sealed),
          "proof" to WatchJson.string(sign(key, message)),
        ),
      )
    val data = post(ticket.relayUrl, ticket.ticket, body)
    val replySealed =
      try {
        val reply = JSONObject(data)
        if (reply.requiredInt("v") != 1) throw WatchDirectFailure.Invalid
        reply.requiredString("sealed")
      } catch (_: JSONException) {
        throw WatchDirectFailure.Invalid
      }
    val opened =
      try {
        WatchCrypto.openReply(responseKey, id, replySealed)
      } catch (_: Exception) {
        throw WatchDirectFailure.Invalid
      }
    return WatchResult.decode(opened) ?: throw WatchDirectFailure.Invalid
  }

  private suspend fun key(): WatchSigningKey {
    mutex.withLock { signingKey }?.let { return it }
    val loaded = withContext(Dispatchers.IO) { runCatching(loadKey).getOrNull() } ?: throw WatchDirectFailure.Invalid
    mutex.withLock { signingKey = loaded }
    return loaded
  }

  private suspend fun sign(key: WatchSigningKey, message: String): String =
    withContext(Dispatchers.IO) {
      try {
        key.proof(message)
      } catch (_: Exception) {
        throw WatchDirectFailure.Invalid
      }
    }

  private fun ticketKey(credentials: WatchDirectCredentials, server: WatchDirectServer): String =
    "${credentials.watchSessionId}\n${server.hostId}"

  private suspend fun ticket(server: WatchDirectServer, credentials: WatchDirectCredentials): Ticket {
    val cacheKey = ticketKey(credentials, server)
    mutex.withLock { tickets[cacheKey] }?.let { cached ->
      if (cached.expiresAtMs - now() > TICKET_MARGIN_MS) return cached
    }
    val ticketUrl = ticketUrl(credentials.authUrl) ?: throw WatchDirectFailure.Invalid
    val ts = now()
    val message = WatchCrypto.ticketProofMessage(credentials.watchSessionId, server.hostId, ts)
    val body =
      WatchJson.obj(
        listOf(
          "hostId" to WatchJson.string(server.hostId),
          "ts" to ts.toString(),
          "proof" to WatchJson.string(sign(key(), message)),
        ),
      )
    val data =
      try {
        post(ticketUrl, credentials.token, body)
      } catch (failure: WatchDirectFailure.Status) {
        if (failure.code == 401) throw WatchDirectFailure.SessionEnded
        throw failure
      }
    val ticket =
      try {
        val reply = JSONObject(data)
        val jwt = reply.requiredString("ticket")
        val expiresAt = reply.requiredDouble("expiresAt")
        val jti = ticketId(jwt) ?: throw WatchDirectFailure.Invalid
        val relay = relayUrl(reply.requiredString("signalUrl")) ?: throw WatchDirectFailure.Invalid
        Ticket(jwt, jti, expiresAt, relay)
      } catch (_: JSONException) {
        throw WatchDirectFailure.Invalid
      }
    mutex.withLock { tickets[cacheKey] = ticket }
    return ticket
  }

  private suspend fun post(url: URL, bearer: String, body: String): String {
    val connection =
      try {
        withContext(Dispatchers.IO) { url.openConnection() as HttpURLConnection }
      } catch (_: IOException) {
        throw WatchDirectFailure.Network
      }
    return coroutineScope {
      val exchange = async(Dispatchers.IO) { exchange(connection, bearer, body) }
      try {
        exchange.await()
      } catch (cancelled: CancellationException) {
        connection.disconnect()
        throw cancelled
      }
    }
  }

  private fun exchange(connection: HttpURLConnection, bearer: String, body: String): String =
    try {
      connection.requestMethod = "POST"
      connection.connectTimeout = timeoutMs
      connection.readTimeout = timeoutMs
      connection.useCaches = false
      connection.instanceFollowRedirects = false
      connection.doOutput = true
      connection.setRequestProperty("Authorization", "Bearer $bearer")
      connection.setRequestProperty("Content-Type", "application/json")
      val bytes = body.toByteArray(Charsets.UTF_8)
      connection.setFixedLengthStreamingMode(bytes.size)
      connection.outputStream.use { it.write(bytes) }
      val status = connection.responseCode
      if (status != 200) {
        connection.errorStream?.close()
        throw WatchDirectFailure.Status(status)
      }
      connection.inputStream.use { it.readBytes() }.toString(Charsets.UTF_8)
    } catch (failure: WatchDirectFailure) {
      throw failure
    } catch (_: IOException) {
      throw WatchDirectFailure.Network
    } catch (_: RuntimeException) {
      throw WatchDirectFailure.Network
    } finally {
      connection.disconnect()
    }
}
