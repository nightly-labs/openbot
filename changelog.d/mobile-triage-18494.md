### Fixed

- A remote desktop session ends 1 minute after its viewer closes and does not come back. Before, a
  session stayed open when the phone app closed before it could end the session, for up to 30 days
  or until OpenBot restarted. After four such sessions, the phone showed "The host already has four
  active sessions." and Retry did not help. The computer or server must also be on this version.
