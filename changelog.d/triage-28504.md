### Fixed

- A sign-in on this computer for a server's browser now also works when the sign-in goes through the
  login of another site, such as a government ID, and ends on the app's own site. OpenBot now sends
  the sign-in of that app and opens it in the server tab. Before, only the login site's sign-in was
  sent, and the app stayed signed out. If the app's sign-in cannot be sent, the card now says so
  and names the app, instead of reporting success.
