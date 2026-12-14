package run.openbot.mobile.wear.ui

import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import androidx.navigation.NavHostController
import androidx.wear.compose.foundation.pager.HorizontalPager
import androidx.wear.compose.foundation.requestFocusOnHierarchyActive
import androidx.wear.compose.foundation.rotary.RotaryScrollableDefaults
import androidx.wear.compose.foundation.rotary.rotaryScrollable
import androidx.wear.compose.foundation.pager.rememberPagerState
import androidx.wear.compose.material3.AnimatedPage
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.HorizontalPagerScaffold
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.SurfaceTransformation
import androidx.wear.compose.material3.SwitchButton
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.transformedHeight
import kotlinx.coroutines.launch
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.AgentCounts
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.core.WatchAgent
import run.openbot.mobile.wear.core.WatchAgentState
import run.openbot.mobile.wear.core.WatchReadySnapshot
import run.openbot.mobile.wear.core.chosenServer
import run.openbot.mobile.wear.core.forServer
import run.openbot.mobile.wear.core.isEmpty

private const val SETTINGS_PAGE = 0
private const val SUMMARY_PAGE = 1
private const val LIST_PAGE = 2
private const val PAGE_COUNT = 3
private const val STACK_SHOWN = 5

@Composable
fun HomeScreen(snapshot: WatchReadySnapshot, nav: NavHostController) {
  val state = LocalWatchState.current
  val pager = rememberPagerState(initialPage = SUMMARY_PAGE) { PAGE_COUNT }
  val scope = rememberCoroutineScope()
  val owner = LocalActivity.current as? LifecycleOwner
  DisposableEffect(owner) {
    var stopped = false
    val observer = LifecycleEventObserver { _, event ->
      if (event == Lifecycle.Event.ON_STOP) stopped = true
      if (event == Lifecycle.Event.ON_START && stopped) {
        stopped = false
        if (nav.currentDestination?.route == Routes.HOME) scope.launch { pager.scrollToPage(SUMMARY_PAGE) }
      }
    }
    owner?.lifecycle?.addObserver(observer)
    onDispose { owner?.lifecycle?.removeObserver(observer) }
  }
  val shown = snapshot.forServer(state.chosenServerId)
  val server = snapshot.chosenServer(state.chosenServerId)
  val tint = server?.let { serverTint(it, snapshot.accent) }
  val backdrop = if (state.themed && server != null && tint != null) server to tint else null
  val palette = if (backdrop != null) UiPalette.of(backdrop.second.toArgb()) else null
  CompositionLocalProvider(LocalPalette provides palette) {
    HorizontalPagerScaffold(pagerState = pager) {
      HorizontalPager(state = pager) { page ->
        AnimatedPage(pageIndex = page, pagerState = pager) {
          when (page) {
            SETTINGS_PAGE -> SettingsPage()
            SUMMARY_PAGE ->
              Box(Modifier.fillMaxSize()) {
                backdrop?.let { (logo, color) -> ServerBackdrop(logo, color) }
                SummaryPage(shown, snapshot.servers.size) { nav.navigate(Routes.SERVERS) }
              }
            else ->
              Box(Modifier.fillMaxSize()) {
                backdrop?.let { (logo, color) -> ServerBackdrop(logo, color, page = 1) }
                AgentListPage(shown) { kind, key -> nav.go(kind, key) }
              }
          }
        }
      }
    }
  }
}

@Composable
private fun SummaryPage(snapshot: WatchReadySnapshot, serverCount: Int, openServers: () -> Unit) {
  val state = LocalWatchState.current
  val palette = LocalPalette.current
  val text = watchText
  val scroll = rememberScrollState()
  val focus = remember { FocusRequester() }
  ScreenScaffold(scrollState = scroll) {
    BoxWithConstraints(Modifier.fillMaxSize()) {
      val height = with(LocalDensity.current) { constraints.maxHeight.toDp() }
      Column(
        Modifier.fillMaxWidth()
          .requestFocusOnHierarchyActive()
          .rotaryScrollable(RotaryScrollableDefaults.behavior(scroll), focusRequester = focus)
          .verticalScroll(scroll).heightIn(min = height).padding(horizontal = 20.dp, vertical = 28.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally,
      ) {
        if (state.showsConnectionNote) ConnectionNote()
        SummaryTitle(snapshot.servers.firstOrNull()?.name.orEmpty(), serverCount > 1, openServers)
        if (snapshot.isEmpty) {
          Note(text(TextKey.EMPTY))
        } else {
          val counts = AgentCounts.of(snapshot.agents, snapshot.channels.orEmpty())
          CountLine(counts.waiting, text(TextKey.NEEDS_YOU), palette?.attention ?: WatchTones.Orange)
          CountLine(counts.unread, text(TextKey.UNREAD), palette?.unread ?: WatchTones.Blue)
          CountLine(counts.working, text(TextKey.STATE_WORKING), palette?.working ?: WatchTones.Green)
          AvatarStack(stacked(snapshot.agents), Modifier.padding(top = 4.dp))
        }
      }
    }
  }
}

@Composable
private fun SummaryTitle(name: String, picks: Boolean, openServers: () -> Unit) {
  val palette = LocalPalette.current
  val color = palette?.title ?: Color.White
  val title: @Composable () -> Unit = {
    Text(
      name,
      color = color,
      style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
      maxLines = 2,
      overflow = TextOverflow.Ellipsis,
      textAlign = TextAlign.Center,
    )
  }
  if (!picks) {
    title()
    return
  }
  Row(
    Modifier.clip(RoundedCornerShape(12.dp)).clickable(onClick = openServers).padding(horizontal = 6.dp, vertical = 2.dp),
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(4.dp),
  ) {
    title()
    WatchIcon(R.drawable.ui_unfold_more, tint = palette?.label ?: WatchTones.Secondary, size = 16.dp)
  }
}

@Composable
private fun CountLine(count: Int, title: String, color: Color) {
  if (count <= 0) return
  val palette = LocalPalette.current
  Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
    Box(Modifier.size(8.dp).background(color, CircleShape))
    Text(
      count.toString(),
      color = palette?.label ?: Color.White,
      style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
    )
    Text(title, color = palette?.label ?: Color.White, style = MaterialTheme.typography.bodyMedium, maxLines = 1)
  }
}

