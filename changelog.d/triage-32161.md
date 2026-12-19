### Fixed

- The OpenBot window uses less energy while it is idle. The audio output for task sounds and action sounds now stops 10 seconds after the last sound, and starts again for the next sound. Before, it stayed on all the time, so macOS could report too many wakeups for OpenBot.
