package run.openbot.speech

interface ExternalMicrophone {
  fun start()
  fun read(buffer: ByteArray, offset: Int, length: Int): Int
  fun stop()
}

object CarMicrophone {
  @Volatile private var opener: (() -> ExternalMicrophone)? = null

  val active: Boolean
    get() = opener != null

  fun use(open: (() -> ExternalMicrophone)?) {
    opener = open
  }

  internal fun open(): ExternalMicrophone? = opener?.invoke()
}
