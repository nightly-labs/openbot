### Fixed

- Skills: a saved local skill whose description has an unquoted colon, such as `description: Use when: the user asks`, shows again in the Skills list. Agents can read it and save a corrected revision. Before, OpenBot hid the skill, and each read or revision failed with "Nested mappings are not allowed in compact mappings".
