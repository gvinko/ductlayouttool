// Plan-view (top-down) drawings of ducted indoor units and outdoor condensers,
// in the style of Daikin / Fujitsu installation-manual outline drawings.
// Drawn in millimetres so the symbol matches the unit's real footprint.
// Unrotated orientation: return air at the rear (top edge), supply air at the
// front (bottom edge); for condensers the fan discharges out the front.
// Bold fills + a white halo keep them readable on top of busy plan linework.

const S = { vectorEffect: 'non-scaling-stroke' };

const INDOOR = { fill: '#dbeafe', edge: '#1d4ed8', line: '#1e3a8a', ra: '#fecaca', raEdge: '#b91c1c', sa: '#16a34a' };
const OUTDOOR = { body: '#1f2937', accent: '#f97316', guard: '#ffffff' };

function arrow(x, y1, y2, head) {
  return `M${x},${y1} L${x},${y2} M${x - head},${y2 - head} L${x},${y2} L${x + head},${y2 - head}`;
}

export function IndoorUnitPlan({ w, d, reference }) {
  const supplyWidth = Math.min(w * 0.94, reference?.supply?.[0] || w * 0.8);
  const returnWidth = Math.min(w * 0.94, reference?.return?.[0] || w * 0.8);
  const textSize = Math.min(w * 0.06, d * 0.12);
  const fanR = Math.min(d * 0.13, w * 0.095);
  const coilY = d * 0.37, coilH = d * 0.2;
  const fins = [];
  for (let x = w * 0.2, step = Math.max(28, w / 32); x < w * 0.83; x += step)
    fins.push(<line key={x} x1={x} y1={coilY + coilH * .14} x2={x} y2={coilY + coilH * .86} />);
  return <svg data-indoor-unit="casing" viewBox={`0 0 ${w} ${d}`} width="100%" height="100%" preserveAspectRatio="none">
    <title>{reference ? `${reference.brand} indoor casing, ${w} W × ${d} D mm; connection positions schematic` : 'Indoor casing; connection positions schematic'}</title>
    <rect x="0" y="0" width={w} height={d} rx={Math.min(w,d)*.025} fill="#f8fafc" stroke="#334155" strokeWidth="2" style={S} />
    <rect x={w*.035} y={d*.035} width={w*.93} height={d*.93} rx={Math.min(w,d)*.018} fill="#e2e8f0" stroke="#64748b" strokeWidth="1" style={S} />
    <rect x={w*.055} y={d*.06} width={returnWidth} height={d*.12} fill="#fee2e2" stroke="#b91c1c" strokeWidth="1.4" style={S} />
    <g stroke="#b91c1c" strokeWidth=".8" opacity=".8" style={S}>
      {Array.from({length:12},(_,i)=><line key={i} x1={w*(.08+i*.076)} y1={d*.075} x2={w*(.08+i*.076)} y2={d*.165}/>)}
    </g>
    <rect x={w*.12} y={coilY} width={w*.76} height={coilH} rx={Math.min(w,d)*.012} fill="#dbeafe" stroke="#2563eb" strokeWidth="1.5" style={S} />
    <g stroke="#60a5fa" strokeWidth=".8" opacity=".9" style={S}>{fins}</g>
    <path d={`M${w*.12} ${coilY+coilH*.22} Q${w*.5} ${coilY-coilH*.25} ${w*.88} ${coilY+coilH*.22} M${w*.12} ${coilY+coilH*.78} Q${w*.5} ${coilY+coilH*1.25} ${w*.88} ${coilY+coilH*.78}`} fill="none" stroke="#1d4ed8" strokeWidth="1.1" style={S} />
    {[.32,.68].map(f=><g key={f} fill="#fff" stroke="#475569" strokeWidth="1.1" style={S}>
      <circle cx={w*f} cy={d*.75} r={fanR}/>
      <circle cx={w*f} cy={d*.75} r={fanR*.22} fill="#64748b"/>
      <path d={`M${w*f} ${d*.75-fanR*.78} Q${w*f+fanR*.66} ${d*.75-fanR*.15} ${w*f+fanR*.72} ${d*.75+fanR*.34} Q${w*f} ${d*.75+fanR*.66} ${w*f-fanR*.52} ${d*.75+fanR*.36} Q${w*f-fanR*.7} ${d*.75} ${w*f} ${d*.75-fanR*.78} Z`} fill="#cbd5e1"/>
    </g>)}
    <rect x={(w-returnWidth)/2} y={d*.055} width={returnWidth} height={d*.045} fill="#fecaca" stroke="#b91c1c" strokeWidth="1" style={S}/>
    <rect x={(w-supplyWidth)/2} y={d*.91} width={supplyWidth} height={d*.055} fill="#dcfce7" stroke="#15803d" strokeWidth="1.4" style={S}/>
    <rect x={w*.84} y={d*.22} width={w*.105} height={d*.14} rx={Math.min(w,d)*.008} fill="#cbd5e1" stroke="#475569" strokeWidth="1" style={S}/>
    <path d={`M${w*.87} ${d*.24} h${w*.045} m-${w*.045} ${d*.035} h${w*.045} m-${w*.045} ${d*.035} h${w*.045}`} fill="none" stroke="#64748b" strokeWidth="1" style={S}/>
    <g fontSize={textSize} fontWeight="600" textAnchor="middle">
      <text x={w/2} y={d*.145} fill="#991b1b">RETURN AIR</text>
      <text x={w/2} y={d*.89} fill="#166534">SUPPLY AIR</text>
      {reference && <text x={w*.5} y={d*.32} fill="#475569" fontSize={textSize*.75}>{reference.brand} · CASE</text>}
    </g>
    <path d={arrow(w/2,d*.56,d*.68,d*.035)} fill="none" stroke="#64748b" strokeWidth="1" style={S}/>
  </svg>;
}

