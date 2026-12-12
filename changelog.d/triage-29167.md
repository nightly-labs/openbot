### Fixed

- You can turn off a provider again after you open a workflow. Before, the workflow builder chat
  started on ChatGPT and kept it, so turning off ChatGPT failed with "An agent uses ChatGPT" also
  when none of your agents used it. Now the builder chat starts on a model that you can use, and it
  moves to such a model when its provider is off. On a joined server, the server must also be on
  the new version.
