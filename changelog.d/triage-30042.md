### Fixed

- An OpenCode agent no longer gets OpenCode's own image and video tools when no key can pay for them. Since OpenCode 2.4.5, OpenBot could not read OpenCode's model list, so any API key, also a key for a text-only provider, kept these tools on, and each image job failed. A custom provider saved with the ID `openrouter` (or another OpenCode image provider ID) now also turns these tools off when another key exists: before, each image job failed with "Invalid input: expected object, received string". OpenBot's own image tool with OpenBot credits does not change.
