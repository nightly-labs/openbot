### Fixed

- A workflow AI step now runs on the model that you chose when only another connected account of the same provider has that model. Before, the step used the default account and silently ran on a different model. When no connected account has the model, the step now stops with a message that tells you to choose another model.
