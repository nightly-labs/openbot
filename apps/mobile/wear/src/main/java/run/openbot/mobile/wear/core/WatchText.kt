package run.openbot.mobile.wear.core

object TextKey {
  const val STATE_APPROVAL = "mobile.watch.state.approval"
  const val STATE_QUESTION = "mobile.watch.state.question"
  const val STATE_TAKEOVER = "mobile.watch.state.takeover"
  const val STATE_WORKING = "mobile.watch.state.working"
  const val STATE_IDLE = "mobile.watch.state.idle"
  const val OPEN_ON_PHONE = "mobile.watch.action.openOnPhone"
  const val DICTATE = "mobile.watch.action.dictate"
  const val MESSAGE = "mobile.watch.action.message"
  const val LISTEN = "mobile.watch.action.listen"
  const val STOP = "mobile.watch.action.stop"
  const val SEND = "mobile.watch.action.send"
  const val AGAIN = "mobile.watch.action.again"
  const val RETRY = "mobile.watch.action.retry"
  const val APPROVAL_TOO_LONG = "mobile.watch.approval.tooLong"
  const val APPROVAL_WHERE = "mobile.watch.approval.where"
  const val APPROVAL_ON_PHONE = "mobile.watch.approval.onPhone"
  const val QUESTION_ON_PHONE = "mobile.watch.question.onPhone"
  const val TAKEOVER_ON_PHONE = "mobile.watch.takeover.onPhone"
  const val STOP_TITLE = "mobile.watch.stop.title"
  const val STOP_DETAIL = "mobile.watch.stop.detail"
  const val NEW_MESSAGE = "mobile.watch.compose.newMessage"
  const val PINNED = "mobile.watch.list.pinned"
  const val SETTINGS_TITLE = "mobile.watch.settings.title"
  const val SETTINGS_THEME = "mobile.watch.settings.theme"
  const val SETTINGS_THEME_DETAIL = "mobile.watch.settings.themeDetail"
  const val NEEDS_YOU = "mobile.agent.list.waiting.title"
  const val SERVERS = "mobile.server.drawer.title"
  const val UNREAD = "mobile.agent.list.unreadGroup.title"
  const val QUESTION_PRIVATE = "mobile.watch.question.private"
  const val POSITION = "mobile.chat.question.position"
  const val NEXT = "mobile.chat.question.next"
  const val ANSWER = "mobile.watch.compose.answer"
  const val REVIEW = "mobile.watch.compose.review"
  const val DONE_ALLOWED = "mobile.watch.done.allowed"
  const val DONE_DENIED = "mobile.watch.done.denied"
  const val DONE_ANSWERED = "mobile.watch.done.answered"
  const val DONE_SENT = "mobile.watch.done.sent"
  const val DONE_STOPPED = "mobile.watch.done.stopped"
  const val DONE_ON_PHONE = "mobile.watch.done.onPhone"
  const val LISTEN_READING = "mobile.watch.listen.reading"
  const val REPLY_NONE = "mobile.watch.reply.none"
  const val OFFLINE_TITLE = "mobile.watch.offline.title"
  const val OFFLINE_DETAIL = "mobile.watch.offline.detail"
  const val OFFLINE_UNLOCK = "mobile.watch.offline.unlock"
  const val UPDATED = "mobile.watch.updated"
  const val DISCONNECTED_TITLE = "mobile.watch.disconnected.title"
  const val DISCONNECTED_DETAIL = "mobile.watch.disconnected.detail"
  const val LOCKED_TITLE = "mobile.watch.locked.title"
  const val LOCKED_DETAIL = "mobile.watch.locked.detail"
  const val EMPTY = "mobile.watch.empty"
  const val COMPLICATION_WAITING = "mobile.watch.complication.waiting"
  const val COMPLICATION_CLEAR = "mobile.watch.complication.clear"
  const val ALLOW = "mobile.chat.approval.allow"
  const val DENY = "mobile.chat.approval.deny"
  const val CANCEL = "common.cancel"

  fun error(code: WatchErrorCode): String = "mobile.watch.error.${code.raw}"

  val PHONE_KEYS: Set<String> =
    setOf(
      OPEN_ON_PHONE,
      APPROVAL_TOO_LONG,
      APPROVAL_ON_PHONE,
      QUESTION_ON_PHONE,
      QUESTION_PRIVATE,
      TAKEOVER_ON_PHONE,
      DONE_ON_PHONE,
      OFFLINE_TITLE,
      OFFLINE_DETAIL,
      OFFLINE_UNLOCK,
      DISCONNECTED_DETAIL,
      LOCKED_DETAIL,
      EMPTY,
      error(WatchErrorCode.Timeout),
      error(WatchErrorCode.Asleep),
    )

  fun phoneValues(text: Map<String, String>): Map<String, String> = text.filterKeys { it in PHONE_KEYS }
}

data class WatchText(val values: Map<String, String> = emptyMap()) {
  operator fun invoke(key: String, fill: Map<String, String> = emptyMap()): String {
    var text = values[key] ?: ""
    for ((name, value) in fill) text = text.replace("{$name}", value)
    return text
  }

  fun optional(key: String): String? = values[key]?.takeIf { it.isNotEmpty() }

  companion object {
    val Empty = WatchText()

    fun of(snapshot: WatchSnapshot?): WatchText =
      when (snapshot) {
        is WatchSnapshot.Ready -> WatchText(snapshot.snapshot.text)
        is WatchSnapshot.Locked -> WatchText(snapshot.snapshot.text)
        is WatchSnapshot.SignedOut, null -> Empty
      }
  }
}
