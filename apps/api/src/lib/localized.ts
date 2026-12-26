/** The Albanian name for Albanian readers; English when it is empty or for everyone else. */
export function localName(locale: string, name: string, nameSq?: string | null): string {
  return (locale === 'sq' && nameSq?.trim()) || name;
}
