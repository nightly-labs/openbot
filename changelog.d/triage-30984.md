### Fixed

- The OpenBot browser opens pages again after the computer was low on memory. Before, a browser
  network process could stay suspended, and each new page that an agent or a routine opened failed
  with "Navigation timed out" until you restarted OpenBot. Now OpenBot finds that process, restarts
  it, and opens the page again.
