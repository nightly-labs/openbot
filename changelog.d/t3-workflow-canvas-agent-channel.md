### Added

- Chat with the workflow builder next to the workflow canvas. Each workflow keeps its own builder chat, and the builder knows which steps you selected. Select the provider, the model and the reasoning effort of the builder in the model picker. Only owners and admins can use the builder. The builder does not show in the agent list, in channels or on the phone, and it does not count toward the agent limit. The builder chat starts as a one-line bar that shows the status and the number of new replies. Click the bar to open the chat, and minimize it again with the arrow or Escape. The chat opens and minimizes with a smooth size change. The builder's cursor goes to each step that the builder changes while it works. When the builder changes a step that is far from its cursor, a cursor in a different color splits from it and goes to that step, and the cursors join again when the changes are done. While the builder chat is open, the canvas toolbar is narrower. On a joined server, the server must also be on the new version.

### Fixed

- When an agent renames a workflow step, the new name now shows on the canvas.
- When a workflow is too large to fit on the canvas at the smallest zoom, Fit now shows its first steps at the left edge. Before, it cut off the start of the workflow.
