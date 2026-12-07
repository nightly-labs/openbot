### Fixed

- Storage now shows the disk space that agent workspace, cache, download and runtime files use. Before,
  it added the full length of each file, so a sparse file, such as an Xcode build cache, made an agent
  show many GB that the disk does not use. The computer, or the joined server, must be on the new
  version.
