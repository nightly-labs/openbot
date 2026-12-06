### Fixed

- When you add or edit a custom endpoint, OpenBot now refuses an API key or a header value with a hidden or special character, such as a zero-width space from a copy and paste, and tells you to type it again. Before, OpenBot saved the endpoint but showed "OpenBot could not save this endpoint.", and the new models showed in OpenCode only after a restart. A server must also be on this version for the change to apply to endpoints that you add on that server.
