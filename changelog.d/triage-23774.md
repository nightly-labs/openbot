### Fixed

- A Hermes Agent agent now starts your queued messages again after you stop a turn whose command
  never ends. When Hermes still refuses the session as busy after about a minute, OpenBot ends the
  Hermes process and opens the session again. Before, the messages stayed in the queue until you
  ended the Hermes process yourself.
