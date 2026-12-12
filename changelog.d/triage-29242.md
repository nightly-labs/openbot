### Fixed

- On Linux and Windows, a routine check script cannot run for an agent with Workspace only access,
  so each scheduled run started the agent and nothing told you why. Now the agent cannot add such a
  script, and the routine page tells you that the script does not run and what to do: choose Full
  access in the agent settings, or remove the script. On a joined server, the server must also be on
  the new version.
