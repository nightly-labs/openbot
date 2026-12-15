### Fixed

- When OpenBot starts or refreshes providers, it no longer runs a provider CLI that a version
  manager (mise, Volta or aqua) starts, unless an agent uses that provider. Such a CLI can download
  or update programs each time it runs. When OpenBot has no copy of its own for that provider,
  Providers shows a message. To start your copy, turn the provider off and on again.
