### Fixed

- A workflow with a GitHub trigger now gets the head branch of the pull request when a PR opens, gets new commits, is merged, is assigned, gets a review request or gets a review. Before, the head branch was set only when PR checks failed, so a condition on the head branch always took the "no" path.
