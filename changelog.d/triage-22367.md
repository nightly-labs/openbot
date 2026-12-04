### Fixed

- A Gemini agent can now continue an app action that waited for your approval in the browser, such as
  an Executor request. Before, the agent ran each app tool in a new connection, so after you approved,
  the app did not find the request.
