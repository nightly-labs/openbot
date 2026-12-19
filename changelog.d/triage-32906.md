### Fixed

- A GitHub workflow output that is set to a different repository than the GitHub event now says so. The error names both repositories and tells you to set the output's repository to "Same as trigger", or to put the number in its input. Before, it said that the output had no issue or pull request. If the workflow runs on a server, the server must also be on the new version.
