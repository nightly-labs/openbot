### Fixed

- On a Linux server, `sudo openbot` commands and the install command from the app work again on
  computers with a high socket number, for example Ubuntu 24.04 in a Proxmox container. Before, they
  stopped with "OpenBot does not answer" although OpenBot ran, and a new install did not connect to
  the account.
- The install command connects the server to the account also when `/usr/local/bin` is not in the
  command path. Before, it stopped with "openbot: command not found".
