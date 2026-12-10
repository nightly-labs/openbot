### Fixed

- Move an agent to its next backup model when a backup model says that its quota is used up, for
  example "You exceeded your current quota", "You have used up your quota" or the GLM text
  "余额不足". Before, some providers showed this text as an error and the agent stopped before it
  tried the other backup models.
