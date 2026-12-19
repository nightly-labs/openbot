### Fixed

- An agent can now read and use pages in a shared Chrome tab that an app built from web components
  shows, for example apps made with Lit, Stencil, Shoelace or Angular. Before, the agent saw no
  buttons and no text on these pages, also when the page showed correctly, and a wait for text on
  these pages failed after 30 seconds. Pages that keep their parts closed to other scripts, and pages
  that draw only on a canvas, still show no buttons or text to the agent.
