### Fixed

- Usage now counts the tokens and cost of an OpenCode turn that ends in an error, for the work that the
  model did before the error. Before, such a turn showed no usage, also when the model had already
  answered several requests.
