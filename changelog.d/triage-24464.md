### Fixed

- Let an agent click or type by text or CSS selector inside an embedded frame of a Chrome tab that
  you share through the OpenBot extension, for example a speed option in an embedded video player.
  Before, the agent saw the option in the page, but a click on it failed with "No element matches".
  An action in a frame from another site still asks for your approval of that site first.
