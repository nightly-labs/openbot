### Fixed

- Run a routine's check script on Windows when it is a `.cmd` or `.bat` file. Before, each run of
  the routine stayed "Queued", the script did not run and the agent did not wake. Now the script
  runs, and when a check script cannot start, the agent wakes as for a failed script. On Windows,
  check scripts also get the user folders and the temporary folder again, so tools such as `gh` find
  their settings. On a joined server, the server must also be on the new version.
