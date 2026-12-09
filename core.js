/* Turtlas — core: data model, name matching, progress store, map renderer */
window.NB = (function () {
  const NB = {};
  const MERGE = {'Somaliland':'Somalia','N. Cyprus':'Cyprus','Hong Kong':'China','Macao':'China','Siachen Glacier':'India'};
  const DROP = new Set(['Antarctica','Sint Maarten','St-Martin','Ashmore and Cartier Is.']);
  const KEEP = {
    'France': c => c[0] > -10 && c[0] < 15 && c[1] > 38 && c[1] < 52,
    'Netherlands': c => c[0] > 0 && c[1] > 49
  };
  const ALIAS = {
    'usa':'United States of America','us':'United States of America','america':'United States of America','united states':'United States of America',
    'uk':'United Kingdom','britain':'United Kingdom','great britain':'United Kingdom',
    'ivory coast':"Côte d'Ivoire",'czech republic':'Czechia','swaziland':'eSwatini','burma':'Myanmar','holland':'Netherlands',
    'east timor':'Timor-Leste','timor leste':'Timor-Leste','uae':'United Arab Emirates','turkiye':'Turkey','cape verde':'Cabo Verde',
    'drc':'Dem. Rep. Congo','dr congo':'Dem. Rep. Congo','democratic republic of the congo':'Dem. Rep. Congo','democratic republic of congo':'Dem. Rep. Congo','congo kinshasa':'Dem. Rep. Congo',
    'republic of the congo':'Congo','republic of congo':'Congo','congo brazzaville':'Congo',
    'bosnia':'Bosnia and Herz.','macedonia':'Macedonia','vatican city':'Vatican','holy see':'Vatican','state of palestine':'Palestine',
    'republic of korea':'South Korea','dprk':'North Korea','car':'Central African Rep.','western sahara':'W. Sahara'
  };
  const AMBIG = {'congo':['Congo','Dem. Rep. Congo'],'korea':['South Korea','North Korea']};
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/&/g,'and').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim().replace(/^the /,'');
  NB.norm = norm;
  NB.REGIONS = ['Africa','Asia','Europe','North America','South America','Oceania'];
  NB.ar = window.__ar || '142,162,255';
  NB.COLORS = ['#ff7a59','#38e1ff','#a78bff','#ff4fa3','#ffd23f','#2ef2c2','#ff9f43','#6f9bff','#d16bff','#7dffb0','#ff6b8b','#4fd0ff','#e0ff4f','#ff8fd8'];
  const rand = n => Math.floor(Math.random() * n);
  NB.rand = rand;
  NB.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  let topo, polys, feats, cents, areas, nbr, owner, col;
  NB.ents = new Map(); NB.byCode = {}; NB.list = []; NB.pool = [];
  const lookup = new Map(); let allKeys = [];

  NB.init = async function () {
    const [t, meta] = await Promise.all([fetch('world.json').then(r => r.json()), fetch('meta.json').then(r => r.json())]);
    topo = t;
    polys = [];
    for (const g of topo.objects.countries.geometries) {
      let name = g.properties.name; if (DROP.has(name)) continue; name = MERGE[name] || name;
      const list = g.type === 'Polygon' ? [g.arcs] : g.arcs;
      for (const a of list) polys.push({type:'Polygon', arcs:a, _e:name, _o:g.properties.name});
    }
    feats = topojson.feature(topo, {type:'GeometryCollection', geometries:polys}).features;
    const c0 = feats.map(f => d3.geoCentroid(f));
    const keep = polys.map((p, i) => !(KEEP[p._e] && !KEEP[p._e](c0[i])));
    polys = polys.filter((_, i) => keep[i]); feats = feats.filter((_, i) => keep[i]); cents = c0.filter((_, i) => keep[i]);
    areas = feats.map(f => d3.geoArea(f));
    col = {type:'GeometryCollection', geometries:polys};
    nbr = topojson.neighbors(polys);
    owner = polys.map(p => p._e);
    NB.geo = {feats, owner};
    /* borders: solid where settled, dotted where the line is disputed, so the map stays neutral */
    const DISP = new Set(['Morocco|W. Sahara', 'Kosovo|Serbia', 'Israel|Palestine', 'Israel|Syria', 'Egypt|Sudan', 'Guyana|Venezuela', 'Belize|Guatemala', 'Somalia|Somaliland', 'Cyprus|N. Cyprus']);
    const isD = (a, b) => DISP.has(a._o + '|' + b._o) || DISP.has(b._o + '|' + a._o);
    NB.mesh = {outer: topojson.mesh(topo, col, (a, b) => a === b), solid: topojson.mesh(topo, col, (a, b) => a !== b && a._e !== b._e && !isD(a, b)), dotted: topojson.mesh(topo, col, (a, b) => a !== b && isD(a, b))};

    polys.forEach((p, i) => {
      if (!NB.ents.has(p._e)) NB.ents.set(p._e, {name:p._e, meta:meta[p._e] || null, idx:[], neighbours:new Set()});
      NB.ents.get(p._e).idx.push(i);
    });
    for (const e of NB.ents.values()) {
      e.inc = !!(e.meta && e.meta.inc);
      e.code = e.meta ? e.meta.a.toLowerCase() : null;
      e.idxSet = new Set(e.idx);
      e.largest = e.idx.reduce((a, b) => areas[b] > areas[a] ? b : a);
      e.focus = e.idx.filter(i => i === e.largest || nbr[i].some(j => owner[j] !== e.name) || d3.geoDistance(cents[i], cents[e.largest]) * 6371 < 1500);
      e.cent = cents[e.largest];
    }
    for (const e of NB.ents.values()) {
      if (!e.inc) continue;
      for (const i of e.idx) for (const j of nbr[i]) { const o = NB.ents.get(owner[j]); if (o.name !== e.name && o.inc) e.neighbours.add(o.name); }
      NB.byCode[e.code] = e.name;
    }
    /* India is drawn as the Government of India shows it (its claimed territory is part of India), so adjacency is set by hand to keep the usual neighbour answers */
    for (const [a, b, on] of [['Pakistan', 'China', 1], ['India', 'Afghanistan', 0]]) { const A = NB.ents.get(a), B = NB.ents.get(b); if (A && B) { if (on) { A.neighbours.add(b); B.neighbours.add(a); } else { A.neighbours.delete(b); B.neighbours.delete(a); } } }
    NB.list = [...NB.ents.values()].filter(e => e.inc).sort((a, b) => NB.disp(a.name).localeCompare(NB.disp(b.name)));
    NB.pool = NB.list.filter(e => e.neighbours.size > 0);

    const add = (k, n) => { k = norm(k); if (!k) return; if (!lookup.has(k)) lookup.set(k, []); const a = lookup.get(k); if (!a.includes(n)) a.push(n); };
    for (const e of NB.list) { add(e.name, e.name); add(e.meta.n, e.name); e.meta.alt.forEach(a => add(a, e.name)); }
    for (const [k, v] of Object.entries(ALIAS)) if (NB.ents.get(v) && NB.ents.get(v).inc) add(k, v);
    for (const [k, v] of Object.entries(AMBIG)) v.forEach(n => NB.ents.get(n) && NB.ents.get(n).inc && add(k, n));
    allKeys = [...lookup.keys()];
    return NB;
  };

  NB.disp = n => { const e = NB.ents.get(n); return e && e.meta ? e.meta.n : n; };
  NB.flag = n => { const e = NB.ents.get(n); return e && e.meta ? e.meta.fl : ''; };
  NB.region = n => NB.ents.get(n).meta.r;
  NB.href = n => '#c-' + NB.ents.get(n).code;
  NB.dist = (a, b) => d3.geoDistance(NB.ents.get(a).cent, NB.ents.get(b).cent) * 6371;
  NB.nearest = (name, k, filter) => NB.list.filter(e => e.name !== name && (!filter || filter(e)))
    .map(e => [e.name, NB.dist(name, e.name)]).sort((a, b) => a[1] - b[1]).slice(0, k).map(x => x[0]);

  function lev(a, b) {
    const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9;
    let prev = Array.from({length:n + 1}, (_, j) => j);
    for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[n];
  }
  NB.resolve = function (text) {
    const k = norm(text); if (!k) return [];
    if (lookup.has(k)) return lookup.get(k);
    const tol = k.length >= 9 ? 2 : k.length >= 5 ? 1 : 0; if (!tol) return [];
    let best = 9, hits = [];
    for (const key of allKeys) { const d = lev(k, key); if (d < best) { best = d; hits = [key]; } else if (d === best) hits.push(key); }
    return best <= tol && hits.length === 1 ? lookup.get(hits[0]) : [];
  };
  NB.suggest = function (text, within, max) {
    const q = norm(text); if (!q) return [];
    return (within || NB.list).map(e => e.name || e).map(n => [n, norm(NB.disp(n))]).filter(([n, d]) => d.includes(q))
      .sort((a, b) => (b[1].startsWith(q) - a[1].startsWith(q)) || a[1].localeCompare(b[1])).slice(0, max || 5).map(x => x[0]);
  };

  /* shared border between two countries (cached) */
  const bcache = {};
  NB.border = function (t, n) {
    const key = t + '|' + n; if (bcache[key]) return bcache[key];
    const g = topojson.mesh(topo, col, (a, b) => (a._e === t && b._e === n) || (a._e === n && b._e === t));
    let best = []; for (const l of g.coordinates) if (l.length > best.length) best = l;
    return bcache[key] = {geom:g, label: best.length ? best[Math.floor(best.length / 2)] : null};
  };
  /* compass sector of each neighbour, seen from the country's centre */
  const SECT = ['North','North-east','East','South-east','South','South-west','West','North-west'];
  NB.SECT = SECT;
  NB.directions = function (name) {
    const e = NB.ents.get(name), out = {}; const [l1, p1] = e.cent.map(x => x * Math.PI / 180);
    for (const n of e.neighbours) {
      const b = NB.border(name, n); if (!b.label) continue;
      const [l2, p2] = b.label.map(x => x * Math.PI / 180), dl = l2 - l1;
      const br = (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) * 180 / Math.PI + 360) % 360;
      const s = SECT[Math.round(br / 45) % 8]; (out[s] = out[s] || []).push(n);
    }
    return out;
  };

  /* ---------- progress (saved in this browser only) ---------- */
  NB.SKILLS = [['borders', 'Borders'], ['outline', 'Outlines'], ['capitals', 'Capitals'], ['flags', 'Flags'], ['locate', 'Locate']];
  const KEY = 'nb-progress-v1'; let mem = {c:{}, best:0, streak:0}, storageOk = true;
  try { const raw = localStorage.getItem(KEY); if (raw) mem = JSON.parse(raw); } catch (e) { storageOk = false; }
  if (!mem.c) mem.c = {};
  for (const k of Object.keys(mem.c)) { const r = mem.c[k]; if (r && r.b !== undefined && !r.k) mem.c[k] = {k:{borders:{b:r.b, s:r.s || 0, ok:r.ok || 0, bad:r.bad || 0}}}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { storageOk = false; } };
  const blank = () => ({b:0, s:0, ok:0, bad:0});
  const rec = (n, sk) => { const r = mem.c[NB.ents.get(n).code]; return r && r.k && r.k[sk]; };
  NB.defSkill = n => NB.ents.get(n).neighbours.size ? 'borders' : 'outline';
  NB.store = {
    ok: () => storageOk,
    get: (n, sk = 'borders') => rec(n, sk) || blank(),
    box: (n, sk = 'borders') => (rec(n, sk) || blank()).b,
    seen: (n, sk = 'borders') => !!rec(n, sk),
    record(n, clean, sk = 'borders') {
      const code = NB.ents.get(n).code, c = mem.c[code] || (mem.c[code] = {k:{}}), r = c.k[sk] || (c.k[sk] = blank());
      r.s++; if (clean) { r.ok++; r.b = Math.min(5, r.b + 1); } else { r.bad++; r.b = Math.max(0, r.b - 1); }
      save();
    },
    streak: () => mem.streak || 0,
    setStreak(v) { mem.streak = v; if (v > (mem.best || 0)) mem.best = v; save(); },
    best: () => mem.best || 0,
    reset() { mem = {c:{}, best:0, streak:0}; save(); }
  };
  /* weighted pick: favour countries you know least */
  NB.pick = function (list, exclude, skill = 'borders') {
    const c = list.filter(e => e.name !== exclude); if (!c.length) return list[0];
    const w = c.map(e => NB.store.seen(e.name, skill) ? 1 / (1 + NB.store.box(e.name, skill)) + .15 : 2.5);
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < c.length; i++) { r -= w[i]; if (r <= 0) return c[i]; }
    return c[c.length - 1];
  };

  /* ---------- capital helpers ---------- */
  const esc = t => String(t).replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
  NB.esc = esc;
  NB.fmtPop = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' million' : n.toLocaleString('en-US');
  NB.capLL = n => { const m = NB.ents.get(n).meta; return m && m.cll ? [m.cll[1], m.cll[0]] : null; };
  NB.capitalCard = function (n) {
    const m = NB.ents.get(n).meta, ll = m.cll, caps = m.caps.length ? m.caps : [m.cap];
    const same = m.big && NB.norm(m.big[0]) === NB.norm(m.cap), lines = [];
    if (m.cpop) lines.push(`City population: about ${NB.fmtPop(m.cpop)}`);
    if (m.big) lines.push(same ? 'It is also the country’s largest city.' : `Largest city: ${esc(m.big[0])}${m.big[1] ? ' (' + NB.fmtPop(m.big[1]) + ')' : ''}`);
    if (caps.length > 1) lines.push('This country has more than one capital: ' + esc(caps.join(', ')));
    if (ll) lines.push(`Location: ${Math.abs(ll[0]).toFixed(1)}°${ll[0] >= 0 ? 'N' : 'S'}, ${Math.abs(ll[1]).toFixed(1)}°${ll[1] >= 0 ? 'E' : 'W'}`);
    return `<div class="capcard"><div class="ct">📍 ${esc(m.cap)}</div><div class="cs">Capital of ${m.fl} ${esc(m.n)}</div>${lines.map(l => `<div class="cl">${l}</div>`).join('')}</div>`;
  };

  /* ---------- map renderer ---------- */
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const MINR = .18;
  const grat = () => NB._grat || (NB._grat = d3.geoGraticule().step([10, 10])());

  class MapView {
    constructor(el, opts = {}) {
      this.el = el; this.canvas = document.createElement('canvas'); this.canvas.className = 'mapcanvas';
      el.appendChild(this.canvas); this.ctx = this.canvas.getContext('2d');
      this.pad = Object.assign({t:24, b:24, x:24}, opts.pad || {});
      this.proj = d3.geoAzimuthalEquidistant().precision(0.4); this.gpath = d3.geoPath(this.proj, this.ctx);
      this.user = {k:1, dx:0, dy:0}; this.moved = false; this._placed = []; this.scene = null; this.view = null; this.anim = null; this.raf = 0; this.introT0 = -1e9; this.pulses = {}; this.dead = false; this.W = 0; this.H = 0;
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el);
      this.canvas.addEventListener('click', e => this.click(e));
      if (opts.zoom) this.setupZoom(opts);
      if (opts.tips) this.setupTips();
      this.resize();
    }
    destroy() { this.dead = true; if (this.zc) this.zc.remove(); if (this.tip) this.tip.remove(); cancelAnimationFrame(this.raf); this.ro.disconnect(); this.canvas.remove(); }
    resize() {
      const r = this.el.getBoundingClientRect(); this.W = r.width; this.H = r.height; if (!this.W || !this.H) return;
      const d = Math.min(2, window.devicePixelRatio || 1); this.canvas.width = Math.round(this.W * d); this.canvas.height = Math.round(this.H * d);
      if (this.scene) { this.view = this.fit(); this.anim = null; this.draw(); }
    }
    setupZoom(opts) {
      const c = this.canvas, ptrs = this.ptrs = new Map(); this.touchBase = opts.touch || 'none'; c.style.touchAction = this.touchBase;
      c.addEventListener('wheel', e => { e.preventDefault(); const r = c.getBoundingClientRect(); this.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018))); }, {passive:false});
      c.addEventListener('pointerdown', e => { try { c.setPointerCapture(e.pointerId); } catch (x) {} if (!ptrs.size) { this.moved = false; this.travel = 0; } ptrs.set(e.pointerId, [e.clientX, e.clientY]); });
      c.addEventListener('pointermove', e => {
        const prev = ptrs.get(e.pointerId); if (!prev) return; const r = c.getBoundingClientRect();
        if (ptrs.size === 1) { const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; this.travel += Math.abs(dx) + Math.abs(dy); if (this.travel > 6) { this.moved = true; this.user.dx += dx; this.user.dy += dy; this.draw(); } }
        else if (ptrs.size === 2) {
          const other = [...ptrs.entries()].find(([id]) => id !== e.pointerId)[1];
          const d0 = Math.hypot(prev[0] - other[0], prev[1] - other[1]), d1 = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
          const m0 = [(prev[0] + other[0]) / 2, (prev[1] + other[1]) / 2], m1 = [(e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2];
          this.moved = true; this.user.dx += m1[0] - m0[0]; this.user.dy += m1[1] - m0[1];
          if (d0 > 0) this.zoomAt(m1[0] - r.left, m1[1] - r.top, d1 / d0);
        }
        ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      });
      const up = e => ptrs.delete(e.pointerId); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      c.addEventListener('dblclick', e => { const r = c.getBoundingClientRect(); this.zoomAt(e.clientX - r.left, e.clientY - r.top, 1.9); });
      const zc = this.zc = document.createElement('div'); zc.className = 'zoomctl';
      const mk = (t, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', label); b.onclick = fn; zc.appendChild(b); };
      mk('+', 'Zoom in', () => this.zoomAt(this.W / 2, this.H / 2, 1.5));
      mk('−', 'Zoom out', () => this.zoomAt(this.W / 2, this.H / 2, 1 / 1.5));
      mk('⟲', 'Reset view', () => { this.user = {k:1, dx:0, dy:0}; c.style.touchAction = this.touchBase; this.draw(); });
      this.el.appendChild(zc);
    }
    zoomAt(x, y, f) {
      if (!this.view) return; const u = this.user, k2 = Math.max(.6, Math.min(24, u.k * f)); f = k2 / u.k; const t = this.view.t;
      u.dx = x - t[0] - f * (x - t[0] - u.dx); u.dy = y - t[1] - f * (y - t[1] - u.dy); u.k = k2;
      this.canvas.style.touchAction = u.k > 1.02 ? 'none' : this.touchBase; this.draw();
    }
    set(scene, o = {}) {
      this.scene = scene; this.canvas.setAttribute('role', 'img');
      this.canvas.setAttribute('aria-label', 'Map of ' + NB.disp(scene.target) + (scene.mode === 'outline' || !scene.rev || !scene.rev.length ? '' : ' with ' + scene.rev.map(r => NB.disp(r.n)).join(', ')));
      if (!this.W) return; this.user = {k:1, dx:0, dy:0}; if (this.touchBase) this.canvas.style.touchAction = this.touchBase;
      const v = this.fit();
      if (o.intro) { this.view = {rot:v.rot, s:v.s * .7, t:v.t}; this.introT0 = performance.now(); this.tween(v, 800); }
      else if (o.animate !== false && this.view) this.tween(v, 900);
      else { this.view = v; this.anim = null; this.draw(); }
    }
    pulse(n) { this.pulses[n] = performance.now(); this.kick(); }
    fit() {
      const sc = this.scene, t = NB.ents.get(sc.target), p = this.pad;
      const ext = [[p.x, p.t], [Math.max(p.x + 10, this.W - p.x), Math.max(p.t + 10, this.H - p.b)]];
      const mk = set => {
        const fc = {type:'FeatureCollection', features:[...set].map(i => feats[i])}, c = d3.geoCentroid(fc);
        const pr = d3.geoAzimuthalEquidistant().rotate([-c[0], -c[1]]).fitExtent(ext, fc);
        return {rot:pr.rotate(), s:pr.scale(), t:pr.translate()};
      };
      const base = mk(new Set(t.focus));
      if (sc.mode === 'zoom' && sc.rev && sc.rev.length) {
        const set = new Set(t.focus);
        for (const r of sc.rev) { const N = NB.ents.get(r.n); set.add(N.largest); for (const q of N.idx) if (nbr[q].some(j => t.idxSet.has(j))) set.add(q); }
        const v = mk(set);
        // keep the mystery country visible even when a huge neighbour is revealed
        return v.s / base.s < MINR ? {rot:base.rot, s:base.s * MINR, t:base.t} : v;
      }
      return base;
    }
    tween(to, dur) { this.anim = {from:this.view, to, t0:performance.now(), dur}; this.kick(); }
    kick() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(n => this.frame(n)); }
    frame(now) {
      this.raf = 0; if (this.dead) return;
      if (this.anim) {
        const a = this.anim, k = Math.min(1, (now - a.t0) / a.dur), e = ease(k), f = a.from, b = a.to;
        let dl = b.rot[0] - f.rot[0]; dl = ((dl + 540) % 360) - 180;
        this.view = {rot:[f.rot[0] + dl * e, f.rot[1] + (b.rot[1] - f.rot[1]) * e, 0], s:Math.exp(Math.log(f.s) + (Math.log(b.s) - Math.log(f.s)) * e),
          t:[f.t[0] + (b.t[0] - f.t[0]) * e, f.t[1] + (b.t[1] - f.t[1]) * e]};
        if (k >= 1) { this.view = b; this.anim = null; }
      }
      this.draw(now);
      if (this.anim || Object.values(this.pulses).some(t0 => now - t0 < 900) || now - this.introT0 < 600) this.kick();
    }
    setupTips() {
      const tip = this.tip = document.createElement('div'); tip.className = 'maptip'; tip.hidden = true; this.el.appendChild(tip);
      this.canvas.addEventListener('mousemove', e => this.hoverCap(e));
      this.canvas.addEventListener('mouseleave', () => { tip.hidden = true; });
    }
    capHit(e) {
      const c = this._cap; if (!c || this.scene.capital !== true) return false; const r = this.canvas.getBoundingClientRect();
      return Math.hypot(e.clientX - r.left - c.x, e.clientY - r.top - c.y) < 16;
    }
    showTip() {
      const c = this._cap, tip = this.tip; tip.innerHTML = NB.capitalCard(this.scene.target); tip.hidden = false;
      const w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = Math.max(6, Math.min(this.W - w - 6, c.x - w / 2)) + 'px';
      tip.style.top = (c.y + 16 + h > this.H ? Math.max(6, c.y - 16 - h) : c.y + 16) + 'px';
    }
    hoverCap(e) {
      if (!this.tip || e.buttons) return;
      if (this.capHit(e)) { this.showTip(); this.canvas.style.cursor = 'help'; } else { this.tip.hidden = true; this.canvas.style.cursor = this.onPick ? 'pointer' : ''; }
    }
    click(e) {
      if (this.moved) return;
      if (this.tip) { if (this.capHit(e)) { this.showTip(); return; } this.tip.hidden = true; }
      if (!this.onPick || !this.view || !this.scene) return;
      const r = this.canvas.getBoundingClientRect(), ll = this.proj.invert([e.clientX - r.left, e.clientY - r.top]); if (!ll) return;
      const names = [this.scene.target, ...(this.scene.mode === 'zoom' ? (this.scene.rev || []).map(x => x.n) : [])];
      for (const n of names) if (NB.ents.get(n).idx.some(i => d3.geoContains(feats[i], ll))) { this.onPick(n); return; }
    }
    chip(text, x, y, color, dashed) {
      const ctx = this.ctx, W = this.W, H = this.H;
      ctx.font = '600 12px Inter,system-ui,sans-serif';
      const w = ctx.measureText(text).width + 16, h = 22;
      x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, x));
      const hit = (cy) => this._placed.some(q => x - w / 2 < q[0] + q[2] + 2 && x + w / 2 + 2 > q[0] && cy - h / 2 < q[1] + q[3] + 2 && cy + h / 2 + 2 > q[1]);
      let yy = Math.max(14, Math.min(H - 14, y));
      for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4]) { const cy = Math.max(14, Math.min(H - 14, y + k * (h + 3))); yy = cy; if (!hit(cy)) break; }
      this._placed.push([x - w / 2, yy - h / 2, w, h]);
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, yy - h / 2, w, h, 11) : ctx.rect(x - w / 2, yy - h / 2, w, h);
      ctx.fillStyle = 'rgba(3,5,11,.9)'; ctx.fill();
      ctx.setLineDash(dashed ? [4, 3] : []); ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#e8ecff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, yy + .5);
    }
    pathFor(idxs) { this.ctx.beginPath(); for (const i of idxs) this.gpath(feats[i]); }
    draw(now) {
      const sc = this.scene, v = this.view; if (!sc || !v || !this.W) return;
      const ctx = this.ctx, proj = this.proj; now = now || performance.now();
      const u = this.user; proj.rotate(v.rot).scale(v.s * u.k).translate([v.t[0] + u.dx, v.t[1] + u.dy]);
      const d = Math.min(2, window.devicePixelRatio || 1); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, this.W, this.H);
      ctx.globalAlpha = Math.min(1, (now - this.introT0) / 500); ctx.lineJoin = 'round'; this._placed = [];
      ctx.beginPath(); this.gpath(grat()); ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1; ctx.stroke();
      const t = NB.ents.get(sc.target), rev = sc.mode === 'outline' ? [] : (sc.rev || []);
      const pf = n => this.pulses[n] ? Math.min(1, (now - this.pulses[n]) / 700) : 1;
      if (sc.mode === 'zoom') for (const r of rev) {
        const N = NB.ents.get(r.n), c = r.color, p = ease(pf(r.n));
        this.pathFor(N.idx); ctx.fillStyle = rgba(c, .2 * p); ctx.fill();
        ctx.setLineDash(r.missed ? [6, 4] : []); ctx.strokeStyle = rgba(c, p); ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]);
      }
      this.pathFor(t.idx); ctx.fillStyle = `rgba(${NB.ar},.16)`; ctx.fill(); ctx.shadowColor = `rgba(${NB.ar},.9)`; ctx.shadowBlur = 16; ctx.strokeStyle = `rgba(${NB.ar},.95)`; ctx.lineWidth = 2; ctx.stroke(); ctx.shadowBlur = 0;
      if (sc.mode === 'border') for (const r of rev) {
        const b = NB.border(sc.target, r.n), p = ease(pf(r.n));
        ctx.beginPath(); this.gpath(b.geom); ctx.lineCap = 'round';
        if (p < 1) { ctx.strokeStyle = rgba(r.color, .35 * (1 - p)); ctx.lineWidth = 6 + 16 * (1 - p); ctx.stroke(); }
        ctx.setLineDash(r.missed ? [9, 7] : []); ctx.shadowColor = r.color; ctx.shadowBlur = 14; ctx.strokeStyle = rgba(r.color, Math.max(.15, p)); ctx.lineWidth = 5; ctx.stroke(); ctx.shadowBlur = 0; ctx.setLineDash([]); ctx.lineCap = 'butt';
      }
      const tc = proj(t.cent) || [this.W / 2, this.H / 2];
      if (sc.labels !== false) for (const r of rev) {
        if (sc.mode === 'zoom') { const pt = proj(NB.ents.get(r.n).cent); if (pt) this.chip(sc.hideNames ? '?' : NB.disp(r.n), pt[0], pt[1], r.color, r.missed); }
        else if (sc.mode === 'border') {
          const b = NB.border(sc.target, r.n); if (!b.label) continue; const pt = proj(b.label); if (!pt) continue;
          let dx = pt[0] - tc[0], dy = pt[1] - tc[1]; const len = Math.hypot(dx, dy) || 1;
          this.chip(sc.hideNames ? '?' : NB.disp(r.n), pt[0] + dx / len * 34, pt[1] + dy / len * 16, r.color, r.missed);
        }
      }
      if (sc.showName !== false && tc[0] > 20 && tc[0] < this.W - 20 && tc[1] > 20 && tc[1] < this.H - 20) {
        ctx.font = '700 22px Unbounded,system-ui,sans-serif'; ctx.fillStyle = `rgba(${NB.ar},.6)`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(NB.disp(sc.target), tc[0], tc[1]);
      }
      this._cap = null;
      if (sc.capital && t.meta && t.meta.cll) {
        const pt = proj([t.meta.cll[1], t.meta.cll[0]]);
        if (pt && pt[0] > 4 && pt[0] < this.W - 4 && pt[1] > 4 && pt[1] < this.H - 4) {
          this._cap = {x:pt[0], y:pt[1]};
          ctx.beginPath(); ctx.arc(pt[0], pt[1], 9, 0, 6.2832); ctx.fillStyle = 'rgba(255,107,94,.25)'; ctx.fill();
          ctx.beginPath(); ctx.arc(pt[0], pt[1], 4.5, 0, 6.2832); ctx.shadowColor = '#ff7a59'; ctx.shadowBlur = 12; ctx.fillStyle = '#ff7a59'; ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.font = '700 12px Inter,system-ui,sans-serif'; ctx.textAlign = pt[0] > this.W - 90 ? 'right' : 'left'; ctx.textBaseline = 'middle';
          if (sc.capital === 'dot') { ctx.globalAlpha = 1; } else {
          const lx = pt[0] + (pt[0] > this.W - 90 ? -11 : 11);
          const tw = ctx.measureText(t.meta.cap).width, bx = pt[0] > this.W - 90 ? lx - tw : lx;
          if (!this._placed.some(q => bx < q[0] + q[2] && bx + tw > q[0] && pt[1] - 8 < q[1] + q[3] && pt[1] + 8 > q[1])) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,5,11,.9)'; ctx.strokeText(t.meta.cap, lx, pt[1]); ctx.fillStyle = '#ffd9d4'; ctx.fillText(t.meta.cap, lx, pt[1]); } }
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  NB.MapView = MapView;

  /* ---------- whole-world map (explore + find-on-map games) ---------- */

  const STYLES = ['neon', 'night', 'atlas', 'continent'], PAL = [168, 275, 335, 48, 208, 100], RHUE = {Africa:40, Americas:335, Asia:150, Europe:270, Oceania:190, Antarctica:210};
  let ATLAS = null;
  const atlasCols = () => {
    if (ATLAS) return ATLAS; ATLAS = new Map(); const L = [...NB.ents.values()].sort((a, b) => b.neighbours.size - a.neighbours.size);
    for (const e of L) { const used = new Set([...e.neighbours].map(n => ATLAS.get(n)).filter(v => v != null)); let c = 0, h = 0; for (const ch of e.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; c = h % PAL.length; for (let t = 0; t < PAL.length && used.has(c); t++) c = (c + 1) % PAL.length; ATLAS.set(e.name, c); }
    return ATLAS;
  };
  const wrapLon = r => ((r + 180) % 360 + 360) % 360 - 180;
  class WorldMap {
    constructor(el, o = {}) {
      this.el = el; this.o = o; this.canvas = document.createElement('canvas'); this.canvas.className = 'mapcanvas'; el.appendChild(this.canvas);
      this.canvas.setAttribute('role', 'img'); this.canvas.setAttribute('aria-label', 'World map of countries. Use the buttons to zoom.');
      this.ctx = this.canvas.getContext('2d'); this.pk = document.createElement('canvas'); this.pctx = this.pk.getContext('2d', {willReadFrequently:true});
      this.bmp = document.createElement('canvas'); this.bctx = this.bmp.getContext('2d');
      this.proj = d3.geoNaturalEarth1(); this.path = d3.geoPath(this.proj, this.ctx); this.bpath = d3.geoPath(this.proj, this.bctx); this.ppath = d3.geoPath(this.proj, this.pctx);
      this.user = {k:1, dx:0, dy:0, rot:0}; this.hovered = null; this.sel = null; this.marks = {}; this.pins = []; this.caps = false; this.ver = 0;
      this.moved = false; this.travel = 0; this.W = 0; this.H = 0; this.dead = false; this.capPts = []; this.ptrs = new Map(); this.baseKey = ''; this.pickKey = ''; this.gesture = 0; this.raf = 0; this.anim = null;
      this.layer = null; this.lmarks = {}; this.lsel = null; this.lhov = null; this.llabels = new Set(); this.lkey = '';
      this.mstyle = 'plain'; this.showLabels = false; this.dots = [];
      if (o.atlas) { let st = 'neon'; try { st = localStorage.getItem('turtlas-mapstyle2') || 'neon'; } catch (x) {} this.mstyle = STYLES.includes(st) ? st : 'neon'; this.showLabels = o.labels !== false; }
      if (o.atlas && NB.MASCOT) { const t = document.createElement('div'); t.className = 'mapturtle'; t.setAttribute('aria-hidden', 'true'); t.innerHTML = NB.MASCOT; el.appendChild(t); this.mt = t; const lg = document.createElement('div'); lg.className = 'maplegend'; lg.innerHTML = '<i></i> Dotted line: disputed or unsettled border'; el.appendChild(lg); this.lg = lg; }
      this.names = [...NB.ents.keys()]; this.ids = new Map(this.names.map((n, i) => [n, i + 1]));
      this.setup(); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize();
    }
    destroy() { this.dead = true; cancelAnimationFrame(this.raf); clearTimeout(this.settleT); this.ro.disconnect(); this.canvas.remove(); if (this.zc) this.zc.remove(); }
    setup() {
      const c = this.canvas, ptrs = this.ptrs; c.style.touchAction = 'none';
      c.addEventListener('wheel', e => { e.preventDefault(); const r = c.getBoundingClientRect(); this.nudge(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018))); }, {passive:false});
      c.addEventListener('pointerdown', e => { try { c.setPointerCapture(e.pointerId); } catch (x) {} this.anim = null; if (!ptrs.size) { this.moved = false; this.travel = 0; } ptrs.set(e.pointerId, [e.clientX, e.clientY]); });
      c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect(), prev = ptrs.get(e.pointerId);
        if (!prev) { if (e.pointerType === 'mouse') this.hover(e.clientX - r.left, e.clientY - r.top); return; }
        if (ptrs.size === 1) { const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; this.travel += Math.abs(dx) + Math.abs(dy); if (this.travel > 6) { this.moved = true; this.pan(dx, dy); this.go(); } }
        else if (ptrs.size === 2) {
          const other = [...ptrs.entries()].find(([id]) => id !== e.pointerId)[1];
          const d0 = Math.hypot(prev[0] - other[0], prev[1] - other[1]), d1 = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
          const m0 = [(prev[0] + other[0]) / 2, (prev[1] + other[1]) / 2], m1 = [(e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2];
          this.moved = true; this.pan(m1[0] - m0[0], m1[1] - m0[1]); if (d0 > 0) this.zoomAt(m1[0] - r.left, m1[1] - r.top, d1 / d0); this.go();
        }
        ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      });
      const up = e => ptrs.delete(e.pointerId); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      c.addEventListener('mouseleave', () => { if (this.hovered) { this.hovered = null; this.go(true); } this.o.onHover && this.o.onHover(null); });
      c.addEventListener('dblclick', e => { const r = c.getBoundingClientRect(); this.nudge(e.clientX - r.left, e.clientY - r.top, 2.2); });
      c.addEventListener('click', e => {
        if (this.moved) return; const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        this.setProj(); this.o.onClick && this.o.onClick({hit:this.hitAt(x, y), ll:this.proj.invert([this.normX(x), y]), x, y});
      });
      const zc = this.zc = document.createElement('div'); zc.className = 'zoomctl';
      const mk = (t, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', label); b.onclick = fn; zc.appendChild(b); };
      mk('+', 'Zoom in', () => this.nudge(this.W / 2, this.H / 2, 1.8)); mk('−', 'Zoom out', () => this.nudge(this.W / 2, this.H / 2, 1 / 1.8)); mk('⟲', 'Whole world', () => this.reset());
      if (this.o.atlas) {
        mk('🎨', 'Change map style', e => { const i = STYLES.indexOf(this.mstyle); this.setStyle(STYLES[(i + 1) % STYLES.length]); e.currentTarget.title = 'Style: ' + this.mstyle; });
        const lb = document.createElement('button'); lb.type = 'button'; lb.textContent = 'Aa'; lb.setAttribute('aria-label', 'Toggle country names'); lb.style.fontSize = '13px'; lb.onclick = () => { this.o.labelsUser = !this.showLabels; this.setLabels(!this.showLabels); }; zc.appendChild(lb); this.lblBtn = lb;
      }
      this.el.appendChild(zc);
    }
    resize() {
      const r = this.el.getBoundingClientRect(); this.W = r.width; this.H = r.height; if (!this.W || !this.H) return;
      const d = Math.min(2, window.devicePixelRatio || 1);
      for (const [cv, w, h] of [[this.canvas, this.W * d, this.H * d], [this.bmp, this.W * d, this.H * d], [this.pk, this.W, this.H]]) { cv.width = Math.round(w); cv.height = Math.round(h); }
      this.proj.fitExtent([[6, 6], [this.W - 6, this.H - 6]], {type:'Sphere'}); this.proj.rotate([0, 0]); this.b = {s:this.proj.scale(), t:this.proj.translate()}; this.ww0 = this.proj([179.999, 0])[0] - this.proj([-179.999, 0])[0]; this.hh0 = this.proj([0, -90])[1] - this.proj([0, 90])[1]; this.baseKey = ''; this.draw();
    }
    /* ---- smooth motion: while moving we scale a cached picture of the map; the sharp redraw happens when motion stops ---- */
    go(now) { if (now) { this.draw(); return; } this.gesture = 1; clearTimeout(this.settleT); this.settleT = setTimeout(() => { this.gesture = 0; this.go(true); }, 130); if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }
    /* ---- the map wraps around the world like GeoGuessr: panning sideways turns the globe (rot), so nothing ever runs out ---- */
    ww() { return (this.ww0 || this.W) * this.user.k; }
    normX(x) { const ww = this.ww(), left = this.b.t[0] + this.user.dx - ww / 2; return left + (((x - left) % ww) + ww) % ww; }
    pxPerDeg() {
      this.setProj(); const ll = this.proj.invert([this.W / 2, this.H / 2]) || [0, 0], a = this.proj(ll), q = this.proj([ll[0] + .5, ll[1]]); let d = (q[0] - a[0]) * 2;
      if (!(d > 0 && d < this.ww())) d = this.ww() / 360; return d;
    }
    pan(px, py) { const u = this.user, d = this.pxPerDeg(); u.rot = wrapLon(u.rot + px / d); u.dy += py; }
    normView() {
      const u = this.user; u.rot = wrapLon(u.rot || 0); u.dx = 0; if (!this.hh0) return;
      const hs = this.hh0 * u.k, t1 = this.b.t[1];
      if (hs <= this.H - 12) u.dy = 0; else u.dy = Math.max(this.H - 6 - hs / 2 - t1, Math.min(6 + hs / 2 - t1, u.dy));
    }
    zoomAt(x, y, f) {
      if (!this.b) return; const u = this.user, k2 = Math.max(1, Math.min(80, u.k * f)); f = k2 / u.k; if (f === 1) return; const t = this.b.t;
      this.setProj(); const ll = this.proj.invert([this.normX(x), y]);
      u.dy = y - t[1] - f * (y - t[1] - u.dy); u.k = k2; this.normView();
      if (ll && isFinite(ll[0])) {
        this.setProj(); const p = this.proj(ll); let q = this.proj([ll[0] + .5, ll[1]]), d = (q[0] - p[0]) * 2;
        if (!(d > 0 && d < this.ww())) { q = this.proj([ll[0] - .5, ll[1]]); d = (p[0] - q[0]) * 2; }
        if (d > 1e-6) { let off = x - p[0]; const ww = this.ww(); off = ((off % ww) + ww * 1.5) % ww - ww / 2; u.rot = wrapLon(u.rot + off / d); }
      }
    }
    nudge(x, y, f) {
      const A = this.anim && this.anim.type === 'zoom' ? this.anim : (this.anim = {type:'zoom', kt:this.user.k});
      A.x = x; A.y = y; A.kt = Math.max(1, Math.min(80, A.kt * f)); this.step();
    }
    animateTo(u2, ms = 520) { this.anim = {type:'fly', from:{...this.user}, to:u2, t0:performance.now(), ms}; this.step(); }
    step() {
      if (this.stepping) return; this.stepping = true;
      const tick = now => {
        const A = this.anim; if (!A || this.dead) { this.stepping = false; this.gesture = 0; this.go(true); return; }
        this.gesture = 1;
        if (A.type === 'zoom') {
          const diff = A.kt / this.user.k; const f = Math.abs(Math.log(diff)) < .004 ? diff : Math.pow(diff, .24);
          this.zoomAt(A.x, A.y, f); this.draw();
          if (Math.abs(Math.log(A.kt / this.user.k)) < .004) { this.anim = null; this.stepping = false; this.gesture = 0; this.draw(); return; }
        } else {
          const p = Math.min(1, (now - A.t0) / A.ms), e = 1 - Math.pow(1 - p, 3), u = this.user, a = A.from, b2 = A.to;
          u.k = Math.exp(Math.log(a.k) + (Math.log(b2.k) - Math.log(a.k)) * e); u.dx = 0; u.dy = a.dy + (b2.dy - a.dy) * e; u.rot = wrapLon((a.rot || 0) + wrapLon((b2.rot || 0) - (a.rot || 0)) * e); this.draw();
          if (p >= 1) { this.anim = null; this.stepping = false; this.gesture = 0; this.draw(); return; }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    reset() { this.animateTo({k:1, dx:0, dy:0, rot:0}); }
    /* fit a set of features, centring the world on them: Oceania is shown whole, with the Pacific in the middle */
    fitView(fc, pad, maxK) {
      const c = d3.geoCentroid(fc); let rot = -c[0], tp = null, k = 1, dy = 0;
      for (let n = 0; n < 2; n++) {
        tp = d3.geoNaturalEarth1().rotate([rot, 0]).fitExtent([[pad, pad], [this.W - pad, this.H - pad]], fc);
        const ppd = (tp([179.9, 0])[0] - tp([-179.9, 0])[0]) / 359.8, dev = this.W / 2 - tp.translate()[0];
        if (n === 0 && ppd > 0) rot = wrapLon(rot - dev / ppd);
      }
      k = Math.max(1, Math.min(maxK || 80, tp.scale() / this.b.s)); dy = tp.translate()[1] - this.b.t[1];
      return {k, dx:0, dy, rot};
    }
    zoomTo(names) {
      if (!this.b) return; if (!names || !names.length) return this.reset();
      const set = []; for (const n of names) { const e = NB.ents.get(n); for (const i of e.focus) set.push(NB.geo.feats[i]); }
      this.animateTo(this.fitView({type:'FeatureCollection', features:set}, 24));
    }

    /* ---- physical-geography layer (seas, rivers, lakes, mountains) ---- */
    setLayer(L) {
      if (!L) { this.layer = null; this.lmarks = {}; this.lsel = null; this.lhov = null; this.llabels = new Set(); this.ver++; this.pickKey = ''; this.canvas.setAttribute('aria-label', 'World map of countries. Use the buttons to zoom.'); this.go(true); return; }
      const flip = g => { if (g.type === 'Polygon') g.coordinates = g.coordinates.map(r => r.slice().reverse()); else if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map(p => p.map(r => r.slice().reverse())); };
      for (const it of L.items) { if (!it._f) { it._f = {type:'Feature', geometry:it.g}; it._area = d3.geoArea(it._f); if (it._area > 6.2832 && it.g.type !== 'MultiLineString') { flip(it.g); it._area = d3.geoArea(it._f); } } }
      this.layer = {kind:L.kind, items:L.items, order:[...L.items].sort((a, b) => b._area - a._area), line:L.kind === 'river'};
      this.lmarks = {}; this.lsel = null; this.lhov = null; this.llabels = new Set(); this.ver++; this.pickKey = '';
      this.canvas.setAttribute('aria-label', 'Map of ' + (L.label || 'features') + '. Tap a feature. Use the buttons to zoom.'); this.go(true);
    }
    lmark(id, color) { if (color) this.lmarks[id] = color; else delete this.lmarks[id]; this.ver++; this.go(true); }
    lclear() { this.lmarks = {}; this.llabels = new Set(); this.lsel = null; this.ver++; this.go(true); }
    lselect(id) { this.lsel = id; this.go(true); }
    llabel(id, on = true) { if (on) this.llabels.add(id); else this.llabels.delete(id); this.go(true); }
    layerStyle(it) {
      const k = this.layer.kind, m = this.lmarks[it.id];
      if (k === 'sea') { let hh = 0; for (const ch of it.id) hh = (hh * 31 + ch.charCodeAt(0)) % 997; const hue = 192 + hh % 60; return {fill:m ? m + '66' : `hsla(${hue},85%,56%,${it.t === 'ocean' ? .12 : .27})`, stroke:m || 'rgba(160,205,255,.7)', w:m ? 2.4 : 1.1}; }
      if (k === 'river') return {stroke:m || '#52c8ff', w:m ? 3.2 : 1.9};
      if (k === 'lake') return {fill:m ? m + 'aa' : '#2f8dff', stroke:m || '#9bd0ff', w:m ? 2.2 : 1};
      return {fill:m ? m + '77' : 'rgba(255,170,64,.34)', stroke:m || '#ffb347', w:m ? 2 : 1};
    }
    visible(it, m = 30) { const bp = this._bp || (this._bp = d3.geoPath(this.proj)); const b = bp.bounds(it._f); return b[0][0] <= this.W + m && b[1][0] >= -m && b[0][1] <= this.H + m && b[1][1] >= -m; }
    paintLayer(ctx, path) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const it of this.layer.order) {
        if (!this.visible(it)) continue;
        const st = this.layerStyle(it); ctx.beginPath(); path(it._f);
        if (st.fill) { ctx.fillStyle = st.fill; ctx.fill(); }
        ctx.strokeStyle = st.stroke; ctx.lineWidth = st.w; ctx.stroke();
      }
      if (this.layer.kind === 'river') for (const it of this.layer.order) { if (this.lmarks[it.id] && this.visible(it)) { const st = this.layerStyle(it); ctx.beginPath(); path(it._f); ctx.strokeStyle = st.stroke; ctx.lineWidth = st.w; ctx.stroke(); } }
    }
    overlayLayer(ctx) {
      if (this.gesture) return; const by = this.layer.items;
      for (const id of [this.lhov, this.lsel]) { if (!id) continue; const it = by.find(x => x.id === id); if (!it) continue; ctx.beginPath(); this.path(it._f); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = id === this.lsel ? '#ffffff' : `rgba(${NB.ar},.95)`; ctx.lineWidth = id === this.lsel ? 3 : 2.4; ctx.stroke(); }
      const ids = new Set(this.llabels); if (this.lhov && this.o.hoverLabel !== false) ids.add(this.lhov); if (this.lsel) ids.add(this.lsel);
      ctx.font = '700 12px Inter,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const id of ids) {
        const it = by.find(x => x.id === id); if (!it) continue; const pt = this.proj(it.a); if (!pt || pt[0] < 0 || pt[0] > this.W || pt[1] < 0 || pt[1] > this.H) continue;
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(3,5,11,.95)'; ctx.strokeText(it.n, pt[0], pt[1]); ctx.fillStyle = '#fff'; ctx.fillText(it.n, pt[0], pt[1]);
      }
    }
    layerHit(x, y) {
      if (this.layer.kind === 'sea') {
        /* seas are tested on the globe itself (not the drawn picture), so polygons that wrap round the pole or cross the date line still answer correctly */
        const ll = this.proj.invert([x, y]); if (!ll || !isFinite(ll[0])) return null;
        const south = ll[1] < -60; let first = null;
        for (let j = this.layer.order.length - 1; j >= 0; j--) {
          const it = this.layer.order[j]; const bb = it._gb || (it._gb = d3.geoBounds(it._f)), lon = ll[0], lat = ll[1];
          if (lat < bb[0][1] - 1 || lat > bb[1][1] + 1) continue;
          const inLon = bb[0][0] <= bb[1][0] ? (lon >= bb[0][0] - 1 && lon <= bb[1][0] + 1) : (lon >= bb[0][0] - 1 || lon <= bb[1][0] + 1);
          if (!inLon || !d3.geoContains(it._f, ll)) continue;
          if (south && it.t === 'ocean' && it.id !== 's-southern-ocean') continue;
          return {type:'feat', item:it};
        }
        /* everything south of 60°S that is not one of the small named seas is the Southern Ocean */
        if (south) { const so = this.layer.items.find(i => i.id === 's-southern-ocean'); if (so) return {type:'feat', item:so}; }
        return null;
      }
      const key = this.viewKey() + '|L'; if (this.pickKey !== key) this.buildLayerPick(key);
      const c = this.pctx, k = this.layer.kind, tol = k === 'river' ? 11 : k === 'sea' ? 4 : 8;
      for (let j = this.layer.order.length - 1; j >= 0; j--) {
        const it = this.layer.order[j], p = this.lpaths.get(it); if (!p) continue;
        if (k !== 'river' && c.isPointInPath(p, x, y)) return {type:'feat', item:it};
        c.lineWidth = tol; if (c.isPointInStroke(p, x, y)) return {type:'feat', item:it};
      }
      return null;
    }
    buildLayerPick(key) {
      this.setProj(); this.proj.clipExtent([[-20, -20], [this.W + 20, this.H + 20]]); this.lpaths = new Map(); const gp = d3.geoPath(this.proj);
      for (const it of this.layer.order) { if (!this.visible(it)) continue; const p = new Path2D(); gp.context(p); gp(it._f); this.lpaths.set(it, p); }
      this.proj.clipExtent(null); this.pickKey = key;
    }
    zoomItem(it) {
      if (!this.b || !it) return; const bb = d3.geoBounds(it._f), wide = it.t === 'ocean' || it._area > 1.2 || (bb[1][0] - bb[0][0]) > 120 && bb[0][0] <= bb[1][0];
      if (wide) return this.reset();
      const v = this.fitView({type:'FeatureCollection', features:[it._f]}, 40, 14); this.animateTo(v);
    }
    setCaps(v) { this.caps = v; this.go(true); }
    setLabels(v) { if (!this.o.atlas) return; this.showLabels = !!v; if (this.mt) this.mt.style.display = v ? '' : 'none'; this.ver++; this.go(true); }
    setStyle(st) { if (!this.o.atlas) return; this.mstyle = st; try { localStorage.setItem('turtlas-mapstyle2', st); } catch (x) {} this.ver++; this.go(true); }
    fillFor(e) {
      if (this.marks[e.name]) return this.marks[e.name]; if (!e.inc) return '#0b1128';
      if (this.mstyle === 'atlas') return `hsl(${PAL[atlasCols().get(e.name)]},74%,54%)`;
      if (this.mstyle === 'continent') return `hsl(${RHUE[e.meta && e.meta.r] ?? 200},72%,54%)`;
      if (this.mstyle === 'night') return '#0a1024';
      return this.o.atlas ? `rgba(${NB.ar},.13)` : this.o.fill(e.name);
    }
    dottedPass(ctx, color, glow) {
      ctx.save(); ctx.beginPath(); this.bpath(NB.mesh.dotted); ctx.setLineDash([1, 4]); ctx.lineCap = 'round'; ctx.lineWidth = 2.3; ctx.strokeStyle = color;
      if (glow) { ctx.shadowColor = `rgba(${NB.ar},.9)`; ctx.shadowBlur = 6; } ctx.stroke(); ctx.restore();
    }
    paintExtras(ctx, feats, owner) {
      const A = this.o.atlas && !this.layer; this.dots = []; if (!A) return;
      ctx.save(); ctx.beginPath(); this.bpath(NB.mesh.outer); this.bpath(NB.mesh.solid);
      const gl = this.mstyle === 'neon' || this.mstyle === 'night'; ctx.shadowColor = `rgba(${NB.ar},.95)`; ctx.shadowBlur = gl ? 11 : 5; ctx.strokeStyle = `rgba(${NB.ar},${gl ? .9 : .3})`; ctx.lineWidth = gl ? 1.1 : .8; ctx.stroke(); if (gl) { ctx.shadowBlur = 3; ctx.stroke(); } ctx.restore();
      this.dottedPass(ctx, gl ? `rgba(${NB.ar},.95)` : 'rgba(235,242,255,.9)', gl);
      const gp = d3.geoPath(this.proj), W = this.W, H = this.H, rows = [];
      for (const e of NB.list) {
        const ib = e.focus.map(i => gp.bounds(NB.geo.feats[i])), x0 = Math.min(...ib.map(b => b[0][0])), y0 = Math.min(...ib.map(b => b[0][1])), x1 = Math.max(...ib.map(b => b[1][0])), y1 = Math.max(...ib.map(b => b[1][1]));
        if (!isFinite(x0) || x1 < 0 || x0 > W || y1 < 0 || y0 > H) continue;
        const c = gp.centroid(NB.geo.feats[e.largest]); if (!isFinite(c[0])) continue; rows.push({e, w:x1 - x0, h:y1 - y0, c});
      }
      rows.sort((a, b) => b.w * b.h - a.w * a.h);
      for (const r of rows) if (r.w < 7 && r.h < 7 && r.c[0] > 4 && r.c[0] < W - 4 && r.c[1] > 4 && r.c[1] < H - 4) {
        this.dots.push({name:r.e.name, x:r.c[0], y:r.c[1]});
        ctx.beginPath(); ctx.arc(r.c[0], r.c[1], 4, 0, 6.2832); ctx.fillStyle = `rgba(${NB.ar},.28)`; ctx.fill();
        ctx.beginPath(); ctx.arc(r.c[0], r.c[1], 1.8, 0, 6.2832); ctx.fillStyle = `rgb(${NB.ar})`; ctx.fill();
      }
      if (!this.showLabels) return;
      const placed = []; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      for (const r of rows) {
        if (!r.e.inc || r.w < 14 || this.marks[r.e.name]) continue; const nm = r.e.meta.n || r.e.name, fs = Math.max(0, Math.min(13, r.w / (nm.length * .56)));
        if (fs < 7.5 || fs * 1.2 > r.h + 4) continue; ctx.font = `600 ${fs.toFixed(1)}px Inter,system-ui,sans-serif`; const tw = ctx.measureText(nm).width, bx = r.c[0] - tw / 2, by = r.c[1] - fs / 2;
        if (bx < 2 || bx + tw > W - 2 || placed.some(q => bx < q[0] + q[2] && bx + tw > q[0] && by < q[1] + q[3] && by + fs > q[1])) continue;
        placed.push([bx, by, tw, fs]); const dk = this.mstyle === 'atlas' || this.mstyle === 'continent'; ctx.lineWidth = 3; ctx.strokeStyle = dk ? 'rgba(255,255,255,.55)' : 'rgba(3,5,11,.8)'; ctx.strokeText(nm, r.c[0], r.c[1]); ctx.fillStyle = dk ? '#07101f' : 'rgba(235,242,255,.92)'; ctx.fillText(nm, r.c[0], r.c[1]);
      }
    }
    select(n) { this.sel = n; this.go(true); }
    mark(n, color) { this.marks[n] = color; this.ver++; this.go(true); }
    clearMarks() { this.marks = {}; this.pins = []; this.ver++; this.go(true); }
    pin(ll, color, label) { this.pins.push({ll, color, label}); this.go(true); }
    hover(x, y) {
      if (this.layer) { if (this.gesture) return; const hit = this.hitAt(x, y), id = hit ? hit.item.id : null; if (id !== this.lhov) { this.lhov = id; this.go(true); } this.canvas.style.cursor = hit ? 'pointer' : ''; this.o.onHover && this.o.onHover(hit, {x, y}); return; }
      if (this.gesture) return; const hit = this.hitAt(x, y), name = hit ? hit.name : null;
      if (name !== this.hovered) { this.hovered = name; this.go(true); }
      this.canvas.style.cursor = hit ? 'pointer' : '';
      this.o.onHover && this.o.onHover(hit, {x, y});
    }
    viewKey() { const u = this.user; return u.k.toFixed(4) + '|' + (u.rot || 0).toFixed(3) + '|' + u.dx.toFixed(1) + '|' + u.dy.toFixed(1) + '|' + this.W + '|' + this.H + '|' + this.ver; }
    hitAt(x, y) {
      x = this.normX(x);
      if (this.layer) return this.layerHit(x, y);
      if (this.caps) { let best = null, bd = Math.min(6, 2.6 + this.user.k * .3) + 3; for (const p of this.capPts) { const dd = Math.hypot(p.x - x, p.y - y); if (dd < bd) { bd = dd; best = p; } } if (best) return {type:'cap', name:best.name}; }
      if (this.dots.length && this.baseKey === this.viewKey()) { let bd = 13, bn = null; for (const p of this.dots) { const dd = Math.hypot(p.x - x, p.y - y); if (dd < bd) { bd = dd; bn = p.name; } } if (bn) return {type:'country', name:bn}; }
      const key = this.viewKey(); if (this.pickKey !== key) this.buildPick(key);
      const px = this.pctx.getImageData(Math.max(0, Math.min(this.pk.width - 1, Math.round(x))), Math.max(0, Math.min(this.pk.height - 1, Math.round(y))), 1, 1).data;
      if (px[3] === 255 && px[2] === 128) { const n = this.names[px[0] + px[1] * 256 - 1]; if (n) return {type:'country', name:n}; }
      return null;
    }
    setProj() { const u = this.user; this.proj.precision(u.k > 6 ? .35 : u.k > 2 ? .6 : 1.2); this.proj.rotate([u.rot || 0, 0]).scale(this.b.s * u.k).translate([this.b.t[0] + u.dx, this.b.t[1] + u.dy]); }
    buildPick(key) {
      this.setProj(); const {feats, owner} = NB.geo; this.pctx.clearRect(0, 0, this.pk.width, this.pk.height);
      this.proj.clipExtent([[0, 0], [this.W, this.H]]);
      for (let i = 0; i < feats.length; i++) { const id = this.ids.get(owner[i]); this.pctx.fillStyle = `rgb(${id & 255},${id >> 8},128)`; this.pctx.beginPath(); this.ppath(feats[i]); this.pctx.fill(); }
      this.proj.clipExtent(null); this.pickKey = key;
    }
    renderBase(key) {
      const d = Math.min(2, window.devicePixelRatio || 1), ctx = this.bctx, {feats, owner} = NB.geo; this.setProj(); this.proj.clipExtent([[-4, -4], [this.W + 4, this.H + 4]]);
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, this.W, this.H); ctx.lineJoin = 'round';
      ctx.beginPath(); this.bpath({type:'Sphere'}); let og = '#050816'; if (this.o.atlas) { og = ctx.createRadialGradient(this.W / 2, this.H / 2, 0, this.W / 2, this.H / 2, Math.max(this.W, this.H) * .62); og.addColorStop(0, '#0a1a38'); og.addColorStop(1, '#040713'); } ctx.fillStyle = og; ctx.fill();
      ctx.beginPath(); this.bpath(grat()); ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1; ctx.stroke();
      if (this.layer && this.layer.kind === 'sea') this.paintLayer(ctx, this.bpath);
      const glowy = this.o.atlas && (this.mstyle === 'neon' || this.mstyle === 'night'); ctx.strokeStyle = glowy ? `rgba(${NB.ar},.6)` : 'rgba(3,5,11,.9)'; ctx.lineWidth = glowy ? .9 : .6;
      for (let i = 0; i < feats.length; i++) { const e = NB.ents.get(owner[i]); ctx.beginPath(); this.bpath(feats[i]); ctx.fillStyle = this.fillFor(e); ctx.fill(); }
      ctx.beginPath(); this.bpath(NB.mesh.outer); this.bpath(NB.mesh.solid); ctx.stroke();
      if (!(this.o.atlas && !this.layer)) this.dottedPass(ctx, 'rgba(235,242,255,.9)');
      this.paintExtras(ctx, feats, owner);
      if (this.layer && this.layer.kind !== 'sea') this.paintLayer(ctx, this.bpath);
      this.proj.clipExtent(null); this.baseKey = key; this.baseView = {k:this.user.k, dy:this.user.dy, rot:this.user.rot || 0}; this.baseCenter = this.proj.invert([this.W / 2, this.H / 2]);
    }
    draw() {
      if (!this.W || this.dead || !this.b) return; this.normView(); const ctx = this.ctx, d = Math.min(2, window.devicePixelRatio || 1), u = this.user, {feats} = NB.geo, key = this.viewKey();
      if (this.baseKey !== key && (!this.gesture || !this.baseKey)) this.renderBase(key);
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, this.W, this.H);
      if (this.baseKey === key) ctx.drawImage(this.bmp, 0, 0, this.W, this.H);
      else {
        /* mid-motion: slide and scale the last sharp picture, repeated left and right so the world seems endless */
        const v = this.baseView, s = u.k / v.k; this.setProj(); const c0 = this.baseCenter, P = c0 ? this.proj(c0) : [this.W / 2, this.H / 2], ww = this.ww();
        for (const off of [-ww, 0, ww]) { ctx.setTransform(d * s, 0, 0, d * s, d * (P[0] + off - s * this.W / 2), d * (P[1] - s * this.H / 2)); ctx.drawImage(this.bmp, 0, 0, this.W, this.H); }
        ctx.setTransform(d, 0, 0, d, 0, 0);
      }
      this.setProj(); ctx.lineJoin = 'round';
      if (!this.gesture) for (const n of [this.sel, this.hovered]) if (n) { ctx.beginPath(); for (const i of NB.ents.get(n).idx) this.path(feats[i]); ctx.strokeStyle = n === this.sel ? '#ffffff' : `rgba(${NB.ar},.95)`; ctx.shadowColor = `rgba(${NB.ar},.9)`; ctx.shadowBlur = 12; ctx.lineWidth = 2; ctx.stroke(); ctx.shadowBlur = 0; }
      if (this.layer) this.overlayLayer(ctx);
      this.capPts = [];
      if (this.caps) {
        const r = Math.min(6, 2.6 + u.k * .3); ctx.font = '600 11px Inter,system-ui,sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        for (const e of NB.list) {
          const ll = NB.capLL(e.name); if (!ll) continue; const pt = this.proj(ll); if (!pt || pt[0] < -10 || pt[0] > this.W + 10 || pt[1] < -10 || pt[1] > this.H + 10) continue;
          this.capPts.push({name:e.name, x:pt[0], y:pt[1]});
          ctx.beginPath(); ctx.arc(pt[0], pt[1], r, 0, 6.2832); ctx.fillStyle = '#ff7a59'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
          if (e.name === this.sel && !this.gesture) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,5,11,.9)'; ctx.strokeText(e.meta.cap, pt[0] + r + 3, pt[1]); ctx.fillStyle = '#ffe3de'; ctx.fillText(e.meta.cap, pt[0] + r + 3, pt[1]); }
        }
      }
      for (const p of this.pins) {
        const pt = this.proj(p.ll); if (!pt) continue;
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 11, 0, 6.2832); ctx.fillStyle = p.color + '44'; ctx.fill();
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 5.5, 0, 6.2832); ctx.fillStyle = p.color; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        if (p.label) { ctx.font = '700 12px Inter,system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,5,11,.95)'; ctx.strokeText(p.label, pt[0] + 12, pt[1]); ctx.fillStyle = '#fff'; ctx.fillText(p.label, pt[0] + 12, pt[1]); }
      }
    }
  }
  NB.WorldMap = WorldMap;
  return NB;
})();
