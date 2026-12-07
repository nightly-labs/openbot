### Changed

- The web app at openbot.run/app sends fewer requests to a server while its agents work. Before, each agent status update made it read the tasks, threads, email and CRM settings again, which was 7 requests for each update. Now it reads them again only after it connects or reconnects to the server.
