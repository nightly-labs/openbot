### Fixed

- An agent that types into a hidden field in the OpenBot browser, such as the Gmail "To" field before
  it opens, now learns that the field is hidden and clicks it first. Before, the agent got a technical
  error, and the page report said that the hidden field had the focus, so the agent often stopped.
