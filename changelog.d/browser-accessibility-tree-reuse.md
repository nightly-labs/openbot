### Fixed

- Agent browser reads and clicks on a long page are fast again. Before, each read built the
  browser's element map of the whole page again, and a click on a button by its name read the
  element map of the whole page, which timed out on a long chat. Now the browser keeps the element
  map for 2 minutes while an agent works with the tab, and finds a button by its name without
  reading the whole page.
