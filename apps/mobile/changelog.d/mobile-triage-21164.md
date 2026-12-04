### Fixed

- A message with many pictures now sends on a slow connection. When the upload stops, for example
  when the app goes to the background, the next try sends only the pictures that did not arrive.
  Before, each try started again from the first picture, and the message could stay at "Sending…"
  for a long time.
- A message with files to a second chat now waits until the files of the first chat are uploaded.
  Before, it failed at once with "Wait for the current attachment to finish."
