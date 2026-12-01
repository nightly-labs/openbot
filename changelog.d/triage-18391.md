### Fixed

- When a channel member ends its turn to wait for a background job, such as CI, and the job ends later,
  the member now posts its result and the task that asked for it runs again with that result, so its
  owner can give the next step, such as a review, to other members. A member that owns the whole
  request asks the person for a new request. Before, every handoff in that later turn failed with
  "The channel assignment is no longer active." A joined server gets this fix when it runs this
  version.
