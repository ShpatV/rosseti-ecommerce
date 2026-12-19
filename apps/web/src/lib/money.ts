const euro = new Intl.NumberFormat('sq-XK', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
});

/** Prices are stored as integer euro cents everywhere (no float rounding bugs). */
export function formatPrice(cents: number): string {
  // Normalise non-breaking spaces so output is identical on server and client.
  return euro.format(cents / 100).replace(/[\u00a0\u202f]/g, ' ');
}
