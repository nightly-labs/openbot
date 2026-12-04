### Fixed

- Storage now counts a file with more than one hard link only one time. Before, the agent workspace,
  cache, download and runtime figures added the same file data again for each link, so they showed
  more space than the files use. The computer, or the joined server, must be on the new version.
