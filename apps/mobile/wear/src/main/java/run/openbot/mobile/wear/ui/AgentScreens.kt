package run.openbot.mobile.wear.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnScope
import androidx.wear.compose.material3.AlertDialog
import androidx.wear.compose.material3.AlertDialogDefaults
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.EdgeButtonSize
import androidx.wear.compose.material3.IconButtonDefaults
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import kotlinx.coroutines.launch
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.core.WatchAgent
import run.openbot.mobile.wear.core.WatchAgentState
import run.openbot.mobile.wear.core.WatchApprovalWait
import run.openbot.mobile.wear.core.WatchPhoneReason
import run.openbot.mobile.wear.core.WatchText
import run.openbot.mobile.wear.core.WatchWait

fun Modifier.colorBackground(hex: String): Modifier =
  background(Brush.verticalGradient(listOf(WatchTones.hex(hex).copy(alpha = 0.55f), Color.Black)))

@Composable
fun ColorBackdrop(hex: String, content: @Composable () -> Unit) {
  Box(Modifier.fillMaxSize().background(Color.Black).colorBackground(hex)) { content() }
}

@Composable
fun act(home: Boolean = false, nav: NavHostController? = null, command: suspend () -> Boolean): () -> Unit {
  val scope = LocalActionScope.current
  return {
    scope.launch {
      val done = command()
      if (done && home) nav?.home()
    }
  }
}

@Composable
fun AgentPage(agent: WatchAgent, nav: NavHostController) {
  val store = LocalStore.current
  val state = LocalWatchState.current
  val text = watchText
  var confirmStop by rememberSaveable { mutableStateOf(false) }
  var messageFits by remember { mutableStateOf<Boolean?>(null) }
  val dictate = rememberDictateTo(ComposeTarget.Message(agent.key), nav)
  LaunchedEffect(agent.unread ?: 0) { if (agent.message == null) store.markRead(agent) }
  LaunchedEffect(agent.unread ?: 0, messageFits) { if (agent.message != null && messageFits == true) store.markRead(agent) }
  val messages = agent.wait == null
  val lines = rememberTextLines()
  ColorBackdrop(agent.color) {
    WatchScreen(
      edgeButton =
        if (messages) {
          {
            EdgeButton(
              onClick = dictate,
              buttonSize = EdgeButtonSize.Medium,
              enabled = state.canAct,
              colors = tintedColors(WatchTones.hex(agent.color)),
            ) {
              WatchIcon(R.drawable.ui_mic, size = 24.dp)
            }
          }
        } else {
          null
        },
    ) { spec ->
      if (state.showsConnectionNote) roundItem(spec) { ConnectionNote() }
      roundItem(spec) { AgentAvatar(agent, 44.dp) }
      roundItem(spec) {
        Text(
          agent.name,
          style = MaterialTheme.typography.titleMedium,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
          textAlign = TextAlign.Center,
        )
      }
      roundItem(spec) { StateCapsule(agent) }
      when (val wait = agent.wait) {
        is WatchWait.Approval -> approvalContent(spec, agent, wait.wait, nav, text, state.canAct)
        is WatchWait.Question -> questionContent(spec, agent, wait.wait, nav, fullText = null)
        is WatchWait.Phone -> phoneWaitContent(spec, lines, agent, wait.reason, wait.text, text, state.canAct)
        WatchWait.Unknown -> phoneWaitContent(spec, lines, agent, null, null, text, state.canAct)
        null ->
          if (agent.state == WatchAgentState.Idle) {
            idleContent(spec, agent, nav, text) { messageFits = it }
          } else {
            workingContent(spec, agent, text, state.canAct) { confirmStop = true }
          }
      }
    }
  }
  StopDialog(agent, confirmStop, nav) { confirmStop = false }
}

private fun TransformingLazyColumnScope.approvalContent(
  spec: TransformationSpec,
  agent: WatchAgent,
  wait: WatchApprovalWait,
  nav: NavHostController,
  text: WatchText,
  canAct: Boolean,
) {
  item(key = "body") {
    PreviewCard(spec, wait.body, lines = 3, onOpen = { nav.go(RouteKind.Detail, agent.key) }, monospaced = true)
  }
  if (!wait.whole) roundItem(spec) { Note(text(TextKey.APPROVAL_TOO_LONG), WatchTones.Orange) }
  if (wait.whole) {
    item(key = "allow") {
      val armed = rememberArmed(wait.requestId)
      val store = LocalStore.current
      ActionButton(
        spec,
        text(TextKey.ALLOW),
        R.drawable.ui_check,
        act { store.approve(agent, wait.requestId) },
        enabled = canAct && armed,
        colors = tintedColors(WatchTones.Green),
      )
    }
  } else {
    item(key = "phone") { OpenOnPhoneButton(spec, agent, canAct) }
  }
  item(key = "deny") {
    val store = LocalStore.current
    ActionButton(spec, text(TextKey.DENY), R.drawable.ui_close, act { store.deny(agent, wait.requestId) }, enabled = canAct)
  }
}

