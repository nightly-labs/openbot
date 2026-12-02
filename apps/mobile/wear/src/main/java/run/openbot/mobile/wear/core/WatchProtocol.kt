package run.openbot.mobile.wear.core

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

const val WATCH_PROTOCOL_VERSION = 1

enum class WatchAgentState(val raw: String) {
  Waiting("waiting"),
  Working("working"),
  Idle("idle");

  companion object {
    fun of(raw: String): WatchAgentState =
      entries.firstOrNull { it.raw == raw } ?: throw JSONException("Unknown agent state")
  }
}

data class WatchApprovalWait(
  val requestId: String,
  val title: String,
  val body: String,
  val location: String?,
  val why: String?,
  val whole: Boolean,
)

data class WatchQuestion(
  val id: String,
  val header: String,
  val question: String,
  val options: List<String>,
  val multiSelect: Boolean,
)

data class WatchQuestionWait(val requestId: String, val questions: List<WatchQuestion>)

enum class WatchPhoneReason(val raw: String) {
  Question("question"),
  Approval("approval"),
  Takeover("takeover");

  companion object {
    fun of(raw: String?): WatchPhoneReason? = entries.firstOrNull { it.raw == raw }
  }
}

sealed interface WatchWait {
  data class Approval(val wait: WatchApprovalWait) : WatchWait

  data class Question(val wait: WatchQuestionWait) : WatchWait

  data class Phone(val reason: WatchPhoneReason, val text: String?) : WatchWait

  data object Unknown : WatchWait

  companion object {
    fun decode(json: JSONObject): WatchWait =
      when (json.requiredString("kind")) {
        "approval" ->
          Approval(
            WatchApprovalWait(
              requestId = json.requiredString("requestId"),
              title = json.requiredString("title"),
              body = json.requiredString("body"),
              location = json.optionalString("where"),
              why = json.optionalString("why"),
              whole = json.requiredBoolean("whole"),
            ),
          )
        "question" ->
          Question(
            WatchQuestionWait(
              requestId = json.requiredString("requestId"),
              questions =
                json.requiredArray("questions").objects { question ->
                  WatchQuestion(
                    id = question.requiredString("id"),
                    header = question.requiredString("header"),
                    question = question.requiredString("question"),
                    options = question.requiredArray("options").strings(),
                    multiSelect = question.requiredBoolean("multiSelect"),
                  )
                },
            ),
          )
        "phone" -> {
          val reason = WatchPhoneReason.of(json.present("reason") as? String)
          val text = json.present("text") as? String
          if (reason == null) Unknown else Phone(reason, text)
        }
        else -> Unknown
      }
  }

  fun encode(): JSONObject =
    when (this) {
      is Approval ->
        JSONObject()
          .put("kind", "approval")
          .put("requestId", wait.requestId)
          .put("title", wait.title)
          .put("body", wait.body)
          .putOptional("where", wait.location)
          .putOptional("why", wait.why)
          .put("whole", wait.whole)
      is Question ->
        JSONObject()
          .put("kind", "question")
          .put("requestId", wait.requestId)
          .put(
            "questions",
            JSONArray().also { array ->
              wait.questions.forEach { question ->
                array.put(
                  JSONObject()
                    .put("id", question.id)
                    .put("header", question.header)
                    .put("question", question.question)
                    .put("options", stringArray(question.options))
                    .put("multiSelect", question.multiSelect),
                )
              }
            },
          )
      is Phone -> JSONObject().put("kind", "phone").put("reason", reason.raw).putOptional("text", text)
      Unknown -> JSONObject().put("kind", "unknown")
    }
}

data class AgentKey(val serverId: String, val id: String)

