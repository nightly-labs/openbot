### Fixed

- Pool accounts no longer send a turn to an account whose model list does not include the agent's model, when another account in the pool has it. Before, Spread could send turns again and again to a free ChatGPT account that cannot use the model. The chat then showed a "Model metadata … not found" warning and the attempt failed before another account answered.
