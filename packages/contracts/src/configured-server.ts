import { BILLING_CURRENCIES, type BillingCurrency } from "./billing";

export const machines = [
  { product: "VPS04", cpu: 12, ram: 48, disk: 400 },
  { product: "VPS05", cpu: 16, ram: 64, disk: 500 },
  { product: "VPS06", cpu: 24, ram: 120, disk: 600 },
] as const;
export const disks = [0, 100, 200, 500, 1000] as const;
const usa = {
  currency: "usd",
  base: { 12: 4055, 16: 6005, 24: 9795 },
  disk: { 0: 0, 100: 333, 200: 665, 500: 1663, 1000: 3326 },
} as const;

export const locations = [
  {
    city: "billing.custom.city.amsterdam",
    country: "NL",
    code: "AMS-01",
    regionalProbe: "nl.object-storage.io",
    currency: "eur",
    base: { 12: 2970, 16: 4400, 24: 8499 },
    disk: { 0: 0, 100: 300, 200: 600, 500: 1500, 1000: 3000 },
  },
  {
    city: "billing.custom.city.london",
    country: "GB",
    code: "LON-01",
    regionalProbe: "uk.object-storage.io",
    currency: "gbp",
    base: { 12: 3015, 16: 4450, 24: 7650 },
    disk: { 0: 0, 100: 252, 200: 505, 500: 1262, 1000: 2524 },
  },
  {
    city: "billing.custom.city.losAngeles",
    country: "US",
    code: "LAX-12",
    regionalProbe: "lax-ca-us-ping.vultr.com",
    ...usa,
  },
  {
    city: "billing.custom.city.montreal",
    country: "CA",
    code: "MTL-02",
    regionalProbe: "ca.object-storage.io",
    currency: "cad",
    base: { 12: 6499, 16: 8499, 24: 13599 },
    disk: { 0: 0, 100: 448, 200: 896, 500: 2241, 1000: 4482 },
  },
  {
    city: "billing.custom.city.sanFrancisco",
    country: "US",
    code: "SFO-12",
    regionalProbe: "sjo-ca-us-ping.vultr.com",
    ...usa,
  },
  {
    city: "billing.custom.city.sydney",
    country: "AU",
    code: "SYD-12",
    regionalProbe: "syd-au-ping.vultr.com",
    currency: "aud",
    base: { 12: 9799, 16: 11999, 24: 18799 },
    disk: { 0: 0, 100: 536, 200: 1072, 500: 2681, 1000: 5361 },
  },
  {
    city: "billing.custom.city.tokyo",
    country: "JP",
    code: "TYO-11",
    regionalProbe: "hnd-jp-ping.vultr.com",
    currency: "jpy",
    base: { 12: 6800, 16: 10100, 24: 18000 },
    disk: { 0: 0, 100: 476, 200: 952, 500: 2380, 1000: 4759 },
  },
  {
    city: "billing.custom.city.washington",
    country: "US",
    code: "WDC-02",
    regionalProbe: "us.object-storage.io",
    ...usa,
  },
] as const;

export type Location = (typeof locations)[number];
export type Machine = (typeof machines)[number];
export type ExtraStorage = (typeof disks)[number];

const unitsPerEuro = {
  eur: 1,
  usd: 1.0754,
  gbp: 0.83538,
  cad: 1.5507,
  aud: 1.6583,
  jpy: 174.07,
  pln: 4.4663,
  brl: 6.2002,
};

export function monthlyPrice(location: Location, currency: BillingCurrency, base: number, disk = 0) {
  const scale = location.currency === "jpy" ? 1 : 100;
  const rate = unitsPerEuro[currency] / unitsPerEuro[location.currency] / scale;
  const serverPrice = Math.round((base * 8 * rate) / 10) * 10;
  const storagePrice = Math.round(disk * 4 * rate);
  return (serverPrice + storagePrice) * 100;
}

export function serverConfiguration(
  location: Location,
  machine: Machine,
  disk: ExtraStorage,
  currency: BillingCurrency,
) {
  return `${location.code}.${machine.cpu}.${disk}.${currency}`;
}

export function parseConfiguredServer(value: unknown) {
  if (typeof value !== "string") return null;
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const location = locations.find((item) => item.code === parts[0]);
  const machine = machines.find((item) => String(item.cpu) === parts[1]);
  const disk = disks.find((item) => String(item) === parts[2]);
  const currency = BILLING_CURRENCIES.find((item) => item === parts[3]);
  if (!location || !machine || disk === undefined || !currency) return null;
  const amount = monthlyPrice(location, currency, location.base[machine.cpu], location.disk[disk]);
  return { location, machine, disk, currency, amount, storageGb: machine.disk + disk };
}
