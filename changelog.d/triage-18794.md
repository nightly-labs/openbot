### Fixed

- When a page in a Chrome tab that you share with the OpenBot extension opens a dialog (such as "Would
  you like to proceed?"), the agent now stops at once, tells you what the dialog asks, and asks you to
  answer it in Chrome. Before, each action on that tab failed after 20 seconds with "The tab did not
  answer in time", and the agent did not know that a dialog was open.
