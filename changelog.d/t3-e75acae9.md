### Fixed

- A server whose Signal home moved could stay unreachable for hours: clients got `signal/host_unavailable`, and a server that chose its old Signal home again was sent away every 5 minutes. The account service now updates its copy of the server's home when it finds that the copy is out of date.
