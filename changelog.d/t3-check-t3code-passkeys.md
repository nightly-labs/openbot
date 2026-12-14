### Added

- On macOS, sign in with a passkey in the OpenBot browser through the system passkey sheet (Touch ID,
  iCloud Keychain, a phone or a security key). This turns on only in a release that Apple's browser
  passkey entitlement signs. Until then, a passkey request in a tab refuses at once, as before, and
  the page shows its other sign-in methods.
- On macOS, choose OpenBot as the default web browser in System Settings. A link from another app
  then opens in a new tab of the OpenBot browser, for the agent that is open. When a joined server
  is open, OpenBot switches to this computer first.
