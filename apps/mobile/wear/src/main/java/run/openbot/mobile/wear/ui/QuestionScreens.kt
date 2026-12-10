package run.openbot.mobile.wear.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnScope
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.CheckboxButton
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.EdgeButtonSize
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.SurfaceTransformation
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.core.WatchAgent
import run.openbot.mobile.wear.core.WatchQuestion
import run.openbot.mobile.wear.core.WatchQuestionWait
import run.openbot.mobile.wear.core.WatchWait

val WatchQuestionWait.single: WatchQuestion?
  get() = questions.singleOrNull()?.takeIf { !it.multiSelect }

@Composable
fun QuestionHeading(wait: WatchQuestionWait, index: Int) {
  val text = watchText
  val question = wait.questions[index]
  Column(
    Modifier.fillMaxWidth().padding(horizontal = 8.dp),
    verticalArrangement = Arrangement.spacedBy(2.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    if (wait.questions.size > 1) {
      Text(
        text(TextKey.POSITION, mapOf("current" to (index + 1).toString(), "total" to wait.questions.size.toString())),
        style = MaterialTheme.typography.bodyExtraSmall,
        color = WatchTones.Secondary,
      )
    }
    if (question.header.isNotEmpty() && question.header != question.question) {
      Text(
        question.header,
        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
        textAlign = TextAlign.Center,
      )
    }
  }
}

fun TransformingLazyColumnScope.questionContent(
  spec: TransformationSpec,
  agent: WatchAgent,
  wait: WatchQuestionWait,
  nav: NavHostController,
  fullText: TextLines?,
) {
  val first = wait.questions.firstOrNull() ?: return
  item { QuestionHeading(wait, 0) }
  if (fullText != null) {
    longText(spec, fullText, "question", first.question)
  } else {
    item(key = "question") {
      PreviewCard(spec, first.question, lines = 4, onOpen = { nav.go(RouteKind.Detail, agent.key) })
    }
  }
  val single = wait.single
  if (single != null) {
    items(single.options.size, key = { "option-$it" }) { index ->
      val option = single.options[index]
      val store = LocalStore.current
      val armed = rememberArmed(wait.requestId)
      val canAct = LocalWatchState.current.canAct
      Button(
        onClick = act { store.answer(agent, wait.requestId, mapOf(single.id to listOf(option))) },
        modifier = Modifier.fillMaxWidth().transformedHeight(this, spec),
        enabled = canAct && armed,
        colors = tonalColors(),
        transformation = SurfaceTransformation(spec),
      ) {
        Text(
          option,
          style = MaterialTheme.typography.labelMedium,
          maxLines = 2,
          overflow = TextOverflow.Ellipsis,
          textAlign = TextAlign.Center,
          modifier = Modifier.fillMaxWidth(),
        )
      }
    }
    item(key = "dictate") {
      val dictate = rememberDictateTo(ComposeTarget.Answer(agent.key, wait.requestId, single.id), nav)
      ActionButton(spec, watchText(TextKey.DICTATE), R.drawable.ui_mic, dictate, enabled = LocalWatchState.current.canAct)
    }
  } else {
    item(key = "answer") {
      ActionButton(
        spec,
        watchText(TextKey.ANSWER),
        R.drawable.ui_list,
        { nav.go(RouteKind.Questions, agent.key) },
        enabled = LocalWatchState.current.canAct,
      )
    }
  }
  if (fullText != null) {
    item(key = "phone") {
      val store = LocalStore.current
      ActionButton(
        spec,
        watchText(TextKey.OPEN_ON_PHONE),
        R.drawable.ui_smartphone,
        act { store.openOnPhone(agent) },
        enabled = LocalWatchState.current.canAct,
      )
    }
  }
}

@Composable
fun QuestionFlowScreen(agent: WatchAgent, nav: NavHostController) {
  val wait = (agent.wait as? WatchWait.Question)?.wait
  if (wait == null || wait.questions.isEmpty()) {
    MissingScreen(R.drawable.ui_help)
    return
  }
  var index by remember(wait.requestId) { mutableIntStateOf(0) }
  var answers by remember(wait.requestId) { mutableStateOf(mapOf<String, List<String>>()) }
  var checked by remember(wait.requestId) { mutableStateOf(setOf<String>()) }
  val record: (WatchQuestion, List<String>) -> Unit = { question, values ->
    answers = answers + (question.id to values)
    checked = emptySet()
    index += 1
  }
  if (index < wait.questions.size) {
    QuestionStep(agent, wait, index, checked, { checked = it }, record)
  } else {
    QuestionSummary(agent, wait, answers, nav) {
      index = 0
      answers = emptyMap()
      checked = emptySet()
    }
  }
}

@Composable
private fun QuestionStep(
  agent: WatchAgent,
  wait: WatchQuestionWait,
  index: Int,
  checked: Set<String>,
  onChecked: (Set<String>) -> Unit,
  record: (WatchQuestion, List<String>) -> Unit,
) {
  val question = wait.questions[index]
  val text = watchText
  val canAct = LocalWatchState.current.canAct
  val dictate = rememberDictation { value -> record(question, listOf(value)) }
  ColorBackdrop(agent.color) {
    WatchScreen(
      edgeButton =
        if (question.multiSelect) {
          {
            EdgeButton(
              onClick = { record(question, question.options.filter { it in checked }) },
              buttonSize = EdgeButtonSize.Small,
              enabled = canAct && checked.isNotEmpty(),
            ) {
              Text(text(TextKey.NEXT), maxLines = 1)
            }
          }
        } else {
          null
        },
    ) { spec ->
      item { DetailTitle(agent.name) }
      item { QuestionHeading(wait, index) }
      item {
        Text(
          question.question,
          style = MaterialTheme.typography.bodyMedium,
          textAlign = TextAlign.Center,
          modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp),
        )
      }
      items(question.options.size, key = { "option-$index-$it" }) { position ->
        val option = question.options[position]
        val armed = rememberArmed("${wait.requestId}/${question.id}")
        if (question.multiSelect) {
          CheckboxButton(
            checked = option in checked,
            onCheckedChange = { on -> onChecked(if (on) checked + option else checked - option) },
            modifier = Modifier.fillMaxWidth().transformedHeight(this, spec),
            enabled = canAct && armed,
            transformation = SurfaceTransformation(spec),
            label = { Text(option, maxLines = 3, overflow = TextOverflow.Ellipsis) },
          )
        } else {
          Button(
            onClick = { record(question, listOf(option)) },
            modifier = Modifier.fillMaxWidth().transformedHeight(this, spec),
            enabled = canAct && armed,
            colors = tonalColors(),
            transformation = SurfaceTransformation(spec),
            label = { Text(option, maxLines = 3, overflow = TextOverflow.Ellipsis) },
          )
        }
      }
      item { ActionButton(spec, text(TextKey.DICTATE), R.drawable.ui_mic, dictate, enabled = canAct) }
    }
  }
}

