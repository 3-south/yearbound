/* Yearbound: builds printable planner pages from the form, live. */
(function () {
  const YEAR = 2027;
  const CHECKOUT_URL = 'https://buy.stripe.com/00wdR8a4O6TW5fm42pfnO00'; // replaced at deploy
  const KEY = 'yearbound.v1';
  const PX = { letter: 816, a4: 793.7 }; // page width in CSS px
  const { MONTHS, monthGrid, yearWeeks, weekdayNames } = window.Cal;

  const defaults = {
    name: '', subtitle: '', week: '1', size: 'letter', theme: 'navy',
    goals: '', habits: 'Move 30 minutes\nRead 10 pages\nDrink water\nIn bed by 11',
    weekly: true,
  };
  let state = Object.assign({}, defaults, load());
  let pro = localStorage.getItem(KEY + '.pro') === '1';

  // shortcut: unlock trusts Stripe's redirect param client-side (anyone can fake it); add a server check of the session if piracy matters.
  const params = new URLSearchParams(location.search);
  if (/^cs_(live|test)_\w+$/.test(params.get('session_id') || '')) {
    pro = true;
    localStorage.setItem(KEY + '.pro', '1');
    history.replaceState(null, '', location.pathname + '#make');
    setTimeout(() => toast('Payment received. Your full planner is unlocked. Print as often as you like.'), 300);
  }

  // Links from the guide pages can preset these two options.
  if (/^[01]$/.test(params.get('week') || '')) state.week = params.get('week');
  if (/^(letter|a4)$/.test(params.get('size') || '')) state.size = params.get('size');

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lines = (s, max) => s.split('\n').map(x => x.trim()).filter(Boolean).slice(0, max);
  const rule = n => '<div class="ln"></div>'.repeat(n);

  /* ---------- pages ---------- */
  function cover(s) {
    const title = s.name.trim() || 'My 2027';
    return `<div class="pg-cover"><div class="cv-band"></div><div class="cv-year">${YEAR}</div>
      <div class="cv-title">${esc(title)}</div>${s.subtitle.trim() ? `<div class="cv-sub">${esc(s.subtitle)}</div>` : ''}
      <div class="cv-foot">Planner · January – December ${YEAR}</div></div>`;
  }
  function mini(m, ws) {
    const head = weekdayNames(ws).map(d => `<b>${d[0]}</b>`).join('');
    const cells = monthGrid(YEAR, m, ws).flat().map(d => `<i>${d || ''}</i>`).join('');
    return `<div class="mini"><h4>${MONTHS[m]}</h4><div class="mini-g">${head}${cells}</div></div>`;
  }
  function yearPage(s) {
    const ws = +s.week;
    return `<h2 class="ph">${YEAR} at a glance</h2><div class="yr">${MONTHS.map((_, m) => mini(m, ws)).join('')}</div>`;
  }
  function goalsPage(s) {
    const g = lines(s.goals, 6);
    while (g.length < 4) g.push('');
    return `<h2 class="ph">Goals for ${YEAR}</h2>
      <div class="word"><span>Word of the year</span><div class="ln"></div></div>
      <div class="goals">${g.map((t, i) => `<div class="goal"><div class="goal-t"><em>${i + 1}</em>${t ? esc(t) : '<div class="ln"></div>'}</div>
        <div class="goal-f"><span>Why it matters</span><div class="ln"></div><span>First step</span><div class="ln"></div><span>Done by</span><div class="ln"></div></div></div>`).join('')}</div>`;
  }
  function monthPage(s, m) {
    const ws = +s.week, weeks = monthGrid(YEAR, m, ws);
    const head = weekdayNames(ws).map(d => `<div class="mh">${d}</div>`).join('');
    const cells = weeks.flat().map(d => `<div class="mc${d ? '' : ' x'}">${d || ''}</div>`).join('');
    return `<div class="mtop"><h2 class="ph">${MONTHS[m]}</h2><span class="myr">${YEAR}</span></div>
      <div class="mg" style="grid-template-rows:auto repeat(${weeks.length},1fr)">${head}${cells}</div>
      <div class="focus"><span>Focus this month</span>${rule(3)}</div>`;
  }
  function habitPage(s, m) {
    const n = new Date(Date.UTC(YEAR, m + 1, 0)).getUTCDate();
    const h = lines(s.habits, 10);
    while (h.length < 8) h.push('');
    const days = Array.from({ length: n }, (_, i) => i + 1);
    const dn = days.map(d => `<th>${d}</th>`).join('');
    const rows = h.map(t => `<tr><td class="hn">${esc(t)}</td>${days.map(() => '<td><i></i></td>').join('')}</tr>`).join('');
    return `<h2 class="ph">${MONTHS[m]} habits</h2>
      <table class="ht"><thead><tr><th class="hn"></th>${dn}</tr></thead><tbody>${rows}</tbody></table>
      <div class="focus"><span>What worked this month</span>${rule(3)}<span>What I'll change</span>${rule(3)}</div>`;
  }
  function weekPage(s, wk, i) {
    const f = d => `${MONTHS[d.m].slice(0, 3)} ${d.d}`;
    const names = weekdayNames(+s.week);
    const days = wk.map((d, j) => `<div class="wd${d.y !== YEAR ? ' out' : ''}"><div class="wdh"><b>${names[j]}</b> ${f(d)}</div>${rule(4)}</div>`).join('');
    return `<div class="mtop"><h2 class="ph">Week ${i + 1}</h2><span class="myr">${f(wk[0])} – ${f(wk[6])}</span></div>
      <div class="wk">${days}<div class="wd pri"><div class="wdh"><b>Top 3 this week</b></div>${rule(4)}</div></div>`;
  }
  const notesPage = () => '<h2 class="ph">Notes</h2><div class="dots"></div>';

  function pages(s) {
    const out = [['cover', cover(s), false], ['year', yearPage(s), false], ['goals', goalsPage(s), true]];
    for (let m = 0; m < 12; m++) {
      out.push(['month', monthPage(s, m), m > 0]);
      out.push(['habit', habitPage(s, m), m > 0]);
    }
    if (s.weekly) yearWeeks(YEAR, +s.week).forEach((w, i) => out.push(['week', weekPage(s, w, i), true]));
    out.push(['notes', notesPage(), true], ['notes', notesPage(), true]);
    return out;
  }
  const sheet = ([kind, html, locked], s) =>
    `<div class="sheet"${locked ? ' data-pro' : ''}><div class="page p-${kind} t-${s.theme} s-${s.size}">${html}<div class="wm">Made with Yearbound</div></div>${locked ? '<div class="lock"><span>Full planner</span></div>' : ''}</div>`;

  /* ---------- render ---------- */
  const preview = document.getElementById('preview');
  const pageStyle = document.getElementById('pagesize');
  function render() {
    const list = pages(state);
    document.body.classList.toggle('pro', pro);
    pageStyle.textContent = `@page{size:${state.size === 'a4' ? 'A4' : 'letter'};margin:0}`;
    preview.dataset.size = state.size;
    preview.style.setProperty('--s', (240 / PX[state.size]).toFixed(4));
    preview.innerHTML = list.map(p => sheet(p, state)).join('');
    const total = list.length, free = list.filter(p => !p[2]).length;
    document.getElementById('count').textContent = pro
      ? `${total} pages ready to print`
      : `${total} pages · free print includes ${free} with a small watermark`;
  }
  let t;
  const form = document.getElementById('form');
  form.addEventListener('input', () => {
    for (const el of form.elements) if (el.name) state[el.name] = el.type === 'checkbox' ? el.checked : (el.type === 'radio' ? (el.checked ? el.value : state[el.name]) : el.value);
    save(); clearTimeout(t); t = setTimeout(render, 120);
  });
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') el.checked = !!state[el.name];
    else if (el.type === 'radio') el.checked = el.value === state[el.name];
    else el.value = state[el.name];
  }

  /* ---------- actions ---------- */
  document.querySelectorAll('[data-print]').forEach(b => b.addEventListener('click', () => window.print()));
  document.querySelectorAll('[data-buy]').forEach(a => { a.href = CHECKOUT_URL; });

  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg; el.hidden = false;
    setTimeout(() => { el.hidden = true; }, 7000);
  }

  // Hero: three real pages from the default planner.
  const demo = Object.assign({}, defaults, { name: "Sam's 2027", subtitle: 'Small steps, every day', goals: 'Run a half marathon\nSave $5,000\nLearn to cook 20 meals' });
  const dp = pages(demo);
  document.getElementById('heroStack').innerHTML = [dp[0], dp[3], dp[4]].map(p => sheet([p[0], p[1], false], demo)).join('');

  render();
})();
