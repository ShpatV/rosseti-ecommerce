/** Lines on the figure per measurement; the active one is drawn strong. */
const LINES: Record<string, string> = {
  neck: 'M86 62Q100 70 114 62',
  shoulder: 'M60 80Q100 70 140 80',
  chest: 'M68 112Q100 124 132 112',
  biceps: 'M49 122Q58 128 67 124',
  sleeve: 'M58 82L42 208',
  wrist: 'M35 204Q42 209 49 206',
  length: 'M106 62V222',
  waist: 'M74 156Q100 166 126 156',
  trouserWaist: 'M71 174Q100 184 129 174',
  hips: 'M66 204Q100 216 134 204',
  rise: 'M100 178V236',
  thigh: 'M66 250Q82 258 98 250',
  trouserLength: 'M137 176L128 396',
};

/** A plain figure that shows where the tape goes for the field being filled in. */
export function BodyFigure({
  active,
  fields,
  label,
  className,
}: {
  active?: string;
  fields: string[];
  label: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 200 420" role="img" aria-label={label} className={className}>
      <g
        fill="var(--color-surface)"
        stroke="var(--color-control)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      >
        <ellipse cx="100" cy="32" rx="16" ry="21" />
        <path d="M90 50V62C82 72 66 72 58 80C48 90 48 112 44 144L32 210C30 226 40 230 45 214L60 152L68 112C70 140 76 148 73 168C66 190 62 214 66 250L74 330L76 396C72 406 92 408 93 398L96 320L100 244L104 320L107 398C108 408 128 406 124 396L126 330L134 250C138 214 134 190 127 168C124 148 130 140 132 112L140 152L155 214C160 230 170 226 168 210L156 144C152 112 152 90 142 80C134 72 118 72 110 62V50" />
      </g>
      <g fill="none" strokeLinecap="round">
        {fields.map((f) =>
          LINES[f] ? (
            <path
              key={f}
              d={LINES[f]}
              stroke={f === active ? 'var(--color-danger)' : 'var(--color-accent)'}
              strokeWidth={f === active ? 4 : 1.25}
              strokeDasharray={f === active ? undefined : '3 4'}
              data-active={f === active || undefined}
            />
          ) : null,
        )}
      </g>
    </svg>
  );
}
