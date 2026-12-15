// @ts-nocheck
// Copied from the landing repo (vite-react-template1/src/invites) so the studio preview renders
// exactly what guests get at dalaillama.in/w/<link>. Keep the two copies in step.
// The 20 invitation looks come from the backend as data (inv_template.spec: motif, motion, fonts,
// palettes). This file turns that data into visuals: an SVG ornament per motif, a layout family,
// and a CSS motion. A creator's new template reuses these building blocks by naming them.

const LAYOUTS = {
  "film-poster": "poster",
  "comic-panels": "comic",
  "boarding-pass": "ticket",
  "tv-test-card": "tv",
  constellation: "starry",
};
export const layoutOf = (motif) => LAYOUTS[motif] || "classic";

// Particles that drift over the page for a few motions.
const PARTICLES = {
  "petal-fall": { glyph: "❀", count: 14 },
  bloom: { glyph: "✿", count: 10 },
  "mirror-sparkle": { glyph: "✦", count: 18 },
  "gold-shimmer": { glyph: "✧", count: 12 },
  "lantern-glow": { glyph: "☾", count: 6 },
  "star-draw": { glyph: "✶", count: 24 },
  "lamp-glow": { glyph: "•", count: 16 },
};
export const particlesOf = (motion) => PARTICLES[motion] || null;

export function fontsHref(fonts = []) {
  const families = fonts.filter(Boolean).map((f) => "family=" + f.trim().replace(/ /g, "+") + ":wght@400;700");
  return families.length ? `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap` : null;
}

/** Colours: [deep, accent, paper]. Falls back to the template's first palette. */
export function paletteOf(spec, name) {
  const palettes = spec?.palettes || {};
  const colours = palettes[name] || Object.values(palettes)[0] || ["#3b0a2a", "#d4af37", "#fffaf2"];
  return { deep: colours[0], accent: colours[1], paper: colours[2] };
}

// ---- ornaments --------------------------------------------------------------------------------

const ring = (n, r, draw) => Array.from({ length: n }, (_, i) => draw((360 / n) * i, r, i));

function Mandala({ c, petals = 12 }) {
  return (
    <g>
      {ring(petals, 0, (a, _, i) => (
        <ellipse key={i} cx="60" cy="30" rx="7" ry="20" transform={`rotate(${a} 60 60)`} fill="none" stroke={c} strokeWidth="1.6" />
      ))}
      <circle cx="60" cy="60" r="12" fill="none" stroke={c} strokeWidth="2" />
      <circle cx="60" cy="60" r="4" fill={c} />
    </g>
  );
}

function Arch({ c, inner = true }) {
  return (
    <g fill="none" stroke={c} strokeWidth="2">
      <path d="M15 115 V55 Q15 10 60 6 Q105 10 105 55 V115" />
      {inner && <path d="M28 115 V60 Q28 24 60 20 Q92 24 92 60 V115" strokeDasharray="3 4" />}
      <path d="M60 2 l4 6 -4 6 -4 -6z" fill={c} />
    </g>
  );
}

function Lamp({ c }) {
  return (
    <g fill="none" stroke={c} strokeWidth="2">
      <path className="inv-flame" d="M60 18 Q68 32 60 42 Q52 32 60 18z" fill={c} />
      <path d="M38 50 H82 L74 62 H46z" />
      <path d="M60 62 V96 M44 100 H76 M50 96 H70" />
    </g>
  );
}

function DotGrid({ c, loops = true }) {
  const dots = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) dots.push(<circle key={`${x}${y}`} cx={20 + x * 20} cy={20 + y * 20} r="2.4" fill={c} />);
  return (
    <g>
      {dots}
      {loops && <path className="inv-draw" d="M20 60 Q40 20 60 60 T100 60 M60 20 Q100 40 60 60 T60 100" fill="none" stroke={c} strokeWidth="2" />}
    </g>
  );
}

function Swirls({ c }) {
  return (
    <g fill="none" stroke={c} strokeWidth="2" className="inv-draw">
      {ring(6, 0, (a, _, i) => <path key={i} d="M60 60 q10 -24 0 -40 q-8 10 0 20" transform={`rotate(${a} 60 60)`} />)}
      <circle cx="60" cy="60" r="6" fill={c} />
    </g>
  );
}

