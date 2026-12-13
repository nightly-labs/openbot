### Fixed

- The desktop app could report too many event listeners when you opened a workspace.
- When you closed the desktop app, a thread or provider could still read the closed database.
  A joined window could also request data from a server after disconnection.
- Opening a thread, editing a long message or switching to a chat with a preview could cause a
  resize error. The message box and previews now adjust their height once per frame.
- When you change the app language, the labels for attachments and mentions in an open draft now
  use the new language.
