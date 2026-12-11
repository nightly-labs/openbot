import { defineMessages } from "../../../message";

export const messages = defineMessages("error.update", {
  "error.update.unsupported": "Updates are available in installed desktop builds.",
  "error.update.reinstallToUpdate":
    "This copy of OpenBot is damaged and cannot update itself. Download OpenBot and run the installer to repair it. Your agents and chats stay.",
  "error.update.notReady": "An update is not ready to install.",
  "error.update.restartFailed": "OpenBot could not restart to install the update.",
  "error.update.downloadStalled": "The update download stopped responding. Try again.",
  "error.update.downloadStopped": "The update download stopped. Check the internet connection, then try again.",
  "error.update.installFailed": "Could not install the update. Quit and reopen OpenBot, then try again.",
  "error.update.notInstalled": "The last restart did not install the update. Restart to try again.",
  "error.update.notInstalledAgain":
    "The update did not install again. Restart to open the download page, and install OpenBot from there.",
  "error.update.needsAdministrator":
    "OpenBot could not install the update by itself, because macOS asks for an administrator password to replace OpenBot. Click Restart on this computer, then enter the password.",
  "error.update.downloadFailed": "Could not download the update. Try again.",
  "error.update.signatureNotConfirmed":
    "OpenBot could not verify the update. Try again. If this error continues, download OpenBot from openbot.run/download.",
  "error.update.checkFailed": "Could not check for updates. Try again.",
  "error.update.checkStalled": "The update check stopped responding. Try again.",
  "error.update.checkOffline": "Could not reach the update service. Check your internet connection, then try again.",
  "error.update.checkUnavailable":
    "The update service did not answer. OpenBot tries again on its own in a few minutes.",
  "error.update.checkNoRelease":
    "No published update was found for this platform. OpenBot tries again on its own in a few minutes.",
  "error.update.managedByNix": "Nix installs updates for this copy of OpenBot. Update it with Nix.",
  "error.update.managedByHost":
    "Updates on this Mac are installed by the host. The update stays ready until the host's maintenance runs.",
  "error.update.siblingSession":
    "Another OpenBot session is still running from this application. Stop OpenBot in every other macOS user account first, then install the update again.",
  "error.update.siblingSessionSameAccount":
    "Another OpenBot process is still running in this user account. Quit it, then install the update again.",
  "error.update.siblingCheckFailed": "Could not verify other OpenBot sessions. Try again before installing.",
  "error.update.readOnlyLocation":
    "OpenBot cannot install updates from this location. Quit OpenBot. In Finder, drag OpenBot into the Applications folder (if it is already there, drag it out and back in). Then open OpenBot and install the update again.",
  "error.update.appImageMissing":
    "OpenBot cannot install the update because its AppImage file was moved, renamed or replaced. Quit OpenBot, then open the AppImage file again.",
  "error.update.appImageReadOnly":
    "OpenBot cannot install updates in the folder of its AppImage file. Quit OpenBot, move the AppImage file to a folder in your home folder, then open it and install the update again.",
  "error.update.remoteDisabled": "Updates from server admins are turned off on this computer.",
  "error.update.restartStarted": "OpenBot is already restarting to install the update.",
  "error.update.alreadyRestarting": "OpenBot is already restarting.",
});
