### Fixed

- Stop showing "Your message was interrupted before processing started (likely by a recent /stop)" when
  OpenBot ends a Hermes turn because Hermes sent nothing for a long time. You did not send a stop: now
  the chat shows only OpenBot's message that Hermes stopped responding, with the step to send the
  message again or choose another model. On a joined server, the server must also be on the new version.
