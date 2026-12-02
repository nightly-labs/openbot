### Fixed

- A Pi agent with many images in its chat recovers when its model service refuses the message with
  "failed to read request body (HTTP 400)". Before, each new message, also from another agent, failed
  with the same error until the user cleared the chat history. Now OpenBot starts a new session with
  the chat history and sends the message again.
