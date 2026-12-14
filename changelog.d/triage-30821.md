### Fixed

- An agent that looks at a local image no longer stays "working" for hours when the computer cannot read the
  file, for example while a sync app holds it. After 60 seconds the agent gets a clear error, answers your
  messages and continues its other work. Stop now also ends the image read at once.
