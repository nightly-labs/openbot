### Changed

- Email: a conversation that you opened before, and each of the 20 newest conversations of the
  inbox, now opens at once, also after a restart. OpenBot keeps an encrypted copy of them and checks
  them against the mail server in the background. Read and star changes show at once.
- Email: the next page of a mail list loads in the background, so "load more" shows it at once.
- Email: you can send an email to at most 50 addresses in To and Cc together. With more, the
  composer shows "Use 50 addresses or fewer in To and Cc." and does not send. Before, Private Email
  and other mail servers refused the email after you sent it. "Reply all" adds at most 49 addresses.

### Fixed

- Email: a folder name with `%`, `*` or the folder separator of the mail server now shows "A folder
  name cannot contain …" when you save it. Before, OpenBot sent it and showed "The mail server
  refused the request. Try again later.", but no mail server was asked.
- Email: when you delete a folder, OpenBot no longer shows "The mail server refused the request" if
  the mail server deleted the folder but replied that it does not exist. Private Email does this for
  a folder that another connection made.
- Email: when the mail server refuses to change a read, flag or tag state, OpenBot now shows an error.
  Before, the change looked done and went back at the next sync.
- Email: when the mail server refuses a read, flag, tag or move change because of its rate limit,
  OpenBot now pauses its requests to that server for a short time, as it does for other refused
  requests.
- Email: the main log now records the real reply of the mail server when it refuses a request, with
  secrets and addresses removed. Before, only "The mail server refused the request" was available.
