### Fixed

- An OpenCode agent on a model that reads only text no longer fails each message with
  "messages[N].content[0].type has unsupported value image_url" after an image enters the chat.
  OpenBot now says that the model cannot read the image and starts a new session, so the next
  message works.
