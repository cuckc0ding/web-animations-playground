// Build Your Doll — a 2D mannequin with six interchangeable body sections.
// Each section cycles through shape/size variants with its left/right arrows.
// Shapes are parametric SVG paths with wireframe-style contour lines.

const CX = 260; // doll centre x in the 520x780 viewBox
const HEIGHT = 780;

const TONES = [
  { base: '#f2d7c4', light: '#fdf0e4', shade: '#d9ae8f', line: 'rgba(122,79,52,0.55)' },
  { base: '#e0b48f', light: '#f4d3ae', shade: '#bd8557', line: 'rgba(110,66,36,0.55)' },
  { base: '#b07a4f', light: '#cf9a68', shade: '#8a5732', line: 'rgba(74,44,24,0.6)' },
  { base: '#6f4630', light: '#8f5f42', shade: '#4e2e1e', line: 'rgba(40,22,14,0.65)' },
];

const SECTIONS = [
  {
    id: 'head', label: 'Head', arrowY: 78,
    variants: [
      { name: 'Classic bob', w: 47, jaw: 30, hair: 'bob', hairColor: '#3a2a24' },
      { name: 'Round bun', w: 54, jaw: 37, hair: 'bun', hairColor: '#241a16' },
      { name: 'Long oval', w: 42, jaw: 24, hair: 'long', hairColor: '#5a3a22' },
      { name: 'Pixie', w: 45, jaw: 28, hair: 'pixie', hairColor: '#7a4a2a' },
    ],
  },
  {
    id: 'upper', label: 'Upper body', arrowY: 178,
    variants: [
      { name: 'Slim', shoulder: 76, arm: 15 },
      { name: 'Athletic', shoulder: 88, arm: 19 },
      { name: 'Broad', shoulder: 100, arm: 21 },
      { name: 'Soft', shoulder: 84, arm: 23 },
    ],
  },
  {
    id: 'bust', label: 'Bust', arrowY: 264,
    variants: [
      { name: 'Small', w: 59, lift: 0.55 },
      { name: 'Medium', w: 69, lift: 0.8 },
      { name: 'Full', w: 80, lift: 1.0 },
      { name: 'Athletic', w: 64, lift: 0.4 },
    ],
  },
  {
    id: 'belly', label: 'Belly', arrowY: 346,
    variants: [
      { name: 'Flat', w: 53, abs: false },
      { name: 'Soft', w: 63, abs: false },
      { name: 'Curved', w: 72, abs: false },
      { name: 'Defined', w: 57, abs: true },
    ],
  },
  {
    id: 'hips', label: 'Hips', arrowY: 438,
    variants: [
      { name: 'Narrow', w: 68 },
      { name: 'Classic', w: 79 },
      { name: 'Wide', w: 92 },
      { name: 'Athletic', w: 74 },
    ],
  },
  {
    id: 'legs', label: 'Legs', arrowY: 562,
    variants: [
      { name: 'Slim', thigh: 31, calf: 20, stance: 38 },
      { name: 'Athletic', thigh: 38, calf: 26, stance: 40 },
      { name: 'Curvy', thigh: 44, calf: 28, stance: 42 },
      { name: 'Strong', thigh: 42, calf: 31, stance: 45 },
    ],
  },
];

const DEFAULTS = { head: 0, upper: 1, bust: 1, belly: 0, hips: 1, legs: 1 };
const state = { ...DEFAULTS, tone: 0, wireframe: false, view: 'front', mode: 'body', outfit: { bust: 0, belly: 0, hips: 0, legs: 0 } };

// Restore from URL (?head=2&upper=0&...&tone=1&wire=1) so links share a doll.
const params = new URLSearchParams(window.location.search);
for (const section of SECTIONS) {
  const value = Number.parseInt(params.get(section.id), 10);
  if (Number.isInteger(value) && value >= 0 && value < section.variants.length) {
    state[section.id] = value;
  }
}
const toneParam = Number.parseInt(params.get('tone'), 10);
if (toneParam >= 0 && toneParam < TONES.length) state.tone = toneParam;
state.wireframe = params.get('wire') === '1';
if (params.get('view') === 'side') state.view = 'side';
if (params.get('mode') === 'outfit') state.mode = 'outfit';
for (const [key, param] of [['bust','ob'],['belly','om'],['hips','oh'],['legs','ol']]) {
  const value = Number.parseInt(params.get(param), 10);
  if (value >= 0 && value < 3) state.outfit[key] = value;
}

// --- Path helpers -----------------------------------------------------------

const pt = (x, y) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10];

/** Smooth closed path through points (Catmull-Rom -> cubic Bezier). */
function smoothClosed(points) {
  const n = points.length;
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const c1 = pt(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6);
    const c2 = pt(p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6);
    d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`;
  }
  return `${d} Z`;
}

/** Smooth open path through points. */
function smoothOpen(points) {
  if (points.length < 3) return `M ${points.map((p) => p.join(' ')).join(' L ')}`;
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1 = pt(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6);
    const c2 = pt(p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6);
    d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

/** Symmetric torso section: fixed boundary half-widths, variable middle. */
function sectionPath(y0, y1, top, mid, bottom, midFrac = 0.52) {
  const h = y1 - y0;
  const left = [
    [CX - top, y0],
    [CX - mid * 0.97, y0 + h * 0.26],
    [CX - mid, y0 + h * midFrac],
    [CX - bottom * 1.01, y0 + h * 0.8],
    [CX - bottom, y1],
  ];
  const right = left.slice().reverse().map(([x, y]) => [2 * CX - x, y]);
  return smoothClosed([...left, ...right]);
}

function ellipse(cx, cy, rx, ry, attrs) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${attrs}/>`;
}

// --- Section shape builders (each returns { shapes, clip, extra }) ----------

