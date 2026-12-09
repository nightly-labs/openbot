### Fixed

- Link a new WhatsApp number when the server cannot read the current WhatsApp Web version from
  `web.whatsapp.com`. Before, the link stopped each time with "OpenBot cannot reach WhatsApp. Check the
  internet connection.", because OpenBot then used an old WhatsApp Web version that WhatsApp refuses.
  Now OpenBot also reads the version from a second source, uses the newest one, and keeps the last
  version that WhatsApp accepted for all numbers of the server. On a joined server, the server must
  also be on the new version.
