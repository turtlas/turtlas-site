/* Turtlas — pages & router */
(function () {
  const SUPPORT_URL = ''; // paste your Buy Me a Coffee / Ko-fi link here (e.g. https://buymeacoffee.com/yourname) to show the coffee buttons
  const coffee = cls => SUPPORT_URL ? h('a', {class: 'coffee ' + (cls || ''), href: SUPPORT_URL, target: '_blank', rel: 'noopener'}, h('span', {'aria-hidden': 'true'}, '☕'), 'Buy me a coffee') : null;
  const LEGAL = /(^|\.)turtlas\.(com|io)$|^localhost$|^127\./.test(location.hostname);
  const legalLinks = () => LEGAL ? h('span', {}, h('a', {href: '/privacy/', style: 'text-decoration:underline'}, 'Privacy'), ' · ', h('a', {href: '/terms/', style: 'text-decoration:underline'}, 'Terms'), ' · ', h('a', {href: '/teachers/', style: 'text-decoration:underline'}, 'Teachers'), ' · ', h('a', {href: '/feedback/', style: 'text-decoration:underline'}, 'Feedback'), ' · ', h('a', {href: '/contact/', style: 'text-decoration:underline'}, 'Contact')) : null;
  const BRAND = 'Turtlas'; // change this one word to rename the site
  const MASCOT = '<svg viewBox="0 0 160 128" aria-hidden="true"><path d="M20 92Q20 26 76 26Q132 26 132 92Z" fill="var(--deep)"/><rect x="36" y="88" width="24" height="26" rx="10" fill="var(--mid)"/><rect x="92" y="88" width="24" height="26" rx="10" fill="var(--mid)"/><path d="M128 78q16-2 20 10l-4 8-18-4z" fill="var(--mid)"/><circle cx="141" cy="76" r="15" fill="var(--mid)"/><circle cx="146" cy="72" r="3.4" fill="#03050b"/><circle cx="147" cy="71" r="1.1" fill="#fff"/><path d="M20 92Q20 26 76 26Q132 26 132 92Z" fill="var(--deep)"/><path d="M38 58q8-10 20-6t6 16-18 6-14-6zM78 40q14-6 24 4t-2 18-16 2-10-10zM88 74q10-2 16 6t-8 12-12-6z" fill="#e8ecff" opacity=".92"/><path d="M76 26Q54 58 76 92M76 26Q98 58 76 92M20 62H132" stroke="#9fb0ff" stroke-opacity=".45" stroke-width="1.6" fill="none"/><path d="M20 92Q20 26 76 26Q132 26 132 92Z" fill="none" stroke="#e8ecff" stroke-width="4"/><rect x="14" y="88" width="124" height="10" rx="5" fill="#e8ecff"/></svg>';
  const $ = (s, r) => (r || document).querySelector(s);
  // DOM append() writes the text "null" for null children; skip empty values everywhere
  for (const m of ['append', 'prepend', 'replaceChildren']) { const o = Element.prototype[m]; Element.prototype[m] = function (...a) { return o.apply(this, a.filter(x => x != null && x !== false)); }; }
  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (typeof v === 'boolean' && k.startsWith('aria-')) { e.setAttribute(k, String(v)); continue; }
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(9)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); }
    return e;
  };
  const fmt = n => n.toLocaleString('en-US');
  const d = n => NB.disp(n);
  const plural = (n, a, b) => n === 1 ? a : b;
  const nbText = n => { const k = NB.ents.get(n).neighbours.size; return k === 0 ? 'No land borders' : k + ' ' + plural(k, 'neighbour', 'neighbours'); };
  const colorFor = (list, n) => NB.COLORS[list.indexOf(n) % NB.COLORS.length];
  const cLink = (n, color, extra) => h('a', {class: 'chip' + (extra || ''), href: NB.href(n)}, color ? h('i', {style: 'background:' + color}) : NB.flag(n), d(n));
  const regionTags = (cur, onPick, extra, dis) => {
    const box = h('div', {class: 'tags scroll-x'});
    for (const r of ['All', ...NB.REGIONS, ...(extra || [])]) {
      const off = !!(dis && dis(r));
      const b = h('button', {class: 'tag', type: 'button', disabled: off, title: off ? 'Too few countries with land borders here' : null, 'aria-pressed': r === cur, onclick: () => { cur = r; [...box.children].forEach(x => x.setAttribute('aria-pressed', x.dataset.r === r)); onPick(r); }}, r === 'weak' ? 'Needs practice' : r);
      b.dataset.r = r; box.appendChild(b);
    }
    return box;
  };
  const byRegion = (list, region) => region === 'All' ? list : list.filter(e => e.meta.r === region);
  const readMode = () => { try { const m = localStorage.getItem('nb-mode'); if (m === 'border' || m === 'zoom' || m === 'outline') return m; } catch (e) {} return 'zoom'; };
  const LIVES = 5;
  const streakBump = ok => { NB.fx && NB.fx.burst(ok ? 'ok' : 'bad'); try { NB.store.setStreak(ok ? NB.store.streak() + 1 : 0); } catch (e) {} };

  NB.MASCOT = MASCOT;
  /* ---- turtle touches: loader, cheers, swimmer, facts ---- */
  const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  NB.loader = text => `<div class="tload"><div class="tsw">${MASCOT}<i></i><i></i><i></i></div><p>${text}</p></div>`;
  const FACTS = ['Russia and China each share land borders with 14 countries, more than any others.', 'Lesotho is completely surrounded by one country: South Africa.', 'Vatican City is the smallest country, with less than one square kilometre of land.', 'Africa has 54 countries, more than any other continent.', 'Kazakhstan is the biggest landlocked country in the world.', 'Liechtenstein and Uzbekistan are the only doubly landlocked countries.', 'Bolivia and Paraguay are the only landlocked countries in South America.', 'Sea turtles have been swimming in the oceans for over 100 million years.', 'Many sea turtles return to the beach where they hatched to lay their own eggs.', 'Indonesia is made of more than 17,000 islands.', 'Canada has the longest coastline of any country.'];
  NB.fx = {
    burst(kind) {
      if (REDUCED) return; const set = kind === 'bad' ? ['🫧', '🫧', '💧'] : ['🐢', '🐚', '✨', '💚', '🐚'], n = kind === 'bad' ? 6 : 12, cx = innerWidth / 2, cy = Math.min(innerHeight * .42, 360);
      for (let i = 0; i < n; i++) {
        const s = document.createElement('span'); s.className = 'fxp ' + (kind === 'bad' ? 'up' : ''); s.textContent = set[i % set.length]; s.setAttribute('aria-hidden', 'true');
        const a = Math.random() * 6.283, r = 60 + Math.random() * 110; s.style.cssText = `left:${cx}px;top:${cy}px;--dx:${kind === 'bad' ? (Math.random() - .5) * 80 : Math.cos(a) * r}px;--dy:${kind === 'bad' ? -70 - Math.random() * 60 : Math.sin(a) * r - 40}px;--d:${(Math.random() * .15).toFixed(2)}s;font-size:${16 + Math.random() * 12 | 0}px`;
        document.body.appendChild(s); setTimeout(() => s.remove(), 1200);
      }
    },
    swimmer() {
      if (document.querySelector('.swimmer')) return;
      const SWIM_INTRO = true; /* true = guided hello on first visit; false = secret easter egg, no hint */
      let seen = false; try { seen = !!localStorage.getItem('tl_swim_intro'); } catch (e) {}
      const w = document.createElement('button'); w.type = 'button'; w.className = 'swimmer';
      w.style.animationDelay = seen ? '-' + (6 + Math.random() * 50).toFixed(1) + 's' : '0s';
      w.setAttribute('aria-label', 'Little turtle. Tap for a geography fact, tap again for the next, hold to peek, tap anywhere else to close.');
      w.innerHTML = `<span class="sbody">${MASCOT}</span>`;
      let i = Math.floor(Math.random() * FACTS.length), t = 0, down = 0, held = false, shown = false;
      const b = document.createElement('div'); b.className = 'sbub'; b.hidden = true; b.setAttribute('role', 'status'); document.body.appendChild(b);
      const place = () => { const r = w.getBoundingClientRect(), bw = Math.min(240, innerWidth - 16); b.style.width = bw + 'px'; b.style.left = Math.max(8, Math.min(innerWidth - bw - 8, r.left + r.width / 2 - bw / 2)) + 'px'; b.style.bottom = (innerHeight - r.top + 8) + 'px'; };
      const close = () => { clearTimeout(t); b.hidden = true; shown = false; w.classList.remove('talk'); };
      const say = (txt, ms) => { b.textContent = txt; b.hidden = false; shown = true; w.classList.add('talk'); place(); clearTimeout(t); if (ms) t = setTimeout(close, ms); };
      const next = () => say(FACTS[i++ % FACTS.length], 14000);
      // quick tap: show a fact; tap the turtle again: the next fact
      const below = e => { const els = document.elementsFromPoint(e.clientX, e.clientY); for (const x of els) { if (x === w || w.contains(x) || x === b) continue; const c = x.closest && x.closest('a[href],button,input,select,textarea,summary,label,[role=button],.chip,.cc,.lf,.feat,.kind'); if (c && c !== w) return c; } return null; };
      w.addEventListener('click', e => { e.stopPropagation(); const c = below(e); if (c) { if (c.focus) c.focus(); c.click(); return; } if (held) { held = false; return; } next(); });
      // press and hold: peek at a fact while held, it fades shortly after release
      w.addEventListener('pointerdown', e => { held = false; clearTimeout(down); if (below(e)) return; down = setTimeout(() => { held = true; next(); }, 450); });
      const up = () => { clearTimeout(down); if (held) { clearTimeout(t); t = setTimeout(close, 3500); } };
      w.addEventListener('pointerup', up); w.addEventListener('pointercancel', () => { clearTimeout(down); });
      w.addEventListener('pointerleave', () => clearTimeout(down));
      w.addEventListener('contextmenu', e => e.preventDefault());
      // tap anywhere else, or press Escape, to close
      document.addEventListener('pointerdown', e => { if (shown && e.target !== w && !w.contains(e.target) && e.target !== b) close(); }, true);
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && shown) close(); });
      addEventListener('resize', () => { if (shown) place(); });
      // first visit: the turtle swims in and explains itself once
      if (!seen && SWIM_INTRO) {
        const intro = 'Hi, I\u2019m the Turtlas turtle! Tap me for a geography fact, tap again for the next one, or press and hold to peek. Tap anywhere else to close.';
        let tries = 0; const iv = setInterval(() => { tries++; const r = w.getBoundingClientRect(); if (r.left > 24 && r.right < innerWidth - 8) { clearInterval(iv); say(intro, 12000); try { localStorage.setItem('tl_swim_intro', '1'); } catch (e) {} } else if (tries > 80) { clearInterval(iv); } }, 250);
      }
      document.body.appendChild(w);
    }
  };
  const shellSvg = on => on ? '<svg width="22" height="18" viewBox="0 0 30 24" aria-hidden="true"><path d="M3 19Q3 4 15 4Q27 4 27 19Z" fill="var(--deep)" stroke="var(--cream2)" stroke-width="2"/><path d="M9 13q3-3 6-1M17 10q4-1 5 3" stroke="#e8ecff" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="2" y="18" width="26" height="4" rx="2" fill="var(--cream2)"/></svg>' : '<svg width="22" height="18" viewBox="0 0 30 24" aria-hidden="true"><path d="M3 19Q3 4 15 4Q27 4 27 19Z" fill="none" stroke="#5a6699" stroke-width="2" stroke-dasharray="3 3"/><path d="M11 9l8 8M19 9l-8 8" stroke="#ff7a59" stroke-width="2" stroke-linecap="round"/></svg>';
  const shells = (left, total = LIVES) => `<span class="shells" role="img" aria-label="${left} of ${total} shells left">${Array.from({length: total}, (_, i) => shellSvg(i < left)).join('')}</span>`;
  const SKINS = [['classic', 'Classic', 0], ['hex', 'Neon hex', 5], ['stripes', 'Tide stripes', 15], ['stars', 'Starlight', 40], ['waves', 'Deep waves', 80]];
  const skinSvg = k => k === 'hex' ? '<defs><pattern id="skp" width="40" height="46" patternUnits="userSpaceOnUse"><path d="M20 0L40 11.5V34.5L20 46L0 34.5V11.5Z" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2"/></pattern></defs><rect x="0" y="0" width="400" height="190" fill="url(#skp)"/>'
    : k === 'stripes' ? '<defs><pattern id="skp" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V22" stroke="#fff" stroke-opacity=".22" stroke-width="7"/></pattern></defs><rect x="0" y="0" width="400" height="190" fill="url(#skp)"/>'
    : k === 'waves' ? '<defs><pattern id="skp" width="40" height="18" patternUnits="userSpaceOnUse"><path d="M0 9Q10 0 20 9T40 9" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2"/></pattern></defs><rect x="0" y="0" width="400" height="190" fill="url(#skp)"/>'
    : k === 'stars' ? [[60,50,2.4],[110,90,1.8],[150,40,2.8],[190,110,2],[230,60,2.4],[270,100,1.8],[90,125,2.2],[170,75,1.6],[250,35,2],[215,130,1.8],[130,62,1.4],[285,70,2.2]].map(([x, y, r]) => `<circle cx="${x + 10}" cy="${y}" r="${r}" fill="#fff" opacity=".85"/>`).join('') + '<path d="M70 50L110 90L150 40L190 110L230 60L270 100" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.2"/>' : '';
  const shellMeter = (rows, total, skin) => {
    const W = 280 / rows.length, dome = 'M20 150Q20 20 160 20Q300 20 300 150Z';
    const cols = rows.map(([r, p], i) => { const hh = Math.round(p * 130), c = NB.COLORS[i]; return `<rect x="${20 + i * W}" y="20" width="${W}" height="130" fill="#0b1230"/><rect x="${20 + i * W}" y="${150 - hh}" width="${W}" height="${hh}" fill="${c}" opacity=".85"/><path d="M${20 + i * W} 20V150" stroke="#03050b" stroke-width="2"/>`; }).join('');
    return `<svg viewBox="0 0 400 190" role="img" aria-label="Globe shell, ${total}% filled"><defs><clipPath id="shc"><path d="${dome}"/></clipPath></defs><rect x="62" y="146" width="36" height="34" rx="14" fill="var(--mid)"/><rect x="222" y="146" width="36" height="34" rx="14" fill="var(--mid)"/><path d="M296 120q36-4 44 22l-8 14-40-8z" fill="var(--mid)"/><circle cx="332" cy="114" r="26" fill="var(--mid)"/><circle cx="342" cy="106" r="5" fill="#03050b"/><g clip-path="url(#shc)">${cols}${skinSvg(skin)}</g><path d="${dome}" fill="none" stroke="#e8ecff" stroke-width="5"/><rect x="10" y="144" width="300" height="14" rx="7" fill="#e8ecff"/></svg>`;
  };
  const VIEWS = [['zoom', 'Global view'], ['border', 'Outline view'], ['outline', 'Country only']];
  const capsList = () => NB.list.filter(e => e.meta.caps.length === 1 && NB.norm(e.meta.cap) !== NB.norm(e.meta.n) && !NB.norm(e.meta.cap).includes(NB.norm(e.meta.n)));
  const lev = (a, b) => { const m = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = m[0]; m[0] = i; for (let j = 1; j <= b.length; j++) { const t = m[j]; m[j] = Math.min(m[j] + 1, m[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return m[b.length]; };
  const viewToggle = (host, cur, on) => { const box = h('div', {class: 'viewtog'}, seg(VIEWS, cur, on)); host.appendChild(box); return box; };
  const saveMode = m => { try { localStorage.setItem('nb-mode', m); } catch (e) {} };
  const seg = (items, cur, on) => {
    const box = h('div', {class: 'seg', role: 'group'});
    for (const [v, label] of items) box.appendChild(h('button', {type: 'button', 'aria-pressed': v === cur, 'data-v': v, onclick: () => { [...box.children].forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); on(v); }}, label));
    return box;
  };

  const MODES = [
    {icon: '🧭', title: 'Neighbours', desc: 'Name every country that touches a country. Zoom out or colour the border as you find them.', href: '#play'},
    {icon: '🔷', title: 'Outlines', desc: 'Spot the country from its shape alone.', href: '#play-outlines'},
    {icon: '🏛️', title: 'Capitals', desc: 'Match countries and their capital cities.', href: '#play-capitals'},
    {icon: '🌍', title: 'World map', desc: 'Explore every country and capital on one map, then test yourself by finding them.', href: '#world'},
    {icon: '🗺️', title: 'Atlas', desc: 'Browse every country: neighbours, capital, languages and currency.', href: '#atlas', cta: 'Explore'},
    {icon: '🐢', title: 'Daily Swim', desc: 'Five new questions every day, three shells. Share your result.', href: '#daily'},
      {icon: '🚩', title: 'Flags', desc: 'Name the country from its flag, in Practice or a quiz.', href: '#play-flags'},
    {icon: '🌊', title: 'Seas & oceans', desc: 'Find every ocean, sea, gulf and strait on the map.', href: '#seas'},
    {icon: '🏞️', title: 'Rivers & lakes', desc: 'Trace the great rivers and find the biggest lakes.', href: '#rivers'},
    {icon: '⛰️', title: 'Mountain ranges', desc: 'Learn where the Alps, Andes and Himalayas sit.', href: '#mountains'}
  ];

  /* ---- small shared helpers: what Learn/Practice/Play mean, remembered region, last place visited, A-Z jump bar ---- */
  const kindKey = () => h('div', {class: 'kindkey'}, h('span', {}, '📖 ', h('b', {}, 'Learn'), ' read and explore'), h('span', {}, '🎯 ', h('b', {}, 'Practice'), ' no score, no pressure'), h('span', {}, '🏆 ', h('b', {}, 'Play'), ' points, streaks, shells'));
  const REGS = ['All', 'Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];
  const getRegion = () => { try { const r = localStorage.getItem('tl_region'); return REGS.includes(r) ? r : 'All'; } catch (e) { return 'All'; } };
  const setRegion = r => { try { localStorage.setItem('tl_region', r); } catch (e) {} };
  const LAST = [[/^play-flags$/, 'Flags · Practice'], [/^play-capitals$/, 'Capitals · Practice'], [/^play-outlines$/, 'Outlines · Practice'], [/^play(-.*)?$/, 'Neighbours · Practice'], [/^quiz-flags$/, 'Flags · Play'], [/^quiz-capitals$/, 'Capitals · Play'], [/^quiz-outline$/, 'Outlines · Play'], [/^quiz(-.*)?$/, 'Quiz · Play'], [/^learn-flags$/, 'Flags · Learn'], [/^learn-capitals$/, 'Capitals · Learn'], [/^learn-outlines$/, 'Outlines · Learn'], [/^world(-practice)?$/, 'World map'], [/^world-play$/, 'World map · Play'], [/^seas(-.*)?$/, 'Seas & oceans'], [/^(rivers|lakes)(-.*)?$/, 'Rivers & lakes'], [/^mountains(-.*)?$/, 'Mountain ranges'], [/^daily/, 'Daily Swim']];
  const lastLabel = hash => { for (const [re, l] of LAST) if (re.test(hash)) return l; return null; };
  const lastLink = () => { let hsh = ''; try { hsh = localStorage.getItem('tl_last') || ''; } catch (e) {} const l = hsh && lastLabel(hsh); return l ? h('a', {class: 'btn', href: '#' + hsh}, '↩ Continue: ' + l) : null; };
  const azBar = (grid, letters) => {
    const bar = h('div', {class: 'azbar', role: 'navigation', 'aria-label': 'Jump to letter'});
    for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') { const on = letters.has(L); bar.append(h('button', {type: 'button', disabled: !on, 'aria-label': 'Jump to ' + L, onclick: () => { const t = grid.querySelector('[data-l="' + L + '"]'); if (t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); }}, L)); }
    return bar;
  };

  /* =============== TOPICS: every subject has Learn, Practice and Play =============== */
  const KINDS = {
    learn: {icon: '📖', title: 'Learn', cta: 'Start learning', blurb: 'Read and explore at your own pace. No questions, no scores.'},
    practice: {icon: '🎯', title: 'Practice', cta: 'Start practising', blurb: 'A relaxed try-out. Hints are fine and nothing counts against you.'},
    play: {icon: '🏆', title: 'Play', cta: 'Play now', blurb: 'Scored rounds with streaks and shells. Multiplayer is on the way.'}
  };
  const TOPICS = [
    {k: 'neighbours', icon: '🧭', title: 'Neighbours', desc: 'Which countries touch which. Zoom out or colour each border as you find it.', learn: '#atlas', practice: '#play', play: '#quiz-borders'},
    {k: 'outlines', icon: '🔷', title: 'Outlines', desc: 'Know a country from its shape alone.', learn: '#learn-outlines', practice: '#play-outlines', play: '#quiz-outline'},
    {k: 'capitals', icon: '🏛️', title: 'Capitals', desc: 'Countries and their capital cities.', learn: '#learn-capitals', practice: '#play-capitals', play: '#quiz-capitals'},
    {k: 'flags', icon: '🚩', title: 'Flags', desc: 'Name the country from its flag.', learn: '#learn-flags', practice: '#play-flags', play: '#quiz-flags'},
    {k: 'world', icon: '🌍', title: 'World map', desc: 'Every country and capital on one map: explore it, then find them.', learn: '#world', practice: '#world-practice', play: '#world-play'},
    {k: 'seas', icon: '🌊', title: 'Seas & oceans', desc: 'Every ocean, sea, gulf and strait.', learn: '#seas', practice: '#seas-practice', play: '#seas-play'},
    {k: 'rivers', icon: '🏞️', title: 'Rivers & lakes', desc: 'The great rivers and the biggest lakes.', learn: '#rivers', practice: '#rivers-practice', play: '#rivers-play'},
    {k: 'mountains', icon: '⛰️', title: 'Mountain ranges', desc: 'Where the Alps, Andes and Himalayas sit.', learn: '#mountains', practice: '#mountains-practice', play: '#mountains-play'}
  ];
  const EXTRA = {
    learn: [{k: 'atlas', icon: '🗺️', title: 'Atlas', desc: 'Browse every country: neighbours, capital, languages and currency.', learn: '#atlas'}],
    practice: [],
    play: [{k: 'daily', icon: '🐢', title: 'Daily Swim', desc: 'Five new questions every day, three shells. Share your result.', play: '#daily'}]
  };
  const kindSwitch = cur => h('div', {class: 'kindsw', role: 'tablist'}, ['learn', 'practice', 'play'].map(k => h('a', {href: k === 'play' ? '#games' : '#' + k, class: k === cur ? 'on' : '', 'aria-current': k === cur ? 'page' : null}, KINDS[k].icon + ' ' + KINDS[k].title)));
  function kindPage(app, kind) {
    const K = KINDS[kind]; document.title = K.title + ' — ' + BRAND;
    const list = EXTRA[kind].concat(TOPICS.filter(t => t[kind]));
    app.append(h('div', {class: 'wrap'}, kindSwitch(kind),
      h('div', {class: 'page-h'}, h('div', {}, h('div', {class: 'eyebrow'}, K.icon + ' ' + K.title), h('h1', {}, K.title === 'Play' ? 'Play for points' : K.title === 'Practice' ? 'Practise, no pressure' : 'Learn the world'))),
      h('p', {class: 'lead', style: 'margin:0 0 6px'}, K.blurb), kindKey(), h('div', {style: 'height:12px'}),
      h('div', {class: 'feats'}, list.map(t => h('a', {class: 'feat', href: t[kind]}, h('div', {class: 'feat-top'}, h('div', {class: 'ic'}, t.icon), h('span', {class: 'badge live'}, K.title)), h('h3', {}, t.title), h('p', {}, t.desc))))));
  }
  function topicPage(app, key) {
    const T = TOPICS.find(t => t.k === key);
    if (!T) { location.replace('#home'); return; }
    document.title = T.title + ' — ' + BRAND;
    app.append(h('div', {class: 'wrap'}, h('a', {class: 'crumb', href: '#home'}, '← Home'),
      h('div', {class: 'page-h'}, h('div', {}, h('div', {class: 'eyebrow'}, T.icon + ' Topic'), h('h1', {}, T.title))),
      h('p', {class: 'lead', style: 'margin:0 0 14px'}, T.desc + ' Pick how you want to go about it.'),
      h('div', {class: 'kinds'}, ['learn', 'practice', 'play'].map(k => h('a', {class: 'kind k-' + k, href: T[k]}, h('div', {class: 'kic'}, KINDS[k].icon), h('h3', {}, KINDS[k].title), h('p', {}, KINDS[k].blurb), h('span', {class: 'btn primary sm'}, KINDS[k].cta + ' →'))))));
  }
  const LCFG = {
    flags: {title: 'Flags of the world', eyebrow: 'Learn · Flags', topic: 'flags', lead: 'Every flag with its country and capital. Tap one for the full country page.'},
    capitals: {title: 'Capitals of the world', eyebrow: 'Learn · Capitals', topic: 'capitals', lead: 'Every country with its capital city. Search by either one.'},
    outlines: {title: 'Country outlines', eyebrow: 'Learn · Outlines', topic: 'outlines', lead: 'Pick a country to see its shape. Pinch or scroll to zoom.'}
  };
  function learnPage(app, kind) {
    const C = LCFG[kind], T = TOPICS.find(t => t.k === C.topic); let q = '', region = getRegion(), sel = null, mv = null; const azBox = h('div');
    document.title = C.title + ' — ' + BRAND;
    const grid = h('div', {class: kind === 'flags' ? 'grid lflags' : 'grid'}), count = h('span', {class: 'eyebrow'});
    const mapEl = kind === 'outlines' ? h('div', {class: 'mapcard olmap'}) : null, cap = kind === 'outlines' ? h('div', {class: 'olcap'}) : null;
    const pick = name => { sel = name; if (!mv) return; const e = NB.ents.get(name), m = e.meta; mv.set({target: name, mode: 'outline', rev: [], showName: true, capital: true}); cap.replaceChildren(h('b', {}, m.fl + ' ' + d(name)), h('span', {}, (m.sr || m.r) + (m.cap ? ' · Capital: ' + m.cap : '')), h('a', {class: 'btn sm', href: NB.href(name)}, 'Full country page →')); [...grid.children].forEach(b => b.classList.toggle('sel', b.dataset.n === name)); };
    function render() {
      grid.innerHTML = '';
      let list = byRegion(NB.list, region);
      if (q) { const nq = NB.norm(q); list = list.filter(e => NB.norm(d(e.name)).includes(nq) || e.meta.caps.some(c => NB.norm(c).includes(nq)) || (e.meta.alt || []).some(x => NB.norm(x).includes(nq))); }
      const keyOf = e => kind === 'capitals' ? (e.meta.cap || d(e.name)) : d(e.name); const ab = x => (NB.norm(x).charAt(0) || '').toUpperCase();
      if (kind === 'capitals') list = list.slice().sort((a, b) => keyOf(a).localeCompare(keyOf(b)));
      const seenL = new Set(), before = grid.children.length;
      for (const e of list) {
        const L = ab(keyOf(e)), first = !seenL.has(L); seenL.add(L); const tag = el => { if (first && el) el.dataset.l = L; return el; };
        if (kind === 'flags') grid.appendChild(tag(h('a', {class: 'lf', href: NB.href(e.name)}, h('div', {class: 'lfl'}, e.meta.fl), h('b', {}, d(e.name)), h('small', {}, e.meta.cap || '—'))));
        else if (kind === 'capitals') grid.appendChild(tag(h('a', {class: 'cc', href: NB.href(e.name)}, h('span', {class: 'fl'}, e.meta.fl), h('div', {}, h('b', {}, e.meta.caps.length ? e.meta.caps.join(', ') : '—'), h('small', {}, d(e.name) + ' · ' + e.meta.r)))));
        else { const b = h('button', {type: 'button', class: 'cc' + (e.name === sel ? ' sel' : ''), onclick: () => { pick(e.name); mapEl.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }}, h('span', {class: 'fl'}, e.meta.fl), h('div', {}, h('b', {}, d(e.name)), h('small', {}, e.meta.r))); b.dataset.n = e.name; tag(b); grid.appendChild(b); }
      }
      azBox.replaceChildren(list.length > 12 ? azBar(grid, seenL) : '');
      if (!list.length) grid.appendChild(h('div', {class: 'empty'}, 'Nothing matches that search.'));
      count.textContent = list.length + ' ' + plural(list.length, 'country', 'countries');
    }
    const input = h('input', {type: 'search', placeholder: kind === 'capitals' ? 'Search a country or capital…' : 'Search a country…', 'aria-label': 'Search', oninput: e => { q = e.target.value; render(); }});
    const cta = h('div', {class: 'card daily lcta'}, h('div', {}, h('div', {class: 'eyebrow'}, 'Ready to test yourself?'), h('h3', {}, 'Try it out'), h('p', {style: 'color:var(--mute)'}, 'Practice is relaxed and unscored. Play counts your score and streak.')), h('div', {class: 'row'}, h('a', {class: 'btn primary', href: T.practice}, '🎯 Practice'), h('a', {class: 'btn', href: T.play}, '🏆 Play')));
    app.append(h('div', {class: 'wrap'}, kindSwitch('learn'), h('div', {class: 'page-h'}, h('div', {}, h('div', {class: 'eyebrow'}, C.eyebrow), h('h1', {}, C.title)), count), h('p', {class: 'lead', style: 'margin:0 0 12px'}, C.lead),
      h('div', {class: 'filters'}, input, regionTags(region, r => { region = r; setRegion(r); render(); })), azBox,
      kind === 'outlines' ? h('div', {class: 'ol-grid'}, h('div', {class: 'olside'}, mapEl, cap), grid) : grid, cta));
    if (mapEl) { mv = new NB.MapView(mapEl, {pad: {t: 40, b: 28, x: 26}, zoom: true, touch: 'pan-y', tips: true}); mv.onPick = n => pick(n); pick(NB.list[NB.rand(NB.list.length)].name); }
    render();
    return () => { if (mv) mv.destroy(); };
  }

  /* =============== HOME =============== */
  function home(app) {
    document.title = BRAND + ' — World’s best digital atlas';
    const bAll = NB.pool, bMastered = bAll.filter(e => NB.store.seen(e.name) && NB.store.box(e.name) >= 4).length, bTried = bAll.filter(e => NB.store.seen(e.name)).length;
    const strip = bTried ? h('section', {class: 'sect'}, h('div', {class: 'card daily'}, h('div', {}, h('div', {class: 'eyebrow'}, 'Welcome back'), h('h3', {}, `${bMastered} of ${bAll.length} border countries mastered`), h('p', {style: 'color:var(--mute)'}, `${bTried} tried so far. Weak ones come back more often.`)),
      h('div', {class: 'row'}, lastLink() || h('a', {class: 'btn primary', href: '#play'}, 'Keep practising'), h('a', {class: 'btn', href: '#play-weak'}, '🎯 My weak ones'), h('a', {class: 'btn', href: '#progress'}, 'See progress')))) : null;
    const pairs = NB.pool.reduce((a, e) => a + e.neighbours.size, 0) / 2;
    const day = Math.floor(Date.now() / 864e5), daily = NB.pool[(day * 7919) % NB.pool.length];
    const cap = h('div', {class: 'hero-cap'}, ' ');
    const mapEl = h('div', {class: 'hero-map'}, cap);
    const timers = []; let mv;
    /* the homepage animation stays clear of contested places: never Israel or Palestine (or anyone who borders them), and no country whose own outline has a disputed border */
    const AVOID = new Set(['Israel', 'Palestine', 'India', 'Pakistan', 'China', 'Morocco', 'Serbia', 'Kosovo', 'Cyprus', 'Ukraine', 'Russia', 'Georgia', 'Armenia', 'Azerbaijan', 'Moldova', 'Somalia', 'Sudan', 'South Sudan', 'Venezuela', 'Guyana', 'Belize', 'Guatemala', 'Western Sahara']);
    const demo = NB.pool.filter(e => e.neighbours.size >= 3 && e.neighbours.size <= 7 && !AVOID.has(e.name) && ![...e.neighbours].some(n => n === 'Israel' || n === 'Palestine'));
    function cycle() {
      const t = demo[NB.rand(demo.length)], ns = NB.shuffle([...t.neighbours]); let i = 0; const rev = [];
      cap.textContent = d(t.name) + ' · ' + ns.length + ' neighbours';
      mv.set({target: t.name, mode: 'zoom', rev: [], showName: true}, {intro: true});
      const iv = setInterval(() => {
        if (i < ns.length) { rev.push({n: ns[i], color: NB.COLORS[i % NB.COLORS.length]}); mv.set({target: t.name, mode: 'zoom', rev: rev.slice(), showName: true}); mv.pulse(ns[i]); i++; }
        else { clearInterval(iv); timers.push(setTimeout(cycle, 2400)); }
      }, 1200 + 0);
      timers.push(iv);
    }
    app.append(h('div', {class: 'wrap'},
      h('section', {class: 'hero'},
        h('div', {},
          h('div', {class: 'mascot', html: MASCOT}),
          h('div', {class: 'banner'}, 'World’s best digital atlas'),
          h('h1', {html: 'Learn the world, <em>visually</em>.'}),
          h('p', {class: 'lead'}, 'Outlines, borders, capitals and more. Each one is a short game you can play in minutes, with progress that tells you what to practise next.'),
          h('div', {class: 'cta'}, h('a', {class: 'btn primary', href: '#modes', onclick: e => { e.preventDefault(); const t = $('#modes'); t && t.scrollIntoView({behavior: 'smooth'}); }}, 'Choose a topic ↓'), h('a', {class: 'btn', href: '#atlas'}, 'Browse the atlas'))),
        mapEl),
      h('div', {class: 'stats'},
        h('div', {class: 'stat'}, h('b', {}, NB.list.length), h('span', {}, 'countries')),
        h('div', {class: 'stat'}, h('b', {}, fmt(Math.round(pairs))), h('span', {}, 'land borders')),
        h('div', {class: 'stat'}, h('b', {}, '6'), h('span', {}, 'regions to study')),
        h('div', {class: 'stat'}, h('b', {}, String(5)), h('span', {}, 'quiz types'))),
      strip,
      SUPPORT_URL ? h('section', {class: 'sect'}, h('div', {class: 'card supportcard'}, h('div', {}, h('h3', {}, 'Free forever, for everyone'), h('p', {style: 'color:var(--mute);margin:6px 0 0'}, 'Turtlas will never have a paywall. If it helped you learn something, you can say thanks. It is never required.')), coffee())) : null,
      h('section', {class: 'sect'},
        h('div', {class: 'card daily'},
          h('div', {}, h('div', {class: 'eyebrow'}, 'Today’s country'), h('h3', {}, NB.flag(daily.name) + ' ' + d(daily.name)), h('p', {style: 'color:var(--mute)'}, nbText(daily.name) + ' · ' + daily.meta.r)),
          h('div', {class: 'row'}, h('a', {class: 'btn primary', href: '#play-' + daily.code}, 'Play it'), h('a', {class: 'btn', href: NB.href(daily.name)}, 'See its map')))),
      h('section', {class: 'sect', id: 'modes'}, h('h2', {}, 'Choose a topic'), h('p', {}, 'Every topic has three ways in.'), kindKey(),
        h('div', {class: 'feats'}, TOPICS.map(t => h('a', {class: 'feat', href: '#t-' + t.k}, h('div', {class: 'feat-top'}, h('div', {class: 'ic'}, t.icon), h('span', {class: 'badge live'}, 'Learn · Practice · Play')), h('h3', {}, t.title), h('p', {}, t.desc))),
          h('a', {class: 'feat', href: '#atlas'}, h('div', {class: 'feat-top'}, h('div', {class: 'ic'}, '🗺️'), h('span', {class: 'badge live'}, 'Explore')), h('h3', {}, 'Atlas'), h('p', {}, 'Browse every country: neighbours, capital, languages and currency.')),
          h('a', {class: 'feat', href: '#daily'}, h('div', {class: 'feat-top'}, h('div', {class: 'ic'}, '🐢'), h('span', {class: 'badge live'}, 'Play now')), h('h3', {}, 'Daily Swim'), h('p', {}, 'Five new questions every day, three shells. Share your result.')))),
      h('section', {class: 'sect'}, h('h2', {}, 'How it works'),
        h('div', {class: 'steps', style: 'margin-top:14px'},
          h('div', {class: 'step'}, h('b', {}, 'Learn'), h('p', {}, 'Read about a topic at your own pace: flags, capitals, outlines, neighbours and more. No questions yet.')),
          h('div', {class: 'step'}, h('b', {}, 'Practise'), h('p', {}, 'Try it with no pressure. Type from memory; typos and nicknames like “USA” or “Ivory Coast” are fine.')),
          h('div', {class: 'step'}, h('b', {}, 'Play'), h('p', {}, 'Scored rounds with streaks and shells. Countries you miss come back more often. Progress is saved on this device.')))),
      h('div', {class: 'foot'}, 'Borders are land borders as drawn on the map. Overseas territories are left out and a few disputed areas are merged into their country. ', h('a', {href: '#facts', style: 'text-decoration:underline'}, 'How borders are counted'), ' · ', h('a', {href: '#about', style: 'text-decoration:underline'}, 'About & credits'), LEGAL ? ' · ' : null, legalLinks(), '.')));
    mv = new NB.MapView(mapEl, {pad: {t: 40, b: 46, x: 30}});
    requestAnimationFrame(cycle);
    return () => { timers.forEach(t => { clearInterval(t); clearTimeout(t); }); mv.destroy(); };
  }

  /* =============== ATLAS =============== */
  function atlas(app) {
    let q = '', region = getRegion(); const grid = h('div', {class: 'grid'}), azBox = h('div');
    function render() {
      grid.innerHTML = '';
      let list = byRegion(NB.list, region);
      if (q) { const nq = NB.norm(q); list = list.filter(e => NB.norm(d(e.name)).includes(nq) || (e.meta.alt || []).some(x => NB.norm(x).includes(nq)) || e.meta.caps.some(c => NB.norm(c).includes(nq)) || e.meta.lang.some(l => NB.norm(l).includes(nq))); }
      const seenL = new Set();
      for (const e of list) { const sk = NB.defSkill(e.name); const L = (NB.norm(d(e.name)).charAt(0) || '').toUpperCase(); const a1 = h('a', {class: 'cc', href: NB.href(e.name)},
        h('span', {class: 'fl'}, e.meta.fl), h('div', {}, h('b', {}, d(e.name)), h('small', {}, e.meta.cap + ' · ' + nbText(e.name))),
        h('span', {class: 'dot b' + (NB.store.seen(e.name, sk) ? Math.max(1, NB.store.box(e.name, sk)) : 0), title: 'Your level'})); if (!seenL.has(L)) { a1.dataset.l = L; seenL.add(L); } grid.appendChild(a1); }
      azBox.replaceChildren(list.length > 12 ? azBar(grid, seenL) : '');
      if (!list.length) grid.appendChild(h('div', {class: 'empty'}, 'No country, capital or language matches that search.'));
      count.textContent = list.length + ' ' + plural(list.length, 'country', 'countries');
    }
    const count = h('span', {class: 'eyebrow'});
    const input = h('input', {type: 'search', placeholder: 'Search a country, capital or language…', 'aria-label': 'Search countries, capitals or languages', oninput: e => { q = e.target.value; render(); }});
    app.append(h('div', {class: 'wrap'}, kindSwitch('learn'),
      h('div', {class: 'page-h'}, h('div', {}, h('div', {class: 'eyebrow'}, 'Learn · Atlas'), h('h1', {}, 'Every country and its neighbours')), count),
      h('div', {class: 'filters'}, input, regionTags(region, r => { region = r; setRegion(r); render(); })), azBox,
      h('div', {class: 'legend'}, 'The dot shows how well you know a country:', [['b0', 'New'], ['b1', 'Learning'], ['b3', 'Getting there'], ['b5', 'Mastered']].map(([c, l]) => h('span', {}, h('i', {class: 'dot ' + c}), l))),
      grid));
    render();
    document.title = 'Atlas — ' + BRAND;
  }

  /* =============== COUNTRY =============== */
  const NOTES = {
    unk: 'Kosovo declared independence in 2008. Many countries recognise it, but not all.',
    pse: 'Palestine is recognised by many countries and is a UN observer state. Its borders and capital are disputed; Ramallah is the administrative centre.',
    esh: 'Western Sahara’s status is disputed. Most of it is administered by Morocco.',
    twn: 'Taiwan governs itself. China claims it, and recognition by other countries varies.'
  };
  function country(app, code) {
    const name = NB.byCode[code];
    if (!name) { app.append(h('div', {class: 'wrap'}, h('div', {class: 'empty'}, 'We couldn’t find that country. ', h('a', {href: '#atlas', style: 'text-decoration:underline'}, 'Back to the atlas')))); return; }
    const e = NB.ents.get(name), m = e.meta, ns = [...e.neighbours].sort((a, b) => d(a).localeCompare(d(b)));
    document.title = d(name) + ' borders — ' + BRAND; { const md = document.querySelector('meta[name=description]'); if (md) md.content = d(name) + ': capital, borders and outline map. Learn it free on ' + BRAND + '.'; }
    let mode = ns.length ? readMode() : 'outline';
    const rev = ns.map(n => ({n, color: colorFor(ns, n)}));
    const mapEl = h('div', {class: 'mapcard'});
    const tools = h('div', {class: 'tools'},
      ns.length ? seg(VIEWS, mode, v => { mode = v; saveMode(v); scene(); }) : h('span'),
      h('span', {class: 'pill'}, NB.flag(name) + ' ' + d(name)));
    mapEl.append(tools);
    const scene = () => mv.set({target: name, mode, rev, showName: mode === 'outline', capital: true});
    const dirs = NB.directions(name);
    const idx = NB.list.filter(x => x.meta.r === m.r), i = idx.indexOf(e), prev = idx[(i - 1 + idx.length) % idx.length], next = idx[(i + 1) % idx.length];
    const sk = NB.defSkill(name), lvl = NB.store.seen(name, sk) ? NB.store.box(name, sk) : -1;
    const lvlText = lvl < 0 ? 'Not tried yet' : lvl >= 4 ? 'Mastered' : 'Learning';
    app.append(h('div', {class: 'wrap'},
      h('a', {class: 'crumb', href: '#atlas'}, '← Atlas'),
      h('div', {class: 'c-head'}, h('div', {class: 'big'}, m.fl), h('div', {}, h('h1', {}, d(name)), h('p', {}, (m.sr || m.r) + ' · ' + lvlText))),
      h('div', {class: 'c-grid'}, h('div', {}, mapEl, h('p', {class: 'maphint'}, 'Tap the red dot for capital info. Pinch or scroll to zoom.')),
        h('div', {},
          h('div', {class: 'tiles'},
            h('div', {class: 'tile'}, h('small', {}, m.caps.length > 1 ? 'Capitals' : 'Capital'), h('b', {class: 'sm'}, m.caps.length ? m.caps.join(', ') : '—')),
            h('div', {class: 'tile'}, h('small', {}, 'Land neighbours'), h('b', {}, ns.length)),
            h('div', {class: 'tile wide'}, h('small', {}, m.lang.length > 1 ? 'Languages' : 'Language'), h('b', {class: 'sm'}, m.lang.length ? m.lang.slice(0, 5).join(', ') + (m.lang.length > 5 ? ` +${m.lang.length - 5} more` : '') : '—')),
            h('div', {class: 'tile'}, h('small', {}, 'Currency'), h('b', {class: 'sm'}, m.cur.length ? m.cur[0] + (m.cur.length > 1 ? ` +${m.cur.length - 1}` : '') : '—')),
            h('div', {class: 'tile'}, h('small', {}, 'Area'), h('b', {class: 'sm'}, m.area ? fmt(m.area) + ' km² · ' + (m.ll ? 'landlocked' : 'coastal') : '—'))),
          h('div', {class: 'card capbox', html: NB.capitalCard(name)}),
          NOTES[code] ? h('div', {class: 'card', style: 'margin-top:14px;color:var(--warn);font-size:14px'}, NOTES[code]) : null,
          ns.length ? h('div', {class: 'card', style: 'margin-top:14px'}, h('div', {class: 'eyebrow', style: 'margin-bottom:8px'}, 'Neighbours by direction'),
            NB.SECT.filter(s => dirs[s]).map(s => h('div', {class: 'dir'}, h('span', {}, s), h('div', {class: 'row'}, dirs[s].sort((a, b) => d(a).localeCompare(d(b))).map(n => cLink(n, colorFor(ns, n))))))
          ) : h('div', {class: 'card', style: 'margin-top:14px'}, h('b', {}, 'No land borders. '), h('span', {style: 'color:var(--mute)'}, d(name) + ' is surrounded by sea, so there are no neighbours to learn here.')),
          h('div', {class: 'row', style: 'margin-top:14px'}, ns.length ? h('a', {class: 'btn primary', href: '#play-' + code}, '🎯 Test me on ' + d(name)) : null, h('a', {class: 'btn', href: '#world'}, '🌍 Find on world map')))),
      h('div', {class: 'c-nav'}, h('a', {class: 'btn sm', href: NB.href(prev.name)}, '← ' + d(prev.name)), h('a', {class: 'btn sm', href: NB.href(next.name)}, d(next.name) + ' →'))));
    const mv = new NB.MapView(mapEl, {pad: {t: 56, b: 28, x: 26}, zoom: true, touch: 'pan-y', tips: true});
    mv.onPick = n => { if (n !== name) location.hash = NB.href(n); };
    mv.canvas.style.cursor = ns.length ? 'pointer' : 'default';
    scene();
    return () => mv.destroy();
  }

  /* =============== PLAY =============== */
  function play(app, arg) {
    let skill = arg === 'capitals' ? 'capitals' : arg === 'outlines' ? 'outline' : arg === 'flags' ? 'flags' : 'borders', region = arg === 'weak' ? 'weak' : 'All', view = readMode(), st = null, streak = NB.store.streak();
    const forced = arg && /^[a-z]{3}$/.test(arg) ? NB.byCode[arg] : null;
    app.innerHTML = `<div class="fill"><div class="play">
      <div class="play-map" id="pm"><div class="hud"><div class="pill" id="hl"></div><div class="pill" id="hr"></div></div></div>
      <aside class="panel">
        <div id="skillseg"></div>
        <details class="opts"><summary>Options: region &amp; choose a country</summary><div class="opts-body">
          <div><label>Region</label><div id="regs"></div></div>
          <div><label>Choose the country</label><div class="pickrow"><input id="pick" type="text" placeholder="Type a country…" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Choose the mystery country"><button class="btn" id="rand" type="button">Random</button><div class="psugg" id="psugg"></div></div></div>
        </div></details>
        <div class="chips" id="chips"></div>
        <div class="msg" id="msg" role="status" aria-live="polite"></div>
        <div id="info"></div>
        <div class="sugg" id="sugg"></div>
        <form class="gform" id="gf" autocomplete="off"><input id="in" type="text" enterkeyhint="go" autocapitalize="off" autocorrect="off" spellcheck="false"><button class="btn primary" type="submit">Guess</button></form>
        <div class="acts"><button class="btn sm" id="hint" type="button">Hint</button><button class="btn sm" id="giveup" type="button">Give up</button><button class="btn primary" id="next" type="button" hidden>Next country →</button></div>
      </aside></div></div>`;
    const el = id => $('#' + id, app), norm = NB.norm;
    if (matchMedia('(min-width:901px)').matches) $('details.opts', app).open = true;
    const mv = new NB.MapView(el('pm'), {pad: {t: 60, b: 26, x: 26}, zoom: true, tips: true});
    const base = () => skill === 'capitals' ? capsList() : (skill === 'outline' || skill === 'flags') ? NB.list : NB.pool;
    const dis = r => r !== 'All' && r !== 'weak' && byRegion(base(), r).length < 5;
    const renderRegs = () => { if (region !== 'All' && region !== 'weak' && dis(region)) region = 'All'; el('regs').replaceChildren(regionTags(region, r => { region = r; newRound(); }, ['weak'], dis)); };
    const SKS = [['borders', 'Neighbours'], ['capitals', 'Capitals'], ['outline', 'Outlines'], ['flags', 'Flags']];
    const sk = seg(SKS, skill, v => { skill = v; renderRegs(); newRound(); }); el('skillseg').append(sk); sk.style.width = '100%'; [...sk.children].forEach(b => b.style.flex = '1');
    viewToggle(el('pm'), view, v => { view = v; saveMode(v); draw(true); });
    renderRegs(); document.title = 'Practice — ' + BRAND;

    const seen = e => NB.store.seen(e.name, skill), weakOf = e => seen(e) && NB.store.box(e.name, skill) <= 2;
    const hasWeak = () => base().some(weakOf);
    const poolList = () => { let l = byRegion(base(), region === 'weak' ? 'All' : region); if (region === 'weak') { const w = l.filter(weakOf); if (w.length) l = w; } return l; };
    const nbrs = () => [...NB.ents.get(st.target).neighbours];
    const revealed = () => st.guessed.concat(st.gaveUp ? nbrs().filter(n => !st.guessed.includes(n)) : []);
    const colorOf = n => (st.colors[n] || (st.colors[n] = NB.COLORS[Object.keys(st.colors).length % NB.COLORS.length]));
    const say = (t, c) => { el('msg').textContent = t; el('msg').className = 'msg ' + (c || ''); };
    const flash = c => { const f = el('gf'); f.classList.remove('shake', 'ok'); void f.offsetWidth; f.classList.add(c); setTimeout(() => f.classList.remove(c), 500); };
    const sceneNow = () => {
      const T = NB.ents.get(st.target), all = nbrs();
      if (skill === 'borders') return {target: st.target, mode: view, rev: view === 'outline' ? [] : revealed().map(n => ({n, color: colorOf(n), missed: !st.guessed.includes(n)})), showName: true};
      return {target: st.target, mode: view, rev: view === 'outline' ? [] : all.map(n => ({n, color: colorFor(all, n)})), showName: skill === 'capitals' || st.done, capital: skill === 'capitals' ? (st.done ? true : 'dot') : st.done};
    };
    function draw(animate, intro) { mv.set(sceneNow(), {animate, intro}); }
    const prompt = () => skill === 'borders' ? `Name the countries that border ${d(st.target)}.` : skill === 'capitals' ? `What is the capital of ${d(st.target)}?` : skill === 'flags' ? 'Which country has this flag?' : 'Which country is this?';
    const ph = {borders: 'Type a neighbouring country…', capitals: 'Type the capital…', outline: 'Type the country…', flags: 'Type the country…'};
    const stageOff = () => { const f = $('.flagstage', el('pm')); if (f) f.remove(); };
    const stageOn = () => { stageOff(); if (skill === 'flags') el('pm').append(h('div', {class: 'flagstage', role: 'img', 'aria-label': 'A mystery flag'}, h('div', {class: 'flagbig'}, NB.flag(st.target)))); };

    function newRound(chosen) {
      if (typeof chosen !== 'string') chosen = null;
      const target = chosen || NB.pick(poolList(), st && st.target, skill).name;
      st = {target, guessed: [], colors: {}, misses: 0, hints: 0, done: false, gaveUp: false};
      const inp = el('in'); inp.disabled = false; inp.value = ''; inp.placeholder = ph[skill]; inp.setAttribute('aria-label', ph[skill]); el('gf').hidden = false; el('pick').value = ''; el('psugg').innerHTML = ''; el('sugg').innerHTML = ''; el('info').innerHTML = '';
      el('next').hidden = true; el('hint').hidden = false; el('giveup').hidden = false; stageOn();
      say(region === 'weak' && !hasWeak() ? 'No weak countries yet, so here is a random one. Play a few rounds first.' : prompt(), ''); ui(); draw(false, true);
      if (!matchMedia('(pointer:coarse)').matches) inp.focus();
    }
    function ui() {
      const t = NB.ents.get(st.target);
      el('hl').innerHTML = ''; if ((skill === 'outline' || skill === 'flags') && !st.done) el('hl').append('Mystery country'); else el('hl').append(NB.flag(st.target) + ' ', h('b', {}, d(st.target)));
      el('hr').innerHTML = (skill === 'borders' ? `Found <b>${st.guessed.length}/${t.neighbours.size}</b> · ` : '') + shells(Math.max(0, LIVES - st.misses)) + ` · Streak <b>${streak}</b>`;
      const chips = el('chips'); chips.innerHTML = '';
      if (skill === 'borders') for (const n of revealed()) chips.append(h('span', {class: 'chip flat' + (st.guessed.includes(n) ? '' : ' miss')}, h('i', {style: 'background:' + colorOf(n)}), d(n)));
    }
    function finish() {
      st.done = true; stageOff(); el('gf').hidden = true; el('sugg').innerHTML = ''; el('next').hidden = false; el('hint').hidden = true; el('giveup').hidden = true; el('in').blur();
      if (skill !== 'borders') { el('info').innerHTML = NB.capitalCard(st.target); }
    }
    function endRound(clean) { NB.store.record(st.target, clean, skill); streak = clean ? streak + 1 : 0; NB.store.setStreak(streak); }
    function win(msg) { NB.fx.burst('ok'); endRound(!st.misses && !st.hints); finish(); say(msg, 'good'); ui(); draw(true); }
    const capOk = txt => { const nt = norm(txt), T = NB.ents.get(st.target).meta; return !!nt && [T.cap, ...T.caps].some(c => { const nc = norm(c); return nc === nt || (nc.length >= 6 && lev(nc, nt) <= 1); }); };
    function guess(text) {
      if (!st || st.done || !norm(text)) return;
      const t = NB.ents.get(st.target);
      if (skill === 'capitals') {
        if (capOk(text)) return win(`Correct! ${t.meta.cap} is the capital of ${d(st.target)}.`);
        st.misses++; say(`That’s not it. Try again, or tap Hint.`, 'bad'); flash('shake'); lose(); return;
      }
      const cands = NB.resolve(text);
      if (!cands.length) { say(`I don’t know a country called “${text.trim()}”.`, 'bad'); flash('shake'); return; }
      if (skill === 'outline' || skill === 'flags') {
        if (cands.includes(st.target)) return win(`Yes, it’s ${d(st.target)}.`);
        st.misses++; say(`Not ${d(cands[0])}. Try again, or tap Hint.`, 'bad'); flash('shake'); lose(); return;
      }
      const pick = cands.find(c => t.neighbours.has(c)) || cands.find(c => st.guessed.includes(c)) || cands[0];
      if (pick === st.target) { say('That’s the mystery country itself — name its neighbours.', 'bad'); flash('shake'); return; }
      if (st.guessed.includes(pick)) { say(`You already found ${d(pick)}.`, ''); return; }
      if (!t.neighbours.has(pick)) { st.misses++; say(`${d(pick)} doesn’t border ${d(st.target)}.`, 'bad'); flash('shake'); lose(); return; }
      st.guessed.push(pick); colorOf(pick); el('in').value = ''; el('sugg').innerHTML = ''; flash('ok');
      if (st.guessed.length === t.neighbours.size) {
        const clean = !st.misses && !st.hints; endRound(clean); finish();
        say(`Cleared! ${d(st.target)} has ${t.neighbours.size} ${plural(t.neighbours.size, 'neighbour', 'neighbours')}${st.misses ? ` — ${st.misses} ${plural(st.misses, 'miss', 'misses')}` : ' — no misses'}.`, 'good');
      } else say(`${d(pick)} ✓`, 'good');
      ui(); draw(true); mv.pulse(pick);
    }
    el('gf').addEventListener('submit', e => { e.preventDefault(); guess(el('in').value); });
    el('in').addEventListener('input', () => {
      const box = el('sugg'); box.innerHTML = ''; const v = el('in').value; if (norm(v).length < 2) return;
      if (skill === 'capitals') { const nv = norm(v); const caps = [...new Set(NB.list.flatMap(e => e.meta.caps).filter(c => norm(c).startsWith(nv)))].slice(0, 4); for (const c of caps) box.append(h('button', {type: 'button', onclick: () => guess(c)}, c)); return; }
      for (const n of NB.suggest(v, NB.list, 4)) box.append(h('button', {type: 'button', onclick: () => guess(d(n))}, d(n)));
    });
    el('next').onclick = () => newRound();
    el('rand').onclick = () => newRound();
    function out() { giveUp(true); }
    function lose() { ui(); const hr = el('hr'); hr.classList.remove('hit'); void hr.offsetWidth; hr.classList.add('hit'); if (LIVES - st.misses <= 0) out(); }
    el('giveup').onclick = () => giveUp(false);
    function giveUp(auto) {
      if (st.done) return; endRound(false); st.gaveUp = true; finish();
      const T = NB.ents.get(st.target).meta; const pre = auto ? 'Your shells are cracked. ' : '';
      say(pre + (skill === 'capitals' ? `The capital of ${d(st.target)} is ${T.caps.join(' / ')}.` : (skill === 'outline' || skill === 'flags') ? `It was ${d(st.target)}.` : `It was ${d(st.target)}. Missed neighbours are dashed.`), ''); ui(); draw(true);
      if (skill === 'borders') for (const n of revealed()) if (!st.guessed.includes(n)) mv.pulse(n);
    }
    el('hint').onclick = () => {
      if (st.done) return; st.hints++; const T = NB.ents.get(st.target);
      if (skill === 'capitals') { const c = T.meta.cap; say(st.hints === 1 ? `It starts with “${c[0]}” and has ${c.length} letters.` : `It starts with “${c.slice(0, 3)}”.`, ''); ui(); return; }
      if (skill === 'outline' || skill === 'flags') { say(st.hints === 1 ? `It’s in ${T.meta.sr || T.meta.r}.` : `It starts with “${d(st.target)[0]}”.`, ''); ui(); return; }
      const left = nbrs().filter(n => !st.guessed.includes(n)); const n = d(left[NB.rand(left.length)]);
      say(`A neighbour starts with “${n[0]}” (${n.length} letters).`, ''); ui();
    };
    const pk = el('pick'), ps = el('psugg');
    pk.addEventListener('input', () => {
      ps.innerHTML = ''; if (!norm(pk.value)) return;
      for (const n of NB.suggest(pk.value, base(), 6)) ps.append(h('button', {type: 'button', onclick: () => choose(n)}, NB.flag(n) + ' ' + d(n)));
    });
    pk.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const c = NB.resolve(pk.value); if (c.length) choose(c[0]); else if (ps.firstChild) ps.firstChild.click(); } });
    function choose(n) { if (skill === 'borders' && !NB.ents.get(n).neighbours.size) { say(`${d(n)} has no land neighbours — pick another.`, 'bad'); ps.innerHTML = ''; return; } newRound(n); }
    const away = e => { if (!e.target.closest('.pickrow')) ps.innerHTML = ''; };
    document.addEventListener('click', away);
    const onKey = e => { if (e.key === 'Enter' && st && st.done && document.activeElement === document.body) newRound(); };
    document.addEventListener('keydown', onKey);
    newRound(forced && (skill !== 'borders' || NB.ents.get(forced).neighbours.size) ? forced : null);
    window.__play = {guess, get st() { return st; }, newRound};
    return () => { mv.destroy(); document.removeEventListener('click', away); document.removeEventListener('keydown', onKey); };
  }

  /* =============== QUIZ =============== */
  function quiz(app, arg) {
    const QT = ['borders', 'outline', 'tf', 'capitals', 'flags']; let type = QT.includes(arg) ? arg : (QT.includes(lsGet('tl_quiz_type', '')) ? lsGet('tl_quiz_type', '') : 'borders'), region = REGS.includes(lsGet('tl_quiz_region', 'All')) ? lsGet('tl_quiz_region', 'All') : 'All', mv = null; const N = 10;
    const TYPES = [['borders', 'Which one borders…?', 'Pick the country that really touches the one on the map.'],
      ['outline', 'Name that outline', 'Identify a country from its shape alone.'],
      ['tf', 'Yes or no', 'Do these two countries share a border?'],
      ['capitals', 'Capitals', 'Name the capital of a country, or the country that has a capital.'],
      ['flags', 'Name that flag', 'Identify a country from its flag alone.']];
    const skillOf = () => type === 'outline' ? 'outline' : type === 'capitals' ? 'capitals' : type === 'flags' ? 'flags' : 'borders';
    document.title = 'Quiz — ' + BRAND;
    const root = h('div', {class: 'wrap'}); app.append(root);
    const cleanup = () => { if (mv) { mv.destroy(); mv = null; } };

    function setup() {
      cleanup(); root.innerHTML = '';
      const regBox = h('div');
      const baseFor = () => type === 'capitals' ? capsList() : (type === 'outline' || type === 'flags') ? NB.list : NB.pool;
      const renderRegs = () => { const dis = r => r !== 'All' && byRegion(baseFor(), r).length < 5; if (region !== 'All' && dis(region)) region = 'All'; regBox.replaceChildren(regionTags(region, r => { region = r; }, null, dis)); };
      const typesEl = h('div', {class: 'types'});
      for (const [k, t, s] of TYPES) typesEl.append(h('button', {class: 'type', type: 'button', 'aria-pressed': k === type, 'data-k': k, onclick: () => { type = k; [...typesEl.children].forEach(x => x.setAttribute('aria-pressed', x.dataset.k === k)); renderRegs(); }}, h('b', {}, t), h('span', {}, s)));
      renderRegs();
      root.append(h('div', {class: 'qwrap'}, h('div', {class: 'eyebrow'}, 'Quiz'), h('h1', {style: 'font-size:clamp(30px,5vw,44px);margin:4px 0 6px'}, 'Test yourself'),
        h('p', {class: 'lead'}, N + ' questions per round. Countries you miss are asked more often next time.'), h('p', {class: 'livesnote'}, '🐢 You have ' + LIVES + ' shells (lives). Each wrong answer cracks one. If all ' + LIVES + ' crack, the round ends early.'), typesEl,
        h('div', {class: 'eyebrow', style: 'margin-bottom:8px'}, 'Region'), regBox,
        h('div', {style: 'margin-top:22px'}, h('button', {class: 'btn primary', onclick: start}, 'Start quiz →'))));
    }
    function gen(t) {
      const T = NB.ents.get(t), ns = [...T.neighbours];
      if (type === 'borders') {
        const correct = ns[NB.rand(ns.length)], far = NB.nearest(t, 14, e => !T.neighbours.has(e.name) && e.name !== t);
        return {t, correct, opts: NB.shuffle([correct, ...NB.shuffle(far.slice(0, 10)).slice(0, 3)])};
      }
      if (type === 'outline' || type === 'flags') { const near = NB.nearest(t, 10); return {t, correct: t, opts: NB.shuffle([t, ...NB.shuffle(near).slice(0, 3)])}; }
      if (type === 'capitals') {
        const cap = x => NB.ents.get(x).meta.cap, rev = Math.random() < .4;
        const near = NB.nearest(t, 16, e => e.meta.cap && e.meta.cap !== cap(t)), d3s = NB.shuffle(near.slice(0, 10)).slice(0, 3);
        return rev ? {t, rev, correct: t, opts: NB.shuffle([t, ...d3s])} : {t, rev, correct: cap(t), opts: NB.shuffle([cap(t), ...d3s.map(cap)])};
      }
      const yes = Math.random() < .5, b = yes ? ns[NB.rand(ns.length)] : NB.shuffle(NB.nearest(t, 12, e => !T.neighbours.has(e.name)))[0];
      return {t, b, correct: yes ? 'yes' : 'no'};
    }
    let qs, i, score, misses, lives, view = readMode(), revealFn = null;
    function start() {
      const base = byRegion((type === 'outline' || type === 'flags') ? NB.list : type === 'capitals' ? capsList() : NB.pool, region), used = new Set(); qs = [];
      while (qs.length < Math.min(N, base.length)) { const e = NB.pick(base.filter(x => !used.has(x.name)), null, skillOf()); used.add(e.name); qs.push(gen(e.name)); }
      try { localStorage.setItem('tl_quiz_type', type); localStorage.setItem('tl_quiz_region', region); } catch (e) {}
      i = 0; score = 0; lives = LIVES; misses = []; show();
    }
    function show() {
      cleanup(); root.innerHTML = '';
      const q = qs[i], T = NB.ents.get(q.t); let answered = false;
      const mapEl = h('div', {class: 'qmap'}), fb = h('div', {class: 'fb', hidden: true}), next = h('button', {class: 'btn primary', style: 'margin-top:12px;width:100%', hidden: true, onclick: () => { i++; i < qs.length && lives > 0 ? show() : done(); }}, i === qs.length - 1 ? 'See results' : 'Next question →');
      const optsEl = h('div', {class: 'opts4'});
      const text = type === 'capitals' ? (q.rev ? [h('b', {}, T.meta.cap), ' is the capital of which country?'] : ['What is the capital of ', h('b', {}, d(q.t)), '?']) : type === 'borders' ? [`Which of these borders `, h('b', {}, d(q.t)), '?'] : type === 'outline' ? ['Which country is this?'] : type === 'flags' ? ['Which country has this flag?'] : ['Does ', h('b', {}, d(q.t)), ' share a border with ', h('b', {}, d(q.b)), '?'];
      root.append(h('div', {class: 'qwrap'},
        h('div', {style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px'}, h('span', {class: 'eyebrow'}, `Question ${i + 1} of ${qs.length}`), h('span', {class: 'eyebrow', html: shells(lives) + ` &nbsp;${lives} left · Score ${score}`})),
        h('div', {class: 'bar'}, h('i', {style: `width:${i / qs.length * 100}%`})), h('div', {style: 'height:14px'}), mapEl, h('div', {class: 'q'}, text), optsEl, fb, next));
      mv = new NB.MapView(mapEl, {pad: {t: 22, b: 22, x: 22}, zoom: true, touch: 'pan-y', tips: type === 'capitals'}); revealFn = null;
      viewToggle(mapEl, view, v => { view = v; saveMode(v); if (revealFn) revealFn(); });
      const ns = [...T.neighbours], rev = ns.map(n => ({n, color: colorFor(ns, n)}));
      mv.set(type === 'outline' || type === 'flags' || (type === 'capitals' && q.rev) ? {target: q.t, mode: 'outline', showName: false} : {target: q.t, mode: 'outline', showName: true}, {intro: true});
      if ((type === 'capitals' && q.rev) || type === 'flags') mapEl.hidden = true;
      if (type === 'flags') mapEl.before(h('div', {class: 'flagquiz', role: 'img', 'aria-label': 'A mystery flag'}, h('div', {class: 'flagbig'}, NB.flag(q.t))));
      function answer(val, btn) {
        if (answered) return; answered = true;
        const ok = val === q.correct; NB.fx.burst(ok ? 'ok' : 'bad'); if (ok) score++; else { misses.push(q.t); lives--; if (lives <= 0) next.textContent = 'See results'; } NB.store.record(q.t, ok, skillOf()); streakBump(ok);
        [...optsEl.children].forEach(b => { b.disabled = true; if (b.dataset.v === q.correct) b.classList.add('right'); else if (b === btn) b.classList.add('wrong'); });
        let msg;
        if (type === 'borders') { msg = [`${d(q.correct)} borders ${d(q.t)}. `, `All neighbours: ${ns.map(d).sort().join(', ')}.`]; revealFn = () => mv.set({target: q.t, mode: view, rev: view === 'outline' ? [] : rev, showName: true}); }
        else if (type === 'capitals') { msg = [`${T.meta.caps.join(' / ')} ${T.meta.caps.length > 1 ? 'are capitals' : 'is the capital'} of ${d(q.t)}.`]; mapEl.hidden = false; revealFn = () => mv.set({target: q.t, mode: view, rev: view === 'outline' ? [] : rev, showName: true, capital: true}); }
        else if (type === 'outline' || type === 'flags') { if (type === 'flags') { mapEl.hidden = false; const fq = $('.flagquiz', root); if (fq) fq.classList.add('small'); } msg = [`That’s ${NB.flag(q.t)} ${d(q.t)} (${T.meta.r}). `, ns.length ? `It borders ${ns.length} ${plural(ns.length, 'country', 'countries')}.` : 'It has no land borders.']; revealFn = () => mv.set({target: q.t, mode: view, rev: view === 'outline' ? [] : rev, showName: true}); }
        else { const real = T.neighbours.has(q.b); msg = [real ? `Yes — ${d(q.t)} and ${d(q.b)} share a border.` : `No — ${d(q.b)} doesn’t touch ${d(q.t)}. `, real ? '' : `${d(q.t)}’s neighbours: ${ns.map(d).sort().join(', ')}.`]; revealFn = () => mv.set({target: q.t, mode: view, rev: view === 'outline' ? [] : [{n: q.b, color: NB.COLORS[0]}], showName: true}); }
        if (revealFn) revealFn(); fb.hidden = false; fb.className = 'fb ' + (ok ? 'good' : 'bad'); fb.replaceChildren(h('b', {class: ok ? 'g' : 'r'}, ok ? 'Correct! ' : 'Not quite. '), ...msg);
        next.hidden = false; next.scrollIntoView({block: 'nearest', behavior: 'smooth'});
      }
      const choices = type === 'tf' ? [['yes', 'Yes, they border'], ['no', 'No, they don’t']] : type === 'capitals' && !q.rev ? q.opts.map(c => [c, c]) : q.opts.map(n => [n, (type !== 'flags' && NB.flag(n) ? NB.flag(n) + ' ' : '') + d(n)]);
      for (const [v, label] of choices) { const b = h('button', {class: 'opt', type: 'button', 'data-v': v, onclick: () => answer(v, b)}, label); optsEl.append(b); }
      if (type === 'tf') optsEl.style.gridTemplateColumns = '1fr 1fr';
    }
    function done() {
      cleanup(); root.innerHTML = ''; const pct = score / qs.length;
      const msg = lives <= 0 ? 'Your shells are cracked. These will come back until they stick.' : pct === 1 ? 'Perfect round!' : pct >= .8 ? 'Excellent work.' : pct >= .5 ? 'Solid — keep going.' : 'Good start — these will come back so they stick.';
      root.append(h('div', {class: 'qwrap', style: 'text-align:center;padding-top:20px'}, h('div', {class: 'eyebrow'}, 'Round complete'), h('div', {class: 'score-big'}, `${score}/${i < qs.length ? i : qs.length}`), h('p', {class: 'lead', style: 'margin:0 auto 18px'}, msg),
        misses.length ? h('div', {class: 'card', style: 'text-align:left;margin-bottom:18px'}, h('div', {class: 'eyebrow', style: 'margin-bottom:10px'}, 'Review these'), h('div', {class: 'row'}, [...new Set(misses)].map(n => cLink(n)))) : null,
        h('div', {class: 'row', style: 'justify-content:center'}, h('button', {class: 'btn primary', onclick: start}, 'Play again'), h('button', {class: 'btn', onclick: setup}, 'Change quiz'), h('a', {class: 'btn', href: '#progress'}, 'See progress'))));
    }
    setup();
    return cleanup;
  }


  /* =============== SHELL EXTRAS =============== */
  const STAGES = [['Egg', 0, '🥚'], ['Hatchling', 3, '🐣'], ['Swimmer', 15, '🌊'], ['Voyager', 40, '🧭'], ['Elder', 100, '👑']];
  const lsGet = (k, f) => { try { const v = localStorage.getItem(k); return v == null ? f : v; } catch (e) { return f; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const poolFor = sk => sk === 'borders' ? NB.pool : sk === 'capitals' ? NB.list.filter(e => e.meta.caps.length === 1) : NB.list;
  const masteredIn = sk => poolFor(sk).filter(e => NB.store.seen(e.name, sk) && NB.store.box(e.name, sk) >= 4).length;
  const seenIn = sk => poolFor(sk).filter(e => NB.store.seen(e.name, sk)).length;
  const totalMastered = () => ['borders', 'capitals', 'outline', 'flags'].reduce((a, sk) => a + masteredIn(sk), 0);
  const getSkin = tm => { const k = lsGet('turtlas-skin', 'classic'); const f = SKINS.find(x => x[0] === k); return f && tm >= f[2] ? k : 'classic'; };
  const setSkin = k => lsSet('turtlas-skin', k);
  const DKEY = 'turtlas-daily-v1';
  const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dailyLoad = () => { try { const o = JSON.parse(lsGet(DKEY, 'null')); return o && o.days ? o : {days: {}}; } catch (e) { return {days: {}}; } };
  const dailyStreak = o => { let n = 0; const d = new Date(); if (!o.days[dayKey(d)]) d.setDate(d.getDate() - 1); while (o.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); } return n; };
  const weekRow = () => { const D = dailyLoad(), out = [], t = new Date(); for (let i = 6; i >= 0; i--) { const x = new Date(t.getFullYear(), t.getMonth(), t.getDate() - i), r = D.days[dayKey(x)]; out.push(h('div', {class: 'wd' + (r ? (r.score >= 3 ? ' ok' : ' low') : '') + (i === 0 ? ' today' : ''), title: dayKey(x)}, h('span', {}, 'SMTWTFS'[x.getDay()]), h('i', {}, r ? String(r.score) : ''))); } return h('div', {class: 'week', role: 'img', 'aria-label': 'Your last 7 days of Daily Swims'}, out); };
  const fmtYmd = y => `${+y.slice(6)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+y.slice(4, 6) - 1]} ${y.slice(0, 4)}`;
  const achievements = () => {
    const D = dailyLoad(), days = Object.values(D.days), st = dailyStreak(D), best = NB.store.best ? NB.store.best() : 0;
    const regionDone = NB.REGIONS.some(r => { const l = NB.list.filter(e => e.meta.r === r); return l.length && l.every(e => NB.store.seen(e.name, 'outline') && NB.store.box(e.name, 'outline') >= 4); });
    return [
      {icon: '🐢', name: 'First swim', desc: 'Finish a Daily Swim.', on: days.length >= 1},
      {icon: '🔥', name: 'Three tides', desc: 'Swim 3 days in a row.', on: st >= 3 || (D.bestStreak || 0) >= 3},
      {icon: '🌊', name: 'Week of waves', desc: 'Swim 7 days in a row.', on: st >= 7 || (D.bestStreak || 0) >= 7},
      {icon: '💎', name: 'Flawless shell', desc: 'Score 5/5 on a Daily Swim.', on: days.some(x => x.score === 5)},
      {icon: '🚩', name: 'Flag fan', desc: 'Try 20 different flags.', on: seenIn('flags') >= 20},
      {icon: '🏛️', name: 'Capital collector', desc: 'Try 20 different capitals.', on: seenIn('capitals') >= 20},
      {icon: '🧭', name: 'Border buff', desc: 'Try 20 countries in Neighbours.', on: seenIn('borders') >= 20},
      {icon: '🗺️', name: 'Outline eye', desc: 'Try 20 different outlines.', on: seenIn('outline') >= 20},
      {icon: '⚡', name: 'Unbreakable', desc: 'A streak of 10 correct in a row.', on: best >= 10},
      {icon: '🌍', name: 'Region master', desc: 'Master every outline in a region.', on: regionDone},
      {icon: '⛵', name: 'Sea sailor', desc: 'Get 10 seas or oceans right.', on: pCountPrefix('s-') >= 10},
      {icon: '🏞️', name: 'River runner', desc: 'Get 10 rivers or lakes right.', on: pCountPrefix('r-') + pCountPrefix('l-') >= 10},
      {icon: '🏔️', name: 'Peak seeker', desc: 'Get 10 mountain ranges right.', on: pCountPrefix('m-') >= 10}
    ];
  };

  /* =============== DAILY SWIM =============== */
  function daily(app, ch) {
    const key = dayKey(), D = dailyLoad(), ymd = key.replace(/-/g, ''), chal = ch && /^[0-5]-\d{8}$/.test(ch) ? {s: +ch[0], ymd: ch.slice(2)} : null, sameDay = !!chal && chal.ymd === ymd;
    const chBanner = () => !chal ? null : h('div', {class: 'chbanner'}, h('b', {}, '🐢 A friend challenged you!'), h('span', {}, sameDay ? `They scored ${chal.s}/5 on today's swim. Can you beat it?` : `They scored ${chal.s}/5 on ${fmtYmd(chal.ymd)}. Today's swim has new questions: play it, then send your own score back.`));
    const cmp = rec => !sameDay ? null : h('p', {class: 'chcmp'}, rec.score > chal.s ? `🏆 You beat your friend! ${rec.score}/5 vs ${chal.s}/5.` : rec.score === chal.s ? `🤝 A tie: you both scored ${chal.s}/5.` : `Your friend wins ${chal.s}/5 to ${rec.score}/5. Rematch tomorrow?`);
    let mv = null, lives = 3, qi = 0, score = 0, grid = [], qs = [];
    document.title = 'Daily Swim — ' + BRAND;
    const root = h('div', {class: 'wrap'}); app.append(root);
    const cleanup = () => { if (mv) { mv.destroy(); mv = null; } };
    const seed = str => { let a = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { a = Math.imul(a ^ str.charCodeAt(i), 3432918353); a = a << 13 | a >>> 19; } return () => { a = Math.imul(a ^ a >>> 16, 2246822507); a = Math.imul(a ^ a >>> 13, 3266489909); return ((a ^= a >>> 16) >>> 0) / 4294967296; }; };
    const rnd = seed('turtlas-' + key);
    const shuf = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    function build() {
      const kinds = shuf(['outline', 'flags', 'capitals', 'outline', 'flags']), used = new Set(), cl = shuf(capsList()), ol = shuf(NB.list);
      return kinds.map(kind => {
        const src = kind === 'capitals' ? cl : ol, e = src.find(x => !used.has(x.name)); used.add(e.name); const t = e.name, T = NB.ents.get(t);
        if (kind === 'capitals') { const near = shuf(NB.nearest(t, 16, x => x.meta.cap && x.meta.cap !== T.meta.cap).slice(0, 10)).slice(0, 3); return {kind, t, correct: T.meta.cap, opts: shuf([T.meta.cap, ...near.map(x => NB.ents.get(x).meta.cap)])}; }
        const near = shuf(NB.nearest(t, 10).slice(0, 10)).slice(0, 3); return {kind, t, correct: t, opts: shuf([t, ...near])};
      });
    }
    function intro() {
      const st = dailyStreak(D);
      root.replaceChildren(h('div', {class: 'qwrap', style: 'text-align:center;padding-top:16px'}, h('div', {class: 'tstage big', html: MASCOT}), h('div', {class: 'eyebrow'}, 'Daily Swim · ' + key), h('h1', {style: 'font-size:clamp(30px,6vw,46px);margin:4px 0 8px'}, 'Five questions. Three shells.'),
        h('p', {class: 'lead', style: 'margin:0 auto 14px'}, 'Everyone gets the same five questions today: outlines, flags and capitals. Lose all three shells and the swim ends. Share your result with a friend.'),
        h('div', {style: 'margin-bottom:16px'}, h('span', {html: shells(3, 3)})), st ? h('p', {style: 'color:var(--cream)'}, `🔥 ${st}-day streak`) : null,
        weekRow(), chBanner(), h('button', {class: 'btn primary', onclick: () => { qs = build(); qi = 0; show(); }}, 'Start swimming →')));
    }
    function show() {
      cleanup(); const q = qs[qi], T = NB.ents.get(q.t); let answered = false;
      const mapEl = h('div', {class: 'qmap'}), fb = h('div', {class: 'fb', hidden: true}), optsEl = h('div', {class: 'opts4'});
      const next = h('button', {class: 'btn primary', style: 'margin-top:12px;width:100%', hidden: true, onclick: () => { qi++; qi < qs.length && lives > 0 ? show() : finish(); }}, qi === qs.length - 1 ? 'See result' : 'Next →');
      const text = q.kind === 'capitals' ? ['What is the capital of ', h('b', {}, d(q.t)), '?'] : q.kind === 'flags' ? ['Which country has this flag?'] : ['Which country is this?'];
      root.replaceChildren(h('div', {class: 'qwrap'}, h('div', {style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px'}, h('span', {class: 'eyebrow'}, `Swim ${qi + 1} of ${qs.length}`), h('span', {class: 'eyebrow', html: shells(lives, 3) + ` &nbsp;${score}/${qs.length}`})),
        h('div', {class: 'bar'}, h('i', {style: `width:${qi / qs.length * 100}%`})), h('div', {style: 'height:14px'}),
        q.kind === 'flags' ? h('div', {class: 'flagquiz', role: 'img', 'aria-label': 'A mystery flag'}, h('div', {class: 'flagbig'}, NB.flag(q.t))) : null, mapEl, h('div', {class: 'q'}, text), optsEl, fb, next));
      mv = new NB.MapView(mapEl, {pad: {t: 22, b: 22, x: 22}, zoom: true, touch: 'pan-y'});
      mv.set({target: q.t, mode: 'outline', showName: q.kind === 'capitals'}, {intro: true}); if (q.kind === 'flags') mapEl.hidden = true;
      const ans = (val, btn) => {
        if (answered) return; answered = true; const ok = val === q.correct; if (ok) { score++; grid.push('🟩'); } else { lives--; grid.push('🟥'); }
        NB.store.record(q.t, ok, q.kind === 'capitals' ? 'capitals' : q.kind === 'flags' ? 'flags' : 'outline'); streakBump(ok);
        [...optsEl.children].forEach(b => { b.disabled = true; if (b.dataset.v === q.correct) b.classList.add('right'); else if (b === btn) b.classList.add('wrong'); });
        mapEl.hidden = false; mv.set({target: q.t, mode: 'outline', showName: true, capital: q.kind === 'capitals'});
        fb.hidden = false; fb.className = 'fb ' + (ok ? 'good' : 'bad');
        fb.replaceChildren(h('b', {class: ok ? 'g' : 'r'}, ok ? 'Correct! ' : 'Not quite. '), q.kind === 'capitals' ? `${T.meta.caps.join(' / ')} is the capital of ${d(q.t)}.` : `${NB.flag(q.t)} ${d(q.t)} (${T.meta.r}).`);
        const hr = root.querySelector('.eyebrow:last-child'); if (hr) hr.innerHTML = shells(lives, 3) + ` &nbsp;${score}/${qs.length}`;
        if (lives <= 0) next.textContent = 'See result'; next.hidden = false; next.scrollIntoView({block: 'nearest', behavior: 'smooth'});
      };
      for (const v of q.opts) { const label = q.kind === 'capitals' ? v : (q.kind === 'flags' ? d(v) : (NB.flag(v) + ' ' + d(v))); const b = h('button', {class: 'opt', type: 'button', 'data-v': v, onclick: () => ans(v, b)}, label); optsEl.append(b); }
    }
    function finish() {
      cleanup(); while (grid.length < qs.length) grid.push('⬛');
      const rec = {score, grid: grid.join(''), lives}; D.days[key] = rec; const st = dailyStreak(D); D.bestStreak = Math.max(D.bestStreak || 0, st); lsSet(DKEY, JSON.stringify(D)); result(rec);
    }
    function result(rec) {
      const st = dailyStreak(D), share = `Turtlas Daily Swim ${key}\n🐢 ${rec.score}/5  ${rec.grid}\nBeat me: ${location.href.split('#')[0]}#daily-${rec.score}-${ymd}`;
      const left = () => { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n; return `${Math.floor(m / 36e5)}h ${Math.floor(m % 36e5 / 6e4)}m`; };
      const msg = rec.score === 5 ? 'Flawless shell!' : rec.score >= 3 ? 'Nice swimming.' : 'The tide was rough today. Try again tomorrow.';
      const btn = h('button', {class: 'btn primary', type: 'button'}, 'Share result');
      btn.onclick = async () => { try { if (navigator.share) await navigator.share({text: share}); else { await navigator.clipboard.writeText(share); btn.textContent = 'Copied ✓'; } } catch (e) { btn.textContent = 'Select the text below to copy'; } };
      root.replaceChildren(h('div', {class: 'qwrap', style: 'text-align:center;padding-top:16px'}, h('div', {class: 'eyebrow'}, 'Daily Swim · ' + key), h('div', {class: 'score-big'}, `${rec.score}/5`), h('div', {style: 'font-size:30px;letter-spacing:4px;margin:4px 0 10px'}, rec.grid), h('p', {class: 'lead', style: 'margin:0 auto 6px'}, msg),
        h('p', {style: 'color:var(--cream)'}, `🔥 ${st}-day streak`), h('pre', {class: 'sharebox'}, share),
        h('div', {class: 'row', style: 'justify-content:center'}, btn, h('a', {class: 'btn', href: '#play'}, 'Keep practising'), h('a', {class: 'btn', href: '#progress'}, 'My shell')), cmp(rec), weekRow(), h('p', {style: 'color:var(--mute);margin-top:14px'}, `Next swim in ${left()}`)));
    }
    if (D.days[key]) result(D.days[key]); else intro();
    return cleanup;
  }

  /* =============== PHYSICAL GEOGRAPHY: seas, rivers, lakes, mountains =============== */
  const PKEY = 'turtlas-phys-v1';
  const PHYS = {
    seas: {title: 'Seas & oceans', icon: '🌊', layer: 'sea', noun: 'sea, gulf or ocean', touch: 'Borders', verb: 'Find'},
    rivers: {title: 'Rivers', icon: '🏞️', layer: 'river', noun: 'river', touch: 'Flows through', verb: 'Trace'},
    lakes: {title: 'Lakes', icon: '💧', layer: 'lake', noun: 'lake', touch: 'Found in', verb: 'Find'},
    mts: {title: 'Mountain ranges', icon: '⛰️', layer: 'mts', noun: 'mountain range', touch: 'Found in', verb: 'Find'}
  };
  const GROUPS = {seas: ['seas'], rivers: ['rivers', 'lakes'], lakes: ['rivers', 'lakes'], mountains: ['mts']};
  const GTITLE = {seas: 'Seas & oceans', rivers: 'Rivers & lakes', lakes: 'Rivers & lakes', mountains: 'Mountain ranges'};
  const TYPES = {ocean: 'Ocean', sea: 'Sea', gulf: 'Gulf', bay: 'Bay', strait: 'Strait', channel: 'Channel', river: 'River', lake: 'Lake', mountains: 'Mountain range'};
  let GEO = null;
  const loadGeo = async () => { if (GEO) return GEO; const el = document.getElementById('d-geo'); GEO = el ? JSON.parse(el.textContent) : await fetch('geo.json').then(r => r.json()); return GEO; };
  const pLoad = () => { try { return JSON.parse(lsGet(PKEY, '{}')) || {}; } catch (e) { return {}; } };
  const pRec = (id, ok) => { const o = pLoad(), r = o[id] || {c: 0, w: 0}; if (ok) r.c++; else r.w++; r.l = ok ? 1 : 0; o[id] = r; lsSet(PKEY, JSON.stringify(o)); };
  const pMastered = r => !!r && r.c >= 2 && r.l === 1;
  const pCountPrefix = p => Object.keys(pLoad()).filter(k => k.startsWith(p) && pLoad()[k].c >= 1).length;

  function phys(app, route, sub) {
    const grp = GROUPS[route] || ['seas']; let kind = route === 'lakes' ? 'lakes' : grp[0], mode = sub === 'practice' ? 'find' : sub === 'play' ? 'name' : 'explore', tier = 1, G = null, wm = null;
    document.title = GTITLE[route] + ' — ' + BRAND;
    const root = h('div', {class: 'wrap'}, h('div', {html: NB.loader('Loading the map…')})); app.append(root);
    const cleanup = () => { if (wm) { wm.destroy(); wm = null; } };
    const byD = new Map(NB.list.map(e => [d(e.name), e.name]));
    const chipFor = n => byD.has(n) ? cLink(byD.get(n)) : h('span', {class: 'chip'}, n);
    const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    loadGeo().then(g => { if (root.isConnected) { G = g; draw(); } }).catch(() => { root.replaceChildren(h('p', {}, 'The map data could not be loaded. Please refresh the page.')); });
    return cleanup;

    function draw() {
      cleanup(); const items = G[kind], cfg = PHYS[kind], recs = pLoad();
      const mapEl = h('div', {class: 'pmap'}), panel = h('div', {class: 'ppanel'}), below = h('div', {class: 'pbelow'});
      const tabs = (list, cur, fn) => h('div', {class: 'ptabs', role: 'tablist'}, list.map(([k, t]) => h('button', {type: 'button', role: 'tab', 'aria-selected': k === cur ? 'true' : 'false', class: k === cur ? 'on' : '', onclick: () => fn(k)}, t)));
      const kt = grp.length > 1 ? tabs(grp.map(k => [k, PHYS[k].icon + ' ' + PHYS[k].title]), kind, k => { kind = k; mode = 'explore'; draw(); }) : null;
      const mt = tabs([['explore', '📖 Learn'], ['find', '🎯 Practice: find it'], ['name', '🏆 Play: name it']], mode, m => { mode = m; draw(); });
      const tt = mode !== 'explore' ? h('div', {class: 'ptabs'}, h('span', {class: 'eyebrow', style: 'align-self:center;margin-right:4px'}, 'Difficulty'), [[1, 'Big ones'], [2, 'All ' + items.length]].map(([k, t]) => h('button', {type: 'button', class: k === tier ? 'on' : '', onclick: () => { tier = k; draw(); }}, t))) : null;
      const done = items.filter(i => pMastered(recs[i.id])).length;
      root.replaceChildren(h('div', {class: 'page-h'}, h('div', {}, h('div', {class: 'eyebrow'}, 'Physical geography'), h('h1', {}, GTITLE[route]))), mode === 'explore' ? h('p', {class: 'lead', style: 'margin:0 0 6px'}, `${done} of ${items.length} ${cfg.title.toLowerCase()} learned. Get each one right twice to master it.`) : null, kt, mt, tt, panel, h('div', {class: 'pmapwrap'}, mapEl), below);
      wm = new NB.WorldMap(mapEl, {fill: () => `rgba(${NB.ar},.10)`, onHover: () => {}, onClick: e => onTap(e && e.hit ? e.hit.item : null)});
      wm.setLayer({kind: cfg.layer, items, label: cfg.title.toLowerCase()}); if (window.__TURTLAS_TEST) window.__wm = wm;
      let onTap = () => {};
      const sub = it => TYPES[it.t] || '';
      const facts = it => it.c && it.c.length ? h('div', {class: 'row', style: 'margin-top:8px'}, h('span', {style: 'color:var(--mute)'}, cfg.touch + ':'), it.c.map(chipFor)) : null;

      /* ---- Explore ---- */
      if (mode === 'explore') {
        const info = h('div', {class: 'pinfo card'}, h('p', {style: 'color:var(--mute);margin:0'}, `Tap any ${cfg.noun} on the map, or pick one from the list below.`));
        panel.append(info);
        const pick = (it, zoom) => { wm.lselect(it.id); if (zoom) wm.zoomItem(it); info.replaceChildren(h('div', {class: 'eyebrow'}, sub(it)), h('h3', {style: 'margin:2px 0'}, it.n), facts(it)); };
        onTap = it => { if (it) pick(it, false); };
        below.append(h('h2', {style: 'margin:18px 0 10px'}, `All ${items.length} ${cfg.title.toLowerCase()}`), h('div', {class: 'row'}, [...items].sort((a, b) => a.n.localeCompare(b.n)).map(it => h('button', {type: 'button', class: 'chip pchip' + (pMastered(recs[it.id]) ? ' got' : ''), onclick: () => { pick(it, true); mapEl.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }}, (pMastered(recs[it.id]) ? '✓ ' : '') + it.n))));
        if (window.__TURTLAS_TEST) window.__phys = {wm, items, q: () => null};
        return;
      }

      /* ---- Find it / Name it: a round of questions ---- */
      const N = Math.min(10, items.filter(i => i.tier <= tier).length);
      const pool = items.filter(i => i.tier <= tier), r0 = pLoad();
      const qs = shuf(pool).sort((a, b) => (pMastered(r0[a.id]) ? 1 : 0) - (pMastered(r0[b.id]) ? 1 : 0)).slice(0, N);
      let qi = 0, lives = LIVES, score = 0, tries = 0, answered = false, grid = [], missed = [];
      const head = h('div', {class: 'ptop'}), prompt = h('div', {class: 'pq'}), fb = h('div', {class: 'fb', hidden: true}), optsEl = h('div', {class: 'opts4'}), bar = h('div', {class: 'bar'}, h('i', {style: 'width:0%'}));
      const hintBtn = h('button', {type: 'button', class: 'btn', style: 'margin-top:10px', onclick: () => { const q = qs[qi]; fb.hidden = false; fb.className = 'fb'; fb.replaceChildren(h('b', {}, 'Hint: '), `It is a ${sub(q).toLowerCase()}`, q.c && q.c.length ? ` that touches ${q.c.slice(0, 3).map(n => n).join(', ')}.` : '.'); }}, 'Need a hint?');
      const nextBtn = h('button', {type: 'button', class: 'btn primary', style: 'margin-top:12px;width:100%', hidden: true, onclick: () => { qi++; if (qi < qs.length && lives > 0) ask(); else finish(); }}, 'Next →');
      panel.append(h('div', {class: 'qwrap', style: 'max-width:none'}, head, bar, h('div', {style: 'height:8px'}), prompt)); below.append(h('div', {class: 'qwrap', style: 'max-width:none;margin-top:12px'}, optsEl, fb, nextBtn));
      const top = () => { head.replaceChildren(h('span', {class: 'eyebrow'}, `Question ${Math.min(qi + 1, qs.length)} of ${qs.length}`), h('span', {class: 'eyebrow', html: shells(lives) + ` &nbsp;${lives} left · ${score} right`})); bar.firstChild.style.width = (qi / qs.length * 100) + '%'; };
      const reveal = (q, good) => {
        wm.lmark(q.id, good ? '#39ff88' : '#ffd166'); wm.llabel(q.id); wm.lselect(null); wm.zoomItem(q);
        fb.hidden = false; fb.className = 'fb ' + (good ? 'good' : 'bad'); fb.replaceChildren(h('b', {class: good ? 'g' : 'r'}, good ? 'Correct! ' : 'Not quite. '), `${good ? '' : 'It was the '}${q.n}.`, facts(q));
        nextBtn.textContent = (qi === qs.length - 1 || lives <= 0) ? 'See results' : 'Next →'; nextBtn.hidden = false; hintBtn.hidden = true; answered = true; top(); nextBtn.scrollIntoView({block: 'nearest', behavior: 'smooth'});
      };
      const hitShake = () => { const s = head.querySelector('.shells'); if (s) { s.classList.remove('hit'); void s.offsetWidth; s.classList.add('hit'); } };
      const conclude = (q, ok) => { pRec(q.id, ok); streakBump(ok); grid.push(ok ? '🟩' : '🟥'); if (ok) score++; else missed.push(q); };
      function ask() {
        const q = qs[qi]; answered = false; tries = 0; wm.lclear(); fb.hidden = true; nextBtn.hidden = true; hintBtn.hidden = false; top(); optsEl.replaceChildren();
        if (mode === 'find') {
          prompt.replaceChildren(h('div', {class: 'q'}, cfg.verb + ' the ', h('b', {}, q.n), '.'), h('p', {style: 'color:var(--mute);margin:4px 0 0'}, `Tap it on the map. ${sub(q)}.`), hintBtn);
          wm.reset();
          onTap = it => {
            if (answered) return; if (!it) { fb.hidden = false; fb.className = 'fb'; fb.textContent = 'Tap one of the coloured shapes on the map.'; return; }
            if (it.id === q.id) { conclude(q, tries === 0); reveal(q, true); return; }
            lives--; tries++; hitShake(); wm.lmark(it.id, '#ff5d6c'); wm.llabel(it.id); top();
            if (lives <= 0 || tries >= 2) { conclude(q, false); reveal(q, false); }
            else { fb.hidden = false; fb.className = 'fb bad'; fb.replaceChildren(h('b', {class: 'r'}, 'Not that one. '), `That is the ${it.n}. Try again.`); }
          };
        } else {
          prompt.replaceChildren(h('div', {class: 'q'}, 'What is the highlighted ', h('b', {}, sub(q).toLowerCase()), ' called?'), hintBtn);
          wm.lmark(q.id, '#ffd166'); wm.zoomItem(q); onTap = () => {};
          const same = shuf(items.filter(x => x.id !== q.id && x.t === q.t)), other = shuf(items.filter(x => x.id !== q.id && x.t !== q.t));
          const opts = shuf([q, ...same.concat(other).slice(0, 3)]);
          for (const o of opts) { const b = h('button', {class: 'opt', type: 'button', 'data-id': o.id, onclick: () => {
            if (answered) return; const ok = o.id === q.id; if (!ok) { lives--; hitShake(); } conclude(q, ok);
            [...optsEl.children].forEach(x => { x.disabled = true; if (x.dataset.id === q.id) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); }); reveal(q, ok);
          }}, o.n); optsEl.append(b); }
        }
      }
      function finish() {
        below.replaceChildren(); wm.lclear(); wm.reset(); const N2 = qs.length, grid2 = grid.join('') + '⬛'.repeat(Math.max(0, N2 - grid.length)), url = location.href.split('#')[0] + '#' + route;
        const share = `Turtlas · ${cfg.title} (${mode === 'find' ? 'Find it' : 'Name it'})\n${cfg.icon} ${score}/${N2}  ${grid2}\n${url}`;
        const btn = h('button', {class: 'btn', type: 'button'}, 'Share result');
        btn.onclick = async () => { try { if (navigator.share) await navigator.share({text: share}); else { await navigator.clipboard.writeText(share); btn.textContent = 'Copied ✓'; } } catch (e) { btn.textContent = 'Select the text to copy'; } };
        const msg = score === N2 ? 'Flawless!' : score >= N2 * .7 ? 'Smooth sailing.' : 'Keep going, you are learning.';
        panel.replaceChildren(h('div', {class: 'qwrap', style: 'text-align:center;max-width:none'}, h('div', {class: 'eyebrow'}, cfg.title + ' · round complete'), h('div', {class: 'score-big'}, `${score}/${N2}`), h('div', {style: 'font-size:26px;letter-spacing:3px;margin:2px 0 8px'}, grid2), h('p', {class: 'lead', style: 'margin:0 auto 10px'}, msg),
          missed.length ? h('div', {}, h('p', {style: 'color:var(--mute);margin:6px 0'}, 'Practise these next:'), h('div', {class: 'row', style: 'justify-content:center'}, missed.map(m => h('span', {class: 'chip'}, m.n)))) : null,
          h('pre', {class: 'sharebox'}, share), h('div', {class: 'row', style: 'justify-content:center;margin-top:10px'}, h('button', {class: 'btn primary', type: 'button', onclick: () => draw()}, 'Play again'), h('button', {class: 'btn', type: 'button', onclick: () => { mode = 'explore'; draw(); }}, 'Explore the map'), btn)));
      }
      if (window.__TURTLAS_TEST) window.__phys = {wm, items, q: () => qs[qi], opts: optsEl};
      ask();
    }
  }

  /* =============== PROGRESS =============== */
  let SK = 'borders';
  function progress(app) {
    document.title = 'Progress — ' + BRAND;
    const all = SK === 'borders' ? NB.pool : SK === 'capitals' ? NB.list.filter(e => e.meta.caps.length === 1) : NB.list, box = e => NB.store.seen(e.name, SK) ? Math.max(NB.store.box(e.name, SK), 1) : 0;
    const mastered = all.filter(e => NB.store.seen(e.name, SK) && NB.store.box(e.name, SK) >= 4).length, tried = all.filter(e => NB.store.seen(e.name, SK)).length;
    const pct = Math.round(mastered / all.length * 100);
    const weak = all.filter(e => NB.store.seen(e.name, SK)).sort((a, b) => NB.store.box(a.name, SK) - NB.store.box(b.name, SK) || NB.store.get(b.name, SK).bad - NB.store.get(a.name, SK).bad).filter(e => NB.store.box(e.name, SK) <= 2).slice(0, 10);
    const tm = totalMastered(), skin = getSkin(tm); let stageIdx = 0; STAGES.forEach((st, k) => { if (tm >= st[1]) stageIdx = k; }); const nextStage = STAGES[stageIdx + 1];
    const badges = achievements();
    let confirm = false;
    const resetBox = h('div', {});
    const drawReset = () => { resetBox.replaceChildren(confirm ? h('div', {class: 'row'}, h('span', {style: 'color:var(--mute);align-self:center'}, 'Erase all progress?'), h('button', {class: 'btn sm', onclick: () => { NB.store.reset(); progress2(); }}, 'Yes, reset'), h('button', {class: 'btn sm', onclick: () => { confirm = false; drawReset(); }}, 'Cancel')) : h('button', {class: 'btn sm', onclick: () => { confirm = true; drawReset(); }}, 'Reset progress')); };
    drawReset();
    const progress2 = () => { app.innerHTML = ''; app.scrollTop = 0; progress(app); };
    app.append(h('div', {class: 'wrap'},
      h('div', {class: 'page-h'}, h('div', {}, h('div', {class: 'eyebrow'}, 'Progress'), h('h1', {}, 'Your progress')), h('div', {}, resetBox)),
      h('div', {class: 'row', style: 'margin:0 0 14px'}, lastLink(), tried ? h('a', {class: 'btn primary', href: '#play-weak'}, '🎯 Practise my weak ones') : h('a', {class: 'btn primary', href: '#practice'}, '🎯 Start practising')),
      h('div', {class: 'tags', style: 'margin:14px 0 4px'}, NB.SKILLS.map(([k, l]) => h('button', {class: 'tag', type: 'button', 'aria-pressed': k === SK, onclick: () => { SK = k; progress2(); }}, l))),
      h('div', {class: 'stats'},
        h('div', {class: 'stat'}, h('b', {}, pct + '%'), h('span', {}, 'mastered')),
        h('div', {class: 'stat'}, h('b', {}, mastered), h('span', {}, SK === 'borders' ? `of ${all.length} with land borders` : `of ${all.length} countries`)),
        h('div', {class: 'stat'}, h('b', {}, tried), h('span', {}, 'tried so far')),
        h('div', {class: 'stat'}, h('b', {}, NB.store.best()), h('span', {}, 'best clean streak'))),
      !NB.store.ok() ? h('div', {class: 'card', style: 'margin-top:12px;color:var(--warn)'}, 'Your browser isn’t letting this page save data, so progress will reset when you leave.') : null,
      h('section', {class: 'sect'}, h('h2', {}, 'Your turtle'), h('div', {class: 'turtlecard'}, h('div', {class: 'tstage', style: `--sc:${0.62 + stageIdx * 0.1}`, html: MASCOT + (STAGES[stageIdx][2] ? '<i>' + STAGES[stageIdx][2] + '</i>' : '')}),
        h('div', {}, h('div', {class: 'eyebrow'}, 'Stage ' + (stageIdx + 1) + ' of ' + STAGES.length), h('h3', {style: 'margin:2px 0 6px'}, STAGES[stageIdx][0]), h('p', {style: 'color:var(--mute);margin:0 0 8px'}, nextStage ? `${tm} countries mastered. ${nextStage[1] - tm} more to become a ${nextStage[0]}.` : `${tm} countries mastered. Your turtle is a legend.`), h('div', {class: 'bar'}, h('i', {style: `width:${nextStage ? Math.round((tm - STAGES[stageIdx][1]) / (nextStage[1] - STAGES[stageIdx][1]) * 100) : 100}%`}))))),
      h('section', {class: 'sect'}, h('h2', {}, 'Your globe-shell'), h('p', {style: 'color:var(--mute);margin:4px 0 8px'}, 'Each slice is a region. It fills as you master its countries.'), h('div', {class: 'shell-meter', html: shellMeter(NB.REGIONS.map(r => { const l = all.filter(e => e.meta.r === r); return [r, l.length ? l.filter(e => NB.store.seen(e.name, SK) && NB.store.box(e.name, SK) >= 4).length / l.length : 0]; }), pct, skin)}), h('div', {class: 'skins'}, SKINS.map(([k, l, need]) => h('button', {class: 'tag', type: 'button', disabled: tm < need, title: tm < need ? 'Master ' + need + ' countries to unlock' : l, 'aria-pressed': k === skin, onclick: () => { setSkin(k); progress2(); }}, tm < need ? '🔒 ' + l + ' (' + need + ')' : l)))),
      h('section', {class: 'sect'}, h('h2', {}, 'This week'), weekRow(), h('p', {style: 'color:var(--mute);margin:8px 0 0'}, 'Your last 7 days of Daily Swims. ', h('a', {href: '#daily', style: 'text-decoration:underline'}, 'Swim today'), '.')),
      h('section', {class: 'sect'}, h('h2', {}, `Shell badges (${badges.filter(b => b.on).length}/${badges.length})`), h('div', {class: 'badges'}, badges.map(b => h('div', {class: 'badge', 'data-on': b.on ? '1' : '0', title: b.desc}, h('div', {class: 'hexi'}, b.on ? b.icon : '🔒'), h('b', {}, b.name), h('small', {}, b.desc))))),
      h('section', {class: 'sect'}, h('h2', {}, 'Planet explorer'), h('div', {id: 'physProg', style: 'margin-top:12px'}, h('p', {style: 'color:var(--mute)'}, 'Loading…'))),
      h('section', {class: 'sect'}, h('h2', {}, 'By region'),
        h('div', {style: 'margin-top:12px'}, NB.REGIONS.map(r => { const l = all.filter(e => e.meta.r === r), mm = l.filter(e => NB.store.seen(e.name, SK) && NB.store.box(e.name, SK) >= 4).length;
          return h('div', {class: 'meter'}, h('span', {}, r), h('div', {class: 'bar'}, h('i', {style: `width:${mm / l.length * 100}%`})), h('span', {style: 'color:var(--mute);text-align:right'}, `${mm}/${l.length}`)); }))),
      h('section', {class: 'sect'}, h('h2', {}, 'Needs practice'),
        weak.length ? [h('p', {}, 'Your trickiest countries so far.'), h('div', {class: 'row', style: 'margin-bottom:14px'}, weak.map(e => cLink(e.name))), h('a', {class: 'btn primary', href: '#play-weak'}, '🎯 Practise these')]
          : h('p', {}, tried ? 'Nothing weak right now — nice. Keep playing to add more countries.' : 'Play a few rounds and your trickiest countries will show up here.')),
      h('section', {class: 'sect'}, h('h2', {}, 'Every country'),
        h('div', {class: 'legend'}, [['b0', 'New'], ['b1', 'Struggling'], ['b2', 'Learning'], ['b3', 'Getting there'], ['b4', 'Strong'], ['b5', 'Mastered']].map(([c, l]) => h('span', {}, h('i', {class: 'dot ' + c}), l))),
        h('div', {class: 'mini'}, all.map(e => h('a', {href: NB.href(e.name), title: d(e.name), class: 'b' + (NB.store.seen(e.name, SK) ? Math.max(1, NB.store.box(e.name, SK)) : 0), style: 'color:#0b1624'}, h('span', {style: 'filter:drop-shadow(0 0 1px rgba(0,0,0,.5))'}, e.meta.fl)))))));
    { const wrap = app.querySelector('.wrap'); let armed = false, t = 0; const b = h('button', {class: 'btn', type: 'button'}, 'Reset my progress');
      b.onclick = () => { if (!armed) { armed = true; b.textContent = 'Tap again to erase everything'; t = setTimeout(() => { armed = false; b.textContent = 'Reset my progress'; }, 4000); return; } clearTimeout(t); for (const k of ['nb-progress-v1', 'turtlas-daily-v1', 'turtlas-phys-v1', 'turtlas-skin']) { try { localStorage.removeItem(k); } catch (e) {} } location.reload(); };
      if (wrap) wrap.append(h('section', {class: 'sect'}, h('h2', {}, 'Start fresh'), h('p', {style: 'color:var(--mute)'}, 'Progress lives only on this device. You can erase it here, and your colour theme stays.'), b)); }
    loadGeo().then(g => { const box = $('#physProg', app); if (!box) return; const r = pLoad(); box.replaceChildren(...[['seas', '#seas'], ['rivers', '#rivers'], ['lakes', '#lakes'], ['mts', '#mountains']].map(([k, href]) => { const it = g[k], m = it.filter(i => pMastered(r[i.id])).length; return h('a', {class: 'meter', href, style: 'text-decoration:none;color:inherit'}, h('span', {}, PHYS[k].icon + ' ' + PHYS[k].title), h('div', {class: 'bar'}, h('i', {style: `width:${m / it.length * 100}%`})), h('span', {style: 'color:var(--mute);text-align:right'}, `${m}/${it.length}`)); })); }).catch(() => {});
  }

  /* =============== WORLD =============== */
  function world(app, sub) {
    document.title = 'World map — ' + BRAND;
    let tab = sub === 'practice' ? 'find' : sub === 'play' ? 'cap' : 'explore', region = 'All', caps = false, sel = null, game = null;
    const ftone = () => `rgba(${NB.ar},.26)`;
    const info = h('div', {class: 'panel world-panel'}), mapEl = h('div', {class: 'mapcard worldmap'});
    const tabs = h('div', {class: 'tags'}), regs = h('div'), tip = h('div', {class: 'maptip', hidden: true});
    mapEl.appendChild(tip);
    let wm = null;
    const showTip = (hit, pt) => {
      if (!hit || tab !== 'explore') { tip.hidden = true; return; }
      const e = NB.ents.get(hit.name); tip.innerHTML = hit.type === 'cap' ? NB.capitalCard(hit.name) : `<div class="capcard"><div class="ct">${e.meta.fl} ${NB.esc(d(hit.name))}</div><div class="cs">Capital: ${NB.esc(e.meta.cap || '—')}</div></div>`;
      tip.hidden = false; const w = tip.offsetWidth, hh = tip.offsetHeight;
      tip.style.left = Math.max(6, Math.min(mapEl.clientWidth - w - 6, pt.x + 14)) + 'px'; tip.style.top = Math.max(6, Math.min(mapEl.clientHeight - hh - 6, pt.y + 14)) + 'px';
    };
    const drawInfo = () => {
      info.innerHTML = '';
      if (tab === 'explore') {
        if (!sel) { info.append(h('div', {class: 'eyebrow'}, 'Explore'), h('h3', {}, 'Tap any country'), h('p', {style: 'color:var(--mute)'}, 'Tap a country to see its capital name, or tap a red dot. Pinch or scroll to zoom, drag to move.')); return; }
        const e = NB.ents.get(sel), m = e.meta;
        info.append(h('div', {class: 'eyebrow'}, m.sr || m.r), h('h3', {}, m.fl + ' ' + d(sel)), h('div', {html: NB.capitalCard(sel)}),
          h('p', {style: 'color:var(--mute);margin:10px 0'}, nbText(sel)), h('a', {class: 'btn primary', href: NB.href(sel)}, 'Open ' + d(sel) + ' →'));
        return;
      }
      const g = game; if (!g) return;
      info.append(h('div', {class: 'eyebrow'}, tab === 'find' ? 'Find the country' : 'Find the capital'), h('div', {class: 'eyebrow', style: 'float:right'}, `Round ${Math.min(g.i + 1, g.n)}/${g.n} · Score ${g.score}`));
      if (g.i >= g.n) {
        info.append(h('div', {class: 'score-big'}, `${g.score}/${g.n}`), h('p', {style: 'color:var(--mute)'}, g.score === g.n ? 'Perfect!' : 'Keep going, the ones you missed will come back.'),
          h('div', {class: 'row'}, h('button', {class: 'btn primary', onclick: startGame}, 'Play again'), h('a', {class: 'btn', href: '#progress'}, 'Progress'))); return;
      }
      const t = g.q[g.i];
      info.append(h('h3', {style: 'margin:8px 0'}, tab === 'find' ? ['Click ', h('b', {}, d(t)), ' on the map'] : ['Where is the capital ', h('b', {}, NB.ents.get(t).meta.cap), '?']),
        tab === 'cap' ? h('p', {style: 'color:var(--mute)'}, 'Click the spot on the map. Within about 400 km counts.') : null,
        h('div', {class: 'fb', hidden: !g.fb, html: g.fb || ''}), g.fb ? h('button', {class: 'btn primary', style: 'margin-top:10px;width:100%', onclick: () => { g.i++; g.fb = ''; wm.clearMarks(); wm.select(null); wm.reset(); drawInfo(); }}, g.i === g.n - 1 ? 'See results' : 'Next →') : h('button', {class: 'btn sm', onclick: () => { g.fb = 'skip'; reveal(t, false); }}, 'Skip'));
    };
    const reveal = (t, ok) => {
      const g = game, e = NB.ents.get(t); NB.store.record(t, ok, tab === 'find' ? 'locate' : 'capitals'); streakBump(ok); if (ok) g.score++;
      wm.mark(t, ok ? '#4de1ff' : '#ff7a59'); wm.select(t); const ll = NB.capLL(t); if (tab === 'cap' && ll) wm.pin(ll, '#ffd166', e.meta.cap);
      wm.zoomTo([t]); g.fb = `<b class="${ok ? 'g' : 'r'}">${ok ? 'Correct! ' : 'Not quite. '}</b>${tab === 'find' ? NB.esc(d(t)) + ' is highlighted.' : NB.esc(e.meta.cap) + ' is the capital of ' + NB.esc(d(t)) + '.'}`; drawInfo();
    };
    const startGame = () => {
      let l = byRegion(NB.list, region); if (tab === 'cap') l = l.filter(e => e.meta.cap && e.meta.cll); const used = new Set(), q = [];
      const sk = tab === 'find' ? 'locate' : 'capitals';
      while (q.length < Math.min(10, l.length)) { const e = NB.pick(l.filter(x => !used.has(x.name)), null, sk); used.add(e.name); q.push(e.name); }
      game = {q, i: 0, n: q.length, score: 0, fb: ''}; wm.clearMarks(); wm.select(null); region === 'All' ? wm.reset() : wm.zoomTo(l.map(x => x.name)); drawInfo();
    };
    const onClick = c => {
      if (tab === 'explore') { sel = c.hit ? c.hit.name : null; wm.select(sel); if (c.hit && c.hit.type === 'cap') showTip(c.hit, c); else tip.hidden = true; drawInfo(); return; }
      const g = game; if (!g || g.i >= g.n || g.fb) return; const t = g.q[g.i];
      if (tab === 'find') { if (!c.hit) return; reveal(t, c.hit.name === t); }
      else { const ll = NB.capLL(t), cl = c.ll; if (!cl) return; const km = d3.geoDistance(ll, cl) * 6371; reveal(t, km <= 400); }
    };
    const setTab = k => {
      tab = k; sel = null; tip.hidden = true; [...tabs.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k));
      wm.clearMarks(); wm.select(null); wm.setLabels(k === 'explore'); if (wm.lblBtn) wm.lblBtn.hidden = k !== 'explore'; wm.setCaps(k === 'explore' ? caps : k === 'cap' ? false : false); k === 'explore' ? (region === 'All' ? wm.reset() : wm.zoomTo(byRegion(NB.list, region).map(x => x.name)), drawInfo()) : startGame();
    };
    for (const [k, l] of [['explore', '📖 Learn'], ['find', '🎯 Practice: find the country'], ['cap', '🏆 Play: find the capital']]) { const b = h('button', {class: 'tag', type: 'button', 'aria-pressed': k === tab, onclick: () => setTab(k)}, l); b.dataset.k = k; tabs.append(b); }
    regs.append(regionTags(region, r => { region = r; setTab(tab); }));
    const capBtn = h('button', {class: 'tag', type: 'button', 'aria-pressed': caps, onclick: e => { caps = !caps; e.currentTarget.setAttribute('aria-pressed', caps); if (tab === 'explore') wm.setCaps(caps); }}, '📍 Capitals');
    tabs.append(capBtn);
    app.append(h('div', {class: 'wrap'}, h('div', {class: 'page-h'}, h('div', {}, h('h1', {style: 'font-size:clamp(26px,4vw,34px)'}, 'World map'))),
      tabs, regs, h('div', {class: 'world-grid'}, mapEl, info)));
    wm = new NB.WorldMap(mapEl, {fill: ftone, atlas: true, onHover: showTip, onClick});
    wm.setCaps(false); drawInfo(); if (tab !== 'explore') setTab(tab); if (window.__TURTLAS_TEST) window.__wm = wm;
    return () => wm.destroy();
  }

  /* =============== ABOUT =============== */
  function about(app) {
    document.title = 'About & credits — ' + BRAND;
    const li = (...c) => h('li', {}, ...c);
    app.append(h('div', {class: 'wrap narrow'}, h('div', {class: 'mascot', html: MASCOT}), h('div', {class: 'eyebrow'}, 'About'), h('h1', {}, BRAND + ': learn the world visually'),
      h('p', {class: 'lead'}, 'A free tool for learning country outlines, borders and capitals by looking, guessing and repeating.'),
      h('section', {class: 'sect promise'}, h('h2', {}, 'Free forever, for everyone'), h('p', {}, 'Turtlas will never put learning behind a paywall. Every mode, quiz and map is free for every child and adult, with no sign-up. The goal is simple: help everyone get better at geography.'),
        h('div', {class: 'row', style: 'gap:10px;margin-top:8px'}, h('button', {class: 'btn primary', type: 'button', id: 'shareBtn'}, 'Share Turtlas'), h('a', {class: 'btn', href: LEGAL ? '/feedback/' : 'mailto:hi@turtlas.com'}, '💬 Feedback & ideas'), coffee())),
      h('section', {class: 'sect'}, h('h2', {}, 'Your data'), h('p', {}, 'Your progress is saved only in this browser, on this device. There are no accounts and nothing is sent to a server. Clearing your browser data erases it.')),
      h('section', {class: 'sect'}, h('h2', {}, 'Maps and borders'), h('p', {}, 'Borders are drawn from Natural Earth data (public domain). India is drawn as shown on the official map of the Government of India. Where other borders are disputed or unsettled, Turtlas draws them as dotted lines and takes no side, and what is shown does not express any opinion on the status of any territory. Only land borders count as neighbours; see ', h('a', {href: '#facts', style: 'text-decoration:underline'}, 'how borders are counted'), '. Antarctica and some small territories are left out.')),
      h('section', {class: 'sect'}, h('h2', {}, 'Credits'), h('ul', {class: 'cred'},
        li('Map shapes: Natural Earth via the world-atlas package (ISC licence).'),
        li('Country facts (names, capitals, languages, currencies): the world-countries dataset (Open Database Licence).'),
        li('Seas, rivers, lakes and mountain ranges: Natural Earth physical vectors (public domain). Shapes are simplified, and mountain ranges are drawn as rough areas.'),
        li('Capital locations and city populations: GeoNames via all-the-cities (CC BY 4.0). Populations are city-proper estimates and may be out of date.'),
        li('Flag emoji: Twemoji flags (CC-BY 4.0, Twitter / contributors), shown on systems that lack flag emoji.'),
        li('Libraries: d3 and topojson-client. Headline font: Unbounded (SIL Open Font Licence).'))),
      LEGAL ? h('p', {style: 'color:var(--mute)'}, legalLinks(), '.') : null,
      h('p', {}, h('a', {class: 'btn', href: '#home'}, '← Home'))));
    const sb = $('#shareBtn', app); if (sb) sb.onclick = async () => { const data = {title: BRAND, text: 'Learn countries, borders, capitals and flags, free, with ' + BRAND, url: location.href.split('#')[0]}; try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(data.url); sb.textContent = 'Link copied ✓'; } } catch (e) {} };
  }

  /* =============== FACTS =============== */
  function facts(app) {
    document.title = 'Border facts — ' + BRAND;
    const P = NB.pool, L = NB.list, nb = n => NB.ents.get(n).neighbours;
    const most = [...P].sort((a, b) => b.neighbours.size - a.neighbours.size || d(a.name).localeCompare(d(b.name))).slice(0, 8);
    const one = P.filter(e => e.neighbours.size === 1), islands = L.filter(e => e.neighbours.size === 0);
    const landlocked = L.filter(e => e.meta.ll), dbl = P.filter(e => e.meta.ll && [...e.neighbours].every(n => NB.ents.get(n).meta.ll));
    const surrounded = P.filter(e => e.meta.ll && e.neighbours.size === 1);
    const chips = l => h('div', {class: 'row'}, l.map(e => cLink(e.name)));
    app.append(h('div', {class: 'wrap'},
      h('div', {class: 'page-h'}, h('div', {}, h('div', {class: 'eyebrow'}, 'Facts'), h('h1', {}, 'Border records & oddities'))),
      h('p', {class: 'lead', style: 'margin-bottom:18px'}, 'Everything here is worked out from the same map you practise on.'),
      h('div', {class: 'two'},
        h('div', {class: 'card rec'}, h('h3', {}, 'Most neighbours'), h('p', {class: 'sub'}, 'Countries touching the most others.'), h('ol', {class: 'rank'}, most.map(e => h('li', {}, NB.flag(e.name), h('a', {href: NB.href(e.name), style: 'font-weight:600'}, d(e.name)), h('span', {class: 'n'}, e.neighbours.size))))),
        h('div', {class: 'card rec'}, h('h3', {}, 'Surrounded by one country'), h('p', {class: 'sub'}, 'Landlocked and touching just one neighbour: enclaves inside another country.'), chips(surrounded),
          h('h3', {style: 'margin-top:22px'}, 'Double-landlocked'), h('p', {class: 'sub'}, 'Landlocked, and every neighbour is landlocked too: you cross at least two borders to reach the sea.'), chips(dbl))),
      h('section', {class: 'sect'}, h('div', {class: 'card rec'}, h('h3', {}, `Only one neighbour (${one.length})`), h('p', {class: 'sub'}, 'Easy ones to learn first.'), chips(one))),
      h('section', {class: 'sect'}, h('div', {class: 'card rec'}, h('h3', {}, `No land borders (${islands.length})`), h('p', {class: 'sub'}, 'Island nations. They appear in the Name-that-outline quiz but not in border practice.'), chips(islands))),
      h('section', {class: 'sect'}, h('div', {class: 'card rec'}, h('h3', {}, `Landlocked countries (${landlocked.length})`), h('p', {class: 'sub'}, 'No coastline at all.'), chips(landlocked))),
      h('section', {class: 'sect'}, h('h2', {}, 'How borders are counted here'), h('div', {class: 'card', style: 'margin-top:12px;padding-top:6px;padding-bottom:6px'},
        h('div', {class: 'note'}, h('b', {}, 'Land only'), h('span', {}, 'A border means two countries touch on the map. Sea borders and bridges are not counted.')),
        h('div', {class: 'note'}, h('b', {}, 'Mainland focus'), h('span', {}, 'Overseas territories are ignored, so France does not neighbour Brazil or Suriname (via French Guiana).')),
        h('div', {class: 'note'}, h('b', {}, 'Exclaves'), h('span', {}, 'Poland and Lithuania border Russia only through Kaliningrad, which is still counted.')),
        h('div', {class: 'note'}, h('b', {}, 'Spain & Morocco'), h('span', {}, 'They touch only at the tiny cities of Ceuta and Melilla, too small to show on this map, so they are not listed as neighbours.')),
        h('div', {class: 'note'}, h('b', {}, 'Merged areas'), h('span', {}, 'Hong Kong and Macao count as China, Somaliland as Somalia, and Northern Cyprus as Cyprus.')),
        h('div', {class: 'note'}, h('b', {}, 'Kosovo, Taiwan, Palestine, Western Sahara'), h('span', {}, 'Included as shown on the map even though recognition varies.')))),
      h('section', {class: 'sect'}, h('h2', {}, 'Study tips'), h('div', {class: 'steps', style: 'margin-top:12px'},
        h('div', {class: 'step'}, h('b', {}, 'Go region by region'), h('p', {}, 'Filter by Europe or Africa and finish it before moving on.')),
        h('div', {class: 'step'}, h('b', {}, 'Think in compass directions'), h('p', {}, 'Each country page groups neighbours north to west. Picture the map, not a list.')),
        h('div', {class: 'step'}, h('b', {}, 'Little and often'), h('p', {}, 'Ten minutes a day beats an hour once a week. Weak countries return automatically.'))))));
  }

  /* =============== ROUTER =============== */
  $('#brandName').textContent = BRAND; NB.fx.swimmer();
  const app = $('#app'); let cleanup = null;
  { const hd = document.querySelector('header.top'); if (hd && SUPPORT_URL) hd.append(coffee('sm')); }
  const ROUTES = [[/^(home)?$/, home, 'home'], [/^t-([a-z]+)$/, topicPage, 'home'], [/^learn$/, a => kindPage(a, 'learn'), 'learn'], [/^practice$/, a => kindPage(a, 'practice'), 'practice'], [/^games$/, a => kindPage(a, 'play'), 'play'], [/^learn-(flags|capitals|outlines)$/, learnPage, 'learn'], [/^atlas$/, atlas, 'learn'], [/^c-([a-z]{3})$/, country, 'learn'], [/^play(?:-([a-z]+))?$/, play, 'practice'], [/^quiz(?:-([a-z]+))?$/, quiz, 'play'], [/^daily(?:-([0-5]-\d{8}))?$/, daily, 'play'], [/^progress$/, progress, 'progress'], [/^facts$/, facts, 'facts'], [/^world(?:-(practice|play))?$/, world, 'learn'], [/^(seas|rivers|lakes|mountains)(?:-(practice|play))?$/, phys, 'learn'], [/^about$/, about, 'about']];
  function route() {
    if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
    const hash = location.hash.slice(1); let hit = null;
    for (const [re, fn, nav] of ROUTES) { const m = hash.match(re); if (m) { hit = [fn, m[1], nav, m[2]]; break; } }
    if (!hit) hit = [home, undefined, 'home'];
    app.innerHTML = ''; app.scrollTop = 0; document.title = BRAND + ' — learn the world visually';
    if (lastLabel(hash)) { try { localStorage.setItem('tl_last', hash); } catch (e) {} }
    app.classList.remove('pgin'); void app.offsetWidth; app.classList.add('pgin');
    document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === hit[2]));
    cleanup = hit[0](app, hit[1], hit[3]) || null;
  }
  NB.init().then(() => { $('#boot') && $('#boot').remove(); window.addEventListener('hashchange', route); route(); })
    .catch(err => { $('#boot').textContent = 'Sorry, the map data could not be loaded. Please refresh the page.'; console.error(err); });
})();
