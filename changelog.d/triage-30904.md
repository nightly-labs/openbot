### Fixed

- A Cursor agent with "Workspace only" access uses its OpenBot tools without an approval card
  for each call. Before, each call waited on a card with a label such as `openbot-tool_call:
  tool_call`. A card for a tool of another app now shows the app, the tool and its input.
