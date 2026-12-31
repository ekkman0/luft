import { PORTRAITS } from './portraits.js';

/**
 * Flat portraits built from parts. A spec reads:
 * "bg|skin|shape|hair,colour|eyes|brows|nose|mouth|top,colour|extras"
 */
const C = {
  sky: '#a9cfe6', sand: '#e8cf9f', coral: '#f0866a', mint: '#a5d3bd', plum: '#8d6a8f', sun: '#f3bd45', navy: '#2c4a6e', rose: '#eab0ad', moss: '#8a9a5b', stone: '#c3c8c9',
  ink: '#1b2733', white: '#f7f5ef', red: '#c63d2f', blue: '#3d74b8', green: '#3f7a57', teal: '#2f7f86', grey: '#6d7780', brown: '#7a5236', orange: '#e2702e', pink: '#dd7f9a', cream: '#efe3c8', lilac: '#a99bc9', wine: '#7b2d3b', yellow: '#eec244',
};
const HAIR = { blk: '#1f1d22', drk: '#3a2920', brn: '#6b4428', red: '#b5502a', bln: '#d9ac58', gry: '#98a0a3', wht: '#e6e6e1', pnk: '#d9668b', blu: '#3f72a6', grn: '#4c8a68' };
const SKIN = { 1: ['#f6d7c3', '#e3b59b'], 2: ['#eec19f', '#d79f7a'], 3: ['#dba577', '#bf8557'], 4: ['#c0854f', '#a06a39'], 5: ['#95613a', '#774a29'], 6: ['#6d4529', '#53321c'], 7: ['#4d3021', '#382115'] };
const SHAPE = { round: [18, 13, 66], long: [16, 9, 69], square: [18, 17, 66], heart: [18, 6, 67], wide: [20.5, 16, 64], small: [16.5, 12, 63] };

const circ = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const path = (d, f) => `<path d="${d}" fill="${f}"/>`;
const line = (d, s, w = 1.6) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

