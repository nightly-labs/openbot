### Fixed

- A server behind a proxy no longer uses the relay near the proxy exit when its relay traffic goes directly. In automatic mode, the server now measures the path that the relay traffic uses, and moves to the relay that is clearly faster; it does not move while a file transfer runs. The latencies in Server settings > General > Connection now show this path too. Before, a server at home could send all off-LAN traffic through a far relay, which made images and files slow. The server and the account service must both be on the new version.
