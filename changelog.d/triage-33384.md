### Fixed

- Skills: an old saved revision of a local skill whose description has an unquoted colon, such as `description: Use when: the user asks`, installs again, and automatic skill learning can update it. An agent import on a joined server by a member who is not an admin also works again when it keeps such a skill. Before, these failed with "Nested mappings are not allowed in compact mappings". The installed copy gets a quoted description, and the saved revision does not change.
