package run.openbot.mobile.wear.core

fun WatchReadySnapshot.chosenServer(id: String): WatchServer? = servers.firstOrNull { it.id == id } ?: servers.firstOrNull()

val WatchReadySnapshot.isEmpty: Boolean
  get() = agents.isEmpty() && channels.orEmpty().isEmpty()

fun WatchReadySnapshot.forServer(id: String): WatchReadySnapshot {
  if (servers.size <= 1) return this
  val server = chosenServer(id) ?: return this
  return copy(
    servers = listOf(server),
    agents = agents.filter { it.serverId == server.id },
    channels = channels?.filter { it.serverId == server.id },
  )
}

data class AgentCounts(val waiting: Int, val unread: Int, val working: Int = 0) {
  fun line(text: WatchText): String? {
    val parts =
      listOfNotNull(
        if (waiting > 0) "$waiting ${text(TextKey.NEEDS_YOU)}" else null,
        if (unread > 0) "$unread ${text(TextKey.UNREAD)}" else null,
        if (working > 0) "$working ${text(TextKey.STATE_WORKING)}" else null,
      )
    return if (parts.isEmpty()) null else parts.joinToString(" · ")
  }

  companion object {
    fun of(agents: List<WatchAgent>, channels: List<WatchChannel> = emptyList()): AgentCounts =
      AgentCounts(
        waiting = agents.count { it.state == WatchAgentState.Waiting },
        unread = agents.count { (it.unread ?: 0) > 0 } + channels.count { (it.unread ?: 0) > 0 },
        working = agents.count { it.state == WatchAgentState.Working } + channels.count { it.isWorking },
      )
  }
}

enum class AgentStateKind {
  Approval,
  Question,
  Takeover,
  Working,
  Idle,
}

enum class AgentStateTint {
  Attention,
  Secondary,
  Working,
}

data class AgentStateStyle(val title: String, val kind: AgentStateKind, val tint: AgentStateTint) {
  companion object {
    fun of(agent: WatchAgent, text: WatchText): AgentStateStyle {
      val wait = agent.wait
      val kind: AgentStateKind
      val title: String
      when {
        wait is WatchWait.Approval ||
          wait is WatchWait.Unknown ||
          (wait is WatchWait.Phone && wait.reason == WatchPhoneReason.Approval) -> {
          kind = AgentStateKind.Approval
          title = text(TextKey.STATE_APPROVAL)
        }
        wait is WatchWait.Question || (wait is WatchWait.Phone && wait.reason == WatchPhoneReason.Question) -> {
          kind = AgentStateKind.Question
          title = text(TextKey.STATE_QUESTION)
        }
        wait is WatchWait.Phone -> {
          kind = AgentStateKind.Takeover
          title = text(TextKey.STATE_TAKEOVER)
        }
        agent.state == WatchAgentState.Idle -> {
          kind = AgentStateKind.Idle
          val idle = text(TextKey.STATE_IDLE)
          val updated = agent.updated
          title = if (!updated.isNullOrEmpty()) "$idle · $updated" else idle
        }
        else -> {
          kind = AgentStateKind.Working
          title = text(TextKey.STATE_WORKING)
        }
      }
      val tint =
        when {
          wait != null -> AgentStateTint.Attention
          agent.state == WatchAgentState.Idle -> AgentStateTint.Secondary
          else -> AgentStateTint.Working
        }
      return AgentStateStyle(title, kind, tint)
    }
  }
}
