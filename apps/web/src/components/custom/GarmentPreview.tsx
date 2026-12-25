import { useId } from 'react';
import type { Garment, LogoPlace, LogoSize, Pattern } from '@/lib/custom-made';

export type PreviewView = 'front' | 'back' | 'inside';

export interface PreviewDesign {
  garment: Garment;
  /** null = not chosen: drawn in a neutral cloth. */
  fabric: { color: string; pattern: Pattern } | null;
  styles: Record<string, string>;
  initials?: string | null;
  /** `src` is a data: URL; without it (a PDF) a marked frame shows the place. */
  logo?: { place: LogoPlace; size: LogoSize; src?: string } | null;
}

/** Which side a logo place is on. */
export const viewOfPlace = (place: LogoPlace): PreviewView =>
  place === 'back' || place === 'pocket' ? 'back' : place === 'inside' ? 'inside' : 'front';

/** The sides worth showing for a garment. */
export function viewsFor(garment: Garment): PreviewView[] {
  if (garment === 'OTHER') return ['front'];
  if (garment === 'TROUSERS' || garment === 'SHIRT') return ['front', 'back'];
  return ['front', 'back', 'inside'];
}

const NEUTRAL = '#a89c8c';
const LINING: Record<string, string> = { burgundy: '#6b1f2e', gold: '#b08d4c' };

/** Black or white seams, whichever shows on the cloth. */
function lineOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const light = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return light > 120 ? '#181512' : '#f5f2ec';
}

const HEIGHT: Record<Garment, number> = {
  SUIT: 700,
  JACKET: 440,
  TROUSERS: 470,
  WAISTCOAT: 420,
  SHIRT: 440,
  COAT: 590,
  OTHER: 440,
};

const SLEEVE =
  'M130 94C104 100 90 120 85 156L62 364C73 372 90 375 103 373L127 196C120 160 121 126 130 94Z';
const TROUSERS =
  'M142 0L258 0C267 80 268 170 262 400L211 400L200 128L189 400L138 400C132 170 133 80 142 0Z';

/** Torso from shoulder to hem, closed across the back or open to a V in front. */
function torso(hem: number, vee: number | null) {
  const neck = vee === null ? 'Q200 84 172 70' : `L200 ${vee}L172 70`;
  return `M172 70C158 82 145 88 130 94C120 130 121 160 127 196C134 232 135 262 127 300C121 330 116 ${hem - 40} 113 ${hem - 8}C142 ${hem + 2} 172 ${hem + 4} 200 ${hem}C228 ${hem + 4} 258 ${hem + 2} 287 ${hem - 8}C284 ${hem - 40} 279 330 273 300C265 262 266 232 273 196C279 160 280 130 270 94C255 88 242 82 228 70${neck}Z`;
}

const LAPELS: Record<string, (v: number) => string> = {
  notch: (v) => `M172 70L149 98L146 124L163 131L141 146L199 ${v}Z`,
  peak: (v) => `M172 70L149 98L147 126L160 134L126 121L139 156L199 ${v}Z`,
  shawl: (v) => `M172 70C150 92 140 120 143 152C150 186 172 ${v - 26} 199 ${v}Z`,
};

const LOGO_WIDTH: Record<LogoSize, number> = { small: 24, medium: 34, large: 46 };
const PLACE_AT: Record<LogoPlace, { x: number; y: number; scale: number }> = {
  chest: { x: 243, y: 176, scale: 1 },
  sleeve: { x: 97, y: 196, scale: 0.8 },
  cuff: { x: 82, y: 350, scale: 0.6 },
  back: { x: 200, y: 172, scale: 2.4 },
  inside: { x: 158, y: 216, scale: 1 },
  pocket: { x: 233, y: 66, scale: 0.9 },
};

/**
 * Where a chest logo of this width goes on a piece with lapels: right of the
 * widest lapel, left of the armhole, so lower the larger it is.
 */
const besideLapel = (width: number) => ({ x: 254, y: 168.5 + 1.39 * width, scale: 0.75 });

