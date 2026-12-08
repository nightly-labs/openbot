### Fixed

- Back and Forward in the browser no longer show "Could not navigate back." or "Could not navigate forward." for a page that opens but loads slowly. OpenBot keeps the page and lets it finish loading. Before, OpenBot stopped such a page after 10 seconds, so parts of it could be missing. On a server, the error also showed the code `http/500/team_api_error`. The server must also be on the new version.
