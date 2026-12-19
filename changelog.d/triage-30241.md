### Fixed

- When Google refuses a Google account during a Gemini sign-in, OpenBot now stops the sign-in at once
  and says why: Google must verify the account, or Google does not let the account use Gemini.
  Before, the account showed "Finish the sign-in in the browser." for 5 minutes, and then only "The
  sign-in timed out."
