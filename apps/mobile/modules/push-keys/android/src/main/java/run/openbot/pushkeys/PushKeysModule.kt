package run.openbot.pushkeys

import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.io.IOException

class PushKeysWriteException : CodedException("The notification keys were not written")

class PushKeysModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("OpenBotPushKeys")

    Function("writeAtomically") { uri: String, text: String ->
      val path = Uri.parse(uri).takeIf { it.scheme == "file" }?.path ?: throw PushKeysWriteException()
      try {
        writeAtomically(File(path), text)
      } catch (error: IOException) {
        throw PushKeysWriteException()
      }
    }
  }

  private fun writeAtomically(target: File, text: String) {
    val temporary = File(target.parentFile, "${target.name}.tmp")
    FileOutputStream(temporary).use { stream ->
      stream.write(text.toByteArray(Charsets.UTF_8))
      stream.fd.sync()
    }
    if (!temporary.renameTo(target)) {
      temporary.delete()
      throw IOException("The file was not replaced")
    }
  }
}
