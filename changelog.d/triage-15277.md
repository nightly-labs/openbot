### Fixed

- On Windows and Linux, the "Backup models" page of a "Workspace only" agent now marks each backup
  model that cannot run with this setting (Antigravity, OpenCode, OpenRouter and similar) as "Does
  not work with Workspace only · skipped", and "Add backup model" no longer offers such models.
  When a usage limit stops the agent and no backup can take over for this reason, the chat now says
  so and tells you what to change. Before, these backups looked ready, and the agent only waited for
  the reset with no reason shown. On a joined server, the chat text needs the server on the new version.