function hair(kind, c, L, R) {
  const cap = (y, dip) => `M${L - 1} 45C${L - 4} ${y + 6} 38 ${y} 50 ${y}S${R + 4} ${y + 6} ${R + 1} 45L${R - 1.5} 37C${R - 5} ${dip} 60 ${dip - 2} 50 ${dip - 2}S${L + 5} ${dip} ${L + 1.5} 37Z`;
  const H = {
    bald: ['', ''],
    buzz: ['', path(cap(21, 31), c)],
    short: ['', path(`M${L - 1} 45C${L - 5} 22 37 15 52 16C68 15 ${R + 5} 25 ${R + 1} 45L${R - 2} 36C${R - 6} 31 61 31 53 32C44 33 ${L + 7} 30 ${L + 2} 37Z`, c)],
    side: ['', path(`M${L - 1} 45C${L - 6} 20 38 12 53 14C69 14 ${R + 5} 25 ${R + 1} 45L${R - 2} 36C62 35 48 33 40 25C39 31 ${L + 4} 33 ${L + 2} 38Z`, c)],
    fringe: ['', path(`M${L - 2} 48C${L - 7} 20 38 13 52 14C68 14 ${R + 6} 25 ${R + 1} 47L${R - 1} 38C${R - 6} 36 ${R - 8} 33 62 29C58 38 44 42 ${L + 3} 41Z`, c)],
    spiky: ['', path(`M${L - 1} 45L${L - 4} 33L${L - 6} 24L${L + 3} 24L${L + 3} 14L42 19L47 10L53 18L61 11L62 20L${R + 4} 17L${R + 1} 27L${R + 5} 32L${R + 1} 45L${R - 2} 36L62 30L55 34L49 30L42 34L${L + 5} 31L${L + 2} 38Z`, c)],
    flat: ['', path(`M${L - 1} 44L${L - 2} 15Q${L - 2} 12 ${L + 1} 12L${R - 1} 12Q${R + 2} 12 ${R + 2} 15L${R + 1} 44L${R - 2} 33L${L + 2} 33Z`, c)],
    curly: ['', [[L, 38, 6], [L, 29, 7], [L + 6, 21, 7.5], [45, 17, 8], [55, 17, 8], [R - 6, 21, 7.5], [R, 29, 7], [R, 38, 6], [42, 25, 6], [50, 25, 6], [58, 25, 6]].map((a) => circ(...a, c)).join('')],
    afro: [circ(50, 35, 28, c), path(cap(18, 32), c)],
    bob: [path(`M${L - 6} 62C${L - 9} 20 36 13 50 13S${R + 9} 20 ${R + 6} 62Q${R + 5} 66 ${R - 2} 65L${L + 2} 65Q${L - 5} 66 ${L - 6} 62Z`, c), path(`M${L - 1} 46C${L - 5} 22 38 14 50 14S${R + 5} 22 ${R + 1} 46L${R - 1} 38L${L + 1} 38Z`, c)],
    long: [path(`M${L - 5} 88C${L - 10} 60 ${L - 9} 13 50 13S${R + 10} 60 ${R + 5} 88Z`, c), path(`M50 21C42 25 36 34 ${L + 1} 50L${L - 3} 46C${L - 6} 24 38 13 50 14S${R + 6} 24 ${R + 3} 46L${R - 1} 50C64 34 58 25 50 21Z`, c)],
    wavy: [[[L - 3, 40, 8], [L - 5, 52, 8], [L - 3, 64, 8.5], [L - 5, 75, 8], [R + 3, 40, 8], [R + 5, 52, 8], [R + 3, 64, 8.5], [R + 5, 75, 8]].map((a) => circ(...a, c)).join('') + path(`M${L - 6} 76C${L - 8} 20 36 12 50 12S${R + 8} 20 ${R + 6} 76Z`, c), path(`M43 21C40 30 34 37 ${L + 1} 46L${L - 3} 44C${L - 6} 22 38 13 50 13S${R + 6} 24 ${R + 3} 45L${R - 1} 45C${R - 3} 34 56 30 43 21Z`, c)],
    bun: [circ(50, 11, 8.5, c), path(cap(17, 31), c)],
    lowbun: [circ(R + 5, 58, 8, c), path(`M${L - 1} 46C${L - 5} 22 38 15 51 15S${R + 5} 22 ${R + 1} 48L${R - 1} 40C62 38 48 32 42 24C41 32 ${L + 4} 36 ${L + 1} 42Z`, c)],
    topknot: [circ(50, 13, 6.5, c), path(`M${L + 3} 33C${L + 3} 20 42 17 50 17S${R - 3} 20 ${R - 3} 33C60 28 40 28 ${L + 3} 33Z`, c)],
    pony: [path(`M${R - 3} 24C${R + 16} 22 ${R + 17} 46 ${R + 9} 68C${R + 8} 56 ${R + 6} 42 ${R - 4} 34Z`, c), path(cap(16, 32), c)],
    pigtails: [path(`M${L} 40C${L - 17} 34 ${L - 17} 58 ${L - 10} 70C${L - 7} 60 ${L - 3} 54 ${L + 1} 50Z`, c) + path(`M${R} 40C${R + 17} 34 ${R + 17} 58 ${R + 10} 70C${R + 7} 60 ${R + 3} 54 ${R - 1} 50Z`, c), path(`M50 15C36 14 ${L - 4} 24 ${L - 1} 45L${L + 3} 35C40 33 47 27 50 21C53 27 60 33 ${R - 3} 35L${R + 1} 45C${R + 4} 24 64 14 50 15Z`, c)],
    mohawk: ['', path('M42 32C40 20 41 8 50 5C59 8 60 20 58 32C54 28 46 28 42 32Z', c)],
    ring: ['', path(`M${L - 1} 50C${L - 6} 46 ${L - 5} 34 ${L + 2} 31C${L + 1} 38 ${L + 2} 44 ${L + 1} 50Z`, c) + path(`M${R + 1} 50C${R + 6} 46 ${R + 5} 34 ${R - 2} 31C${R - 1} 38 ${R - 2} 44 ${R - 1} 50Z`, c)],
    wild: [path(`M${L - 2} 56L${L - 13} 52L${L - 6} 44L${L - 15} 36L${L - 6} 30L${L - 10} 18L${L + 4} 18L36 7L46 13L54 4L58 13L69 8L${R - 1} 18L${R + 11} 19L${R + 6} 30L${R + 15} 38L${R + 6} 45L${R + 12} 54L${R + 2} 56Z`, c), path(cap(18, 30), c)],
    dreads: [[-8, -4, 0].map((d) => line(`M${L + d + 3} 30C${L + d - 2} 45 ${L + d - 1} 60 ${L + d} ${76 + d}`, c, 5) + line(`M${R - d - 3} 30C${R - d + 2} 45 ${R - d + 1} 60 ${R - d} ${76 + d}`, c, 5)).join(''), path(cap(15, 31), c)],
    mullet: [path(`M${L - 3} 40L${L - 5} 76L${L + 6} 70L${R - 6} 70L${R + 5} 76L${R + 3} 40Z`, c), path(`M${L - 1} 45C${L - 5} 21 37 14 52 15C68 14 ${R + 5} 24 ${R + 1} 45L${R - 2} 34L60 32L56 36L51 31L46 36L41 31L${L + 2} 36Z`, c)],
  };
  return H[kind] || H.short;
}

