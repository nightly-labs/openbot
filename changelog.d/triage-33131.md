### Fixed

- Let a saved sign-in app of an app server use `localhost` in its callback URL. Before, OpenBot always
  sent `127.0.0.1`, so a provider that accepts only `localhost`, such as Xero, refused the sign-in
  with "Invalid redirect_uri". Select "Use localhost instead of 127.0.0.1" under the callback URL in the
  sign-in app settings, add the URL that OpenBot then shows to the provider's app, and save. On a joined
  server, the server must also be on the new version.
