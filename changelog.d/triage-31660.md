### Fixed

- On Windows, a routine check script that is a PowerShell file (`.ps1`) now runs. Before, it did not
  start, and the agent woke for each scheduled run, also when the script found nothing new. On a
  joined server, the server must also be on the new version.
