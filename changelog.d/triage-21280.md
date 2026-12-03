### Fixed

- On a computer with a slow disk, such as a Raspberry Pi with an SD card, an agent can save rows to
  shared tables again. Before, even a one-row insert could stop with "That statement ran longer than
  allowed", while reads worked. The shared tables file now uses a write-ahead log, so each save needs
  fewer disk writes, and a write can run for 30 seconds before OpenBot stops it. When a write stops,
  the agent now reads that the disk may be slow, not that it must change its query. Older OpenBot
  versions can still open the file.
