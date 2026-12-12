/* Turtlas beta: a guided path. Test, practise the misses, retake until perfect, fill the shell. */
(function () {
  'use strict';
  const D = document, $ = (s, r) => (r || D).querySelector(s), $$ = (s, r) => [...(r || D).querySelectorAll(s)];
  const app = $('#app');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const REGS = ['Europe', 'Asia', 'Africa', 'Oceania', 'South America', 'North America'];
  const slug = s => s.toLowerCase().replace(/ /g, '-');
  const unslug = s => s === 'world' ? 'World' : REGS.find(r => slug(r) === s);

  /* ---------- the ladder ---------- */
  const LEVELS = [
    {id: 0, name: 'Beginner', line: 'Start here. Names and flags.'},
    {id: 1, name: 'Intermediate', line: 'Find places and learn capitals.'},
    {id: 2, name: 'Advanced', line: 'Beyond the 197 countries.'},
    {id: 3, name: 'Pro', line: 'Recognise a country by its shape alone.'},
    {id: 4, name: 'Master', line: 'The deep facts.'}
  ];
  const TOPICS = [
    {id: 'countries', lvl: 0, name: 'Countries', blurb: 'See a country on the map, type its name.', how: 'type', show: 'map', pool: 'inc', noun: 'countries', badge: 'Globetrotter', ask: 'Which country is highlighted?'},
    {id: 'flags', lvl: 0, name: 'Flags', blurb: 'See a flag, type the country.', how: 'type', show: 'flag', pool: 'inc', noun: 'flags', badge: 'Flag Bearer', ask: 'Whose flag is this?'},
    {id: 'find', lvl: 1, name: 'Find on the map', blurb: 'Read a name, tap the country.', how: 'click', show: 'name', pool: 'inc', noun: 'countries', badge: 'Pathfinder', ask: 'Tap this country on the map'},
    {id: 'capitals', lvl: 1, name: 'Capitals', blurb: 'See a country, type its capital.', how: 'type', ans: 'cap', show: 'name', pool: 'inc', noun: 'capitals', badge: 'Capital Idea', ask: 'What is the capital?'},
    {id: 'territories', lvl: 2, name: 'Territory flags', blurb: 'Flags of islands and territories.', how: 'type', show: 'flag', pool: 'terr', noun: 'flags', badge: 'Island Hopper', ask: 'Which territory has this flag?'},
    {id: 'rivers', lvl: 2, name: 'Rivers and mountains', blurb: 'Major rivers and ranges, by continent.', soon: 1},
    {id: 'outlines', lvl: 3, name: 'Outlines', blurb: 'A shape alone. Name the country.', how: 'type', show: 'outline', pool: 'inc', noun: 'outlines', badge: 'Cartographer', ask: 'Which country has this shape?'},
    {id: 'neighbours', lvl: 4, name: 'Neighbours', blurb: 'Who borders whom.', soon: 1},
    {id: 'languages', lvl: 4, name: 'Languages', blurb: 'The main language of every country.', soon: 1},
    {id: 'currency', lvl: 4, name: 'Currencies', blurb: 'Money around the world.', soon: 1}
  ];
  const TOP = Object.fromEntries(TOPICS.map(t => [t.id, t]));
  const LIVE = TOPICS.filter(t => !t.soon);

  /* ---------- saved progress (this device) ---------- */
  let P = {};
  try { P = JSON.parse(localStorage.getItem('tlb1')) || {}; } catch (e) {}
  P.t = P.t || {}; P.gold = P.gold || {}; P.last = P.last || null;
  const save = () => { try { localStorage.setItem('tlb1', JSON.stringify(P)); } catch (e) {} };
  const cs = (tid, c) => ((P.t[tid] = P.t[tid] || {})[c] = P.t[tid][c] || {});
  const peek = (tid, c) => (P.t[tid] && P.t[tid][c]) || {};

  /* ---------- data helpers ---------- */
  let INC = [], TERR = [], NAMES = new Map(), CAPS = new Set();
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
      (e.meta.caps || [e.meta.cap]).forEach(c => c && CAPS.add(NB.norm(c)));
    }
    for (const [k, v] of Object.entries(ALIAS)) if (ent(v)) add(k, v);
  }
  const poolOf = (T, c) => (T.pool === 'terr' ? TERR : INC).filter(e => c === 'World' || e.meta.r === c).map(e => e.name);
  const activeConts = T => REGS.filter(r => poolOf(T, r).length);
  const label = n => NB.disp(n);
  const capOf = n => (ent(n).meta.caps || [ent(n).meta.cap]).filter(Boolean).join(' / ');
  const answerText = (T, n) => T.ans === 'cap' ? capOf(n) : label(n);
  const contDone = (T, c) => !!peek(T.id, c).done || !poolOf(T, c).length;
  const nDone = T => activeConts(T).filter(c => contDone(T, c)).length;
  const allDone = T => nDone(T) === activeConts(T).length;
  const isGold = T => !!P.gold[T.id];

  /* ---------- answer checking: exact only, no spell-fixing ---------- */
  function judge(T, item, val) {
    const k = NB.norm(val || ''); if (!k) return 'unk';
    if (T.ans === 'cap') {
      const caps = (ent(item).meta.caps || [ent(item).meta.cap]).map(c => NB.norm(c));
      if (caps.includes(k)) return 'ok';
      return CAPS.has(k) ? 'wrong' : 'unk';
    }
    const set = NAMES.get(k); if (!set) return 'unk';
    return set.has(item) ? 'ok' : 'wrong';
  }

  /* ---------- the turtle shell ---------- */
  let gid = 0;
  function shellSVG(T, size, state) {
    const id = 'g' + (++gid), conts = activeConts(T), gold = isGold(T);
    const cx = 100, cy = 100, R = 94, r = 36; let out = '';
    out += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#ffc83d"/><stop offset="1" stop-color="#d98a00"/></linearGradient></defs>`;
    REGS.forEach((c, i) => {
      const a0 = (-90 + 60 * i + 1.6) * Math.PI / 180, a1 = (-90 + 60 * (i + 1) - 1.6) * Math.PI / 180, ri = r + 4;
      const p = (rad, a) => [(cx + rad * Math.cos(a)).toFixed(1), (cy + rad * Math.sin(a)).toFixed(1)];
      const [x0, y0] = p(R, a0), [x1, y1] = p(R, a1), [x2, y2] = p(ri, a1), [x3, y3] = p(ri, a0);
      const has = conts.includes(c), done = contDone(T, c), cst = peek(T.id, c);
      let cls = 'w-empty';
      if (!has) cls = 'w-none'; else if (gold) cls = 'w-gold'; else if (done) cls = 'w-done'; else if (cst.left && cst.left.length) cls = 'w-prog';
      const mid = (-90 + 60 * i + 30) * Math.PI / 180, [lx, ly] = p(R * 0.66, mid);
      out += `<path class="${cls}" ${cls === 'w-gold' ? `fill="url(#${id})"` : ''} d="M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${ri} ${ri} 0 0 0 ${x3} ${y3}Z"/>`;
      if (state && state.pop === c) out += `<path class="w-pop" d="M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${ri} ${ri} 0 0 0 ${x3} ${y3}Z"/>`;
    });
    const ready = allDone(T);
    out += `<circle class="${gold ? 'w-gold' : ready ? 'w-ready' : 'w-empty'}" ${gold ? `fill="url(#${id})"` : ''} cx="100" cy="100" r="${r}"/>`;
    if (gold) out += `<path d="M84 100l11 11 22-24" fill="none" stroke="#5a3a00" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<svg class="shell ${gold ? 'is-gold' : ''}" width="${size}" height="${size}" viewBox="0 0 200 200" role="img" aria-label="${esc(T.name)} shell: ${nDone(T)} of ${conts.length} sections filled${gold ? ', golden' : ''}">${out}</svg>`;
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
  const go = h => { if (location.hash === h) route(); else location.hash = h; };
  function setNav(k) { $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === k)); }
  function show(html, cls) { app.innerHTML = `<div class="bwrap ${cls || ''}">${html}</div>`; app.scrollTop = 0; }
  function statusOf(T, c) {
    const s = peek(T.id, c);
    if (!poolOf(T, c).length) return {t: 'None to learn', k: 'none'};
    if (s.done) return {t: 'Perfect, shell filled', k: 'done'};
    if (s.left && s.left.length) return {t: `Practising, ${s.left.length} left`, k: 'prog'};
    return {t: 'Not started', k: 'new'};
  }
  const countTxt = (T, c) => { const n = poolOf(T, c).length; return `${n} ${n === 1 ? T.noun.replace(/ies$/, 'y').replace(/s$/, '') : T.noun}`; };

  /* resume pointer: the most useful next step */
  function resumeInfo() {
    const l = P.last; if (!l || !TOP[l.tid]) return null;
    const T = TOP[l.tid], s = peek(l.tid, l.cont);
    if (s.left && s.left.length) return {T, c: l.cont, text: `${T.name}, ${l.cont}`, sub: `Practising, ${s.left.length} left`, href: `#q-${T.id}-${slug(l.cont)}`};
    if (!s.done) return {T, c: l.cont, text: `${T.name}, ${l.cont}`, sub: 'Take the test', href: `#q-${T.id}-${slug(l.cont)}`};
    const next = activeConts(T).find(c => !contDone(T, c));
    if (next) return {T, c: next, text: `${T.name}, ${next}`, sub: 'Next section', href: `#q-${T.id}-${slug(next)}`};
    if (allDone(T) && !isGold(T)) return {T, c: 'World', text: `${T.name}, the world test`, sub: 'Go for gold', href: `#q-${T.id}-world`};
    return null;
  }

  /* ---------- pages ---------- */
  function cardHTML(T) {
    if (T.soon) return `<div class="tc soon"><div class="tc-m"></div><div class="tc-b"><strong>${esc(T.name)}</strong><span>${esc(T.blurb)}</span></div><em class="pill">Soon</em></div>`;
    const n = nDone(T), tot = activeConts(T).length, started = Object.keys(P.t[T.id] || {}).some(c => (peek(T.id, c).left || peek(T.id, c).done));
    const st = isGold(T) ? `<em class="pill gold">${esc(T.badge)}</em>` : n ? `<em class="pill">${n} of ${tot}</em>` : started ? '<em class="pill">Started</em>' : '';
    return `<a class="tc" href="#t-${T.id}"><div class="tc-m">${shellSVG(T, 64)}</div><div class="tc-b"><strong>${esc(T.name)}</strong><span>${esc(T.blurb)}</span></div>${st}</a>`;
  }
  function pageHome() {
    setNav('home');
    const r = resumeInfo(), fresh = !Object.keys(P.t).length;
    const cta = r
      ? `<a class="btn big" href="${r.href}"><span>Continue: ${esc(r.text)}</span><small>${esc(r.sub)}</small></a>`
      : `<a class="btn big" href="#t-countries"><span>Start with Countries</span><small>The first step of the Beginner level</small></a>`;
    const lv = LEVELS.map(L => {
      const ts = TOPICS.filter(t => t.lvl === L.id);
      return `<section class="lvl"><header><h2>${L.name}</h2><p>${L.line}</p>${L.id === 0 && fresh ? '<em class="pill hot">Start here</em>' : ''}</header><div class="tcs">${ts.map(cardHTML).join('')}</div></section>`;
    }).join('');
    show(`<section class="hero">
      <h1>Learn the world visually</h1>
      <p class="sub">Every topic is a turtle shell. Master a continent and a section fills. Fill all six and the shell turns gold.</p>
      ${cta}
      <ol class="steps"><li><b>1</b><span>Test yourself</span></li><li><b>2</b><span>Practise only what you missed</span></li><li><b>3</b><span>Retake until perfect</span></li></ol>
      <p class="fine">Free. No sign-up. Nothing is locked, so open any level. ${fresh ? '' : ''}</p>
    </section>
    <h2 class="sec">The Path</h2>${lv}
    <p class="foot">Progress is saved on this device. <a href="/">Back to the current Turtlas</a></p>`);
  }

  function pageTopic(tid) {
    const T = TOP[tid]; if (!T || T.soon) return go('#home');
    setNav('home');
    const conts = activeConts(T), ready = allDone(T), gold = isGold(T);
    const rows = REGS.map(c => {
      if (!conts.includes(c)) return `<div class="crow none"><div><strong>${c}</strong><span>No ${T.noun} here</span></div></div>`;
      const st = statusOf(T, c), cta = st.k === 'done' ? 'Retake' : st.k === 'prog' ? 'Continue' : 'Start';
      return `<a class="crow ${st.k}" href="#q-${tid}-${slug(c)}"><div><strong>${c}</strong><span>${countTxt(T, c)} · ${st.t}</span></div><b class="go">${cta}</b></a>`;
    }).join('');
    const worldN = poolOf(T, 'World').length, ws = peek(tid, 'World');
    const world = ready ? `<a class="crow world ${gold ? 'done' : ''}" href="#q-${tid}-world"><div><strong>${gold ? 'The golden shell is yours' : 'The world test'}</strong><span>${gold ? esc(T.badge) + ' badge earned. Retake any time.' : `All ${worldN} ${T.noun}. One perfect run turns the shell gold.`}</span></div><b class="go">${gold ? 'Retake' : (ws.left && ws.left.length ? 'Continue' : 'Start')}</b></a>` : `<div class="crow lock"><div><strong>The world test</strong><span>Fill all ${conts.length} sections first</span></div></div>`;
    show(`<a class="back" href="#home">‹ The Path</a>
    <div class="topic">
      <div class="tshell">${shellSVG(T, 230)}<p class="cap">${gold ? esc(T.badge) : `${nDone(T)} of ${conts.length} sections filled`}</p></div>
      <div class="tinfo">
        <h1>${esc(T.name)}</h1><p class="sub">${esc(T.blurb)} ${LEVELS[T.lvl].name} level.</p>
        <div class="how"><span><b>1</b> Test</span><span><b>2</b> Practise misses</span><span><b>3</b> Retake</span></div>
        <h3>Pick a continent</h3>
        <div class="crows">${rows}</div>
        <a class="cal" href="#cal-${tid}">Not sure which? Find your strongest continent</a>
        <h3>Then the whole world</h3><div class="crows">${world}</div>
      </div>
    </div>`, 'topicpg');
  }

  function pageCal(tid) {
    const T = TOP[tid]; if (!T || T.soon) return go('#home');
    setNav('home');
    const picks = activeConts(T).map(c => [c, shuf(poolOf(T, c)).slice(0, 6)]);
    const chip = n => T.show === 'flag' ? `<span class="fl">${ent(n).meta.fl}</span>` : esc(label(n));
    show(`<a class="back" href="#t-${tid}">‹ ${esc(T.name)}</a>
    <h1>Where do you stand?</h1><p class="sub">Tap the ones you already know. We will suggest where to begin.</p>
    <div class="calgrid">${picks.map(([c, ns]) => `<div class="calbox" data-c="${esc(c)}"><h3>${c}</h3><div>${ns.map(n => `<button type="button" class="chip" aria-pressed="false">${chip(n)}</button>`).join('')}</div></div>`).join('')}</div>
    <button class="btn big" id="calgo"><span>Show my starting point</span></button><div id="calout"></div>`);
    $$('.calbox .chip').forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'));
    $('#calgo').onclick = () => {
      const res = $$('.calbox').map(b => [b.dataset.c, $$('.chip[aria-pressed=true]', b).length, $$('.chip', b).length]);
      const best = res.slice().sort((a, b) => b[1] - a[1])[0];
      $('#calout').innerHTML = `<div class="calres"><h3>${best[1] ? `You know ${esc(best[0])} best` : 'Start anywhere, you will pick it up fast'}</h3><p>${res.map(r => `${r[0]}: ${r[1]} of ${r[2]}`).join(' · ')}</p><a class="btn big" href="#q-${tid}-${slug(best[1] ? best[0] : (res.find(r => r[0] === 'Europe') || res[0])[0])}"><span>Start with ${esc(best[1] ? best[0] : 'Europe')}</span></a><p class="fine">Or <a href="#t-${tid}">choose another continent</a>.</p></div>`;
      $('#calout').scrollIntoView({behavior: 'smooth', block: 'center'});
    };
  }

  function pageShells() {
    setNav('shells');
    const cells = LIVE.map(T => `<a class="shc" href="#t-${T.id}">${shellSVG(T, 120)}<strong>${esc(T.name)}</strong><span>${isGold(T) ? esc(T.badge) : `${nDone(T)} of ${activeConts(T).length}`}</span></a>`).join('');
    const total = LIVE.reduce((a, T) => a + activeConts(T).length, 0), done = LIVE.reduce((a, T) => a + nDone(T), 0);
    const badges = LIVE.filter(isGold);
    show(`<h1>My shells</h1><p class="sub">${done} of ${total} sections filled. ${badges.length} golden ${badges.length === 1 ? 'shell' : 'shells'}.</p>
    <div class="shgrid">${cells}</div>
    <h2 class="sec">Badges</h2>${badges.length ? `<div class="badges">${badges.map(T => `<div class="bdg">${shellSVG(T, 56)}<div><strong>${esc(T.badge)}</strong><span>${esc(T.name)}, all ${poolOf(T, 'World').length}</span></div></div>`).join('')}</div>` : '<p class="fine">No badges yet. Fill all six sections of a shell, then pass the world test with a perfect run.</p>'}
    <h2 class="sec">Your progress</h2>
    <p class="fine">Saved on this device. Syncing across devices comes later.</p>
    <div class="tools"><button class="btn sm" id="bcopy">Copy my progress code</button><button class="btn sm" id="bpaste">Paste a code</button><button class="btn sm ghost" id="breset">Start over</button></div><p class="fine" id="bmsg"></p>`);
    $('#bcopy').onclick = () => { const c = btoa(unescape(encodeURIComponent(JSON.stringify(P)))); (navigator.clipboard ? navigator.clipboard.writeText(c) : Promise.reject()).then(() => $('#bmsg').textContent = 'Copied. Paste it on another device.', () => prompt('Copy this code', c)); };
    $('#bpaste').onclick = () => { const c = prompt('Paste your progress code'); if (!c) return; try { P = JSON.parse(decodeURIComponent(escape(atob(c.trim())))); P.t = P.t || {}; P.gold = P.gold || {}; save(); pageShells(); } catch (e) { $('#bmsg').textContent = 'That code did not work.'; } };
    $('#breset').onclick = () => { if (confirm('Erase all progress on this device?')) { P = {t: {}, gold: {}, last: null}; save(); pageShells(); } };
  }

  /* ---------- the loop: test, practise, retake ---------- */
  let S = null;
  function startSession(tid, cont, mode) {
    const T = TOP[tid], items = poolOf(T, cont), st = cs(tid, cont);
    S = {tid, T, cont, items, phase: 'test', queue: shuf(items), i: 0, miss: [], ok: 0, round: 1, hint: 0, locked: false, sel: null, map: null, total: items.length};
    if (mode === 'practice' && st.left && st.left.length) {
      S.phase = 'practice'; S.queue = shuf(st.left.filter(k => items.includes(k))); S.round = st.round || 1; S.total = S.queue.length;
    }
    P.last = {tid, cont}; save();
  }

  function pageIntro(tid, cont) {
    const T = TOP[tid]; if (!T || T.soon || !cont) return go('#home');
    if (cont !== 'World' && !poolOf(T, cont).length) return go('#t-' + tid);
    if (cont === 'World' && !allDone(T)) return go('#t-' + tid);
    setNav('home');
    const st = peek(tid, cont), n = poolOf(T, cont).length, left = st.left && st.left.length;
    const how = T.how === 'click' ? 'Tap the country on the map, then press Confirm.' : T.ans === 'cap' ? 'Type the capital. Spelling must be exact.' : 'Type the name. Spelling must be exact.';
    show(`<a class="back" href="#t-${tid}">‹ ${esc(T.name)}</a>
    <div class="intro"><div class="tshell">${shellSVG(T, 170)}</div>
    <h1>${esc(T.name)}: ${cont === 'World' ? 'the world test' : esc(cont)}</h1>
    <p class="sub">${n} ${esc(T.noun)}. ${how}</p>
    <ul class="rules"><li>The test shows every item once, with no hints.</li><li>Everything you miss goes to practice, where hints are free.</li><li>A perfect test run fills the shell. Mistakes cost nothing.</li></ul>
    ${left ? `<a class="btn big" href="#p-${tid}-${slug(cont)}"><span>Continue practising</span><small>${st.left.length} left to clear</small></a><a class="btn ghost" href="#r-${tid}-${slug(cont)}"><span>Retake the full test instead</span></a>` : `<a class="btn big" href="#r-${tid}-${slug(cont)}"><span>${st.done ? 'Retake the test' : 'Start the test'}</span><small>${n} ${esc(T.noun)}</small></a>`}
    </div>`);
  }

  function pageQuiz() {
    setNav('home'); D.body.classList.add('inquiz');
    const T = S.T;
    show(`<div class="bq">
      <div class="bq-top"><a class="back" href="#t-${S.tid}" id="qexit">‹ ${esc(T.name)}</a><span class="chip on">${S.cont === 'World' ? 'World' : esc(S.cont)}</span><span class="chip ph" id="qph"></span><span class="bq-n" id="qn"></span></div>
      <div class="bq-bar"><i id="qbar"></i></div>
      <p class="bq-ask" id="qask"></p>
      <div class="bq-stage" id="stage"></div>
      <div class="bq-fb" id="fb" role="status" aria-live="polite"></div>
      <div class="bq-in" id="qin"></div>
      <div class="bq-tools" id="qtools"></div>
    </div>`, 'quizpg');
    drawItem();
  }

  function curItem() { return S.queue[S.i]; }
  function drawItem() {
    if (S.i >= S.queue.length) return endRound();
    const T = S.T, n = curItem(), e = ent(n);
    S.locked = false; S.hint = 0; S.sel = null;
    $('#qph').textContent = S.phase === 'test' ? 'Test' : 'Practice, round ' + S.round;
    $('#qn').textContent = `${S.i + 1} of ${S.queue.length}`;
    $('#qbar').style.width = (S.i / S.queue.length * 100) + '%';
    $('#qask').textContent = T.ask;
    $('#fb').innerHTML = '';
    const stage = $('#stage'); stage.className = 'bq-stage';
    if (T.show === 'flag') stage.innerHTML = `<div class="flagbig" aria-label="A flag">${e.meta.fl}</div>`;
    else if (T.show === 'outline') stage.innerHTML = outlineSVG(n);
    else if (T.show === 'name') stage.innerHTML = `<div class="nameprompt"><span class="fl">${e.meta.fl}</span><strong>${esc(label(n))}</strong></div>` + (T.how === 'click' ? '<div class="mapbox" id="mapbox"></div>' : '');
    else stage.innerHTML = '<div class="mapbox" id="mapbox"></div>';
    if (T.how === 'click' || T.show === 'map') {
      if (!S.map) { const m = buildMap(S.cont, {names: S.items, click: T.how === 'click'}); S.map = m; }
      const box = $('#mapbox'); box.appendChild(S.map.node);
      S.map.node.classList.toggle('clk', T.how === 'click');
      $$('.ld.tg,.ld.sel,.ld.bad,.dt.tg,.dt.sel,.dt.bad', S.map.node).forEach(x => x.setAttribute('class', x.getAttribute('class').replace(/ ?(tg|sel|bad)\b/g, '')));
      $$('.ring', S.map.node).forEach(r => r.classList.remove('pulse'));
      if (T.show === 'map') mark(n, 'tg');
      if (T.how === 'click') bindClicks();
    }
    const inp = $('#qin'), tools = $('#qtools'); let t = '';
    if (T.how === 'click') {
      inp.innerHTML = `<p class="pick" id="pick">Tap a country on the map</p><button class="btn big" id="qok" disabled><span>Confirm</span></button>`;
      $('#qok').onclick = () => { if (S.sel && !S.locked) resolve(S.sel === n, label(S.sel)); };
    } else {
      inp.innerHTML = `<div class="hintline" id="hl" aria-live="polite"></div><form id="qf" autocomplete="off"><input id="qi" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${T.ans === 'cap' ? 'Type the capital' : 'Type the country'}" aria-label="Your answer"><button class="btn" type="submit"><span>Check</span></button></form>`;
      $('#qf').onsubmit = ev => { ev.preventDefault(); submitType($('#qi').value); };
      setTimeout(() => { const i = $('#qi'); if (i && matchMedia('(pointer:fine)').matches) i.focus(); }, 30);
    }
    t += S.phase === 'practice' ? '<button class="lk" id="qhint">Hint</button>' : '';
    t += '<button class="lk" id="qskip">I do not know</button>';
    t += S.phase === 'test' ? '<button class="lk" id="qstop">Stop and practise</button>' : '';
    tools.innerHTML = t;
    const h = $('#qhint'); if (h) h.onclick = hint;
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
    if (T.how === 'click') { mark(n, 'tg'); const d = S.map.dots.get(n); $('#fb').innerHTML = '<p class="fbh">Look for the pulsing area.</p>'; if (!d) { S.map.paths.get(n).classList.add('hintpulse'); } return; }
    const word = answerText(T, n).split(' / ')[0], k = Math.min(S.hint, Math.max(1, Math.ceil(word.length / 2)));
    let shown = 0, out = '';
    for (const ch of word) { if (/\s|[-'.]/.test(ch)) out += ch; else { out += shown < k ? ch : '_'; shown++; } }
    $('#hl').innerHTML = `<span class="hint">${esc(out).replace(/_/g, '<i>_</i>')}</span><small>${word.replace(/[^\p{L}]/gu, '').length} letters</small>`;
  }
  function nudge() {
    const i = $('#qi'); i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake');
    $('#fb').innerHTML = `<p class="fbn">That is not a ${S.T.ans === 'cap' ? 'capital' : 'country'} name we know. Check the spelling. It is not counted.</p>`;
    i.focus(); i.select();
  }
  function submitType(v) {
    if (S.locked) return;
    const r = judge(S.T, curItem(), v);
    if (r === 'unk') return nudge();
    resolve(r === 'ok', v);
  }
  function resolve(ok, given) {
    S.locked = true;
    const T = S.T, n = curItem();
    if (T.how === 'click' || T.show === 'map') { mark(n, 'tg'); if (!ok && S.sel) mark(S.sel, 'bad'); }
    const ans = esc(answerText(T, n));
    if (ok) {
      S.ok++;
      $('#fb').innerHTML = `<p class="fbg"><b>Correct.</b> ${T.how === 'click' ? esc(label(n)) : ans}</p>`;
      persistPractice(false);
      const mine = S; setTimeout(() => { if (S === mine && S.locked && $('#qph')) { S.i++; drawItem(); } }, 650);
    } else {
      S.miss.push(n);
      $('#fb').innerHTML = `<p class="fbb">${given ? `You said <b>${esc(given)}</b>. ` : ''}The answer is <b>${T.how === 'click' ? esc(label(n)) : ans}</b>.</p><button class="btn" id="qnext"><span>Got it</span></button>`;
      persistPractice(true);
      const b = $('#qnext'); b.onclick = () => { S.i++; drawItem(); }; b.focus();
    }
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
    /* practice round finished */
    const miss = [...new Set(S.miss)];
    if (!miss.length) { st.left = []; save(); return pageCleared(); }
    S.round++; S.queue = shuf(miss); S.miss = []; S.i = 0; S.total = S.queue.length;
    st.left = miss; st.round = S.round; save();
    return pageRound(miss.length);
  }
  function chips(T, ns) {
    return `<div class="misschips">${ns.slice(0, 60).map(n => `<span class="mc">${T.show === 'flag' ? `<i class="fl">${ent(n).meta.fl}</i>` : ''}${esc(answerText(T, n) === label(n) || T.how === 'type' && T.ans !== 'cap' ? label(n) : label(n) + ' · ' + answerText(T, n))}</span>`).join('')}${ns.length > 60 ? `<span class="mc">+${ns.length - 60} more</span>` : ''}</div>`;
  }
  function pageResult(total, miss, stopped) {
    const T = S.T, got = total - miss.length;
    show(`<div class="res"><p class="eyebrow">${esc(T.name)} · ${S.cont === 'World' ? 'World' : esc(S.cont)}</p>
      <h1>${stopped ? 'Let us practise' : `${got} of ${total}`}</h1>
      <p class="sub">${stopped ? `${miss.length} to learn.` : `${miss.length} to learn. You only practise those, not all ${total}.`}</p>
      ${chips(T, miss)}
      <a class="btn big" href="#p-${S.tid}-${slug(S.cont)}"><span>Practise the ${miss.length}</span><small>Hints are free here</small></a></div>`);
  }
  function pageRound(n) {
    show(`<div class="res"><p class="eyebrow">Round ${S.round - 1} done</p><h1>${n} still tricky</h1><p class="sub">Just those ${n}, one more time.</p>
      <button class="btn big" id="rgo"><span>Go again</span><small>${n} left</small></button></div>`);
    $('#rgo').onclick = () => pageQuiz();
  }
  function pageCleared() {
    const T = S.T;
    show(`<div class="res"><p class="eyebrow">Practice complete</p><h1>All cleared</h1><p class="sub">Now the full test again. Some you knew may have slipped. A perfect run fills the shell.</p>
      <a class="btn big" href="#r-${S.tid}-${slug(S.cont)}"><span>Retake the full test</span><small>${poolOf(T, S.cont).length} ${esc(T.noun)}, no hints</small></a></div>`);
  }
  function celebrate() {
    const T = S.T, c = S.cont, st = cs(S.tid, c); st.done = Date.now(); st.left = []; st.round = 1;
    const world = c === 'World';
    if (world) P.gold[S.tid] = Date.now();
    save();
    const nextC = activeConts(T).find(x => !contDone(T, x));
    const size = world ? 250 : 210;
    const body = world
      ? `<h1>Golden shell</h1><p class="sub">You earned the <b>${esc(T.badge)}</b> badge. Every one of ${poolOf(T, 'World').length} ${esc(T.noun)}, perfect.</p>`
      : `<h1>${esc(c)} is yours</h1><p class="sub">A perfect run. That section of the ${esc(T.name)} shell is filled.</p>`;
    const nextBtn = world ? '' : nextC ? `<a class="btn big" href="#q-${S.tid}-${slug(nextC)}"><span>Next: ${esc(nextC)}</span><small>${countTxt(T, nextC)}</small></a>` : `<a class="btn big" href="#q-${S.tid}-world"><span>Take the world test</span><small>Go for the golden shell</small></a>`;
    show(`<div class="res cele ${world ? 'goldcele' : ''}"><div class="tshell">${shellSVG(T, size, {pop: world ? null : c})}</div>${body}${nextBtn}<a class="btn ghost" href="#t-${S.tid}"><span>Back to the shell</span></a></div>`);
    S = null;
  }

  /* ---------- router ---------- */
  function route() {
    S = null; D.body.classList.remove('inquiz');
    const h = (location.hash || '#home').slice(1), parts = h.split('-');
    const k = parts[0];
    if (k !== 'q' && k !== 'p' && k !== 'r') { /* leaving a quiz keeps practice progress already saved */ }
    if (k === 'home') return pageHome();
    if (k === 'shells') return pageShells();
    if (k === 't') return pageTopic(parts[1]);
    if (k === 'cal') return pageCal(parts[1]);
    if (k === 'q' || k === 'p' || k === 'r') {
      const tid = parts[1], cont = unslug(parts.slice(2).join('-')), T = TOP[tid];
      if (!T || T.soon || !cont) return go('#home');
      if (k === 'q') return pageIntro(tid, cont);
      if (cont === 'World' && !allDone(T)) return go('#t-' + tid);
      if (!poolOf(T, cont).length) return go('#t-' + tid);
      if (k === 'p' && !(peek(tid, cont).left || []).length) return go('#r-' + tid + '-' + slug(cont));
      startSession(tid, cont, k === 'p' ? 'practice' : 'test');
      return pageQuiz();
    }
    return pageHome();
  }
  window.addEventListener('hashchange', () => { try { route(); } catch (e) { console.error(e); } });
  NB.init().then(() => { buildLookups(); route(); }).catch(e => { app.innerHTML = '<p style="padding:24px">Could not load the world. Please refresh.</p>'; console.error(e); });
  window.__beta = {P: () => P, S: () => S, TOP, judge, poolOf, ent};
})();
