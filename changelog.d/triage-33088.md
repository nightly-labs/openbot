### Fixed

- Import a large password export (CSV) into the Vault of a joined server from the desktop app or
  the web app. Before, a file larger than 256 KB, for example a Proton Pass export with
  approximately 2,000 logins, showed "The CSV file is too large." and nothing was imported. Now
  OpenBot sends the file in parts, up to 4 MB. When the import stops after some parts, the message
  says how many logins were imported and that you can import the file again.
