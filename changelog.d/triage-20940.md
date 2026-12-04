### Fixed

- The app freezes less often when many agents work in channels at the same time. Checks for waiting
  channel work, open channel routine runs and the Storage page now use database indexes instead of
  reading every row. The first start after the update builds these indexes once.
