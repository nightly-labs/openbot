### Fixed

- When a Slack admin removes the OpenBot app from a Slack workspace, OpenBot now releases that
  workspace, also when the server that answered it is offline. Before, an offline server kept the
  workspace, and every other account got "Another OpenBot server already answers this Slack
  workspace" with no way to connect.
