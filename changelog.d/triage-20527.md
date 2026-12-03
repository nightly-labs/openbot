### Fixed

- A custom provider that runs on OpenCode now works with the provider ID `google-vertex`,
  `google-vertex-anthropic` or `azure-cognitive-services`. Before, OpenCode used its own built-in
  provider for these IDs and asked for Google or Azure credentials, so the API key or header of the
  custom provider was not used. A custom provider with only a header and an ID such as `zai`,
  `moonshotai`, `minimax` or `alibaba` also works now. Saved providers work after the update; you do
  not have to add them again or select the model again.