@Composable
private fun QuestionSummary(
  agent: WatchAgent,
  wait: WatchQuestionWait,
  answers: Map<String, List<String>>,
  nav: NavHostController,
  again: () -> Unit,
) {
  val store = LocalStore.current
  val state = LocalWatchState.current
  val text = watchText
  val send = act(home = true, nav = nav) { store.answer(agent, wait.requestId, answers) }
  ColorBackdrop(agent.color) {
    WatchScreen(
      edgeButton = {
        EdgeButton(
          onClick = send,
          buttonSize = EdgeButtonSize.Medium,
          enabled = state.canAct,
          colors = tintedColors(WatchTones.hex(agent.color)),
        ) {
          Text(text(TextKey.SEND), maxLines = 1)
        }
      },
    ) { spec ->
      item { DetailTitle(agent.name) }
      items(wait.questions.size, key = { "answer-$it" }) { position ->
        val question = wait.questions[position]
        Column(
          Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 2.dp),
          verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
          Text(
            question.header.ifEmpty { question.question },
            style = MaterialTheme.typography.bodyExtraSmall,
            color = WatchTones.Secondary,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
          )
          Text(answers[question.id].orEmpty().joinToString(", "), style = MaterialTheme.typography.bodyMedium)
        }
      }
      item { ActionButton(spec, text(TextKey.AGAIN), R.drawable.ui_replay, again) }
    }
  }
}
