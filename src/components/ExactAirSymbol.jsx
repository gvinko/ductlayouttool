import { EAR, earIsMotor, earOuts, earPortMm, earPorts, EAR_OPEN } from '@/lib/exactAir';

const INSET = { earbig: [89, 117], earmini: [25, 45], earclip: [50, 0] };

export default function ExactAirSymbol({ type, spec = {}, w, d, zoneColor, className = '' }) {
  const [ix, iy] = INSET[type] || [40, 40];
  const ne = { vectorEffect: 'non-scaling-stroke' };
  const outs = earOuts(type, spec);
  const damperOf = (id) => type === 'earclip' ? (id === 'e' ? outs[0]?.damper : null) : outs.find((o) => `o${o.i}` === id)?.damper || null;
  const body = { x: ix, y: iy, w: w - ix * 2, h: d - iy * 2 };
  return <svg data-exact-air={type} viewBox={`0 0 ${w} ${d}`} preserveAspectRatio="none" className={`size-full ${className}`} fill="none" stroke="currentColor" strokeWidth="1.5">
    <title>{EAR[type].name}, plan view</title>
    <rect x={body.x} y={body.y} width={body.w} height={body.h} rx={type === 'earbig' ? 34 : type === 'earclip' ? 12 : 20} fill="#f1f5f9" stroke="#334155" strokeWidth="2" {...ne}/>
    {type === 'earbig' && <g stroke="#94a3b8" strokeWidth="1" {...ne}>
      <path d={`M${ix+body.w/3} ${iy+14} V${d-iy-14} M${ix+body.w*2/3} ${iy+14} V${d-iy-14} M${ix+18} ${iy+body.h*.52} H${w-ix-18}`}/>
    </g>}
    {type === 'earmini' && <g stroke="#94a3b8" strokeWidth="1" {...ne}>
      <path d={`M${ix+12} ${iy+body.h*.48} H${w-ix-12} M${w/2} ${iy+12} V${d-iy-12}`}/>
    </g>}
    {earPorts(type,spec).map((p)=>{
      const mm=(earPortMm(type,spec,p.id)||250)*.7, vertical=p.dir==='n'||p.dir==='s';
      const len=vertical?(iy||40):(ix||40), cx=p.fx*w, cy=p.fy*d;
      const x=vertical?cx-mm/2:(p.dir==='w'?0:w-len), y=vertical?(p.dir==='n'?0:d-len):cy-mm/2;
      const damper=damperOf(p.id), tone=earIsMotor(damper)?zoneColor?.(damper)||'#0f766e':null;
      const m=Math.min(70,mm*.35);
      return <g key={p.id}>
        <rect x={x} y={y} width={vertical?mm:len} height={vertical?len:mm} fill="#fff" stroke="#334155" strokeWidth="1.5" {...ne}/>
        {vertical
          ? <line x1={x+mm*.12} y1={p.dir==='n'?len*.62:d-len*.38} x2={x+mm*.88} y2={p.dir==='n'?len*.62:d-len*.38} stroke="#64748b" strokeWidth="1" {...ne}/>
          : <line x1={p.dir==='w'?len*.38:w-len*.38} y1={y+mm*.12} x2={p.dir==='w'?len*.38:w-len*.38} y2={y+mm*.88} stroke="#64748b" strokeWidth="1" {...ne}/>}
        {damper&&damper!==EAR_OPEN&&<path d={vertical
          ? `M${x+mm*.18} ${y+len*.52} L${x+mm*.82} ${y+len*.38} M${x+mm*.18} ${y+len*.66} L${x+mm*.82} ${y+len*.52}`
          : `M${x+len*.38} ${y+mm*.18} L${x+len*.52} ${y+mm*.82} M${x+len*.52} ${y+mm*.18} L${x+len*.66} ${y+mm*.82}`} stroke="#475569" strokeWidth="1" {...ne}/>}
        {tone&&<g>
          <rect x={vertical?cx-m/2:p.dir==='w'?ix+10:w-ix-10-m} y={vertical?(p.dir==='n'?iy+10:d-iy-10-m):cy-m/2} width={m} height={m*.72} rx="4" fill={tone} stroke="#334155" strokeWidth="1" {...ne}/>
          <line x1={vertical?cx:p.dir==='w'?ix+10+m/2:w-ix-10-m/2} y1={vertical?(p.dir==='n'?iy+10+m*.36:d-iy-10-m*.64):cy} x2={vertical?cx:p.dir==='w'?ix+10+m/2:w-ix-10-m/2} y2={vertical?(p.dir==='n'?iy+10+m*.72:d-iy-10):cy} stroke={tone} strokeWidth="2" {...ne}/>
        </g>}
      </g>;
    })}
    {type!=='earclip'&&<g fill="currentColor" stroke="none" fontWeight="700">
      <text x={w/2} y={d*.43} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(w,d)*.12}>{EAR[type].code}</text>
      <text x={w/2} y={d*.58} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(w,d)*.055} opacity=".65">OPPOSED BLADE</text>
    </g>}
  </svg>;
}
