### Fixed

- Kiro CLI: a new Kiro CLI custom agent now starts Kiro on its v3 engine. Before, Kiro used its older engine for OpenBot, and turns with some Claude models failed with "input_schema does not support oneOf, allOf, or anyOf at the top level". When an existing Kiro CLI agent gets this error, the chat now tells you to set Arguments to "acp --agent-engine v3" in the agent settings, instead of showing only the model error. Kiro CLI 2.36 or later is necessary for the v3 engine.
