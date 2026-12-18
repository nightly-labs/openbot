### Fixed

- The hosted server pool now skips a move that already finished. After a plan upgrade, a scheduled
  sync could try to connect to the old machine and fail.
