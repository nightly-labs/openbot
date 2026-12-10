### Fixed

- Saving or removing a custom ACP agent in Server settings > Providers no longer stalls for a minute or
  more. OpenBot no longer waits for custom agents that are still starting, and it reads only the model
  lists of the custom agents again, not those of all providers. A model list that comes later shows when
  it is ready. A server must also be on the new version.
