### Fixed

- On Linux, OpenBot no longer stops for up to 2 minutes when it shows a desktop notification and the
  system notification service does not answer. Before, each agent reply on such a computer, for
  example a server with no notification program, made the whole app look disconnected. Now OpenBot
  checks the service first and skips desktop notifications while it does not answer. Phone
  notifications still arrive.
