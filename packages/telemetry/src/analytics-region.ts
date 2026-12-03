const EUROPEAN_COUNTRIES = new Set([
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
  "IS",
  "LI",
  "NO",
  "GB",
  "CH",
  "AX",
  "GF",
  "GP",
  "MQ",
  "RE",
  "YT",
  "MF",
  "BL",
  "PM",
  "GI",
  "JE",
  "GG",
  "IM",
  "FO",
  "GL",
  "SJ",
  "MC",
  "SM",
  "VA",
  "AD",
]);

const EUROPEAN_TIME_ZONES = new Set([
  "Africa/Ceuta",
  "Arctic/Longyearbyen",
  "Atlantic/Azores",
  "Atlantic/Canary",
  "Atlantic/Faeroe",
  "Atlantic/Faroe",
  "Atlantic/Jan_Mayen",
  "Atlantic/Madeira",
  "Atlantic/Reykjavik",
  "America/Cayenne",
  "America/Guadeloupe",
  "America/Marigot",
  "America/Martinique",
  "America/Miquelon",
  "America/Nuuk",
  "America/Godthab",
  "America/Danmarkshavn",
  "America/Scoresbysund",
  "America/St_Barthelemy",
  "America/Thule",
  "Asia/Famagusta",
  "Asia/Nicosia",
  "Indian/Mayotte",
  "Indian/Reunion",
]);

const EUROPEAN_LEGACY_TIME_ZONES = new Set([
  "CET",
  "EET",
  "Eire",
  "GB",
  "GB-Eire",
  "Iceland",
  "MET",
  "Poland",
  "Portugal",
  "WET",
]);

function isEuropeanCountry(countryCode: string | undefined): boolean {
  return countryCode !== undefined && EUROPEAN_COUNTRIES.has(countryCode.toUpperCase());
}

function isEuropeanTimeZone(timeZone: string | undefined): boolean {
  if (!timeZone) return false;
  return (
    timeZone.startsWith("Europe/") || EUROPEAN_TIME_ZONES.has(timeZone) || EUROPEAN_LEGACY_TIME_ZONES.has(timeZone)
  );
}

export function analyticsOnByDefault(countryCode: string | undefined, timeZone: string | undefined): boolean {
  return !isEuropeanCountry(countryCode) && !isEuropeanTimeZone(timeZone);
}
