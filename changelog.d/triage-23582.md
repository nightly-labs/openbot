### Fixed

- When you pause a routine, its runs that wait in the agent's queue are now cancelled, and the run
  history shows them as cancelled. Before, a waiting run still started after the pause. A run that
  already started continues, and **Run now** still works on a paused routine.