/* Hats sit over the front hair. */
const HATS = {
  cap: (L, R, c, d) => path(`M${L - 1} 34C${L} 14 40 11 50 11S${R} 14 ${R + 1} 34Z`, c) + path(`M${L - 1} 34C${L + 8} 29 ${R} 29 ${R + 13} 35C${R + 14} 38 ${R + 9} 38.5 ${R} 37C58 34.5 42 34.5 ${L - 1} 37Z`, d),
  beanie: (L, R, c, d) => path(`M${L - 2} 35C${L - 2} 14 38 8 50 8S${R + 2} 14 ${R + 2} 35Z`, c) + `<rect x="${L - 4}" y="29" width="${R - L + 8}" height="9" rx="3.5" fill="${d}"/>`,
  beret: (L, R, c) => path(`M${L - 2} 32C${L - 13} 25 ${L - 4} 9 44 10C64 9 ${R + 11} 17 ${R + 3} 30C62 27 40 27 ${L - 2} 32Z`, c) + line('M47 10L49 5', c, 2.5),
  fedora: (L, R, c, d) => path(`M${L + 2} 30L${L + 4} 12Q43 8 50 12Q57 8 ${R - 4} 12L${R - 2} 30Z`, c) + `<rect x="${L + 2}" y="23" width="${R - L - 4}" height="6" fill="${d}"/>` + `<ellipse cx="50" cy="31" rx="${(R - L) / 2 + 13}" ry="4.5" fill="${c}"/>`,
  hijab: (L, R, c) => `<path fill-rule="evenodd" fill="${c}" d="M${L - 9} 101C${L - 10} 60 ${L - 11} 10 50 10S${R + 10} 60 ${R + 9} 101ZM50 27C38 27 ${L + 1} 36 ${L + 1.5} 46C${L + 2} 58 42 65.5 50 65.5S${R - 2} 58 ${R - 1.5} 46C${R - 1} 36 62 27 50 27Z"/>`,
  band: (L, R, c) => path(`M${L - 1} 38C${L + 3} 28 ${R - 3} 28 ${R + 1} 38L${R + 1} 32C${R - 4} 22 ${L + 4} 22 ${L - 1} 32Z`, c),
  bucket: (L, R, c, d) => path(`M${L + 1} 28L${L + 5} 11L${R - 5} 11L${R - 1} 28Z`, c) + path(`M${L + 1} 27L${R - 1} 27L${R + 8} 38C62 34 38 34 ${L - 8} 38Z`, d),
  hood: (L, R, c) => `<path fill-rule="evenodd" fill="${c}" d="M${L - 14} 101C${L - 13} 50 ${L - 10} 6 50 5S${R + 13} 50 ${R + 14} 101ZM50 20C36 20 ${L - 1} 34 ${L - 1} 48C${L} 64 42 71 50 71S${R} 64 ${R + 1} 48C${R + 1} 34 64 20 50 20Z"/>`,
};

