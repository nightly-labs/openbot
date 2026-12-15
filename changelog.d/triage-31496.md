### Fixed

- A webhook routine whose signing secret OpenBot cannot read now says so in the routine, next to
  Regenerate signing secret. Before, for example after a move to a new Mac, the routine looked
  active, but OpenBot rejected every request to it and showed no reason.
