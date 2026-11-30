package run.openbot.mobile.wear.data

import androidx.core.content.edit
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import run.openbot.mobile.wear.core.AgentCounts
import run.openbot.mobile.wear.core.AgentKey
import run.openbot.mobile.wear.core.AgentStateStyle
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.core.WatchAgent
import run.openbot.mobile.wear.core.WatchAgentState
import run.openbot.mobile.wear.core.WatchAvatarFiles
import run.openbot.mobile.wear.core.WatchReadySnapshot
import run.openbot.mobile.wear.core.WatchSnapshot
import run.openbot.mobile.wear.core.WatchText
import run.openbot.mobile.wear.core.WatchWait
import run.openbot.mobile.wear.core.forServer
import run.openbot.mobile.wear.surface.WearSurfaces

data class ComplicationAgent(
  val serverId: String,
  val id: String,
  val name: String,
  val color: String,
  val kind: String,
  val status: String,
  val line: String?,
  val picture: String?,
  val wait: ComplicationWait? = null,
  val unread: Int = 0,
) {
  val key: AgentKey get() = AgentKey(serverId, id)
  val isWaiting: Boolean get() = kind == WatchAgentState.Waiting.raw
  val isWorking: Boolean get() = kind == WatchAgentState.Working.raw
  val isUnread: Boolean get() = unread > 0 && !isWaiting && !isWorking

  fun encode(): JSONObject =
    JSONObject()
      .put("serverId", serverId)
      .put("id", id)
      .put("name", name)
      .put("color", color)
      .put("kind", kind)
      .put("status", status)
      .apply {
        line?.let { put("line", it) }
        picture?.let { put("picture", it) }
        wait?.let { put("wait", it.encode()) }
        if (unread > 0) put("unread", unread)
      }

  companion object {
    private const val LINE_LIMIT = 160

    fun of(agent: WatchAgent, text: WatchText): ComplicationAgent =
      ComplicationAgent(
        serverId = agent.serverId,
        id = agent.id,
        name = agent.name,
        color = agent.color,
        kind = kind(agent).raw,
        status = if (showsUnread(agent)) text(TextKey.UNREAD) else AgentStateStyle.of(agent, text).title,
        line = line(agent)?.take(LINE_LIMIT),
        picture = listOfNotNull(agent.face, agent.avatar).firstOrNull(WatchAvatarFiles::has),
        wait = ComplicationWait.of(agent.wait),
        unread = (agent.unread ?: 0).coerceAtLeast(0),
      )

    private fun showsUnread(agent: WatchAgent): Boolean = (agent.unread ?: 0) > 0 && kind(agent) == WatchAgentState.Idle

    private fun kind(agent: WatchAgent): WatchAgentState = if (agent.wait != null) WatchAgentState.Waiting else agent.state

    private fun line(agent: WatchAgent): String? =
      when (val wait = agent.wait) {
        is WatchWait.Approval -> firstLine(wait.wait.body) ?: firstLine(wait.wait.title)
        is WatchWait.Question -> wait.wait.questions.firstOrNull()?.let { firstLine(it.question) }
        is WatchWait.Phone -> wait.text?.let(::firstLine) ?: agent.detail?.let(::firstLine)
        WatchWait.Unknown, null -> {
          val order = if (agent.state == WatchAgentState.Idle) listOf(agent.reply, agent.detail) else listOf(agent.detail, agent.reply)
          order.firstNotNullOfOrNull { it?.let(::firstLine) }
        }
      }

    private fun firstLine(text: String): String? =
      text.split('\n', '\r', '\u000B', '\u000C', '\u0085', '\u2028', '\u2029').map { it.trim() }.firstOrNull { it.isNotEmpty() }

    fun decode(json: JSONObject): ComplicationAgent =
      ComplicationAgent(
        serverId = json.getString("serverId"),
        id = json.getString("id"),
        name = json.getString("name"),
        color = json.getString("color"),
        kind = json.getString("kind"),
        status = json.getString("status"),
        line = json.optString("line").takeIf { json.has("line") },
        picture = json.optString("picture").takeIf { json.has("picture") },
        wait = json.optJSONObject("wait")?.let(ComplicationWait::decode),
        unread = json.optInt("unread", 0).coerceAtLeast(0),
      )
  }
}

