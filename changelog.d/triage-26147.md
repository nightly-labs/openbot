### Fixed

- A server no longer says that it is low on memory, and no longer holds messages, when only the
  file name cache that git, builds and test suites make fills its memory. Linux frees this cache
  when it needs the memory. The RAM gauge in Server settings shows the same correct value.
