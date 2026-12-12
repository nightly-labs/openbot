# Automatic bug reports

An agent can offer a report in a user chat. Each public issue or comment needs approval.
A tool failure, delayed delivery or sign-in request alone does not establish a bug.
The agent checks for a fault in OpenBot or its recovery. It must not repeat a payment,
write or send to reproduce a fault. A single crash or risk of lost work can be sufficient.

OpenBot checks recent chat activity. It can identify repeated tool errors, a later successful
call, delivery failures, messages in the queue for at least 10 minutes and repeated reply
failures. These observations cannot detect every missing recording, lost message or provider
fault. They do not start a background model session.

## Follow-up

Deploy the account service before the desktop and server release. Older clients still use the
original issue search and comment behavior. Update the host for joined clients.

Ask one question on an open issue from the app. Follow the [triage instructions](../.agents/skills/triage/SKILL.md).
End the comment with a marker such as `<!-- openbot-request:steps -->`.
Use `steps`, `frequency`, `regression`, `error`, `recovery` or `surface`.
Only a GitHub organization member or owner can request a question this way.
The service checks the last two pages of comments and verifies the account's owner mark.
A reply from that account supersedes an earlier request. The app gets no comment text.

The host can check one recent report when a user opens a chat or sends a message in it.
A notification, a preload or a background refresh does not request a check. On a joined server,
both ends must support `feedback-check-v1` for the visit to request a check. If the client
opens a cached chat without a host request, the next user message can still start a check.
The host checks up to 100 messages from the last 14 days. It keeps the result for six hours
per issue in memory. If the service is unavailable, it can try again after five minutes.
A user who does not return to the chat can miss a question.

## Quality review

Run `bun scripts/feedback-quality.ts YYYY-MM-DD` with a signed-in GitHub CLI.
Use the first UTC date of a seven-day period. The script reads issues with all three labels
`from-app`, `agent-reported` and `bug`. It saves counts in
`.openbot-build/feedback-quality/YYYY-MM-DD.json`. GitHub Search limits a run to 1,000 issues.
The no-reply count uses the text of the last comment on issues closed as not planned.

Compare weeks at the same time after each week ends. Count duplicate closures, requests
that timed out and reports that include steps, the app, frequency and prior behavior.
The presence of a field does not show that the answer is correct. If the user saw the
problem twice, record two occurrences. Only give an attempt total when the user or a
direct observation establishes it.

For a false positive estimate, review a random sample from each week. Classify each report
as a confirmed OpenBot fault, a confirmed external or expected result, or unresolved.
Record duplicates separately. A duplicate can describe a real fault. A timeout is inconclusive.
Report the sample size and unresolved count with the estimate. To check for missed faults,
also replay known failures and compare with reports that users filed themselves.
GitHub cannot show faults that nobody reported.

Run `bun run test:messaging-owner-card` for the local agent and approval flow.
Run `bun scripts/feedback-github-e2e.ts` for GitHub matching and follow-up checks with
simulated GitHub responses. Neither check publishes an issue.
