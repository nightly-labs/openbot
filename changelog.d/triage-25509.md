### Fixed

- An agent can see a remote desktop page, such as noVNC, again after the Vault types its password.
  Before, screenshots and snapshot images stayed refused until the page loaded a new page, also after
  the page closed its password dialog. Now images are refused only while the page still shows the
  password.
