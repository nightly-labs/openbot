const PROVIDER_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "hotmail.co.uk",
  "hotmail.fr",
  "outlook.com",
  "yahoo.com",
  "yahoo.co.uk",
  "yahoo.fr",
  "icloud.com",
  "protonmail.com",
  "proton.me",
] as const;

const REAL_NEIGHBOR_DOMAINS: ReadonlySet<string> = new Set([
  "mail.com",
  "email.com",
  "ymail.com",
  "gmx.com",
  "cloud.com",
  "wahoo.com",
  "hotmail.co.jp",
  "hotmail.de",
  "hotmail.it",
  "hotmail.es",
  "hotmail.be",
  "hotmail.fi",
  "hotmail.gr",
  "yahoo.gr",
  "outlook.fr",
  "outlook.de",
  "outlook.es",
  "outlook.it",
  "outlook.jp",
  "yahoo.co.in",
  "yahoo.co.jp",
  "yahoo.ca",
  "yahoo.de",
  "yahoo.es",
  "yahoo.it",
  "live.co.uk",
  "live.co.za",
]);

const MAX_TYPO_DOMAIN_LENGTH = 64;

export function mistypedMailDomainSuggestion(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const domain = email.slice(at + 1).toLowerCase();
  if (domain.length > MAX_TYPO_DOMAIN_LENGTH || REAL_NEIGHBOR_DOMAINS.has(domain)) return null;
  if (PROVIDER_DOMAINS.some((provider) => provider === domain)) return null;
  const intended = PROVIDER_DOMAINS.find((provider) => isOneEditAway(domain, provider));
  return intended ? `${email.slice(0, at)}@${intended}` : null;
}

function isOneEditAway(typed: string, intended: string): boolean {
  if (Math.abs(typed.length - intended.length) > 1) return false;
  if (typed.length === intended.length) return isOneSubstitutionOrTransposition(typed, intended);
  const [shorter, longer] = typed.length < intended.length ? [typed, intended] : [intended, typed];
  let index = 0;
  while (index < shorter.length && shorter[index] === longer[index]) index += 1;
  return shorter.slice(index) === longer.slice(index + 1);
}

function isOneSubstitutionOrTransposition(typed: string, intended: string): boolean {
  const differences: number[] = [];
  for (let index = 0; index < typed.length; index += 1) {
    if (typed[index] !== intended[index]) differences.push(index);
    if (differences.length > 2) return false;
  }
  if (differences.length === 1) return true;
  const [first, second] = differences;
  if (differences.length !== 2 || first === undefined || second === undefined) return false;
  return second === first + 1 && typed[first] === intended[second] && typed[second] === intended[first];
}
