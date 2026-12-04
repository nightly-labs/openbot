### Fixed

- When an agent attaches a file to its reply and also writes the file name in the reply text, a tap on
  that name now opens the attached file. Before, the phone showed "Could not open file" with the code
  `host/404/team_api_error`, because it looked for the file only in the same message as the text.
