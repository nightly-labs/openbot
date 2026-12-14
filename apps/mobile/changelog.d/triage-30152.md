### Fixed

- The routines of a server open when one routine has a long instruction and many runs. Before, the
  server could not send the run history of that routine, and the app could not load the routines.
  Now that routine shows only its upcoming runs, and all other routines show as before.
