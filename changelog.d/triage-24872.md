### Fixed

- When the same server runs on two computers, for example after you move to a new Mac with Migration Assistant, and you quit OpenBot on one of them, the other computer now gets the webhook routines and GitHub events at once. Before, the webhook sender got "server offline" until OpenBot restarted on the other computer.
