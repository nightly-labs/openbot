### Fixed

- An OpenCode agent no longer gets an image tool that always fails when you have an older custom provider saved with the ID `openrouter` (or another OpenCode provider ID) and OpenCode has no other key for that provider. Before, each image request failed with "Invalid input: expected object, received string". Chat with that provider does not change.
