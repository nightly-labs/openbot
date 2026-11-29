### Changed

- The account service sends fewer reads to its main database at busy times. Sign-in checks, remote
  session starts and Signal home checks read a copy when the copy is new enough, so the service
  refuses fewer requests under load.
