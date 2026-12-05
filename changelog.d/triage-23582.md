### Fixed

- When you pause a routine, its runs that wait in the agent's queue are now cancelled, also a
  **Test run** that did not start yet. The run history shows them as cancelled. Before, a waiting
  run still started after the pause. A run that already started continues, and a **Test run** that
  you start after the pause still works.
