### Fixed

- An OpenCode chat on a custom provider no longer fails each next message after the provider
  stops a request with an image (HTTP 499 or "The operation was cancelled."). OpenBot now shows a
  plain message and continues the chat without the image, so the next message works.
