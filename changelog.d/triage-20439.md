### Fixed

- On Windows, an update of OpenBot on a drive other than C: no longer stops with only "Failed to
  uninstall old application files: 2" when the drive of the temporary folder is almost full. Before
  it changes files, the update now tells you which drive needs free space and how much, keeps the
  installed version, and opens it again.
