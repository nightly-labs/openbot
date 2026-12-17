### Fixed

- Cancel an attachment upload at once. Before, "Canceling..." could stay on the message until the
  upload ended, or forever when the upload stopped.
- Show an error and a retry action when an attachment upload stops for one minute. Before, a message
  with images could stay on "Sending..." with no progress.
