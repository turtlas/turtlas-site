/* Turtlas: the dive. Test, practise the misses, retake until perfect, fill the shell. */
(function () {
  'use strict';
  const D = document, $ = (s, r) => (r || D).querySelector(s), $$ = (s, r) => [...(r || D).querySelectorAll(s)];
  let app = null;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const REGS = ['Europe', 'Asia', 'Africa', 'Oceania', 'South America', 'North America'];
  const slug = s => s.toLowerCase().replace(/ /g, '-');
  const unslug = s => s === 'world' ? 'World' : REGS.find(r => slug(r) === s);

  /* ---------- the ladder ---------- */
  const LEVELS = [
    {id: 0, name: 'Beginner', line: 'Names and flags'},
    {id: 1, name: 'Intermediate', line: 'Places and capitals'},
    {id: 2, name: 'Advanced', line: 'Islands and territories'},
    {id: 3, name: 'Mastery', line: 'Shapes and deep facts'}
  ];
  const TOPICS = [
    {id: 'countries', lvl: 0, name: 'Countries', blurb: 'See a country on the map, type its name.', how: 'type', show: 'map', pool: 'inc', noun: 'countries', badge: 'Globetrotter', ask: 'Which country is highlighted?'},
    {id: 'flags', lvl: 0, name: 'Flags', blurb: 'See a flag, type the country.', how: 'type', show: 'flag', pool: 'inc', noun: 'flags', badge: 'Flag Bearer', ask: 'Whose flag is this?'},
    {id: 'find', lvl: 1, name: 'Find on the map', blurb: 'Read a name, tap the country.', how: 'click', show: 'name', pool: 'inc', noun: 'countries', badge: 'Pathfinder', ask: 'Tap this country on the map'},
    {id: 'capitals', lvl: 1, name: 'Capitals', blurb: 'See a country, type its capital.', how: 'type', ans: 'cap', show: 'name', pool: 'inc', noun: 'capitals', badge: 'Capital Idea', ask: 'What is the capital?'},
    {id: 'territories', lvl: 2, name: 'Territory flags', blurb: 'Flags of islands and territories.', how: 'type', show: 'flag', pool: 'terr', noun: 'flags', badge: 'Island Hopper', ask: 'Which territory has this flag?'},
    {id: 'rivers', lvl: 2, name: 'Rivers and mountains', blurb: 'Major rivers and ranges, by continent.', soon: 1},
    {id: 'outlines', lvl: 3, name: 'Outlines', blurb: 'A shape alone. Name the country.', how: 'type', show: 'outline', pool: 'inc', noun: 'outlines', badge: 'Cartographer', ask: 'Which country has this shape?'},
    {id: 'neighbours', lvl: 3, name: 'Neighbours', blurb: 'Who borders whom.', soon: 1},
    {id: 'languages', lvl: 3, name: 'Languages', blurb: 'The main language of every country.', soon: 1},
    {id: 'currency', lvl: 3, name: 'Currencies', blurb: 'Money around the world.', soon: 1}
  ];
  const TOP = Object.fromEntries(TOPICS.map(t => [t.id, t]));
  const LIVE = TOPICS.filter(t => !t.soon);

  /* ---------- saved progress (this device) ---------- */
  let P = {};
  try { P = JSON.parse(localStorage.getItem('tlb1')) || {}; } catch (e) {}
  P.t = P.t || {}; P.gold = P.gold || {}; P.last = P.last || null;
  const save = () => { try { localStorage.setItem('tlb1', JSON.stringify(P)); } catch (e) {} if (window.ACCT && window.ACCT.touch) window.ACCT.touch(); };
  const cs = (tid, c) => ((P.t[tid] = P.t[tid] || {})[c] = P.t[tid][c] || {});
  const peek = (tid, c) => (P.t[tid] && P.t[tid][c]) || {};

  /* ---------- data helpers ---------- */
  let INC = [], TERR = [], NAMES = new Map(), CAPS = new Set(), CAPT = new Set(), TIGHT = new Map();
  const ent = n => NB.ents.get(n);
  const shuf = a => NB.shuffle(a);
  const ALIAS = {'usa': 'United States of America', 'us': 'United States of America', 'america': 'United States of America', 'uk': 'United Kingdom', 'britain': 'United Kingdom', 'great britain': 'United Kingdom', 'ivory coast': "Côte d'Ivoire", 'czech republic': 'Czechia', 'swaziland': 'eSwatini', 'burma': 'Myanmar', 'holland': 'Netherlands', 'east timor': 'Timor-Leste', 'uae': 'United Arab Emirates', 'turkiye': 'Turkey', 'cape verde': 'Cabo Verde', 'drc': 'Dem. Rep. Congo', 'dr congo': 'Dem. Rep. Congo', 'republic of the congo': 'Congo', 'congo brazzaville': 'Congo', 'bosnia': 'Bosnia and Herz.', 'macedonia': 'Macedonia', 'vatican': 'Vatican', 'holy see': 'Vatican', 'south korea': 'South Korea', 'north korea': 'North Korea', 'car': 'Central African Rep.', 'western sahara': 'W. Sahara'};
  function buildLookups() {
    INC = NB.list.slice();
    TERR = [...NB.ents.values()].filter(e => !e.inc && e.meta && e.meta.fl && REGS.includes(e.meta.r));
    const add = (k, n) => { k = NB.norm(k || ''); if (!k) return; if (!NAMES.has(k)) NAMES.set(k, new Set()); NAMES.get(k).add(n); };
    for (const e of NB.ents.values()) {
      if (!e.meta) continue;
      add(e.name, e.name); add(e.meta.n, e.name); (e.meta.alt || []).forEach(a => add(a, e.name));
      capsOk(e.name).forEach(c => { CAPS.add(NB.norm(c)); CAPT.add(tight(c)); });
    }
    for (const [k, v] of Object.entries(ALIAS)) if (ent(v)) add(k, v);
    for (const [k, v] of Object.entries({'st kitts': 'St. Kitts and Nevis', 'st vincent': 'St. Vin. and Gren.', 'trinidad': 'Trinidad and Tobago', 'sao tome': 'São Tomé and Principe', 'antigua': 'Antigua and Barb.', 'png': 'Papua New Guinea'})) if (ent(v)) add(k, v);
    NAMES.forEach((set, k) => { const q = tight(k); if (!TIGHT.has(q)) TIGHT.set(q, new Set()); set.forEach(n => TIGHT.get(q).add(n)); });
  }
  const poolOf = (T, c) => (T.pool === 'terr' ? TERR : INC).filter(e => c === 'World' || e.meta.r === c).map(e => e.name);
  const activeConts = T => REGS.filter(r => poolOf(T, r).length);
  const label = n => NB.disp(n);
  const capOf = n => capList(n).join(' / ');
  /* capitals: what we show where a country has more than one, and other names we accept */
  const CAPSHOW = {eSwatini: ['Mbabane', 'Lobamba'], Bolivia: ['Sucre', 'La Paz']};
  const CAPALT = {Ukraine: ['Kiev'], 'United States of America': ['Washington'], Mongolia: ['Ulaanbaatar'], India: ['Delhi'], Switzerland: ['Berne'], 'W. Sahara': ['Laayoune'], Kiribati: ['Tarawa'], 'Sri Lanka': ['Sri Jayawardenepura Kotte', 'Kotte'], Kazakhstan: ['Nur-Sultan'], Luxembourg: ['Luxembourg City'], 'San Marino': ['San Marino'], Myanmar: ['Nay Pyi Taw'], Chad: ['Ndjamena']};
  const capList = n => (CAPSHOW[n] || ent(n).meta.caps || [ent(n).meta.cap]).filter(Boolean);
  const capsOk = n => capList(n).concat(CAPALT[n] || []);
  /* "St Lucia" = "Saint Lucia", "Cote dIvoire" = "Cote d'Ivoire" */
  const tight = v => NB.norm(v || '').replace(/\bst\b/g, 'saint').replace(/ /g, '');
  const TWINS = {Chad: 'Romania', Romania: 'Chad', Monaco: 'Indonesia', Indonesia: 'Monaco'};
  const answerText = (T, n) => T.ans === 'cap' ? capOf(n) : label(n);
  const contDone = (T, c) => !!peek(T.id, c).done || !poolOf(T, c).length;
  const nDone = T => activeConts(T).filter(c => contDone(T, c)).length;
  const allDone = T => nDone(T) === activeConts(T).length;
  const isGold = T => !!P.gold[T.id];
  /* each part of the shell: 1 bronze (picked every one), 2 silver (typed every one, typos allowed), 3 gold (the full test, exact) */
  const TN = ['', 'Bronze', 'Silver', 'Gold'];
  const hiOf = (T, c) => { const s = peek(T.id, c); return s.done ? 3 : s.v && s.v.done ? 2 : s.b && s.b.done ? 1 : 0; };

  /* what the shell has so far, in words */
  const partsTxt = T => {
    const at = k => activeConts(T).filter(c => hiOf(T, c) === k).length, out = [3, 2, 1].filter(at).map(k => at(k) + ' ' + TN[k].toLowerCase());
    return out.length ? out.join(', ') + ` of ${activeConts(T).length}` : Object.values(P.t[T.id] || {}).some(x => x && (x.lg || (x.left && x.left.length) || x.tests)) ? 'Started' : 'Not started';
  };

  /* ---------- answer checking: exact only, no spell-fixing ---------- */
  function judge(T, item, val) {
    const k = NB.norm(val || ''); if (!k) return 'unk';
    if (T.ans === 'cap') {
      if (capsOk(item).some(c => tight(c) === tight(val))) return 'ok';
      return CAPT.has(tight(val)) ? 'wrong' : 'unk';
    }
    const set = NAMES.get(k) || TIGHT.get(tight(val)); if (!set) return 'unk';
    return set.has(item) || (T.show === 'flag' && set.has(TWINS[item])) ? 'ok' : 'wrong';
  }


  /* Small spelling slips are accepted when you check yourself (not in the gold test), unless the word is closer to another place. */
  function editDist(a, b) {
    const d = Array.from({length: a.length + 1}, (_, i) => [i]); for (let j = 0; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function typoOf(T, item, val) {
    const k = NB.norm(val || ''), m = ent(item).meta, cap = T.ans === 'cap'; if (k.length < 3) return null;
    const raw = cap ? capsOk(item) : [label(item), m.n, ...(m.alt || [])].filter(Boolean);
    const mine = new Map(raw.slice().reverse().map(x => [NB.norm(x), x]));
    if (!cap) NAMES.forEach((set, key) => { if (set.has(item) && !mine.has(key) && key.length > 3) mine.set(key, key); });
    let best = null, d = 99; mine.forEach((txt, key) => { const x = editDist(k, key); if (x < d) { d = x; best = [key, txt]; } });
    if (!best || d > (best[0].length < 4 ? 0 : best[0].length < 6 ? 1 : best[0].length < 9 ? 2 : 3)) return null;
    for (const key of cap ? CAPS : NAMES.keys()) if (!mine.has(key) && !(NAMES.get(key) && !cap && NAMES.get(key).has(item)) && editDist(k, key) < d) return null;
    return best[1];
  }
  /* the two spellings side by side: extra letters struck out, missing letters lit up */
  function spellDiff(typed, right) {
    const a = [...typed.trim()], b = [...right], eq = (x, y) => NB.norm(x) === NB.norm(y) && (NB.norm(x) !== '' || x === y), L = Array.from({length: a.length + 1}, () => Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = eq(a[i], b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0, x = '', y = '';
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && eq(a[i], b[j])) { x += esc(a[i++]); y += esc(b[j++]); }
      else if (j >= b.length || (i < a.length && L[i + 1][j] >= L[i][j + 1])) x += `<s>${esc(a[i++])}</s>`;
      else y += `<mark>${esc(b[j++])}</mark>`;
    }
    return [x, y];
  }

  /* ---------- the turtle: top-down, solid icon style. One hexagon for the world, six cells filling the oval shell ---------- */
  const ICON = {countries: '🌍', flags: '🚩', find: '📍', capitals: '🏛️', territories: '🏝️', rivers: '🏞️', outlines: '🔷', neighbours: '🧭', languages: '🗣️', currency: '💱'};
  const ABBR = {Europe: 'EU', Asia: 'AS', Africa: 'AF', Oceania: 'OC', 'South America': 'SA', 'North America': 'NA'};
  /* centre angle of each cell (degrees, clockwise from east): top = Europe, then clockwise */
  const CELLANG = {'Europe': 270, 'Asia': 330, 'Oceania': 30, 'Africa': 90, 'South America': 150, 'North America': 210};
  let gid = 0;
  const SHELL = (() => {
    const cx = 100, cy = 120, rx = 71, ry = 80, rho = 36, f = n => n.toFixed(1), rad = d => d * Math.PI / 180;
    const edge = d => { const a = rad(d), t = 1 / Math.sqrt(Math.pow(Math.cos(a) / rx, 2) + Math.pow(Math.sin(a) / ry, 2)); return [cx + t * Math.cos(a), cy + t * Math.sin(a)]; };
    const vtx = d => [cx + rho * Math.cos(rad(d)), cy + rho * Math.sin(rad(d))];
    const cells = {}, rays = [];
    for (let k = 0; k < 6; k++) {
      const a0 = k * 60, a1 = a0 + 60, v0 = vtx(a0), v1 = vtx(a1), e0 = edge(a0), e1 = edge(a1), mid = a0 + 30;
      cells[mid] = {d: `M${f(v0[0])} ${f(v0[1])}L${f(e0[0])} ${f(e0[1])}A${rx} ${ry} 0 0 1 ${f(e1[0])} ${f(e1[1])}L${f(v1[0])} ${f(v1[1])}Z`, lx: cx + (rho * 0.87 + 0.5 * (Math.hypot(edge(mid)[0] - cx, edge(mid)[1] - cy) - rho * 0.87)) * Math.cos(rad(mid)), ly: cy + (rho * 0.87 + 0.5 * (Math.hypot(edge(mid)[0] - cx, edge(mid)[1] - cy) - rho * 0.87)) * Math.sin(rad(mid))};
      rays.push(`M${f(v0[0])} ${f(v0[1])}L${f(e0[0])} ${f(e0[1])}`);
    }
    const hex = r => [0, 1, 2, 3, 4, 5].map(k => f(cx + r * Math.cos(rad(k * 60))) + ',' + f(cy + r * Math.sin(rad(k * 60)))).join(' ');
    return {cells, rays: rays.join(''), hex: hex(rho - 6.5), cx, cy, rx, ry};
  })();
  const FLIP = 'M62 84C34 80 14 62 6 36C34 32 60 48 72 70Z';
  const HIND = 'M64 160C44 164 32 180 30 200C54 200 70 188 78 170Z';
  function shellSVG(T, size, state) {
    const id = 'g' + (++gid), conts = activeConts(T), gold = isGold(T), big = size >= 150;
    const fill = cls => { const k = {'w-gold': 'g', 'w-t3': 'g', 'w-t2': 's', 'w-t1': 'b'}[cls]; return k ? ` style="fill:url(#${id}${k})"` : ''; };
    let o = `<defs><linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#ffc83d"/><stop offset="1" stop-color="#d98a00"/></linearGradient>`
      + `<linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d49a6a"/><stop offset=".55" stop-color="#a8683a"/><stop offset="1" stop-color="#744520"/></linearGradient>`
      + `<linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef2f8"/><stop offset=".55" stop-color="#b3bfd0"/><stop offset="1" stop-color="#7b879c"/></linearGradient>`
      + `<mask id="${id}l" maskUnits="userSpaceOnUse" x="-20" y="-20" width="240" height="264"><rect x="-20" y="-20" width="240" height="264" fill="#fff"/><ellipse cx="100" cy="120" rx="76" ry="85" fill="#000"/></mask><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="224"><rect width="200" height="224" fill="#fff"/><path d="${SHELL.rays}" stroke="#000" stroke-width="5" stroke-linecap="butt" fill="none"/></mask></defs>`;
    /* head, flippers and tail */
    o += `<g class="tb-g" mask="url(#${id}l)"><path class="tb" d="M100 8C115 8 122 24 119 42L81 42C78 24 85 8 100 8Z"/><ellipse class="eye" cx="92" cy="24" rx="2.6" ry="3.4"/><ellipse class="eye" cx="108" cy="24" rx="2.6" ry="3.4"/>`
      + `<path class="tb" d="${FLIP}"/><path class="tb" d="${FLIP}" transform="translate(200 0) scale(-1 1)"/><path class="tb" d="${HIND}"/><path class="tb" d="${HIND}" transform="translate(200 0) scale(-1 1)"/><path class="tb" d="M91 196L100 221L109 196Z"/></g>`;
    o += `<g mask="url(#${id}m)">`;
    const lab = [];
    REGS.forEach(c => {
      const cell = SHELL.cells[CELLANG[c]], has = conts.includes(c), done = contDone(T, c), cst = peek(T.id, c);
      let cls = 'w-empty';
      if (gold) cls = 'w-gold'; else if (!has) cls = 'w-none'; else if (hiOf(T, c)) cls = 'w-t' + hiOf(T, c); else if ((cst.left && cst.left.length) || cst.lg) cls = 'w-prog';
      o += `<path class="sc ${cls}"${fill(cls)} d="${cell.d}"/>`;
      if (state && state.pop === c) o += `<path class="w-turn" d="${cell.d}"/>`;
      if (big) lab.push(`<text class="shl ${gold || done ? 'gd' : hiOf(T, c) ? 'on' : ''}" x="${cell.lx.toFixed(1)}" y="${(cell.ly + 3.4).toFixed(1)}">${ABBR[c]}</text>`);
    });
    o += '</g>';
    const ready = allDone(T), wc = gold ? 'w-gold' : ready ? 'w-ready' : 'w-empty';
    o += `<polygon class="sc ${wc}"${fill(wc)} points="${SHELL.hex}"/>`;
    o += lab.join('');
    if (gold) o += `<path d="M90 121l7 7 14-16" fill="none" stroke="#5a3a00" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
    else if (big) o += `<text class="shl" x="100" y="123.4" style="font-size:8.5px">WORLD</text>`;
    const h = Math.round(size * 224 / 200);
    return `<svg class="shell ${gold ? 'is-gold' : ''}" width="${size}" height="${h}" viewBox="0 0 200 224" role="img" aria-label="${esc(T.name)} shell: ${nDone(T)} of ${conts.length} sections filled${gold ? ', golden' : ''}">${o}</svg>`;
  }

  /* ---------- maps ---------- */
  const VIEWS = {
    'Europe': {lon0: 12, box: [-26, 33, 46, 71]}, 'Africa': {lon0: 17, box: [-20, -36, 53, 38]},
    'Asia': {lon0: 88, box: [25, -12, 148, 56]}, 'North America': {lon0: -100, box: [-170, 5, -50, 75]},
    'South America': {lon0: -58, box: [-83, -57, -33, 14]}, 'Oceania': {lon0: 160, box: [108, -48, 232, 16]},
    'World': {lon0: 10, box: [-180, -58, 180, 80]}
  };
  let MW = 640, MH = 460;
  function fitProj(v, w, h, pad) {
    const p = d3.geoNaturalEarth1().rotate([-v.lon0, 0]).scale(1).translate([0, 0]);
    const [a, b, c, d] = v.box, pts = [];
    for (let i = 0; i <= 24; i++) { const x = a + (c - a) * i / 24, y = b + (d - b) * i / 24; pts.push([x, b], [x, d], [a, y], [c, y]); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    pts.forEach(q => { const z = p(q); if (!z) return; x0 = Math.min(x0, z[0]); x1 = Math.max(x1, z[0]); y0 = Math.min(y0, z[1]); y1 = Math.max(y1, z[1]); });
    const s = Math.min((w - 2 * pad) / (x1 - x0), (h - 2 * pad) / (y1 - y0));
    return p.scale(s).translate([w / 2 - s * (x0 + x1) / 2, h / 2 - s * (y0 + y1) / 2]);
  }
  const geomOf = (n, ids) => ({type: 'GeometryCollection', geometries: (ids || ent(n).idx).map(i => NB.geo.feats[i].geometry)});

  function buildMap(cont, opts) {
    const mob = innerWidth < 700; MW = mob ? 520 : 760; MH = mob ? 540 : 470;
    const proj = fitProj(VIEWS[cont], MW, MH, 14), path = d3.geoPath(proj);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${MW} ${MH}`).attr('class', 'bmap').attr('role', 'img');
    const g = svg.append('g'), land = g.append('g'), dots = g.append('g');
    const paths = new Map(), dotEls = new Map();
    for (const e of NB.ents.values()) {
      const d = path(geomOf(e.name)); if (!d) continue;
      const inView = (opts.names || []).includes(e.name);
      const p = land.append('path').attr('d', d).attr('class', 'ld ' + (inView ? 'in' : 'ctx')).attr('data-n', e.name);
      paths.set(e.name, p.node());
      if (inView) {
        const area = path.area(geomOf(e.name));
        const c = proj(e.cent);
        if (area < (opts.click ? 420 : 1500) && c) {
          const dg = dots.append('g').attr('class', 'dt').attr('data-n', e.name);
          dg.append('circle').attr('class', 'ring').attr('cx', c[0]).attr('cy', c[1]).attr('r', 9);
          dg.append('circle').attr('class', 'pt').attr('cx', c[0]).attr('cy', c[1]).attr('r', 3);
          dg.append('circle').attr('class', 'hit').attr('cx', c[0]).attr('cy', c[1]).attr('r', 13);
          dotEls.set(e.name, dg.node());
        }
      }
    }
    g.append('path').attr('class', 'mo').attr('d', path(NB.mesh.outer));
    g.append('path').attr('class', 'ms').attr('d', path(NB.mesh.solid));
    g.append('path').attr('class', 'md').attr('d', path(NB.mesh.dotted));
    dots.raise();
    svg.call(d3.zoom().scaleExtent([1, 14]).translateExtent([[0, 0], [MW, MH]]).extent([[0, 0], [MW, MH]]).on('zoom', ev => {
      g.attr('transform', ev.transform);
      const k = ev.transform.k;
      dots.selectAll('.pt').attr('r', 3 / k); dots.selectAll('.ring').attr('r', 9 / k); dots.selectAll('.hit').attr('r', 13 / k);
      g.selectAll('path.mo,path.ms,path.md').attr('stroke-width', 0.8 / k);
    }));
    return {node: svg.node(), paths, dots: dotEls, proj, path};
  }
  function outlineSVG(name) {
    const e = ent(name), geo = geomOf(name, e.focus);
    const proj = d3.geoAzimuthalEqualArea().rotate([-e.cent[0], -e.cent[1]]);
    proj.fitExtent([[20, 20], [300, 260]], geo);
    const path = d3.geoPath(proj);
    return `<svg class="bout" viewBox="0 0 320 280" role="img" aria-label="Outline of a country"><path d="${path(geo)}"/></svg>`;
  }


  /* ---------- tiny view helpers ---------- */
  const go = h => { if (location.hash === h) window.dispatchEvent(new Event('hashchange')); else location.hash = h; };
  function show(html, cls) { app.innerHTML = ''; const w = D.createElement('div'); w.className = 'wrap ' + (cls || ''); w.innerHTML = html; app.appendChild(w); app.scrollTop = 0; return w; }
  function statusOf(T, c) {
    const s = peek(T.id, c);
    if (!poolOf(T, c).length) return {t: 'None to learn', k: 'none'};
    if (s.done) return {t: 'Gold, perfect test', k: 'done'};
    if (needsLearn(T.id, c)) return s.lg ? {t: learnTxt(T.id, c), k: 'prog'} : {t: 'Not started', k: 'new'};
    if (hiOf(T, c)) return {t: TN[hiOf(T, c)] + ' earned, gold is next', k: 'prog'};
    if (s.left && s.left.length) return {t: `Practising, ${s.left.length} left`, k: 'prog'};
    if (s.lg) return {t: `All ${poolOf(T, c).length} met`, k: 'prog'};
    return {t: 'Not started', k: 'new'};
  }
  const countTxt = (T, c) => { const n = poolOf(T, c).length; return `${n} ${n === 1 ? T.noun.replace(/ies$/, 'y').replace(/s$/, '') : T.noun}`; };

  /* the most useful next step */
  function resumeInfo() {
    const l = P.last; if (!l || !TOP[l.tid]) return null;
    const T = TOP[l.tid], s = peek(l.tid, l.cont), nm = l.cont === 'World' ? 'World' : l.cont;
    if (needsLearn(l.tid, l.cont)) return {T, text: `${T.name}, ${nm}`, sub: learnTxt(l.tid, l.cont), href: testHref(T.id, l.cont)};
    if (s.left && s.left.length) return {T, text: `${T.name}, ${nm}`, sub: `Practising, ${s.left.length} left`, href: `#p-${T.id}-${slug(l.cont)}`};
    if (!s.done && !(l.cont === 'World' && isGold(T))) return {T, text: `${T.name}, ${nm}`, sub: hiOf(T, l.cont) ? TN[hiOf(T, l.cont)] + ' earned, go for gold' : s.lg ? 'You met them all, now check yourself' : 'Take the test', href: testHref(T.id, l.cont)};
    const next = activeConts(T).find(c => !contDone(T, c));
    if (next) return {T, text: `${T.name}, ${next}`, sub: 'Next section', href: testHref(T.id, next)};
    if (allDone(T) && !isGold(T)) return {T, text: `${T.name}, the world test`, sub: 'Go for gold', href: testHref(T.id, 'World')};
    return null;
  }

  /* ---------- path: levels and topic cards (used on Home and Learn) ---------- */
  function featHTML(T) {
    if (T.soon) return `<div class="feat soon"><div class="feat-top"><div class="ic">${ICON[T.id] || '🧩'}</div><span class="badge soon">Soon</span></div><h3>${esc(T.name)}</h3><p>${esc(T.blurb)}</p></div>`;
    const n = nDone(T), tot = activeConts(T).length, gold = isGold(T);
    const started = Object.keys(P.t[T.id] || {}).some(c => peek(T.id, c).left || peek(T.id, c).lg || peek(T.id, c).done);
    const st = gold ? `<span class="stt gold">★ ${esc(T.badge)}</span>` : n ? `<span class="stt on">${n} of ${tot} sections</span>` : started ? '<span class="stt on">Started</span>' : '<span class="stt">Not started</span>';
    const nt = nextTopic(), stt2 = (T === nt && !n && !started) ? '<span class="stt on">Start here</span>' : st;
    return `<a class="feat ${gold ? 'gold' : ''} ${T === nt ? 'next' : ''}" href="#t-${T.id}"><div class="stepn">Step ${stepNo(T)} of ${LIVE.length}</div><div class="feat-top"><div class="ic">${ICON[T.id] || '🧩'}</div><div class="shmini">${shellSVG(T, 50)}</div></div><h3>${esc(T.name)}</h3><p>${esc(T.blurb)}</p>${stt2}</a>`;
  }
  const refHTML = () => `<a class="atlaslink" href="#atlas"><span class="ai">🗺️</span><div><b>Want to look things up first?</b><p>The Atlas has every country, flag, capital and outline to browse.</p></div><span class="ag">Open the Atlas →</span></a>`;
  const liveOf = L => TOPICS.filter(t => t.lvl === L.id && !t.soon);
  const dotsHTML = k => '<span class="dots">' + '●'.repeat(k) + '<i>' + '●'.repeat(5 - k) + '</i></span>';
  function ringSVG(g, m, size) {
    const soon = !m, r = 24, span = 360 / Math.max(m, 1), gap = m > 1 ? 26 : 0, p = (ang) => [30 + r * Math.cos(ang * Math.PI / 180), 30 + r * Math.sin(ang * Math.PI / 180)];
    let segs = '';
    if (m <= 1) segs = `<circle cx="30" cy="30" r="${r}" fill="none" stroke="${!soon && g ? '#ffc83d' : '#252d4d'}" stroke-width="6"${soon ? ' stroke-dasharray="2 6"' : ''}/>`;
    else for (let i = 0; i < m; i++) {
      let a0 = -90 + i * span + gap / 2, a1 = -90 + (i + 1) * span - gap / 2; if (m <= 1) { a0 = -90; a1 = 269.9; }
      const [x0, y0] = p(a0), [x1, y1] = p(a1);
      segs += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${!soon && i < g ? '#ffc83d' : '#252d4d'}" stroke-width="6" stroke-linecap="round"${soon ? ' stroke-dasharray="2 6"' : ''}/>`;
    }
    const txt = soon ? '<text x="30" y="35" text-anchor="middle" font-size="11.5" font-weight="800" fill="#8e9acb">soon</text>' : `<text x="30" y="27" text-anchor="middle" font-size="9" fill="#ffc83d">★</text><text x="30" y="41" text-anchor="middle" font-size="14" font-weight="800" fill="#eaf0ff">${g}/${m}</text>`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 60 60" aria-hidden="true">${segs}${txt}</svg>`;
  }
  function hereLevel() {
    const r = resumeInfo(); if (r) return r.T.lvl;
    const t = LIVE.find(T => !isGold(T)); return t ? t.lvl : 0;
  }
  const stepNo = T => LIVE.indexOf(T) + 1;
  const nextTopic = () => LIVE.find(T => !isGold(T));
  const stepBar = () => { const nt = nextTopic(); return `<div class="stepbar" aria-hidden="true">${LIVE.map(T => `<i class="${isGold(T) ? 'g' : T === nt ? 'n' : ''}"></i>`).join('')}</div>`; };
  function stepsHTML() {
    const nt = nextTopic(), first = !Object.keys(P.t).length;
    return `<h2>Your path</h2><p class="lead" style="margin:6px 0 14px">Follow the steps in order, or jump to any. Nothing is locked.</p><div class="stps">${LIVE.map((T, i) => {
      const g = isGold(T), n = nDone(T), tot = activeConts(T).length, here = T === nt;
      const st = g ? '★ Golden' : n ? `${n} of ${tot}` : here ? (first ? 'Start here' : 'Next') : '';
      return `<a class="stp ${g ? 'g' : ''} ${here ? 'n' : ''}" href="#t-${T.id}"><span class="sn">${g ? '✓' : i + 1}</span><div><b>${esc(T.name)}</b><small>${esc(T.blurb)}</small></div><span class="sst">${st}</span></a>`;
    }).join('')}</div>`;
  }
  function contHTML() {
    const r = resumeInfo(), nt = nextTopic(), first = !Object.keys(P.t).length;
    if (r) return `<div class="contc"><div><div class="eyebrow">Continue · Step ${stepNo(r.T)} of ${LIVE.length}</div><h3>${esc(r.text)}</h3><p>${esc(r.sub)}</p>${stepBar()}</div><a class="btn primary" href="${r.href}">Resume →</a></div>`;
    if (!nt) return `<div class="contc"><div><div class="eyebrow">All done</div><h3>Every shell is golden</h3><p>Retake any test, or browse the Atlas.</p></div><a class="btn primary" href="#atlas">Atlas →</a></div>`;
    return `<div class="contc"><div><div class="eyebrow">${first ? 'Start here' : 'Your next step'} · Step ${stepNo(nt)} of ${LIVE.length}</div><h3>${esc(nt.name)}</h3><p>${esc(nt.blurb)}</p>${stepBar()}</div><a class="btn primary" href="#t-${nt.id}">${first ? 'Start →' : 'Go →'}</a></div>`;
  }
  function contHTML_old() {
    const r = resumeInfo(), c = r ? {href: r.href, k: 'Continue', t: r.text, s: r.sub, b: 'Resume →'} : {href: '#t-countries', k: 'Start here', t: 'Countries', s: 'See a country, type its name', b: 'Start →'};
    return `<div class="contc"><div><div class="eyebrow">${c.k}</div><h3>${esc(c.t)}</h3><p>${esc(c.s)}</p></div><a class="btn primary" href="${c.href}">${c.b}</a></div>`;
  }
  const SVGS = {"SHARK": "<svg viewBox=\"-4 -12 176 84\" width=\"100%\"><path d=\"M4 38C30 10 80 4 120 16C140 22 150 30 166 24L152 40L168 62C148 54 138 56 120 56C80 66 30 60 4 38Z\" fill=\"#5f86ad\"/><path d=\"M10 42C40 56 90 60 118 54C95 52 40 50 10 42Z\" fill=\"#dbe8f3\"/><path d=\"M62 12L78 -8L90 14Z\" fill=\"#4f759c\"/><path d=\"M74 46L60 68L92 52Z\" fill=\"#4f759c\"/><circle cx=\"24\" cy=\"34\" r=\"2.6\" fill=\"#0a1a30\"/><path d=\"M40 30q3 6 0 12M46 29q3 6 0 13M52 29q3 6 0 13\" stroke=\"#3d5f84\" stroke-width=\"1.6\" fill=\"none\"/></svg>", "JELLY": "<svg viewBox=\"0 0 80 110\" width=\"100%\"><defs><radialGradient id=\"jg\" cx=\".5\" cy=\".4\" r=\".7\"><stop offset=\"0\" stop-color=\"#ffd0ff\"/><stop offset=\"1\" stop-color=\"#9a6bff\"/></radialGradient><radialGradient id=\"jh\"><stop offset=\"0\" stop-color=\"#c78cff\" stop-opacity=\".35\"/><stop offset=\"1\" stop-color=\"#c78cff\" stop-opacity=\"0\"/></radialGradient></defs><circle cx=\"40\" cy=\"40\" r=\"46\" fill=\"url(#jh)\"/><path d=\"M8 44C8 8 72 8 72 44C62 52 52 46 40 52C28 46 18 52 8 44Z\" fill=\"url(#jg)\" opacity=\".92\"/><g stroke=\"#d9a8ff\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\" opacity=\".75\"><path d=\"M20 50C12 66 28 76 18 96\"/><path d=\"M32 52C24 68 40 80 30 106\"/><path d=\"M46 52C54 68 38 80 48 102\"/><path d=\"M58 50C66 64 52 76 60 92\"/></g></svg>", "ANGLER": "<svg viewBox=\"0 0 134 90\" width=\"100%\"><defs><radialGradient id=\"lg\"><stop offset=\"0\" stop-color=\"#fff6a8\"/><stop offset=\"1\" stop-color=\"#ffe66b\" stop-opacity=\"0\"/></radialGradient></defs><circle cx=\"26\" cy=\"12\" r=\"20\" fill=\"url(#lg)\"/><path d=\"M62 26C58 8 36 2 26 12\" stroke=\"#4a5b9a\" stroke-width=\"2.4\" fill=\"none\"/><circle cx=\"26\" cy=\"12\" r=\"5\" fill=\"#ffe66b\"/><path d=\"M24 56C24 26 74 16 100 36C110 42 116 50 126 48L128 66C118 62 112 66 100 70C70 84 26 82 24 56Z\" fill=\"#1e2a4f\" stroke=\"#3a4a85\" stroke-width=\"2\"/><path d=\"M114 56L132 42L132 72Z\" fill=\"#1e2a4f\" stroke=\"#3a4a85\" stroke-width=\"2\"/><path d=\"M28 60l6-9l6 9l6-9l6 9l6-9l6 9\" stroke=\"#e6ecff\" stroke-width=\"2\" fill=\"none\" stroke-linejoin=\"round\"/><circle cx=\"46\" cy=\"42\" r=\"6\" fill=\"#f4ffb0\"/><circle cx=\"47\" cy=\"42\" r=\"2.4\" fill=\"#10183a\"/></svg>", "DIVER": "<svg viewBox=\"-6 0 150 70\" width=\"100%\"><g stroke-linecap=\"round\"><path d=\"M34 34L12 44\" stroke=\"#1b2c5a\" stroke-width=\"9\"/><path d=\"M34 40L12 54\" stroke=\"#1b2c5a\" stroke-width=\"9\"/></g><ellipse cx=\"7\" cy=\"46\" rx=\"10\" ry=\"4\" transform=\"rotate(-24 7 46)\" fill=\"#ffc83d\"/><ellipse cx=\"7\" cy=\"57\" rx=\"10\" ry=\"4\" transform=\"rotate(20 7 57)\" fill=\"#ffc83d\"/><ellipse cx=\"62\" cy=\"38\" rx=\"31\" ry=\"12\" fill=\"#1b2c5a\"/><path d=\"M36 35H90\" stroke=\"#3dffa0\" stroke-width=\"2\"/><rect x=\"46\" y=\"17\" width=\"38\" height=\"12\" rx=\"6\" fill=\"#8fa4d6\"/><circle cx=\"86\" cy=\"23\" r=\"2.5\" fill=\"#ffc83d\"/><path d=\"M82 40L114 46\" stroke=\"#1b2c5a\" stroke-width=\"8\" stroke-linecap=\"round\"/><circle cx=\"116\" cy=\"46\" r=\"4\" fill=\"#f0b48a\"/><circle cx=\"98\" cy=\"32\" r=\"11\" fill=\"#1b2c5a\"/><rect x=\"101\" y=\"26\" width=\"17\" height=\"11\" rx=\"5\" fill=\"#9be8ff\" stroke=\"#0b1330\" stroke-width=\"2\"/><path d=\"M93 23L90 7\" stroke=\"#ffc83d\" stroke-width=\"3\" stroke-linecap=\"round\"/></svg>", "CORAL": "<svg viewBox=\"0 0 90 100\" width=\"100%\"><g stroke-linecap=\"round\" fill=\"none\"><path d=\"M44 100V54M44 78L20 56L16 32M44 66L68 46L72 24M44 54V22\" stroke=\"#ff6f91\" stroke-width=\"8\"/><path d=\"M20 56L10 52M68 46L80 44M16 32L8 26\" stroke=\"#ff6f91\" stroke-width=\"6\"/></g><ellipse cx=\"22\" cy=\"96\" rx=\"20\" ry=\"9\" fill=\"#ff9f5a\"/><ellipse cx=\"68\" cy=\"97\" rx=\"18\" ry=\"8\" fill=\"#b583ff\"/></svg>", "SEAWEED": "<svg viewBox=\"0 0 70 120\" width=\"100%\"><g fill=\"none\" stroke-linecap=\"round\" stroke-width=\"6\"><path d=\"M12 120C0 98 22 88 12 66C2 46 20 34 12 8\" stroke=\"#22c58b\"/><path d=\"M34 120C22 100 44 88 34 70C26 50 42 38 36 22\" stroke=\"#17a874\"/><path d=\"M56 120C46 102 66 92 56 74C50 58 62 48 58 34\" stroke=\"#22c58b\"/></g></svg>", "BFISH": "<svg viewBox=\"0 0 30 16\" width=\"100%\"><path d=\"M22 8L30 1V15Z\" fill=\"#7fd6ff\"/><ellipse cx=\"12\" cy=\"8\" rx=\"11\" ry=\"6\" fill=\"#7fd6ff\"/><circle cx=\"6\" cy=\"7\" r=\"1.3\" fill=\"#10183a\"/></svg>", "WRECK": "<svg viewBox=\"0 0 170 110\" width=\"100%\"><g transform=\"rotate(-9 85 60)\"><path d=\"M10 62L160 62L138 98L32 98Z\" fill=\"#3a2d2a\" stroke=\"#5a443a\" stroke-width=\"3\"/><path d=\"M86 62L112 8\" stroke=\"#5a443a\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M112 10L146 34L104 48Z\" fill=\"#bcc7e8\" opacity=\".45\"/><circle cx=\"50\" cy=\"78\" r=\"6\" fill=\"#0d1330\" stroke=\"#7a604e\" stroke-width=\"2\"/><circle cx=\"80\" cy=\"80\" r=\"6\" fill=\"#0d1330\" stroke=\"#7a604e\" stroke-width=\"2\"/><circle cx=\"110\" cy=\"78\" r=\"6\" fill=\"#0d1330\" stroke=\"#7a604e\" stroke-width=\"2\"/></g></svg>", "CHEST": "<svg viewBox=\"-20 -24 100 80\" width=\"100%\"><defs><radialGradient id=\"cg\"><stop offset=\"0\" stop-color=\"#ffe27a\" stop-opacity=\".9\"/><stop offset=\"1\" stop-color=\"#ffc83d\" stop-opacity=\"0\"/></radialGradient></defs><circle cx=\"30\" cy=\"12\" r=\"44\" fill=\"url(#cg)\"/><path d=\"M4 26H56V52H4Z\" fill=\"#8a5a2b\"/><path d=\"M4 26C4 6 56 6 56 26Z\" fill=\"#a8702f\"/><rect x=\"26\" y=\"22\" width=\"8\" height=\"12\" rx=\"2\" fill=\"#ffc83d\"/><path d=\"M8 14L14 4L24 10L36 2L46 10L52 14Z\" fill=\"#ffd54f\"/></svg>"};
  const ZONES = [['Sunlit shallows', '10 m'], ['Coral reef', '40 m'], ['Twilight zone', '200 m'], ['Midnight zone', '1,000 m'], ['The seafloor', '4,000 m']];
  const CRIT = [['SEAWEED', 336, 20, 30, .09, 0], ['DIVER', 16, 140, 104, .13, 0], ['BFISH', 150, 160, 16, .12, 0], ['BFISH', 172, 176, 12, .1, 0], ['BFISH', 128, 180, 12, .1, 0], ['CORAL', 10, 400, 44, .09, 0], ['CORAL', 330, 406, 36, .08, 1], ['SHARK', 196, 425, 140, .09, 0], ['JELLY', 284, 610, 36, .11, 0], ['JELLY', 56, 700, 24, .09, 0], ['ANGLER', 22, 860, 80, .1, 0], ['WRECK', 26, 1090, 120, .13, 0], ['CHEST', 282, 1120, 64, .2, 0]];
  function trailHTML() {
    const W = 390, H = 1200, y0 = 60, gap = 230, here = hereLevel();
    const path = `M110 ${y0}C110 ${y0 + 100} 290 ${y0 + gap - 100} 290 ${y0 + gap}S110 ${y0 + 2 * gap - 100} 110 ${y0 + 2 * gap}S290 ${y0 + 3 * gap - 100} 290 ${y0 + 3 * gap}S110 ${y0 + 4 * gap - 100} 110 ${y0 + 4 * gap}`;
    const pc = (v, t) => (v / t * 100).toFixed(2) + '%';
    const nodes = LEVELS.map((L, k) => {
      const live = liveOf(L), m = live.length, g = live.filter(isGold).length, soon = !m, isHere = k === here, left = k % 2 === 0, x = left ? 110 : 290, y = y0 + k * gap;
      const st = isHere ? 'You are here' : soon ? 'Coming soon' : g === m ? 'All golden ★' : `${g} of ${m} golden`;
      const lab = left ? `left:calc(${pc(x, W)} + 50px)` : `right:calc(${pc(W - x, W)} + 50px);text-align:right`;
      return `<a class="tn ${isHere ? 'here' : ''} ${soon ? 'soon' : ''}" href="#lv-${k}" style="left:${pc(x, W)};top:${pc(y, H)}" aria-label="${L.name}">${ringSVG(g, m, 56)}</a><a class="tl" href="#lv-${k}" style="${lab};top:${pc(y, H)}"><b>${L.name}</b><em class="zn">${ZONES[k][0]}</em>${dotsHTML(k + 1)}<small class="${isHere ? 'on' : ''}">${st}</small></a>`;
    }).join('');
    const meter = `<svg class="meter" viewBox="0 0 30 ${H}" preserveAspectRatio="none" aria-hidden="true"><line x1="14" y1="20" x2="14" y2="${y0 + 4 * gap + 30}" stroke="rgba(160,200,230,.16)" stroke-width="1.5" stroke-dasharray="2 5"/>${LEVELS.map((L, k) => `<line x1="10" y1="${y0 + k * gap}" x2="18" y2="${y0 + k * gap}" stroke="rgba(160,200,230,.35)" stroke-width="1.5"/>`).join('')}</svg>` + ZONES.map((z, k) => `<span class="dm" style="top:${pc(y0 + k * gap + 8, H)}">${z[1]}</span>`).join('');
    const crit = CRIT.map(([n, x, y, w, o, fl]) => `<div class="crit" style="left:${pc(x, W)};top:${pc(y, H)};width:${pc(w, W)};opacity:${o}${fl ? ';transform:scaleX(-1)' : ''}">${SVGS[n]}</div>`).join('');
    const floor = `<svg class="floor" viewBox="0 0 390 160" preserveAspectRatio="none" style="top:${pc(1040, H)};height:${pc(160, H)}" aria-hidden="true"><path d="M0 62C60 40 130 70 200 52S330 36 390 58V160H0Z" fill="#070d22"/><path d="M0 62C60 40 130 70 200 52S330 36 390 58" fill="none" stroke="rgba(160,225,255,.14)" stroke-width="1.5"/><path d="M0 104C70 84 140 110 220 94S340 84 390 100V160H0Z" fill="#050918"/></svg>`;
    return `<div class="trail"><svg class="tpath" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${path}" fill="none" stroke="#2c3a78" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 11"/></svg>${meter}${floor}${crit}${nodes}</div>`;
  }
  function pathHTML(withHead) {
    return (withHead ? '<h2>Your journey</h2>' : '') + '<span class="openpill">🔓 Every stop is open. Start anywhere.</span>' + trailHTML() + refHTML();
  }
  function resumeHTML() {
    const r = resumeInfo(); if (!r) return '';
    return `<div class="card daily"><div><div class="eyebrow">Where you left off</div><h3>${esc(r.text)}</h3><p style="color:var(--mute)">${esc(r.sub)}</p></div><div class="row"><a class="btn primary" href="${r.href}">Continue</a><a class="btn" href="#progress">My shells</a></div></div>`;
  }
  function cta() {
    const r = resumeInfo(); if (r) return {href: r.href, label: 'Continue: ' + r.text};
    const nxt = Object.keys(P.t).length ? LIVE.find(T => !isGold(T)) : null;
    return nxt ? {href: '#t-' + nxt.id, label: 'Next up: ' + nxt.name + ' →'} : {href: '#t-countries', label: 'Start with Countries →'};
  }
  function howHTML() {
    return `<h2>How it works</h2><div class="steps" style="margin-top:14px"><div class="step"><b>Test</b><p>Pick a continent and take the test: every country, no hints. Spelling counts, so check your typing.</p></div><div class="step"><b>Practise the misses</b><p>Only what you got wrong comes back, in rounds, with hints, until you have cleared them all.</p></div><div class="step"><b>Retake until perfect</b><p>A perfect run fills that part of the turtle shell. Fill all six, pass the world test, and the shell turns gold.</p></div></div>`;
  }

  function pageLearn(a) {
    app = a; document.title = 'Learn the world: Turtlas';
    const oc = D.documentElement.classList.contains('ocean');
    show(`<div class="deep"></div><div class="page-h"><div><div class="eyebrow">📖 Learn</div><h1>${oc ? 'Your dive' : 'Your journey'}</h1></div></div><span class="openpill">🔓 ${oc ? 'Every depth is open. Dive anywhere.' : 'Every stop is open. Start anywhere.'}</span>${contHTML()}${trailHTML()}${refHTML()}`, 'jr');
  }
  function pageLevel(a, n) {
    app = a; const L = LEVELS[n]; if (!L) return go('#learn');
    document.title = L.name + ': Turtlas';
    const tps = TOPICS.filter(t => t.lvl === n);
    show(`<a class="back" href="#learn">← Your journey</a><div class="page-h" style="margin-top:8px"><div><div class="eyebrow">Level ${n + 1} ${dotsHTML(n + 1)}</div><h1>${L.name}</h1></div></div><p class="lead" style="margin:0 0 4px">${esc(L.line)}</p><div class="feats lvfeats" style="margin-top:16px">${tps.map(featHTML).join('')}</div>`);
  }


  /* ---------- settings ---------- */
  const SETK = 'tlb-set';
  const getSet = () => { try { return Object.assign({theme: 'ocean', crit: true, rm: false}, JSON.parse(localStorage.getItem(SETK) || '{}')); } catch (e) { return {theme: 'ocean', crit: true, rm: false}; } };
  function applySet() { const S2 = getSet(), c = D.documentElement.classList; c.toggle('ocean', S2.theme !== 'neon'); c.toggle('nocrit', !S2.crit); c.toggle('rm', !!S2.rm); }
  function pageSettings(a) {
    app = a; document.title = 'Settings: Turtlas';
    const S2 = getSet(), seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(S2[k]) === String(v)}">${l}</button>`).join('')}</div>`;
    show(`<div class="page-h"><div><div class="eyebrow">⚙ Settings</div><h1>Make it yours</h1></div></div>
      <div class="setc"><div class="setr"><div><b>Theme</b><p>Ocean adds a faint depth tint. Neon classic is the original look.</p></div>${seg('theme', [['ocean', 'Ocean'], ['neon', 'Neon classic']])}</div>
      <div class="setr"><div><b>Sea creatures</b><p>Faint silhouettes on the journey screen.</p></div>${seg('crit', [[true, 'On'], [false, 'Off']])}</div>
      <div class="setr"><div><b>Reduce motion</b><p>Calmer animations.</p></div>${seg('rm', [[true, 'On'], [false, 'Off']])}</div></div>
      <div class="setc"><div class="setr"><div><b>Account</b><p>Sign in with Google to keep progress on every device and add friends. Coming soon. For now your progress lives on this device.</p></div><button class="btn" disabled>Coming soon</button></div>
      <div class="setr"><div><b>Progress code</b><p>Copy a code to move your progress to another device, or paste one to restore it.</p></div><div class="setb"><button class="btn" id="stExp">Copy my code</button><button class="btn" id="stImp">Restore from code</button></div></div>
      <div class="setr"><div><b style="color:#ff8a8a">Reset progress</b><p>Clears every shell on this device.</p></div><button class="btn" id="stRst">Reset</button></div><p id="stMsg" class="setmsg" role="status"></p></div>`);
    $$('.seg button', app).forEach(b => b.addEventListener('click', () => { const S3 = getSet(); S3[b.dataset.k] = b.dataset.v === 'true' ? true : b.dataset.v === 'false' ? false : b.dataset.v; try { localStorage.setItem(SETK, JSON.stringify(S3)); } catch (e) {} applySet(); pageSettings(app); }));
    const msg = t => { $('#stMsg', app).textContent = t; };
    $('#stExp', app).addEventListener('click', () => { const code = 'TLB1:' + btoa(unescape(encodeURIComponent(localStorage.getItem('tlb1') || '{}'))); (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => msg('Code copied. Paste it into Restore on the other device.'), () => msg(code)); });
    $('#stImp', app).addEventListener('click', () => { const c = prompt('Paste your progress code'); if (!c) return; try { const j = decodeURIComponent(escape(atob(c.trim().replace(/^TLB1:/, '')))); const o = JSON.parse(j); if (!o || typeof o !== 'object' || !o.t) throw 0; localStorage.setItem('tlb1', j); msg('Restored. Reloading…'); setTimeout(() => location.reload(), 500); } catch (e) { msg('That code did not work. Check you copied all of it.'); } });
    let armed = false; $('#stRst', app).addEventListener('click', e => { if (!armed) { armed = true; e.target.textContent = 'Tap again to confirm'; return; } try { localStorage.removeItem('tlb1'); } catch (er) {} msg('Progress cleared. Reloading…'); setTimeout(() => location.reload(), 500); });
  }
  applySet();

  /* ---------- topic page ---------- */
  const STUDY = {countries: ['#atlas', 'Open the atlas'], flags: ['#learn-flags', 'Browse all the flags'], capitals: ['#learn-capitals', 'Browse all the capitals'], outlines: ['#learn-outlines', 'Explore all the outlines'], find: ['#atlas', 'Open the atlas']};
  function pageTopic(a, tid) {
    app = a; const T = TOP[tid]; if (!T || T.soon) return go('#home');
    document.title = T.name + ': Turtlas';
    const conts = activeConts(T), ready = allDone(T), gold = isGold(T);
    const nextC = conts.find(c => !contDone(T, c)), anyStarted = conts.some(c => peek(tid, c).left || peek(tid, c).done);
    const rows = REGS.map(c => {
      if (!conts.includes(c)) return `<div class="cc cr none"><span class="hx"></span><div><b>${c}</b><small>No ${T.noun} here</small></div></div>`;
      const st = statusOf(T, c), isNext = c === nextC && st.k === 'new' && !anyStarted, cta = st.k === 'done' ? 'Retake' : st.k === 'prog' ? 'Continue' : isNext ? 'Start here' : 'Start';
      return `<a class="cc cr ${st.k} ${isNext ? 'next' : ''}" href="#q-${tid}-${slug(c)}"><span class="hx">${st.k === 'done' ? '✓' : ''}</span><div><b>${c}</b><small>${countTxt(T, c)} · ${st.t}</small></div><span class="go">${cta} →</span></a>`;
    }).join('');
    const worldN = poolOf(T, 'World').length, ws = peek(tid, 'World');
    const world = ready
      ? `<a class="cc cr ${gold ? 'gold' : 'prog'}" href="#q-${tid}-world"><span class="hx">${gold ? '★' : ''}</span><div><b>${gold ? 'The golden shell is yours' : 'The world test'}</b><small>${gold ? esc(T.badge) + ' badge earned. Retake any time.' : `All ${worldN} ${T.noun}. One perfect run turns the shell gold.`}</small></div><span class="go">${gold ? 'Retake' : (ws.left && ws.left.length ? 'Continue' : 'Start')} →</span></a>`
      : `<div class="cc cr lock"><span class="hx"></span><div><b>The world test</b><small>Fill all ${conts.length} sections first. This is the middle of the shell.</small></div></div>`;
    const sd = STUDY[tid];
    show(`<a class="crumb" href="#learn">← Learn</a>
    <div class="page-h" style="margin-top:6px"><div><div class="eyebrow">${ICON[tid] || ''} Step ${stepNo(T)} of ${LIVE.length} · ${LEVELS[T.lvl].name}</div><h1>${esc(T.name)}</h1></div></div>
    <p class="lead" style="margin:0 0 16px">${esc(T.blurb)}</p>
    <div class="tpg">
      <div class="card tcard"><div class="tshell">${shellSVG(T, 250)}</div><p class="cap">${gold ? '★ ' + esc(T.badge) : `${nDone(T)} of ${conts.length} sections filled`}</p><div class="legendrow"><span><i></i>to do</span><span><i class="d"></i>filled</span></div></div>
      <div>
        <div class="how3"><span><b>1</b>Meet five</span><span><b>2</b>Check yourself</span><span><b>3</b>Turn the shell gold</span></div>
        <h3 class="sh" style="margin-top:0">Pick a continent</h3><div class="crows">${rows}</div>
        <a class="callink" href="#cal-${tid}">Not sure where to start? Find your strongest continent</a>
        <h3 class="sh">Then the whole world</h3><div class="crows">${world}</div>
        ${sd ? `<p class="studyl">📖 Want to look first? <a href="${sd[0]}">${sd[1]}</a>.</p>` : ''}
      </div>
    </div>`);
  }

  function pageCal(a, tid) {
    app = a; const T = TOP[tid]; if (!T || T.soon) return go('#home');
    document.title = 'Where do you stand? Turtlas';
    const picks = activeConts(T).map(c => [c, shuf(poolOf(T, c)).slice(0, 6)]);
    const chip = n => T.show === 'flag' ? `<span class="fl">${ent(n).meta.fl}</span>` : esc(label(n));
    const w = show(`<a class="crumb" href="#t-${tid}">← ${esc(T.name)}</a>
    <div class="page-h" style="margin-top:6px"><div><div class="eyebrow">Quick check</div><h1>Where do you stand?</h1></div></div>
    <p class="lead" style="margin:0">Tap the ones you already know. We will suggest where to begin.</p>
    <div class="calgrid">${picks.map(([c, ns]) => `<div class="card calbox" data-c="${esc(c)}"><h3>${c}</h3><div class="tags">${ns.map(n => `<button type="button" class="tag" aria-pressed="false">${chip(n)}</button>`).join('')}</div></div>`).join('')}</div>
    <button class="btn primary" id="calgo">Show my starting point</button><div id="calout"></div>`);
    $$('.calbox .tag', w).forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'));
    $('#calgo', w).onclick = () => {
      const res = $$('.calbox', w).map(b => [b.dataset.c, $$('.tag[aria-pressed=true]', b).length, $$('.tag', b).length]);
      const best = res.slice().sort((x, y) => y[1] - x[1])[0], pick = best[1] ? best[0] : (res.find(r => r[0] === 'Europe') || res[0])[0];
      $('#calout', w).innerHTML = `<div class="card calres"><h3>${best[1] ? `You know ${esc(best[0])} best` : 'Start anywhere, you will pick it up fast'}</h3><p>${res.map(r => `${r[0]}: ${r[1]} of ${r[2]}`).join(' · ')}</p><a class="btn primary" href="${testHref(tid, pick)}">Start with ${esc(pick)} →</a> <a class="btn" href="#t-${tid}">Choose another</a></div>`;
      $('#calout', w).scrollIntoView({behavior: 'smooth', block: 'center'});
    };
  }

  /* ---------- progress page section: shells, badges, save code ---------- */
  function shellsHTML() {
    const cells = LIVE.map(T => `<a class="card shc ${isGold(T) ? 'gold' : ''}" href="#t-${T.id}">${shellSVG(T, 104)}<strong>${esc(T.name)}</strong><span>${isGold(T) ? '★ ' + esc(T.badge) : partsTxt(T)}</span></a>`).join('');
    const total = LIVE.reduce((x, T) => x + activeConts(T).length, 0), done = LIVE.reduce((x, T) => x + nDone(T), 0), badges = LIVE.filter(isGold);
    return `<h2>Your turtle shells</h2><p style="color:var(--mute);margin:4px 0 0">${done} of ${total} parts gold · ${badges.length} golden ${badges.length === 1 ? 'shell' : 'shells'}. Pick one to keep going.</p>
    <div class="shgrid">${cells}</div>
    ${badges.length ? `<div class="bdgs">${badges.map(T => `<div class="bdg">${shellSVG(T, 44)}<div><strong>${esc(T.badge)}</strong><span>${esc(T.name)}, all ${poolOf(T, 'World').length}</span></div></div>`).join('')}</div>` : '<p class="fine">No badges yet. Turn every part of a shell gold, then pass its world test with a perfect run.</p>'}
    <div class="codebar"><button class="btn sm" id="bcopy">Copy my learning code</button><button class="btn sm" id="bpaste">Paste a code</button><button class="btn sm" id="breset">Reset shells</button></div><p class="fine" id="bmsg">Shells are saved on this device. The code lets you move them to another one.</p>`;
  }
  function bindShells(root, redraw) {
    const g = id => root.querySelector('#' + id); if (!g('bcopy')) return;
    g('bcopy').onclick = () => { const c = btoa(unescape(encodeURIComponent(JSON.stringify(P)))); (navigator.clipboard ? navigator.clipboard.writeText(c) : Promise.reject()).then(() => g('bmsg').textContent = 'Copied. Paste it on another device.', () => prompt('Copy this code', c)); };
    g('bpaste').onclick = () => { const c = prompt('Paste your learning code'); if (!c) return; try { P = JSON.parse(decodeURIComponent(escape(atob(c.trim())))); P.t = P.t || {}; P.gold = P.gold || {}; save(); redraw(); } catch (e) { g('bmsg').textContent = 'That code did not work.'; } };
    g('breset').onclick = () => { if (confirm('Erase your turtle shells on this device?')) { P = {t: {}, gold: {}, last: null}; save(); redraw(); } };
  }

  /* ---------- the loop: test, practise, retake ---------- */
  let S = null;
  function startSession(tid, cont, mode) {
    const T = TOP[tid], items = poolOf(T, cont), st = cs(tid, cont);
    S = {tid, T, cont, items, phase: 'test', queue: shuf(items), i: 0, miss: [], ok: 0, round: 1, hint: 0, locked: false, sel: null, map: null, total: items.length};
    if (mode === 'practice' && st.left && st.left.length) { S.phase = 'practice'; S.queue = shuf(st.left.filter(k => items.includes(k))); S.round = st.round || 1; S.total = S.queue.length; }
    P.last = {tid, cont}; save();
  }

  function pageIntro(a, tid, cont) {
    app = a; const T = TOP[tid]; if (!T || T.soon || !cont) return go('#home');
    if (cont !== 'World' && !poolOf(T, cont).length) return go('#t-' + tid);
    if (cont === 'World' && !allDone(T)) return go('#t-' + tid);
    document.title = T.name + ': ' + cont + ' · Turtlas';
    if (!P.intro) { P.intro = 1; save(); }
    const st = peek(tid, cont), n = poolOf(T, cont).length, left = st.left && st.left.length;
    const how = T.how === 'click' ? 'Tap the country on the map, then press Confirm.' : T.ans === 'cap' ? 'Type the capital. Spelling must be exact.' : 'Type the name. Spelling must be exact.';
    show(`<a class="crumb" href="#t-${tid}">← ${esc(T.name)}</a>
    <div class="introp"><div class="tshell">${shellSVG(T, 170)}</div>
    <div class="eyebrow">${esc(T.name)}</div><h1 style="margin:4px 0 8px">${cont === 'World' ? 'The world test' : esc(cont)}</h1>
    <p class="lead" style="margin:0 auto">${n} ${esc(T.noun)}. ${how}</p>
    <ul><li>The test shows every one once, with no hints.</li><li>Everything you miss goes to practice, where hints are free.</li><li>A perfect test run turns this part of the shell gold. Mistakes cost nothing.</li></ul>
    ${left ? `<div class="res"><a class="btn primary big" href="#p-${tid}-${slug(cont)}">Continue practising<small>${st.left.length} left to clear</small></a><a class="btn" href="#r-${tid}-${slug(cont)}">Retake the full test instead</a></div>` : `<div class="res"><a class="btn primary big" href="#r-${tid}-${slug(cont)}">${st.done ? 'Retake the test' : 'Start the test'}<small>${n} ${esc(T.noun)}</small></a></div>`}
    </div>`);
  }

  function pageQuiz() {
    const T = S.T;
    show(`<div class="qwrap">
      <div class="qhead"><a class="crumb" href="#t-${S.tid}">← ${esc(T.name)}</a><span class="pill"><b>${S.cont === 'World' ? 'World' : esc(S.cont)}</b></span><span class="pill" id="qph"></span><span class="eyebrow" id="qn"></span></div>
      <div class="bar"><i id="qbar" style="width:0"></i></div>
      <div class="q" id="qask"></div>
      <div class="qstage" id="stage"></div>
      <div class="fbwrap" id="fb" role="status" aria-live="polite"></div>
      <div id="qin"></div>
      <div class="qtools" id="qtools"></div>
    </div>`);
    drawItem();
  }
  function curItem() { return S.queue[S.i]; }
  function drawItem() {
    if (S.i >= S.queue.length) return S.learn ? learnAfterCheck() : endRound();
    const T = S.T, n = curItem(), e = ent(n);
    S.locked = false; S.hint = 0; S.sel = null;
    $('#qph').textContent = S.learn ? S.qname : S.phase === 'test' ? 'Test' : 'Practice, round ' + S.round;
    $('#qn').textContent = `${S.i + 1} of ${S.queue.length}`;
    $('#qbar').style.width = (S.i / S.queue.length) * 100 + '%';
    $('#qask').textContent = T.ask;
    $('#fb').innerHTML = '';
    const stage = $('#stage'), needMap = T.how === 'click' || T.show === 'map';
    if (T.show === 'flag') stage.innerHTML = `<div class="flagquiz" role="img" aria-label="A flag"><div class="flagbig">${e.meta.fl}</div></div>`;
    else if (T.show === 'outline') stage.innerHTML = `<div class="outbox">${outlineSVG(n)}</div>`;
    else if (T.show === 'name') stage.innerHTML = `<div class="nameprompt"><span class="fl">${e.meta.fl}</span><span>${esc(label(n))}</span></div>` + (needMap ? '<div class="qmap big" id="mapbox" style="width:100%"></div>' : '');
    else stage.innerHTML = '<div class="qmap big" id="mapbox" style="width:100%"></div>';
    if (needMap) {
      if (!S.map) S.map = buildMap(S.cont, {names: S.items, click: T.how === 'click'});
      $('#mapbox').appendChild(S.map.node);
      S.map.node.classList.toggle('clk', T.how === 'click');
      $$('.ld.tg,.ld.sel,.ld.bad,.dt.tg,.dt.sel,.dt.bad', S.map.node).forEach(x => x.setAttribute('class', x.getAttribute('class').replace(/ ?(tg|sel|bad)\b/g, '')));
      $$('.ring', S.map.node).forEach(r => r.classList.remove('pulse'));
      if (T.show === 'map') mark(n, 'tg');
      if (T.how === 'click') bindClicks();
    }
    const inp = $('#qin'), tools = $('#qtools'); let t = '';
    if (S.learn && S.mode === 'mc' && T.how !== 'click') {
      const opts = mcOptions(n);
      inp.innerHTML = `<div class="mcg" role="group" aria-label="Choose the answer">${opts.map(o => `<button type="button" class="mc" data-n="${esc(o)}">${esc(answerText(T, o))}</button>`).join('')}</div>`;
      $$('.mc', inp).forEach(b => b.onclick = () => { if (S.locked) return; const ok = b.dataset.n === n; b.classList.add(ok ? 'ok' : 'no'); if (!ok) $$('.mc', inp).forEach(x => { if (x.dataset.n === n) x.classList.add('ok'); }); $$('.mc', inp).forEach(x => x.disabled = true); resolve(ok, answerText(T, b.dataset.n)); });
    } else if (T.how === 'click') {
      inp.innerHTML = `<p class="pickline" id="pick">Tap a country on the map</p><button class="btn primary" id="qok" style="width:100%" disabled>Confirm</button>`;
      $('#qok').onclick = () => { if (S.sel && !S.locked) resolve(S.sel === n, label(S.sel)); };
    } else {
      inp.innerHTML = `<div class="hintline" id="hl" aria-live="polite"></div><form id="qf" class="ansrow" autocomplete="off"><input id="qi" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${T.ans === 'cap' ? 'Type the capital' : 'Type the country'}" aria-label="Your answer"><button class="btn primary" type="submit">Check</button></form>`;
      $('#qf').onsubmit = ev => { ev.preventDefault(); submitType($('#qi').value); };
      setTimeout(() => { const i = $('#qi'); if (i && matchMedia('(pointer:fine)').matches) i.focus(); }, 30);
    }
    t += S.phase === 'practice' ? '<button id="qhint">Hint</button>' : '';
    t += S.learn ? '<button id="qskip">Show me the answer</button>' : '<button id="qskip">I do not know</button>';
    t += S.phase === 'test' ? '<button id="qstop">Stop and practise</button>' : '';
    t += S.learn ? '<button id="qend">Stop here</button>' : '';
    tools.innerHTML = t;
    const qe = $('#qend'); if (qe) qe.onclick = () => pageHub();
    const hb = $('#qhint'); if (hb) hb.onclick = hint;
    $('#qskip').onclick = () => { if (!S.locked) resolve(false, null); };
    const sp = $('#qstop'); if (sp) sp.onclick = () => { S.miss.push(...S.queue.slice(S.i)); endRound(true); };
  }
  function mark(n, cls) {
    if (!S.map) return;
    const p = S.map.paths.get(n), d = S.map.dots.get(n);
    if (p) p.classList.add(cls); if (d) d.classList.add(cls);
    if (d && cls === 'tg') { const r = $('.ring', d); r && r.classList.add('pulse'); }
  }
  function bindClicks() {
    const pick = n => {
      if (S.locked) return;
      if (S.sel) { const o = S.map.paths.get(S.sel), od = S.map.dots.get(S.sel); o && o.classList.remove('sel'); od && od.classList.remove('sel'); }
      S.sel = n; mark(n, 'sel');
      $('#pick').innerHTML = `Selected: <b>${esc(label(n))}</b>`; $('#qok').disabled = false;
    };
    S.map.paths.forEach((p, n) => { if (p.classList.contains('in')) p.onclick = () => pick(n); });
    S.map.dots.forEach((d, n) => d.onclick = () => pick(n));
  }
  function hint() {
    if (S.locked) return; const T = S.T, n = curItem();
    S.hint++;
    if (T.how === 'click') { mark(n, 'tg'); const d = S.map.dots.get(n); $('#fb').innerHTML = '<div class="fb">Look for the pulsing area.</div>'; if (!d) S.map.paths.get(n).classList.add('hintpulse'); return; }
    const word = answerText(T, n).split(' / ')[0], k = Math.min(S.hint, Math.max(1, Math.ceil(word.length / 2)));
    let shown = 0, out = '';
    for (const ch of word) { if (/\s|[-'.]/.test(ch)) out += ch; else { out += shown < k ? ch : '_'; shown++; } }
    $('#hl').innerHTML = `<span class="hint">${esc(out).replace(/_/g, '<i>_</i>')}</span><small>${word.replace(/[^\p{L}]/gu, '').length} letters</small>`;
  }
  function nudge() {
    const i = $('#qi'); i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake');
    $('#fb').innerHTML = `<div class="fb warn">That is not a ${S.T.ans === 'cap' ? 'capital' : 'country'} name we know. Check the spelling. It is not counted.</div>`;
    i.focus(); i.select();
  }
  function submitType(v) {
    if (S.locked) return;
    const r = judge(S.T, curItem(), v);
    if (S.learn && r === 'unk') { const fix = typoOf(S.T, curItem(), v); if (fix) return resolve(true, v, fix); }
    if (r === 'unk') return nudge();
    resolve(r === 'ok', v);
  }
  function resolve(ok, given, fix) {
    S.locked = true;
    const T = S.T, n = curItem();
    if (T.how === 'click' || T.show === 'map') { mark(n, 'tg'); if (!ok && S.sel) mark(S.sel, 'bad'); }
    const ans = esc(answerText(T, n));
    if (ok && fix) {
      S.ok++; const [x, y] = spellDiff(given, fix);
      $('#fb').innerHTML = `<div class="fb good typo"><b class="g">Right, with a small typo.</b><span class="sp"><small>You typed</small><span>${x}</span><small>Spelling</small><span>${y}</span></span><button class="btn" id="qnext">Got it</button></div>`;
      const b = $('#qnext'); b.onclick = () => { S.i++; drawItem(); }; b.focus();
    } else if (ok) {
      S.ok++;
      $('#fb').innerHTML = `<div class="fb good"><b class="g">Correct.</b> ${T.how === 'click' ? esc(label(n)) : ans}</div>`;
      persistPractice();
      const mine = S; setTimeout(() => { if (S === mine && S.locked && $('#qph')) { S.i++; drawItem(); } }, 650);
    } else {
      S.miss.push(n);
      $('#fb').innerHTML = `<div class="fb bad">${given ? `You said <b>${esc(given)}</b>. ` : ''}The answer is <b class="r">${T.how === 'click' ? esc(label(n)) : ans}</b>.<button class="btn" id="qnext">Got it</button></div>`;
      persistPractice();
      const b = $('#qnext'); b.onclick = () => { S.i++; drawItem(); }; b.focus();
    }
    $$('.mc').forEach(x => { x.disabled = true; if (x.dataset.n === n && !x.classList.contains('no')) x.classList.add('ok'); });
    const i = $('#qi'); if (i) i.disabled = true;
    const ok2 = $('#qok'); if (ok2) ok2.disabled = true;
  }
  function persistPractice() {
    if (S.phase !== 'practice') return;
    const st = cs(S.tid, S.cont);
    const rest = S.queue.slice(S.i + 1).concat(S.miss.filter(x => !S.queue.slice(S.i + 1).includes(x)));
    st.left = [...new Set(rest)]; st.round = S.round; save();
  }
  function endRound(stopped) {
    const T = S.T, st = cs(S.tid, S.cont);
    if (S.phase === 'test') {
      const total = S.queue.length, miss = [...new Set(S.miss)];
      st.tests = (st.tests || 0) + 1; st.last = total - miss.length + '/' + total;
      if (!miss.length) return celebrate();
      st.left = miss; st.round = 1; save();
      S.phase = 'result'; S.resultTotal = total;
      return pageResult(total, miss, stopped);
    }
    const miss = [...new Set(S.miss)];
    if (!miss.length) { st.left = []; save(); return pageCleared(); }
    S.round++; S.queue = shuf(miss); S.miss = []; S.i = 0; S.total = S.queue.length;
    st.left = miss; st.round = S.round; save();
    return pageRound(miss.length);
  }
  function chips(T, ns) {
    return `<div class="misschips">${ns.slice(0, 60).map(n => `<span class="pill">${T.show === 'flag' ? `<i class="fl">${ent(n).meta.fl}</i>` : ''}${esc(T.ans === 'cap' ? label(n) + ' · ' + answerText(T, n) : label(n))}</span>`).join('')}${ns.length > 60 ? `<span class="pill">+${ns.length - 60} more</span>` : ''}</div>`;
  }
  function pageResult(total, miss, stopped) {
    const T = S.T, got = total - miss.length;
    show(`<div class="res"><div class="eyebrow">${esc(T.name)} · ${S.cont === 'World' ? 'World' : esc(S.cont)}</div>
      <h1>${stopped ? 'Let us practise' : `${got} of ${total}`}</h1>
      <p class="lead">${stopped ? `${miss.length} to learn.` : `${miss.length} to learn. You only practise those, not all ${total}.`}</p>
      <a class="btn primary big" href="#p-${S.tid}-${slug(S.cont)}">Practise the ${miss.length}<small>Hints are free here</small></a>
      ${S.cont === 'World' ? '' : `<a class="btn" href="#l-${S.tid}-${slug(S.cont)}">${peek(S.tid, S.cont).lg ? 'Back to checking yourself' : 'Learn them five at a time'}</a>`}
      <div class="eyebrow" style="margin-top:20px">What you missed</div>${chips(T, miss)}</div>`);
  }
  function pageRound(n) {
    show(`<div class="res"><div class="eyebrow">Round ${S.round - 1} done</div><h1>${n} still tricky</h1><p class="lead">Just those ${n}, one more time.</p>
      <button class="btn primary big" id="rgo">Go again<small>${n} left</small></button></div>`);
    $('#rgo').onclick = () => pageQuiz();
  }
  function pageCleared() {
    const T = S.T;
    show(`<div class="res"><div class="eyebrow">Practice complete</div><h1>All cleared</h1><p class="lead">Now the full test again. Some you knew may have slipped. A perfect run turns this part of the shell gold.</p>
      <a class="btn primary big" href="#r-${S.tid}-${slug(S.cont)}">Retake the full test<small>${poolOf(T, S.cont).length} ${esc(T.noun)}, no hints</small></a></div>`);
  }
  function celebrate() {
    const T = S.T, c = S.cont, st = cs(S.tid, c), again = c === 'World' ? isGold(T) : !!st.done; st.done = Date.now(); st.left = []; st.round = 1;
    const world = c === 'World';
    if (world) P.gold[S.tid] = Date.now();
    save();
    const nextC = activeConts(T).find(x => !contDone(T, x));
    const body = world
      ? `${turtleSays('<b>You did it!</b> The whole world, and every part of me is gold.')}<h1>Golden shell</h1><p class="lead">You earned the <b>${esc(T.badge)}</b> badge. Every one of ${poolOf(T, 'World').length} ${esc(T.noun)}, perfect.</p>`
      : `${turtleSays(`<b>Congratulations!</b> You know ${poolOf(T, c).length === 1 ? 'the only' : 'all'} ${countTxt(T, c).replace(/^1 /, '')} in ${esc(c)}.`)}<h1>${again ? 'Perfect again' : `${esc(c)} is gold`}</h1><p class="lead">A perfect run. That part of your ${esc(T.name)} shell ${again ? 'is already' : 'just turned'} gold.</p>`;
    const ntp = world ? LIVE.find(x => !isGold(x)) : null;
    const nextBtn = world ? (ntp ? `<a class="btn primary big" href="#t-${ntp.id}">Next dive: ${esc(ntp.name)}<small>Step ${stepNo(ntp)} of ${LIVE.length}</small></a>` : `<a class="btn primary big" href="#home">Back to the dive<small>Every shell is golden</small></a>`) : nextC ? `<a class="btn primary big" href="${testHref(S.tid, nextC)}">Next: ${esc(nextC)}<small>${countTxt(T, nextC)}</small></a>` : `<a class="btn primary big" href="${testHref(S.tid, 'World')}">Take the world test<small>Go for the golden shell</small></a>`;
    show(`<div class="res cele ${world ? 'goldcele' : ''}"><div class="tshell">${shellSVG(T, world ? 260 : 220, {pop: world || again ? null : c})}</div>${body}${nextBtn}<a class="btn" href="#t-${S.tid}">Back to ${esc(T.name)}</a></div>`);
    bigCheer();
    S = null;
  }


  /* =====================================================================
     LEARN FIRST: groups of five. Meet them, answer four-choice questions on just those five,
     then the next five. Only then the typed test. "Show me the answer" is a lesson, not a fail.
     ===================================================================== */
  const areaOf = n => { try { return d3.geoArea(geomOf(n)); } catch (e) { return 0; } };
  /* The order places are taught in: a walk across the map, neighbour to neighbour, so each five sit together.
     Europe and Asia west to east, Africa south to north, the Americas north to south, Oceania west to east.
     Every topic uses the same walk. A place missing here is added at the end, alphabetically. */
  const WALK = {
    Europe: "Iceland|Ireland|United Kingdom|Portugal|Spain|Andorra|France|Monaco|Belgium|Luxembourg|Netherlands|Germany|Switzerland|Liechtenstein|Austria|Denmark|Norway|Sweden|Finland|Estonia|Italy|San Marino|Vatican|Malta|Slovenia|Czechia|Poland|Slovakia|Hungary|Croatia|Bosnia and Herz.|Montenegro|Albania|Kosovo|Serbia|Macedonia|Greece|Cyprus|Bulgaria|Romania|Moldova|Ukraine|Belarus|Lithuania|Latvia|Russia|Guernsey|Jersey|Isle of Man|Faeroe Is.|Åland",
    Asia: "Turkey|Georgia|Armenia|Azerbaijan|Syria|Lebanon|Israel|Palestine|Jordan|Iraq|Kuwait|Saudi Arabia|Yemen|Oman|United Arab Emirates|Qatar|Bahrain|Iran|Turkmenistan|Uzbekistan|Kazakhstan|Kyrgyzstan|Tajikistan|Afghanistan|Pakistan|India|Nepal|Bhutan|Bangladesh|Sri Lanka|Maldives|Myanmar|Thailand|Laos|Cambodia|Vietnam|Malaysia|Singapore|Brunei|Indonesia|Timor-Leste|Philippines|Taiwan|China|Mongolia|North Korea|South Korea|Japan",
    Africa: "South Africa|Lesotho|eSwatini|Namibia|Botswana|Zimbabwe|Zambia|Malawi|Mozambique|Madagascar|Mauritius|Comoros|Seychelles|Tanzania|Kenya|Uganda|Rwanda|Burundi|Dem. Rep. Congo|Angola|Congo|Gabon|São Tomé and Principe|Eq. Guinea|Cameroon|Central African Rep.|S. Sudan|Ethiopia|Somalia|Djibouti|Nigeria|Benin|Togo|Ghana|Côte d'Ivoire|Liberia|Sierra Leone|Guinea|Guinea-Bissau|Senegal|Gambia|Cabo Verde|Mauritania|Mali|Burkina Faso|Niger|Chad|Sudan|Eritrea|Egypt|Libya|Tunisia|Algeria|Morocco|W. Sahara|Saint Helena|Br. Indian Ocean Ter.",
    'North America': "Canada|United States of America|Mexico|Guatemala|Belize|El Salvador|Honduras|Nicaragua|Costa Rica|Panama|Bahamas|Cuba|Jamaica|Haiti|Dominican Rep.|St. Kitts and Nevis|Antigua and Barb.|Dominica|Saint Lucia|Barbados|St. Vin. and Gren.|Grenada|Trinidad and Tobago|Greenland|St. Pierre and Miquelon|Bermuda|Turks and Caicos Is.|Cayman Is.|Puerto Rico|U.S. Virgin Is.|British Virgin Is.|Anguilla|St-Barthélemy|Montserrat|Curaçao|Aruba",
    'South America': "Colombia|Venezuela|Guyana|Suriname|Brazil|Ecuador|Peru|Bolivia|Paraguay|Chile|Argentina|Uruguay|Falkland Is.",
    Oceania: "Palau|Micronesia|Papua New Guinea|Australia|New Zealand|Solomon Is.|Vanuatu|Fiji|Tonga|Samoa|Nauru|Marshall Is.|Kiribati|Guam|N. Mariana Is.|New Caledonia|Norfolk Island|Wallis and Futuna Is.|American Samoa|Niue|Cook Is.|Fr. Polynesia|Pitcairn Is."
  };
  const STEP = {}; Object.values(WALK).forEach(w => w.split('|').forEach((n, i) => { STEP[n] = i; }));
  const byWalk = (a, b) => (STEP[a] ?? 999) - (STEP[b] ?? 999) || a.localeCompare(b);
  const byArea = (a, b) => areaOf(b) - areaOf(a);
  function makeGroups(items, by) {
    const sorted = items.slice().sort(by || byWalk), g = [];
    for (let i = 0; i < sorted.length; i += 5) g.push(sorted.slice(i, i + 5));
    if (g.length > 1 && g[g.length - 1].length < 3) { const l = g.pop(); g[g.length - 1].push(...l); }
    return g;
  }
  /* someone halfway through a section when the order changed keeps the groups they already learned (largest first) */
  function groupsFor(items, st) {
    if (!st.lg) st.lb = 0; else if (st.lb === undefined) st.lb = st.lg;
    if (!st.lb) return makeGroups(items);
    const kept = makeGroups(items, byArea).slice(0, st.lb), seen = new Set(kept.flat());
    return kept.concat(makeGroups(items.filter(n => !seen.has(n))));
  }
  function startLearn(tid, cont) {
    const T = TOP[tid], items = poolOf(T, cont), st = cs(tid, cont), groups = groupsFor(items, st);
    const gi = st.lg ? Math.min(st.lg, groups.length) - 1 : 0;
    if (!P.intro) P.intro = 1;
    S = {learn: true, tid, T, cont, items, groups, gi, mi: 0, phase: 'learn', queue: [], i: 0, miss: [], ok: 0, round: 1, hint: 0, locked: false, sel: null, map: null, total: items.length, hub: !!st.lg, aced: {}};
    P.last = {tid, cont}; save();
  }
  function mcOptions(n) {
    const T = S.T, key = x => answerText(T, x), pool = metSoFar().filter(x => x !== n && key(x) !== key(n)); /* wrong choices are only ever places already met */
    const near = shuf([...(ent(n).neighbours || [])].filter(x => pool.includes(x))), rest = shuf(pool.filter(x => !near.includes(x)));
    const out = [n]; for (const x of near.concat(rest)) { if (out.length >= 4) break; if (!out.some(o => key(o) === key(x))) out.push(x); }
    return shuf(out);
  }
  function meetStage(n) {
    const T = S.T, e = ent(n), needMap = T.show === 'map' || T.how === 'click';
    let html = '';
    if (T.show === 'flag') html = `<div class="flagquiz" role="img" aria-label="A flag"><div class="flagbig">${e.meta.fl}</div></div>`;
    else if (T.show === 'outline') html = `<div class="outbox">${outlineSVG(n)}</div>`;
    else if (T.show === 'name') html = `<div class="nameprompt"><span class="fl">${e.meta.fl}</span><span>${esc(label(n))}</span></div>`;
    if (needMap) html += '<div class="qmap big" id="mapbox" style="width:100%"></div>';
    return {html, needMap};
  }
  function pageMeet() {
    const T = S.T, g = S.groups[S.gi], n = g[S.mi], e = ent(n), last = S.mi === g.length - 1;
    show(`<div class="qwrap lrn">
      <div class="qhead"><a class="crumb" href="#t-${S.tid}">← ${esc(T.name)}</a><span class="pill"><b>${esc(S.cont)}</b></span><span class="pill">Group ${S.gi + 1} of ${S.groups.length}</span><span class="eyebrow">Meet ${S.mi + 1} of ${g.length}</span></div>
      <div class="bar"><i style="width:${(S.gi + S.mi / g.length * .5) / S.groups.length * 100}%"></i></div>
      <div class="q">${T.id === 'capitals' ? 'Meet the capital' : T.show === 'flag' ? 'Meet this flag' : 'Meet this country'}</div>
      <div class="qstage" id="mstage"></div><div id="mans"></div>
      <div class="qtools"><button id="lskip">Skip to the test</button></div></div>`);
    const st = meetStage(n); $('#mstage').innerHTML = st.html;
    if (st.needMap) {
      if (!S.map) S.map = buildMap(S.cont, {names: S.items, click: false});
      $('#mapbox').appendChild(S.map.node); S.map.node.classList.remove('clk');
      $$('.ld.tg,.ld.sel,.ld.bad,.dt.tg,.dt.sel,.dt.bad', S.map.node).forEach(x => x.setAttribute('class', x.getAttribute('class').replace(/ ?(tg|sel|bad)\b/g, '')));
      mark(n, 'tg');
    }
    const nb = [...(e.neighbours || [])].map(label), bord = T.pool === 'inc' && T.id !== 'flags' && T.id !== 'outlines' && T.id !== 'capitals' ? (nb.length ? `Borders ${nb.slice(0, 6).map(esc).join(', ')}${nb.length > 6 ? ' and ' + (nb.length - 6) + ' more' : ''}` : 'An island, no land borders') : '';
    $('#mans').innerHTML = `<div class="meet"><b>${T.ans === 'cap' ? esc(answerText(T, n)) : esc(label(n))}</b><small>${T.ans === 'cap' ? `Capital of ${esc(label(n))}` : T.show === 'flag' ? 'Flag of ' + esc(label(n)) : ''}${bord ? (T.show === 'flag' || T.ans === 'cap' ? ' · ' : '') + bord : ''}</small></div>
      <button class="btn primary big" id="lnx">${last ? 'Continue' : 'Next'}<small>${last ? `You have met ${g.length === 1 ? 'this one' : 'all ' + g.length}` : `${g.length - S.mi - 1} more to meet`}</small></button>`;
    $('#lnx').onclick = () => { if (!last) { S.mi++; pageMeet(); } else { const st2 = cs(S.tid, S.cont); st2.lg = Math.max(st2.lg || 0, S.gi + 1); save(); pageHub(); } };
    $('#lskip').onclick = () => { cs(S.tid, S.cont).known = 1; save(); skipNow = S.tid + '-' + slug(S.cont); location.hash = '#r-' + S.tid + '-' + slug(S.cont); };
    const b = $('#lnx'); b && b.focus({preventScroll: true});
  }
  /* After each five: meet new ones, or check yourself as often as you like, on just these or on everyone met so far. */
  const metSoFar = () => S.groups.slice(0, S.gi + 1).flat();
  const turtleSays = txt => `<div class="tsay"><div class="tsm" aria-hidden="true">${NB.MASCOT || '🐢'}</div><p>${txt}</p></div>`;
  function startCheck(scope, mode, list) {
    const items = list || (scope === 'all' ? metSoFar() : S.groups[S.gi]);
    Object.assign(S, {scope, mode, queue: shuf(items), i: 0, miss: [], ok: 0, round: 1, qname: scope === 'miss' ? 'The tricky ones' : scope === 'all' && S.gi ? `All ${items.length}${S.groups[S.gi + 1] ? ' so far' : ''}` : `These ${items.length}`});
    pageQuiz();
  }
  function learnAfterCheck() {
    const miss = [...new Set(S.miss)], total = S.queue.length, everyone = S.scope === 'all' && S.gi === S.groups.length - 1;
    if (!miss.length) {
      S.aced[S.scope + S.gi + S.mode] = 1;
      if (everyone) return S.T.how === 'click' ? celebrate() : earnPart(S.mode === 'mc' ? 1 : 2);
      NB.fx && NB.fx.burst('ok');
    }
    pageHub({total, miss});
  }
  function pageHub(res) {
    const T = S.T, g = S.groups[S.gi], met = metSoFar(), G = S.groups.length, all = S.items.length, next = S.groups[S.gi + 1], n = met.length, hi = hiOf(T, S.cont), click = T.how === 'click';
    const ways = click ? [['tap', 'Find on the map', '']] : [['mc', 'Multiple choice', n < 4 ? `Pick from ${n}` : 'Pick from four'], ['type', 'Type it', 'Small typos are fine']].slice(n < 2 ? 1 : 0), left = (peek(S.tid, S.cont).left || []).length, tierOf = m => m === 'mc' ? 1 : m === 'type' ? 2 : 3;
    const row = (scope, title) => `<div class="chkrow"><b>${title}</b><div>${ways.map(w => `<button type="button" class="chk ${S.aced[scope + S.gi + w[0]] ? 'ok' : ''}" data-s="${scope}" data-m="${w[0]}"><span>${w[1]}${S.aced[scope + S.gi + w[0]] ? ' ✓' : ''}</span>${!next && scope === 'all' ? `<small>${hi >= tierOf(w[0]) ? `${TN[tierOf(w[0])]} earned` : `Turns the shell ${TN[tierOf(w[0])].toLowerCase()}`}</small>` : w[2] ? `<small>${w[2]}</small>` : ''}</button>`).join('')}</div></div>`;
    const perfect = res && !res.miss.length, bad = res && res.miss.length;
    const head = perfect ? turtleSays(`<b>${res.total === 1 ? 'Correct!' : `All ${res.total} correct!`}</b> ${S.scope === 'miss' ? 'You fixed the tricky ones.' : 'Lovely work.'}`)
      : bad ? `<h1>${res.total - res.miss.length} of ${res.total}</h1><p class="lead">${res.miss.length === 1 ? 'One is' : res.miss.length + ' are'} still tricky. Try again as often as you like.</p>${chips(T, res.miss)}<button class="btn primary big" id="hmiss">Try ${res.miss.length === 1 ? 'that one' : 'those ' + res.miss.length} again</button>`
      : `<h1>${next ? `${n} of ${all} met` : all === 1 ? 'You have met it' : `You have met all ${all}`}</h1>${chips(T, g)}`;
    const meet = next ? `<button class="btn ${bad ? '' : 'primary'} big" id="lgn">Meet ${next.length} new ${next.length === 1 ? 'one' : 'ones'}<small>Group ${S.gi + 2} of ${G}</small></button>` : '';
    show(`<div class="res hub"><div class="eyebrow">${esc(T.name)} · ${esc(S.cont)}</div>${head}
      <div class="bar hubbar" role="img" aria-label="${n} of ${all} met"><i style="width:${n / all * 100}%"></i></div>
      ${meet}
      <h3 class="sh">${next ? 'Or check yourself' : 'Check yourself'}</h3>
      ${S.gi ? row('these', g.length === 1 ? 'Just this one' : `Just these ${g.length}`) : ''}${row('all', !S.gi ? (n === 1 ? 'This one' : `These ${n}`) : next ? `All ${n} so far` : `All ${n}`)}
      ${next || click ? '' : `<a class="btn ${hi >= 2 && !bad ? 'primary' : ''} big" href="#r-${S.tid}-${slug(S.cont)}">${hi === 3 ? 'Retake' : 'Take'} the gold test<small>${all === 1 ? 'Exact' : `All ${all}, exact`} spelling, no hints</small></a>`}${left && !next ? `<a class="btn big" href="#p-${S.tid}-${slug(S.cont)}">Practise the ${left} you missed in the gold test<small>Hints are free here</small></a>` : ''}
      <div class="hublinks"><button type="button" id="hagain">See ${g.length === 1 ? 'it' : 'these ' + g.length} again</button><a href="#t-${S.tid}">Take a break</a></div></div>`);
    S.hub = true;
    $$('.chk', app).forEach(b => b.onclick = () => startCheck(b.dataset.s, b.dataset.m));
    const on = (id, f) => { const b = $(id, app); if (b) b.onclick = f; };
    on('#lgn', () => { S.gi++; S.mi = 0; pageMeet(); });
    on('#hagain', () => { S.mi = 0; pageMeet(); });
    on('#hmiss', () => startCheck('miss', S.mode, res.miss));
    const f = $('#hmiss', app) || $('#lgn', app); if (f) f.focus({preventScroll: true});
  }
  /* a big cheer: shells, stars and little turtles raining down */
  function bigCheer() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = D.createElement('div'); box.className = 'cheer'; box.setAttribute('aria-hidden', 'true');
    const col = ['#3dffa0', '#ffc83d', '#ff7ab6', '#5ad1ff', '#b89bff'];
    for (let i = 0; i < 90; i++) { const e = D.createElement('i'), t = i % 9 === 0; if (t) e.textContent = ['🐢', '🐚', '⭐'][(i / 9) % 3]; else e.style.background = col[i % 5]; e.className = t ? 'em' : ''; e.style.cssText += `;left:${Math.random() * 100}%;--x:${(Math.random() - .5) * 160}px;--r:${Math.random() * 900 - 450}deg;animation-delay:${(Math.random() * 1.2).toFixed(2)}s;animation-duration:${(2.2 + Math.random() * 1.6).toFixed(2)}s`; box.appendChild(e); }
    D.body.appendChild(box); setTimeout(() => box.remove(), 5400);
  }
  /* everyone in the continent, all correct: the turtle greets you and that part of the shell changes colour */
  function earnPart(tier) {
    const T = S.T, c = S.cont, st = cs(S.tid, c), was = hiOf(T, c), N = S.items.length, name = TN[tier].toLowerCase();
    st[tier === 1 ? 'b' : 'v'] = {done: Date.now()}; save();
    const now = hiOf(T, c), up = now > was, nc = activeConts(T).find(x => x !== c && !hiOf(T, x));
    show(`<div class="res cele"><div class="tshell">${shellSVG(T, 220, {pop: up ? c : null})}</div>
      ${turtleSays(`<b>Congratulations!</b> You ${tier === 1 ? 'picked' : 'typed'} ${N === 1 ? 'the only' : 'all'} ${countTxt(T, c).replace(/^1 /, '')} in ${esc(c)} correctly.`)}
      <h1>${up ? `${esc(c)} is ${name}` : 'Perfect again'}</h1><p class="lead">${up ? `That part of your shell just turned ${name}.` : `That part of your shell is already ${TN[now].toLowerCase()}.`} ${now === 3 ? '' : tier === 1 ? 'Type them all to turn it silver.' : 'Pass the full test with exact spelling to turn it gold.'}</p>
      ${now === 3 ? '' : tier === 1 && now < 2 ? `<button class="btn primary big" id="ego">Go for silver<small>Type all ${N}, small typos are fine</small></button>` : `<a class="btn primary big" href="#r-${S.tid}-${slug(c)}">Go for gold<small>All ${N}, exact spelling, no hints</small></a>`}
      ${nc ? `<a class="btn" href="${testHref(S.tid, nc)}">Next: ${esc(nc)}</a> ` : ''}<a class="btn" href="#t-${S.tid}">Back to ${esc(T.name)}</a></div>`);
    bigCheer();
    const e = $('#ego', app); if (e) e.onclick = () => startCheck('all', 'type');
  }

  /* =====================================================================
     THE DIVE is the home screen. The level map (a picture per level) is an extra section on it,
     and each level has its own page.
     Dive (home) / Atlas / You. Topics open in a bottom sheet. Tests hide the chrome.
     ===================================================================== */
  /* Teach first. A section counts as taught only when every group has been met, it was already passed,
     or the learner chose "Skip to the test" and finished that test. Old test attempts or one group are not enough. */
  let skipNow = '';
  const groupCount = (tid, c) => groupsFor(poolOf(TOP[tid], c), Object.assign({}, peek(tid, c))).length;
  const needsLearn = (tid, c) => { const s = peek(tid, c); return c !== 'World' && poolOf(TOP[tid], c).length > 0 && !s.done && !(s.known && s.tests) && (s.lg || 0) < groupCount(tid, c); };
  const learnTxt = (tid, c) => { const g = peek(tid, c).lg || 0; return g ? `Learning, ${g} of ${groupCount(tid, c)} groups met` : 'Learn them first'; };
  /* once anyone has been met, a continent opens on its check page, which also leads to the gold test */
  function testHref(tid, c) { return (needsLearn(tid, c) || (c !== 'World' && peek(tid, c).lg) ? '#l-' : P.intro ? '#r-' : '#q-') + tid + '-' + slug(c); }
  const isFirst = () => !Object.keys(P.t).length && !Object.keys(P.gold).length;

  /* the one best thing to do next */
  function nextAction() {
    const r = resumeInfo();
    if (r) return {href: r.href, label: 'Continue: ' + r.text, sub: r.sub, T: r.T, cont: true};
    const nt = nextTopic(); if (!nt) return null;
    const c = activeConts(nt).find(x => !contDone(nt, x));
    if (!c) return {href: `#r-${nt.id}-world`, label: nt.name + ': the world test', sub: 'Go for the golden shell', T: nt};
    const first = isFirst();
    return {href: testHref(nt.id, c), label: (first ? 'Start with ' : 'Next: ') + nt.name, sub: `${c} · ${countTxt(nt, c)}`, T: nt, first};
  }

  /* ---------- the journey ---------- */
  const ZC = [
    [['DIVER', 3, 16, 24, .12, 0], ['BFISH', 66, 40, 9, .1, 0], ['BFISH', 77, 47, 7, .09, 0], ['SEAWEED', 91, 66, 7, .09, 0]],
    [['CORAL', 1, 66, 15, .09, 0], ['CORAL', 86, 74, 13, .08, 1], ['SHARK', 48, 30, 34, .08, 0]],
    [['JELLY', 80, 12, 13, .1, 0], ['JELLY', 6, 58, 9, .08, 0]],
    [['ANGLER', 4, 24, 28, .1, 0], ['JELLY', 84, 56, 8, .07, 0]],
    [['WRECK', 3, 16, 42, .13, 0], ['CHEST', 72, 34, 22, .2, 0]]
  ];
  /* ---------- the level map: one picture per level, then the topics inside it ---------- */
  const ART = window.LEVEL_ART || {sea: [], hero: [], topic: {}};
  const levelSum = L => { const live = liveOf(L); return {live, all: TOPICS.filter(t => t.lvl === L.id), done: live.reduce((x, T) => x + nDone(T), 0), tot: live.reduce((x, T) => x + activeConts(T).length, 0), gold: live.length > 0 && live.every(isGold)}; };
  const levelTxt = v => v.gold ? 'All golden ★' : v.done ? `${v.done} of ${v.tot} parts gold` : v.live.some(T => partsTxt(T) !== 'Not started') ? 'Started' : 'Not started';
  const startedT = T => Object.keys(P.t[T.id] || {}).some(c => peek(T.id, c).left || peek(T.id, c).lg || peek(T.id, c).done);
  function levelTile(L, here) {
    const v = levelSum(L), n = v.all.length;
    return `<a class="lm-t ${L.id === here ? 'here' : ''}" href="#lv-${L.id}" style="--sea:${ART.sea[L.id] || '#0d2a4a'}"><span class="lm-p">${ART.hero[L.id] || ''}</span><span class="lm-x"><b>${esc(L.name)}</b><span>${esc(L.line)}</span><small>${n} ${n === 1 ? 'topic' : 'topics'}${levelTxt(v) !== 'Not started' ? ' · ' + levelTxt(v) : ''}</small></span></a>`;
  }
  function topicCard(T, nt, first) {
    const pic = tag => `<span class="tc-p">${ART.topic[T.id] || ''}${tag}</span>`;
    if (T.soon) return `<div class="tc soon">${pic('')}<span class="tc-b"><b>${esc(T.name)}</b><small>${esc(T.blurb)}</small><em>Coming soon</em></span></div>`;
    const n = nDone(T), tot = activeConts(T).length, gold = isGold(T);
    const st = gold ? `★ ${esc(T.badge)}` : partsTxt(T);
    return `<a class="tc ${gold ? 'gold' : ''}" href="#t-${T.id}" data-tid="${T.id}">${pic(T === nt ? `<i class="tc-tag">${first ? 'Start here' : 'Next up'}</i>` : '')}<span class="tc-b"><b>${esc(T.name)}</b><small>${esc(T.blurb)}</small><span class="tc-m"><span class="lm-bar"><i style="width:${gold ? 100 : n / tot * 100}%"></i></span><em>${st}</em></span></span></a>`;
  }
  const pillHTML = (act, cls) => `<a class="dv-pill ${cls}" href="${act.href}"><span class="dv-play" aria-hidden="true">▶</span><span class="dv-pt"><b>${esc(act.label)}</b><small>${esc(act.sub)}</small></span><span aria-hidden="true">→</span></a>`;
  function nodeHTML(T, i, nt, first) {
    const n = nDone(T), tot = activeConts(T).length, gold = isGold(T), isNext = T === nt;
    const started = Object.keys(P.t[T.id] || {}).some(c => peek(T.id, c).left || peek(T.id, c).lg || peek(T.id, c).done);
    const stat = gold ? `★ ${esc(T.badge)}` : partsTxt(T);
    const tag = gold ? '' : isNext ? `<span class="dv-tag">${first ? 'Start here' : 'Next'}</span>` : '';
    return `<a class="dv-n ${i % 2 ? 'r' : 'l'} ${gold ? 'gold' : ''} ${isNext ? 'next' : ''}" href="#t-${T.id}" data-tid="${T.id}" aria-label="Step ${stepNo(T)} of ${LIVE.length}: ${esc(T.name)}. ${stat}${isNext ? '. ' + (first ? 'Start here' : 'Next up') : ''}"><span class="dv-shell">${shellSVG(T, 64)}</span><span class="dv-lab"><em>Step ${stepNo(T)}</em><b>${esc(T.name)}</b><small>${stat}</small>${tag}</span></a>`;
  }
  function zonesHTML(nt, first) {
    let idx = 0;
    return LEVELS.concat({id: -1, name: 'Coming next'}).map((L, k) => {
      const live = liveOf(L), crit = ZC[k].map(([nm, x, y, w, o, fl]) => `<div class="crit" style="left:${x}%;top:${y}%;width:${w}%;opacity:${o}${fl ? ';transform:scaleX(-1)' : ''}">${SVGS[nm]}</div>`).join('');
      const head = `<div class="dv-zh"><span class="dv-d">${ZONES[k][1]}</span><div><b>${L.name}</b><small>${ZONES[k][0]}</small></div>${dotsHTML(k + 1)}</div>`;
      if (!live.length) {
        const soon = TOPICS.filter(t => t.soon).map(t => esc(t.name)).join(', ');
        return `<section class="dv-zone dv-floor" data-z="${k}" data-d="${ZONES[k][1]}" data-n="${ZONES[k][0]}">${head}${crit}<div class="dv-chest"><b>More dives are on the way</b><small>${soon}</small></div></section>`;
      }
      return `<section class="dv-zone" data-z="${k}" data-d="${ZONES[k][1]}" data-n="${ZONES[k][0]}">${head}${crit}<div class="dv-nodes">${live.map(T => nodeHTML(T, idx++, nt, first)).join('')}</div></section>`;
    }).join('');
  }
  function pageDive(a) {
    app = a; document.title = 'Your dive: Turtlas';
    const nt = nextTopic(), act = nextAction(), first = isFirst(), gcount = LIVE.filter(isGold).length;
    const head = first
      ? ['Welcome', 'Start your dive', `${LIVE.length} short dives, from easy to expert. Begin with Countries. Everything is open and free.`]
      : nt ? [`Step ${stepNo(nt)} of ${LIVE.length}`, 'Keep diving', `${gcount} of ${LIVE.length} shells golden. Next up: ${nt.name}.`]
        : ['Every dive complete', 'All shells golden ★', 'Retake any dive to stay sharp, or look things up in the Atlas.'];
    const w = show(`<section class="hero dv-hero">
        <div><div class="mascot">${NB.MASCOT || ''}</div><div class="banner">World’s best digital atlas</div><h1>Learn the world, <em>visually</em>.</h1>
          <p class="lead">Outlines, borders, capitals and more. Each one is a short game you can play in minutes, with progress that tells you what to practise next.</p>
          <div class="cta"><a class="btn primary" href="#lmMain" id="dvGo">Choose your level ↓</a><a class="btn" href="#atlas">Browse the atlas</a></div></div>
        <div class="hero-map" id="dvMap" role="img" aria-label="Animated map showing a country and its neighbours"><div class="hero-cap" id="dvCap"> </div></div></section>
      <section class="lm-home" id="lmMain"><h2>Choose your level</h2><div class="lm-grid">${LEVELS.map(L => levelTile(L, hereLevel())).join('')}</div></section>
      <div class="dv-main" id="dvMain"><div class="dv-hud" id="dvHud" aria-hidden="true"><span>0 m · ${ZONES[0][0]}</span></div>
      <header class="dv-intro"><div class="eyebrow">${head[0]}</div><h1>${head[1]}</h1><p>${head[2]}</p>${stepBar()}
        ${act ? pillHTML(act, 'dv-pdesk') : '<a class="dv-pill dv-pdesk" href="#atlas"><span class="dv-play" aria-hidden="true">🗺</span><span class="dv-pt"><b>Open the Atlas</b></span><span aria-hidden="true">→</span></a>'}
        <a class="dv-atlas" href="#atlas">🗺️ <span>Prefer to look things up first? <u>Open the Atlas</u></span></a></header>
      <div class="dv-body" id="dvBody"><svg class="dv-path" id="dvPath" aria-hidden="true"></svg>${zonesHTML(nt, first)}</div>
      ${act ? pillHTML(act, '') : ''}</div>`, 'dive');
    const go = $('#dvGo', w); if (go) go.addEventListener('click', e => { e.preventDefault(); $('#lmMain', w).scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); });

    /* the animated header: a country zooms in and its neighbours light up one by one */
    const hmTimers = []; let hmv = null;
    (function heroMap() {
      const mapEl = $('#dvMap', w), cap = $('#dvCap', w); if (!mapEl || !NB.MapView) return;
      const AVOID = new Set(['Israel', 'Palestine', 'India', 'Pakistan', 'China', 'Morocco', 'Serbia', 'Kosovo', 'Cyprus', 'Ukraine', 'Russia', 'Georgia', 'Armenia', 'Azerbaijan', 'Moldova', 'Somalia', 'Sudan', 'South Sudan', 'Venezuela', 'Guyana', 'Belize', 'Guatemala', 'Western Sahara']);
      const demo = NB.pool.filter(e => e.neighbours.size >= 3 && e.neighbours.size <= 7 && !AVOID.has(e.name) && ![...e.neighbours].some(n => n === 'Israel' || n === 'Palestine'));
      if (!demo.length) { mapEl.remove(); return; }
      hmv = new NB.MapView(mapEl, {pad: {t: 40, b: 46, x: 30}});
      const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      function cycle() {
        if (!hmv) return;
        const t = demo[NB.rand(demo.length)], ns = NB.shuffle([...t.neighbours]); let i = 0; const rev = [];
        cap.textContent = NB.disp(t.name) + ' · ' + ns.length + ' neighbours';
        hmv.set({target: t.name, mode: 'zoom', rev: [], showName: true}, {intro: true});
        if (still) { hmv.set({target: t.name, mode: 'zoom', rev: ns.map((n, k) => ({n, color: NB.COLORS[k % NB.COLORS.length]})), showName: true}); return; }
        const iv = setInterval(() => {
          if (!hmv) { clearInterval(iv); return; }
          if (i < ns.length) { rev.push({n: ns[i], color: NB.COLORS[i % NB.COLORS.length]}); hmv.set({target: t.name, mode: 'zoom', rev: rev.slice(), showName: true}); hmv.pulse(ns[i]); i++; }
          else { clearInterval(iv); hmTimers.push(setTimeout(cycle, 2400)); }
        }, 1200);
        hmTimers.push(iv);
      }
      requestAnimationFrame(cycle);
    })();

    /* connector: a dotted line that flows from shell to shell */
    const body = $('#dvBody', w), svg = $('#dvPath', w);
    function drawPath() {
      const br = body.getBoundingClientRect(), pts = $$('.dv-shell', w).map(s => { const r = s.getBoundingClientRect(); return [r.left - br.left + r.width / 2, r.top - br.top + r.height / 2]; });
      const ch = $('.dv-chest', w); if (ch) { const r = ch.getBoundingClientRect(); pts.push([r.left - br.left + r.width / 2, r.top - br.top + 6]); }
      if (pts.length < 2) return;
      svg.setAttribute('viewBox', `0 0 ${br.width} ${br.height}`); svg.setAttribute('width', br.width); svg.setAttribute('height', br.height);
      let d = `M${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) { const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], m = (y2 - y1) * .55; d += `C${x1} ${y1 + m} ${x2} ${y2 - m} ${x2} ${y2}`; }
      svg.innerHTML = `<path d="${d}" fill="none" stroke="rgba(150,200,240,.3)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 11"/>`;
    }
    drawPath(); requestAnimationFrame(drawPath);
    let ro = null; if (window.ResizeObserver) { ro = new ResizeObserver(() => drawPath()); ro.observe(body); }
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(drawPath);

    /* depth readout follows the scroll */
    const hud = $('#dvHud span', w), zones = $$('.dv-zone', w); let tick = false, lastZ = -1;
    const hudBox = $('#dvHud', w);
    const upd = () => { tick = false; const top = app.getBoundingClientRect().top; hudBox.classList.toggle('on', $('#dvMain', w).getBoundingClientRect().top - top < -80 && !$$('.dv-zh', w).some(z => { const t = z.getBoundingClientRect().top - top; return t > -28 && t < 62; })); const mid = app.getBoundingClientRect().top + app.clientHeight * .4; let z = zones[0]; zones.forEach(el => { if (el.getBoundingClientRect().top <= mid) z = el; }); const k = +z.dataset.z; if (k !== lastZ) { lastZ = k; hud.textContent = `${z.dataset.d} · ${z.dataset.n}`; } };
    const onScroll = () => { if (!tick) { tick = true; requestAnimationFrame(upd); } };
    app.addEventListener('scroll', onScroll, {passive: true}); upd();

    /* nodes open the topic sheet in place (no page change, so your place is kept) */
    $$('.dv-n', w).forEach(n => n.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); openSheet(n.dataset.tid, n); }));

    const hs = history.state && history.state.sheet;
    if (hs && TOP[hs] && !TOP[hs].soon) openSheet(hs, $(`.dv-n[data-tid="${hs}"]`, w), 'restore');
    return () => { app.removeEventListener('scroll', onScroll); if (ro) ro.disconnect(); hmTimers.forEach(t => { clearInterval(t); clearTimeout(t); }); if (hmv) { hmv.destroy(); hmv = null; } closeSheet(true); };
  }

  /* ---------- one level: its topics as picture cards. #t-<topic> opens the topic sheet over its level ---------- */
  function pageLevelMap(a, n, openTid) {
    const L = LEVELS[n]; if (!L) return go('#home');
    app = a; document.title = L.name + ': Turtlas';
    const v = levelSum(L), nt = nextTopic(), first = isFirst(), act = nextAction();
    const w = show(`<a class="lm-back" href="#home"><span aria-hidden="true">‹</span>All levels</a>
      <div class="lm-top"><h1>${esc(L.name)}</h1>${act ? pillHTML(act, 'dv-pdesk') : ''}</div>
      <div class="lm-sum"><span>${esc(L.line)}</span><b class="${v.done ? 'on' : ''}">${levelTxt(v)}</b></div><div class="lm-bar"><i style="width:${v.tot ? v.done / v.tot * 100 : 0}%"></i></div>
      <div class="tc-grid n${v.all.length}">${v.all.map(T => topicCard(T, nt, first)).join('')}</div>
      ${act ? pillHTML(act, '') : ''}`, 'dive lm');
    $$('.tc[data-tid]', w).forEach(c => c.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); openSheet(c.dataset.tid, c); }));
    const card = id => $(`.tc[data-tid="${id}"]`, w), hs = history.state && history.state.sheet;
    if (openTid) openSheet(openTid, card(openTid), 'replace'); else if (hs && TOP[hs] && !TOP[hs].soon && TOP[hs].lvl === n) openSheet(hs, card(hs), 'restore');
    return () => closeSheet(true);
  }

  /* ---------- the topic sheet ---------- */
  let SH = null;
  const levelHash = tid => /^#lv-/.test(location.hash) || /^#t-/.test(location.hash) ? '#lv-' + TOP[tid].lvl : '#home';
  function contRowsHTML(T) {
    const tid = T.id, conts = activeConts(T), nextC = conts.find(c => !contDone(T, c)), anyStarted = conts.some(c => peek(tid, c).left || peek(tid, c).done);
    return REGS.map(c => {
      if (!conts.includes(c)) return `<div class="cc cr none"><span class="hx"></span><div><b>${c}</b><small>No ${T.noun} here</small></div></div>`;
      const st = statusOf(T, c), isNext = c === nextC;
      const cta = st.k === 'done' ? (peek(tid, c).lg ? 'Practise' : 'Retake') : st.k === 'prog' ? 'Continue' : isNext ? (anyStarted ? 'Next' : 'Start here') : 'Start';
      const href = !peek(tid, c).lg && !needsLearn(tid, c) && (peek(tid, c).left || []).length ? `#p-${tid}-${slug(c)}` : testHref(tid, c);
      return `<a class="cc cr ${st.k} ${isNext ? 'next' : ''}" href="${href}"><span class="hx">${st.k === 'done' ? '✓' : ''}</span><div><b>${c}</b><small>${countTxt(T, c)} · ${st.t}</small></div><span class="go">${cta} →</span></a>`;
    }).join('');
  }
  function worldRowHTML(T) {
    const tid = T.id, ready = allDone(T), gold = isGold(T), ws = peek(tid, 'World'), n = poolOf(T, 'World').length;
    if (!ready) return `<div class="cc cr lock"><span class="hx"></span><div><b>The world test</b><small>Turn all ${activeConts(T).length} parts gold first. It is the middle of the shell.</small></div></div>`;
    const href = ws.left && ws.left.length ? `#p-${tid}-world` : gold ? `#r-${tid}-world` : testHref(tid, 'World');
    return `<a class="cc cr ${gold ? 'gold' : 'prog'}" href="${href}"><span class="hx">${gold ? '★' : ''}</span><div><b>${gold ? 'The golden shell is yours' : 'The world test'}</b><small>${gold ? esc(T.badge) + ' badge earned. Retake any time.' : `All ${n} ${T.noun}. One perfect run turns the shell gold.`}</small></div><span class="go">${gold ? 'Retake' : (ws.left && ws.left.length ? 'Continue' : 'Start')} →</span></a>`;
  }
  function sheetHTML(T) {
    const gold = isGold(T), tot = activeConts(T).length, sd = STUDY[T.id];
    return `<div class="dv-bd" data-close></div><div class="dv-sheet" role="document">
      <div class="dv-grab" id="dvGrab"><i></i></div><button class="dv-x" data-close aria-label="Close">✕</button>
      <div class="dv-sh-top"><div class="dv-sh-shell">${shellSVG(T, 96)}</div><div><div class="eyebrow">${ICON[T.id] || ''} Step ${stepNo(T)} of ${LIVE.length} · ${LEVELS[T.lvl].name}</div><h2 id="dvTitle">${esc(T.name)}</h2><p>${esc(T.blurb)}</p><span class="dv-prog ${gold ? 'g' : ''}">${gold ? '★ ' + esc(T.badge) : partsTxt(T)}</span></div></div>
      <div class="how3"><span><b>1</b>Meet five</span><span><b>2</b>Check yourself</span><span><b>3</b>Turn the shell gold</span></div>
      <h3 class="sh">Pick a continent</h3><div class="crows">${contRowsHTML(T)}</div>
      <h3 class="sh">Then the whole world</h3><div class="crows">${worldRowHTML(T)}</div>
      <p class="dv-foot"><a href="#cal-${T.id}">Not sure where to start?</a>${sd ? ` <span>·</span> <a href="${sd[0]}">${esc(sd[1])} first</a>` : ''}</p></div>`;
  }
  function openSheet(tid, opener, how) {
    const T = TOP[tid]; if (!T || T.soon) return;
    closeSheet(true);
    const el = D.createElement('div'); el.className = 'dv-sw'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'dvTitle'); el.innerHTML = sheetHTML(T);
    D.body.appendChild(el);
    SH = {el, tid, opener, pushed: false};
    if (how === 'replace') history.replaceState({sheet: tid}, '', levelHash(tid));
    else if (how === 'restore') { SH.pushed = true; }
    else { history.pushState({sheet: tid}, '', location.pathname + location.search + levelHash(tid)); SH.pushed = true; }
    requestAnimationFrame(() => el.classList.add('open'));
    const x = $('.dv-x', el); x.focus({preventScroll: true});
    el.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
      if (e.key !== 'Tab') return;
      const f = $$('a[href],button', el).filter(n => n.offsetParent !== null); if (!f.length) return;
      const a0 = f[0], z = f[f.length - 1];
      if (e.shiftKey && D.activeElement === a0) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a0.focus(); }
    });
    /* swipe down to close */
    const sheet = $('.dv-sheet', el), grab = $('#dvGrab', el); let y0 = null, dy = 0;
    grab.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; grab.setPointerCapture(e.pointerId); sheet.style.transition = 'none'; });
    grab.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${dy}px)`; });
    const end = () => { if (y0 === null) return; y0 = null; sheet.style.transition = ''; if (dy > 90) closeSheet(); else sheet.style.transform = ''; };
    grab.addEventListener('pointerup', end); grab.addEventListener('pointercancel', end);
  }
  function closeSheet(silent) {
    if (!SH) return; const {el, tid, opener, pushed} = SH; SH = null;
    const gone = () => { el.remove(); };
    if (silent) { gone(); return; }
    el.classList.remove('open'); setTimeout(gone, 220);
    if (pushed && history.state && history.state.sheet) history.back(); else if (history.state && history.state.sheet) history.replaceState(null, '', levelHash(tid));
    if (opener && opener.focus) opener.focus({preventScroll: true});
  }
  window.addEventListener('popstate', e => { if (SH && !(e.state && e.state.sheet)) closeSheet(true); });

  /* ---------- tests hide the menus ---------- */
  const syncFocus = () => D.body.classList.toggle('focus', /^#[lqrp]-/.test(location.hash));
  window.addEventListener('hashchange', syncFocus); syncFocus();

  /* ---------- You: shells, settings, progress ---------- */
  function settingsHTML() {
    const S2 = getSet(), seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(S2[k]) === String(v)}">${l}</button>`).join('')}</div>`;
    return `<div class="setc"><div class="setr"><div><b>Theme</b><p>Ocean adds a faint depth tint. Neon classic is the original look.</p></div>${seg('theme', [['ocean', 'Ocean'], ['neon', 'Neon classic']])}</div>
      <div class="setr"><div><b>Sea creatures</b><p>Faint silhouettes on the dive.</p></div>${seg('crit', [[true, 'On'], [false, 'Off']])}</div>
      <div class="setr"><div><b>Reduce motion</b><p>Calmer animations.</p></div>${seg('rm', [[true, 'On'], [false, 'Off']])}</div></div>`;
  }
  function pageYou(a) {
    app = a; document.title = 'You: Turtlas';
    const total = LIVE.reduce((x, T) => x + activeConts(T).length, 0), done = LIVE.reduce((x, T) => x + nDone(T), 0), badges = LIVE.filter(isGold);
    const cells = LIVE.map(T => `<a class="card shc ${isGold(T) ? 'gold' : ''}" href="#t-${T.id}">${shellSVG(T, 104)}<strong>${esc(T.name)}</strong><span>${isGold(T) ? '★ ' + esc(T.badge) : partsTxt(T)}</span></a>`).join('');
    const w = show(`<div class="page-h"><div><div class="eyebrow">🐢 You</div><h1>Your shells</h1></div></div>
      <p class="lead" style="margin:0">${done} of ${total} parts gold · ${badges.length} golden ${badges.length === 1 ? 'shell' : 'shells'}. Tap a shell to dive back in.</p>
      <div class="shgrid">${cells}</div>
      ${badges.length ? `<div class="bdgs">${badges.map(T => `<div class="bdg">${shellSVG(T, 44)}<div><strong>${esc(T.badge)}</strong><span>${esc(T.name)}, all ${poolOf(T, 'World').length}</span></div></div>`).join('')}</div>` : '<p class="fine">No badges yet. Turn every part of a shell gold, then pass its world test with a perfect run.</p>'}
      <h2 class="sh2">Account</h2><div id="acctBox"></div><div id="friendsBox"></div>
      <h2 class="sh2">Settings</h2>${settingsHTML()}
      <h2 class="sh2">This device</h2><div class="setc">
      <div class="setr"><div><b>Progress code</b><p>Copy a code to move your progress to another device, or paste one to restore it.</p></div><div class="setb"><button class="btn" id="stExp">Copy my code</button><button class="btn" id="stImp">Restore from code</button></div></div>
      <p id="stMsg" class="setmsg" role="status"></p></div>
      <p class="fine"><a href="#facts">Fun facts about the data</a> · Turtlas is free for everyone, with no paywall for learning.</p>`);
    $$('.seg button', w).forEach(b => b.addEventListener('click', () => { const S3 = getSet(); S3[b.dataset.k] = b.dataset.v === 'true' ? true : b.dataset.v === 'false' ? false : b.dataset.v; try { localStorage.setItem(SETK, JSON.stringify(S3)); } catch (e) {} applySet(); const st = app.scrollTop; pageYou(app); app.scrollTop = st; }));
    const msg = t => { $('#stMsg', w).textContent = t; };
    $('#stExp', w).addEventListener('click', () => { const code = 'TLB1:' + btoa(unescape(encodeURIComponent(localStorage.getItem('tlb1') || '{}'))); (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => msg('Code copied. Paste it into Restore on the other device.'), () => msg(code)); });
    $('#stImp', w).addEventListener('click', () => { const c = prompt('Paste your progress code'); if (!c) return; try { const j = decodeURIComponent(escape(atob(c.trim().replace(/^TLB1:/, '')))); const o = JSON.parse(j); if (!o || typeof o !== 'object' || !o.t) throw 0; localStorage.setItem('tlb1', j); msg('Restored. Reloading…'); setTimeout(() => location.reload(), 500); } catch (e) { msg('That code did not work. Check you copied all of it.'); } });

    return window.ACCT && ACCT.mountYou ? ACCT.mountYou(w) : undefined;
  }

  /* ---------- hidden preview switch: #dev (not linked anywhere) ---------- */
  function pageDev(a) {
    app = a; document.title = 'Beta preview switch';
    const w = show(`<a class="crumb" href="#home">← Home</a><div class="page-h" style="margin-top:6px"><div><div class="eyebrow">Beta only</div><h1>Preview switch</h1></div></div>
      <p class="lead" style="margin:0 0 16px">Fill shells instantly to preview the golden turtle and badges. This only changes progress saved on this device.</p>
      <div class="crows"><button class="btn" id="d1">Fill every shell except the world hexagon</button><button class="btn" id="d2">Make every shell golden</button><button class="btn" id="d3">Fill Europe and Asia on every shell</button><button class="btn" id="d4">Clear all shells</button></div>
      <p class="fine" id="dmsg"></p><a class="btn primary" href="#progress" style="margin-top:12px">See my shells</a>`);
    const fillAll = (gold, only) => { LIVE.forEach(T => { P.t[T.id] = P.t[T.id] || {}; activeConts(T).forEach(c => { if (!only || only.includes(c)) { const st = cs(T.id, c); st.done = Date.now(); st.left = []; } }); if (gold) P.gold[T.id] = Date.now(); }); save(); };
    const say = t => $('#dmsg', w).textContent = t;
    $('#d1', w).onclick = () => { P = {t: {}, gold: {}, last: null}; fillAll(false); say('Done. Every continent is filled; the world hexagons are waiting.'); };
    $('#d2', w).onclick = () => { fillAll(true); say('Done. Every shell is golden.'); };
    $('#d3', w).onclick = () => { P = {t: {}, gold: {}, last: null}; fillAll(false, ['Europe', 'Asia']); say('Done. Europe and Asia are filled.'); };
    $('#d4', w).onclick = () => { P = {t: {}, gold: {}, last: null}; save(); say('Cleared.'); };
  }

  /* ---------- hooks for the site's router (see pages.js) ---------- */
  const ready = fn => (a, spec) => { if (!INC.length) buildLookups(); S = null; return fn(a, spec); };
  const LIVEIDS = 'countries|flags|find|capitals|territories|outlines';
  const routes = [
    [/^(home)?$/, ready(a => pageDive(a)), 'home'],
    [/^lv-([0-9])$/, ready((a, n) => pageLevelMap(a, +n)), 'home'],
    [/^learn$/, ready(() => go('#home')), 'home'],
    [/^(?:progress|settings)$/, ready(() => go('#you')), 'you'],
    [/^you$/, ready(a => pageYou(a)), 'you'],
    [/^dev$/, ready(a => pageDev(a)), 'you'],
    [new RegExp('^t-(' + LIVEIDS + ')$'), ready((a, id) => pageLevelMap(a, TOP[id].lvl, id)), 'home'],
    [/^t-[a-z]+$/, ready(() => go('#home')), 'home'],
    [/^add-([a-z0-9_]{3,20})$/, ready((a, n) => window.ACCT ? ACCT.pageAdd(a, n) : go('#home')), 'you'],
    [new RegExp('^cal-(' + LIVEIDS + ')$'), ready((a, id) => pageCal(a, id)), 'home'],
    [new RegExp('^([lqrp]-(?:' + LIVEIDS + ')-[a-z-]+)$'), ready((a, spec) => {
      const m = spec.match(/^([lqrp])-([a-z]+)-([a-z-]+)$/), k = m[1], tid = m[2], cont = unslug(m[3]), T = TOP[tid];
      if (!T || !cont) return go('#home');
      if (k !== 'l' && needsLearn(tid, cont) && skipNow !== tid + '-' + m[3]) { history.replaceState(null, '', '#l-' + tid + '-' + m[3]); app = a; startLearn(tid, cont); S.hub ? pageHub() : pageMeet(); return () => { S = null; }; }
      if (k === 'l') skipNow = '';
      if (k === 'q') { pageIntro(a, tid, cont); return; }
      app = a;
      if (k === 'l') { if (cont === 'World' || !poolOf(T, cont).length) return go('#t-' + tid); startLearn(tid, cont); S.hub ? pageHub() : pageMeet(); return () => { S = null; }; }
      if (cont === 'World' && !allDone(T)) return go('#t-' + tid);
      if (!poolOf(T, cont).length) return go('#t-' + tid);
      if (k === 'p' && !(peek(tid, cont).left || []).length) return go('#r-' + tid + '-' + slug(cont));
      startSession(tid, cont, k === 'p' ? 'practice' : 'test');
      pageQuiz();
      return () => { S = null; };
    }), 'home']
  ];
  const E = f => (...a) => { if (!INC.length) buildLookups(); return f(...a); };
  const statsNow = () => ({golden: LIVE.filter(isGold).length, sections: LIVE.reduce((x, T) => x + nDone(T), 0), total: LIVE.reduce((x, T) => x + activeConts(T).length, 0)});
  const setPNow = np => { P = np; P.t = P.t || {}; P.gold = P.gold || {}; try { localStorage.setItem('tlb1', JSON.stringify(P)); } catch (e) {} };
  window.BETA = {getP: () => P, setP: setPNow, stats: E(statsNow), routes, cta: E(cta), resumeHTML: E(resumeHTML), pathHTML: E(pathHTML), stepsHTML: E(stepsHTML), howHTML, shellsHTML: E(shellsHTML), bindShells, P: () => P, S: () => S, TOP, judge, poolOf, ent};
})();