data class WatchChannel(
  val serverId: String,
  val id: String,
  val name: String,
  val server: String,
  val color: String,
  val members: List<String>,
  val pinned: Boolean? = null,
  val folder: String? = null,
  val position: Int? = null,
  val unread: Int? = null,
  val working: Boolean? = null,
  val updated: String? = null,
  val author: String? = null,
  val reply: String? = null,
) {
  val key: AgentKey get() = AgentKey(serverId, id)
  val isWorking: Boolean get() = working ?: false
  val isPinned: Boolean get() = pinned ?: false
  val message: String?
    get() {
      val reply = reply ?: return null
      val author = author
      if (author.isNullOrEmpty()) return reply
      return "$author: $reply"
    }

  fun encode(): JSONObject =
    JSONObject()
      .put("serverId", serverId)
      .put("id", id)
      .put("name", name)
      .put("server", server)
      .put("color", color)
      .put("members", stringArray(members))
      .putOptional("pinned", pinned)
      .putOptional("folder", folder)
      .putOptional("position", position)
      .putOptional("unread", unread)
      .putOptional("working", working)
      .putOptional("updated", updated)
      .putOptional("author", author)
      .putOptional("reply", reply)

  companion object {
    fun decode(json: JSONObject): WatchChannel =
      WatchChannel(
        serverId = json.requiredString("serverId"),
        id = json.requiredString("id"),
        name = json.requiredString("name"),
        server = json.requiredString("server"),
        color = json.requiredString("color"),
        members = json.requiredArray("members").strings(),
        pinned = json.optionalBoolean("pinned"),
        folder = json.optionalString("folder"),
        position = json.optionalInt("position"),
        unread = json.optionalInt("unread"),
        working = json.optionalBoolean("working"),
        updated = json.optionalString("updated"),
        author = json.optionalString("author"),
        reply = json.optionalString("reply"),
      )
  }
}

data class WatchFaces(val waiting: String? = null, val working: String? = null) {
  fun encode(): JSONObject = JSONObject().putOptional("waiting", waiting).putOptional("working", working)

  companion object {
    fun decode(json: JSONObject): WatchFaces =
      WatchFaces(waiting = json.optionalString("waiting"), working = json.optionalString("working"))
  }
}

data class WatchAgent(
  val serverId: String,
  val id: String,
  val name: String,
  val server: String,
  val color: String,
  val avatar: String? = null,
  val faces: WatchFaces? = null,
  val pinned: Boolean? = null,
  val folder: String? = null,
  val position: Int? = null,
  val unread: Int? = null,
  val state: WatchAgentState,
  val detail: String? = null,
  val updated: String? = null,
  val updatedAt: Double? = null,
  val turnId: String? = null,
  val reply: String? = null,
  val wait: WatchWait? = null,
) {
  val key: AgentKey get() = AgentKey(serverId, id)
  val isPinned: Boolean get() = pinned ?: false
  val isBusy: Boolean get() = state != WatchAgentState.Idle || wait != null
  val face: String?
    get() =
      when (state) {
        WatchAgentState.Waiting -> faces?.waiting
        WatchAgentState.Working -> faces?.working
        WatchAgentState.Idle -> null
      }
  val pictureNames: List<String> get() = listOfNotNull(avatar, faces?.waiting, faces?.working)
  val message: String?
    get() {
      if (wait != null || state != WatchAgentState.Idle) return null
      return reply ?: detail
    }

  fun encode(): JSONObject =
    JSONObject()
      .put("serverId", serverId)
      .put("id", id)
      .put("name", name)
      .put("server", server)
      .put("color", color)
      .putOptional("avatar", avatar)
      .putOptional("faces", faces?.encode())
      .putOptional("pinned", pinned)
      .putOptional("folder", folder)
      .putOptional("position", position)
      .putOptional("unread", unread)
      .put("state", state.raw)
      .putOptional("detail", detail)
      .putOptional("updated", updated)
      .putOptional("updatedAt", updatedAt)
      .putOptional("turnId", turnId)
      .putOptional("reply", reply)
      .putOptional("wait", wait?.encode())

  companion object {
    fun decode(json: JSONObject): WatchAgent =
      WatchAgent(
        serverId = json.requiredString("serverId"),
        id = json.requiredString("id"),
        name = json.requiredString("name"),
        server = json.requiredString("server"),
        color = json.requiredString("color"),
        avatar = json.optionalString("avatar"),
        faces = json.optionalObject("faces")?.let(WatchFaces::decode),
        pinned = json.optionalBoolean("pinned"),
        folder = json.optionalString("folder"),
        position = json.optionalInt("position"),
        unread = json.optionalInt("unread"),
        state = WatchAgentState.of(json.requiredString("state")),
        detail = json.optionalString("detail"),
        updated = json.optionalString("updated"),
        updatedAt = json.optionalDouble("updatedAt"),
        turnId = json.optionalString("turnId"),
        reply = json.optionalString("reply"),
        wait = json.optionalObject("wait")?.let(WatchWait::decode),
      )
  }
}

