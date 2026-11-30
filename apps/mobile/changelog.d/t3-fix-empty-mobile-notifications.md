### Fixed

- A notification that the phone cannot open now says "You have a new notification. Open OpenBot to
  see it." in the language of the app. Before, it showed only "OpenBot" with no text, for example
  after the phone restarted and before its first unlock. On iPhone these notifications now show as
  one group, and on Android a new one replaces the last one, so they do not fill the list.
- A quick sign-out and sign-in no longer makes some servers send notifications that the phone cannot
  open.
- The support log now shows why the phone could not open a notification, so a bug report with the
  mobile log tells us the cause.
