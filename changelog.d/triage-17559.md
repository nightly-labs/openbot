### Fixed

- When a server already shows 4 live browser views, the live view of a tab in OpenBot on the web, the
  phone app or a joined desktop now says "Too many browser views are open on this host." Before, it
  said "The server could not complete this request. Refresh before trying again." with the code
  `error/BrowserViewError`, and a refresh did not help. Close a live view on another device or tab,
  then open the view again. The server must also be on the new version; an older server still shows
  the general text, now with its real code.
