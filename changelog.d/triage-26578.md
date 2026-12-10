### Fixed

- A Claude agent on a model with its own weekly limit, such as Claude Fable, now starts again soon after that limit resets. Before, OpenBot could hold the agent and show the model at "0% left" until the old reset time, also when Claude had reset the limit early. A joined server must also be on the new version.
