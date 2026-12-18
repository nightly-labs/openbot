### Fixed

- On Linux, OpenBot no longer closes when a command of an agent uses all the memory of the computer.
  Each agent program now runs in its own system group, so the system stops only the command that
  used too much memory, and the agent continues. When the agent program itself is stopped for lack
  of memory, the chat says that the computer ran out of memory. This needs systemd 253 or later, as
  on Ubuntu 24.04, Linux Mint 22 and Fedora 38 or later.
