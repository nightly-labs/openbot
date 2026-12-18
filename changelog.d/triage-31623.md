### Fixed

- Keep the order of automatic backup models when a backup account reaches its usage limit and then
  works again before the reset time that the provider gave. Before, agents skipped that backup and
  used a lower one until that reset time, also when the account worked again. Now, when the agent
  leaves its model, it gives such a backup one try, at most once every 5 minutes. If the try fails,
  the agent goes on to the next backup.
