### Fixed

- Scheduled channel routine runs that call `openbot.routine_no_update` no longer copy a trailing quiet answer (such as `No update.`) into the channel as commentary, and remove any earlier streamed answer from that turn if it was already captured.