const SHOULDERS = 'M9 101C9 86 25 80 41 75C46 80 54 80 59 75C75 80 91 86 91 101Z';
function clothes(kind, c, skin, dark) {
  const base = path(SHOULDERS, c);
  const v = (d, f) => path(d, f);
  return {
    tee: base + v('M41 75C45 83 55 83 59 75L62 76C57 87 43 87 38 76Z', dark),
    hoodie: base + v('M34 78C36 70 64 70 66 78C62 86 56 89 50 90C44 89 38 86 34 78Z', dark) + v('M41 75C45 82 55 82 59 75L57 71L43 71Z', skin) + line('M45 88L44 97M55 88L56 97', C.white, 1.6),
    shirt: base + v('M41 74L50 86L59 74L64 79L56 92L50 86L44 92L36 79Z', C.white) + v('M43 74L50 85L57 74Z', skin),
    suit: base + v('M41 75L50 101L59 75L56 74L44 74Z', C.white) + v('M50 83L46.5 87L49 101L51 101L53.5 87Z', dark) + line('M39 76L47 101M61 76L53 101', dark, 1.6),
    turtle: base + `<rect x="40" y="65" width="20" height="13" rx="4" fill="${c}"/>` + line('M41 71H59', dark, 1),
    stripes: `<g>${base}${line('M16 88C35 82 65 82 84 88M11 96C35 90 65 90 89 96', C.white, 3.4)}</g>` + v('M41 75C45 82 55 82 59 75Z', skin),
    vneck: base + v('M41 74L50 92L59 74Z', skin) + line('M40 75L50 93L60 75', dark, 2),
    overalls: path(SHOULDERS, C.cream) + v('M35 84H65V101H35Z', c) + line('M37 85L35 77M63 85L65 77', c, 5) + circ(37, 87, 1.6, C.yellow) + circ(63, 87, 1.6, C.yellow),
    jacket: path(SHOULDERS, C.white) + v('M9 101C9 86 25 80 41 75L46 101ZM91 101C91 86 75 80 59 75L54 101Z', c) + v('M41 75L36 88L45 95ZM59 75L64 88L55 95Z', dark),
    scarf: base + `<rect x="35" y="68" width="30" height="11" rx="5.5" fill="${dark}"/>` + v('M55 76L64 76L67 96L58 96Z', dark),
  }[kind] || base;
}
const shade = (hex, k = 0.78) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