function buildHead(v, tone) {
  const neck = smoothClosed([
    [CX - 14, 112], [CX - 16, 150], [CX + 16, 150], [CX + 14, 112],
  ]);
  const face = smoothClosed([
    [CX, 26], [CX - v.w * 0.82, 38], [CX - v.w, 66], [CX - v.w * 0.9, 94],
    [CX - v.jaw, 116], [CX, 130], [CX + v.jaw, 116], [CX + v.w * 0.9, 94],
    [CX + v.w, 66], [CX + v.w * 0.82, 38],
  ]);

  let hairBack = '';
  if (v.hair === 'bob' || v.hair === 'long') {
    const bottom = v.hair === 'bob' ? 138 : 248;
    const hw = v.w + (v.hair === 'bob' ? 11 : 15);
    hairBack = `<path d="${smoothClosed([
      [CX, 16], [CX - hw * 0.85, 28], [CX - hw, 74], [CX - hw * 0.94, bottom - 26],
      [CX - hw * 0.72, bottom], [CX + hw * 0.72, bottom], [CX + hw * 0.94, bottom - 26],
      [CX + hw, 74], [CX + hw * 0.85, 28],
    ])}" fill="url(#hairGrad)" stroke="${tone.line}" stroke-width="1.6"/>`;
  }
  const bun = v.hair === 'bun'
    ? ellipse(CX, 20, 21, 18, `fill="url(#hairGrad)" stroke="${tone.line}" stroke-width="1.6"`)
    : '';
  const fringeY = v.hair === 'pixie' ? 52 : 58;
  const hairCap = `<path d="${smoothClosed([
    [CX - v.w - 3, 84], [CX - v.w - 2, 44], [CX - v.w * 0.55, 22], [CX, 17],
    [CX + v.w * 0.55, 22], [CX + v.w + 2, 44], [CX + v.w + 3, 84],
    [CX + v.w * 0.62, fringeY + 8], [CX + v.w * 0.2, fringeY - 4],
    [CX - v.w * 0.35, fringeY + 6], [CX - v.w * 0.75, fringeY + 12],
  ])}" fill="url(#hairGrad)" stroke="${tone.line}" stroke-width="1.6"/>`;

  const features = `
    <g fill="none" stroke="${tone.line}" stroke-width="2" stroke-linecap="round">
      <path d="M ${CX - 26} 76 Q ${CX - 17} 71 ${CX - 8} 76"/>
      <path d="M ${CX + 8} 76 Q ${CX + 17} 71 ${CX + 26} 76"/>
      <path d="M ${CX} 88 L ${CX - 3} 101 Q ${CX} 104 ${CX + 4} 101"/>
      <path d="M ${CX - 10} 114 Q ${CX} 120 ${CX + 10} 114"/>
    </g>
    <circle cx="${CX - 17}" cy="86" r="3" fill="${tone.line}"/>
    <circle cx="${CX + 17}" cy="86" r="3" fill="${tone.line}"/>`;

  return {
    clip: [face],
    body: `
      <path d="${neck}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.6"/>
      ${hairBack}${bun}
      <path d="${face}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>
      ${features}${hairCap}`,
    contourBox: { y0: 30, y1: 128, half: v.w },
  };
}

function buildUpper(v, tone, hipsVariant) {
  const torso = smoothClosed([
    [CX - 17, 130], [CX - v.shoulder * 0.72, 140], [CX - v.shoulder, 152],
    [CX - 64, 196], [CX - 60, 226], [CX + 60, 226], [CX + 64, 196],
    [CX + v.shoulder, 152], [CX + v.shoulder * 0.72, 140], [CX + 17, 130],
  ]);
  const arms = [];
  const hands = [];
  for (const sign of [-1, 1]) {
    const s = v.shoulder;
    const a = v.arm;
    // Extra outward angle so hands never touch the hips, even Wide + Slim.
    // Innermost point is the thumb (center +11, rotated extent ~7), not the
    // main hand ellipse — measure clearance from the thumb.
    const handInner = s - a * 0.45 + 11 - 7;
    const clear = Math.max(0, hipsVariant.w + 12 - handInner);
    // Arms angled slightly away from the torso, gap widening toward the hands.
    arms.push(smoothClosed([
      [CX + sign * (s - 8), 140],
      [CX + sign * (s + a * 0.55 + 6), 188],
      [CX + sign * (s + a * 0.38 + 12 + clear * 0.65), 282],
      [CX + sign * (s + 21 + clear), 392],
      [CX + sign * (s - a * 1.05 + 15 + clear), 396],
      [CX + sign * (s - a * 0.82 + 12 + clear * 0.65), 288],
      [CX + sign * (s - a * 0.95 + 6), 196],
      [CX + sign * 58, 166],
    ]));
    hands.push(ellipse(
      CX + sign * (s - a * 0.45 + 22 + clear), 424, 13, 27,
      `fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.6" `
      + `transform="rotate(${sign * 5} ${CX + sign * (s - a * 0.45 + 22 + clear)} 424)"`,
    ));
    hands.push(ellipse(
      CX + sign * (s - a * 0.45 + 11 + clear), 414, 5, 13,
      `fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.4" `
      + `transform="rotate(${sign * 24} ${CX + sign * (s - a * 0.45 + 11 + clear)} 414)"`,
    ));
  }
  const collarbones = `
    <g fill="none" stroke="${tone.line}" stroke-width="1.6" stroke-linecap="round" opacity="0.7">
      <path d="M ${CX - 44} 158 Q ${CX - 22} 166 ${CX - 6} 160"/>
      <path d="M ${CX + 44} 158 Q ${CX + 22} 166 ${CX + 6} 160"/>
    </g>`;
  return {
    clip: [torso, ...arms],
    body: `
      ${arms.map((d) => `<path d="${d}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>`).join('')}
      <path d="${torso}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>
      ${collarbones}${hands.join('')}`,
    contourBox: { y0: 140, y1: 396, half: v.shoulder + v.arm * 0.6 },
  };
}

function buildBust(v, tone) {
  const shape = sectionPath(226, 300, 60, v.w, 47, 0.46);
  const cupY = 258 + v.lift * 8;
  const bra = `
    <path d="${smoothClosed([
      [CX - v.w + 4, 240], [CX - 30, 234], [CX, 248], [CX + 30, 234],
      [CX + v.w - 4, 240], [CX + v.w - 10, 284], [CX + 34, 294],
      [CX, 288], [CX - 34, 294], [CX - v.w + 10, 284],
    ])}" fill="url(#garmentGrad)" stroke="${tone.line}" stroke-width="1.6"/>
    <g fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2" stroke-linecap="round">
      <path d="M ${CX - v.w + 16} ${cupY + 18} Q ${CX - 34} ${cupY + 34} ${CX - 8} ${cupY + 16}"/>
      <path d="M ${CX + v.w - 16} ${cupY + 18} Q ${CX + 34} ${cupY + 34} ${CX + 8} ${cupY + 16}"/>
    </g>`;
  return {
    clip: [shape],
    body: `<path d="${shape}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>${bra}`,
    contourBox: { y0: 230, y1: 298, half: v.w },
  };
}

