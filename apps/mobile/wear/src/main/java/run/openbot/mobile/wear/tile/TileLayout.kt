package run.openbot.mobile.wear.tile

import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.util.LruCache
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders
import androidx.wear.protolayout.DimensionBuilders
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.layout.basicImage
import androidx.wear.protolayout.layout.box
import androidx.wear.protolayout.layout.column
import androidx.wear.protolayout.layout.row
import androidx.wear.protolayout.material3.ButtonColors
import androidx.wear.protolayout.material3.MaterialScope
import androidx.wear.protolayout.material3.Typography
import androidx.wear.protolayout.material3.compactButton
import androidx.wear.protolayout.material3.icon
import androidx.wear.protolayout.material3.text
import androidx.wear.protolayout.modifiers.LayoutModifier
import androidx.wear.protolayout.modifiers.background
import androidx.wear.protolayout.modifiers.clickable
import androidx.wear.protolayout.modifiers.clip
import androidx.wear.protolayout.modifiers.contentDescription
import androidx.wear.protolayout.modifiers.padding
import androidx.wear.protolayout.types.LayoutColor
import androidx.wear.protolayout.types.LayoutString
import run.openbot.mobile.wear.MainActivity
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.art.AgentArt
import run.openbot.mobile.wear.art.BuddyArt
import run.openbot.mobile.wear.art.BuddyBadge
import run.openbot.mobile.wear.art.BuddyMood
import run.openbot.mobile.wear.core.AgentKey
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.core.WatchColors
import run.openbot.mobile.wear.data.ComplicationAgent
import run.openbot.mobile.wear.surface.WearSurfaces

class TileLayout(private val context: Context, private val scope: MaterialScope, private val content: TileContent) {
  private val screen = content.screen
  private val width = screen.widthDp
  private val height = screen.heightDp
  private val density = scope.deviceConfiguration.screenDensity
  private val images = mutableListOf<String>()

  val imageIds: List<String> get() = images

  fun outcome(outcome: TileOutcome): LayoutElementBuilders.LayoutElement {
    val agent = content.agent?.takeIf { it.key == outcome.agent }
    val mark =
      if (outcome.success) {
        scope.icon(androidIcon(R.drawable.ui_check), "ui_check", DimensionBuilders.dp(OUTCOME_ICON_DP), DimensionBuilders.dp(OUTCOME_ICON_DP), LayoutColor(GREEN))
      } else {
        buddy(BuddyMood.Alert, null, OUTCOME_FACE_RATIO * width)
      }
    val body =
      column(
        mark,
        gap(GAP_DP),
        scope.text(
          LayoutString(outcome.text),
          typography = if (outcome.success) Typography.TITLE_MEDIUM else Typography.BODY_SMALL,
          color = LayoutColor(if (outcome.success) Color.WHITE else WatchColors.ORANGE),
          maxLines = OUTCOME_LINES,
        ),
        width = DimensionBuilders.dp(width * WIDE_RATIO),
      )
    return screenBox(background(agent?.color), centered(body), modifier = open(agent?.key, OPEN_ID))
  }

  fun pending(click: TileClick.Decide): LayoutElementBuilders.LayoutElement {
    val agent = content.agent
    val body =
      column(
        buddy(BuddyMood.Busy, null, PENDING_FACE_RATIO * width),
        gap(GAP_DP),
        scope.text(LayoutString(content.text(if (click.allow) TextKey.ALLOW else TextKey.DENY)), typography = Typography.TITLE_SMALL, color = LayoutColor(Color.WHITE), maxLines = 1),
        agent?.let { scope.text(LayoutString(it.name), typography = Typography.BODY_SMALL, color = LayoutColor(SECONDARY), maxLines = 1) } ?: gap(0f),
        width = DimensionBuilders.dp(width * WIDE_RATIO),
      )
    return screenBox(background(agent?.color), centered(body))
  }

  fun buddy(): LayoutElementBuilders.LayoutElement {
    val label = content.label
    val body =
      column(
        buddy(content.mood, content.badge, BUDDY_FACE_RATIO * width),
        gap(GAP_DP),
        scope.text(LayoutString(TileContent.BRAND), typography = Typography.TITLE_MEDIUM, color = LayoutColor(Color.WHITE), maxLines = 1),
        label?.let { scope.text(LayoutString(it), typography = Typography.BODY_SMALL, color = LayoutColor(SECONDARY), maxLines = 2) } ?: gap(0f),
        width = DimensionBuilders.dp(width * WIDE_RATIO),
      )
    val layers = mutableListOf(background(null), centered(body))
    chip()?.let(layers::add)
    return screenBox(*layers.toTypedArray(), modifier = open(content.data.featuredAgent, OPEN_ID))
  }

