### Fixed

- A Gemini agent no longer stops in the middle of its work when Google refuses a request with
  "Request contains an invalid argument". OpenBot now continues the request one time in a new Gemini
  session, with the steps that the agent completed, so a long task, a teammate request or a routine
  continues without a new message. When Google refuses the continued request too, the error text no
  longer says that an image can be the cause. On a joined server, the server must also be on the new
  version.
