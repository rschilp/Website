/* =====================================================================
   robertschilp.com — shared behavior
   nav state · reveal-on-scroll · lazy videos · ⌘K palette + terminal · fish
   Pages set <body data-root=""> (home) or <body data-root="../"> (project pages).
   ===================================================================== */
(() => {
  const ROOT = document.body.dataset.root || '';
  const HOME = ROOT + 'index.html';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- nav: solid background once scrolled, highlight current section ---------- */
  const nav = $('.nav');
  const onScroll = () => nav && nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const links = $$('.nav a[href^="#"]');
  if (links.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    links.forEach(a => { const s = document.getElementById(a.getAttribute('href').slice(1)); s && io.observe(s); });
  }

  /* ---------- reveal on scroll ---------- */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    $$('.rv').forEach(el => io.observe(el));
  } else $$('.rv').forEach(el => el.classList.add('in'));

  /* ---------- videos: only load and play while on screen ---------- */
  const vids = $$('video[data-lazy]');
  if (vids.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.src) v.src = v.dataset.lazy;
        v.play().catch(() => {});
      } else v.pause();
    }), { rootMargin: '200px 0px' });
    vids.forEach(v => { v.muted = true; v.loop = true; v.playsInline = true; io.observe(v); });
  }

  /* ---------- pixel fish easter egg ---------- */
  function fish(n = 1) {
    for (let i = 0; i < n; i++) setTimeout(() => {
      const f = document.createElement('img');
      f.src = ROOT + 'assets/opt/hero-right.webp'; f.alt = ''; f.className = 'fish';
      const y = 80 + Math.random() * (innerHeight - 200), dir = Math.random() < .5;
      f.style.top = y + 'px'; if (!dir) f.style.transform = 'scaleX(-1)';
      document.body.append(f);
      const from = dir ? -90 : innerWidth + 90, to = dir ? innerWidth + 90 : -90;
      f.animate([
        { left: from + 'px', top: y + 'px' },
        { left: (from + to) / 2 + 'px', top: y - 50 + 'px' },
        { left: to + 'px', top: y + 'px' },
      ], { duration: 3200 + Math.random() * 1500, easing: 'ease-in-out' }).onfinish = () => f.remove();
    }, i * 260);
  }
  window.releaseFish = fish;

  /* ---------- ⌘K command palette ---------- */
  const go = hash => () => {
    if (document.getElementById(hash)) { close(); document.getElementById(hash).scrollIntoView(); }
    else location.href = HOME + '#' + hash;
  };
  const open_ = url => () => { close(); window.open(url, '_blank', 'noopener'); };
  const page = p => () => { location.href = ROOT + p; };
  const CMDS = [
    { t: 'Work', k: 'section', run: go('work') },
    { t: 'Experience', k: 'section', run: go('experience') },
    { t: 'Journey', k: 'section', run: go('journey') },
    { t: 'Life', k: 'section', run: go('life') },
    { t: 'Homestream', k: 'project', run: page('projects/homestream.html') },
    { t: 'Parking Pest', k: 'project', run: page('projects/parkingpest.html') },
    { t: 'BassMaster', k: 'project', run: page('projects/bassmaster.html') },
    { t: 'Coursework', k: 'project', run: page('projects/linearalgebra.html') },
    { t: 'Resume (PDF)', k: 'open', run: open_(ROOT + 'assets/resume.pdf') },
    { t: 'LinkedIn', k: 'open', run: open_('https://www.linkedin.com/in/robertschilp/') },
    { t: 'GitHub', k: 'open', run: open_('https://github.com/rschilp') },
    { t: 'Email Robert', k: 'mail', run: () => { location.href = 'mailto:rschilp@umich.edu'; } },
    { t: 'Open terminal', k: '>_', run: () => termMode() },
    { t: 'Release the fish', k: '🐟', run: () => { close(); fish(5); } },
  ];

  const bg = document.createElement('div');
  bg.className = 'pal-bg';
  bg.innerHTML = `<div class="pal" role="dialog" aria-label="Command menu">
      <input type="text" placeholder="Jump to… (try 'terminal')" aria-label="Search commands" autocomplete="off" spellcheck="false">
      <ul></ul>
      <div class="hint"><span>↑↓ move</span><span>↵ open</span><span>esc close</span></div>
    </div>`;
  document.body.append(bg);
  const inp = $('input', bg), list = $('ul', bg), pal = $('.pal', bg);
  let sel = 0, shown = CMDS, mode = 'cmd';

  function render() {
    const q = inp.value.trim().toLowerCase();
    shown = CMDS.filter(c => !q || c.t.toLowerCase().includes(q) || c.k.includes(q));
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.innerHTML = shown.map((c, i) => `<li class="${i === sel ? 'sel' : ''}" data-i="${i}">${c.t}<small>${c.k}</small></li>`).join('')
      || '<li style="color:var(--dim)">No matches. Press ↵ to try it in the terminal.</li>';
  }
  function open() { mode = 'cmd'; resetPal(); bg.classList.add('open'); inp.value = ''; sel = 0; render(); inp.focus(); }
  function close() { bg.classList.remove('open'); }
  function resetPal() {
    const t = $('.term', pal); if (t) t.remove();
    list.style.display = ''; inp.placeholder = "Jump to… (try 'terminal')";
  }

  /* terminal mode reuses the palette input */
  const TERM = {
    help: 'commands: <span class="p">whoami</span> · <span class="p">work</span> · <span class="p">stats</span> · <span class="p">stack</span> · <span class="p">resume</span> · <span class="p">fish</span> · <span class="p">clear</span> · <span class="p">exit</span>',
    whoami: 'Robert Schilp. Data science @ umich (May 2027). Associate Analyst, Detroit Tigers. Detroit → Japan → China → Ann Arbor.',
    work: 'homestream/  parking-pest/  bassmaster/  coursework/',
    stats: '✓ $25k+ raised for Homestream &nbsp;✓ 50+ product demos &nbsp;✓ 2× club world series &nbsp;✓ 12+ live shows (2 at The Blind Pig)',
    stack: 'python · sql · c++ · r · xgboost · random forests · streamlit · snowflake (SnowPro Core) · figma',
    sudo: 'nice try.',
    ls: 'work/  journey/  life/  resume.pdf  .secret_fish',
    'cat .secret_fish': () => { fish(8); return '🐟🐟🐟'; },
    resume: () => { window.open(ROOT + 'assets/resume.pdf', '_blank', 'noopener'); return 'opening resume.pdf…'; },
    fish: () => { fish(3); return '🐟 released'; },
    clear: () => { $('.term', pal).innerHTML = ''; return null; },
    exit: () => { close(); return null; },
  };
  function termMode(first) {
    mode = 'term'; list.style.display = 'none'; inp.value = ''; inp.placeholder = 'robert@umich ~ % (type help)';
    let t = $('.term', pal);
    if (!t) { t = document.createElement('div'); t.className = 'term'; pal.insertBefore(t, $('.hint', pal)); }
    t.innerHTML = '<div style="color:var(--dim)">robertOS v2 · type <span class="p">help</span></div>';
    if (first) runTerm(first);
    inp.focus();
  }
  function runTerm(cmd) {
    const t = $('.term', pal); cmd = cmd.trim().toLowerCase(); if (!cmd) return;
    let r = TERM[cmd]; r = typeof r === 'function' ? r() : r;
    if (r === null) return;
    t.insertAdjacentHTML('beforeend', `<div><span class="p">robert@umich ~ %</span> ${cmd.replace(/</g, '&lt;')}</div><div>${r ?? `zsh: command not found: ${cmd.replace(/</g, '&lt;')}`}</div>`);
    t.scrollTop = t.scrollHeight;
  }

  inp.addEventListener('input', () => { if (mode === 'cmd') { sel = 0; render(); } });
  inp.addEventListener('keydown', e => {
    if (mode === 'term') {
      if (e.key === 'Enter') { runTerm(inp.value); inp.value = ''; }
      return;
    }
    if (e.key === 'ArrowDown') { sel = (sel + 1) % Math.max(1, shown.length); render(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sel = (sel - 1 + shown.length) % Math.max(1, shown.length); render(); e.preventDefault(); }
    if (e.key === 'Enter') { shown[sel] ? shown[sel].run() : termMode(inp.value); }
  });
  list.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) shown[+li.dataset.i].run(); });
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); bg.classList.contains('open') ? close() : open(); }
    else if (e.key === 'Escape') close();
  });
  $$('[data-palette]').forEach(b => b.addEventListener('click', open));

  /* typing "fish" anywhere (outside inputs) releases the fish */
  let buf = '';
  addEventListener('keydown', e => {
    if (/input|textarea/i.test(document.activeElement.tagName) || e.metaKey || e.ctrlKey) return;
    buf = (buf + e.key).slice(-4).toLowerCase();
    if (buf === 'fish') fish(4);
  });

  /* show ⌘ on Mac, Ctrl elsewhere */
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) $$('.kbtn').forEach(b => b.textContent = b.textContent.replace('⌘', 'Ctrl '));
})();