data class WatchServer(
  val id: String,
  val name: String,
  val online: Boolean,
  val color: String? = null,
  val shape: String? = null,
  val picture: String? = null,
  val watchKey: String? = null,
  val hiddenAgents: List<String>? = null,
  val hiddenChannels: List<String>? = null,
) {
  fun encode(): JSONObject =
    JSONObject()
      .put("id", id)
      .put("name", name)
      .put("online", online)
      .putOptional("color", color)
      .putOptional("shape", shape)
      .putOptional("picture", picture)
      .putOptional("watchKey", watchKey)
      .putOptional("hiddenAgents", hiddenAgents?.let(::stringArray))
      .putOptional("hiddenChannels", hiddenChannels?.let(::stringArray))

  companion object {
    fun decode(json: JSONObject): WatchServer =
      WatchServer(
        id = json.requiredString("id"),
        name = json.requiredString("name"),
        online = json.requiredBoolean("online"),
        color = json.optionalString("color"),
        shape = json.optionalString("shape"),
        picture = json.optionalString("picture"),
        watchKey = json.optionalString("watchKey"),
        hiddenAgents = json.optionalArray("hiddenAgents")?.strings(),
        hiddenChannels = json.optionalArray("hiddenChannels")?.strings(),
      )
  }
}

data class WatchDirectServer(val serverId: String, val hostId: String, val watchKey: String) {
  fun encode(): JSONObject = JSONObject().put("serverId", serverId).put("hostId", hostId).put("watchKey", watchKey)

  companion object {
    fun decode(json: JSONObject): WatchDirectServer =
      WatchDirectServer(
        serverId = json.requiredString("serverId"),
        hostId = json.requiredString("hostId"),
        watchKey = json.requiredString("watchKey"),
      )
  }
}

data class WatchDirectCredentials(
  val account: String?,
  val authUrl: String,
  val watchSessionId: String,
  val token: String,
  val expiresAt: Double,
  val servers: List<WatchDirectServer>,
) {
  fun encode(): JSONObject =
    JSONObject()
      .putOptional("account", account)
      .put("authUrl", authUrl)
      .put("watchSessionId", watchSessionId)
      .put("token", token)
      .put("expiresAt", expiresAt)
      .put("servers", JSONArray().also { array -> servers.forEach { array.put(it.encode()) } })

  fun usable(nowMs: Double = System.currentTimeMillis().toDouble()): Boolean = expiresAt > nowMs

  override fun toString(): String = "WatchDirectCredentials(watchSessionId=$watchSessionId, servers=${servers.size})"

  companion object {
    fun decode(json: JSONObject): WatchDirectCredentials =
      WatchDirectCredentials(
        account = json.optionalString("account"),
        authUrl = json.requiredString("authUrl"),
        watchSessionId = json.requiredString("watchSessionId"),
        token = json.requiredString("token"),
        expiresAt = json.requiredDouble("expiresAt"),
        servers = json.requiredArray("servers").objects(WatchDirectServer::decode),
      )

    fun decode(text: String): WatchDirectCredentials? =
      try {
        decode(JSONObject(text))
      } catch (_: JSONException) {
        null
      }
  }
}

