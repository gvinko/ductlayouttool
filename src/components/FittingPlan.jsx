import { COLLAR, fittingShape } from '@/lib/fittingGeometry';

// Plan view of a shaped BTO / DBTO / supply plenum. Drawn unflipped: the part's box is mirrored with it.
export default function FittingPlan({ item }) {
  const { w, d, outline, ports, sizes } = fittingShape(item);
  const path = `M${outline.map((p) => `${p.x} ${p.y}`).join(' L')} Z`;
  return (
    <svg data-fitting-plan={item.type} viewBox={`0 0 ${w} ${d}`} width="100%" height="100%" preserveAspectRatio="none" overflow="visible" aria-hidden="true">
      <path d={path} fill="#e6ebf0" stroke="#3f5163" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {ports.map((p) => {
        // Round collar at each connection: lighter than the body, with a swage line near the mouth.
        const dia = sizes[p.id];
        if (!dia) return null;
        const a = (p.ang * Math.PI) / 180;
        const at = (back, side) => `${p.x - Math.cos(a) * back - Math.sin(a) * side} ${p.y - Math.sin(a) * back + Math.cos(a) * side}`;
        const h = dia / 2;
        return (
          <g key={p.id} fill="none" vectorEffect="non-scaling-stroke">
            <path d={`M${at(0, -h)} L${at(0, h)} L${at(COLLAR, h)} L${at(COLLAR, -h)} Z`} fill="#ffffff" stroke="#3f5163" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
            <path d={`M${at(22, -h)} L${at(22, h)}`} stroke="#94a3b8" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          </g>
        );
      })}
    </svg>
  );
}
