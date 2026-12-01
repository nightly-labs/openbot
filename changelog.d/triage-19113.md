### Fixed

- An agent can now finish a sign-in or a sign-up in its browser when the site asks for an email or
  authenticator code on the same page, or has more steps on the same page. Before, OpenBot emptied the
  password after the first step, so sites such as SAP SuccessFactors and Close refused the code step
  with "Please complete all required fields" or "The email address or password was incorrect".
