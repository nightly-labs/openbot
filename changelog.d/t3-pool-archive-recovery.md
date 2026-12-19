### Fixed

- A network failure could stop the archive of a hosted server. OpenBot now retries the affected part on a separate thread.

### Changed

- Archives of ended hosted server plans upload faster. They use more parallel uploads and can use Zstandard compression. Only a pool machine that can read Zstandard restores a compressed archive.
