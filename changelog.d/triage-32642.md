### Fixed

- Linux: when a browser page cannot start because the server or its container reached its limit of processes and threads, the agent now says so, gives the limit, and tells you to raise it and restart OpenBot. Before, the agent only said that the page crashed, and routines that use the browser kept failing with no reason.
