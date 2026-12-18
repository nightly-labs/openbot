### Fixed

- The Library opens much faster. Before, the first open of the Library measured the size of each agent folder on the server and showed all files at once, so a large server took seconds and the window stopped responding. Now the Library reads only the file list, shows the first files at once and adds the others in the background. On a joined server, the server must also be on the new version to get the faster file list.
