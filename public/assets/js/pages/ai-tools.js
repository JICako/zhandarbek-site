(function () {
  const { $, $$, esc, store, toast, reveal } = Portal;
  const FAV = 'portal_ai_fav_v1';
  const tools = window.AI_TOOLS, cats = window.AI_CATEGORIES;
  const catById = Object.fromEntries(cats.map(c => [c.id, c]));
  const PRICE = { free: 'тегін', freemium: 'freemium', open: 'ашық код', paid: 'ақылы' };
  const RANK = { free: 0, open: 1, freemium: 2, paid: 3 };
  const state = { q: new URLSearchParams(location.search).get('q') || '', cat: 'all', price: 'all', freeOnly: false, sort: 'price' };
  let favs = new Set(store.get(FAV, []));

  /* Статистика */
  const nFree = tools.filter(t => t.p !== 'paid').length;
  $('#aiStats').innerHTML = [[tools.length, 'құрал'], [cats.length, 'мақсат санаты'], [nFree, 'тегін жоспары бар'], [tools.filter(t => t.p === 'free' || t.p === 'open').length, 'толық тегін / ашық'], [window.AI_PROMPTS.length, 'промпт үлгісі']]
    .map(([n, l]) => `<div class="card stat" style="padding:18px"><b class="grad-text" style="font-size:2rem" data-count="${n}">0</b><span>${l}</span></div>`).join('');
  $('#aiStats').style.gridTemplateColumns = 'repeat(auto-fit,minmax(130px,1fr))';
  $('#aiStats').style.maxWidth = '900px';

  const scope = () => tools.filter(t => !state.freeOnly || t.p !== 'paid');

  /* Мақсат карталары (санат сүзгісі) */
  function purposes() {
    const base = scope(), count = id => id === 'all' ? base.length : id === 'fav' ? base.filter(t => favs.has(t.n)).length : base.filter(t => t.c === id).length;
    const all = [{ id: 'all', name: 'Барлық құралдар', a: 'Бүкіл каталог', icon: 'fa-border-all', color: '#7c5cff' }, { id: 'fav', name: 'Таңдаулылар', a: 'Сіз белгілегендер', icon: 'fa-heart', color: '#f472b6' }, ...cats];
    $('#purpose').innerHTML = all.map(c => `<button class="${state.cat === c.id ? 'on' : ''}" data-cat="${c.id}" style="--c:${c.color}"><span class="pi"><i class="fa-solid ${c.icon}"></i></span><span><b>${esc(c.name)}</b><small>${esc(c.a)}</small></span><span class="cnt">${count(c.id)}</span></button>`).join('');
    $('#priceChips').innerHTML = [['all', 'Барлық баға'], ['free', 'Толық тегін'], ['open', 'Ашық код'], ['freemium', 'Тегін жоспарымен'], ['paid', 'Ақылы']]
      .filter(([id]) => !(state.freeOnly && id === 'paid'))
      .map(([id, n]) => `<button class="chip ${state.price === id ? 'on' : ''}" data-price="${id}">${n}</button>`).join('');
  }

  function match(t) {
    if (state.freeOnly && t.p === 'paid') return false;
    if (state.cat === 'fav' && !favs.has(t.n)) return false;
    if (state.cat !== 'all' && state.cat !== 'fav' && t.c !== state.cat) return false;
    if (state.price !== 'all' && t.p !== state.price) return false;
    const q = state.q.trim().toLowerCase();
    if (q) { const hay = (t.n + ' ' + t.d + ' ' + (t.tags || []).join(' ') + ' ' + catById[t.c].name).toLowerCase(); return q.split(/\s+/).every(w => hay.includes(w)); }
    return true;
  }

  /* Логотип: жергілікті файл (assets/img/tools/<домен>.png), жоқ болса — әріп белгісі */
  const host = t => new URL(t.u).hostname.replace(/^www\./, '');
  const logo = t => (window.AI_LOGOS && window.AI_LOGOS.has(host(t)))
    ? `<div class="logo-tile has-img"><img src="assets/img/tools/${host(t)}.png" alt="${esc(t.n)} логотипі" width="30" height="30" loading="lazy"></div>`
    : `<div class="logo-tile">${esc(t.n.charAt(0))}</div>`;
  function card(t) {
    const c = catById[t.c];
    return `<article class="card tool lift reveal in" style="--c:${c.color}">
      <div class="tool-top">${logo(t)}<h3>${esc(t.n)}</h3>
        <button class="fav ${favs.has(t.n) ? 'on' : ''}" data-fav="${esc(t.n)}" aria-label="Таңдаулыларға қосу" title="Таңдаулыларға қосу"><i class="fa-${favs.has(t.n) ? 'solid' : 'regular'} fa-heart"></i></button></div>
      <div class="tool-meta"><span class="badge ${t.p}">${PRICE[t.p]}</span><span class="tag"><i class="fa-solid ${c.icon}" style="color:${c.color};margin-right:5px"></i>${c.name}</span></div>
      <p>${esc(t.d)}</p>
      <div class="tool-meta">${(t.tags || []).slice(0, 3).map(x => `<span class="tag">#${esc(x)}</span>`).join('')}</div>
      <div class="tool-foot"><span style="font-size:.76rem;color:var(--faint)">${esc(new URL(t.u).hostname.replace('www.', ''))}</span>
        <a class="btn sm" href="${esc(t.u)}" target="_blank" rel="noopener noreferrer">Ашу <i class="fa-solid fa-arrow-up-right-from-square"></i></a></div>
    </article>`;
  }

  function render() {
    let list = tools.filter(match);
    list = list.slice().sort(state.sort === 'name' ? (a, b) => a.n.localeCompare(b.n, 'kk') : (a, b) => RANK[a.p] - RANK[b.p]);
    $('#toolGrid').innerHTML = list.map(card).join('');
    $('#empty').classList.toggle('hidden', list.length > 0);
    $('#count').textContent = `Табылды: ${list.length} / ${tools.length}` + (state.freeOnly ? ' · тек тегін режимі' : '');
    purposes();
  }

  /* Оқиғалар */
  $('#q').value = state.q;
  $('#q').addEventListener('input', e => { state.q = e.target.value; render(); });
  $('#sort').addEventListener('change', e => { state.sort = e.target.value; render(); });
  $('#freeOnly').addEventListener('change', e => { state.freeOnly = e.target.checked; if (state.freeOnly && state.price === 'paid') state.price = 'all'; render(); });
  $('#reset').onclick = () => { state.q = ''; state.cat = 'all'; state.price = 'all'; state.freeOnly = false; $('#q').value = ''; $('#freeOnly').checked = false; render(); };
  $('#purpose').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (b) { state.cat = b.dataset.cat; render(); if (state.cat !== 'all') $('#tb').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  $('#priceChips').addEventListener('click', e => { const b = e.target.closest('[data-price]'); if (b) { state.price = b.dataset.price; render(); } });
  $('#toolGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-fav]'); if (!b) return;
    const n = b.dataset.fav;
    if (favs.has(n)) { favs.delete(n); toast('Таңдаулылардан алынды', 'fa-heart-crack'); } else { favs.add(n); toast(n + ' таңдаулыларға қосылды', 'fa-heart'); }
    store.set(FAV, [...favs]); render();
  });

  /* Промпттар */
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); }
    catch (err) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) { } ta.remove(); }
    toast('Көшірілді', 'fa-copy');
  };
  $('#promptGrid').innerHTML = window.AI_PROMPTS.map((p, i) => `
    <div class="card prompt-card"><div style="display:flex;align-items:center;gap:12px"><div class="ico sm" style="--c:#7c5cff"><i class="fa-solid ${p.ic}"></i></div><div><h3 style="margin:0;font-size:1rem">${esc(p.t)}</h3><span class="pill b" style="margin-top:4px">${esc(p.s)}</span></div></div>
      <pre id="pr${i}">${esc(p.x)}</pre>
      <button class="btn ghost sm" data-copy="${i}"><i class="fa-regular fa-copy"></i> Көшіру</button></div>`).join('');
  $('#promptGrid').addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copy(window.AI_PROMPTS[+b.dataset.copy].x); });

  /* Промпт құрастырушы */
  const B = window.AI_PROMPT_BUILDER, pb = { Role: B.roles, Task: B.tasks, Format: B.formats, Level: B.levels, Tone: B.tones };
  Object.entries(pb).forEach(([k, arr]) => $('#pb' + k).innerHTML = arr.map(x => `<option>${esc(x)}</option>`).join(''));
  const build = () => {
    const v = k => $('#pb' + k).value, topic = $('#pbTopic').value.trim() || '[тақырыпты осында жазыңыз]';
    $('#pbOut').textContent = `Сен ${v('Role')} ретінде жұмыс істе. «${topic}» тақырыбы бойынша ${v('Task')}. Жауапты «${v('Format')}» форматында, «${v('Level')}» деңгейіне лайықтап, ${v('Tone')} жаз. Қазақ тілінде жауап бер. Нақты білмесең, «білмеймін» деп айт.`;
  };
  $$('#pbRole,#pbTask,#pbFormat,#pbLevel,#pbTone,#pbTopic').forEach(e => e.addEventListener('input', build)); build();
  $('#pbCopy').onclick = () => copy($('#pbOut').textContent);

  /* Ережелер */
  $('#rules').innerHTML = window.AI_RULES.map(r => `<div class="card feature"><div class="ico" style="--c:#22d3ee"><i class="fa-solid ${r.ic}"></i></div><h3>${esc(r.t)}</h3><p>${esc(r.x)}</p></div>`).join('');

  render(); reveal();
})();