function ClothPattern({
  id,
  color,
  pattern,
  scale = 1,
}: {
  id: string;
  color: string;
  pattern: Pattern;
  scale?: number;
}) {
  const line = lineOn(color);
  return (
    <pattern
      id={id}
      width="16"
      height="16"
      patternUnits="userSpaceOnUse"
      patternTransform={scale === 1 ? undefined : `scale(${scale})`}
    >
      <rect width="16" height="16" fill={color} />
      {/* Close up, even a plain cloth shows its weave. */}
      {scale > 1 && (
        <path
          d="M0 2L2 0M0 4L4 0M0 6L6 0M0 8L8 0M0 10L10 0M0 12L12 0M0 14L14 0M0 16L16 0M2 16L16 2M4 16L16 4M6 16L16 6M8 16L16 8M10 16L16 10M12 16L16 12M14 16L16 14"
          stroke={line}
          strokeOpacity="0.14"
          strokeWidth="0.6"
        />
      )}
      {pattern === 'pinstripe' && (
        <path d="M4 0V16M12 0V16" stroke={line} strokeOpacity="0.32" strokeWidth="0.8" />
      )}
      {pattern === 'check' && (
        <path
          d="M0 4H16M0 6H16M4 0V16M6 0V16M12 0V16M0 12H16"
          stroke={line}
          strokeOpacity="0.22"
          strokeWidth="0.8"
        />
      )}
      {pattern === 'herringbone' && (
        <path
          d="M0 0L8 8L16 0M0 4L8 12L16 4M0 8L8 16L16 8M0 12L4 16M16 12L12 16M4 0L8 4L12 0"
          fill="none"
          stroke={line}
          strokeOpacity="0.25"
          strokeWidth="0.9"
        />
      )}
    </pattern>
  );
}

