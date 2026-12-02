### Added

- Cache sealed reply push notifications in the iOS Notification Service Extension and show the
  reply preview immediately when opening the chat before the server connection finishes (requires a
  new iOS app build because it changes the native notification extension, and an updated server to
  include preview payloads).
