import { fittingShape } from '@/lib/fittingGeometry';

// Plan view of a shaped BTO / DBTO / supply plenum. Drawn unflipped: the part's box is mirrored with it.
export default function FittingPlan({ item }) {
  const { w, d, outline, ports, sizes } = fittingShape(item);
  const path = `M${outline.map((p) => `${p.x} ${p.y}`).join(' L')} Z`;
  return (
    <svg data-fitting-plan={item.type} viewBox={`0 0 ${w} ${d}`} width="100%" height="100%" preserveAspectRatio="none" overflow="visible" aria-hidden="true">
      <path d={path} fill="#e6ebf0" stroke="#3f5163" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {ports.map((p) => {
        // Swage line across each collar, 18 mm in from the mouth.
        const dia = sizes[p.id];
        if (!dia) return null;
        const a = (p.ang * Math.PI) / 180;
        const x = p.x - Math.cos(a) * 18;
        const y = p.y - Math.sin(a) * 18;
        const hx = (-Math.sin(a) * dia) / 2;
        const hy = (Math.cos(a) * dia) / 2;
        return <path key={p.id} d={`M${x - hx} ${y - hy} L${x + hx} ${y + hy}`} stroke="#7b8b9a" strokeWidth="1" vectorEffect="non-scaling-stroke" />;
      })}
    </svg>
  );
}
