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

const KNOWN_TYPO_DOMAINS: ReadonlyMap<string, string> = new Map([
  ["gmial.com", "gmail.com"],
  ["gamil.com", "gmail.com"],
  ["gmai.com", "gmail.com"],
  ["gmal.com", "gmail.com"],
  ["gmil.com", "gmail.com"],
  ["gmaill.com", "gmail.com"],
  ["gmali.com", "gmail.com"],
  ["gmeil.com", "gmail.com"],
  ["gmsil.com", "gmail.com"],
  ["gnail.com", "gmail.com"],
  ["gmail.co", "gmail.com"],
  ["gmail.con", "gmail.com"],
  ["gmail.cm", "gmail.com"],
  ["gmail.om", "gmail.com"],
  ["gmail.comm", "gmail.com"],
  ["gmail.cpm", "gmail.com"],
  ["gmail.vom", "gmail.com"],
  ["gmail.xom", "gmail.com"],
  ["gmail.ocm", "gmail.com"],
  ["googlemail.co", "googlemail.com"],
  ["hotmial.com", "hotmail.com"],
  ["hotmal.com", "hotmail.com"],
  ["hotmai.com", "hotmail.com"],
  ["hotmil.com", "hotmail.com"],
  ["hotmaill.com", "hotmail.com"],
  ["homail.com", "hotmail.com"],
  ["hotmail.co", "hotmail.com"],
  ["hotmail.con", "hotmail.com"],
  ["outlok.com", "outlook.com"],
  ["outllok.com", "outlook.com"],
  ["outloo.com", "outlook.com"],
  ["outlook.co", "outlook.com"],
  ["outlook.con", "outlook.com"],
  ["yaho.com", "yahoo.com"],
  ["yahooo.com", "yahoo.com"],
  ["yhaoo.com", "yahoo.com"],
  ["yahoo.co", "yahoo.com"],
  ["yahoo.con", "yahoo.com"],
  ["iclod.com", "icloud.com"],
  ["icoud.com", "icloud.com"],
  ["iclould.com", "icloud.com"],
  ["icloud.co", "icloud.com"],
  ["icloud.con", "icloud.com"],
  ["protonmail.co", "protonmail.com"],
  ["proton.co", "proton.me"],
]);

const MAX_TYPO_DOMAIN_LENGTH = 64;

export interface MailDomainTypo {
  readonly suggestion: string;
  readonly known: boolean;
}

export function mailDomainTypo(email: string): MailDomainTypo | null {
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const domain = email.slice(at + 1).toLowerCase();
  const knownIntended = KNOWN_TYPO_DOMAINS.get(domain);
  if (knownIntended) return { suggestion: `${email.slice(0, at)}@${knownIntended}`, known: true };
  if (domain.length > MAX_TYPO_DOMAIN_LENGTH || REAL_NEIGHBOR_DOMAINS.has(domain)) return null;
  if (PROVIDER_DOMAINS.some((provider) => provider === domain)) return null;
  const intended = PROVIDER_DOMAINS.find((provider) => isOneEditAway(domain, provider));
  return intended ? { suggestion: `${email.slice(0, at)}@${intended}`, known: false } : null;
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