data class WatchReadySnapshot(
  val version: Int,
  val generatedAt: Double,
  val account: String?,
  val live: Boolean,
  val paused: Boolean?,
  val accent: String,
  val language: String,
  val text: Map<String, String>,
  val servers: List<WatchServer>,
  val agents: List<WatchAgent>,
  val channels: List<WatchChannel>?,
) {
  fun encode(): JSONObject =
    JSONObject()
      .put("version", version)
      .put("state", "ready")
      .put("generatedAt", generatedAt)
      .putOptional("account", account)
      .put("live", live)
      .putOptional("paused", paused)
      .put("accent", accent)
      .put("language", language)
      .put("text", stringObject(text))
      .put("servers", JSONArray().also { array -> servers.forEach { array.put(it.encode()) } })
      .put("agents", JSONArray().also { array -> agents.forEach { array.put(it.encode()) } })
      .putOptional("channels", channels?.let { list -> JSONArray().also { array -> list.forEach { array.put(it.encode()) } } })

  companion object {
    fun decode(json: JSONObject): WatchReadySnapshot =
      WatchReadySnapshot(
        version = json.requiredInt("version"),
        generatedAt = json.requiredDouble("generatedAt"),
        account = json.optionalString("account"),
        live = json.requiredBoolean("live"),
        paused = json.optionalBoolean("paused"),
        accent = json.requiredString("accent"),
        language = json.requiredString("language"),
        text = json.requiredStringMap("text"),
        servers = json.requiredArray("servers").objects(WatchServer::decode),
        agents = json.requiredArray("agents").objects(WatchAgent::decode),
        channels = json.optionalArray("channels")?.objects(WatchChannel::decode),
      )
  }
}

data class WatchLockedSnapshot(val version: Int, val generatedAt: Double, val text: Map<String, String>)

sealed interface WatchSnapshot {
  val generatedAt: Double

  data class Ready(val snapshot: WatchReadySnapshot) : WatchSnapshot {
    override val generatedAt: Double get() = snapshot.generatedAt
  }

  data class Locked(val snapshot: WatchLockedSnapshot) : WatchSnapshot {
    override val generatedAt: Double get() = snapshot.generatedAt
  }

  data class SignedOut(override val generatedAt: Double) : WatchSnapshot

  fun encode(): JSONObject =
    when (this) {
      is Ready -> snapshot.encode()
      is Locked ->
        JSONObject()
          .put("version", snapshot.version)
          .put("state", "locked")
          .put("generatedAt", snapshot.generatedAt)
          .put("text", stringObject(snapshot.text))
      is SignedOut ->
        JSONObject().put("version", WATCH_PROTOCOL_VERSION).put("state", "signedOut").put("generatedAt", generatedAt)
    }

  fun json(): String = encode().toString()

  companion object {
    fun decode(json: JSONObject): WatchSnapshot {
      if (json.requiredInt("version") != WATCH_PROTOCOL_VERSION) throw JSONException("Unknown protocol version")
      return when (json.requiredString("state")) {
        "ready" -> Ready(WatchReadySnapshot.decode(json))
        "locked" ->
          Locked(
            WatchLockedSnapshot(
              version = json.requiredInt("version"),
              generatedAt = json.requiredDouble("generatedAt"),
              text = json.requiredStringMap("text"),
            ),
          )
        "signedOut" -> SignedOut(json.requiredDouble("generatedAt"))
        else -> throw JSONException("Unknown snapshot state")
      }
    }

    fun decode(text: String): WatchSnapshot? =
      try {
        decode(JSONObject(text))
      } catch (_: JSONException) {
        null
      } catch (_: ClassCastException) {
        null
      }
  }
}

sealed interface WatchCommand {
  data class Refresh(val language: String?) : WatchCommand {
    override val serverId: String? get() = null
  }

  data class Pair(val publicKey: String) : WatchCommand {
    override val serverId: String? get() = null
  }

  data class Avatars(val names: List<String>) : WatchCommand {
    override val serverId: String? get() = null
  }

  data class Approve(override val serverId: String, val agentId: String, val requestId: String) : WatchCommand

  data class Deny(override val serverId: String, val agentId: String, val requestId: String) : WatchCommand

  data class Answer(
    override val serverId: String,
    val agentId: String,
    val requestId: String,
    val answers: Map<String, List<String>>,
  ) : WatchCommand

  data class Send(override val serverId: String, val agentId: String, val text: String, val messageId: String) : WatchCommand

  data class Stop(override val serverId: String, val agentId: String, val turnId: String) : WatchCommand

  data class Open(override val serverId: String, val agentId: String) : WatchCommand

  data class Read(override val serverId: String, val agentId: String) : WatchCommand

  data class SendChannel(override val serverId: String, val channelId: String, val text: String, val messageId: String) :
    WatchCommand

  data class ReadChannel(override val serverId: String, val channelId: String) : WatchCommand

  data class WearPush(val token: String) : WatchCommand {
    override val serverId: String? get() = null
  }

