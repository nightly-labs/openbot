### Fixed

- Connect Telegram and other chat apps on computers that keep expired certificates in the system
  certificate store. Before, OpenBot also trusted the expired certificates, so the connection to
  its service could fail with a certificate error, also with a correct date and time and no
  security software.