export function SupplyPlenumPlan({ w, d, spigots = 2, sizeText = '' }) {
  const count = Math.max(1, Math.min(4, Number(spigots) || 2));
  const collar = Number(String(sizeText).match(/\((\d+)mm\)/)?.[1]) || 350;
  const bodyX = w*.045, bodyW = w*.91, bodyY = d*.17, bodyH = d*.72;
  const xs = Array.from({length:count},(_,i)=>bodyX+bodyW*(i+.5)/count);
  const collarW = Math.min(w*.2,Math.max(w*.09,collar));
  const textSize = Math.min(w*.045,d*.15);
  return <svg data-supply-plenum="plan" viewBox={`0 0 ${w} ${d}`} width="100%" height="100%" preserveAspectRatio="none">
    <title>Supply plenum with central inlet and {count} round takeoffs</title>
    <rect x={bodyX} y={bodyY} width={bodyW} height={bodyH} rx={Math.min(w,d)*.025} fill="#f1f5f9" stroke="#334155" strokeWidth="2" style={S}/>
    <path d={`M${w*.28} ${bodyY+d*.04} H${w*.72} L${w*.58} ${bodyY+bodyH*.55} H${w*.42} Z`} fill="#e2e8f0" stroke="#64748b" strokeWidth="1" style={S}/>
    <rect x={w*.38} y="0" width={w*.24} height={bodyY+d*.04} fill="#fff" stroke="#334155" strokeWidth="1.5" style={S}/>
    <line x1={w*.41} y1={bodyY+d*.015} x2={w*.59} y2={bodyY+d*.015} stroke="#64748b" strokeWidth="1" style={S}/>
    {xs.map((x,i)=><g key={i}>
      <path d={`M${w*.5} ${bodyY+bodyH*.4} Q${x} ${bodyY+bodyH*.56} ${x} ${bodyY+bodyH*.73}`} fill="none" stroke="#94a3b8" strokeWidth="1" style={S}/>
      <rect x={x-collarW/2} y={bodyY+bodyH*.68} width={collarW} height={d-bodyY-bodyH*.68} fill="#fff" stroke="#334155" strokeWidth="1.5" style={S}/>
      <line x1={x-collarW*.42} y1={d-d*.045} x2={x+collarW*.42} y2={d-d*.045} stroke="#64748b" strokeWidth="1" style={S}/>
    </g>)}
    <text x={w*.5} y={bodyY+bodyH*.53} textAnchor="middle" dominantBaseline="central" fontSize={textSize} fontWeight="700" fill="#334155">S/A PLENUM</text>
    <text x={w*.5} y={bodyY+bodyH*.66} textAnchor="middle" fontSize={textSize*.68} fill="#64748b">{count} × Ø{collar} mm</text>
  </svg>;
}

