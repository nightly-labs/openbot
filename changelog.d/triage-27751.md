### Fixed

- On Linux computers and servers, a sign-in in the OpenBot browser no longer stops when the site
  asks you to select a passkey. The OpenBot browser cannot show a passkey prompt on Linux, so the
  page showed "Loading…" with no end. Now the site shows its other sign-in methods at once, as it
  already did on macOS. When the site asks for a security key, or for a credential that a security
  key can hold, the request does not change.
