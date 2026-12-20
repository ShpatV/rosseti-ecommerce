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
      <h1
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: 'clamp(2.25rem, 4.5vw, 3.25rem)',
          fontStyle: 'italic',
          fontWeight: 400,
          lineHeight: 1.05,
          margin: 'var(--space-2) 0',
        }}
      >
        {title}
      </h1>
      {children}
    </div>
  );
}
