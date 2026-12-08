### Fixed

- When Google must verify your account before Gemini can answer, the error now always shows the
  **Verify account** button. Before, the button showed only when OpenBot found Google's own link in
  the answer or in the Antigravity log, and the error often showed only text. Now, when there is no
  such link, the button opens Google's verification page. For an agent on a joined server, the
  server must also be on this version.
