### Fixed

- After an agent makes or forks a GitHub repository, its GitHub tools and `git push` can use the new repository at once, also when it has the name of a repository that you renamed. Before, they could answer "Not Found" for up to one hour.
