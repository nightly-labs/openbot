### Security

- The account service checks the file signature of a skill icon and of the pictures for a media
  job, not only the type that the client sends. Uploaded avatars, server logos, skill icons, agent
  pictures, cards and skill bundles are now served with a sandbox Content Security Policy, so a
  browser never runs them as a page.
