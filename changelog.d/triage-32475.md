### Fixed

- Windows: when an OpenCode agent creates, revises, installs or removes a skill during a reply, the reply no longer stops with "OpenCode stopped before it answered (exit code 1)". Before, OpenCode stopped when its skill folders changed, and you had to send the message again. Now OpenCode starts again when no agent uses it, and the skill change is available from the next reply.