data class ComplicationWait(
  val kind: String,
  val requestId: String,
  val title: String? = null,
  val body: String? = null,
  val where: String? = null,
  val whole: Boolean = false,
) {
  val isApproval: Boolean get() = kind == APPROVAL
  val isQuestion: Boolean get() = kind == QUESTION

  fun encode(): JSONObject =
    JSONObject().put("kind", kind).put("requestId", requestId).put("whole", whole).apply {
      title?.let { put("title", it) }
      body?.let { put("body", it) }
      where?.let { put("where", it) }
    }

  companion object {
    const val APPROVAL = "approval"
    const val QUESTION = "question"

    fun of(wait: WatchWait?): ComplicationWait? =
      when (wait) {
        is WatchWait.Approval ->
          ComplicationWait(APPROVAL, wait.wait.requestId, wait.wait.title, wait.wait.body, wait.wait.location, wait.wait.whole)
        is WatchWait.Question -> ComplicationWait(QUESTION, wait.wait.requestId)
        is WatchWait.Phone, WatchWait.Unknown, null -> null
      }

    fun decode(json: JSONObject): ComplicationWait? {
      val kind = json.optString("kind")
      if (kind != APPROVAL && kind != QUESTION) return null
      return ComplicationWait(
        kind = kind,
        requestId = json.getString("requestId"),
        title = if (json.has("title")) json.getString("title") else null,
        body = if (json.has("body")) json.getString("body") else null,
        where = if (json.has("where")) json.getString("where") else null,
        whole = json.optBoolean("whole", false),
      )
    }
  }
}

