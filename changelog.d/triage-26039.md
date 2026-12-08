### Fixed

- Start a channel task at once in a long channel. Before, the task could show "Starting" for up to 4
  minutes while OpenBot wrote a summary of the channel history. Now the summary is written in the
  background and the next turn uses it.