function buildBelly(v, tone) {
  const shape = sectionPath(300, 390, 47, v.w, 51, 0.55);
  const abs = v.abs ? `
    <g fill="none" stroke="${tone.line}" stroke-width="1.8" stroke-linecap="round" opacity="0.75">
      <path d="M ${CX} 312 L ${CX} 378"/>
      <path d="M ${CX - 30} 332 Q ${CX} 340 ${CX + 30} 332"/>
      <path d="M ${CX - 32} 356 Q ${CX} 364 ${CX + 32} 356"/>
    </g>` : '';
  return {
    clip: [shape],
    body: `
      <path d="${shape}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>
      ${abs}
      <circle cx="${CX}" cy="352" r="3" fill="${tone.line}"/>`,
    contourBox: { y0: 304, y1: 388, half: v.w },
  };
}

function buildHips(v, tone, legsVariant) {
  const bottom = legsVariant.stance + legsVariant.thigh - 2;
  // Keep the hip silhouette flush with the leg tops so no skin flap
  // peeks out beside the briefs where hips meet legs.
  const flush = Math.max(legsVariant.stance + legsVariant.thigh, v.w - 2) - 7;
  const shape = sectionPath(390, 452, 51, Math.min(v.w, flush), bottom - 12, 0.48);
  const briefs = `
    <path d="${smoothClosed([
      [CX - v.w + 6, 408], [CX - 34, 400], [CX + 34, 400], [CX + v.w - 6, 408],
      [CX + v.w - 16, 452], [CX + 30, 478], [CX, 470], [CX - 30, 478],
      [CX - v.w + 16, 452],
    ])}" fill="url(#garmentGrad)" stroke="${tone.line}" stroke-width="1.6"/>`;
  return {
    clip: [shape],
    body: `<path d="${shape}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>${briefs}`,
    contourBox: { y0: 394, y1: 484, half: v.w },
  };
}

function buildLegs(v, tone, hipsVariant) {
  const legs = [];
  const feet = [];
  for (const sign of [-1, 1]) {
    const c = CX + sign * v.stance;
    // Leg shape reaches the top of the hips: outer edge follows the hip
    // contour down into the thigh, top edge slopes to the crotch.
    const topOuter = Math.max(v.stance + v.thigh, hipsVariant.w - 2);
    legs.push(smoothClosed([
      [CX + sign * (topOuter - 16), 408],
      [CX + sign * (topOuter - 9), 438],
      [CX + sign * (topOuter - 8), 470],
      [c + sign * v.thigh * 1.03, 556],
      [c + sign * v.calf * 1.18, 622],
      [c + sign * v.calf, 676],
      [c + sign * 13, 726],
      [c - sign * 13, 726],
      [c - sign * v.calf * 0.9, 672],
      [c - sign * v.calf * 1.05, 620],
      [c - sign * v.thigh * 0.84, 548],
      [CX + sign * 5, 482],
    ]));
    feet.push(ellipse(
      c + sign * 3, 740, 21, 11,
      `fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.6"`,
    ));
    feet.push(`<path d="M ${c - 12} 744 Q ${c + 3} 750 ${c + 18} 744" fill="none"
      stroke="${tone.line}" stroke-width="1.4" stroke-linecap="round"/>`);
  }
  // Briefs drawn over the leg tops so the garment edge, not a skin
  // triangle, defines the hip-to-thigh transition.
  const briefs = `
    <path d="${smoothClosed([
      [CX - hipsVariant.w + 6, 408], [CX - 34, 400], [CX + 34, 400],
      [CX + hipsVariant.w - 6, 408], [CX + hipsVariant.w - 9, 460],
      [CX + 32, 486], [CX, 478], [CX - 32, 486],
      [CX - hipsVariant.w + 9, 460],
    ])}" fill="url(#garmentGrad)" stroke="${tone.line}" stroke-width="1.6"/>`;
  const knees = [-1, 1].map((sign) => ellipse(
    CX + sign * v.stance, 624, v.calf * 0.72, 12,
    `fill="none" stroke="${tone.line}" stroke-width="1.4" opacity="0.65"`,
  )).join('');
  return {
    clip: legs,
    body: `
      ${legs.map((d) => `<path d="${d}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>`).join('')}
      ${briefs}${knees}${feet.join('')}`,
    contourBox: { y0: 400, y1: 730, half: Math.max(v.stance + v.thigh, hipsVariant.w - 2) },
  };
}

const BUILDERS = {
  head: (v, tone) => buildHead(v, tone),
  upper: (v, tone) => buildUpper(v, tone, SECTIONS[4].variants[state.hips]),
  bust: (v, tone) => buildBust(v, tone),
  belly: (v, tone) => buildBelly(v, tone),
  hips: (v, tone) => buildHips(v, tone, SECTIONS[5].variants[state.legs]),
  legs: (v, tone) => buildLegs(v, tone, SECTIONS[4].variants[state.hips]),
};

// --- Side-profile builders (facing right, front = +x) -----------------------
// Same variants, mapped to depth/projection instead of width.

function buildHeadSide(v, tone) {
  const jawShift = (v.jaw - 28) * 0.5;
  const face = smoothClosed([
    [258, 24], [284, 38], [294, 60], [295, 76], [309, 90], [297, 99],
    [301, 107], [295 + jawShift, 121], [276, 129], [283, 150], [249, 150],
    [245, 116], [226, 94], [224, 52], [238, 30],
  ]);
  let hairBack = '';
  if (v.hair === 'bob' || v.hair === 'long') {
    const bottom = v.hair === 'bob' ? 142 : 252;
    hairBack = `<path d="${smoothClosed([
      [262, 14], [228, 22], [212, 58], [214, bottom - 30], [226, bottom],
      [252, bottom - 6], [250, 96], [258, 44], [282, 30],
    ])}" fill="url(#hairGrad)" stroke="${tone.line}" stroke-width="1.6"/>`;
  }
  const bun = v.hair === 'bun'
    ? ellipse(224, 32, 19, 17, `fill="url(#hairGrad)" stroke="${tone.line}" stroke-width="1.6"`)
    : '';
  const cap = `<path d="${smoothClosed([
    [222, 78], [226, 40], [250, 18], [280, 26], [296, 52], [288, 58],
    [268, 44], [244, 48], [232, 84],
  ])}" fill="url(#hairGrad)" stroke="${tone.line}" stroke-width="1.6"/>`;
  return {
    clip: [face],
    body: `
      ${hairBack}${bun}
      <path d="${face}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>
      <circle cx="286" cy="84" r="3" fill="${tone.line}"/>
      <path d="M 278 74 Q 286 70 293 74" fill="none" stroke="${tone.line}"
        stroke-width="2" stroke-linecap="round"/>
      ${cap}`,
    contourBox: { y0: 28, y1: 146, half: 42, cx: 262 },
  };
}

