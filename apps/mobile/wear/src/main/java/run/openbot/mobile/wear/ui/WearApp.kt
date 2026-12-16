package run.openbot.mobile.wear.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NamedNavArgument
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavType
import androidx.navigation.navArgument
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.ConfirmationDialog
import androidx.wear.compose.material3.ConfirmationDialogDefaults
import androidx.wear.compose.material3.Text
import androidx.wear.compose.navigation.SwipeDismissableNavHost
import androidx.wear.compose.navigation.composable
import androidx.wear.compose.navigation.rememberSwipeDismissableNavController
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.WatchAgent
import run.openbot.mobile.wear.core.WatchChannel
import run.openbot.mobile.wear.data.WatchFeedback
import run.openbot.mobile.wear.data.WatchPhase
import run.openbot.mobile.wear.data.WatchStore
import run.openbot.mobile.wear.data.WatchStore.Companion.FAILURE_FEEDBACK_MS
import run.openbot.mobile.wear.data.WatchStore.Companion.SUCCESS_FEEDBACK_MS

@Composable
fun WearApp(store: WatchStore) {
  val state by store.state.collectAsStateWithLifecycle()
  val scope = rememberCoroutineScope()
  CompositionLocalProvider(LocalStore provides store, LocalWatchState provides state, LocalActionScope provides scope) {
    OpenBotTheme {
      AppScaffold {
        when (state.phase) {
          WatchPhase.Starting -> StartingScreen()
          WatchPhase.FirstRun -> FirstRunScreen()
          WatchPhase.Offline -> OfflineScreen()
          is WatchPhase.Locked -> LockedScreen()
          is WatchPhase.Ready -> ReadyNavigation(store)
        }
        FeedbackDialog(state.feedback, store::dismissFeedback)
      }
    }
  }
}

private val routeArguments: List<NamedNavArgument> =
  listOf(RouteKind.SERVER, RouteKind.ID, RouteKind.TEXT, RouteKind.REQUEST, RouteKind.QUESTION).map { name ->
    navArgument(name) {
      type = NavType.StringType
      defaultValue = ""
    }
  }

@Composable
private fun ReadyNavigation(store: WatchStore) {
  val nav = rememberSwipeDismissableNavController()
  val focus by store.focus.collectAsStateWithLifecycle()
  val state = LocalWatchState.current
  LaunchedEffect(focus) {
    val key = focus ?: return@LaunchedEffect
    store.focus.value = null
    if (state.agent(key) == null) return@LaunchedEffect
    nav.popBackStack(Routes.HOME, inclusive = false)
    nav.go(RouteKind.Agent, key)
  }
  SwipeDismissableNavHost(navController = nav, startDestination = Routes.HOME) {
    composable(Routes.HOME) {
      val ready = LocalWatchState.current.ready
      if (ready != null) HomeScreen(ready, nav)
    }
    composable(Routes.SERVERS) {
      val ready = LocalWatchState.current.ready
      if (ready != null) ServerPickerScreen(ready, nav)
    }
    agentRoute(RouteKind.Agent) { agent, _ -> AgentPage(agent, nav) }
    agentRoute(RouteKind.Detail) { agent, _ -> AgentDetailScreen(agent, nav) }
    agentRoute(RouteKind.Questions) { agent, _ -> QuestionFlowScreen(agent, nav) }
    agentRoute(RouteKind.Listen) { agent, _ -> ListenScreen(Recipient.Agent(agent), agent.reply.orEmpty()) { nav.popBackStack() } }
    agentRoute(RouteKind.ReviewMessage) { agent, entry ->
      ReviewScreen(Recipient.Agent(agent), ComposeTarget.Message(agent.key), Routes.argument(entry, RouteKind.TEXT), nav)
    }
    agentRoute(RouteKind.ReviewAnswer) { agent, entry ->
      val target =
        ComposeTarget.Answer(
          agent.key,
          Routes.argument(entry, RouteKind.REQUEST),
          Routes.argument(entry, RouteKind.QUESTION),
        )
      ReviewScreen(Recipient.Agent(agent), target, Routes.argument(entry, RouteKind.TEXT), nav)
    }
    channelRoute(RouteKind.Channel) { channel, _ -> ChannelPage(channel, nav) }
    channelRoute(RouteKind.ChannelDetail) { channel, _ -> ChannelDetailScreen(channel) }
    channelRoute(RouteKind.ChannelListen) { channel, _ ->
      ListenScreen(Recipient.Channel(channel), channel.message.orEmpty()) { nav.popBackStack() }
    }
    channelRoute(RouteKind.ReviewChannel) { channel, entry ->
      ReviewScreen(Recipient.Channel(channel), ComposeTarget.Channel(channel.key), Routes.argument(entry, RouteKind.TEXT), nav)
    }
  }
}

private fun NavGraphBuilder.agentRoute(
  kind: RouteKind,
  content: @Composable (WatchAgent, NavBackStackEntry) -> Unit,
) {
  composable(kind.pattern, routeArguments) { entry ->
    val agent = LocalWatchState.current.agent(Routes.key(entry))
    if (agent != null) content(agent, entry) else MissingScreen(R.drawable.ui_help)
  }
}

private fun NavGraphBuilder.channelRoute(
  kind: RouteKind,
  content: @Composable (WatchChannel, NavBackStackEntry) -> Unit,
) {
  composable(kind.pattern, routeArguments) { entry ->
    val channel = LocalWatchState.current.channel(Routes.key(entry))
    if (channel != null) content(channel, entry) else MissingScreen(R.drawable.ui_tag)
  }
}

@Composable
private fun FeedbackDialog(feedback: WatchFeedback?, dismiss: () -> Unit) {
  var shown by remember { mutableStateOf(feedback) }
  LaunchedEffect(feedback) { if (feedback != null) shown = feedback }
  val last = feedback ?: shown ?: return
  val tint = if (last.success) WatchTones.hex(last.color, WatchTones.Green) else WatchTones.Orange
  ConfirmationDialog(
    visible = feedback != null,
    onDismissRequest = dismiss,
    text = { Text(last.text, textAlign = TextAlign.Center, maxLines = 3) },
    colors = ConfirmationDialogDefaults.colors(iconColor = onTint(tint), iconContainerColor = tint),
    durationMillis = if (last.success) SUCCESS_FEEDBACK_MS else FAILURE_FEEDBACK_MS,
  ) {
    WatchIcon(if (last.success) R.drawable.ui_check else R.drawable.ui_close, size = 32.dp)
  }
}
