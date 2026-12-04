### Fixed

- Custom agents that run the Gemini (Antigravity) CLI, such as `agy acp`, can now use the OpenBot and
  browser tools, as the built-in Gemini (Antigravity) agents do. Before, the CLI left out the tool that
  finds them, and the agent said that the browser and OpenBot tools were not available.
