export type RawSearchParams = Record<string, string | string[] | undefined>;

export function toURLSearchParams(sp: RawSearchParams): URLSearchParams {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    for (const value of Array.isArray(v) ? v : v ? [v] : []) p.append(k, value);
  }
  return p;
}
