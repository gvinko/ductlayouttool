import { branchDiameters, branchEnvelope } from '@/lib/branchFitting';

// Original schematic metal fitting. All collar mouths meet the actual ports,
// unlike the inset toolbar icon. Body dimensions are intentionally approximate.
export default function BranchFittingPlan({ type, spec, className = '' }) {
  const { w, d } = branchEnvelope(type, spec?.size);
  const [a, b, c, e] = branchDiameters(type, spec?.size);
  const x = w / 2, y = d / 2, neck = 70;
  const path = `M0 ${y-a/2} L${neck} ${y-a/2}
    ${e ? `L${x-e/2} ${neck} L${x-e/2} 0 L${x+e/2} 0 L${x+e/2} ${neck}` : ''}
    L${w-neck} ${y-b/2} L${w} ${y-b/2} L${w} ${y+b/2}
    L${w-neck} ${y+b/2} Q${x+c/2} ${y+b/2} ${x+c/2} ${d-neck}
    L${x+c/2} ${d} L${x-c/2} ${d} L${x-c/2} ${d-neck}
    Q${x-c/2} ${y+a/2} ${neck} ${y+a/2} L0 ${y+a/2} Z`;
  return <svg data-branch-fitting={type} viewBox={`0 0 ${w} ${d}`} width="100%" height="100%" preserveAspectRatio="none" className={className}>
    <path d={path} fill="#e2e8f0" stroke="#475569" strokeWidth="1.4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    <path d={`M${neck} ${y-a/2} L${w-neck} ${y-b/2} L${x} ${y} Z`} fill="#f8fafc" />
    <g fill="none" stroke="#64748b" strokeWidth="1" vectorEffect="non-scaling-stroke">
      <path d={`M25 ${y-a/2} V${y+a/2} M${w-25} ${y-b/2} V${y+b/2} M${x-c/2} ${d-25} H${x+c/2}`} />
      {e && <path d={`M${x-e/2} 25 H${x+e/2}`} />}
    </g>
  </svg>;
}
