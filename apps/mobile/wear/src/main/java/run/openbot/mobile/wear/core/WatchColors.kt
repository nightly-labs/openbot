package run.openbot.mobile.wear.core

import android.graphics.Bitmap
import android.graphics.Color

object WatchColors {
  const val BLUE: Int = 0xFF0A84FF.toInt()
  const val ORANGE: Int = 0xFFFF9F0A.toInt()
  private const val STATE_MIN_BRIGHTNESS = 0.95f
  private const val STATE_MAX_SATURATION = 0.7f
  private const val SAMPLE_SIDE = 24
  private const val HUE_BUCKETS = 12

  fun parse(hex: String?): Int? {
    var digits = hex?.trim() ?: return null
    if (digits.startsWith("#")) digits = digits.substring(1)
    if (digits.length != 6) return null
    val value = digits.toIntOrNull(16) ?: return null
    return Color.rgb((value shr 16) and 0xFF, (value shr 8) and 0xFF, value and 0xFF)
  }

  fun stateTint(hex: String): Int {
    val base = parse(hex) ?: return BLUE
    val hsv = FloatArray(3)
    Color.colorToHSV(base, hsv)
    hsv[1] = minOf(hsv[1], STATE_MAX_SATURATION)
    hsv[2] = maxOf(hsv[2], STATE_MIN_BRIGHTNESS)
    return Color.HSVToColor(hsv)
  }

  fun serverTint(server: WatchServer, accent: String): Int = parse(server.color) ?: parse(accent) ?: BLUE

  fun luminance(color: Int): Float =
    0.2126f * Color.red(color) / 255f + 0.7152f * Color.green(color) / 255f + 0.0722f * Color.blue(color) / 255f

  fun dominantColor(bitmap: Bitmap): Int? {
    val sample = Bitmap.createScaledBitmap(bitmap, SAMPLE_SIDE, SAMPLE_SIDE, true)
    val pixels = IntArray(SAMPLE_SIDE * SAMPLE_SIDE)
    sample.getPixels(pixels, 0, SAMPLE_SIDE, 0, 0, SAMPLE_SIDE, SAMPLE_SIDE)
    if (sample !== bitmap) sample.recycle()
    val weights = FloatArray(HUE_BUCKETS)
    val reds = FloatArray(HUE_BUCKETS)
    val greens = FloatArray(HUE_BUCKETS)
    val blues = FloatArray(HUE_BUCKETS)
    for (pixel in pixels) {
      val alpha = Color.alpha(pixel) / 255f
      if (alpha <= 0.6f) continue
      val red = Color.red(pixel) / 255f
      val green = Color.green(pixel) / 255f
      val blue = Color.blue(pixel) / 255f
      val high = maxOf(red, green, blue)
      val spread = high - minOf(red, green, blue)
      if (high <= 0.15f || spread / high <= 0.2f) continue
      val bucket = hueBucket(red, green, blue, high, spread)
      weights[bucket] += spread
      reds[bucket] += red * spread
      greens[bucket] += green * spread
      blues[bucket] += blue * spread
    }
    val best = weights.indices.maxByOrNull { weights[it] } ?: return null
    val total = weights[best]
    if (total <= 0f) return null
    return Color.rgb(
      (reds[best] / total * 255).toInt().coerceIn(0, 255),
      (greens[best] / total * 255).toInt().coerceIn(0, 255),
      (blues[best] / total * 255).toInt().coerceIn(0, 255),
    )
  }

  private fun hueBucket(red: Float, green: Float, blue: Float, high: Float, spread: Float): Int {
    val sector =
      when (high) {
        red -> (green - blue) / spread
        green -> (blue - red) / spread + 2
        else -> (red - green) / spread + 4
      }
    val turn = (sector / 6) % 1f
    val hue = if (turn < 0) turn + 1 else turn
    return minOf((hue * HUE_BUCKETS).toInt(), HUE_BUCKETS - 1)
  }
}

data class ServerPalette(
  val title: Int,
  val label: Int,
  val attention: Int,
  val unread: Int,
  val working: Int,
  val badge: Int,
  val onBadge: Int,
) {
  companion object {
    const val DEFAULT_BADGE: Int = WatchColors.BLUE

    fun of(tint: Int): ServerPalette? {
      val hsv = FloatArray(3)
      Color.colorToHSV(tint, hsv)
      val hue = hsv[0]
      val saturation = hsv[1]
      if (saturation < 0.12f) return null
      fun tone(saturation: Float, brightness: Float): Int = Color.HSVToColor(floatArrayOf(hue, saturation, brightness))
      val unread = tone(minOf(maxOf(saturation, 0.5f), 0.85f), 0.78f)
      return ServerPalette(
        title = tone(minOf(saturation * 0.45f, 0.4f), 1f),
        label = tone(minOf(saturation * 0.22f, 0.18f), 0.86f),
        attention = tone(minOf(maxOf(saturation, 0.6f), 0.9f), 1f),
        unread = unread,
        working = tone(minOf(saturation * 0.3f, 0.28f), 0.96f),
        badge = unread,
        onBadge = if (WatchColors.luminance(unread) > 0.5f) Color.BLACK else Color.WHITE,
      )
    }
  }
}