data class ComplicationData(
  val state: String,
  val count: Int,
  val text: String,
  val name: String? = null,
  val color: String? = null,
  val serverId: String? = null,
  val agentId: String? = null,
  val working: Int? = null,
  val agent: ComplicationAgent? = null,
  val unread: Int? = null,
  val moreWaiting: Int? = null,
  val moreUnread: Int? = null,
  val moreLabel: String? = null,
  val server: String? = null,
) {
  val isReady: Boolean get() = state == "ready"
  val isLocked: Boolean get() = state == "locked"
  val workingCount: Int get() = working ?: 0
  val unreadCount: Int get() = unread ?: 0

  val waitingAgent: AgentKey?
    get() {
      if (!isReady || count <= 0) return null
      return AgentKey(serverId ?: return null, agentId ?: return null)
    }

  val featuredAgent: AgentKey?
    get() = if (!isReady) null else agent?.key ?: waitingAgent

  fun encode(): JSONObject =
    JSONObject().put("state", state).put("count", count).put("text", text).apply {
      name?.let { put("name", it) }
      color?.let { put("color", it) }
      serverId?.let { put("serverId", it) }
      agentId?.let { put("agentId", it) }
      working?.let { put("working", it) }
      agent?.let { put("agent", it.encode()) }
      unread?.let { put("unread", it) }
      moreWaiting?.let { put("moreWaiting", it) }
      moreUnread?.let { put("moreUnread", it) }
      moreLabel?.let { put("moreLabel", it) }
      server?.let { put("server", it) }
    }

  companion object {
    const val STORAGE_KEY = "openbot.watch.complication"
    const val SURFACE_PREFIX = "openbot.watch.surface."
    val None = ComplicationData(state = "none", count = 0, text = "")
    val Locked = ComplicationData(state = "locked", count = 0, text = "")

    private fun optString(json: JSONObject, key: String): String? = if (json.has(key)) json.getString(key) else null

    private fun optInt(json: JSONObject, key: String): Int? = if (json.has(key)) json.getInt(key) else null

    fun decode(json: JSONObject): ComplicationData =
      ComplicationData(
        state = json.getString("state"),
        count = json.getInt("count"),
        text = json.getString("text"),
        name = optString(json, "name"),
        color = optString(json, "color"),
        serverId = optString(json, "serverId"),
        agentId = optString(json, "agentId"),
        working = optInt(json, "working"),
        agent = json.optJSONObject("agent")?.let(ComplicationAgent::decode),
        unread = optInt(json, "unread"),
        moreWaiting = optInt(json, "moreWaiting"),
        moreUnread = optInt(json, "moreUnread"),
        moreLabel = optString(json, "moreLabel"),
        server = optString(json, "server"),
      )

    fun stored(): ComplicationData? =
      WearPreferences.string(STORAGE_KEY)?.let { text ->
        try {
          decode(JSONObject(text))
        } catch (_: JSONException) {
          null
        }
      }

    fun load(): ComplicationData = stored() ?: None

    fun load(server: String?): ComplicationData {
      if (server == null) return load()
      return ComplicationStore.stored()?.data?.get(server) ?: load()
    }

    fun update(all: WatchReadySnapshot, previous: WatchReadySnapshot?, chosen: String, fresh: Boolean) {
      val change = save(all, previous, chosen, fresh)
      if (change.data) WearSurfaces.schedule()
    }

    fun save(all: WatchReadySnapshot, previous: WatchReadySnapshot?, chosen: String, fresh: Boolean): ComplicationChange {
      val main = ready(all, previous, chosen, stored()?.agent)
      var store: ComplicationStore? = null
      if (all.servers.size > 1) {
        val kept = ComplicationStore.stored()?.data ?: emptyMap()
        val data = all.servers.associate { server -> server.id to ready(all, previous, server.id, kept[server.id]?.agent) }
        store = ComplicationStore(all.servers.map { ComplicationServer(it.id, it.name) }, data)
      }
      WidgetSource.save(chosen, fresh)
      return persist(main, store)
    }

    private fun ready(
      all: WatchReadySnapshot,
      previous: WatchReadySnapshot?,
      server: String,
      kept: ComplicationAgent?,
    ): ComplicationData {
      val snapshot = all.forServer(server)
      val previousAgents = previous?.forServer(server)?.agents
      val waiting = snapshot.agents.filter { it.state == WatchAgentState.Waiting }
      val allWaiting = all.agents.count { it.state == WatchAgentState.Waiting }
      val channels = snapshot.channels.orEmpty()
      val counts = AgentCounts.of(snapshot.agents, channels)
      val text = WatchText(snapshot.text)
      val label =
        when {
          waiting.isNotEmpty() ->
            if (waiting.size == allWaiting) {
              text(TextKey.COMPLICATION_WAITING, mapOf("count" to waiting.size.toString()))
            } else {
              "${waiting.size} ${text(TextKey.NEEDS_YOU)}"
            }
          counts.unread > 0 -> "${counts.unread} ${text(TextKey.UNREAD)}"
          counts.working > 0 -> text(TextKey.STATE_WORKING)
          else -> text(TextKey.COMPLICATION_CLEAR)
        }
      val shown = featured(snapshot.agents, previousAgents, kept)
      val others = AgentCounts.of(snapshot.agents.filter { it.key != shown?.key }, channels)
      return ComplicationData(
        state = "ready",
        count = waiting.size,
        text = label,
        name = waiting.firstOrNull()?.name,
        color = waiting.firstOrNull()?.color,
        serverId = waiting.firstOrNull()?.serverId,
        agentId = waiting.firstOrNull()?.id,
        working = counts.working,
        agent = shown?.let { ComplicationAgent.of(it, text) },
        unread = counts.unread,
        moreWaiting = others.waiting,
        moreUnread = others.unread,
        moreLabel = AgentCounts(waiting = others.waiting, unread = others.unread).line(text),
        server = if (all.servers.size > 1) snapshot.servers.firstOrNull()?.name else null,
      )
    }

    private fun featured(agents: List<WatchAgent>, previous: List<WatchAgent>?, shown: ComplicationAgent?): WatchAgent? {
      val kept = shown?.let { item -> agents.firstOrNull { it.serverId == item.serverId && it.id == item.id } }
      val waiting = agents.filter { it.wait != null || it.state == WatchAgentState.Waiting }
      if (kept != null && waiting.any { it.key == kept.key }) return kept
      waiting.firstOrNull()?.let { return it }
      val unread = agents.filter { (it.unread ?: 0) > 0 }
      newest(unread)?.let { return it }
      if (kept != null && unread.any { it.key == kept.key }) return kept
      unread.firstOrNull()?.let { return it }
      newest(agents)?.let { return it }
      agents.firstOrNull { hasNews(it, previous) }?.let { return it }
      if (kept != null) return kept
      return agents.firstOrNull { it.state == WatchAgentState.Working } ?: agents.firstOrNull()
    }

    private fun newest(agents: List<WatchAgent>): WatchAgent? {
      var newest: WatchAgent? = null
      for (agent in agents) {
        val time = agent.updatedAt ?: continue
        if (time > (newest?.updatedAt ?: Double.NEGATIVE_INFINITY)) newest = agent
      }
      return newest
    }

    private fun hasNews(agent: WatchAgent, previous: List<WatchAgent>?): Boolean {
      val old = previous?.firstOrNull { it.key == agent.key } ?: return false
      return agent.reply != old.reply || agent.updated != old.updated || (agent.unread ?: 0) > (old.unread ?: 0)
    }

    fun write(data: ComplicationData) {
      WidgetSource.remove()
      val change = persist(data, null)
      if (change.data) WearSurfaces.schedule()
    }

    private fun persist(data: ComplicationData, store: ComplicationStore?): ComplicationChange {
      val previousStore = ComplicationStore.stored()
      val dataChanged = stored() != data
      val storeChanged = previousStore != store
      if (!dataChanged && !storeChanged) return ComplicationChange()
      if (dataChanged) WearPreferences.putString(STORAGE_KEY, data.encode().toString())
      if (storeChanged) WearPreferences.putString(ComplicationStore.STORAGE_KEY, store?.encode()?.toString())
      return ComplicationChange(data = true, servers = previousStore?.servers.orEmpty() != store?.servers.orEmpty())
    }

    fun remove() {
      WearPreferences.remove(STORAGE_KEY, ComplicationStore.STORAGE_KEY)
      WearPreferences.removePrefix(SURFACE_PREFIX)
      WidgetSource.remove()
      WearSurfaces.schedule()
      WearSurfaces.flush()
    }
  }
}

