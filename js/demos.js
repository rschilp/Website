/* =====================================================================
   Project demos. Each one initializes only if its elements are on the page.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);

  /* ---------- Homestream: quick deal score from standard rental formulas ---------- */
  if ($('hs-price')) {
    const fmt = n => n.toLocaleString();
    function deal() {
      const price = +$('hs-price').value, rent = +$('hs-rent').value;
      $('hs-pv').textContent = fmt(price); $('hs-rv').textContent = fmt(rent);
      const noi = rent * 12 * 0.6;                 // assume ~40% of rent goes to vacancy, taxes, insurance, upkeep
      const cap = noi / price * 100, one = rent / price * 100;
      const score = Math.max(0, Math.min(100, Math.round(cap * 9 + (one >= 1 ? 15 : one * 10))));
      $('hs-cap').textContent = cap.toFixed(1) + '%';
      $('hs-one').textContent = one >= 1 ? 'pass' : 'fail';
      $('hs-one').style.color = one >= 1 ? 'var(--lime)' : 'var(--hot)';
      $('hs-score').textContent = score; $('hs-bar').style.width = score + '%';
      $('hs-verdict').textContent = score >= 75 ? 'Strong. Worth a deeper look.' : score >= 50 ? 'Marginal. Negotiate the price.' : 'Pass. The numbers do not work.';
    }
    ['hs-price', 'hs-rent'].forEach(id => $(id).addEventListener('input', deal)); deal();
  }

  /* ---------- Parking Pest: ticket risk by day × hour (illustrative data) ---------- */
  if ($('pp-heat')) {
    const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const risk = (d, h) => {
      if (d === 6) return .03;                                          // Sunday: basically free
      const weekday = d < 5 ? 1 : .35;
      if (h < 7 || h > 19) return .02 + (h > 19 && h < 22 ? .04 : 0);  // outside enforcement hours
      const morning = Math.exp(-((h - 9.5) ** 2) / 3), afternoon = .85 * Math.exp(-((h - 14) ** 2) / 4);
      const jitter = (((d * 24 + h) * 9301 + 49297) % 233280) / 233280 * .06;   // deterministic, so it looks the same every visit
      return Math.min(.95, weekday * (morning + afternoon) * .9 + .05 + jitter);
    };
    const color = v => {
      const stops = [[198, 255, 61], [255, 210, 60], [255, 90, 60]];
      const t = Math.min(1, v / .8) * 2, i = Math.min(1, Math.floor(t)), f = t - i, a = stops[i], b = stops[i + 1];
      return `rgba(${a.map((c, j) => Math.round(c + (b[j] - c) * f)).join(',')},${.22 + v * .78})`;
    };
    const verdict = v => v < .1 ? ['Park it. Nobody is coming.', '#c6ff3d']
      : v < .3 ? ['Probably fine for a quick run in.', '#c6ff3d']
      : v < .55 ? ['Coin flip. Feed the meter.', '#ffd23c']
      : ['They are out. Do not risk it.', '#ff5a3c'];
    const heat = $('pp-heat'); let sel = null;
    for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) {
      const v = risk(d, h), el = document.createElement('button');
      el.style.background = color(v);
      el.setAttribute('aria-label', `${DAYS[d]} ${h}:00`);
      const show = () => {
        const [msg, col] = verdict(v), hh = h % 12 || 12, ap = h < 12 ? 'am' : 'pm';
        $('pp-pct').textContent = Math.round(v * 100) + '%'; $('pp-pct').style.color = col;
        $('pp-msg').innerHTML = `<b>${DAYS[d]} ${hh}${ap}</b>: ${msg}`;
      };
      el.onmouseenter = show; el.onfocus = show;
      el.onclick = () => { sel && sel.classList.remove('sel'); sel = el; el.classList.add('sel'); show(); };
      heat.appendChild(el);
    }
  }
})();
