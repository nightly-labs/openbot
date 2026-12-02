### Fixed

- After **Sign in on this computer** for a site on a joined server, OpenBot no longer says "Signed in to
  the site" when it only sent the site's data from the sign-in window. Before, a site such as
  Instagram that stores data before a sign-in made OpenBot say "Signed in", but the server's browser
  stayed signed out. Now the message says that OpenBot sent the sign-in, and the agent checks the
  page and tells you when the site did not accept it.