function buildUpperSide(v, tone) {
  const depth = 72 + (v.shoulder - 76) * 0.5;
  const torso = smoothClosed([
    [283, 138], [292, 182], [289, 226], [289 - depth, 226],
    [289 - depth - 4, 186], [289 - depth + 2, 156], [258, 140],
  ]);
  const a = v.arm;
  const arm = smoothClosed([
    [250, 146], [252 + a * 1.15, 158], [256 + a * 0.95, 262],
    [262 + a * 0.8, 300], [266 + a * 0.55, 394], [254 + a * 0.1, 398],
    [248, 306], [244, 272], [238, 180],
  ]);
  const hand = ellipse(262 + a * 0.32, 424, 12, 27,
    `fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.6"`);
  return {
    clip: [torso, arm],
    body: `
      <path d="${torso}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>
      <path d="${arm}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>
      ${ellipse(258, 162, a * 0.95, a * 0.95,
        `fill="none" stroke="${tone.line}" stroke-width="1.4" opacity="0.6"`)}
      ${hand}
      <g fill="none" stroke="${tone.line}" stroke-width="1.3" stroke-linecap="round" opacity="0.7">
        <path d="M ${256 + a * 0.32} 436 L ${256 + a * 0.32} 448"/>
        <path d="M ${263 + a * 0.32} 438 L ${263 + a * 0.32} 450"/>
        <path d="M ${270 + a * 0.32} 436 L ${270 + a * 0.32} 447"/>
      </g>`,
    contourBox: { y0: 142, y1: 396, half: 34, cx: 264 },
  };
}

function buildBustSide(v, tone) {
  const apex = 289 + v.lift * 36;
  const shape = smoothClosed([
    [289, 226], [apex - 12, 240], [apex, 262], [apex - 16, 288],
    [283, 300], [216, 300], [216, 226],
  ]);
  const bra = `<path d="${smoothClosed([
    [290, 232], [apex - 4, 244], [apex + 2, 264], [apex - 12, 290],
    [284, 296], [230, 292], [228, 240],
  ])}" fill="url(#garmentGrad)" stroke="${tone.line}" stroke-width="1.6"/>`;
  return {
    clip: [shape],
    body: `<path d="${shape}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>${bra}`,
    contourBox: { y0: 230, y1: 298, half: 40, cx: 272 },
  };
}

function buildBellySide(v, tone) {
  const front = 283 + (v.w - 53) * 0.95;
  const shape = smoothClosed([
    [283, 300], [front, 336], [front - 4, 368], [279, 390],
    [228, 390], [218, 348], [216, 300],
  ]);
  const abs = v.abs ? `
    <g fill="none" stroke="${tone.line}" stroke-width="1.8" stroke-linecap="round" opacity="0.75">
      <path d="M ${front - 14} 330 Q ${front - 6} 338 ${front - 14} 346"/>
      <path d="M ${front - 15} 356 Q ${front - 7} 364 ${front - 15} 372"/>
    </g>` : '';
  return {
    clip: [shape],
    body: `
      <path d="${shape}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>
      ${abs}
      <circle cx="${front - 8}" cy="352" r="3" fill="${tone.line}"/>`,
    contourBox: { y0: 304, y1: 388, half: 30, cx: 264 },
  };
}

function buildHipsSide(v, tone) {
  const butt = 222 - (v.w - 68) * 1.0;
  const shape = smoothClosed([
    [279, 390], [284, 428], [276, 486], [252, 486],
    [butt + 6, 462], [butt, 434], [232, 402],
  ]);
  const briefs = `<path d="${smoothClosed([
    [282, 406], [286, 432], [278, 470], [258, 478],
    [butt + 10, 456], [butt + 4, 428], [242, 404],
  ])}" fill="url(#garmentGrad)" stroke="${tone.line}" stroke-width="1.6"/>`;
  return {
    clip: [shape],
    body: `<path d="${shape}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>${briefs}`,
    contourBox: { y0: 394, y1: 484, half: 38, cx: 258 },
  };
}