/** A piece of the cloth, for the fabric list. */
export function FabricSwatch({
  color,
  pattern,
  scale,
  className,
}: {
  color: string;
  pattern: Pattern;
  scale?: number;
  className?: string;
}) {
  const id = `swatch-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg aria-hidden className={className} width="100%" height="100%">
      <defs>
        <ClothPattern id={id} color={color} pattern={pattern} scale={scale} />
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** The piece as designed so far, drawn as a flat. A guide, not a promise of the exact cut. */
export function GarmentPreview({
  design,
  view,
  label,
  crop,
  className,
}: {
  design: PreviewDesign;
  view: PreviewView;
  /** Without one the drawing is decorative. */
  label?: string;
  /** A detail instead of the whole piece: "x y width height" on the drawing. */
  crop?: string;
  className?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { garment, styles } = design;
  const color = design.fabric?.color ?? NEUTRAL;
  const pattern = design.fabric?.pattern ?? 'plain';
  const line = lineOn(color);
  const cloth = `url(#cloth-${id})`;
  const seam = {
    fill: 'none',
    stroke: line,
    strokeOpacity: 0.42,
    strokeWidth: 1.4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  const piece = { fill: cloth, stroke: line, strokeOpacity: 0.32, strokeWidth: 1.2 };
  const height = HEIGHT[garment];
  const hem = garment === 'COAT' ? 548 : garment === 'WAISTCOAT' ? 352 : 402;

  const mirrored = (node: React.ReactNode) => (
    <g transform="translate(400 0) scale(-1 1)">{node}</g>
  );
  const button = (x: number, y: number, r = 4.5) => (
    <circle
      key={`${x}-${y}`}
      cx={x}
      cy={y}
      r={r}
      fill={line}
      fillOpacity={0.62}
      stroke={line}
      strokeOpacity={0.5}
    />
  );
  const sleeves = (
    <>
      <path d={SLEEVE} {...piece} />
      {mirrored(<path d={SLEEVE} {...piece} />)}
    </>
  );

  function trousers(back: boolean) {
    const cuffed = styles.hem === 'cuffed';
    return (
      <>
        <path d={TROUSERS} {...piece} />
        <path d="M141 16H259" {...seam} />
        {back ? (
          <>
            <path d="M200 16V128M156 52H184M216 52H244" {...seam} />
            {button(170, 60, 2.5)}
            {button(230, 60, 2.5)}
          </>
        ) : (
          <>
            <path
              d="M200 16V128M200 74C208 72 211 62 211 16M146 22L138 74M254 22L262 74"
              {...seam}
            />
            {styles.front === 'pleated' && (
              <path d="M168 16L170 66M178 16L179 54M232 16L230 66M222 16L221 54" {...seam} />
            )}
          </>
        )}
        <path
          d={`M165 ${back ? 90 : 76}L163 398M235 ${back ? 90 : 76}L237 398`}
          {...seam}
          strokeOpacity={0.2}
        />
        {cuffed && <path d="M138 384H190M210 384H262" {...seam} strokeWidth={2.4} />}
      </>
    );
  }

  function jacketFront() {
    const double = styles.closure === 'double';
    const v = styles.closure === 'one' ? 262 : double ? 248 : 240;
    const lapel = (LAPELS[styles.lapel ?? ''] ?? LAPELS.notch!)(v);
    const edge = double ? 238 : 200;
    const pocketY = garment === 'COAT' ? 344 : 316;
    const pocket =
      styles.pockets === 'patch' ? (
        <path
          d={`M140 ${pocketY}H180V${pocketY + 42}Q160 ${pocketY + 52} 140 ${pocketY + 42}Z`}
          {...seam}
        />
      ) : styles.pockets === 'jetted' ? (
        <path d={`M140 ${pocketY + 3}L180 ${pocketY}`} {...seam} strokeWidth={2.4} />
      ) : (
        <path
          d={`M140 ${pocketY + 3}L180 ${pocketY}L181 ${pocketY + 13}L141 ${pocketY + 16}Z`}
          {...seam}
        />
      );
    return (
      <>
        {/* Shirt and tie in the opening. */}
        <path d={`M168 68L200 ${v}L232 68Q200 92 168 68Z`} fill="#fbfaf7" />
        <path
          d={`M194 90H206L203 102L209 ${v - 34}L200 ${v - 6}L191 ${v - 34}L197 102Z`}
          fill="#181512"
        />
        <path
          d="M172 66L200 90L184 108L166 74ZM228 66L200 90L216 108L234 74Z"
          fill="#fff"
          stroke="#cfc7ba"
        />
        {sleeves}
        <path d={torso(hem, v)} {...piece} />
        <path d={`M200 ${v}L${edge} ${v + (double ? 14 : 0)}V${hem - 2}`} {...seam} />
        <path d={lapel} {...piece} strokeOpacity={0.6} />
        {mirrored(<path d={lapel} {...piece} strokeOpacity={0.6} />)}
        {pocket}
        {mirrored(pocket)}
        <path d="M252 180L269 176.5" {...seam} strokeWidth={2.4} />
        {double
          ? [268, 304].flatMap((y) => [button(176, y), button(224, y)])
          : styles.closure === 'one'
            ? button(204, v + 8)
            : [button(204, v + 8), button(204, v + 46)]}
        {[338, 350, 362].map((y) => button(316, y, 2.4))}
      </>
    );
  }

  function back() {
    return (
      <>
        {sleeves}
        <path d={torso(hem, null)} {...piece} />
        <path d="M172 70Q200 84 228 70" {...seam} />
        {garment !== 'WAISTCOAT' && <path d={`M200 78V${hem}`} {...seam} strokeOpacity={0.25} />}
        {styles.vents === 'center' && (
          <path d={`M200 ${hem - 84}V${hem}`} {...seam} strokeWidth={3} />
        )}
        {styles.vents === 'side' && (
          <path
            d={`M146 ${hem - 84}L140 ${hem - 2}M254 ${hem - 84}L260 ${hem - 2}`}
            {...seam}
            strokeWidth={3}
          />
        )}
      </>
    );
  }

  function inside() {
    const lining = LINING[styles.lining ?? ''] ?? color;
    const onLining = lineOn(lining);
    return (
      <>
        {garment !== 'WAISTCOAT' && sleeves}
        <path d={torso(hem, null)} {...piece} />
        <path
          d={`M168 82C156 92 148 96 140 102C132 134 132 160 138 196C144 232 146 262 138 300C132 330 128 ${hem - 40} 126 ${hem - 20}H274C272 ${hem - 40} 268 330 262 300C254 262 256 232 262 196C268 160 268 134 260 102C252 96 244 92 232 82Q200 96 168 82Z`}
          fill={lining}
          stroke={onLining}
          strokeOpacity={0.3}
        />
        <path d={`M200 92V${hem - 20}`} stroke={onLining} strokeOpacity={0.2} />
        <path d="M222 190H250" stroke={onLining} strokeOpacity={0.6} strokeWidth={2.4} />
        <rect x="178" y="98" width="44" height="17" rx="1.5" fill="#181512" />
        <text
          x="200"
          y="109.5"
          textAnchor="middle"
          fontSize="6.5"
          letterSpacing="1.6"
          fill="#f5f2ec"
        >
          ROSSETI
        </text>
        {design.initials && (
          <text
            x="236"
            y="216"
            textAnchor="middle"
            fontSize="17"
            fontStyle="italic"
            fontFamily="var(--font-serif)"
            fill={onLining}
          >
            {design.initials}
          </text>
        )}
      </>
    );
  }

  function shirt(isBack: boolean) {
    const collar =
      styles.collar === 'band'
        ? 'M174 66Q200 86 226 66L228 76Q200 98 172 76Z'
        : styles.collar === 'cutaway'
          ? 'M172 64L200 88L170 106L156 78ZM228 64L200 88L230 106L244 78Z'
          : 'M172 64L200 88L186 118L160 80ZM228 64L200 88L214 118L240 80Z';
    const french = styles.cuffs === 'french';
    const cuff = (
      <>
        <path d={french ? 'M66 326L108 334' : 'M64 344L105 352'} {...seam} />
        {button(french ? 84 : 96, french ? 352 : 362, french ? 3.5 : 2.4)}
      </>
    );
    return (
      <>
        {sleeves}
        {cuff}
        {mirrored(cuff)}
        <path d={torso(400, null)} {...piece} />
        {isBack ? (
          <path
            d="M136 122Q200 134 264 122M192 129V390M208 129V390"
            {...seam}
            strokeOpacity={0.3}
          />
        ) : (
          <>
            <path d="M192 96V400M208 96V400" {...seam} />
            {[122, 164, 206, 248, 290, 332].map((y) => button(200, y, 3))}
            <path d="M224 160H262V194L243 204L224 194Z" {...seam} />
          </>
        )}
        <path
          d={isBack ? 'M172 68Q200 50 228 68Q200 84 172 68Z' : collar}
          {...piece}
          strokeOpacity={0.6}
        />
        {design.initials && !isBack && (
          <text x="86" y="340" textAnchor="middle" fontSize="10" fontStyle="italic" fill={line}>
            {design.initials}
          </text>
        )}
      </>
    );
  }

  const waistcoatFront = (
    <>
      <path d="M168 68L200 214L232 68Q200 92 168 68Z" fill="#fbfaf7" />
      <path d="M194 90H206L203 102L209 180L200 208L191 180L197 102Z" fill="#181512" />
      <path
        d="M172 70L150 92C148 130 138 158 128 190C134 232 135 262 130 312L128 352L172 384L200 356L228 384L272 352L270 312C265 262 266 232 272 190C262 158 252 130 250 92L228 70L200 214Z"
        {...piece}
      />
      <path d="M200 214V356M140 300L176 294M260 300L224 294M226 196L250 192" {...seam} />
      {[226, 254, 282, 310, 338].map((y) => button(204, y, 3.6))}
    </>
  );

  const other = (
    <g {...seam} stroke="#6e5d4f" strokeOpacity={0.8}>
      <path d="M200 78V66C200 56 214 56 214 46C214 34 196 32 192 44M200 78L104 134Q92 144 106 148H294Q308 144 296 134Z" />
      <path
        d="M126 148L112 372Q200 396 288 372L274 148M112 372L74 356L104 160M288 372L326 356L296 160"
        strokeDasharray="6 7"
      />
    </g>
  );

  let drawing: React.ReactNode;
  if (garment === 'OTHER') drawing = other;
  else if (garment === 'TROUSERS')
    drawing = <g transform="translate(0 36)">{trousers(view === 'back')}</g>;
  else if (garment === 'SHIRT') drawing = shirt(view === 'back');
  else if (view === 'inside') drawing = inside();
  else if (garment === 'WAISTCOAT') {
    drawing =
      view === 'back' ? (
        <>
          <path d={torso(352, null)} {...piece} />
          <path d="M150 268L190 274H210L250 268M196 268H204V280H196Z" {...seam} />
        </>
      ) : (
        waistcoatFront
      );
  } else {
    drawing = (
      <>
        {garment === 'SUIT' && (
          <g transform="translate(0 350) scale(1 .82)">{trousers(view === 'back')}</g>
        )}
        {view === 'back' ? back() : jacketFront()}
      </>
    );
  }

  const logo = design.logo && viewOfPlace(design.logo.place) === view ? design.logo : null;
  let mark: React.ReactNode = null;
  if (logo) {
    const lapels = garment === 'SUIT' || garment === 'JACKET' || garment === 'COAT';
    const at =
      logo.place === 'chest' && lapels
        ? besideLapel(LOGO_WIDTH[logo.size] * 0.75)
        : PLACE_AT[logo.place];
    const w = LOGO_WIDTH[logo.size] * at.scale;
    const x = at.x - w / 2;
    // A shirt's chest logo sits on the pocket; trousers are drawn 36 lower.
    const y = at.y + (logo.place === 'pocket' ? 36 : 0) - w / 2;
    mark = logo.src ? (
      <image
        href={logo.src}
        x={x}
        y={y}
        width={w}
        height={w}
        preserveAspectRatio="xMidYMid meet"
        data-testid="logo-mark"
      />
    ) : (
      <g data-testid="logo-mark">
        <rect
          x={x}
          y={y + w * 0.25}
          width={w}
          height={w / 2}
          fill="#fbfaf7"
          stroke="#181512"
          strokeDasharray="3 2"
        />
        <text
          x={at.x}
          y={y + w * 0.5 + w * 0.09}
          textAnchor="middle"
          fontSize={w * 0.26}
          fill="#181512"
        >
          LOGO
        </text>
      </g>
    );
  }

  // Suits show the jacket alone inside: the trousers would only make it smaller.
  const box = garment === 'SUIT' && view === 'inside' ? 440 : height;
  return (
    <svg
      viewBox={crop ?? `30 30 340 ${box - 30}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      className={className}
    >
      <defs>
        <ClothPattern id={`cloth-${id}`} color={color} pattern={pattern} />
      </defs>
      {drawing}
      {mark}
    </svg>
  );
}
