### Fixed

- A chat with many images no longer stops when the model service refuses it as too large with
  `413 Payload Too Large`, or with a Chinese "input over the token cap" message. OpenBot now starts a
  new session with the chat history and sends your message again, as it already did for other
  too-large refusals. Before, these refusals showed the raw error on each new message.
