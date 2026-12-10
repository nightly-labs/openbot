### Fixed

- With OpenCode 2.5, an agent could use OpenCode's own image tool when no key could pay for it, and
  the image failed, for example with HTTP 404 for a custom Alibaba endpoint. OpenBot now turns that
  tool off again, and the agent makes the image with OpenBot credits (#28018).
