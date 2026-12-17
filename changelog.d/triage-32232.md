### Fixed

- Windows: a routine's check script now gets the standard Windows system and folder variables, such as `SystemDrive` and `ProgramData`. Before, built-in tools such as `ssh` could fail in the check script but work when the agent ran them.
