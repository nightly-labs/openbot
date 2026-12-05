### Fixed

- A server that starts without internet, for example after a power cut, now connects again about one
  minute after the internet comes back. Before, the server tried only every 10 minutes after the
  first few failed tries, so it could stay offline and no agent worked for up to 10 more minutes.
