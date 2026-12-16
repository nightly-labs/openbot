package run.openbot.mobile.notifications

import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.IOException

class PushKeysWriteException : CodedException("The notification keys were not written")

class PushKeysModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("OpenBotPushKeys")

    Function("writeAtomically") { uri: String, text: String ->
      val path = Uri.parse(uri).takeIf { it.scheme == "file" }?.path ?: throw PushKeysWriteException()
      try {
        AtomicFiles.write(File(path), text)
      } catch (error: IOException) {
        throw PushKeysWriteException()
      }
    }

    Function("setRefreshOnPush") { enabled: Boolean ->
      HostPushRefresh.enabled = enabled
    }
  }
}
