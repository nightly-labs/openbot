### Fixed

- OpenCode models now show their own efforts, also on a slow computer. Before, when OpenCode did not
  answer quickly enough while OpenBot loaded the model list, a model such as Muse Ember showed only
  "Medium", and an agent could not set "Max" on it. Now OpenBot hides the Effort menu of such a model
  until it knows the efforts, and it reads them again on the next model list or when an agent uses
  the model. An agent that asks for an effort before then gets a message to try again in a few
  minutes. The server must also be on the new version.
