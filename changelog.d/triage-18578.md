### Fixed

- An OpenCode agent on a Fireworks model that reads only text no longer fails each message with
  "Invalid image or video input" after a tool returns an image. OpenBot now says that the model
  cannot read the image and starts a new session, so the next message works.
