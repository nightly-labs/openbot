### Fixed

- When an agent on a joined server asks you to sign in to a site that asks for its own username and password, the card now opens the site's "Sign in to {site}" box in the server's browser. Before, the card offered "Sign in on this computer", which cannot send this kind of sign-in. The takeover then said that it was done, but the page still showed "401". If the sign-in window on this computer gets such a site, it now tells you that it cannot send that sign-in. The server must also be on this version for the card to change.