// ActronAir two-piece fan coil: the fan section draws return air in at the rear
// and pushes it on to the coil section, which supplies air out the front.
export function FanSectionPlan({ w, d }) {
  const fanR = Math.min(d * 0.3, w * 0.16);
  const textSize = Math.max(50, Math.min(d * 0.2, w * 0.07));
  return (
    <svg viewBox={`0 0 ${w} ${d}`} width="100%" height="100%" preserveAspectRatio="none" overflow="visible">
      <rect x={-w * 0.01} y={-d * 0.03} width={w * 1.02} height={d * 1.06} fill="none" stroke="#ffffff" strokeWidth={8} style={S} />
      <rect x={0} y={0} width={w} height={d} fill="#e0e7ff" stroke={INDOOR.edge} strokeWidth={2.6} style={S} />
      <rect x={w * 0.05} y={d * 0.04} width={w * 0.9} height={d * 0.14} fill={INDOOR.ra} stroke={INDOOR.raEdge} strokeWidth={1.6} style={S} />
      {[0.3, 0.7].map((f) => (
        <g key={f} fill="none" stroke={INDOOR.line}>
          <circle cx={w * f} cy={d * 0.58} r={fanR} fill="#ffffff" strokeWidth={1.6} style={S} />
          <circle cx={w * f} cy={d * 0.58} r={fanR * 0.45} fill={INDOOR.edge} fillOpacity={0.25} strokeWidth={1.2} style={S} />
        </g>
      ))}
      <text x={w / 2} y={d * 0.64} fontSize={textSize} fontWeight="700" textAnchor="middle" fill={INDOOR.line}>FAN</text>
    </svg>
  );
}

export function CoilSectionPlan({ w, d }) {
  const fins = [];
  const step = Math.max(45, w / 26);
  for (let x = w * 0.06; x < w * 0.94; x += step) fins.push(<line key={x} x1={x} y1={d * 0.22} x2={x} y2={d * 0.74} style={S} />);
  const textSize = Math.max(50, Math.min(d * 0.2, w * 0.07));
  const head = Math.min(w, d) * 0.05;
  return (
    <svg viewBox={`0 0 ${w} ${d}`} width="100%" height="100%" preserveAspectRatio="none" overflow="visible">
      <rect x={-w * 0.01} y={-d * 0.03} width={w * 1.02} height={d * 1.06} fill="none" stroke="#ffffff" strokeWidth={8} style={S} />
      <rect x={0} y={0} width={w} height={d} fill={INDOOR.fill} stroke={INDOOR.edge} strokeWidth={2.6} style={S} />
      <g stroke="#2563eb" strokeWidth={1} opacity={0.7}>{fins}</g>
      <rect x={w * 0.07} y={d * 0.86} width={w * 0.86} height={d * 0.14} fill={INDOOR.sa} fillOpacity={0.55} stroke={INDOOR.sa} strokeWidth={1.6} style={S} />
      {[0.25, 0.5, 0.75].map((f) => (
        <path key={f} d={arrow(w * f, d * 1.02, d * 1.2, head)} fill="none" stroke={INDOOR.sa} strokeWidth={2} style={S} />
      ))}
      <line x1={0} y1={d * 0.3} x2={-w * 0.05} y2={d * 0.3} stroke={INDOOR.line} strokeWidth={2} style={S} />
      <line x1={0} y1={d * 0.46} x2={-w * 0.05} y2={d * 0.46} stroke={INDOOR.line} strokeWidth={2} style={S} />
      <text x={w / 2} y={d * 0.58} fontSize={textSize} fontWeight="700" textAnchor="middle" fill={INDOOR.line} stroke="#ffffff" strokeWidth={3} paintOrder="stroke" style={S}>COIL</text>
    </svg>
  );
}

