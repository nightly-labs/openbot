### Fixed

- Agents now find and use a Bitwarden login for an `http://` website, such as a router or an intranet site. The
  login fills only on a page with the same address, host and port. A login saved for an HTTPS website still
  does not fill on an `http://` page.
