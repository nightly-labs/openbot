### Fixed

- Keep Muse agents working when one of their MCP servers has a tool that Muse cannot read, such as
  some ElevenLabs and Apify tools. OpenBot now leaves that server out of Muse agents and tells you
  which server and tool. Before, each turn failed with "Recursive JSON schemas are not currently
  supported".
