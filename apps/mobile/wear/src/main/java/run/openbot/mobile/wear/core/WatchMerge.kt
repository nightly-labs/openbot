package run.openbot.mobile.wear.core

object WatchMerge {
  const val AGENT_LIMIT = 40

  fun merge(
    parts: Map<String, WatchReadySnapshot>,
    phone: WatchReadySnapshot?,
    previous: WatchReadySnapshot?,
    hasPicture: (String) -> Boolean,
    phoneText: Map<String, String> = emptyMap(),
  ): WatchReadySnapshot? {
    val listed = phone ?: previous
    val sortedIds = parts.keys.sorted()
    val base = listed ?: sortedIds.firstOrNull()?.let { parts[it] } ?: return null
    val order = (listed?.servers?.map { it.id } ?: emptyList()).toMutableList()
    for (id in sortedIds) if (id !in order) order.add(id)

    val servers = mutableListOf<WatchServer>()
    val agents = mutableListOf<WatchAgent>()
    val channels = mutableListOf<WatchChannel>()
    val known = listOf(phone, previous)
    for (id in order) {
      val listedServer = listed?.servers?.firstOrNull { it.id == id }
      val part = parts[id]
      if (part != null) {
        val found =
          part.servers.firstOrNull { it.id == id }
            ?: part.servers.firstOrNull()
            ?: WatchServer(id = id, name = listedServer?.name ?: id, online = true)
        val sameLook =
          (found.color == null || found.color == listedServer?.color) &&
            (found.shape == null || found.shape == listedServer?.shape)
        val server =
          found.copy(
            id = id,
            online = true,
            watchKey = found.watchKey ?: listedServer?.watchKey,
            color = found.color ?: listedServer?.color,
            shape = found.shape ?: listedServer?.shape,
            picture = if (found.picture == null && sameLook) listedServer?.picture else found.picture,
            hiddenAgents = listedServer?.hiddenAgents,
            hiddenChannels = listedServer?.hiddenChannels,
          )
        servers.add(server)
        val hiddenAgents = (listedServer?.hiddenAgents ?: emptyList()).toSet()
        val hiddenChannels = (listedServer?.hiddenChannels ?: emptyList()).toSet()
        agents +=
          part.agents
            .filter { it.id !in hiddenAgents }
            .map { agent ->
              var copy = agent.copy(serverId = id)
              copy = copy.copy(avatar = picture(copy, known, hasPicture))
              if (copy.faces == null) copy = copy.copy(faces = faces(copy, known))
              if (copy.updatedAt == null) copy = copy.copy(updatedAt = updatedAt(copy, known))
              copy
            }
        val partChannels = part.channels?.filter { it.id !in hiddenChannels }?.map { it.copy(serverId = id) }
        channels += partChannels ?: (listed?.channels ?: emptyList()).filter { it.serverId == id }
      } else if (listed != null && listedServer != null) {
        servers.add(listedServer)
        agents += listed.agents.filter { it.serverId == id }
        channels += (listed.channels ?: emptyList()).filter { it.serverId == id }
      }
    }

    val shown = withinLimit(agents)
    val waiting = shown.count { it.state == WatchAgentState.Waiting }
    val text = base.text.toMutableMap()
    val sources = listOfNotNull(phone, previous) + order.mapNotNull { parts[it] }
    val match = sources.firstOrNull { source -> source.agents.count { it.state == WatchAgentState.Waiting } == waiting }
    match?.text?.get(TextKey.COMPLICATION_WAITING)?.let { text[TextKey.COMPLICATION_WAITING] = it }
    val phoneValues = TextKey.phoneValues(phone?.text ?: emptyMap())
    for (key in TextKey.PHONE_KEYS) (phoneValues[key] ?: phoneText[key])?.let { text[key] = it }
    val now = System.currentTimeMillis().toDouble()
    return WatchReadySnapshot(
      version = WATCH_PROTOCOL_VERSION,
      generatedAt = maxOf(now, (previous?.generatedAt ?: 0.0) + 1),
      account = phone?.account ?: previous?.account,
      live = servers.any { it.online },
      paused = if (parts.isEmpty()) base.paused else false,
      accent = base.accent,
      language = base.language,
      text = text,
      servers = servers,
      agents = shown,
      channels = channels,
    )
  }

  private fun same(snapshot: WatchReadySnapshot?, agent: WatchAgent): WatchAgent? =
    snapshot?.agents?.firstOrNull { it.serverId == agent.serverId && it.id == agent.id }

  fun picture(agent: WatchAgent, known: List<WatchReadySnapshot?>, hasPicture: (String) -> Boolean): String? {
    val names = known.mapNotNull { same(it, agent)?.avatar }
    return names.firstOrNull(hasPicture) ?: agent.avatar ?: names.firstOrNull()
  }

  fun faces(agent: WatchAgent, known: List<WatchReadySnapshot?>): WatchFaces? =
    known.firstNotNullOfOrNull { same(it, agent)?.faces }

  fun updatedAt(agent: WatchAgent, known: List<WatchReadySnapshot?>): Double? =
    known.firstNotNullOfOrNull { same(it, agent)?.updatedAt }

  fun withinLimit(agents: List<WatchAgent>): List<WatchAgent> {
    val kept = agents.filter { it.state == WatchAgentState.Waiting }.mapTo(mutableSetOf<AgentKey>()) { it.key }
    val queues =
      agents
        .filter { it.state != WatchAgentState.Waiting }
        .groupBy { it.serverId }
        .values
        .map { queue -> queue.sortedBy { rank(it) } }
    var room = maxOf(0, AGENT_LIMIT - kept.size)
    var index = 0
    while (room > 0 && queues.any { index < it.size }) {
      for (queue in queues) {
        if (room == 0) break
        val agent = queue.getOrNull(index) ?: continue
        kept.add(agent.key)
        room -= 1
      }
      index += 1
    }
    return agents.filter { it.key in kept }.take(AGENT_LIMIT)
  }

  private fun rank(agent: WatchAgent): Int =
    when {
      agent.isPinned -> 0
      (agent.unread ?: 0) > 0 -> 1
      else -> 2
    }
}
