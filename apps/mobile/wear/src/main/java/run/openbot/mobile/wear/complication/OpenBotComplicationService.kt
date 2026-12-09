package run.openbot.mobile.wear.complication

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.net.Uri
import androidx.wear.watchface.complications.data.ComplicationText
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.LongTextComplicationData
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.MonochromaticImageComplicationData
import androidx.wear.watchface.complications.data.NoDataComplicationData
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.data.SmallImage
import androidx.wear.watchface.complications.data.SmallImageComplicationData
import androidx.wear.watchface.complications.data.SmallImageType
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import run.openbot.mobile.wear.MainActivity
import run.openbot.mobile.wear.art.AgentArt
import run.openbot.mobile.wear.art.BuddyArt
import run.openbot.mobile.wear.art.BuddyBadge
import run.openbot.mobile.wear.art.BuddyMood
import run.openbot.mobile.wear.core.AgentKey
import run.openbot.mobile.wear.data.ComplicationData
import run.openbot.mobile.wear.surface.SurfaceServers
import run.openbot.mobile.wear.surface.WearSurfaces
import androidx.wear.watchface.complications.data.ComplicationData as WearComplication

class OpenBotComplicationService : SuspendingComplicationDataSourceService() {
  override fun getPreviewData(type: ComplicationType): WearComplication? =
    ComplicationContent(this, PREVIEW, tappable = false).build(type)

  override suspend fun onComplicationRequest(request: ComplicationRequest): WearComplication? =
    withContext(Dispatchers.Default) {
      val data = ComplicationData.load(SurfaceServers.complicationServer(request.complicationInstanceId))
      ComplicationContent(this@OpenBotComplicationService, data, tappable = true).build(request.complicationType)
    }

  override fun onComplicationDeactivated(complicationInstanceId: Int) {
    SurfaceServers.chooseComplicationServer(complicationInstanceId, null)
  }

  private companion object {
    val PREVIEW = ComplicationData(state = "ready", count = 2, text = "")
  }
}

private class ComplicationContent(private val context: Context, private val data: ComplicationData, private val tappable: Boolean) {
  private val mood = BuddyMood.of(data)
  private val badge = BuddyBadge.of(data)
  private val label = data.text.takeIf { data.isReady && it.isNotEmpty() }
  private val agent = data.agent?.takeIf { data.isReady }

  fun build(type: ComplicationType): WearComplication? =
    when (type) {
      ComplicationType.SHORT_TEXT -> shortText()
      ComplicationType.LONG_TEXT -> longText()
      ComplicationType.SMALL_IMAGE -> smallImage()
      ComplicationType.MONOCHROMATIC_IMAGE -> monochromatic()
      else -> NoDataComplicationData()
    }

  private fun shortText(): WearComplication =
    ShortTextComplicationData.Builder(plain(label ?: BRAND), plain(label ?: BRAND))
      .setMonochromaticImage(eyes())
      .setTapAction(tap(data.waitingAgent))
      .build()

  private fun longText(): WearComplication {
    val shown = agent
    val builder =
      if (shown == null) {
        LongTextComplicationData.Builder(plain(label ?: BRAND), plain(listOfNotNull(BRAND, label).joinToString(", "))).setTitle(plain(BRAND))
      } else {
        val details = listOfNotNull(shown.status, data.server).joinToString(SEPARATOR)
        val description = listOfNotNull(shown.name, details, shown.line, data.moreLabel).joinToString(", ")
        LongTextComplicationData.Builder(plain(details), plain(description))
          .setTitle(plain(listOfNotNull(shown.name, more()).joinToString(" ")))
          .setSmallImage(SmallImage.Builder(Icon.createWithBitmap(AgentArt.picture(shown, PICTURE_PX)), SmallImageType.PHOTO).build())
      }
    return builder.setMonochromaticImage(eyes()).setTapAction(tap(data.featuredAgent)).build()
  }

  private fun more(): String? {
    val count = (data.moreWaiting ?: 0).takeIf { it > 0 } ?: (data.moreUnread ?: 0).takeIf { it > 0 } ?: return null
    return if (count > MORE_LIMIT) "+$MORE_LIMIT" else "+$count"
  }

  private fun smallImage(): WearComplication {
    val face = Icon.createWithBitmap(BuddyArt.face(mood, PICTURE_PX, badge))
    val image = SmallImage.Builder(face, SmallImageType.PHOTO).setAmbientImage(eyesIcon()).build()
    return SmallImageComplicationData.Builder(image, plain(label ?: BRAND)).setTapAction(tap(data.waitingAgent)).build()
  }

  private fun monochromatic(): WearComplication =
    MonochromaticImageComplicationData.Builder(eyes(), plain(label ?: BRAND)).setTapAction(tap(data.waitingAgent)).build()

  private fun eyes(): MonochromaticImage = MonochromaticImage.Builder(eyesIcon()).build()

  private fun eyesIcon(): Icon = Icon.createWithBitmap(BuddyArt.eyes(mood, ICON_PX))

  private fun plain(text: String): ComplicationText = PlainComplicationText.Builder(text).build()

  private fun tap(agent: AgentKey?): PendingIntent? {
    if (!tappable) return null
    val intent =
      if (agent == null) {
        Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      } else {
        WearSurfaces.agentIntent(context, agent).setData(agentUri(agent))
      }
    return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun agentUri(agent: AgentKey): Uri =
    Uri.Builder().scheme(SCHEME).authority(HOST).appendQueryParameter("server", agent.serverId).appendQueryParameter("agent", agent.id).build()

  private companion object {
    const val BRAND = "OpenBot"
    const val SEPARATOR = " · "
    const val PICTURE_PX = 96
    const val ICON_PX = 72
    const val SCHEME = "openbot-watch"
    const val HOST = "agent"
    const val MORE_LIMIT = 99
  }
}
