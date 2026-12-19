### Fixed

- A workflow agent step that gives its answer no longer fails when its agent also reports that the
  task could not be done. The next steps get the answer, so a check on an error answer takes its
  branch and its notification runs. A step with no answer still fails with the reason.