export function avatar(spec) {
  if (spec === 'robot') return robot();
  if (PORTRAITS[spec]) return PORTRAITS[spec]();
  const [bg, sk, shape, hairSpec, eyes, brows, nose, mouth, top, extra = ''] = spec.split('|');
  const [skin, skinD] = SKIN[sk], [w, j, chin] = SHAPE[shape], L = 50 - w, R = 50 + w;
  const [hk, hc = 'drk'] = hairSpec.split(','), hcol = HAIR[hc];
  const [tk, tc = 'blue'] = top.split(','), tcol = C[tc];
  const ex = Object.fromEntries(extra.split(' ').filter(Boolean).map((e) => { const [k, ...v] = e.split(','); return [k, v]; }));
  const hatKey = Object.keys(ex).find((k) => HATS[k]);
  const [back, front] = hair(hk, hcol, L, R);
  const ink = +sk >= 6 ? '#120c0a' : C.ink, soft = +sk >= 6 ? '#2a1810' : skinD;
  const covers = hatKey === 'hijab' || hatKey === 'hood';
  let s = `<rect width="100" height="100" fill="${C[bg]}"/>`;
  if (!covers) s += back;
  s += path('M43 58H57V76C57 84 43 84 43 76Z', skinD) + clothes(tk, tcol, skin, shade(tcol));
  if (!covers) s += circ(L, 47, 4, skin) + circ(R, 47, 4, skin) + line(`M${L - 1.5} 46.5q1.5 0 1.5 2.5M${R + 1.5} 46.5q-1.5 0 -1.5 2.5`, soft, 1);
  s += path(`M${L} 43C${L} 30 ${50 - w * 0.55} 24 50 24S${R} 30 ${R} 43C${R} ${43 + (chin - 43) * 0.62} ${50 + j} ${chin} 50 ${chin}S${L} ${43 + (chin - 43) * 0.62} ${L} 43Z`, skin);

  if (ex.blush) s += `<ellipse cx="39.5" cy="53" rx="3.4" ry="2.2" fill="${C.coral}" opacity=".45"/><ellipse cx="60.5" cy="53" rx="3.4" ry="2.2" fill="${C.coral}" opacity=".45"/>`;
  if (ex.freckles) s += [[38, 51], [40.5, 53], [42.5, 50.8], [57.5, 50.8], [59.5, 53], [62, 51]].map(([x, y]) => circ(x, y, 0.75, skinD)).join('');
  if (ex.old) s += line('M37.5 50.5q1.5 1.6 4 1.4M62.500 50.500q-1.5 1.6 -4 1.4M44 34.5h12M46 31.5h8', soft, 0.9);
  if (ex.scar) s += line('M58 37L62 50', soft, 1.3);

  const fc = ex.dye ? HAIR[ex.dye[0]] : hc === 'pnk' || hc === 'blu' || hc === 'grn' ? HAIR.drk : hcol;
  if (ex.stubble) s += path(`M${L + 1} 50C${L + 2} 62 42 ${chin} 50 ${chin}S${R - 2} 62 ${R - 1} 50C${R - 5} 56 58 53.5 50 53.5S${L + 5} 56 ${L + 1} 50Z`, fc).replace('/>', ' opacity=".28"/>');
  if (ex.beard) s += path(`M${L} 43C${L} 62 41 ${chin + 4} 50 ${chin + 4}S${R} 62 ${R} 43C${R - 2} 52 60 52.500 55 53C52 52 48 52 45 53C40 52.500 ${L + 2} 52 ${L} 43Z`, fc);
  if (ex.bigbeard) s += path(`M${L} 43C${L - 3} 66 38 84 50 84S${R + 3} 66 ${R} 43C${R - 2} 52 60 52 55 52.500C52 51.500 48 51.500 45 52.500C40 52 ${L + 2} 52 ${L} 43Z`, fc);
  if (ex.goatee) s += path(`M44 59.500C44 ${chin + 3} 56 ${chin + 3} 56 59.500C53 62.500 47 62.500 44 59.500Z`, fc);

  const inMouth = ex.beard || ex.bigbeard ? '#7a2f2a' : '#8b3832';
  s += {
    smile: line('M44 57.500q6 5 12 0', ink, 1.7), flat: line('M45 58.500h10', ink, 1.7), smirk: line('M45 59q6 .8 10.500 -2.800', ink, 1.7),
    frown: line('M45 60q5 -3.600 10 0', ink, 1.7), small: line('M47.500 58.200q2.500 1.800 5 0', ink, 1.7),
    grin: path('M42.500 56.500H57.500C57 63 53.500 64 50 64S43 63 42.500 56.500Z', inMouth) + path('M43.500 56.500H56.500V59H43.800Z', C.white),
    open: `<ellipse cx="50" cy="59.500" rx="3" ry="3.600" fill="${inMouth}"/>`,
    lips: path('M44.500 58C47 55.800 49 56.200 50 57C51 56.200 53 55.800 55.500 58C53 62 47 62 44.500 58Z', '#a8403c'),
    teeth: path('M43.500 56.800H56.500V61H43.500Z', C.white) + line('M43.500 56.800H56.500V61H43.500ZM47.800 57V61M52.200 57V61', ink, 0.8),
  }[mouth] || '';
  if (ex.moustache) s += path('M50 53.500C46.500 51.500 41 53 39 57.500C43 57.800 48 58 50 56C52 58 57 57.800 61 57.500C59 53 53.500 51.500 50 53.500Z', fc);
  if (ex.curl) s += path('M50 53.500C47 52 43 54 41 56C38 57.500 36 55 37 52.500C34 55 36 60 40.500 59C45 58.500 48 58 50 56C52 58 55 58.500 59.500 59C64 60 66 55 63 52.500C64 55 62 57.500 59 56C57 54 53 52 50 53.500Z', fc);

  s += {
    line: line('M50.500 44.500L48 51.500q1.800 1.200 3.800 .4', soft, 1.6), round: `<ellipse cx="50" cy="50.500" rx="3.300" ry="2.700" fill="${soft}"/>`,
    button: line('M48 51q2 1.600 4 0', soft, 1.6), big: path('M48.800 43C48.500 47 45.500 50 46.500 52C48 54 52.500 54 53.800 52C54.600 50 51.600 47 51.300 43Z', soft), sharp: line('M50.500 43.500L53 51.500L49 52', soft, 1.6),
  }[nose] || '';

  const eye = (x, side) => ({
    dot: circ(x, 45.500, 1.9, ink), wide: circ(x, 45.500, 3.500, C.white) + circ(x, 45.500, 1.7, ink), happy: line(`M${x - 2.800} 46.300q2.800 -3.400 5.600 0`, ink, 1.8),
    sleepy: line(`M${x - 3} 44.800h6`, ink, 1.6) + path(`M${x - 2} 45h4a2 2 0 0 1 -4 0Z`, ink), lash: circ(x, 45.700, 1.9, ink) + line(side < 0 ? `M${x + 1.5} 43.500Q${x - 2} 42 ${x - 3.800} 44.200` : `M${x - 1.5} 43.500Q${x + 2} 42 ${x + 3.800} 44.200`, ink, 1.4),
    side: circ(x, 45.500, 3.300, C.white) + circ(x + 1.4, 45.500, 1.8, ink), narrow: path(`M${x - 3.300} 45.800Q${x} 42.800 ${x + 3.300} 45.800Q${x} 47.800 ${x - 3.300} 45.800Z`, C.white) + circ(x, 45.600, 1.500, ink), closed: line(`M${x - 2.800} 45q2.800 2.600 5.600 0`, ink, 1.7),
  }[eyes] || '');
  s += `<g class="eyes">${eye(42.5, -1)}${eye(57.5, 1)}</g>`;

  const bc = hc === 'wht' ? '#bcbcb6' : hk === 'bald' && !ex.dye ? soft : fc, bw = ex.thick ? 3 : 1.9;
  if (!ex.shades) s += {
    flat: line('M39 40.300h6.500M54.500 40.300h6.500', bc, bw), up: line('M39 40.200q3.300 -3 6.800 -1M54.200 39.200q3.500 -2 6.800 1', bc, bw), angry: line('M39 38.800L46 41.300M61 38.800L54 41.300', bc, bw),
    worry: line('M39 41L45.500 38.500M61 41L54.500 38.500', bc, bw), one: line('M39 41h6.500M54.500 38.200q3.300 -2.300 6.500 .2', bc, bw),
  }[brows] || '';

  if (!covers) s += front;
  if (ex.streak) s += path(`M52 15C57 19 ${R - 5} 24 ${R - 1} 36L${R - 6} 33C61 27 56 21 49 17Z`, HAIR[ex.streak[0]]);
  if (hatKey) { const c = C[ex[hatKey][0]] || C.red; s += HATS[hatKey](L, R, c, C[ex[hatKey][1]] || shade(c)); }
  if (ex.glasses) s += `<g fill="${C.white}" fill-opacity=".28" stroke="${ink}" stroke-width="1.5"><circle cx="42.500" cy="45.700" r="5.600"/><circle cx="57.500" cy="45.700" r="5.600"/></g>` + line(`M48.300 45q1.700 -1.300 3.400 0M36.900 45L${L} 43.500M63.100 45L${R} 43.500`, ink, 1.5);
  if (ex.square) s += `<g fill="${C.white}" fill-opacity=".28" stroke="${ink}" stroke-width="1.8"><rect x="36.300" y="41.200" width="11.700" height="8.600" rx="1.800"/><rect x="52" y="41.200" width="11.700" height="8.600" rx="1.800"/></g>` + line(`M48 44h4M36.300 44L${L} 43M63.700 44L${R} 43`, ink, 1.8);
  if (ex.shades) s += path('M35.500 41H48.500V45C48.500 51 36.500 51 35.500 45ZM51.500 41H64.500V45C63.500 51 51.500 51 51.500 45Z', C.ink) + line(`M48 42h4M36 42L${L} 42.500M64 42L${R} 42.500`, C.ink, 2);
  if (ex.patch) s += line(`M${L} 36L${R} 50`, C.ink, 1.6) + path('M53 42H62.500V47C61 51.500 54.500 51.500 53 47Z', C.ink);
  if (ex.phones) s += line(`M${L - 3} 45C${L - 5} 12 ${R + 5} 12 ${R + 3} 45`, C.ink, 3) + `<rect x="${L - 7}" y="40" width="7" height="14" rx="3.500" fill="${C[ex.phones[0]] || C.red}"/><rect x="${R}" y="40" width="7" height="14" rx="3.500" fill="${C[ex.phones[0]] || C.red}"/>`;
  if (ex.rings) s += circ(L - 0.5, 53.5, 1.7, C.yellow) + circ(R + 0.5, 53.5, 1.7, C.yellow);
  if (ex.pencil) s += line(`M${R - 6} 39L${R + 9} 33`, C.yellow, 2.6) + line(`M${R + 9} 33L${R + 11} 32.200`, C.ink, 2);
  if (ex.bow) s += path('M50 82L41 77.500V87.500ZM50 82L59 77.500V87.500Z', C[ex.bow[0]] || C.red) + circ(50, 82.200, 2, shade(C[ex.bow[0]] || C.red));
  if (ex.medal) s += line('M42 78L50 92L58 78', C.red, 2.4) + circ(50, 93, 4.500, C.yellow);
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s}</svg>`;
}

function robot() {
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="100" height="100" fill="${C.navy}"/>
  <path d="M14 101V88H86V101Z" fill="${C.grey}"/><rect x="42" y="68" width="16" height="22" fill="#4d565e"/><rect x="20" y="22" width="60" height="50" rx="5" fill="${C.cream}"/>
  <rect x="26" y="28" width="48" height="33" rx="3" fill="${C.ink}"/><g fill="${C.sun}"><rect x="35" y="37" width="6" height="9"/><rect x="59" y="37" width="6" height="9"/><rect x="42" y="52" width="16" height="3"/></g>
  <g fill="${C.grey}"><rect x="28" y="65" width="16" height="2.500"/><circle cx="70" cy="66" r="2"/></g><circle cx="63" cy="66" r="2" fill="${C.red}"/></svg>`;
}

/** Players without a character get their initial on a colour that stays the same for their name. */
export function initial(name) {
  const cols = ['coral', 'teal', 'plum', 'moss', 'blue', 'orange', 'wine', 'green'];
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const letter = name[0].toUpperCase().replace(/[^A-Z0-9_]/g, '?');
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="100" height="100" fill="${C[cols[h % cols.length]]}"/><text x="50" y="69" text-anchor="middle" font-family="Figtree, sans-serif" font-weight="800" font-size="54" fill="${C.white}">${letter}</text></svg>`;
}

