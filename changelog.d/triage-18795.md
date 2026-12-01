### Fixed

- Chrome extension: on a shared Chrome tab, agents now read and use the content of embedded frames,
  such as a report from another site or a text editor in a frame. They can click and type there.
  Before, the agent saw only the outer page and had to guess from screenshots, and typing into an
  editor in a frame asked you to approve a payment field. When an agent acts in a frame from another
  site, the extension asks you about that site. A card field in a frame still asks for your approval.
  A frame that the extension cannot read is named in the page that the agent reads.
