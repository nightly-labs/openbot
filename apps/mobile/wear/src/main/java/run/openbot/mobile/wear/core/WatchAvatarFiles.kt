package run.openbot.mobile.wear.core

import android.content.Context
import java.io.File

object WatchAvatarFiles {
  private const val FOLDER = "watch-avatars"
  private const val NAME_LIMIT = 200

  @Volatile private var root: File? = null

  fun install(context: Context) {
    if (root == null) root = context.applicationContext.filesDir
  }

  val folder: File?
    get() = root?.let { File(it, FOLDER) }

  fun file(name: String): File? {
    if (name.isEmpty() || name.length > NAME_LIMIT || name.contains('/') || name.startsWith(".")) return null
    return folder?.let { File(it, name) }
  }

  fun has(name: String): Boolean = file(name)?.isFile == true

  fun remove(keeping: Set<String>) {
    val files = folder?.listFiles() ?: return
    for (file in files) if (file.name !in keeping) file.delete()
  }

  fun removeAll() {
    folder?.deleteRecursively()
  }

  fun write(name: String, bytes: ByteArray): Boolean {
    val target = file(name) ?: return false
    return try {
      target.parentFile?.mkdirs()
      val temporary = File(target.parentFile, ".$name.tmp")
      temporary.writeBytes(bytes)
      temporary.renameTo(target)
    } catch (_: Exception) {
      false
    }
  }
}
