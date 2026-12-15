### Fixed

- When OpenBot starts or refreshes providers, it no longer runs a provider CLI that a version
  manager (mise, Volta or aqua) starts, unless an agent uses that provider. Such a CLI can download
  or update programs each time it runs. Providers shows a message for that provider. To start your
  copy, turn the provider off and on, or download the OpenBot copy.
