### Changed

- An agent that works in your own Chrome through the OpenBot extension needs fewer steps, so it
  finishes sooner. Opening a page, going to a page and waiting for text now return the page at once,
  and the agent can do a known sequence of clicks and typing in one step. Before, the agent read the
  page again after each page load and used one step for each action. The server must also be on this
  version.
- The OpenBot Chrome extension clicks, types, opens and goes to pages faster. It continues when the
  page is ready and stops loading data, not when all images have loaded or after a fixed time.
  Opening a page, going to a page, typing and scrolling take about 0.1 to 0.4 s, not 0.3 to 1.5 s. A
  click takes about 0.7 s, not 1.2 to 1.4 s. After a click that loads data, the agent now sees that
  data. The cursor moves faster too. This needs the new extension version.
- An agent clicks, types, opens and goes to pages faster in the OpenBot browser too. It continues
  when the page is ready and stops loading data, not when all images have loaded. Most actions take
  about 0.3 to 0.5 s, not 1.4 to 1.7 s. After a click that loads data, the agent now sees that data.
- An agent can read a page, go to a page, click and type in the browser at once. Before, some
  agents first tried a browser tool that they did not have, and lost one step.

### Fixed

- When an agent clicked or typed in your Chrome and the page could not be read after it, the agent
  was told that the action failed, so it could click again. Now it is told that the action is done.
