# Draws Ductplanner parts-library icons in the same style as src/assets/editor-fittings
# (pale galvanised fill, dark teal outline, 104x72 viewBox, simple 2.5D boxes).
import os, sys

OUT = sys.argv[1]
INK = '#214e5b'; MID = '#417785'; FACE = '#c3dde0'; TOP = '#e2eef0'; SIDE = '#9fc0c6'; DARK = '#405563'; METAL = '#80aeb7'
WHITE = '#f4f8f8'; RED = '#c2483d'; AMBER = '#d99a2b'; GREEN = '#3f8f6b'

def svg(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 72" fill="none" stroke-linejoin="round" stroke-linecap="round">\n{body}\n</svg>\n'

def box(x, y, w, h, d=10, front=FACE, top=TOP, side=SIDE, sw=1.7):
    """Front face at (x,y,w,h); depth d goes up-right."""
    dx, dy = d, -d * 0.6
    return (f'<path d="M{x} {y}h{w}l{dx} {dy}h{-w}z" fill="{top}" stroke="{INK}" stroke-width="{sw}"/>'
            f'<path d="M{x+w} {y}l{dx} {dy}v{h}l{-dx} {-dy}z" fill="{side}" stroke="{INK}" stroke-width="{sw}"/>'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{front}" stroke="{INK}" stroke-width="{sw}"/>')

def hlines(x, y, w, h, n, color=MID, sw=1.1):
    step = h / (n + 1)
    return ''.join(f'<path d="M{x} {y+step*(i+1):.1f}h{w}" stroke="{color}" stroke-width="{sw}"/>' for i in range(n))

def vlines(x, y, w, h, n, color=MID, sw=1.1):
    step = w / (n + 1)
    return ''.join(f'<path d="M{x+step*(i+1):.1f} {y}v{h}" stroke="{color}" stroke-width="{sw}"/>' for i in range(n))

def fan(cx, cy, r, blades=4):
    import math
    b = ''.join(
        f'<path d="M{cx} {cy}Q{cx+r*0.9*math.cos(a+0.6):.1f} {cy+r*0.9*math.sin(a+0.6):.1f} {cx+r*0.85*math.cos(a):.1f} {cy+r*0.85*math.sin(a):.1f}" stroke="{INK}" stroke-width="1.3"/>'
        for a in [i * 2 * math.pi / blades for i in range(blades)])
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{WHITE}" stroke="{INK}" stroke-width="1.6"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r*0.78:.1f}" fill="none" stroke="{MID}" stroke-width="1"/>{b}'
            f'<circle cx="{cx}" cy="{cy}" r="2.2" fill="{DARK}"/>')

def spigot(cx, cy, rx=9, ry=4.2, h=6):
    """Round spigot pointing up."""
    return (f'<path d="M{cx-rx} {cy}v{-h}h{2*rx}v{h}" fill="{METAL}" stroke="{INK}" stroke-width="1.3"/>'
            f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{METAL}" stroke="{INK}" stroke-width="1.3"/>'
            f'<ellipse cx="{cx}" cy="{cy-h}" rx="{rx}" ry="{ry}" fill="{WHITE}" stroke="{INK}" stroke-width="1.4"/>'
            f'<ellipse cx="{cx}" cy="{cy-h}" rx="{rx-2.2}" ry="{ry-1.4}" fill="{DARK}"/>')

def side_spigot(x, cy, l=10, r=8):
    """Round spigot pointing left from x."""
    return (f'<path d="M{x} {cy-r}h{-l}v{2*r}h{l}" fill="{METAL}" stroke="{INK}" stroke-width="1.3"/>'
            f'<ellipse cx="{x-l}" cy="{cy}" rx="{r*0.45:.1f}" ry="{r}" fill="{WHITE}" stroke="{INK}" stroke-width="1.4"/>'
            f'<ellipse cx="{x-l}" cy="{cy}" rx="{r*0.28:.1f}" ry="{r-2}" fill="{DARK}"/>')

def round_duct(x1, x2, cy, r=9, fill=FACE):
    return (f'<path d="M{x1} {cy-r}H{x2}v{2*r}H{x1}z" fill="{fill}" stroke="{INK}" stroke-width="1.6"/>'
            f'<ellipse cx="{x1}" cy="{cy}" rx="{r*0.4:.1f}" ry="{r}" fill="{METAL}" stroke="{INK}" stroke-width="1.3"/>'
            f'<ellipse cx="{x2}" cy="{cy}" rx="{r*0.4:.1f}" ry="{r}" fill="{WHITE}" stroke="{INK}" stroke-width="1.4"/>')

def panel(x, y, w, h, fill=WHITE, rx=2, sw=1.6):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{INK}" stroke-width="{sw}"/>'

def grid(x, y, w, h, n, m, color=MID):
    return hlines(x, y, w, h, n, color, 0.9) + vlines(x, y, w, h, m, color, 0.9)

def ceiling(y=60):
    return f'<path d="M6 {y}H98" stroke="{METAL}" stroke-width="1.2" stroke-dasharray="3 3"/>'

I = {}

I['fcu'] = svg(box(14, 28, 64, 24, 12) + vlines(20, 31, 26, 18, 6) + side_spigot(14, 40, 8, 7)
               + spigot(66, 21, 6, 3, 5) + f'<rect x="52" y="34" width="20" height="12" rx="1" fill="{WHITE}" stroke="{INK}" stroke-width="1.2"/>')
I['condenser'] = svg(box(22, 18, 48, 44, 12) + fan(46, 40, 16) + hlines(22, 18, 48, 44, 0))
I['split-system'] = svg(f'<path d="M10 24q0-8 8-8h68q8 0 8 8v14q0 6-6 8H16q-6-2-6-8z" fill="{WHITE}" stroke="{INK}" stroke-width="1.7"/>'
                        f'<path d="M16 46h72" stroke="{INK}" stroke-width="1.4"/><path d="M20 41h64" stroke="{MID}" stroke-width="2.4"/>'
                        f'<path d="M22 52q30 10 60 0" stroke="{METAL}" stroke-width="1.3" stroke-dasharray="3 3"/>'
                        f'<circle cx="80" cy="24" r="2" fill="{GREEN}"/>')
I['fan-section'] = svg(box(18, 24, 50, 32, 12) + fan(43, 40, 12) + side_spigot(18, 40, 8, 8))
I['coil-section'] = svg(box(18, 24, 50, 32, 12) + vlines(18, 26, 50, 28, 11, MID, 1)
                        + f'<path d="M72 60c4 2 8 2 12 0" stroke="{MID}" stroke-width="1.4"/><path d="M68 56v4h4" stroke="{INK}" stroke-width="1.2"/>')
I['duct-plate'] = svg(f'<path d="M10 52L30 32H94L74 52Z" fill="{FACE}" stroke="{INK}" stroke-width="1.7"/>'
                      f'<path d="M10 52v5h64l20-20v-5" fill="{SIDE}" stroke="{INK}" stroke-width="1.4"/>'
                      + spigot(32, 44, 7, 3, 6) + spigot(52, 44, 7, 3, 6) + spigot(72, 38, 6, 2.6, 5))
I['ra-plenum'] = svg(box(20, 26, 50, 32, 14) + f'<rect x="27" y="32" width="36" height="20" fill="{DARK}" stroke="{INK}" stroke-width="1.2"/>'
                     + side_spigot(20, 42, 9, 8))
I['floor-grille'] = svg(f'<path d="M14 30L30 18H92L76 30Z" fill="{WHITE}" stroke="{INK}" stroke-width="1.6"/>'
                        + ''.join(f'<path d="M{20+i*6} 30L{36+i*6} 18" stroke="{MID}" stroke-width="1"/>' for i in range(10))
                        + f'<path d="M24 30h44l6-4v16l-10 8H34L24 42z" fill="{FACE}" stroke="{INK}" stroke-width="1.5"/>'
                        + spigot(50, 62, 9, 3.6, 4))
I['ra-grille'] = svg(panel(18, 10, 68, 52, WHITE) + panel(24, 16, 56, 40, '#dbe7e8', 1, 1.2) + grid(24, 16, 56, 40, 6, 8))
I['ra-filter-box'] = svg(box(14, 30, 58, 28, 14) + ''.join(f'<path d="M{18+i*5} 33l2.5 22l2.5-22" stroke="{MID}" stroke-width="1"/>' for i in range(10))
                         + spigot(66, 22, 7, 3, 5))
I['exact-air-big'] = svg(box(16, 30, 60, 24, 12) + side_spigot(16, 42, 9, 9) + spigot(32, 26, 7, 3, 6) + spigot(50, 26, 7, 3, 6) + spigot(68, 21, 6, 2.6, 5)
                         + f'<rect x="58" y="36" width="12" height="9" rx="1" fill="{AMBER}" stroke="{INK}" stroke-width="1"/>')
I['exact-air-mini'] = svg(box(22, 30, 44, 24, 12) + side_spigot(22, 42, 9, 9) + spigot(36, 26, 7, 3, 6) + spigot(56, 23, 6, 2.6, 5)
                          + f'<rect x="50" y="36" width="12" height="9" rx="1" fill="{AMBER}" stroke="{INK}" stroke-width="1"/>')
I['exact-air-clip'] = svg(round_duct(14, 90, 42, 11) + f'<path d="M52 33l-6 18" stroke="{INK}" stroke-width="2.2"/>'
                          + f'<rect x="44" y="14" width="18" height="14" rx="2" fill="{AMBER}" stroke="{INK}" stroke-width="1.3"/><path d="M53 28v3" stroke="{INK}" stroke-width="1.6"/>')
I['cushion-box'] = svg(box(32, 24, 38, 30, 12) + side_spigot(32, 39, 14, 9)
                       + f'<path d="M70 32h14v14H70" fill="{METAL}" stroke="{INK}" stroke-width="1.3"/><ellipse cx="84" cy="39" rx="3.6" ry="7" fill="{WHITE}" stroke="{INK}" stroke-width="1.3"/>')
I['flex-connection'] = svg(f'<rect x="8" y="26" width="28" height="26" fill="{FACE}" stroke="{INK}" stroke-width="1.6"/><rect x="68" y="26" width="28" height="26" fill="{FACE}" stroke="{INK}" stroke-width="1.6"/>'
                           f'<path d="M36 26h32v26H36z" fill="#e8dcc0" stroke="{INK}" stroke-width="1.4"/>'
                           + ''.join(f'<path d="M{40+i*5} 26v26" stroke="#b49a63" stroke-width="1"/>' for i in range(6))
                           + f'<path d="M36 24v30M68 24v30" stroke="{INK}" stroke-width="2.2"/>')
I['zone-pad'] = svg(panel(34, 8, 36, 56, WHITE, 5) + panel(39, 14, 26, 30, '#1f3b4a', 2, 1.2)
                    + f'<path d="M43 22h12M43 28h18M43 34h9" stroke="#7fd3e6" stroke-width="1.6"/>'
                    + ''.join(f'<circle cx="{44+i*8}" cy="53" r="2.4" fill="{METAL}" stroke="{INK}" stroke-width="0.9"/>' for i in range(3)))
I['wall-sensor'] = svg(panel(36, 18, 32, 36, WHITE, 6) + f'<circle cx="52" cy="34" r="7" fill="{TOP}" stroke="{MID}" stroke-width="1.2"/>'
                       + ''.join(f'<path d="M42 {44+i*3}h20" stroke="{METAL}" stroke-width="1"/>' for i in range(3)))
I['zone-area'] = svg(f'<path d="M14 14H66V30H90V60H14Z" fill="#e1f0fb" stroke="#2a6fb0" stroke-width="1.8" stroke-dasharray="5 4"/>'
                     f'<path d="M28 44h22" stroke="#2a6fb0" stroke-width="2"/><path d="M28 50h14" stroke="#2a6fb0" stroke-width="1.4"/>')
I['condensate-pump'] = svg(box(26, 30, 40, 24, 10) + f'<path d="M36 30V14H82" stroke="{INK}" stroke-width="2.2"/><path d="M36 30V14H82" stroke="{WHITE}" stroke-width="0.9"/>'
                           + f'<path d="M14 42h12" stroke="{INK}" stroke-width="2.4"/><circle cx="56" cy="42" r="4" fill="{GREEN}" stroke="{INK}" stroke-width="1"/>')
I['drain-point'] = svg(f'<path d="M30 10v34a8 8 0 0 0 8 8h36" stroke="{INK}" stroke-width="7"/><path d="M30 10v34a8 8 0 0 0 8 8h36" stroke="#e7eef0" stroke-width="4.4"/>'
                       f'<path d="M80 56q-5 7 0 10q5-3 0-10z" fill="#5aa9d6" stroke="{INK}" stroke-width="1"/>')
I['isolator'] = svg(box(30, 18, 36, 42, 8, WHITE, '#eef3f3', '#c9d6d8') + f'<rect x="40" y="30" width="16" height="18" rx="2" fill="{RED}" stroke="{INK}" stroke-width="1.3"/>'
                    f'<path d="M48 34v10" stroke="{WHITE}" stroke-width="2.4"/>')
I['switchboard'] = svg(box(24, 10, 48, 54, 10, WHITE, '#eef3f3', '#c9d6d8') + panel(30, 18, 36, 38, '#e4ecee', 1, 1.1)
                       + ''.join(f'<rect x="{33+i*6}" y="24" width="4" height="9" rx="0.8" fill="{DARK}"/><rect x="{33+i*6}" y="40" width="4" height="9" rx="0.8" fill="{DARK}"/>' for i in range(5)))
I['inline-fan'] = svg(round_duct(8, 30, 38, 9) + round_duct(74, 96, 38, 9)
                      + f'<rect x="30" y="20" width="44" height="36" rx="6" fill="{FACE}" stroke="{INK}" stroke-width="1.7"/>' + fan(52, 38, 12, 5)
                      + f'<rect x="60" y="12" width="12" height="8" rx="1" fill="{AMBER}" stroke="{INK}" stroke-width="1"/>')
I['roof-cowl'] = svg(f'<path d="M6 62L52 40L98 62" fill="#d7c4a6" stroke="{INK}" stroke-width="1.6"/>'
                     f'<rect x="42" y="30" width="20" height="16" fill="{METAL}" stroke="{INK}" stroke-width="1.4"/>'
                     f'<path d="M30 30q22-26 44 0z" fill="{FACE}" stroke="{INK}" stroke-width="1.7"/>'
                     + ''.join(f'<path d="M{36+i*8} 29q2-7 4-11" stroke="{MID}" stroke-width="1"/>' for i in range(4)))
I['jet-fan'] = svg(f'<rect x="20" y="22" width="64" height="30" rx="4" fill="{FACE}" stroke="{INK}" stroke-width="1.7"/>'
                   f'<ellipse cx="20" cy="37" rx="6" ry="15" fill="{WHITE}" stroke="{INK}" stroke-width="1.5"/>' + fan(20, 37, 10, 5).replace('r="10"', 'r="10"')
                   + f'<path d="M36 22v-8h32v8M30 52v6M74 52v6" stroke="{INK}" stroke-width="1.6"/>'
                   + ''.join(f'<path d="M90 {30+i*7}h8" stroke="{METAL}" stroke-width="1.6"/>' for i in range(3)))
I['egg-crate'] = svg(panel(18, 10, 68, 52, WHITE) + grid(18, 10, 68, 52, 9, 12))
I['square-diffuser'] = svg(panel(16, 6, 72, 60, WHITE, 2) + panel(24, 12, 56, 48, TOP, 1, 1.2) + panel(32, 18, 40, 36, FACE, 1, 1.2)
                           + panel(40, 24, 24, 24, METAL, 1, 1.2) + f'<path d="M16 6l24 18M88 6L64 24M16 66l24-18M88 66L64 48" stroke="{MID}" stroke-width="1"/>')
I['linear-slot'] = svg(panel(6, 24, 92, 24, WHITE, 2) + ''.join(f'<rect x="12" y="{29+i*7}" width="80" height="3.4" rx="1.5" fill="{DARK}"/>' for i in range(3)))
I['louvre'] = svg(box(16, 14, 60, 46, 10) + ''.join(f'<path d="M20 {20+i*8}h52l-6 6H20z" fill="{METAL}" stroke="{INK}" stroke-width="1"/>' for i in range(5))
                  + f'<path d="M80 18l4-2v42l-4 2" stroke="{MID}" stroke-width="0.8" stroke-dasharray="1.5 1.5"/>')
I['transfer-grille'] = svg(panel(26, 16, 52, 40, WHITE) + ''.join(f'<path d="M30 {22+i*5}h44" stroke="{MID}" stroke-width="1.6"/>' for i in range(7)))
I['door-grille'] = svg(f'<rect x="28" y="4" width="48" height="64" rx="1" fill="#e6d3b3" stroke="{INK}" stroke-width="1.7"/>'
                       f'<rect x="33" y="10" width="38" height="20" fill="none" stroke="#b8996a" stroke-width="1"/>'
                       + panel(34, 44, 36, 18, WHITE, 1, 1.3) + ''.join(f'<path d="M37 {47+i*3}h30" stroke="{MID}" stroke-width="1.2"/>' for i in range(5))
                       + f'<circle cx="70" cy="36" r="2" fill="{DARK}"/>')
I['make-up-air'] = svg(f'<path d="M14 36h44" stroke="#2a6fb0" stroke-width="5"/><path d="M54 24l16 12-16 12z" fill="#2a6fb0"/>'
                       f'<path d="M20 22q8-6 16 0t16 0M20 54q8-6 16 0t16 0" stroke="#7fb6e0" stroke-width="2"/>'
                       + panel(74, 16, 18, 40, WHITE, 2) + ''.join(f'<path d="M77 {22+i*6}h12" stroke="{MID}" stroke-width="1.3"/>' for i in range(6)))
I['spigot'] = svg(f'<path d="M10 56L28 40H96L78 56Z" fill="{FACE}" stroke="{INK}" stroke-width="1.6"/><path d="M10 56v6h68l18-16v-6" fill="{SIDE}" stroke="{INK}" stroke-width="1.3"/>'
                  + spigot(52, 48, 13, 5.2, 22))
I['access-panel'] = svg(f'<path d="M8 50L30 28H96L74 50Z" fill="{TOP}" stroke="{METAL}" stroke-width="1.2"/>'
                        f'<path d="M26 46L38 34H78L66 46Z" fill="{WHITE}" stroke="{INK}" stroke-width="1.7"/><path d="M31 44l9-8h32" stroke="{MID}" stroke-width="1"/>'
                        f'<circle cx="68" cy="42" r="1.8" fill="{DARK}"/>')
I['fire-damper'] = svg(box(20, 22, 58, 30, 10, FACE) + f'<rect x="20" y="22" width="58" height="30" fill="none" stroke="{RED}" stroke-width="3.2"/>'
                       + ''.join(f'<path d="M{26+i*8} 25v24" stroke="{MID}" stroke-width="1.4"/>' for i in range(7))
                       + f'<rect x="44" y="10" width="10" height="8" rx="1" fill="{RED}" stroke="{INK}" stroke-width="1"/>')
I['motorised-damper'] = svg(box(14, 26, 54, 28, 10) + ''.join(f'<path d="M18 {32+i*6}l46-3" stroke="{INK}" stroke-width="1.6"/>' for i in range(4))
                            + f'<rect x="72" y="28" width="20" height="16" rx="2" fill="{AMBER}" stroke="{INK}" stroke-width="1.3"/><path d="M68 36h4" stroke="{INK}" stroke-width="2"/>')
I['backdraft-damper'] = svg(box(20, 20, 56, 36, 10) + ''.join(f'<path d="M24 {24+i*8}h48l-4 7H28z" fill="{WHITE}" stroke="{INK}" stroke-width="1.1"/>' for i in range(4))
                            + f'<path d="M84 30l10 8-10 8" stroke="#2a6fb0" stroke-width="2"/>')
I['attenuator'] = svg(box(12, 24, 72, 28, 10) + ''.join(f'<circle cx="{18+(i%12)*5.6:.1f}" cy="{29+(i//12)*6}" r="1" fill="{MID}"/>' for i in range(48)))
I['custom'] = svg(box(26, 20, 46, 38, 12, WHITE, '#eef3f3', '#c9d6d8') + f'<path d="M26 20l46 38M72 20L26 58" stroke="{MID}" stroke-width="1.4"/>')
I['zone-transformer'] = svg(box(30, 20, 40, 34, 10, WHITE, '#eef3f3', '#c9d6d8')
                            + f'<path d="M40 30q4 4 0 8q4 4 0 8q4 4 0 8M60 30q-4 4 0 8q-4 4 0 8q-4 4 0 8" stroke="{INK}" stroke-width="1.4" transform="translate(0 -4)"/>'
                            + f'<path d="M50 26v26" stroke="{MID}" stroke-width="1"/><path d="M14 58h16" stroke="{INK}" stroke-width="2.2"/>')

os.makedirs(OUT, exist_ok=True)
for name, s in I.items():
    with open(os.path.join(OUT, name + '.svg'), 'w') as f:
        f.write(s)
print(len(I), 'icons')
