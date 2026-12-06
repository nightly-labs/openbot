### Fixed

- A self-hosted server now uses the `UMask=` of `openbot.service`, so files that agents make in a
  shared folder can be readable by its group. Before, OpenBot always made them readable only by its
  own user. The default does not change. In Docker, set `OPENBOT_UMASK`.
