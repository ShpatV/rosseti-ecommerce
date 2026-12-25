export interface ScoredProduct {
  id: string;
  categoryId: string | null;
  score: number;
}

/** Every fourth place goes to another category, so the row doesn't get boring. */
const OTHER_EVERY = 4;

/** `rows` best first. Returns the ids to show, in order. */
export function mixCategories(rows: ScoredProduct[], limit: number): string[] {
  const favourite = rows[0]?.categoryId;
  const main = rows.filter((r) => r.categoryId === favourite);
  const others = rows.filter((r) => r.categoryId !== favourite);
  const picked: string[] = [];
  while (picked.length < limit && (main.length || others.length)) {
    const wantOther = (picked.length + 1) % OTHER_EVERY === 0;
    const next = (wantOther ? others.shift() : main.shift()) ?? main.shift() ?? others.shift();
    if (next) picked.push(next.id);
  }
  return picked;
}
