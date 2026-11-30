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

const LOCATED_REGIONS = new Set(["Africa", "America", "Asia", "Atlantic", "Australia", "Indian", "Pacific"]);

function isEuropeanCountry(countryCode: string | undefined): boolean {
  return countryCode !== undefined && EUROPEAN_COUNTRIES.has(countryCode.toUpperCase());
}

function isOutsideEuropeTimeZone(timeZone: string | undefined): boolean {
  if (!timeZone || EUROPEAN_TIME_ZONES.has(timeZone)) return false;
  const region = timeZone.split("/", 1)[0];
  return region !== undefined && region !== timeZone && LOCATED_REGIONS.has(region);
}

export function analyticsOnByDefault(countryCode: string | undefined, timeZone: string | undefined): boolean {
  return !isEuropeanCountry(countryCode) && isOutsideEuropeTimeZone(timeZone);
}
