### Fixed

- When OpenBot has no OpenBotGit token for a repository, it gets a new token before an agent posts there,
  so agent reviews and comments show as openbotgit[bot] again sooner. When a post still goes out under
  your own GitHub account, the agent now tells you.