data class ComplicationChange(val data: Boolean = false, val servers: Boolean = false)

data class ComplicationServer(val id: String, val name: String)

data class ComplicationStore(val servers: List<ComplicationServer>, val data: Map<String, ComplicationData>) {
  fun encode(): JSONObject =
    JSONObject()
      .put("servers", JSONArray().also { array -> servers.forEach { array.put(JSONObject().put("id", it.id).put("name", it.name)) } })
      .put("data", JSONObject().also { json -> data.forEach { (id, value) -> json.put(id, value.encode()) } })

  companion object {
    const val STORAGE_KEY = "openbot.watch.complication.servers"

    fun stored(): ComplicationStore? {
      val text = WearPreferences.string(STORAGE_KEY) ?: return null
      return try {
        val json = JSONObject(text)
        val servers = json.getJSONArray("servers")
        val data = json.getJSONObject("data")
        ComplicationStore(
          servers = (0 until servers.length()).map { servers.getJSONObject(it).let { item -> ComplicationServer(item.getString("id"), item.getString("name")) } },
          data = data.keys().asSequence().associateWith { ComplicationData.decode(data.getJSONObject(it)) },
        )
      } catch (_: JSONException) {
        null
      }
    }
  }
}

object WidgetSource {
  const val SNAPSHOT_KEY = "openbot.watch.snapshot"
  private const val CHOSEN_KEY = "openbot.watch.widget.server"
  private const val FRESH_KEY = "openbot.watch.widget.fresh"

  fun save(chosen: String, fresh: Boolean) {
    val preferences = WearPreferences.preferences
    preferences.edit {
      if (preferences.getString(CHOSEN_KEY, null) != chosen) putString(CHOSEN_KEY, chosen)
      if (fresh) putLong(FRESH_KEY, System.currentTimeMillis())
    }
  }

  fun store(snapshot: WatchReadySnapshot) {
    WearPreferences.putString(SNAPSHOT_KEY, WatchSnapshot.Ready(snapshot).json())
  }

  fun snapshot(): WatchReadySnapshot? =
    (WearPreferences.string(SNAPSHOT_KEY)?.let(WatchSnapshot::decode) as? WatchSnapshot.Ready)?.snapshot

  val chosen: String
    get() = WearPreferences.string(CHOSEN_KEY) ?: ""

  val ageMs: Long
    get() {
      val preferences = WearPreferences.preferences
      if (!preferences.contains(FRESH_KEY)) return Long.MAX_VALUE
      return System.currentTimeMillis() - preferences.getLong(FRESH_KEY, 0)
    }

  fun remove() {
    WearPreferences.remove(CHOSEN_KEY, FRESH_KEY)
  }
}
