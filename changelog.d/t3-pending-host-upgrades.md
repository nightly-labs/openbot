### Fixed

- A hosted server that you move to a bigger machine after a plan upgrade keeps its own systemd user services and timers. Before, the move stopped when such a service had `Restart=always`, and the server stayed on the old machine.
