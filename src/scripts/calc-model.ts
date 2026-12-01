/** Trip economics used by the calculator (and to render its first state on the server). */
export interface TripInput {
  price: number;      // offer price, €
  loaded: number;     // loaded km
  empty: number;      // empty km to pickup
  cons: number;       // fuel consumption, l/100 km
  diesel: number;     // €/l
  tolls: number;      // € for the whole trip
  running: number;    // other running costs, €/km (driver, AdBlue, tyres, maintenance)
  target: number;     // target margin, % of price
}

export interface TripResult {
  km: number; fuel: number; running: number; tolls: number; cost: number;
  margin: number; pct: number; perKm: number; perLoaded: number; costKm: number;
  minPrice: number; verdict: 'go' | 'haggle' | 'skip';
}

export const PRESETS: Record<string, TripInput & { label: string }> = {
  'rtm-sof': { label: 'Rotterdam to Sofia', price: 2980, loaded: 2210, empty: 85, cons: 31, diesel: 1.58, tolls: 620, running: 0.35, target: 12 },
  'ham-mil': { label: 'Hamburg to Milan', price: 2150, loaded: 1290, empty: 40, cons: 31, diesel: 1.58, tolls: 480, running: 0.35, target: 12 },
  'bou-ham': { label: 'Burgas to Hamburg', price: 2650, loaded: 2450, empty: 60, cons: 31, diesel: 1.58, tolls: 480, running: 0.35, target: 12 },
  'poz-lyo': { label: 'Poznań to Lyon', price: 1790, loaded: 1520, empty: 120, cons: 31, diesel: 1.58, tolls: 450, running: 0.35, target: 12 },
};

const n = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

export function compute(i: TripInput): TripResult {
  const km = n(i.loaded) + n(i.empty);
  const fuel = (km * n(i.cons) / 100) * n(i.diesel);
  const running = km * n(i.running);
  const tolls = n(i.tolls);
  const cost = fuel + running + tolls;
  const price = n(i.price);
  const margin = price - cost;
  const pct = price > 0 ? (margin / price) * 100 : 0;
  const target = Math.min(Math.max(n(i.target), 0), 60);
  const minPrice = Math.ceil(cost / (1 - target / 100));
  const verdict = margin < 0 ? 'skip' : pct >= target ? 'go' : 'haggle';
  return {
    km, fuel, running, tolls, cost, margin, pct,
    perKm: km > 0 ? price / km : 0,
    perLoaded: n(i.loaded) > 0 ? price / n(i.loaded) : 0,
    costKm: km > 0 ? cost / km : 0,
    minPrice, verdict,
  };
}

const eur0 = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmt = {
  eur: (v: number) => eur0.format(Math.round(v)).replace('-', '−'),
  eur2: (v: number) => eur2.format(v),
  pct: (v: number) => `${v.toFixed(1).replace('-', '−')}%`,
};

export const VERDICT_TEXT = { go: 'Worth driving', haggle: 'Negotiate', skip: 'Skip this load' } as const;

export function advice(r: TripResult, i: TripInput): string {
  const t = Math.min(Math.max(n(i.target), 0), 60);
  if (r.verdict === 'go') {
    const room = Math.max(0, n(i.price) - r.minPrice);
    return room > 0 ? `This offer clears your ${t}% target by ${fmt.eur(room)}.` : `This offer just meets your ${t}% target.`;
  }
  if (r.verdict === 'haggle') return `Counter at ${fmt.eur(r.minPrice)} or more to reach your ${t}% target.`;
  return `At this price the trip loses ${fmt.eur(-r.margin)}. Your ${t}% target needs ${fmt.eur(r.minPrice)}.`;
}
