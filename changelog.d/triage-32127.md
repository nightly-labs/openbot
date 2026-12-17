### Fixed

- When ChatGPT cannot connect to its service at start, OpenBot now continues to try again every 5 minutes after the first quick tries, and ChatGPT becomes available again by itself when the connection comes back. Before, OpenBot stopped after about 1 minute and ChatGPT stayed off until you refreshed the providers or sent a message. This also applies to joined servers, where you could not refresh the providers. The tries in the background show no error message each time and do not delay an automatic server update.