function buildLegsSide(v, tone) {
  const leg = (shift, fill) => smoothClosed([
    [276 + shift, 472], [280 + shift, 556], [274 + shift, 622],
    [272 + shift, 676], [270 + shift, 728], [248 + shift, 728],
    [234 + shift - v.calf * 0.35, 678], [240 + shift, 624],
    [232 + shift - v.thigh * 0.3, 548], [222 + shift, 486],
  ]);
  const near = leg(0);
  const far = leg(-17);
  const foot = (shift, fill) => `<path d="${smoothClosed([
    [248 + shift, 724], [272 + shift, 724], [292 + shift, 736],
    [306 + shift, 746], [304 + shift, 754], [252 + shift, 754], [246 + shift, 740],
  ])}" fill="${fill}" stroke="${tone.line}" stroke-width="1.6"/>`;
  return {
    clip: [near],
    body: `
      <path d="${far}" fill="${tone.shade}" stroke="${tone.line}" stroke-width="1.6" opacity="0.75"/>
      ${foot(-17, tone.shade)}
      <path d="${near}" fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.8"/>
      ${ellipse(262, 624, 17, 12,
        `fill="none" stroke="${tone.line}" stroke-width="1.4" opacity="0.65"`)}
      ${foot(0, 'url(#skinGrad)')}`,
    contourBox: { y0: 494, y1: 730, half: 30, cx: 260 },
  };
}

const SIDE_BUILDERS = {
  head: (v, tone) => buildHeadSide(v, tone),
  upper: (v, tone) => buildUpperSide(v, tone),
  bust: (v, tone) => buildBustSide(v, tone),
  belly: (v, tone) => buildBellySide(v, tone),
  hips: (v, tone) => buildHipsSide(v, tone),
  legs: (v, tone) => buildLegsSide(v, tone),
};

// Draw order: legs first, head last, so overlaps layer naturally.
const DRAW_ORDER = ['hips', 'legs', 'belly', 'bust', 'upper', 'head'];
const DRAW_ORDER_SIDE = ['legs', 'hips', 'belly', 'bust', 'upper', 'head'];


// --- Outfit mode --------------------------------------------------------------
// Three clothing options each for bust, midriff (belly), hips and legs.
// Pieces are drawn over the body sections, sized from the current body
// variants, so e.g. a skirt fully covers the hips and thigh tops.

const OUTFITS = {
  bust: ['Strapless top', 'Tank top', 'Sports bra'],
  belly: ['Bare midriff', 'Fitted top', 'Corset'],
  hips: ['Briefs', 'Skirt', 'Shorts'],
  legs: ['Bare legs', 'Leggings', 'Knee socks'],
};
const OUTFIT_DEFAULTS = { bust: 0, belly: 0, hips: 0, legs: 0 };

function garment(d, fill, tone, extra = '') {
  return `<path d="${d}" fill="${fill}" stroke="${tone.line}" stroke-width="1.6"/>${extra}`;
}

