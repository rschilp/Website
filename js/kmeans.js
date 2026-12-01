/* =====================================================================
   Live K-means hero
   - Lloyd's algorithm on 2-D points, one iteration per tick
   - Shaded regions show which centroid owns each part of the plane
   - Controls: k, init method (random / k-means++ / bad), play, step, new data
   - Drag a centroid to restart from there; click empty space to drop points
   Expects: canvas#km, and panel elements #kval #kup #kdn #init #play #stepb #newd
            #it #wcss #status #tip #spark #panel #ptoggle
   ===================================================================== */
(() => {
  const cv = document.getElementById('km'); if (!cv) return;
  const cx = cv.getContext('2d');
  const $ = id => document.getElementById(id);
  const COLORS = ['#c6ff3d', '#5ee0ff', '#ff6ad5', '#ffa53c', '#a98bff', '#f2f2f2'];
  const RGB = COLORS.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const S = {
    W: 0, H: 0, k: 3, init: 'pp', playing: true, visible: true,
    pts: [], cents: [], iter: 0, hist: [], converged: false, empty: 0,
    lastTick: 0, tickMs: 750, idleSince: 0, userTouched: false,
  };
  window.__kmeans = S;   // handy for poking at it from the console

  const rand = (a, b) => a + Math.random() * (b - a);
  const gauss = () => Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());
  const narrow = () => S.W < 820;
  const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

  // Where clusters live: right of the name (below the panel) on desktop, above the name on phones.
  function zone() {
    return narrow()
      ? { x0: S.W * .10, x1: S.W * .90, y0: S.H * .14, y1: S.H * .44 }
      : { x0: S.W * .50, x1: S.W * .95, y0: S.H * .46, y1: S.H * .95 };
  }

  /* ---------- data: k well-separated Gaussian blobs ---------- */
  function makeData(nBlobs = S.k) {
    const z = zone(), span = Math.min(z.x1 - z.x0, z.y1 - z.y0);
    const sd = span * (narrow() ? .085 : .07), minSep = sd * 4.2;
    const centers = [];
    for (let tries = 0; centers.length < nBlobs && tries < 600; tries++) {
      const c = { x: rand(z.x0 + sd * 1.5, z.x1 - sd * 1.5), y: rand(z.y0 + sd * 1.5, z.y1 - sd * 1.5) };
      if (centers.every(o => Math.sqrt(d2(o, c)) > minSep)) centers.push(c);
    }
    const total = narrow() ? 750 : 1100, old = S.pts;
    S.pts = [];
    centers.forEach(c => {
      const n = Math.round(total / centers.length * rand(.75, 1.25)), s = sd * rand(.8, 1.15);
      for (let i = 0; i < n; i++) {
        const src = old[S.pts.length];   // reuse old positions so points glide to their new home
        S.pts.push({ tx: c.x + gauss() * s, ty: c.y + gauss() * s,
                     x: src ? src.x : rand(0, S.W), y: src ? src.y : rand(0, S.H), k: -1, a: src ? src.a : 0 });
      }
    });
  }

  /* ---------- starting centroids ---------- */
  // k-means++ seeding: each new centroid picked with probability ∝ squared distance to the nearest existing one
  function ppSeed(P, k) {
    const C = [{ ...P[Math.floor(Math.random() * P.length)] }];
    while (C.length < k) {
      const D = P.map(p => Math.min(...C.map(c => d2(p, c))));
      let r = Math.random() * D.reduce((a, b) => a + b, 0), i = 0;
      while ((r -= D[i]) > 0 && i < P.length - 1) i++;
      C.push({ ...P[i] });
    }
    return C;
  }
  // Run Lloyd's silently from a seeding and return the WCSS it converges to.
  function finalWcss(P, seed) {
    const C = seed.map(c => ({ ...c })), k = C.length, lab = new Int8Array(P.length);
    let w = 0;
    for (let it = 0; it < 50; it++) {
      let changed = 0; w = 0;
      P.forEach((p, n) => {
        let b = 0, bd = Infinity;
        for (let i = 0; i < k; i++) { const d = d2(p, C[i]); if (d < bd) { bd = d; b = i; } }
        if (lab[n] !== b) { changed++; lab[n] = b; }
        w += bd;
      });
      const sx = new Float64Array(k), sy = new Float64Array(k), n = new Uint32Array(k);
      P.forEach((p, j) => { sx[lab[j]] += p.x; sy[lab[j]] += p.y; n[lab[j]]++; });
      C.forEach((c, i) => { if (n[i]) { c.x = sx[i] / n[i]; c.y = sy[i] / n[i]; } });
      if (!changed && it) break;
    }
    return w;
  }
  function initCentroids() {
    const P = S.pts.map(p => ({ x: p.tx, y: p.ty })), k = S.k;
    let C = [];
    if (S.init === 'random') {
      const idx = new Set(); while (idx.size < Math.min(k, P.length)) idx.add(Math.floor(Math.random() * P.length));
      C = [...idx].map(i => ({ ...P[i] }));
    } else if (S.init === 'pp') {
      // k-means++ with n_init = 8 (like scikit-learn): try 8 seedings silently,
      // run each to convergence, and animate the one that ends with the lowest WCSS.
      let best = null, bestW = Infinity;
      for (let trial = 0; trial < 8; trial++) {
        const seed = ppSeed(P, k), w = finalWcss(P, seed);
        if (w < bestW) { bestW = w; best = seed; }
      }
      C = best;
    } else {
      // "bad": every centroid bunched in one corner, which often merges real clusters (a local optimum)
      const z = zone(), ox = z.x1 - 10, oy = z.y0 + 10;
      for (let i = 0; i < k; i++) C.push({ x: ox - i * 14, y: oy + (i % 2) * 14 });
    }
    const prev = S.cents;
    S.cents = C.map((c, i) => ({ ...c, vx: prev[i] ? prev[i].vx : c.x, vy: prev[i] ? prev[i].vy : c.y }));
    S.pts.forEach(p => p.k = -1);
    S.iter = 0; S.hist = []; S.converged = false; S.empty = 0;
    updateHud();
  }

  /* ---------- one Lloyd iteration: assign, then move centroids to the mean ---------- */
  function step() {
    if (!S.cents.length) return;
    let changed = 0, wcss = 0;
    for (const p of S.pts) {
      let best = 0, bd = Infinity;
      for (let i = 0; i < S.cents.length; i++) {
        const c = S.cents[i], d = (p.tx - c.x) ** 2 + (p.ty - c.y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      if (p.k !== best) changed++;
      p.k = best; wcss += bd;
    }
    const sx = new Float64Array(S.k), sy = new Float64Array(S.k), n = new Uint32Array(S.k);
    for (const p of S.pts) { sx[p.k] += p.tx; sy[p.k] += p.ty; n[p.k]++; }
    S.cents.forEach((c, i) => { if (n[i]) { c.x = sx[i] / n[i]; c.y = sy[i] / n[i]; } });   // empty cluster: centroid stays put
    S.iter++;
    S.hist.push(wcss / S.pts.length);
    S.converged = changed === 0 && S.iter > 1;
    S.empty = [...n].filter(v => v === 0).length;
    if (S.converged) S.idleSince = performance.now();
    updateHud();
  }

  /* ---------- panel ---------- */
  function updateHud() {
    $('kval').textContent = S.k;
    $('it').textContent = S.iter;
    const last = S.hist[S.hist.length - 1];
    $('wcss').textContent = last ? Math.round(last).toLocaleString() : '—';
    const st = $('status');
    st.textContent = S.converged ? `converged · ${S.iter} iters` : (S.playing ? 'running' : 'paused');
    st.classList.toggle('done', S.converged);
    $('tip').textContent =
      S.converged && S.empty ? `${S.empty} centroid${S.empty > 1 ? 's' : ''} got no points: stuck in a local optimum. Try k-means++.`
      : S.converged && S.init === 'bad' ? 'Bad starts can merge real clusters. Local optimum, not the best answer.'
      : 'Drag a ⊕ centroid · click empty space to drop points';
    drawSpark();
  }
  function drawSpark() {
    const sp = $('spark'), r = devicePixelRatio || 1, w = sp.clientWidth, h = sp.clientHeight;
    if (!w) return;
    sp.width = w * r; sp.height = h * r;
    const g = sp.getContext('2d'); g.scale(r, r);
    g.strokeStyle = '#ffffff12'; g.beginPath(); g.moveTo(0, h - .5); g.lineTo(w, h - .5); g.stroke();
    const Hs = S.hist; if (Hs.length < 2) return;
    const mx = Math.max(...Hs), mn = Math.min(...Hs), span = mx - mn || 1;
    g.strokeStyle = '#c6ff3d'; g.lineWidth = 1.5; g.beginPath();
    Hs.forEach((v, i) => { const x = i / (Hs.length - 1) * w, y = 4 + (1 - (v - mn) / span) * (h - 8); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
  }

  /* ---------- interaction ---------- */
  let mouse = { x: -999, y: -999 }, drag = null, downAt = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const nearestCent = p => S.cents.findIndex(c => (c.vx - p.x) ** 2 + (c.vy - p.y) ** 2 < 30 * 30);
  const touched = () => { S.userTouched = true; S.idleSince = performance.now(); };

  cv.addEventListener('pointermove', e => {
    mouse = pos(e);
    if (drag !== null) {
      const c = S.cents[drag]; c.x = c.vx = mouse.x; c.y = c.vy = mouse.y;
      S.converged = false; S.iter = 0; S.hist = []; updateHud();
    } else cv.className = nearestCent(mouse) >= 0 ? 'grab' : '';
  });
  cv.addEventListener('pointerleave', () => { mouse = { x: -999, y: -999 }; });
  cv.addEventListener('pointerdown', e => {
    const p = pos(e); downAt = p; touched();
    const i = nearestCent(p);
    if (i >= 0) { drag = i; cv.setPointerCapture(e.pointerId); cv.className = 'grabbing'; }
  });
  cv.addEventListener('pointerup', e => {
    const p = pos(e);
    if (drag !== null) { drag = null; cv.className = ''; S.lastTick = 0; return; }
    if (downAt && Math.hypot(p.x - downAt.x, p.y - downAt.y) < 6) {
      for (let i = 0; i < 80; i++) S.pts.push({ tx: p.x + gauss() * 22, ty: p.y + gauss() * 22, x: p.x, y: p.y, k: -1, a: 1 });
      S.converged = false; S.lastTick = 0; updateHud();
    }
  });

  $('kup').onclick = () => { if (S.k < 6) { S.k++; initCentroids(); touched(); } };
  $('kdn').onclick = () => { if (S.k > 2) { S.k--; initCentroids(); touched(); } };
  $('init').onclick = e => {
    const v = e.target.dataset.v; if (!v) return;
    S.init = v; [...$('init').children].forEach(b => b.classList.toggle('on', b === e.target));
    initCentroids(); touched();
  };
  const setPlay = on => { S.playing = on; $('play').textContent = on ? 'pause' : 'play'; $('play').classList.toggle('on', on); updateHud(); };
  $('play').onclick = () => { setPlay(!S.playing); touched(); };
  $('stepb').onclick = () => { setPlay(false); step(); touched(); };
  $('newd').onclick = () => { makeData(); initCentroids(); touched(); };
  $('ptoggle').onclick = () => { $('panel').classList.toggle('open'); setTimeout(drawSpark, 0); };

  /* ---------- rendering ---------- */
  let DPR = 1;
  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    S.W = cv.clientWidth; S.H = cv.clientHeight;
    cv.width = S.W * DPR; cv.height = S.H * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  // Exact Voronoi regions: start from the screen rectangle and clip it by the
  // perpendicular bisector between this centroid and every other one.
  function clip(poly, a, b) {
    // keep the side of the bisector of a→b that is closer to a
    const nx = b.vx - a.vx, ny = b.vy - a.vy, mx = (a.vx + b.vx) / 2, my = (a.vy + b.vy) / 2;
    const side = p => (p[0] - mx) * nx + (p[1] - my) * ny;   // ≤ 0 means closer to a
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
      if (sp <= 0) out.push(p);
      if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) {
        const t = sp / (sp - sq);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    return out;
  }
  function drawRegions() {
    const rect = [[0, 0], [S.W, 0], [S.W, S.H], [0, S.H]];
    S.cents.forEach((c, i) => {
      let poly = rect;
      S.cents.forEach((o, j) => { if (i !== j && poly.length) poly = clip(poly, c, o); });
      if (poly.length < 3) return;
      const [r, g, b] = RGB[i];
      cx.beginPath(); poly.forEach(([x, y], n) => n ? cx.lineTo(x, y) : cx.moveTo(x, y)); cx.closePath();
      cx.fillStyle = `rgba(${r},${g},${b},.035)`; cx.fill();
      cx.strokeStyle = `rgba(${r},${g},${b},.28)`; cx.lineWidth = 1; cx.stroke();
    });
  }
  function frame(t) {
    requestAnimationFrame(frame);
    if (!S.visible) return;   // hero scrolled away: save the battery

    if (S.playing && !S.converged && drag === null && t - S.lastTick > S.tickMs) { S.lastTick = t; step(); }
    // after converging, pause a moment, then cycle to fresh data so the hero never goes stale
    if (S.converged && S.playing && t - S.idleSince > (S.userTouched ? 12000 : 4500)) { makeData(); initCentroids(); S.userTouched = false; }

    cx.clearRect(0, 0, S.W, S.H);
    if (S.cents.length) drawRegions();

    for (const p of S.pts) {
      let ox = 0, oy = 0;
      const dx = p.x - mouse.x, dy = p.y - mouse.y, dd = dx * dx + dy * dy;
      if (drag === null && dd < 9000) { const f = (9000 - dd) / 9000 * 18, d = Math.sqrt(dd) || 1; ox = dx / d * f; oy = dy / d * f; }
      const ease = reduced ? 1 : .09;
      p.x += (p.tx + ox - p.x) * ease; p.y += (p.ty + oy - p.y) * ease;
      p.a += ((p.k < 0 ? .5 : 1) - p.a) * .06;
      cx.globalAlpha = p.a; cx.fillStyle = p.k < 0 ? '#6b7078' : COLORS[p.k];
      cx.fillRect(p.x - 1.3, p.y - 1.3, 2.6, 2.6);
    }
    cx.globalAlpha = 1;

    S.cents.forEach((c, i) => {
      if (drag !== i) { c.vx += (c.x - c.vx) * .1; c.vy += (c.y - c.vy) * .1; }
      const big = drag === i ? 20 : 14;
      cx.fillStyle = '#08090bcc'; cx.beginPath(); cx.arc(c.vx, c.vy, big, 0, 7); cx.fill();
      cx.strokeStyle = COLORS[i]; cx.lineWidth = 2;
      cx.beginPath(); cx.arc(c.vx, c.vy, big, 0, 7); cx.stroke();
      cx.beginPath(); cx.moveTo(c.vx - big - 8, c.vy); cx.lineTo(c.vx + big + 8, c.vy);
      cx.moveTo(c.vx, c.vy - big - 8); cx.lineTo(c.vx, c.vy + big + 8); cx.stroke();
    });
  }
  S.frame = frame; S.step = step; S.makeData = makeData; S.initCentroids = initCentroids;

  new IntersectionObserver(([e]) => { S.visible = e.isIntersecting; }).observe(cv);
  resize(); makeData(); initCentroids(); requestAnimationFrame(frame);
  let rT, lastW = innerWidth;
  addEventListener('resize', () => {
    clearTimeout(rT);
    rT = setTimeout(() => {
      const widthChanged = innerWidth !== lastW; lastW = innerWidth;
      resize();
      if (widthChanged) { makeData(); initCentroids(); }   // ignore mobile URL-bar height jitter
    }, 150);
  });
})();
