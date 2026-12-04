### Fixed

- A Claude agent that had nothing new to report no longer thinks that you stopped its work. Before, when it
  reported "nothing new" two times in a row, OpenBot stopped the turn in the same way as the Stop button, so
  the agent said that you had stopped it and waited for you for hours. Now the turn ends normally after the
  first "nothing new".