private fun TransformingLazyColumnScope.phoneWaitContent(
  spec: TransformationSpec,
  lines: TextLines,
  agent: WatchAgent,
  reason: WatchPhoneReason?,
  question: String?,
  text: WatchText,
  canAct: Boolean,
) {
  if (question != null) longText(spec, lines, "question", question)
  val note =
    when (reason) {
      WatchPhoneReason.Question ->
        if (question == null) text.optional(TextKey.QUESTION_ON_PHONE) else text.optional(TextKey.QUESTION_PRIVATE)
      WatchPhoneReason.Takeover -> text.optional(TextKey.TAKEOVER_ON_PHONE)
      WatchPhoneReason.Approval, null -> text.optional(TextKey.APPROVAL_ON_PHONE)
    }
  if (note != null) {
    roundItem(spec) { Note(note, if (question == null) Color.White else WatchTones.Secondary) }
  }
  item { OpenOnPhoneButton(spec, agent, canAct) }
}

private fun TransformingLazyColumnScope.workingContent(
  spec: TransformationSpec,
  agent: WatchAgent,
  text: WatchText,
  canAct: Boolean,
  onStop: () -> Unit,
) {
  agent.detail?.let { detail ->
    roundItem(spec) {
      Text(
        detail,
        style = MaterialTheme.typography.bodyMedium,
        maxLines = 3,
        overflow = TextOverflow.Ellipsis,
        textAlign = TextAlign.Center,
        modifier = Modifier.fillMaxWidth(),
      )
    }
  }
  agent.updated?.let { updated ->
    roundItem(spec) { Text(updated, style = MaterialTheme.typography.bodyExtraSmall, color = WatchTones.Secondary) }
  }
  if (agent.turnId != null) {
    item {
      ActionButton(
        spec,
        text(TextKey.STOP),
        R.drawable.ui_stop,
        onStop,
        enabled = canAct,
        colors = tonalColors(WatchTones.Red),
      )
    }
  }
}

private fun TransformingLazyColumnScope.idleContent(
  spec: TransformationSpec,
  agent: WatchAgent,
  nav: NavHostController,
  text: WatchText,
  onFits: (Boolean) -> Unit,
) {
  val message = agent.message
  if (message != null) {
    item(key = "message") {
      PreviewCard(spec, message, lines = 3, onOpen = { nav.go(RouteKind.Detail, agent.key) }, onFits = onFits)
    }
  } else {
    roundItem(spec) { Note(text(TextKey.REPLY_NONE)) }
  }
  if (agent.reply != null) {
    item {
      ActionButton(spec, text(TextKey.LISTEN), R.drawable.ui_volume_up, { nav.go(RouteKind.Listen, agent.key) })
    }
  }
}

@Composable
private fun TransformingLazyColumnItemScope.OpenOnPhoneButton(
  spec: TransformationSpec,
  agent: WatchAgent,
  canAct: Boolean,
) {
  val store = LocalStore.current
  ActionButton(
    spec,
    watchText(TextKey.OPEN_ON_PHONE),
    R.drawable.ui_smartphone,
    act { store.openOnPhone(agent) },
    enabled = canAct,
  )
}

@Composable
private fun StopDialog(agent: WatchAgent, visible: Boolean, nav: NavHostController, onDismiss: () -> Unit) {
  val store = LocalStore.current
  val text = watchText
  val turnId = agent.turnId
  val stop =
    act(home = true, nav = nav) {
      if (turnId == null) false else store.stopTurn(agent, turnId)
    }
  AlertDialog(
    visible = visible && turnId != null,
    onDismissRequest = onDismiss,
    icon = { AgentAvatar(agent, 36.dp) },
    title = { Text(text(TextKey.STOP_TITLE, mapOf("name" to agent.name)), textAlign = TextAlign.Center) },
    text = { Text(text(TextKey.STOP_DETAIL), textAlign = TextAlign.Center) },
    confirmButton = {
      AlertDialogDefaults.ConfirmButton(
        onClick = {
          onDismiss()
          stop()
        },
        colors = IconButtonDefaults.filledIconButtonColors(
          containerColor = WatchTones.Red,
          contentColor = Color.White,
        ),
      ) {
        WatchIcon(R.drawable.ui_stop, size = 24.dp)
      }
    },
    dismissButton = { AlertDialogDefaults.DismissButton(onClick = onDismiss) },
  )
}