export function OutdoorUnitPlan({ w, d, fans = 1 }) {
  const fanR = Math.min(d * 0.36, (w * 0.7) / (fans * 2.2));
  const head = Math.min(w, d) * 0.08;
  const guardX0 = w * 0.04;
  const guardX1 = w * 0.76;
  const bars = [];
  for (let x = guardX0 + 30; x < guardX1; x += Math.max(35, w / 30)) {
    bars.push(<line key={x} x1={x} y1={d * 0.87} x2={x} y2={d * 0.96} style={S} />);
  }
  return (
    <svg viewBox={`0 0 ${w} ${d}`} width="100%" height="100%" preserveAspectRatio="none" overflow="visible">
      {/* white halo + orange ring so the condenser jumps off the plan */}
      <rect x={-w * 0.01} y={-d * 0.03} width={w * 1.02} height={d * 1.06} fill="none" stroke="#ffffff" strokeWidth={10} style={S} />
      {/* mounting feet */}
      <rect x={w * 0.08} y={-d * 0.08} width={w * 0.07} height={d * 1.16} fill={OUTDOOR.accent} stroke={OUTDOOR.body} strokeWidth={1.5} style={S} />
      <rect x={w * 0.85} y={-d * 0.08} width={w * 0.07} height={d * 1.16} fill={OUTDOOR.accent} stroke={OUTDOOR.body} strokeWidth={1.5} style={S} />
      {/* casing */}
      <rect x={0} y={0} width={w} height={d} fill={OUTDOOR.body} stroke={OUTDOOR.accent} strokeWidth={3.5} style={S} />
      {/* fan(s): guard rings + hub */}
      {Array.from({ length: fans }, (_, i) => {
        const cx = guardX0 + ((guardX1 - guardX0) / fans) * (i + 0.5);
        return (
          <g key={i} fill="none" stroke={OUTDOOR.guard}>
            <circle cx={cx} cy={d * 0.47} r={fanR} strokeWidth={2} style={S} />
            <circle cx={cx} cy={d * 0.47} r={fanR * 0.66} strokeWidth={1.2} style={S} />
            <circle cx={cx} cy={d * 0.47} r={fanR * 0.33} strokeWidth={1.2} style={S} />
            <line x1={cx - fanR} y1={d * 0.47} x2={cx + fanR} y2={d * 0.47} strokeWidth={1.2} style={S} />
            <line x1={cx} y1={d * 0.47 - fanR} x2={cx} y2={d * 0.47 + fanR} strokeWidth={1.2} style={S} />
            <circle cx={cx} cy={d * 0.47} r={fanR * 0.12} fill={OUTDOOR.guard} style={S} />
          </g>
        );
      })}
      {/* front fan guard */}
      <rect x={guardX0} y={d * 0.86} width={guardX1 - guardX0} height={d * 0.11} fill="none" stroke={OUTDOOR.guard} strokeWidth={1.5} style={S} />
      <g stroke={OUTDOOR.guard} strokeWidth={1}>{bars}</g>
      {/* service valve cover + pipe connections */}
      <rect x={w * 0.8} y={d * 0.16} width={w * 0.16} height={d * 0.62} fill={OUTDOOR.accent} stroke={OUTDOOR.guard} strokeWidth={1.2} style={S} />
      <line x1={w} y1={d * 0.38} x2={w + w * 0.07} y2={d * 0.38} stroke={OUTDOOR.body} strokeWidth={3} style={S} />
      <line x1={w} y1={d * 0.52} x2={w + w * 0.07} y2={d * 0.52} stroke={OUTDOOR.body} strokeWidth={3} style={S} />
      {/* discharge direction */}
      <path d={arrow((guardX0 + guardX1) / 2, d * 1.05, d * 1.38, head)} fill="none" stroke={OUTDOOR.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" style={S} />
    </svg>
  );
}
