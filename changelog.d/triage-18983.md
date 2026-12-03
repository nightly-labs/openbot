### Fixed

- When an OpenCode model cannot read an image in the chat, for example a Venice text-only model
  after the agent opened a screenshot, the chat now says that the model cannot read the image and
  what to do. Before, it said "OpenCode refused the request and did not give the cause", and each
  new try failed the same way.
