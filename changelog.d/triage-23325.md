### Fixed

- When one new Gemini chat or routine refuses the Google sign-in, OpenBot now checks the sign-in once
  more before it signs Gemini out. When the sign-in still works, the other Gemini chats continue and
  the refused routine run starts again by itself. When the sign-in really expired, Gemini shows that
  it needs a sign-in, and the routine runs wait and start after you sign in again. Before, all Gemini
  routines of that minute failed, some with "ACP client is not running.". A joined server must also
  be on this version.
