### Fixed

- OpenBot no longer uses a lot of CPU when a page in the agent browser shows many errors. Before,
  each error on the page made OpenBot update its window again, so a page that failed in a loop could
  slow down the whole computer. The error count in the browser address row now updates at most
  4 times each second, and it still shows the last count. On a joined server, the server must also
  be on this version.
