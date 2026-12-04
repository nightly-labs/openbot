### Fixed

- An agent that reads a page that is still loading, such as Slack just after the page loads again, now gets
  its result. Before, the agent got "Browser evaluate timed out." after 10 seconds and the result was lost,
  so a recurring task could fail on each run. The page also continues to load.
