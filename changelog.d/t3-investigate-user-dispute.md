### Fixed

- A server could disconnect a client that sent network addresses before its connection offer. The server now waits for the offer. The web client also sends the offer first.
