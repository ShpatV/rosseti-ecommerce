/** One CSV cell: quoted when needed, and safe to open in Excel (no formula injection). */
export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) || s.startsWith("'") ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Reads a CSV with a header row into one record per line. Takes commas or the
 * semicolons Excel writes in most of Europe, quoted fields and a byte order mark.
 */
export function parseCsv(text: string): Record<string, string>[] {
  const body = text.replace(/^\uFEFF/, '');
  const firstLine = body.split(/\r?\n/, 1)[0] ?? '';
  const separator = firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const endField = () => {
    // Undo what csvCell adds against formulas.
    row.push(field.trim().replace(/^'(?=[=+\-@])/, ''));
    field = '';
  };
  const endRow = () => {
    endField();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let i = 0; i < body.length; i += 1) {
    const c = body[i]!;
    if (quoted) {
      if (c !== '"') field += c;
      else if (body[i + 1] === '"') field += body[++i];
      else quoted = false;
    } else if (c === '"' && !field.trim()) {
      field = '';
      quoted = true;
    } else if (c === separator) endField();
    else if (c === '\n') endRow();
    else if (c !== '\r') field += c;
  }
  endRow();

  const [header = [], ...lines] = rows;
  const names = header.map((h) => h.toLowerCase());
  return lines.map((cells) => Object.fromEntries(names.map((n, i) => [n, cells[i] ?? ''])));
}