  fun card(agent: ComplicationAgent): LayoutElementBuilders.LayoutElement {
    val side = width * PEEK_RATIO
    val visible = PEEK_VISIBLE
    val peekWidth = side * (visible + PEEK_MARGIN)
    val start = width * START_RATIO
    val columnWidth = width - start - peekWidth
    val lines =
      mutableListOf(
        nameRow(agent, columnWidth),
        statusLine(agent),
      )
    agent.line?.let { lines += scope.text(LayoutString(it), typography = Typography.BODY_SMALL, color = LayoutColor(SECONDARY), maxLines = 2, alignment = START) }
    val textColumn =
      column(
        *lines.toTypedArray(),
        width = DimensionBuilders.dp(columnWidth),
        horizontalAlignment = LayoutElementBuilders.HORIZONTAL_ALIGN_START,
      )
    val peekId = "peek_${AgentArt.fingerprint(agent)}_${px(side)}"
    val peek = image(peekId, peekWidth, side * (1 + PEEK_MARGIN * 2)) { AgentArt.peek(agent, px(side), visible) }
    val layers =
      mutableListOf(
        background(agent.color),
        aligned(peek, LayoutElementBuilders.HORIZONTAL_ALIGN_END, LayoutElementBuilders.VERTICAL_ALIGN_CENTER),
        aligned(
          box(textColumn, modifier = LayoutModifier.padding(start, 0f, 0f, 0f, true)),
          LayoutElementBuilders.HORIZONTAL_ALIGN_START,
          LayoutElementBuilders.VERTICAL_ALIGN_CENTER,
        ),
      )
    chip(agent.color)?.let(layers::add)
    layers += footer(agent)
    return screenBox(*layers.toTypedArray(), modifier = open(agent.key, OPEN_ID))
  }

  fun approval(agent: ComplicationAgent, approval: TileApproval, armed: Boolean): LayoutElementBuilders.LayoutElement {
    val wait = approval.wait
    val textWidth = TileApprovalGeometry.textWidth(screen)
    val avatarId = "avatar_${AgentArt.fingerprint(agent)}_${px(TileApprovalGeometry.HEADER_DP)}"
    val header =
      row(
        image(avatarId, TileApprovalGeometry.HEADER_DP, TileApprovalGeometry.HEADER_DP) { AgentArt.picture(agent, px(TileApprovalGeometry.HEADER_DP)) },
        gap(HEADER_SPACE_DP, horizontal = true),
        scope.text(LayoutString(agent.name), typography = Typography.LABEL_SMALL, color = LayoutColor(WatchColors.ORANGE), maxLines = 1, scalable = false),
        width = DimensionBuilders.wrap(),
        height = DimensionBuilders.dp(TileApprovalGeometry.HEADER_DP),
      )
    val full = approval.canAllow
    val items =
      mutableListOf(
        gap(TileApprovalGeometry.HEADER_GAP_DP),
        scope.text(
          LayoutString(wait.title.orEmpty()),
          typography = Typography.TITLE_SMALL,
          color = LayoutColor(Color.WHITE),
          maxLines = if (full) FULL_LINES else TileApprovalGeometry.TITLE_LINES,
          settings = listOf(LayoutElementBuilders.FontSetting.weight(BOLD)),
        ),
        gap(TileApprovalGeometry.TEXT_GAP_DP),
      )
    wait.body?.takeIf { it.isNotEmpty() }?.let {
      items += scope.text(LayoutString(it), typography = Typography.BODY_SMALL, color = LayoutColor(BODY), maxLines = if (full) FULL_LINES else CUT_BODY_LINES)
    }
    approval.where?.let {
      items += scope.text(LayoutString(it), typography = Typography.BODY_EXTRA_SMALL, color = LayoutColor(SECONDARY), maxLines = if (full) FULL_LINES else 1)
    }
    val middle =
      column(
        box(header, width = DimensionBuilders.dp(width * TileApprovalGeometry.HEADER_WIDTH_RATIO)),
        *items.toTypedArray(),
        width = DimensionBuilders.dp(textWidth),
      )
    val buttons = decisionButtons(agent, approval, armed)
    val stack =
      column(
        gap(height * TileApprovalGeometry.TOP_RATIO),
        middle,
        LayoutElementBuilders.Spacer.Builder().setHeight(DimensionBuilders.weight(1f)).build(),
        buttons,
        gap(height * TileApprovalGeometry.BOTTOM_RATIO),
        width = DimensionBuilders.expand(),
        height = DimensionBuilders.expand(),
      )
    return screenBox(background(agent.color), stack, modifier = open(agent.key, OPEN_ID))
  }

