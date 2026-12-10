### Fixed

- Show a chart, diagram or page block in the chat when an agent writes it before it uses a tool.
  Before, OpenCode, Gemini, Grok and other ACP agents put such a block only in the steps list, as
  one line of plain text, so the chart was never drawn. This also applies to the "Classic"
  response style. Other text that an agent writes before a tool step stays in the steps list.
