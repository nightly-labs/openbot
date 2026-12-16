package run.openbot.mobile.wear.ui

import android.net.Uri
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavHostController
import run.openbot.mobile.wear.core.AgentKey

enum class RouteKind(val path: String) {
  Agent("agent"),
  Detail("detail"),
  Questions("questions"),
  Listen("listen"),
  Channel("channel"),
  ChannelDetail("channelDetail"),
  ChannelListen("channelListen"),
  ReviewMessage("reviewMessage"),
  ReviewChannel("reviewChannel"),
  ReviewAnswer("reviewAnswer");

  val pattern: String get() = "$path/{$SERVER}/{$ID}?$TEXT={$TEXT}&$REQUEST={$REQUEST}&$QUESTION={$QUESTION}"

  companion object {
    const val SERVER = "server"
    const val ID = "id"
    const val TEXT = "text"
    const val REQUEST = "request"
    const val QUESTION = "question"
  }
}

sealed interface ComposeTarget {
  val key: AgentKey

  data class Message(override val key: AgentKey) : ComposeTarget

  data class Channel(override val key: AgentKey) : ComposeTarget

  data class Answer(override val key: AgentKey, val requestId: String, val questionId: String) : ComposeTarget
}

object Routes {
  const val HOME = "home"
  const val SERVERS = "servers"

  fun of(kind: RouteKind, key: AgentKey, text: String = "", request: String = "", question: String = ""): String =
    "${kind.path}/${Uri.encode(key.serverId)}/${Uri.encode(key.id)}" +
      "?${RouteKind.TEXT}=${Uri.encode(text)}&${RouteKind.REQUEST}=${Uri.encode(request)}&${RouteKind.QUESTION}=${Uri.encode(question)}"

  fun review(target: ComposeTarget, text: String): String =
    when (target) {
      is ComposeTarget.Message -> of(RouteKind.ReviewMessage, target.key, text)
      is ComposeTarget.Channel -> of(RouteKind.ReviewChannel, target.key, text)
      is ComposeTarget.Answer -> of(RouteKind.ReviewAnswer, target.key, text, target.requestId, target.questionId)
    }

  fun key(entry: NavBackStackEntry): AgentKey =
    AgentKey(argument(entry, RouteKind.SERVER), argument(entry, RouteKind.ID))

  fun argument(entry: NavBackStackEntry, name: String): String = entry.arguments?.getString(name).orEmpty()
}

fun NavHostController.go(kind: RouteKind, key: AgentKey) {
  navigate(Routes.of(kind, key))
}

fun NavHostController.home() {
  popBackStack(Routes.HOME, inclusive = false)
}