private fun stacked(agents: List<WatchAgent>): List<WatchAgent> {
  val waiting = agents.filter { it.state == WatchAgentState.Waiting }
  val unread = agents.filter { it.state != WatchAgentState.Waiting && (it.unread ?: 0) > 0 }
  val rest = agents.filter { it.state != WatchAgentState.Waiting && (it.unread ?: 0) == 0 }
  return waiting + unread + rest
}

@Composable
private fun AvatarStack(agents: List<WatchAgent>, modifier: Modifier = Modifier) {
  val palette = LocalPalette.current
  Row(modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
    Row(horizontalArrangement = Arrangement.spacedBy((-12).dp)) {
      agents.take(STACK_SHOWN).forEach { AgentAvatar(it, 28.dp) }
    }
    if (agents.size > STACK_SHOWN) {
      Text(
        "+${agents.size - STACK_SHOWN}",
        style = MaterialTheme.typography.labelSmall,
        color = palette?.label ?: WatchTones.Secondary,
      )
    }
  }
}

@Composable
private fun SettingsPage() {
  val store = LocalStore.current
  val state = LocalWatchState.current
  val text = watchText
  WatchScreen { spec ->
    item { SectionHeader(spec, text(TextKey.SETTINGS_TITLE)) }
    item {
      SwitchButton(
        checked = state.themed,
        onCheckedChange = store::setThemed,
        modifier = listButtonModifier(spec),
        transformation = SurfaceTransformation(spec),
        label = { Text(text(TextKey.SETTINGS_THEME), maxLines = 2, overflow = TextOverflow.Ellipsis) },
      )
    }
    roundItem(spec) { Note(text(TextKey.SETTINGS_THEME_DETAIL), modifier = Modifier.padding(horizontal = 8.dp)) }
  }
}

@Composable
fun ServerPickerScreen(snapshot: WatchReadySnapshot, nav: NavHostController) {
  val store = LocalStore.current
  val state = LocalWatchState.current
  val text = watchText
  val chosen = snapshot.chosenServer(state.chosenServerId)
  val density = LocalDensity.current
  WatchScreen { spec ->
    item { SectionHeader(spec, text(TextKey.SERVERS)) }
    snapshot.servers.forEach { server ->
      item(key = server.id) {
        val tint = serverTint(server, snapshot.accent)
        val picture = serverPicture(server)
        val line =
          AgentCounts.of(
            snapshot.agents.filter { it.serverId == server.id },
            snapshot.channels.orEmpty().filter { it.serverId == server.id },
          ).line(text)
        val logoSide = with(density) { ServerRowLogoSide.toPx() }
        Button(
          onClick = {
            store.chooseServer(server.id)
            nav.popBackStack()
          },
          modifier =
            Modifier.fillMaxWidth()
              .transformedHeight(this, spec)
              .minimumVerticalContentPadding(ButtonDefaults.minimumVerticalListContentPadding)
              .clip(ButtonDefaults.shape)
              .serverRowBackdrop(server, tint, picture, logoSide),
          colors =
            ButtonDefaults.buttonColors(
              containerColor = Color.Transparent,
              contentColor = Color.White,
              secondaryContentColor = WatchTones.Secondary,
            ),
          transformation = SurfaceTransformation(spec),
          icon = { ServerBadge(server, tint) },
          secondaryLabel = line?.let { { Text(it, maxLines = 1, overflow = TextOverflow.Ellipsis) } },
          label = {
            Text(server.name, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (server.id == chosen?.id) WatchIcon(R.drawable.ui_check, tint = WatchTones.Blue, size = 18.dp)
          },
        )
      }
    }
  }
}
