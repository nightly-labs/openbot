### Fixed

- An agent can fill a saved authenticator code from the Vault on two-step pages where the code box has
  only the name "Code" and the text about the authenticator app is not in a form with the box, for
  example on Instagram, HubSpot and Google. OpenBot now also reads the text of the nearest part of the
  page around the box, and still refuses a box on a page that sends the code by email or SMS. Before,
  these boxes were refused with "the field targets are not code fields", and the user had to type the
  code. The server must also be on the new version.
