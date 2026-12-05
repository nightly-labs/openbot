### Fixed

- A custom agent that you sign in to with its own command after OpenBot started now shows all its
  models in the model picker. Before, the picker showed only "Default" until you quit and opened
  OpenBot again. OpenBot now checks the sign-in again by itself, first after 30 seconds and then less
  often, up to every 5 minutes, and shows no error while the agent is still signed out. A joined
  server must also be on this version.
