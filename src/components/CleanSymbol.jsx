// "Clean" plan symbols: small, quiet shapes for the on-screen design view (Cooledge-style).
// The CAD symbols (HvacSymbol and friends) stay for the CAD style and shop drawings.
// Each draws inside the part's real footprint box (viewBox 0 0 100 100, stretched to fit).
const LINE = '#64748b';
const FILL = '#e5e9ef';

export const CLEAN_TYPES = new Set(['bto', 'dbto', 'saplenum', 'raplenum', 'ductplate', 'zone', 'supply', 'return', 'reducer', 'cushion']);

export default function CleanSymbol({ type, spigots = 2, zoneColor }) {
  const common = { viewBox: '0 0 100 100', preserveAspectRatio: 'none', className: 'size-full overflow-visible', fill: 'none', 'aria-hidden': true };
  const nss = { vectorEffect: 'non-scaling-stroke' };
  switch (type) {
    case 'bto':
    case 'dbto':
    case 'reducer':
      // A fitting is a node on the run: small grey dot.
      return (
        <svg {...common} preserveAspectRatio="xMidYMid meet">
          <circle cx="50" cy="50" r="30" fill={FILL} stroke={LINE} strokeWidth="1.6" {...nss} />
          {type === 'dbto' && <circle cx="50" cy="50" r="11" fill={LINE} />}
        </svg>
      );
    case 'saplenum':
    case 'raplenum':
    case 'ductplate':
    case 'cushion': {
      const n = Math.max(1, Math.min(8, spigots || 2));
      return (
        <svg {...common}>
          <rect x="3" y="12" width="94" height="76" rx="10" fill={type === 'raplenum' ? '#fde8e8' : FILL} stroke={type === 'raplenum' ? '#b91c1c' : LINE} strokeWidth="1.6" {...nss} />
          {Array.from({ length: n }, (_, i) => (
            <circle key={i} cx={((i + 0.5) * 100) / n} cy="50" r="5" fill="#fff" stroke={LINE} strokeWidth="1.2" {...nss} />
          ))}
        </svg>
      );
    }
    case 'zone':
      // Zone damper: a ring in its zone colour with the blade across it.
      return (
        <svg {...common} preserveAspectRatio="xMidYMid meet">
          <circle cx="50" cy="50" r="34" fill="#fff" stroke={zoneColor || '#7c3aed'} strokeWidth="2.4" {...nss} />
          <path d="M26 74L74 26" stroke={zoneColor || '#7c3aed'} strokeWidth="2.4" strokeLinecap="round" {...nss} />
        </svg>
      );
    case 'supply':
      // Ceiling outlet: white disc with a fine ring.
      return (
        <svg {...common} preserveAspectRatio="xMidYMid meet">
          <circle cx="50" cy="50" r="44" fill="#fff" stroke={LINE} strokeWidth="1.6" {...nss} />
          <circle cx="50" cy="50" r="24" fill="none" stroke="#94a3b8" strokeWidth="1.2" {...nss} />
        </svg>
      );
    case 'return':
      return (
        <svg {...common}>
          <rect x="2" y="2" width="96" height="96" rx="4" fill="#fff" stroke="#b91c1c" strokeWidth="1.6" {...nss} />
          {[25, 50, 75].map((v) => <path key={v} d={`M${v} 10V90M10 ${v}H90`} stroke="#f2b8b5" strokeWidth="1" {...nss} />)}
        </svg>
      );
    default:
      return null;
  }
}
