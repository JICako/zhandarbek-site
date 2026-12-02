(function () {
  const { $, esc, reveal, store } = Portal;
  const tools = window.AI_TOOLS, cats = Object.fromEntries(window.AI_CATEGORIES.map(c => [c.id, c]));

  /* Нақты сандар деректерден */
  const mods = window.PORTAL_MODULES.map(m => window.getModule(m.id));
  const topics = mods.reduce((n, m) => n + window.visibleTopics(m).length, 0);
  const links = mods.reduce((n, m) => n + m.sections.reduce((a, s) => a + s.topics.reduce((b, t) => b + t.links.length, 0), 0), 0);
  const setCount = (id, v, suf) => { const el = $(id); if (el) { el.dataset.count = v; if (suf) el.dataset.suffix = suf; } };
  setCount('#hTopics', topics); setCount('#sLinks', links);
  const toolsRounded = Math.floor(tools.length / 10) * 10;
  setCount('#hTools', toolsRounded, '+'); setCount('#sTools2', toolsRounded, '+');
  const nQ = window.TEST_QUESTIONS.length + Object.values(window.TEST_BANKS_EXTRA).reduce((n, a) => n + a.length, 0);
  setCount('#sQ', nQ); const fq = $('#fcQ'); if (fq) fq.textContent = nQ;
  const lt = $('#leadTools'); if (lt) lt.textContent = toolsRounded;
  const regN = ((window.PORTAL_ACCOUNTS || {}).students || []).length, actMap = store.get('portal_active_v1', {}), actN = Object.values(actMap).filter(t => Date.now() - t < 30 * 864e5).length;
  setCount('#sReg', regN); setCount('#sAct', actN);
  $('#fbLink').href = window.PORTAL_LINKS.feedback; $('#authorFb').href = window.PORTAL_LINKS.feedback;

  /* Marquee */
  const hostOf = t => new URL(t.u).hostname.replace(/^www\./, '');
  const has = t => window.AI_LOGOS && window.AI_LOGOS.has(hostOf(t));
  const names = tools.filter((t, i) => i % 5 === 0).map(t => `<a href="ai-tools.html?q=${encodeURIComponent(t.n)}">${has(t) ? `<img src="assets/img/tools/${hostOf(t)}.png" alt="" width="20" height="20" style="border-radius:5px;background:#fff;padding:2px">` : `<i class="fa-solid ${cats[t.c].icon}" style="color:${cats[t.c].color}"></i>`}${esc(t.n)}</a>`).join('');
  $('#marquee').innerHTML = names + names;

  /* Модульдер */
  $('#modGrid').innerHTML = mods.map(m => {
    const tot = ModuleProgress.total(m.id), done = ModuleProgress.done(m.id), pct = tot ? Math.round(done / tot * 100) : 0;
    return `<a class="card lift tilt" href="module.html?m=${m.id}" style="color:inherit;display:block">
      <div class="ico" style="--c:${m.color}"><i class="fa-solid ${m.icon}"></i></div>
      <span class="pill b">${esc(m.code)}</span>
      <h3 style="margin:12px 0 8px;font-size:1.05rem;line-height:1.35">${esc(m.short)}</h3>
      <p style="font-size:.88rem;margin-bottom:16px">${esc(m.desc.length > 130 ? m.desc.slice(0, 128) + '…' : m.desc)}</p>
      <div style="display:flex;justify-content:space-between;font-size:.8rem;color:var(--muted);margin-bottom:8px"><span>${m.sections.filter(s => !s.hidden).length} бөлім · ${window.visibleTopics(m).length} тақырып</span><span>${pct}%</span></div>
      <div class="progress"><i style="width:${pct}%"></i></div></a>`;
  }).join('');

  /* Күн құралы: күн бойынша тұрақты таңдау */
  const day = Math.floor(Date.now() / 864e5);
  const free = tools.filter(t => t.p === 'free' || t.p === 'open');
  const t = free[day % free.length], c = cats[t.c];
  $('#toolDay').innerHTML = `
    <div class="logo-tile" style="--c:${c.color};width:76px;height:76px;border-radius:22px;display:grid;place-items:center;font-size:2rem;font-weight:800;color:#fff;background:linear-gradient(135deg,${c.color},#0b1226);box-shadow:0 12px 36px -10px ${c.color}">${esc(t.n.charAt(0))}</div>
    <div><span class="eyebrow" style="margin-bottom:10px"><i class="fa-solid fa-star"></i> Күнің құралы</span>
      <h3 style="font-size:1.5rem;margin-bottom:6px">${esc(t.n)} <span class="badge ${t.p}" style="vertical-align:middle;margin-left:6px">${t.p === 'free' ? 'тегін' : 'ашық код'}</span></h3>
      <p style="margin:0">${esc(t.d)}</p></div>
    <a class="btn" href="${esc(t.u)}" target="_blank" rel="noopener">Ашу <i class="fa-solid fa-arrow-up-right-from-square"></i></a>`;

  const hg = $('#howGrid');
  const gb = $('#gameBanner'), fitG = () => { gb.style.gridTemplateColumns = innerWidth < 900 ? '1fr' : '1.1fr .9fr'; gb.style.padding = innerWidth < 620 ? '26px' : '40px'; };
  fitG(); addEventListener('resize', fitG);
  const fit = () => { hg.style.gridTemplateColumns = innerWidth < 900 ? '1fr' : '1fr 1fr'; hg.style.gap = innerWidth < 900 ? '32px' : '56px'; };
  fit(); addEventListener('resize', fit);
  reveal();
})();
