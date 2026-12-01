### Fixed

- On Windows, an agent that uses Computer Use can now press keyboard shortcuts in apps such as WhatsApp.
  Before, the Computer Use driver looked for each shortcut in the app's accessibility data. When the app did
  not answer, the shortcut failed after 4 seconds, also when the agent tried again with the app in front.
  Now the agent tries again with the app in front, and the shortcut goes to the app as normal keyboard input.
  OpenBot now ships version 0.69.1 of the Computer Use driver. A joined server must also be on the new version.
