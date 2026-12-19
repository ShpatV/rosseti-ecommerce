/**
 * Prices are stored as integer euro cents everywhere (no float rounding bugs).
 * Formatted by hand, not with Intl: browsers ship different locale data, and
 * a server/client mismatch would break hydration. Format: 1.234,56 €
 */
export function formatPrice(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  const euros = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const rest = String(abs % 100).padStart(2, '0');
  return `${sign}${euros},${rest} €`;
}