function Diamonds({ c }) {
  return (
    <g fill={c} opacity="0.95">
      {ring(8, 0, (a, _, i) => <path key={i} d="M60 14 l7 14 -7 14 -7 -14z" transform={`rotate(${a} 60 60)`} />)}
      <path d="M60 46 l14 14 -14 14 -14 -14z" fill="none" stroke={c} strokeWidth="2" />
    </g>
  );
}

function Feather({ c }) {
  return (
    <g fill="none" stroke={c} strokeWidth="2">
      <path d="M60 112 Q58 70 60 20" />
      <ellipse cx="60" cy="40" rx="22" ry="30" />
      <ellipse cx="60" cy="40" rx="11" ry="15" fill={c} opacity="0.35" />
      <circle cx="60" cy="40" r="5" fill={c} />
    </g>
  );
}

function Crescent({ c }) {
  return (
    <g>
      <mask id="inv-crescent">
        <rect width="120" height="120" fill="#fff" />
        <circle cx="72" cy="52" r="32" fill="#000" />
      </mask>
      <circle cx="58" cy="60" r="38" fill={c} mask="url(#inv-crescent)" />
      <path d="M92 40 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z" fill={c} />
    </g>
  );
}

function Florals({ c }) {
  return (
    <g>
      {[[40, 50], [80, 50], [60, 82]].map(([x, y], i) => (
        <g key={i} className="inv-bloom" style={{ animationDelay: `${i * 0.25}s`, transformOrigin: `${x}px ${y}px` }}>
          {ring(5, 0, (a, _, j) => <ellipse key={j} cx={x} cy={y - 10} rx="6" ry="10" transform={`rotate(${a} ${x} ${y})`} fill={c} opacity="0.55" />)}
          <circle cx={x} cy={y} r="4" fill={c} />
        </g>
      ))}
    </g>
  );
}

function Stars({ c }) {
  const pts = [[20, 30], [45, 18], [70, 40], [95, 22], [80, 75], [40, 80], [60, 100]];
  return (
    <g>
      <path className="inv-draw" d={"M" + pts.map((p) => p.join(" ")).join(" L")} fill="none" stroke={c} strokeWidth="1" opacity="0.7" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 2.5 : 3.5} fill={c} className="inv-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />)}
    </g>
  );
}

function Temple({ c }) {
  return (
    <g fill="none" stroke={c} strokeWidth="2">
      <path d="M60 6 L80 40 H40z" fill={c} opacity="0.35" />
      <path d="M30 40 H90 V52 H30z M36 52 V108 M84 52 V108 M52 52 V108 M68 52 V108 M24 108 H96" />
      <circle cx="60" cy="24" r="4" fill={c} />
    </g>
  );
}

function Border({ c }) {
  return (
    <g fill="none" stroke={c} strokeWidth="2">
      <rect x="10" y="10" width="100" height="100" rx="6" />
      <rect x="18" y="18" width="84" height="84" rx="4" strokeDasharray="2 5" />
      <circle cx="60" cy="60" r="16" />
      <path d="M60 44 V76 M44 60 H76" />
    </g>
  );
}

const ORNAMENTS = {
  ganesha: Mandala,
  jharokha: Arch,
  "arch-garden": (p) => <Arch {...p} inner={false} />,
  nilavilakku: Lamp,
  kolam: DotGrid,
  alpona: Swirls,
  bandhani: (p) => <DotGrid {...p} loops={false} />,
  phulkari: Diamonds,
  "peacock-pallu": Feather,
  "jaali-crescent": Crescent,
  "saffron-border": Border,
  "white-florals": Florals,
  "watercolour-florals": Florals,
  constellation: Stars,
  "temple-relief": Temple,
};

export function Ornament({ motif, colour, size = 120, className = "" }) {
  const Shape = ORNAMENTS[motif];
  if (!Shape) return null;
  return (
    <svg className={`inv-ornament ${className}`} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <Shape c={colour} />
    </svg>
  );
}