  private fun decisionButtons(agent: ComplicationAgent, approval: TileApproval, armed: Boolean): LayoutElementBuilders.LayoutElement {
    val rowWidth = width * TileApprovalGeometry.BUTTONS_WIDTH_RATIO
    val buttonWidth = (rowWidth - BUTTON_SPACE_DP) / 2
    val deny = TileClick.Decide(allow = false, agent = agent.key, requestId = approval.wait.requestId, at = System.currentTimeMillis())
    val denyLabel = content.text(TextKey.DENY)
    val second: LayoutElementBuilders.LayoutElement =
      if (approval.canAllow) {
        val allowLabel = content.text(TextKey.ALLOW)
        val allow = TileClick.Decide(allow = true, agent = agent.key, requestId = approval.wait.requestId, at = System.currentTimeMillis())
        val showsText = fits(denyLabel, buttonWidth) && fits(allowLabel, buttonWidth)
        if (armed) {
          decisionButton(allowLabel, R.drawable.ui_check, "ui_check", showsText, buttonWidth, load(allow.id), ButtonColors(LayoutColor(GREEN), LayoutColor(Color.BLACK), LayoutColor(Color.BLACK), LayoutColor(Color.BLACK)))
        } else {
          decisionButton(allowLabel, R.drawable.ui_check, "ui_check", showsText, buttonWidth, ModifiersBuilders.Clickable.Builder().build(), ButtonColors(LayoutColor(GREEN_DIM), LayoutColor(SECONDARY), LayoutColor(SECONDARY), LayoutColor(SECONDARY)))
        }
      } else {
        val review = content.text(TextKey.REVIEW)
        decisionButton(review, R.drawable.ui_arrow_forward, "ui_arrow_forward", fits(review, buttonWidth), buttonWidth, open(agent.key, REVIEW_ID), tonal())
      }
    val showsDenyText = fits(denyLabel, buttonWidth) && (!approval.canAllow || fits(content.text(TextKey.ALLOW), buttonWidth))
    val first = decisionButton(denyLabel, R.drawable.ui_close, "ui_close", showsDenyText, buttonWidth, load(deny.id), tonal())
    return row(first, gap(BUTTON_SPACE_DP, horizontal = true), second, width = DimensionBuilders.dp(rowWidth))
  }

  private fun decisionButton(
    label: String,
    icon: Int,
    iconId: String,
    showsText: Boolean,
    buttonWidth: Float,
    onClick: ModifiersBuilders.Clickable,
    colors: ButtonColors,
  ): LayoutElementBuilders.LayoutElement =
    scope.compactButton(
      onClick = onClick,
      modifier = LayoutModifier.contentDescription(label),
      labelContent = if (showsText) ({ scope.text(LayoutString(label), maxLines = 1) }) else null,
      iconContent = if (showsText) null else ({ scope.icon(androidIcon(icon), iconId) }),
      width = DimensionBuilders.dp(buttonWidth),
      colors = colors,
    )

  private fun footer(agent: ComplicationAgent): LayoutElementBuilders.LayoutElement {
    if (content.asksQuestion) {
      val answer = content.text(TextKey.ANSWER)
      val buttonWidth = width * QUESTION_BUTTON_RATIO
      val button =
        scope.compactButton(
          onClick = open(agent.key, ANSWER_ID),
          modifier = LayoutModifier.contentDescription(answer),
          labelContent = { scope.text(LayoutString(answer), maxLines = 1) },
          iconContent = { scope.icon(androidIcon(R.drawable.ui_arrow_forward), "ui_arrow_forward") },
          width = DimensionBuilders.dp(buttonWidth),
          colors = ButtonColors(LayoutColor(WatchColors.ORANGE), LayoutColor(Color.BLACK), LayoutColor(Color.BLACK), LayoutColor(Color.BLACK)),
        )
      return bottom(button)
    }
    val label = content.label ?: return gap(0f)
    val face = buddy(content.mood, null, FOOTER_FACE_DP, details = false)
    val line =
      row(
        face,
        gap(HEADER_SPACE_DP, horizontal = true),
        scope.text(LayoutString(label), typography = Typography.BODY_EXTRA_SMALL, color = LayoutColor(SECONDARY), maxLines = 1),
        modifier = LayoutModifier.clickable(open(null, APP_ID)),
      )
    return bottom(box(line, width = DimensionBuilders.dp(width * FOOTER_RATIO)))
  }

