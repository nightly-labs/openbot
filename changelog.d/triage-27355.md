### Fixed

- Stop showing a "Verify account" button for Gemini that opens a Google error page. Before, when
  OpenBot found no verification link for your account, the button opened a general Google link, and
  Google showed "400. That's an error". Now the button shows only with the verification link that
  Google gives for your account. Without that link, the message still tells you to verify your Google
  account in a browser and send your message again. On a joined server, the server must also be on the
  new version.
