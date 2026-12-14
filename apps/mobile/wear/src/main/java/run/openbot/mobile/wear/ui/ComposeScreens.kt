package run.openbot.mobile.wear.ui

import android.app.RemoteInput
import android.content.ActivityNotFoundException
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.EdgeButtonSize
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import androidx.wear.input.RemoteInputIntentHelper
import androidx.wear.input.wearableExtender
import kotlinx.coroutines.launch
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.data.WatchStore

private const val DICTATION_KEY = "openbot.watch.dictation"

@Composable
fun rememberDictation(onText: (String) -> Unit): () -> Unit {
  val label = watchText(TextKey.DICTATE)
  val receive by rememberUpdatedState(onText)
  val launcher =
    rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
      val data = result.data ?: return@rememberLauncherForActivityResult
      val value = RemoteInput.getResultsFromIntent(data)?.getCharSequence(DICTATION_KEY)?.toString()?.trim()
      if (!value.isNullOrEmpty()) receive(value)
    }
  return remember(label, launcher) {
    {
      val input =
        RemoteInput.Builder(DICTATION_KEY)
          .setLabel(label)
          .wearableExtender {
            setEmojisAllowed(true)
          }
          .build()
      val intent = RemoteInputIntentHelper.createActionRemoteInputIntent()
      RemoteInputIntentHelper.putRemoteInputsExtra(intent, listOf(input))
      try {
        launcher.launch(intent)
      } catch (_: ActivityNotFoundException) {
        Unit
      }
    }
  }
}

@Composable
fun rememberDictateTo(target: ComposeTarget, nav: NavHostController): () -> Unit =
  rememberDictation { value -> nav.navigate(Routes.review(target, value)) }

@Composable
fun ReviewScreen(recipient: Recipient, target: ComposeTarget, initial: String, nav: NavHostController) {
  val store = LocalStore.current
  val state = LocalWatchState.current
  val text = watchText
  val scope = LocalActionScope.current
  var draft by rememberSaveable { mutableStateOf(initial) }
  var messageId by rememberSaveable { mutableStateOf(WatchStore.newMessageId()) }
  val lines = rememberTextLines()
  val again =
    rememberDictation { value ->
      if (value != draft) {
        draft = value
        messageId = WatchStore.newMessageId()
      }
    }
  val tint = WatchTones.hex(recipient.color)
  val subtitle =
    when (target) {
      is ComposeTarget.Answer -> "${text(TextKey.ANSWER)} · ${recipient.server}"
      else -> "${text(TextKey.NEW_MESSAGE)} · ${recipient.server}"
    }
  val send: () -> Unit = {
    scope.launch {
      val done =
        when (target) {
          is ComposeTarget.Message ->
            state.agent(target.key)?.let { store.send(it, draft, messageId) } ?: false
          is ComposeTarget.Channel ->
            state.channel(target.key)?.let { store.sendChannel(it, draft, messageId) } ?: false
          is ComposeTarget.Answer ->
            state.agent(target.key)?.let {
              store.answer(it, target.requestId, mapOf(target.questionId to listOf(draft)))
            } ?: false
        }
      if (done) nav.home()
    }
  }
  WatchScreen(
    edgeButton = {
      EdgeButton(
        onClick = send,
        buttonSize = EdgeButtonSize.Medium,
        enabled = state.canAct,
        colors = tintedColors(tint),
      ) {
        WatchIcon(R.drawable.ui_check, size = 24.dp)
      }
    },
  ) { spec ->
    roundItem(spec) {
      Text(
        text(TextKey.REVIEW),
        style = MaterialTheme.typography.titleSmall,
        color = WatchTones.Secondary,
        modifier = Modifier.padding(bottom = 2.dp),
      )
    }
    roundItem(spec) {
      Row(
        Modifier.fillMaxWidth().padding(horizontal = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
      ) {
        RecipientAvatar(recipient, 22.dp)
        Column {
          Text(
            recipient.name,
            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
          )
          Text(
            subtitle,
            style = MaterialTheme.typography.bodyExtraSmall,
            color = WatchTones.Secondary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
          )
        }
      }
    }
    longText(spec, lines, "draft", draft)
    item { ActionButton(spec, text(TextKey.AGAIN), R.drawable.ui_mic, again) }
  }
}