  private fun bottom(element: LayoutElementBuilders.LayoutElement): LayoutElementBuilders.LayoutElement =
    aligned(
      box(element, modifier = LayoutModifier.padding(0f, 0f, 0f, height * FOOTER_BOTTOM_RATIO, true)),
      LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER,
      LayoutElementBuilders.VERTICAL_ALIGN_BOTTOM,
    )

  private fun nameRow(agent: ComplicationAgent, columnWidth: Float): LayoutElementBuilders.LayoutElement {
    val pills = mutableListOf<LayoutElementBuilders.LayoutElement>()
    var pillsWidth = 0f
    for ((count, color) in listOf(content.data.moreWaiting to WatchColors.ORANGE, content.data.moreUnread to WatchColors.BLUE)) {
      val value = count ?: 0
      if (value <= 0) continue
      val label = if (value > MORE_LIMIT) "+$MORE_LIMIT" else "+$value"
      pills += gap(PILL_SPACE_DP, horizontal = true)
      pills += pill(label, color)
      pillsWidth += PILL_SPACE_DP + TileApprovalFit.width(label, PILL_STYLE, 1f) + PILL_PADDING_DP * 2 + PILL_SLACK_DP
    }
    val nameWidth = TileApprovalFit.width(agent.name, NAME_STYLE, screen.fontScale) + NAME_SLACK_DP
    val shown = minOf(nameWidth, columnWidth - pillsWidth).coerceAtLeast(0f)
    val name =
      box(
        scope.text(LayoutString(agent.name), typography = Typography.TITLE_MEDIUM, color = LayoutColor(WatchColors.stateTint(agent.color)), maxLines = 1, alignment = START),
        width = DimensionBuilders.dp(shown),
        horizontalAlignment = LayoutElementBuilders.HORIZONTAL_ALIGN_START,
      )
    return row(name, *pills.toTypedArray(), verticalAlignment = LayoutElementBuilders.VERTICAL_ALIGN_CENTER)
  }

  private fun pill(label: String, color: Int): LayoutElementBuilders.LayoutElement =
    box(
      scope.text(
        LayoutString(label),
        typography = Typography.BODY_EXTRA_SMALL,
        color = LayoutColor(if (color == WatchColors.ORANGE) Color.BLACK else Color.WHITE),
        maxLines = 1,
        scalable = false,
        settings = listOf(LayoutElementBuilders.FontSetting.weight(BOLD)),
      ),
      modifier = LayoutModifier.background(LayoutColor(color)).clip(PILL_CORNER_DP).padding(PILL_PADDING_DP, 1f, PILL_PADDING_DP, 1f, true),
    )

