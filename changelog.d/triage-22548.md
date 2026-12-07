### Fixed

- When GitHub does not let your account use the Copilot CLI, the GitHub Copilot provider now says so and tells you to ask your organization administrator or check your Copilot plan. Before, each Copilot CLI update failed with "The new version did not start", OpenBot downloaded every new release again, and Retry showed a general permission message.