function outfitFront(tone) {
  const bust = SECTIONS[2].variants[state.bust];
  const belly = SECTIONS[3].variants[state.belly];
  const hips = SECTIONS[4].variants[state.hips];
  const legs = SECTIONS[5].variants[state.legs];
  const pieces = { legs: '', hips: '', belly: '', bust: '' };

  // Legs first (under hips clothing).
  if (state.outfit.legs === 1) { // Leggings
    pieces.legs = [-1, 1].map((sign) => {
      const c = CX + sign * legs.stance;
      return garment(smoothClosed([
        [CX + sign * (hips.w - 6), 452], [c + sign * (legs.thigh + 3), 556],
        [c + sign * (legs.calf + 3), 676], [c + sign * 15, 726],
        [c - sign * 15, 726], [c - sign * (legs.calf + 2), 672],
        [c - sign * (legs.thigh * 0.84 + 3), 548], [CX + sign * 4, 470],
      ]), '#2e3550', tone);
    }).join('');
  } else if (state.outfit.legs === 2) { // Knee socks
    pieces.legs = [-1, 1].map((sign) => {
      const c = CX + sign * legs.stance;
      const sock = garment(smoothClosed([
        [c + sign * (legs.calf + 4), 596], [c + sign * (legs.calf + 3), 676],
        [c + sign * 15, 728], [c - sign * 15, 728],
        [c - sign * (legs.calf + 2), 672], [c - sign * (legs.calf + 4), 596],
      ]), '#e8e3d8', tone);
      const band = `<path d="M ${c - legs.calf - 3} 606 L ${c + legs.calf + 3} 606 `
        + `M ${c - legs.calf - 3} 618 L ${c + legs.calf + 3} 618" `
        + 'stroke="#c0392b" stroke-width="5" fill="none"/>';
      return sock + band;
    }).join('');
  }

  // Hips clothing over leg tops.
  if (state.outfit.hips === 0) { // Briefs
    pieces.hips = garment(smoothClosed([
      [CX - hips.w + 6, 408], [CX - 34, 400], [CX + 34, 400],
      [CX + hips.w - 6, 408], [CX + hips.w - 9, 460],
      [CX + 32, 486], [CX, 478], [CX - 32, 486], [CX - hips.w + 9, 460],
    ]), 'url(#garmentGrad)', tone);
  } else if (state.outfit.hips === 1) { // Skirt — flares past hips/thighs
    const hem = hips.w + 38;
    const pleats = [-0.66, -0.33, 0, 0.33, 0.66].map((f) =>
      `<path d="M ${CX + f * (hips.w - 14)} 404 L ${CX + f * hem} 522" `
      + 'stroke="rgba(0,0,0,0.25)" stroke-width="2" fill="none"/>').join('');
    pieces.hips = garment(smoothClosed([
      [CX - hips.w + 10, 396], [CX + hips.w - 10, 396],
      [CX + hem, 516], [CX + hem * 0.5, 534], [CX, 526],
      [CX - hem * 0.5, 534], [CX - hem, 516],
    ]), '#7a4a8c', tone, pleats)
      + garment(smoothClosed([
        [CX - hips.w + 8, 392], [CX + hips.w - 8, 392],
        [CX + hips.w - 4, 412], [CX - hips.w + 4, 412],
      ]), '#5e3870', tone);
  } else { // Shorts — cover hips and upper thighs
    pieces.hips = garment(smoothClosed([
      [CX - hips.w + 4, 396], [CX + hips.w - 4, 396],
      [CX + hips.w + 8, 470], [CX + legs.stance + legs.thigh + 6, 544],
      [CX + 16, 544], [CX, 500], [CX - 16, 544],
      [CX - legs.stance - legs.thigh - 6, 544], [CX - hips.w - 8, 470],
    ]), '#3a6ea8', tone);
  }

  // Midriff.
  if (state.outfit.belly === 1) { // Fitted top
    pieces.belly = garment(
      sectionPath(298, 398, 63, belly.w + 4, 56, 0.5), '#c65b4e', tone);
  } else if (state.outfit.belly === 2) { // Corset
    const lacing = [322, 340, 358, 376].map((y) =>
      `<path d="M ${CX - 12} ${y} L ${CX + 12} ${y + 10} `
      + `M ${CX + 12} ${y} L ${CX - 12} ${y + 10}" `
      + 'stroke="#e8d8c8" stroke-width="2" fill="none"/>').join('');
    pieces.belly = garment(
      sectionPath(302, 394, 60, belly.w, 54, 0.5), '#6e2434', tone, lacing);
  }

  // Bust clothing over bust/upper body.
  if (state.outfit.bust === 0) { // Strapless top
    pieces.bust = garment(smoothClosed([
      [CX - bust.w - 2, 244], [CX - 30, 232], [CX, 244], [CX + 30, 232],
      [CX + bust.w + 2, 244], [CX + bust.w - 4, 296], [CX, 306],
      [CX - bust.w + 4, 296],
    ]), 'url(#garmentGrad)', tone);
  } else if (state.outfit.bust === 1) { // Tank top with straps
    const straps = [-1, 1].map((sign) => garment(smoothClosed([
      [CX + sign * 28, 204], [CX + sign * 54, 204],
      [CX + sign * 58, 248], [CX + sign * 32, 248],
    ]), '#c65b4e', tone)).join('');
    pieces.bust = straps + garment(smoothClosed([
      [CX - 62, 238], [CX - 30, 228], [CX, 240], [CX + 30, 228],
      [CX + 62, 238], [CX + bust.w + 2, 292], [CX, 308],
      [CX - bust.w - 2, 292],
    ]), '#c65b4e', tone);
  } else { // Sports bra with straps and band
    const straps = [-1, 1].map((sign) => garment(smoothClosed([
      [CX + sign * 26, 200], [CX + sign * 50, 200],
      [CX + sign * 54, 244], [CX + sign * 30, 244],
    ]), '#4a4a8c', tone)).join('');
    pieces.bust = straps + garment(smoothClosed([
      [CX - bust.w - 2, 240], [CX, 232], [CX + bust.w + 2, 240],
      [CX + bust.w - 2, 300], [CX, 308], [CX - bust.w + 2, 300],
    ]), '#4a4a8c', tone)
      + garment(smoothClosed([
        [CX - bust.w + 2, 296], [CX + bust.w - 2, 296],
        [CX + bust.w - 6, 312], [CX - bust.w + 6, 312],
      ]), '#33335e', tone);
  }
  return pieces.legs + pieces.hips + pieces.belly + pieces.bust;
}

