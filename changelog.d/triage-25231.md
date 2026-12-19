### Fixed

- In a workflow GitHub trigger, the event "New commits" is now "Pull request commits". The event
  starts a workflow only when an open pull request gets new commits, not when you push to a branch
  such as `main`. Before, the name did not say this.
