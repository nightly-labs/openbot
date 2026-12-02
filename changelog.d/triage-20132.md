### Fixed

- When an agent gets a channel result back in its chat and has nothing new to tell you, it can now
  end its turn quietly. Before, OpenBot showed "received the results from its teammates, then ended
  the turn with no answer" and ran the turn again, which could post a second update. When the agent
  ends the turn with no answer and gives no sign that this was on purpose, OpenBot still runs it once
  more and shows the error.
