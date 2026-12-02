### Fixed

- Download Gemini and other provider apps on Windows computers that keep a certificate in the
  "Intermediate Certification Authorities" store without its root certificate. Before, OpenBot
  trusted that certificate alone, so the download stopped with "unable to get issuer certificate",
  also when the browser, curl and PowerShell opened the same address.