  private fun statusLine(agent: ComplicationAgent): LayoutElementBuilders.LayoutElement {
    val statusColor =
      when {
        agent.isWaiting -> WatchColors.ORANGE
        agent.isWorking -> WORKING
        agent.isUnread -> WORKING
        else -> SECONDARY
      }
    val spans = LayoutElementBuilders.Spannable.Builder().addSpan(span(agent.status, statusColor))
    content.data.server?.let { spans.addSpan(span(" · $it", SECONDARY)) }
    return spans
      .setMaxLines(1)
      .setOverflow(LayoutElementBuilders.TEXT_OVERFLOW_ELLIPSIZE)
      .setMultilineAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_START)
      .build()
  }

  private fun span(value: String, color: Int): LayoutElementBuilders.SpanText =
    LayoutElementBuilders.SpanText.Builder()
      .setText(value)
      .setFontStyle(
        LayoutElementBuilders.FontStyle.Builder()
          .setSize(DimensionBuilders.sp(STATUS_SP))
          .setWeight(LayoutElementBuilders.FONT_WEIGHT_BOLD)
          .setColor(ColorBuilders.argb(color))
          .build(),
      )
      .build()

  private fun chip(tint: String? = null): LayoutElementBuilders.LayoutElement? {
    val chip = content.chip ?: return null
    val background = WatchColors.parse(tint) ?: CHIP
    val click = TileClick.Server(chip.next.id, System.currentTimeMillis())
    val label =
      box(
        scope.text(LayoutString(chip.name), typography = Typography.BODY_EXTRA_SMALL, color = LayoutColor(Color.WHITE), maxLines = 1, scalable = false),
        modifier =
          LayoutModifier.background(LayoutColor(background))
            .clip(CHIP_CORNER_DP)
            .padding(CHIP_PADDING_DP, 2f, CHIP_PADDING_DP, 2f, true)
            .clickable(load(click.id))
            .contentDescription(chip.name),
      )
    return aligned(
      box(box(label, width = DimensionBuilders.dp(width * CHIP_RATIO)), modifier = LayoutModifier.padding(0f, height * CHIP_TOP_RATIO, 0f, 0f, true)),
      LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER,
      LayoutElementBuilders.VERTICAL_ALIGN_TOP,
    )
  }

  private fun buddy(mood: BuddyMood, badge: BuddyBadge?, side: Float, details: Boolean = true): LayoutElementBuilders.LayoutElement {
    val id = "buddy_${mood.name}_${badge?.label.orEmpty()}_${badge?.color ?: 0}_${details}_${px(side)}"
    return image(id, side, side) { BuddyArt.face(mood, px(side), badge, details) }
  }

  private fun background(color: String?): LayoutElementBuilders.LayoutElement {
    val id = "bg_${WatchColors.parse(color)?.let(Integer::toHexString) ?: "buddy"}"
    return image(id, width, height, DimensionBuilders.expand(), DimensionBuilders.expand()) { AgentArt.cardBackground(color, BACKGROUND_WIDTH_PX, BACKGROUND_HEIGHT_PX) }
  }

  private fun image(
    id: String,
    widthDp: Float,
    heightDp: Float,
    widthDimension: DimensionBuilders.ImageDimension = DimensionBuilders.dp(widthDp),
    heightDimension: DimensionBuilders.ImageDimension = DimensionBuilders.dp(heightDp),
    draw: () -> Bitmap,
  ): LayoutElementBuilders.LayoutElement {
    images += id
    val resource = cache.get(id) ?: inline(draw()).also { cache.put(id, it) }
    return scope.protoLayoutScope.basicImage(
      resource,
      width = widthDimension,
      height = heightDimension,
      protoLayoutResourceId = id,
      contentScaleMode = LayoutElementBuilders.CONTENT_SCALE_MODE_FILL_BOUNDS,
    )
  }

  private fun centered(element: LayoutElementBuilders.LayoutElement): LayoutElementBuilders.LayoutElement =
    aligned(element, LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER, LayoutElementBuilders.VERTICAL_ALIGN_CENTER)

  private fun aligned(element: LayoutElementBuilders.LayoutElement, horizontal: Int, vertical: Int): LayoutElementBuilders.LayoutElement =
    box(element, width = DimensionBuilders.expand(), height = DimensionBuilders.expand(), horizontalAlignment = horizontal, verticalAlignment = vertical)

  private fun screenBox(vararg layers: LayoutElementBuilders.LayoutElement, modifier: LayoutModifier = LayoutModifier): LayoutElementBuilders.LayoutElement =
    box(*layers, width = DimensionBuilders.expand(), height = DimensionBuilders.expand(), modifier = modifier)

  private fun screenBox(vararg layers: LayoutElementBuilders.LayoutElement, modifier: ModifiersBuilders.Clickable): LayoutElementBuilders.LayoutElement =
    screenBox(*layers, modifier = LayoutModifier.clickable(modifier))

  private fun gap(dp: Float, horizontal: Boolean = false): LayoutElementBuilders.LayoutElement =
    LayoutElementBuilders.Spacer.Builder().apply { if (horizontal) setWidth(DimensionBuilders.dp(dp)) else setHeight(DimensionBuilders.dp(dp)) }.build()

  private fun fits(label: String, buttonWidth: Float): Boolean =
    TileApprovalFit.width(label, BUTTON_STYLE, screen.fontScale) + BUTTON_PADDING_DP * 2 <= buttonWidth

  private fun tonal(): ButtonColors = ButtonColors(LayoutColor(TONAL), LayoutColor(Color.WHITE), LayoutColor(Color.WHITE), LayoutColor(Color.WHITE))

  private fun px(dp: Float): Int = (dp * density).toInt().coerceAtLeast(1)

  private fun load(id: String): ModifiersBuilders.Clickable = clickable(ActionBuilders.LoadAction.Builder().build(), id)

  private fun open(agent: AgentKey?, id: String): ModifiersBuilders.Clickable {
    val extras = mutableMapOf<String, ActionBuilders.AndroidExtra>()
    if (agent != null) {
      val bundle = WearSurfaces.agentIntent(context, agent).extras
      bundle?.keySet()?.forEach { key -> bundle.getString(key)?.let { extras[key] = ActionBuilders.stringExtra(it) } }
    }
    return clickable(ActionBuilders.launchAction(ComponentName(context, MainActivity::class.java), extras), id)
  }

  private fun androidIcon(id: Int): ResourceBuilders.ImageResource =
    ResourceBuilders.ImageResource.Builder()
      .setAndroidResourceByResId(ResourceBuilders.AndroidImageResourceByResId.Builder().setResourceId(id).build())
      .build()

  private fun inline(bitmap: Bitmap): ResourceBuilders.ImageResource {
    val bytes = AgentArt.png(bitmap)
    val inline =
      ResourceBuilders.InlineImageResource.Builder()
        .setData(bytes)
        .setWidthPx(bitmap.width)
        .setHeightPx(bitmap.height)
        .setFormat(ResourceBuilders.IMAGE_FORMAT_UNDEFINED)
        .build()
    bitmap.recycle()
    return ResourceBuilders.ImageResource.Builder().setInlineResource(inline).build()
  }

  private companion object {
    const val OPEN_ID = "open"
    const val APP_ID = "app"
    const val REVIEW_ID = "review"
    const val ANSWER_ID = "answer"
    const val START = LayoutElementBuilders.TEXT_ALIGN_START
    const val BOLD = 700
    const val MORE_LIMIT = 99
    const val FULL_LINES = 12
    const val CUT_BODY_LINES = 3
    const val OUTCOME_LINES = 3
    const val GAP_DP = 6f
    const val HEADER_SPACE_DP = 4f
    const val BUTTON_SPACE_DP = 6f
    const val BUTTON_PADDING_DP = 12f
    const val PILL_SPACE_DP = 3f
    const val PILL_PADDING_DP = 5f
    const val PILL_CORNER_DP = 8f
    const val PILL_SLACK_DP = 2f
    const val NAME_SLACK_DP = 4f
    const val CHIP_PADDING_DP = 8f
    const val CHIP_CORNER_DP = 10f
    const val STATUS_SP = 13f
    const val OUTCOME_ICON_DP = 36f
    const val FOOTER_FACE_DP = 18f
    const val PEEK_RATIO = 0.42f
    const val PEEK_VISIBLE = 0.7f
    const val PEEK_MARGIN = 0.08f
    const val START_RATIO = 0.1f
    const val WIDE_RATIO = 0.72f
    const val BUDDY_FACE_RATIO = 0.38f
    const val PENDING_FACE_RATIO = 0.3f
    const val OUTCOME_FACE_RATIO = 0.26f
    const val QUESTION_BUTTON_RATIO = 0.5f
    const val FOOTER_RATIO = 0.62f
    const val FOOTER_BOTTOM_RATIO = 0.1f
    const val CHIP_RATIO = 0.56f
    const val CHIP_TOP_RATIO = 0.08f
    const val BACKGROUND_WIDTH_PX = 16
    const val BACKGROUND_HEIGHT_PX = 128
    const val SECONDARY = 0xFFAEAEB2.toInt()
    const val BODY = 0xFFE5E5EA.toInt()
    const val WORKING = 0xFF8FC4FF.toInt()
    const val GREEN = 0xFF30D158.toInt()
    const val GREEN_DIM = 0xFF1C4A2A.toInt()
    const val TONAL = 0x33FFFFFF
    const val CHIP = 0x29FFFFFF
    val NAME_STYLE = TileTextStyle(16f, 18f, Typeface.BOLD)
    val PILL_STYLE = TileTextStyle(10f, 12f, Typeface.BOLD)
    val BUTTON_STYLE = TileTextStyle(13f, 16f, Typeface.BOLD)
    val cache = LruCache<String, ResourceBuilders.ImageResource>(16)
  }
}