  fun json(): String {
    val s = WatchJson::string
    val fields: List<kotlin.Pair<String, String>> =
      when (this) {
        is Refresh -> listOf("type" to s("refresh")) + listOfNotNull(language?.let { "language" to s(it) })
        is Pair -> listOf("type" to s("pair"), "publicKey" to s(publicKey))
        is Avatars -> listOf("type" to s("avatars"), "names" to WatchJson.array(names))
        is Approve ->
          listOf("type" to s("approve"), "serverId" to s(serverId), "agentId" to s(agentId), "requestId" to s(requestId))
        is Deny ->
          listOf("type" to s("deny"), "serverId" to s(serverId), "agentId" to s(agentId), "requestId" to s(requestId))
        is Answer ->
          listOf(
            "type" to s("answer"),
            "serverId" to s(serverId),
            "agentId" to s(agentId),
            "requestId" to s(requestId),
            "answers" to WatchJson.obj(answers.map { (question, values) -> question to WatchJson.array(values) }),
          )
        is Send ->
          listOf(
            "type" to s("send"),
            "serverId" to s(serverId),
            "agentId" to s(agentId),
            "text" to s(text),
            "messageId" to s(messageId),
          )
        is Stop -> listOf("type" to s("stop"), "serverId" to s(serverId), "agentId" to s(agentId), "turnId" to s(turnId))
        is Open -> listOf("type" to s("open"), "serverId" to s(serverId), "agentId" to s(agentId))
        is Read -> listOf("type" to s("read"), "serverId" to s(serverId), "agentId" to s(agentId))
        is SendChannel ->
          listOf(
            "type" to s("sendChannel"),
            "serverId" to s(serverId),
            "channelId" to s(channelId),
            "text" to s(text),
            "messageId" to s(messageId),
          )
        is ReadChannel -> listOf("type" to s("readChannel"), "serverId" to s(serverId), "channelId" to s(channelId))
        is WearPush -> listOf("type" to s("wearPush"), "token" to s(token))
      }
    return WatchJson.obj(fields)
  }

  val serverId: String?

  val channelKey: AgentKey?
    get() =
      when (this) {
        is SendChannel -> AgentKey(serverId, channelId)
        is ReadChannel -> AgentKey(serverId, channelId)
        else -> null
      }

  val agentKey: AgentKey?
    get() =
      when (this) {
        is Approve -> AgentKey(serverId, agentId)
        is Deny -> AgentKey(serverId, agentId)
        is Answer -> AgentKey(serverId, agentId)
        is Send -> AgentKey(serverId, agentId)
        is Stop -> AgentKey(serverId, agentId)
        is Open -> AgentKey(serverId, agentId)
        is Read -> AgentKey(serverId, agentId)
        else -> null
      }
}

enum class WatchErrorCode(val raw: String) {
  Inactive("inactive"),
  Offline("offline"),
  Locked("locked"),
  Failed("failed"),
  Timeout("timeout"),
  Asleep("asleep");

  companion object {
    fun of(raw: String?): WatchErrorCode? = entries.firstOrNull { it.raw == raw }
  }
}

data class WatchResult(
  val ok: Boolean,
  val error: WatchErrorCode? = null,
  val message: String? = null,
  val snapshot: String? = null,
  val avatars: Map<String, String>? = null,
  val direct: WatchDirectCredentials? = null,
) {
  companion object {
    fun decode(json: JSONObject): WatchResult {
      val ok = json.requiredBoolean("ok")
      val message = json.optionalString("message")
      val snapshot = json.optionalString("snapshot")
      val avatars = json.optionalStringMap("avatars")
      val direct =
        try {
          json.optionalObject("direct")?.let(WatchDirectCredentials::decode)
        } catch (_: JSONException) {
          null
        }
      val error = if (ok) null else WatchErrorCode.of(json.optionalString("error")) ?: WatchErrorCode.Failed
      return WatchResult(ok = ok, error = error, message = message, snapshot = snapshot, avatars = avatars, direct = direct)
    }

    fun decode(text: String): WatchResult? =
      try {
        decode(JSONObject(text))
      } catch (_: JSONException) {
        null
      }

    fun decode(bytes: ByteArray): WatchResult? = decode(bytes.toString(Charsets.UTF_8))
  }
}
