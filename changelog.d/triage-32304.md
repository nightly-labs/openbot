### Fixed

- Web app: when the identity of a server changed and this browser still knew the old identity, the web app tried to connect again and again with "The desktop identity could not be verified". Now it stops and shows that the server has a new identity, with a short code. Ask the server owner, then click "Trust new identity" to connect, or click "Cancel" to keep the old identity. A key change that the server signed with its old key still works without a question.
