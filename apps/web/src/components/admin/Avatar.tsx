import styles from './admin.module.css';

const TONES = ['indigo', 'orange', 'teal', 'amber', 'pink', 'violet', 'sky'] as const;

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/** A person as a coloured circle; the same name always gets the same colour. */
export function Avatar({ name }: { name: string }) {
  const sum = [...name].reduce((n, c) => n + c.codePointAt(0)!, 0);
  return (
    <span aria-hidden className={styles.avatar} data-tone={TONES[sum % TONES.length]}>
      {initials(name)}
    </span>
  );
}