@Composable
fun AgentDetailScreen(agent: WatchAgent, nav: NavHostController) {
  val store = LocalStore.current
  val state = LocalWatchState.current
  val text = watchText
  val wait = agent.wait
  if (wait !is WatchWait.Approval && wait !is WatchWait.Question) {
    LaunchedEffect(agent.unread ?: 0) { store.markRead(agent) }
  }
  val lines = rememberTextLines()
  ColorBackdrop(agent.color) {
    WatchScreen { spec ->
      when (wait) {
        is WatchWait.Approval -> approvalDetail(spec, lines, agent, wait.wait, nav, text, state.canAct)
        is WatchWait.Question -> {
          roundItem(spec) { DetailTitle(agent.name) }
          questionContent(spec, agent, wait.wait, nav, fullText = lines)
        }
        else -> {
          roundItem(spec) { DetailTitle(agent.name) }
          roundItem(spec) { AgentAvatar(agent, 36.dp) }
          roundItem(spec) { StateCapsule(agent) }
          agent.message?.let { message -> longText(spec, lines, "message", message) }
        }
      }
    }
  }
}

@Composable
fun DetailTitle(title: String) {
  Text(
    title,
    style = MaterialTheme.typography.titleSmall,
    maxLines = 1,
    overflow = TextOverflow.Ellipsis,
    textAlign = TextAlign.Center,
    modifier = Modifier.padding(horizontal = 12.dp),
  )
}

private fun TransformingLazyColumnScope.approvalDetail(
  spec: TransformationSpec,
  lines: TextLines,
  agent: WatchAgent,
  wait: WatchApprovalWait,
  nav: NavHostController,
  text: WatchText,
  canAct: Boolean,
) {
  roundItem(spec) {
    Row(
      Modifier.fillMaxWidth().padding(horizontal = 12.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
    ) {
      AgentAvatar(agent, 24.dp)
      Column {
        Text(
          wait.title,
          style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
          maxLines = 2,
          overflow = TextOverflow.Ellipsis,
        )
        Text(agent.server, style = MaterialTheme.typography.bodyExtraSmall, color = WatchTones.Secondary, maxLines = 1)
      }
    }
  }
  longText(spec, lines, "body", wait.body, LongTextKind.Code)
  wait.location?.takeIf { it.isNotEmpty() }?.let { location ->
    roundItem(spec) {
      Text(
        text(TextKey.APPROVAL_WHERE, mapOf("path" to location)),
        style = MaterialTheme.typography.bodyExtraSmall.copy(fontFamily = FontFamily.Monospace),
        color = WatchTones.Secondary,
        modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp),
      )
    }
  }
  wait.why?.takeIf { it.isNotEmpty() }?.let { why -> longText(spec, lines, "why", why, LongTextKind.Small) }
  if (wait.whole) {
    item(key = "allow") {
      val store = LocalStore.current
      val armed = rememberArmed(wait.requestId)
      ActionButton(
        spec,
        text(TextKey.ALLOW),
        R.drawable.ui_check,
        act(home = true, nav = nav) { store.approve(agent, wait.requestId) },
        enabled = canAct && armed,
        colors = tintedColors(WatchTones.Green),
      )
    }
  } else {
    roundItem(spec) {
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        WatchIcon(R.drawable.ui_smartphone, tint = WatchTones.Orange, size = 14.dp)
        Text(text(TextKey.APPROVAL_TOO_LONG), style = MaterialTheme.typography.bodyExtraSmall, color = WatchTones.Orange)
      }
    }
    item { OpenOnPhoneButton(spec, agent, canAct) }
  }
  item(key = "deny") {
    val store = LocalStore.current
    ActionButton(
      spec,
      text(TextKey.DENY),
      R.drawable.ui_close,
      act(home = true, nav = nav) { store.deny(agent, wait.requestId) },
      enabled = canAct,
    )
  }
}
