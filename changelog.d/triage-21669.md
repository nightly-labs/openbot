### Fixed

- A Gemini agent now moves the message to its backup model when Google answers "Requested entity
  was not found" at the start of a reply, if the same model already answered in this chat since
  OpenBot started. Before, the message failed and the chat showed the raw error "NOT_FOUND (code
  404)". Without a backup model, the chat now says that Google's Gemini service did not complete
  the request.
