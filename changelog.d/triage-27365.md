### Fixed

- Link WhatsApp now works when OpenBot cannot get the current WhatsApp Web version on the first try.
  Before, OpenBot used an old version, WhatsApp did not accept it, and the link stopped with "OpenBot
  cannot reach WhatsApp. Check the internet connection.", also on a computer or server with a good
  internet connection. Now OpenBot checks the version again one time and tries again. If WhatsApp
  still does not accept the connection, OpenBot says so and tells you to try again in a few minutes.
  On a joined server, the server must also be on the new version.
