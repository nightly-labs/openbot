### Fixed

- Mark a Grok backup model "Not available now · skipped" in the agent settings when Grok stops offering
  that model while OpenBot runs, and skip it when the agent moves to a backup model. Before, OpenBot kept
  the old Grok model list until Grok started again, so a message could fail with "Grok does not offer …
  now". Now the list updates within about 10 minutes while Grok runs.
