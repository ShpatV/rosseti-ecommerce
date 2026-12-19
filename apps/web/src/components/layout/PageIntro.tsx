/** Shared page heading so every page starts the same way. */
export function PageIntro({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div style={{ padding: 'var(--space-8) 0 var(--space-6)' }}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 style={{ fontSize: 'var(--text-xl)', margin: 'var(--space-2) 0' }}>{title}</h1>
      {children}
    </div>
  );
}