function outfitSide(tone) {
  const bust = SECTIONS[2].variants[state.bust];
  const belly = SECTIONS[3].variants[state.belly];
  const hips = SECTIONS[4].variants[state.hips];
  const legs = SECTIONS[5].variants[state.legs];
  const butt = 222 - (hips.w - 68) * 1.0;
  const apex = 289 + bust.lift * 36;
  const front = 283 + (belly.w - 53) * 0.95;
  const pieces = { legs: '', hips: '', belly: '', bust: '' };

  if (state.outfit.legs === 1) { // Leggings (far + near)
    const legging = (shift, fill) => garment(smoothClosed([
      [278 + shift, 470], [282 + shift, 556], [276 + shift, 676],
      [272 + shift, 728], [246 + shift, 728],
      [232 + shift - legs.calf * 0.35, 678], [238 + shift, 624],
      [230 + shift - legs.thigh * 0.3, 548], [220 + shift, 484],
    ]), fill, tone);
    pieces.legs = legging(-17, '#232942') + legging(0, '#2e3550');
  } else if (state.outfit.legs === 2) { // Knee socks
    const sock = (shift, fill) => garment(smoothClosed([
      [276 + shift, 596], [274 + shift, 676], [272 + shift, 728],
      [246 + shift, 728], [232 + shift - legs.calf * 0.35, 678],
      [238 + shift, 596],
    ]), fill, tone);
    pieces.legs = sock(-17, '#cfc8ba') + sock(0, '#e8e3d8');
  }

  if (state.outfit.hips === 0) { // Briefs
    pieces.hips = garment(smoothClosed([
      [282, 406], [286, 432], [278, 470], [258, 478],
      [butt + 10, 456], [butt + 4, 428], [242, 404],
    ]), 'url(#garmentGrad)', tone);
  } else if (state.outfit.hips === 1) { // Skirt
    pieces.hips = garment(smoothClosed([
      [240, 394], [284, 394], [298, 520], [262, 534],
      [butt - 16, 524], [butt - 4, 440],
    ]), '#7a4a8c', tone);
  } else { // Shorts
    pieces.hips = garment(smoothClosed([
      [238, 394], [286, 394], [288, 470], [284, 544],
      [232, 544], [butt - 4, 462],
    ]), '#3a6ea8', tone);
  }

  if (state.outfit.belly === 1) { // Fitted top
    pieces.belly = garment(smoothClosed([
      [283, 298], [front + 3, 336], [front, 370], [282, 396],
      [226, 396], [214, 346], [214, 298],
    ]), '#c65b4e', tone);
  } else if (state.outfit.belly === 2) { // Corset
    pieces.belly = garment(smoothClosed([
      [283, 302], [front + 2, 338], [front - 2, 368], [280, 392],
      [228, 392], [216, 348], [216, 302],
    ]), '#6e2434', tone);
  }

  if (state.outfit.bust === 0) { // Strapless top
    pieces.bust = garment(smoothClosed([
      [290, 232], [apex - 4, 244], [apex + 2, 264], [apex - 12, 290],
      [284, 296], [230, 292], [228, 240],
    ]), 'url(#garmentGrad)', tone);
  } else if (state.outfit.bust === 1) { // Tank top
    pieces.bust = garment(smoothClosed([
      [252, 192], [276, 192], [290, 232], [apex - 4, 244],
      [apex + 2, 264], [apex - 12, 292], [284, 300],
      [228, 296], [226, 232],
    ]), '#c65b4e', tone);
  } else { // Sports bra
    pieces.bust = garment(smoothClosed([
      [248, 188], [272, 188], [290, 230], [apex - 2, 244],
      [apex + 2, 266], [apex - 14, 294], [284, 302],
      [228, 298], [226, 234],
    ]), '#4a4a8c', tone);
  }
  const upper = SECTIONS[1].variants[state.upper];
  const a = upper.arm;
  const armOverlay = garment(smoothClosed([
    [250, 146], [252 + a * 1.15, 158], [256 + a * 0.95, 262],
    [262 + a * 0.8, 300], [266 + a * 0.55, 394], [254 + a * 0.1, 398],
    [248, 306], [244, 272], [238, 180],
  ]), 'url(#skinGrad)', tone)
    + ellipse(262 + a * 0.32, 424, 12, 27,
      `fill="url(#skinGrad)" stroke="${tone.line}" stroke-width="1.6"`);
  return pieces.legs + pieces.hips + pieces.belly + pieces.bust + armOverlay;
}

/** Wireframe-style contour lines clipped inside a section's shapes. */
function contours(sectionId, box, tone) {
  const cx = box.cx ?? CX;
  const rows = state.wireframe ? 9 : 5;
  const lines = [];
  for (let i = 1; i < rows; i += 1) {
    const y = box.y0 + ((box.y1 - box.y0) * i) / rows;
    lines.push(ellipse(
      cx, y, box.half * 0.96, 9 + (box.y1 - box.y0) / 60,
      `fill="none" stroke="${tone.line}" stroke-width="1" opacity="0.4"`,
    ));
  }
  for (const frac of [-0.62, -0.3, 0, 0.3, 0.62]) {
    const x = cx + frac * box.half;
    lines.push(`<path d="${smoothOpen([
      [x, box.y0], [x + frac * 7, (box.y0 + box.y1) / 2], [x, box.y1],
    ])}" fill="none" stroke="${tone.line}" stroke-width="1" opacity="0.35"/>`);
  }
  if (state.wireframe) {
    for (let i = -3; i <= 3; i += 1) {
      lines.push(`<line x1="${cx - box.half}" y1="${box.y0 + i * 34}" `
        + `x2="${cx + box.half}" y2="${box.y0 + i * 34 + (box.y1 - box.y0) * 0.55}" `
        + `stroke="${tone.line}" stroke-width="0.8" opacity="0.28"/>`);
    }
  }
  return `<g clip-path="url(#clip-${sectionId})">${lines.join('')}</g>`;
}

