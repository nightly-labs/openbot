### Fixed

- While an agent wrote a reply, OpenBot showed "A JavaScript error occurred in the main process"
  when it could not open a database file for a moment, for example when the disk was almost full.
  Now OpenBot keeps the new text and saves it again when it can.