function render() {
  const tone = TONES[state.tone];
  const hairColor = SECTIONS[0].variants[state.head].hairColor;
  const built = {};
  for (const section of SECTIONS) {
    const builders = state.view === 'side' ? SIDE_BUILDERS : BUILDERS;
    built[section.id] = builders[section.id](section.variants[state[section.id]], tone);
  }

  const fillOpacity = state.wireframe ? 0.22 : 1;
  const defs = `
    <defs>
      <linearGradient id="skinGrad" x1="0" x2="1">
        <stop offset="0" stop-color="${tone.shade}"/>
        <stop offset="0.28" stop-color="${tone.base}"/>
        <stop offset="0.5" stop-color="${tone.light}"/>
        <stop offset="0.72" stop-color="${tone.base}"/>
        <stop offset="1" stop-color="${tone.shade}"/>
      </linearGradient>
      <linearGradient id="hairGrad" x1="0" x2="1">
        <stop offset="0" stop-color="${hairColor}"/>
        <stop offset="0.5" stop-color="${hairColor}" stop-opacity="0.78"/>
        <stop offset="1" stop-color="${hairColor}"/>
      </linearGradient>
      <linearGradient id="garmentGrad" x1="0" x2="1">
        <stop offset="0" stop-color="#2b7a78"/>
        <stop offset="0.5" stop-color="#45a8a2"/>
        <stop offset="1" stop-color="#2b7a78"/>
      </linearGradient>
      ${SECTIONS.map((s) => `<clipPath id="clip-${s.id}">${
        built[s.id].clip.map((d) => `<path d="${d}"/>`).join('')
      }</clipPath>`).join('')}
    </defs>`;

  // Ground shadow + section seam lines.
  const seamHalf = state.view === 'side' ? 62 : 118;
  const seamCx = state.view === 'side' ? 262 : CX;
  const seams = [150, 226, 300, 390, 486].map((y) => `
    <line x1="${seamCx - seamHalf}" y1="${y}" x2="${seamCx + seamHalf}" y2="${y}"
      stroke="rgba(238,241,248,0.16)" stroke-width="1" stroke-dasharray="3 6"/>`).join('');

  const body = (state.view === 'side' ? DRAW_ORDER_SIDE : DRAW_ORDER).map((id) => `
    <g fill-opacity="${fillOpacity}">${built[id].body}</g>
    ${contours(id, built[id].contourBox, tone)}`).join('')
    + (state.mode === 'outfit'
      ? `<g>${state.view === 'side' ? outfitSide(tone) : outfitFront(tone)}</g>` : '');

  document.getElementById('doll').innerHTML = `
    ${defs}
    ${ellipse(state.view === 'side' ? 264 : CX, 756, state.view === 'side' ? 82 : 128, 15, 'fill="rgba(0,0,0,0.4)"')}
    ${seams}
    ${body}`;

  // Labels, summary, URL state.
  for (const section of SECTIONS) {
    const label = document.querySelector(`[data-label="${section.id}"]`);
    if (label) {
      const name = state.mode === 'outfit' && OUTFITS[section.id]
        ? OUTFITS[section.id][state.outfit[section.id]]
        : section.variants[state[section.id]].name;
      label.innerHTML = `${section.label} · <strong>${name}</strong>`;
    }
  }
  document.getElementById('summary').textContent = SECTIONS
    .map((s) => `${s.label}: ${state.mode === 'outfit' && OUTFITS[s.id]
      ? OUTFITS[s.id][state.outfit[s.id]] : s.variants[state[s.id]].name}`)
    .join(' · ');

  const next = new URLSearchParams();
  for (const section of SECTIONS) next.set(section.id, state[section.id]);
  next.set('tone', state.tone);
  if (state.wireframe) next.set('wire', '1');
  if (state.view === 'side') next.set('view', 'side');
  if (state.mode === 'outfit') {
    next.set('mode', 'outfit');
    next.set('ob', state.outfit.bust); next.set('om', state.outfit.belly);
    next.set('oh', state.outfit.hips); next.set('ol', state.outfit.legs);
  }
  window.history.replaceState(null, '', `?${next.toString()}`);

  document.querySelectorAll('.tone').forEach((button) => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.tone) === state.tone));
  });
  document.getElementById('toggle-wireframe')
    .setAttribute('aria-pressed', String(state.wireframe));
  document.getElementById('doll').setAttribute('aria-label',
    `${state.view === 'side' ? 'Side-profile' : 'Front-view'} mannequin doll `
    + 'with six interchangeable body sections');
  document.getElementById('view-front')
    .setAttribute('aria-pressed', String(state.view === 'front'));
  document.getElementById('view-side')
    .setAttribute('aria-pressed', String(state.view === 'side'));
  document.getElementById('mode-body')
    .setAttribute('aria-pressed', String(state.mode === 'body'));
  document.getElementById('mode-outfit')
    .setAttribute('aria-pressed', String(state.mode === 'outfit'));
}

// --- Arrow rows ---------------------------------------------------------------

const stage = document.getElementById('stage');
for (const section of SECTIONS) {
  const row = document.createElement('div');
  row.className = 'arrow-row';
  row.style.top = `${(section.arrowY / HEIGHT) * 100}%`;

  const prev = document.createElement('button');
  prev.type = 'button';
  prev.className = 'arrow';
  prev.textContent = '‹';
  prev.setAttribute('aria-label', `Previous ${section.label} shape`);
  prev.addEventListener('click', () => cycle(section, -1));

  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'arrow';
  next.textContent = '›';
  next.setAttribute('aria-label', `Next ${section.label} shape`);
  next.addEventListener('click', () => cycle(section, 1));

  const label = document.createElement('span');
  label.className = 'section-label';
  label.dataset.label = section.id;

  row.append(prev, label, next);
  stage.append(row);
}

function cycle(section, delta) {
  if (state.mode === 'outfit' && OUTFITS[section.id]) {
    state.outfit[section.id] = (state.outfit[section.id] + delta + 3) % 3;
  } else {
    const count = section.variants.length;
    state[section.id] = (state[section.id] + delta + count) % count;
  }
  render();
}

document.getElementById('randomize').addEventListener('click', () => {
  for (const section of SECTIONS) {
    if (state.mode === 'outfit' && OUTFITS[section.id]) {
      state.outfit[section.id] = Math.floor(Math.random() * 3);
    } else {
      state[section.id] = Math.floor(Math.random() * section.variants.length);
    }
  }
  render();
});

document.getElementById('reset').addEventListener('click', () => {
  Object.assign(state, DEFAULTS);
  state.outfit = { ...OUTFIT_DEFAULTS };
  render();
});

document.getElementById('toggle-wireframe').addEventListener('click', () => {
  state.wireframe = !state.wireframe;
  render();
});

document.querySelectorAll('.tone').forEach((button) => {
  button.addEventListener('click', () => {
    state.tone = Number(button.dataset.tone);
    render();
  });
});

document.getElementById('download').addEventListener('click', () => {
  const svg = document.getElementById('doll').cloneNode(true);
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  background.setAttribute('width', '520');
  background.setAttribute('height', '780');
  background.setAttribute('fill', '#161b29');
  svg.insertBefore(background, svg.firstChild);
  const blob = new Blob([new XMLSerializer().serializeToString(svg)],
    { type: 'image/svg+xml' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'build-your-doll.svg';
  link.click();
  URL.revokeObjectURL(link.href);
});

document.getElementById('mode-body').addEventListener('click', () => {
  state.mode = 'body';
  render();
});
document.getElementById('mode-outfit').addEventListener('click', () => {
  state.mode = 'outfit';
  render();
});
document.getElementById('view-front').addEventListener('click', () => {
  state.view = 'front';
  render();
});

document.getElementById('view-side').addEventListener('click', () => {
  state.view = 'side';
  render();
});

render();
