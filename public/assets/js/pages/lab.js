/* Виртуалды зертхана: суретпен жұмыс (жақындату), құрылғы бөліктерін бөлшектеу, шашып-жинау ойыны, бөліктер тесті, тексеру. */
(function () {
  'use strict';
  const { $, $$, esc, store, toast, reveal } = Portal;
  const SCN = window.LAB_SCENES, ART = window.LAB_ART, GC = window.GameCore, SK = 'portal_lab_v1';
  const DEVS = [...window.LAB_COMPONENTS, ...(window.LAB_EXTRA || [])];
  let scene = SCN[0], C = scene.items;                      // C — ағымдағы сахнаның фото нүктелері
  const shuffle = GC.shuffle, dev = id => DEVS.find(c => c.id === id) || C.find(c => c.id === id);
  const st = Object.assign({ seen: [], parts: [], done: false, best: 0, partsDone: false, sysBest: {}, sysDone: false, devAsm: {}, devAllDone: false, partBest: 0, doneS: {}, bestQ: {}, tasks: {} }, store.get(SK, {}));
  const save = () => store.set(SK, st);
  const artOf = c => c && (c.art || (ART[c.id] ? c.id : null));
  const sk = id => scene.id === 'unit' ? id : scene.id + ':' + id, isSeen = id => st.seen.includes(sk(id));
  const ARTDEVS = DEVS.filter(c => ART[c.id]);
  const TOTAL_PARTS = ARTDEVS.reduce((n, c) => n + ART[c.id].parts.length, 0);
  const FUNC = { power: 'Қуат береді', dvd: 'Дискіден оқиды', cooler: 'Жылуды таратады', cpu: 'Есептеуді орындайды', ram: 'Деректі уақытша сақтайды', mb: 'Бәрін байланыстырады', gpu: 'Кескін шығарады', hdd: 'Деректі тұрақты сақтайды' };
  const HOME_ORDER = ['power', 'dvd', 'cooler', 'cpu', 'ram', 'mb', 'gpu', 'hdd'];
  let mode = 'study', sel = null, selPart = null, quiz = null, vE = 0, autoZoom = true, hotHandler = null;
  const navList = () => mode === 'scene' ? HOME_ORDER.map(dev) : C;

  /* =====================================================
     Құрылғы суреті (SVG) және бөліктері
     ===================================================== */
  const badge = (p, i) => `<g class="lb" transform="translate(${p.lx} ${p.ly})"><circle r="9"/><text y="3.6">${i + 1}</text></g>`;
  const artInner = (id, badges) => ART[id].parts.map((p, i) => `<g class="lp" data-p="${p.id}" style="--dx:${p.dx};--dy:${p.dy}">${p.svg}${badges ? badge(p, i) : ''}</g>`).join('');
  const artSVG = (id, o = {}) => `<svg class="lab-art ${o.cls || ''}" viewBox="${ART[id].vb}" style="--e:${o.e || 0}" ${o.sel ? `data-sel="${o.sel}"` : ''} role="img" aria-label="${esc((dev(id) || {}).n || id)}">${artInner(id, o.badges !== false)}</svg>`;
  const partOf = (id, pid) => ART[id].parts.find(p => p.id === pid);
  const partInfo = id => { const p = selPart && partOf(id, selPart); return p ? `<h4>${esc(p.n)}</h4><p>${esc(p.d)}</p>` : '<p class="hint">Бөлікті суреттен немесе тізімнен басыңыз — мұнда қызметі шығады. «Бөлшектеу» батырмасы құрылғыны бөліктерге ажыратады.</p>'; };
  function viewer(id) {
    return `<div class="lab-viewer" data-dev="${id}"><div class="lv-svg">${artSVG(id, { e: vE, sel: selPart || '' })}</div>
      <div class="lv-ctl"><button class="btn sm" data-ex="1"><i class="fa-solid fa-explosion"></i> Бөлшектеу</button><button class="btn ghost sm" data-ex="0"><i class="fa-solid fa-compress"></i> Жинау</button><label class="lv-sl"><span>Дәреже</span><input type="range" min="0" max="100" value="${Math.round(vE * 100)}" id="exSl" aria-label="Бөлшектеу дәрежесі"></label></div>
      <div class="lv-parts">${ART[id].parts.map((p, i) => `<button class="chip ${selPart === p.id ? 'on' : ''} ${st.parts.includes(id + ':' + p.id) ? 'seenp' : ''}" data-pc="${p.id}"><b>${i + 1}</b> ${esc(p.n)}</button>`).join('')}</div>
      <div class="lv-info" id="lvInfo">${partInfo(id)}</div></div>`;
  }
  function markPart(id, pid) {
    const k = id + ':' + pid; if (!st.parts.includes(k)) { st.parts.push(k); if (st.parts.length >= TOTAL_PARTS && !st.partsDone) { st.partsDone = true; GC.award(60, 'барлық бөлік зерттелді'); } save(); progress(); }
  }
  function selectPart(id, pid) {
    selPart = selPart === pid ? null : pid; const root = $('.lab-viewer', $('#panel')); if (!root) return;
    const svg = $('.lab-art', root); if (selPart) { svg.dataset.sel = selPart; markPart(id, selPart); } else delete svg.dataset.sel;
    $$('.lp', svg).forEach(g => g.classList.toggle('sel', g.dataset.p === selPart));
    $$('[data-pc]', root).forEach(b => { b.classList.toggle('on', b.dataset.pc === selPart); if (b.dataset.pc === selPart) b.classList.add('seenp'); });
    $('#lvInfo', root).innerHTML = partInfo(id);
  }
  function setE(v, anim) {
    vE = v; const root = $('.lab-viewer'); if (!root) return; const svg = $('.lab-art', root);
    svg.classList.toggle('drag', !anim); svg.style.setProperty('--e', v); $('#exSl', root).value = Math.round(v * 100);
  }
  function wireViewer(panel) {
    panel.addEventListener('click', e => {
      const root = e.target.closest('.lab-viewer'); if (!root) return; const id = root.dataset.dev;
      const ex = e.target.closest('[data-ex]'); if (ex) { setE(+ex.dataset.ex, true); return; }
      const lp = e.target.closest('.lp'); if (lp) return selectPart(id, lp.dataset.p);
      const pc = e.target.closest('[data-pc]'); if (pc) selectPart(id, pc.dataset.pc);
    });
    panel.addEventListener('input', e => { if (e.target.id === 'exSl') setE(e.target.value / 100, false); });
    panel.addEventListener('change', e => { if (e.target.id === 'exSl') { const s = $('.lab-art', panel); if (s) s.classList.remove('drag'); } });
  }

  /* =====================================================
     Фото-сурет: нүктелер және жақындату
     ===================================================== */
  const Z = { z: 1, tx: 0, ty: 0 };
  const layer = () => $('#zoomLayer'), stageEl = () => $('#stage');
  function applyZoom(anim) {
    const s = stageEl(), W = s.clientWidth, H = s.clientHeight;
    Z.tx = Math.min(0, Math.max(W - W * Z.z, Z.tx)); Z.ty = Math.min(0, Math.max(H - H * Z.z, Z.ty));
    const l = layer(); l.classList.toggle('anim', !!anim); l.style.setProperty('--z', Z.z); l.style.transform = `translate(${Z.tx}px,${Z.ty}px) scale(${Z.z})`;
    const b = $('#zoomBadge'); b.classList.toggle('hidden', Z.z <= 1.01); b.textContent = `×${Z.z.toFixed(1)}`;
    s.classList.toggle('zoomed', Z.z > 1.01);
  }
  function zoomTo(id, z) { const c = C.find(x => x.id === id); if (!c) return; const s = stageEl(), W = s.clientWidth, H = s.clientHeight; Z.z = z || scene.zoom || 2.6; Z.tx = W / 2 - c.x / 100 * W * Z.z; Z.ty = H / 2 - c.y / 100 * H * Z.z; applyZoom(true); }
  function zoomReset() { Z.z = 1; Z.tx = 0; Z.ty = 0; applyZoom(true); }
  function zoomBy(f, cx, cy) {
    const s = stageEl(), W = s.clientWidth, H = s.clientHeight, nz = Math.min(4.5, Math.max(1, Z.z * f)); cx = cx === undefined ? W / 2 : cx; cy = cy === undefined ? H / 2 : cy;
    Z.tx = cx - (cx - Z.tx) * (nz / Z.z); Z.ty = cy - (cy - Z.ty) * (nz / Z.z); Z.z = nz; applyZoom(true);
  }
  function stage() {
    $$('#zoomLayer .hotspot').forEach(h => h.remove());
    const named = mode === 'study' || mode === 'link';
    layer().insertAdjacentHTML('beforeend', C.map((c, i) => `<button class="hotspot ${c.group === 'scheme' ? 'sch' : ''} ${sel === c.id ? 'on' : ''} ${isSeen(c.id) && mode === 'study' ? 'seen' : ''}" data-id="${c.id}" style="left:${c.x}%;top:${c.y}%;--c:${c.c}" aria-label="${esc(c.n)}"><span>${i + 1}</span><em>${esc(named ? c.n : '?')}</em></button>`).join(''));
    chips();
  }
  function chips() {
    const list = mode === 'scene' ? HOME_ORDER.map(dev) : C;
    $('#chipList').innerHTML = (mode === 'study' || mode === 'scene' || mode === 'link') ? list.map((c, i) => `<button class="chip ${sel === c.id ? 'on' : ''}" data-id="${c.id}"><i class="fa-solid ${c.ic}"></i>${i + 1}. ${esc(c.n)}${(mode === 'scene' ? st.seen.includes(c.id) : isSeen(c.id)) ? ' <i class="fa-solid fa-check" style="color:var(--green)"></i>' : ''}</button>`).join('') : '';
  }
  function progress(custom) {
    let txt = '', pct = 0;
    if (custom) { $('#seenTxt').textContent = custom.txt; $('#seenBar').style.width = custom.pct + '%'; return; }
    if (mode === 'study' || mode === 'scene') { const n = C.filter(c => isSeen(c.id)).length; txt = `Нүкте: ${n}/${C.length} · бөлік: ${st.parts.length}/${TOTAL_PARTS}`; pct = (n + st.parts.length) / (C.length + TOTAL_PARTS) * 100; }
    else if (mode === 'assemble') { txt = G ? `Жиналды: ${G.placed.size}/${G.total}` : ''; pct = G ? G.placed.size / G.total * 100 : 0; }
    else if (mode === 'parts') { txt = pq ? `Сұрақ ${Math.min(pq.i + 1, pq.list.length)}/${pq.list.length}` : ''; pct = pq ? pq.i / pq.list.length * 100 : 0; }
    else { txt = quiz ? `Сұрақ ${quiz.i + 1}/${C.length}` : ''; pct = quiz ? quiz.i / C.length * 100 : 0; }
    $('#seenTxt').textContent = txt; $('#seenBar').style.width = pct + '%';
  }

  /* ---------- Зерттеу ---------- */
  function panelStudy() {
    if (!sel) { $('#panel').innerHTML = `<h2 class="lab-h"><i class="fa-solid fa-thumbtack" style="color:var(--yellow)"></i> ${esc(scene.n)}</h2><p style="color:var(--muted)">${esc(SCENE_INTRO[scene.id] || '')} Суреттегі нөмірленген нүктені басыңыз: сурет сол жерге <b>жақындайды</b>, ал мұнда сипаттамасы${scene.id === 'unit' ? ' мен <b>векторлық суреті</b>' : ' (мүмкін болса, <b>векторлық суреті мен бөліктері</b>)'} шығады.</p><div class="lab-hintbox"><i class="fa-solid fa-circle-info"></i> Бұл зертханада ${C.length} нүкте бар. Барлығын зерттесеңіз +40 XP${scene.id === 'unit' ? ', барлық бөлікті зерттесеңіз +60 XP' : ''} аласыз.</div>`; return; }
    const i = C.findIndex(c => c.id === sel), c = C[i], a = artOf(c);
    $('#panel').innerHTML = `<div style="display:flex;gap:14px;align-items:center;margin-bottom:12px"><div class="ico" style="--c:${c.c};margin:0"><i class="fa-solid ${c.ic}"></i></div><div><h2 class="lab-h" style="margin:0">${esc(c.n)}</h2><span class="pill">${esc(c.ru || '')}</span>${c.kind ? ` <span class="pill ${KIND[c.kind][1]}">${KIND[c.kind][0]}</span>` : ''}</div></div>
      ${a && ART[a] ? viewer(a) : cropCard(c)}
      <p class="lab-desc" style="margin-top:14px">${esc(c.d)}</p>
      <h4 class="g-sub" style="margin:14px 0 8px">Негізгі ерекшеліктері</h4><ul class="lab-list">${c.f.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="lab-fact"><i class="fa-solid fa-lightbulb"></i><p>${esc(c.fact)}</p></div>
      <div class="g-actions" style="justify-content:space-between"><button class="btn ghost sm" data-step="-1" ${i === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-left"></i> Алдыңғы</button><button class="btn sm" data-step="1" ${i === C.length - 1 ? 'disabled' : ''}>Келесі <i class="fa-solid fa-arrow-right"></i></button></div>`;
  }
  const SCENE_INTRO = { unit: 'Классикалық жүйелік блоктың ішкі көрінісі.', built: 'Толық жиналған компьютер: корпус ішіндегі барлық құрылғы мен жұмыс орнындағы құралдар.', kit: 'Жиналмай тұрған компоненттер жинағы: барлық бөлшек үстелге жайылған.', board: 'Бөлшектелген аналық плата (сол жақта) және оның функционалды байланыс сұлбасы (оң жақта).' };
  const KIND = { power: ['Қуат', 'r'], data: ['Деректер', 'b'], signal: ['Сигнал', 'g'] };
  /* Суреттен қиып алынған көрініс: векторлық суреті жоқ нүктелерге арналған */
  const cropStyle = (c, w, h, zoom) => { const px = c.x / 100 * scene.w * zoom, py = c.y / 100 * scene.h * zoom; return `width:${w}px;height:${h}px;background:url('${scene.img}') no-repeat;background-size:${scene.w * zoom}px ${scene.h * zoom}px;background-position:${Math.round(w / 2 - px)}px ${Math.round(h / 2 - py)}px`; };
  const cropCard = c => `<div class="lab-crop"><div class="crop-img" style="${cropStyle(c, 380, 230, scene.id === 'unit' ? 2.6 : 2.2)}"><i class="crop-mark"></i></div><small>Суреттен қиып алынған көрініс</small></div>`;
  function pick(id, keepZoom) {
    sel = id; selPart = null; vE = 0;
    if (mode !== 'scene' && !isSeen(id)) { st.seen.push(sk(id)); save(); }
    if (mode === 'scene' && !st.seen.includes(id)) { st.seen.push(id); save(); }
    if (C.every(c => isSeen(c.id)) && !st.doneS[scene.id] && !(scene.id === 'unit' && st.done)) { st.doneS[scene.id] = true; if (scene.id === 'unit') st.done = true; save(); GC.award(40, 'барлық нүкте зерттелді'); }
    if (mode === 'study') { stage(); panelStudy(); if (autoZoom && !keepZoom) zoomTo(id); } else if (mode === 'link' && hotHandler) { hotHandler(id); } else if (mode === 'scene') { sceneSelect(id); }
    progress(); chips();
    if (innerWidth < 960) $('#panel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function toolsStudy() {
    $('#labTools').innerHTML = `<div class="lt-grp"><button class="btn ghost sm" data-z="out" title="Алыстату"><i class="fa-solid fa-magnifying-glass-minus"></i></button><button class="btn ghost sm" data-z="in" title="Жақындату"><i class="fa-solid fa-magnifying-glass-plus"></i></button><button class="btn ghost sm" data-z="reset"><i class="fa-solid fa-expand"></i> Толық сурет</button></div><label class="switch lt-sw"><input type="checkbox" id="autoZ" ${autoZoom ? 'checked' : ''}><span class="tr"></span><span>Автожақындату</span></label><span class="lt-note">Жақындатқанда суретті сүйреп жылжытуға болады</span>`;
  }

  /* =====================================================
     3-режим: Бөлшектеу (шашу) және Жинау — SVG сахна
     ===================================================== */
  const SW = 960, SH = 560, DW = 170, DH = 111, SCALE = .425;
  const home = {}, scat = {}, pos = {};
  HOME_ORDER.forEach((id, i) => { home[id] = { x: 50 + (i % 4) * 220, y: 112 + Math.floor(i / 4) * 190 }; });
  function scatterLayout() {
    const placed = [];
    HOME_ORDER.forEach(id => {
      let best = null;
      for (let k = 0; k < 40; k++) {
        const p = { x: 6 + Math.random() * (SW - DW - 12), y: 6 + Math.random() * (SH - DH - 34) };
        const d = Math.min(...placed.map(q => Math.hypot(q.x - p.x, q.y - p.y)), 999);
        if (!best || d > best.d) best = { p, d }; if (d > 120) break;
      }
      scat[id] = best.p; placed.push(best.p);
    });
  }
  let sceneE = 0, vb = [0, 0, SW, SH], vbTimer = null;
  function sceneHTML(opts = {}) {
    const bays = HOME_ORDER.map(id => { const h = home[id]; return `<g class="sv-bay" data-bay="${id}"><rect x="${h.x - 10}" y="${h.y - 10}" width="${DW + 20}" height="${DH + 36}" rx="14"/><text x="${h.x + DW / 2}" y="${h.y + DH + 20}">${opts.labels === 'name' ? esc(dev(id).n.replace(/\s*\(.*\)/, '')) : opts.labels === 'func' ? esc(FUNC[id]) : ''}</text></g>`; }).join('');
    const devs = HOME_ORDER.map(id => `<g class="sd" data-id="${id}" style="--x:${pos[id].x};--y:${pos[id].y}"><g transform="scale(${SCALE})">${artInner(id, false)}</g><rect class="sd-hit" width="${DW}" height="${DH}" rx="8"/>${opts.names ? `<text class="sd-name" x="${DW / 2}" y="${DH + 16}">${esc(dev(id).n.replace(/\s*\(.*\)/, ''))}</text>` : ''}</g>`).join('');
    return `<svg id="sv" class="lab-sv" viewBox="${vb.join(' ')}" role="application" aria-label="Жүйелік блок сахнасы"><rect class="sv-case" x="22" y="62" width="916" height="436" rx="22"/><text class="sv-case-t" x="480" y="46">Жүйелік блок корпусы</text>${bays}${devs}</svg>`;
  }
  const pt = (svg, e) => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  function dragger(svg, selector, h) {
    let cur = null;
    svg.addEventListener('pointerdown', e => {
      const el = e.target.closest(selector); if (!el || (h.can && !h.can(el))) return;
      const p = pt(svg, e), o = h.get(el); cur = { el, dx: p.x - o.x, dy: p.y - o.y, sx: e.clientX, sy: e.clientY, moved: false, start: { x: o.x, y: o.y } };
      el.classList.add('drag'); try { svg.setPointerCapture(e.pointerId); } catch (er) { } if (h.start) h.start(el); e.preventDefault();
    });
    svg.addEventListener('pointermove', e => { if (!cur) return; if (Math.abs(e.clientX - cur.sx) + Math.abs(e.clientY - cur.sy) > 5) cur.moved = true; if (!cur.moved) return; const p = pt(svg, e); h.set(cur.el, { x: p.x - cur.dx, y: p.y - cur.dy }); });
    const end = e => { if (!cur) return; const c = cur; cur = null; c.el.classList.remove('drag'); try { svg.releasePointerCapture(e.pointerId); } catch (er) { } c.moved ? h.drop && h.drop(c.el, c.start) : h.click && h.click(c.el); };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  }
  const setPos = (el, p) => { const id = el.dataset.id; pos[id] = { x: p.x, y: p.y }; el.style.setProperty('--x', p.x); el.style.setProperty('--y', p.y); };
  function setVB(t, ms) {
    clearInterval(vbTimer); const svg = $('#sv'); if (!svg) return; const from = vb.slice(), t0 = performance.now(); ms = ms || 600;
    const set = a => { vb = a; svg.setAttribute('viewBox', a.map(n => +n.toFixed(2)).join(' ')); };
    vbTimer = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms), e = 1 - Math.pow(1 - k, 3); set(from.map((v, i) => v + (t[i] - v) * e)); if (k >= 1) clearInterval(vbTimer); }, 16);
    setTimeout(() => { clearInterval(vbTimer); set(t); }, ms + 60);
  }
  function lerpAll(e, anim) {
    sceneE = e; const svg = $('#sv'); if (!svg) return;
    $$('.sd', svg).forEach(el => { const id = el.dataset.id; pos[id] = { x: home[id].x + (scat[id].x - home[id].x) * e, y: home[id].y + (scat[id].y - home[id].y) * e }; el.classList.toggle('drag', !anim); el.style.setProperty('--x', pos[id].x); el.style.setProperty('--y', pos[id].y); });
  }

  /* ---------- Бөлшектеу (сахна) ---------- */
  function sceneStart() {
    HOME_ORDER.forEach(id => pos[id] = Object.assign({}, home[id])); scatterLayout(); sceneE = 0; vb = [0, 0, SW, SH]; sel = null; selPart = null;
    $('#scene').innerHTML = sceneHTML({ names: true }); bindScene(); toolsScene(); panelScene(); progress(); chips();
  }
  function bindScene() {
    const svg = $('#sv'); dragger(svg, '.sd', { get: el => pos[el.dataset.id], set: setPos, click: el => pick(el.dataset.id), drop: () => { } });
  }
  function sceneSelect(id) {
    $$('#sv .sd').forEach(el => el.classList.toggle('on', el.dataset.id === id));
    const p = pos[id], w = 300, h = w * SH / SW; setVB([p.x + DW / 2 - w / 2, p.y + DH / 2 - h / 2, w, h], 700);
    panelScene(); chips();
  }
  function toolsScene() {
    $('#labTools').innerHTML = `<div class="lt-grp"><button class="btn sm" data-sc="scatter"><i class="fa-solid fa-explosion"></i> Шашу</button><button class="btn ghost sm" data-sc="gather"><i class="fa-solid fa-compress"></i> Жинау</button><button class="btn ghost sm" data-sc="far"><i class="fa-solid fa-expand"></i> Алыстату</button></div><label class="lv-sl"><span>Шашу дәрежесі</span><input type="range" min="0" max="100" value="${Math.round(sceneE * 100)}" id="scSl" aria-label="Шашу дәрежесі"></label><span class="lt-note">Құрылғыны сүйреңіз немесе басып жақындатыңыз</span>`;
  }
  function panelScene() {
    if (!sel) { $('#panel').innerHTML = `<h2 class="lab-h"><i class="fa-solid fa-explosion" style="color:var(--orange,#fb923c)"></i> Бөлшектеу режимі</h2><p style="color:var(--muted)">Жүйелік блоктың барлық құрылғысы корпустағы өз орнында тұр. <b>«Шашу»</b> батырмасы оларды бір-бірінен ажыратады (ал <b>«Жинау»</b> — қайта орнына қайтарады). Құрылғыны <b>басыңыз</b> — ол жақындап, векторлық суреті мен бөліктері көрінеді; <b>сүйреп</b> орнын ауыстыруға да болады.</p><div class="lab-hintbox"><i class="fa-solid fa-circle-info"></i> Құрылғыны өзіңіз жинап көргіңіз келсе, «Жинау» қойындысына өтіңіз.</div>`; return; }
    const c = dev(sel); const i = HOME_ORDER.indexOf(sel);
    $('#panel').innerHTML = `<div style="display:flex;gap:14px;align-items:center;margin-bottom:12px"><div class="ico" style="--c:${c.c};margin:0"><i class="fa-solid ${c.ic}"></i></div><div><h2 class="lab-h" style="margin:0">${esc(c.n)}</h2><span class="pill">${esc(FUNC[c.id])}</span></div></div>${viewer(c.id)}<p class="lab-desc" style="margin-top:14px">${esc(c.d)}</p>
      <div class="g-actions" style="justify-content:space-between"><button class="btn ghost sm" data-step="-1" ${i === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-left"></i> Алдыңғы</button><button class="btn sm" data-step="1" ${i === HOME_ORDER.length - 1 ? 'disabled' : ''}>Келесі <i class="fa-solid fa-arrow-right"></i></button></div>`;
  }

  /* ---------- Жинау ойыны ---------- */
  let G = null, gTimer = null;
  const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  function asmIntro() {
    clearInterval(gTimer); G = null; $('#labTools').innerHTML = '';
    $('#scene').innerHTML = `<div class="asm-intro"><div class="asm-ic"><i class="fa-solid fa-screwdriver-wrench"></i></div><h3>Жинау ойыны</h3><p>Құрылғылар шашылып жатыр. Әрқайсысын жүйелік блоктағы өз орнына сүйреп апарыңыз. Не істегіңіз келеді?</p></div>`;
    $('#panel').innerHTML = `<h2 class="lab-h"><i class="fa-solid fa-screwdriver-wrench" style="color:var(--green)"></i> Жинау</h2>
      <div class="asm-card"><h4><i class="fa-solid fa-computer"></i> Жүйелік блокты жинау</h4><p>8 құрылғыны корпустағы орындарына қойыңыз.</p><div class="asm-lv"><button class="btn sm" data-asm="sys:easy">Жеңіл · орын атауы көрсетіледі</button><button class="btn ghost sm" data-asm="sys:mid">Қиын · тек қызметі көрсетіледі</button></div>${st.sysBest.easy || st.sysBest.mid ? `<small>Рекорд: ${st.sysBest.easy ? 'жеңіл ' + fmt(st.sysBest.easy) : ''} ${st.sysBest.mid ? 'қиын ' + fmt(st.sysBest.mid) : ''}</small>` : ''}</div>
      <div class="asm-card"><h4><i class="fa-solid fa-microchip"></i> Құрылғыны бөліктерден жинау</h4><p>Таңдалған құрылғының бөліктері шашылады — оларды өз орнына қайтарыңыз.</p><div class="asm-devs">${ARTDEVS.map(c => `<button class="chip ${st.devAsm[c.id] ? 'on' : ''}" data-asm="dev:${c.id}"><i class="fa-solid ${c.ic}"></i> ${esc(c.n.replace(/\s*\(.*\)/, ''))}${st.devAsm[c.id] ? ' ✓' : ''}</button>`).join('')}</div></div>`;
    progress(); chips();
  }
  function asmSys(level) {
    HOME_ORDER.forEach(id => pos[id] = Object.assign({}, home[id])); scatterLayout(); HOME_ORDER.forEach(id => pos[id] = Object.assign({}, scat[id])); vb = [0, 0, SW, SH];
    G = { kind: 'sys', level, t0: Date.now(), placed: new Set(), mistakes: 0, hints: 0, total: HOME_ORDER.length, done: false, history: {} };
    $('#scene').innerHTML = sceneHTML({ labels: level === 'easy' ? 'name' : 'func' });
    const svg = $('#sv');
    dragger(svg, '.sd:not(.locked)', {
      get: el => pos[el.dataset.id], set: setPos, start: el => { G.history[el.dataset.id] = Object.assign({}, pos[el.dataset.id]); el.parentNode.appendChild(el); },
      drop: (el, from) => asmDrop(el, from)
    });
    $('#labTools').innerHTML = `<div class="lt-grp"><span class="lt-timer" id="gTime">00:00</span><button class="btn ghost sm" data-g="hint"><i class="fa-solid fa-lightbulb"></i> Көмек</button><button class="btn ghost sm" data-g="restart"><i class="fa-solid fa-rotate-right"></i> Қайта</button><button class="btn ghost sm" data-g="exit">Шығу</button></div><span class="lt-note">Құрылғыны дұрыс орынға сүйреңіз (≈ ${G.total} құрылғы)</span>`;
    clearInterval(gTimer); gTimer = setInterval(() => { const t = $('#gTime'); if (t) t.textContent = fmt((Date.now() - G.t0) / 1000); }, 500);
    panelAsm(); progress();
  }
  function panelAsm(msg) {
    if (!G) return;
    const left = HOME_ORDER.filter(id => !G.placed.has(id));
    $('#panel').innerHTML = `<h2 class="lab-h"><i class="fa-solid fa-computer" style="color:var(--green)"></i> Жүйелік блокты жинау</h2><div class="g-chips"><span class="pill b">${G.placed.size} / ${G.total}</span><span class="pill ${G.mistakes ? 'r' : 'g'}">Қате: ${G.mistakes}</span><span class="pill y">Көмек: ${G.hints}</span></div>
      <p style="color:var(--muted)">${G.level === 'easy' ? 'Әр орынның астында құрылғы атауы жазылған.' : 'Әр орынның астында тек құрылғының қызметі жазылған — суретке қарап өзің анықта.'}</p>${msg ? `<div class="lab-fb">${msg}</div>` : ''}
      <h4 class="g-sub" style="margin:14px 0 8px">Қалған құрылғылар (${left.length})</h4><div class="lv-parts">${left.map(id => `<span class="chip"><i class="fa-solid ${dev(id).ic}"></i> ${G.level === 'easy' ? esc(dev(id).n.replace(/\s*\(.*\)/, '')) : '?'}</span>`).join('') || '<small>Бәрі жиналды!</small>'}</div>`;
  }
  function asmDrop(el, from) {
    const id = el.dataset.id, p = pos[id], cx = p.x + DW / 2, cy = p.y + DH / 2;
    const bay = HOME_ORDER.find(b => cx > home[b].x - 12 && cx < home[b].x + DW + 12 && cy > home[b].y - 12 && cy < home[b].y + DH + 36);
    if (!bay) return;                                          // бос жерге тастады — қалады
    if (bay === id) {
      el.classList.remove('drag'); setPos(el, home[id]); el.classList.add('locked'); G.placed.add(id);
      const bayEl = $(`#sv [data-bay="${id}"]`); if (bayEl) bayEl.classList.add('ok');
      progress(); panelAsm(`✅ ${esc(dev(id).n)} — дұрыс орын!`);
      if (G.placed.size === G.total) asmFinish();
    } else {
      G.mistakes++; const bayEl = $(`#sv [data-bay="${bay}"]`); if (bayEl) { bayEl.classList.add('bad'); setTimeout(() => bayEl.classList.remove('bad'), 700); }
      el.classList.remove('drag'); setPos(el, G.history[id] || from); toast('Бұл орын басқа құрылғыға арналған', 'fa-circle-exclamation'); panelAsm('❌ Қате орын — құрылғы қайтарылды.');
    }
  }
  function asmHint() {
    const left = HOME_ORDER.filter(id => !G.placed.has(id)); if (!left.length) return; const id = left[Math.floor(Math.random() * left.length)]; G.hints++;
    const b = $(`#sv [data-bay="${id}"]`), d = $(`#sv .sd[data-id="${id}"]`); [b, d].forEach(x => { if (x) { x.classList.add('hint'); setTimeout(() => x.classList.remove('hint'), 2200); } });
    toast(`Көмек: ${dev(id).n.replace(/\s*\(.*\)/, '')} → «${FUNC[id]}» орны`, 'fa-lightbulb'); panelAsm();
  }
  function asmFinish() {
    clearInterval(gTimer); G.done = true; const sec = Math.round((Date.now() - G.t0) / 1000), key = G.level, xp = Math.max(10, 40 - G.mistakes * 3 - G.hints * 3 - Math.floor(sec / 30)) + (G.level === 'mid' ? 10 : 0);
    const rec = !st.sysBest[key] || sec < st.sysBest[key]; if (rec) st.sysBest[key] = sec;
    let extra = 0; if (!st.sysDone) { st.sysDone = true; extra = 30; }
    save(); GC.award(xp + extra, 'жүйелік блок жиналды');
    $('#panel').innerHTML = `<div class="g-result"><div class="g-emoji">🖥️</div><h3>Жүйелік блок жиналды!</h3><div class="g-chips"><span class="pill b">⏱ ${fmt(sec)}</span><span class="pill ${G.mistakes ? 'y' : 'g'}">Қате: ${G.mistakes}</span><span class="pill g">+${xp + extra} XP</span>${rec ? '<span class="pill y">Жаңа рекорд!</span>' : ''}</div><p>Көмек қолданылды: ${G.hints}. Рекорд (${G.level === 'easy' ? 'жеңіл' : 'қиын'}): ${fmt(st.sysBest[key])}.</p><div class="g-actions"><button class="btn" data-asm="sys:${G.level === 'easy' ? 'mid' : 'easy'}">${G.level === 'easy' ? 'Қиын деңгей' : 'Жеңіл деңгей'}</button><button class="btn ghost" data-asm="sys:${G.level}">Қайта жинау</button><button class="btn ghost" data-g="exit">Мәзір</button></div></div>`;
    $('#labTools').innerHTML = ''; confetti();
  }
  function confetti() { if (window.confetti) try { window.confetti({ particleCount: 90, spread: 70, origin: { y: .6 } }); } catch (e) { } }

  /* ---------- Құрылғыны бөліктерден жинау ---------- */
  const DV = { x: -70, y: -50, w: 540, h: 360 };
  function asmDev(id) {
    const parts = ART[id].parts, off = {}; clearInterval(gTimer);
    parts.forEach((p, i) => { const a = (i / parts.length) * Math.PI * 2 + Math.random() * .6, r = 120 + Math.random() * 60; off[p.id] = { x: Math.cos(a) * r * 1.15, y: Math.sin(a) * r * .8 }; });
    G = { kind: 'dev', id, off, placed: new Set(), mistakes: 0, hints: 0, total: parts.length, t0: Date.now(), done: false, target: null };
    const ghost = parts.map(p => `<g class="dg" data-g="${p.id}">${p.svg}</g>`).join('');
    const items = parts.map((p, i) => `<g class="dp" data-id="${p.id}" style="--x:${off[p.id].x};--y:${off[p.id].y}">${p.svg}${badge(p, i)}</g>`).join('');
    $('#scene').innerHTML = `<svg id="sv" class="lab-sv dev" viewBox="${DV.x} ${DV.y} ${DV.w} ${DV.h}" role="application" aria-label="${esc(dev(id).n)} бөліктерін жинау"><rect class="sv-case" x="-30" y="-14" width="460" height="288" rx="18"/><g class="ghosts">${ghost}</g>${items}</svg>`;
    dragger($('#sv'), '.dp:not(.locked)', {
      get: el => off[el.dataset.id], set: (el, p) => { off[el.dataset.id] = { x: p.x, y: p.y }; el.style.setProperty('--x', p.x); el.style.setProperty('--y', p.y); },
      start: el => { el.parentNode.appendChild(el); },
      drop: el => {
        const pid = el.dataset.id, o = off[pid];
        if (Math.hypot(o.x, o.y) < 22) { o.x = 0; o.y = 0; el.style.setProperty('--x', 0); el.style.setProperty('--y', 0); el.classList.add('locked'); G.placed.add(pid); restack(); const gh = $(`#sv [data-g="${pid}"]`); if (gh) gh.classList.add('filled'); if (G.target === pid) G.target = null; progress(); panelAsmDev(`✅ ${esc(partOf(id, pid).n)} орнына қойылды`); if (G.placed.size === G.total) asmDevFinish(); }
        else if (Math.hypot(o.x, o.y) < 70) { G.mistakes++; panelAsmDev('Жақын, бірақ орны дәл емес. Белгіленген ұяға дәлірек қойыңыз.'); }
      }
    });
    $('#labTools').innerHTML = `<div class="lt-grp"><span class="lt-timer" id="gTime">00:00</span><button class="btn ghost sm" data-g="hint"><i class="fa-solid fa-lightbulb"></i> Көмек</button><button class="btn ghost sm" data-g="restart"><i class="fa-solid fa-rotate-right"></i> Қайта</button><button class="btn ghost sm" data-g="exit">Шығу</button></div><span class="lt-note">Бөлікті бұлыңғыр «көлеңкедегі» орнына сүйреңіз</span>`;
    gTimer = setInterval(() => { const t = $('#gTime'); if (t) t.textContent = fmt((Date.now() - G.t0) / 1000); }, 500);
    panelAsmDev(); progress();
  }
  /* Жиналған бөліктер өз қабат ретімен (төменнен жоғарыға), жиналмағандары үстінде тұрады */
  function restack() {
    const svg = $('#sv'), order = ART[G.id].parts.map(p => p.id), els = $$('.dp', svg);
    const locked = els.filter(e => e.classList.contains('locked')).sort((a, b) => order.indexOf(a.dataset.id) - order.indexOf(b.dataset.id)), free = els.filter(e => !e.classList.contains('locked'));
    [...locked, ...free].forEach(e => svg.appendChild(e));
  }
  function panelAsmDev(msg) {
    if (!G || G.kind !== 'dev') return; const c = dev(G.id), parts = ART[G.id].parts;
    $('#panel').innerHTML = `<div style="display:flex;gap:14px;align-items:center;margin-bottom:10px"><div class="ico" style="--c:${c.c};margin:0"><i class="fa-solid ${c.ic}"></i></div><div><h2 class="lab-h" style="margin:0">${esc(c.n)}</h2><span class="pill">бөліктерден жинау</span></div></div><div class="g-chips"><span class="pill b">${G.placed.size} / ${G.total}</span><span class="pill ${G.mistakes ? 'y' : 'g'}">Дәлсіздік: ${G.mistakes}</span><span class="pill y">Көмек: ${G.hints}</span></div>${msg ? `<div class="lab-fb">${msg}</div>` : ''}
      <h4 class="g-sub" style="margin:14px 0 8px">Бөліктер (басып орнын көріңіз)</h4><div class="lv-parts">${parts.map((p, i) => `<button class="chip ${G.placed.has(p.id) ? 'on' : ''}" data-tg="${p.id}"><b>${i + 1}</b> ${esc(p.n)}${G.placed.has(p.id) ? ' ✓' : ''}</button>`).join('')}</div>
      <p class="hint" style="margin-top:12px">Нөмірлер бөліктің нөмірімен сәйкес. Тізімдегі бөлікті басса, оның орны жарқырайды.</p>`;
  }
  function asmDevFinish() {
    clearInterval(gTimer); G.done = true; const sec = Math.round((Date.now() - G.t0) / 1000), first = !st.devAsm[G.id], xp = Math.max(6, 16 - G.mistakes - G.hints * 2) + (first ? 6 : 0);
    st.devAsm[G.id] = Math.min(st.devAsm[G.id] || 9999, sec); let bonus = 0; if (!st.devAllDone && ARTDEVS.every(c => st.devAsm[c.id])) { st.devAllDone = true; bonus = 40; }
    save(); GC.award(xp + bonus, 'құрылғы жиналды' + (bonus ? ' · барлығы жиналды!' : ''));
    $('#panel').innerHTML = `<div class="g-result"><div class="g-emoji">🔧</div><h3>${esc(dev(G.id).n)} жиналды!</h3><div class="g-chips"><span class="pill b">⏱ ${fmt(sec)}</span><span class="pill g">+${xp + bonus} XP</span><span class="pill">Жиналған құрылғы: ${Object.keys(st.devAsm).length}/${ARTDEVS.length}</span></div><div class="g-actions"><button class="btn" data-asm="dev:${G.id}">Қайта жинау</button><button class="btn ghost" data-g="exit">Мәзір</button></div></div>`;
    $('#labTools').innerHTML = ''; confetti();
  }
  function asmDevHint() {
    const left = ART[G.id].parts.filter(p => !G.placed.has(p.id)); if (!left.length) return; const p = left[0]; G.hints++; G.target = p.id; flashGhost(p.id); panelAsmDev(`💡 Келесі бөлік: ${esc(p.n)}`);
  }
  function flashGhost(pid) { const g = $(`#sv [data-g="${pid}"]`), d = $(`#sv .dp[data-id="${pid}"]`); [g, d].forEach(x => { if (x) { x.classList.add('hint'); setTimeout(() => x.classList.remove('hint'), 2200); } }); }

  /* =====================================================
     Бөліктер тесті
     ===================================================== */
  let pq = null;
  function partsStart() {
    const all = ARTDEVS.flatMap(c => ART[c.id].parts.map(p => ({ dev: c.id, p })));
    pq = { list: shuffle(all).slice(0, 10), i: 0, score: 0, locked: false, right: 0 }; $('#labTools').innerHTML = ''; partsDraw();
  }
  function partsDraw() {
    const q = pq, cur = q.list[q.i], c = dev(cur.dev), same = ART[cur.dev].parts.filter(x => x.id !== cur.p.id), others = ARTDEVS.flatMap(x => ART[x.id].parts.filter(y => !(x.id === cur.dev && y.id === cur.p.id)).map(y => y.n));
    const wrong = shuffle(same.map(x => x.n)).slice(0, 3); while (wrong.length < 3) { const n = others[Math.floor(Math.random() * others.length)]; if (!wrong.includes(n) && n !== cur.p.n) wrong.push(n); }
    q.opts = shuffle([cur.p.n, ...wrong]); q.locked = false;
    $('#scene').innerHTML = `<div class="pq-stage"><div class="pq-cap"><i class="fa-solid ${c.ic}"></i> ${esc(c.n)} · бөлшектелген көрініс</div>${artSVG(cur.dev, { e: .85, badges: false, sel: cur.p.id, cls: 'pq' })}</div>`;
    $$('#scene .lp').forEach(g => g.classList.toggle('sel', g.dataset.p === cur.p.id));
    $('#panel').innerHTML = `<h2 class="lab-h"><i class="fa-solid fa-puzzle-piece" style="color:var(--pink)"></i> Бөліктер тесті</h2><div class="g-chips"><span class="pill b">Сұрақ ${q.i + 1} / ${q.list.length}</span><span class="pill g">Ұпай: ${q.score}</span></div>
      <p style="color:var(--text);font-weight:600;margin:12px 0">Суретте жарқыраған бөлік қалай аталады?</p><div class="g-opts">${q.opts.map((o, i) => `<button class="g-opt" data-pq="${i}"><b>${'ABCD'[i]}</b><span>${esc(o)}</span></button>`).join('')}</div><div id="pqFb"></div>`;
    progress();
  }
  function partsAnswer(i) {
    const q = pq; if (!q || q.locked) return; q.locked = true; const cur = q.list[q.i], ok = q.opts[i] === cur.p.n;
    $$('#panel [data-pq]').forEach((b, k) => { b.disabled = true; if (q.opts[k] === cur.p.n) b.classList.add('right'); else if (k === i) b.classList.add('wrong'); });
    if (ok) { q.score += 10; q.right++; }
    $('#pqFb').innerHTML = `<div class="g-fb ${ok ? 'ok' : 'bad'}" style="margin-top:12px"><b>${esc(cur.p.n)}</b> — ${esc(cur.p.d)}</div><div class="g-actions"><button class="btn sm" data-pnext>${q.i + 1 >= q.list.length ? 'Нәтиже' : 'Келесі'} <i class="fa-solid fa-arrow-right"></i></button></div>`;
  }
  function partsEnd() {
    const q = pq, max = q.list.length * 10, rec = q.score > st.partBest; if (rec) { st.partBest = q.score; save(); }
    GC.award(Math.round(q.score / 3) + 4, 'бөліктер тесті');
    $('#panel').innerHTML = `<div class="g-result"><div class="g-emoji">${q.score >= max * .8 ? '🏆' : '🧩'}</div><h3>Тест аяқталды</h3><div class="g-chips"><span class="pill b">${q.score} / ${max}</span><span class="pill g">+${Math.round(q.score / 3) + 4} XP</span>${rec ? '<span class="pill y">Жаңа рекорд!</span>' : ''}</div><p>Дұрыс жауап: <b>${q.right}</b> / ${q.list.length}. Рекорд: ${st.partBest}.</p><div class="g-actions"><button class="btn" data-prestart><i class="fa-solid fa-rotate-right"></i> Қайта</button><button class="btn ghost" data-tostudy>Зерттеу режимі</button></div></div>`;
    $('#scene').innerHTML = `<div class="asm-intro"><div class="asm-ic">🧩</div><h3>Бөліктер тесті аяқталды</h3></div>`; pq = null;
  }

  /* =====================================================
     Тексеру (фото бойынша құрылғыны табу)
     ===================================================== */
  function quizStart() { quiz = { order: shuffle(C.map(c => c.id)), i: 0, score: 0, tries: 0, locked: false, right: 0 }; sel = null; stage(); quizDraw(); }
  function quizDraw() {
    const q = quiz, c = C.find(x => x.id === q.order[q.i]);
    $('#quizBar').classList.remove('hidden'); $('#quizBar').innerHTML = `<b>Сұрақ ${q.i + 1}/${C.length}</b> · Ұпай: ${q.score}<br><span>${esc(c.q)}</span>`;
    $('#panel').innerHTML = `<h2 class="lab-h"><i class="fa-solid fa-bullseye" style="color:var(--pink)"></i> Тексеру режимі</h2><p style="color:var(--muted)">Сұраққа сай келетін құрылғыны суреттен тауып басыңыз. Бірінші әрекетте тапсаңыз — 10 ұпай, екіншіде — 5. Екі қатеден кейін жауап көрсетіледі.</p><div class="progress"><i style="width:${q.i / C.length * 100}%"></i></div>`; progress();
  }
  function quizAnswer(id) {
    const q = quiz; if (!q || q.locked) return; const target = q.order[q.i], h = $(`#zoomLayer [data-id="${id}"]`);
    if (id === target) { q.locked = true; q.score += q.tries === 0 ? 10 : 5; if (q.tries === 0) q.right++; h.classList.add('ok'); next('✅ Дұрыс!'); }
    else { q.tries++; h.classList.add('bad'); setTimeout(() => h.classList.remove('bad'), 600); if (q.tries >= 2) { q.locked = true; $(`#zoomLayer [data-id="${target}"]`).classList.add('ok'); next('❌ Дұрыс жауап белгіленді.'); } else toast('Қате, тағы бір рет көріңіз', 'fa-circle-exclamation'); }
  }
  function next(msg) { const q = quiz; $('#quizBar').innerHTML += `<div class="lab-fb">${msg}</div>`; setTimeout(() => { $$('#zoomLayer .hotspot').forEach(h => h.classList.remove('ok', 'bad')); q.i++; q.tries = 0; q.locked = false; if (q.i >= C.length) return quizEnd(); quizDraw(); }, 1100); }
  function quizEnd() {
    const q = quiz, max = C.length * 10, prev = st.bestQ[scene.id] ?? (scene.id === 'unit' ? st.best : 0), best = q.score > prev; if (best) { st.bestQ[scene.id] = q.score; if (scene.id === 'unit') st.best = q.score; save(); }
    GC.award(Math.round(q.score / 4) + 5, 'зертхана тексеруі'); $('#quizBar').classList.add('hidden'); quiz = null;
    $('#panel').innerHTML = `<div class="g-result"><div class="g-emoji">${q.score >= max * .8 ? '🏆' : '🔬'}</div><h3>Тексеру аяқталды</h3><div class="g-chips"><span class="pill b">${q.score} / ${max}</span><span class="pill g">+${Math.round(q.score / 4) + 5} XP</span>${best ? '<span class="pill y">Жаңа рекорд!</span>' : ''}</div><p>Бірінші әрекетте дұрыс тапқаны: <b>${q.right}</b> / ${C.length}. Рекорд: ${Math.max(prev, q.score)}.</p><div class="g-actions"><button class="btn" data-restart><i class="fa-solid fa-rotate-right"></i> Қайта тексеру</button><button class="btn ghost" data-tostudy>Зерттеу режимі</button></div></div>`;
  }

  /* =====================================================
     Режим ауыстыру және оқиғалар
     ===================================================== */
  const TABS = { study: ['fa-magnifying-glass-plus', 'Зерттеу'], scene: ['fa-explosion', 'Бөлшектеу'], assemble: ['fa-screwdriver-wrench', 'Жинау'], parts: ['fa-puzzle-piece', 'Бөліктер тесті'], flow: ['fa-wind', 'Ауа ағыны және қуат'], order: ['fa-list-ol', 'Жинау реті'], power: ['fa-bolt', 'Қуат есептегіші'], build: ['fa-clipboard-check', 'Сценарий'], link: ['fa-link', 'Сұлба байланысы'], quiz: ['fa-bullseye', 'Тексеру'] };
  const MODES = window.LabModes = window.LabModes || {};      // lab-tasks.js тіркейтін қосымша режимдер
  const SVG_MODES = ['scene', 'assemble', 'parts'];
  function renderTabs() { $('#labTabs').innerHTML = scene.tabs.map(m => `<button class="tab ${m === mode ? 'on' : ''}" data-m="${m}" role="tab"><i class="fa-solid ${TABS[m][0]}"></i> ${TABS[m][1]}</button>`).join(''); }
  /* ОН 5.1 «Желілік технологиялар»: RJ-45 қысу 3D симуляторы (assets/lab/rj45.html) — тек ИФ-415 және оқытушы */
  const RJ = { id: 'rj45', n: 'RJ-45 қысу симуляторы', sub: 'ОН 5.1 Желілік технологиялар · 3D', icon: 'fa-ethernet', img: "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 92"><rect width="280" height="92" fill="#141920"/><rect x="92" y="18" width="96" height="58" rx="6" fill="#2d3743"/><rect x="104" y="26" width="72" height="30" rx="3" fill="#1b222b"/>' + ['#f07d1c', '#f2f1ea', '#22a04a', '#2766d8', '#f2f1ea', '#22a04a', '#7c4b25', '#f2f1ea'].map((c, i) => '<rect x="' + (108 + i * 8.6) + '" y="30" width="5" height="22" rx="1.5" fill="' + c + '"/>').join('') + '<rect x="116" y="62" width="48" height="8" rx="2" fill="#e2ab4a"/><path d="M0 46h92M188 46h92" stroke="#2766d8" stroke-width="6"/></svg>') };
  /* Толық 3D зертханалар (Three.js, бөлек бет iframe арқылы): ДК құрылымы 3D және RJ-45 қысу симуляторы — барлық білім алушыға ашық */
  Object.assign(RJ, { src: 'assets/lab/rj45.html', title: 'RJ-45 қысу симуляторы', small: 'ОН 5.1 Желілік технологиялар · 3D практикалық жұмыс', help: 'Тышқанмен модельді айналдырыңыз, дөңгелекшемен жақындатыңыз. «Қадамдар» — кабельді қысу тәртібі (T568A/T568B), «Жаттығу» — сымдарды өзіңіз тізіп тексеру, «LAN-тестер» — тура/кросс кабельді тексеру.', icon2: 'fa-ethernet' });
  const PC3D = { id: 'pc3d', n: 'ДК құрылымы 3D', sub: 'Интерактивті 3D модель · бөлшектеу, жинау, тест', icon: 'fa-cube', img: "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 280 92\"><defs><linearGradient id=\"g\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#1f6fff\"/><stop offset=\"1\" stop-color=\"#18b4c9\"/></linearGradient></defs><rect width=\"280\" height=\"92\" fill=\"#0f1420\"/><g transform=\"translate(96 10)\"><rect x=\"0\" y=\"0\" width=\"54\" height=\"72\" rx=\"5\" fill=\"#2b3240\" stroke=\"#4b5568\"/><rect x=\"6\" y=\"8\" width=\"42\" height=\"26\" rx=\"3\" fill=\"#121722\"/><rect x=\"10\" y=\"12\" width=\"20\" height=\"8\" rx=\"2\" fill=\"#22c55e\"/><rect x=\"10\" y=\"23\" width=\"34\" height=\"5\" rx=\"2\" fill=\"#f59e0b\"/><circle cx=\"27\" cy=\"52\" r=\"10\" fill=\"none\" stroke=\"url(#g)\" stroke-width=\"3\"/><circle cx=\"27\" cy=\"52\" r=\"3\" fill=\"#38bdf8\"/><rect x=\"62\" y=\"6\" width=\"34\" height=\"24\" rx=\"3\" fill=\"url(#g)\" opacity=\".85\"/><rect x=\"62\" y=\"36\" width=\"34\" height=\"10\" rx=\"2\" fill=\"#a78bfa\"/><rect x=\"62\" y=\"52\" width=\"34\" height=\"10\" rx=\"2\" fill=\"#34d399\"/></g></svg>"), src: 'assets/lab/pc3d.html', title: 'Дербес компьютердің 3D моделі', small: 'ОН 2.2 Дербес компьютер · бөлшектері, құрастырылуы, жұмыс принципі', help: 'Модельді тышқанмен айналдырыңыз, дөңгелекшемен жақындатыңыз. Бөлшекті басса — сипаттамасы шығады; «Бөлшектеу» жүгірткісі корпусты ашады, «Жинау» мен «Тест» қойындыларында тапсырма орындайсыз. Қуат батырмасы компьютерді «іске қосады».', icon2: 'fa-cube' };
  let EXT = [PC3D, RJ];
  let rjOn = false, extCur = null;
  const rjOK = () => true;
  function showRJ(id) {
    const L = EXT.find(x => x.id === id) || RJ; extCur = L.id;
    rjOn = true; if (quiz) quiz = null; clearInterval(gTimer); if (MODES[mode] && MODES[mode].stop) MODES[mode].stop();
    $('.lab-layout').classList.add('hidden'); $('#chipWrap').classList.add('hidden'); $('#labTabs').classList.add('hidden'); $('#rjSec').classList.remove('hidden');
    $('#rjTitle').innerHTML = '<i class="fa-solid ' + L.icon2 + '" style="color:var(--cyan)"></i> ' + esc(L.title); $('#rjSmall').textContent = L.small; $('#rjHelp').textContent = L.help + (L.user ? '' : ' Three.js үшін интернет қажет.'); $('#rjFrame').title = L.title;
    $('#rjTab').classList.toggle('hidden', !!L.user); if (!L.user) $('#rjTab').href = L.src;
    ['rjEdit', 'rjDel'].forEach(b => { const el = $('#' + b); if (el) el.classList.toggle('hidden', !(L.user && Portal.Auth.isTeacher())); });
    loadFrame(L);
    renderPicker(); try { history.replaceState(null, '', '?lab=' + L.id); } catch (e) { }
    const k = L.id + 'Seen'; if (window.GameCore && !st[k]) { st[k] = true; save(); try { GC.award(10, L.title); } catch (e) { } }
  }
  function hideRJ() { if (!rjOn) return; rjOn = false; $('.lab-layout').classList.remove('hidden'); $('#chipWrap').classList.remove('hidden'); $('#labTabs').classList.remove('hidden'); $('#rjSec').classList.add('hidden'); }
  function renderPicker() {
    $('#labPick').innerHTML = SCN.concat(EXT).map(s => `<button class="lp-card ${s.id === (rjOn ? extCur : scene.id) ? 'on' : ''}" data-lab="${s.id}"><span class="lp-th" style="background-image:url('${s.img}')"></span><span class="lp-t"><b><i class="fa-solid ${s.icon}"></i> ${esc(s.n)}</b><small>${esc(s.sub)}</small></span></button>`).join('');
  }
  function selectScene(id, m) {
    hideRJ(); const s = SCN.find(x => x.id === id) || SCN[0]; scene = s; C = s.items; sel = null; selPart = null;
    const img = $('#zoomLayer img'); img.src = s.img; img.width = s.w; img.height = s.h; img.alt = s.n;
    $('#stage').classList.toggle('wide', s.id !== 'unit'); Z.z = 1; Z.tx = 0; Z.ty = 0;
    renderPicker(); setMode(m && s.tabs.includes(m) ? m : 'study');
    try { history.replaceState(null, '', '?lab=' + s.id + (mode !== 'study' ? '&m=' + mode : '')); } catch (e) { }
  }
  function setMode(m) {
    if (MODES[mode] && MODES[mode].stop) MODES[mode].stop();
    clearInterval(gTimer); G = null; pq = null; quiz = null; hotHandler = null; mode = m; selPart = null; vE = 0;
    renderTabs();
    const photo = !SVG_MODES.includes(m), noHot = ['flow', 'order', 'power', 'build'].includes(m);
    $('#stage').classList.toggle('hidden', !photo); $('#scene').classList.toggle('hidden', photo); $('#quizBar').classList.toggle('hidden', m !== 'quiz');
    $('#stage').classList.toggle('nohot', noHot); const ov = $('#zoomLayer .lab-ov'); if (ov) ov.remove();
    if (m !== 'study') { sel = null; zoomReset(); }
    if (photo) { $('#scene').innerHTML = ''; }
    if (m === 'study') { stage(); toolsStudy(); panelStudy(); }
    else if (m === 'quiz') { $('#labTools').innerHTML = ''; quizStart(); }
    else if (m === 'scene') sceneStart();
    else if (m === 'assemble') { sel = null; asmIntro(); }
    else if (m === 'parts') partsStart();
    else if (MODES[m]) { stage(); $('#labTools').innerHTML = ''; MODES[m].start(API); }
    if (!MODES[m]) progress(); chips();
  }
  $('#labTabs').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { setMode(b.dataset.m); try { history.replaceState(null, '', '?lab=' + scene.id + (mode !== 'study' ? '&m=' + mode : '')); } catch (er) { } } });
  $('#labPick').addEventListener('click', e => { const b = e.target.closest('[data-lab]'); if (!b) return; if (EXT.some(x => x.id === b.dataset.lab)) { showRJ(b.dataset.lab); $('#rjSec').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; } if (b.dataset.lab !== scene.id || rjOn) { selectScene(b.dataset.lab); $('#stage').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } });
  /* ---------- Оқытушы жүктеген дайын 3D модельдер (HTML файл) ----------
     Файл осы компьютердің IndexedDB жадында (Materials, m:'lab3d'), метадерек — portal_files_v1.
     Қауіпсіздік: модель оқшауланған (sandbox) терезеде ашылады — порталдың деректеріне (localStorage) қол жеткізе алмайды. */
  const LM = 'lab3d', BUILT = [PC3D, RJ], MT = () => window.Materials;
  const SANDBOX = 'allow-scripts allow-pointer-lock allow-popups allow-forms allow-downloads allow-modals';
  const thumb = r => "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 92"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c5cff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><rect width="280" height="92" fill="#111827"/><g transform="translate(118 14)" fill="none" stroke="url(#g)" stroke-width="3" stroke-linejoin="round"><path d="M22 0 44 12v26L22 50 0 38V12z"/><path d="M0 12l22 12 22-12M22 24v26"/></g><text x="20" y="84" fill="#94a3b8" font-family="Arial" font-size="11">' + String(r.title || '3D').replace(/[<&>"]/g, '').slice(0, 40) + '</text></svg>');
  const userLabs = () => (MT() ? MT().list(LM).filter(r => r.kind === 'html') : []).map(r => ({ id: 'u' + r.id, n: r.title, sub: r.desc || 'Жүктелген 3D модель', icon: 'fa-cube', icon2: 'fa-cube', img: thumb(r), title: r.title, small: (r.desc || 'Оқытушы жүктеген 3D модель') + (r.subj ? ' · ' + r.subj : ''), help: r.help || 'Модельмен тышқан арқылы жұмыс істеңіз: айналдыру, жақындату, бөліктерді басу. «Толық экран» батырмасы бар.', user: r }));
  EXT = BUILT.concat(userLabs());
  const refreshExt = () => { EXT = BUILT.concat(userLabs()); };
  async function loadFrame(L) {
    const f = $('#rjFrame'); if (f.dataset.cur === L.id) return; f.dataset.cur = L.id;
    if (L.user) {
      f.setAttribute('sandbox', SANDBOX); f.removeAttribute('src');
      const b = MT() && await MT().blob(L.user);
      f.srcdoc = b ? await b.text() : '<body style="font:16px Arial;padding:30px;color:#334155">Файл бұл құрылғыда жоқ: модель жүктелген компьютерде ғана сақталған.</body>';
    } else { f.removeAttribute('sandbox'); f.removeAttribute('srcdoc'); f.src = L.src; }
  }
  const isT3 = Portal.Auth.isTeacher();
  if (isT3 && $('#lab3dBar')) $('#lab3dBar').classList.remove('hidden');
  function modal3d(rec) {
    const ov = document.createElement('div'); ov.className = 'overlay center open';
    ov.innerHTML = `<form class="modal" style="width:min(560px,100%)" novalidate><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0"><i class="fa-solid fa-cube" style="color:var(--cyan)"></i> ${rec ? '3D модельді өзгерту' : '3D модель қосу'}</h3><button type="button" class="icon-btn" data-x aria-label="Жабу"><i class="fa-solid fa-xmark"></i></button></div>
      <label class="lbl" for="m3F">${rec ? 'Файлды жаңа нұсқамен ауыстыру (міндетті емес)' : 'Дайын 3D модель файлы (.html) *'}</label><input class="field" id="m3F" type="file" accept=".html,.htm,text/html">
      ${rec ? `<small style="color:var(--muted)">Қазіргі файл: ${esc(rec.name)}</small>` : ''}
      <label class="lbl" for="m3T">Атауы *</label><input class="field" id="m3T" maxlength="80" placeholder="Мысалы: Процессордың 3D моделі">
      <label class="lbl" for="m3D">Қысқаша сипаттамасы</label><input class="field" id="m3D" maxlength="140" placeholder="Мысалы: ОН 2.2 · процессордың ішкі құрылысы">
      <label class="lbl" for="m3H">Білім алушыға нұсқаулық (міндетті емес)</label><textarea class="field" id="m3H" rows="3" maxlength="600" placeholder="Модельмен қалай жұмыс істеу керек, қандай тапсырма орындау керек"></textarea>
      <p style="font-size:.78rem;color:var(--faint);margin:10px 0 0"><i class="fa-solid fa-shield-halved"></i> Модель бір HTML файл болуы керек (Three.js т.б. кітапханалар интернеттен жүктелсе болады). Ол оқшауланған терезеде ашылады; файл осы компьютерде сақталады.</p>
      <div class="msg err" id="m3M"></div>
      <div style="display:flex;gap:10px;justify-content:space-between;margin-top:14px;flex-wrap:wrap">${rec ? '<button type="button" class="btn ghost sm" data-del><i class="fa-solid fa-trash"></i> Өшіру</button>' : '<span></span>'}<span style="display:flex;gap:10px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn" type="submit"><i class="fa-solid fa-check"></i> Сақтау</button></span></div></form>`;
    document.body.appendChild(ov);
    const fld = id => ov.querySelector('#' + id), close = () => ov.remove();
    if (rec) { fld('m3T').value = rec.title || ''; fld('m3D').value = rec.desc || ''; fld('m3H').value = rec.help || ''; }
    fld('m3F').addEventListener('change', e => { const f = e.target.files[0]; if (f && !fld('m3T').value) fld('m3T').value = f.name.replace(/\.html?$/i, '').replace(/[-_]+/g, ' '); });
    ov.addEventListener('click', async e => {
      if (e.target === ov || e.target.closest('[data-x]')) return close();
      if (e.target.closest('[data-del]') && confirm('«' + rec.title + '» 3D моделін өшіресіз бе? Бұл әрекетті қайтару мүмкін емес.')) { await MT().remove(rec.id); close(); refreshExt(); hideRJ(); selectScene('unit'); toast('3D модель өшірілді', 'fa-trash'); }
    });
    ov.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const bad = t => { fld('m3M').textContent = t; };
      const f = fld('m3F').files[0], title = fld('m3T').value.trim(), meta = { desc: fld('m3D').value.trim(), help: fld('m3H').value.trim() };
      if (!rec && !f) return bad('HTML файлды таңдаңыз.');
      if (f) { if (!/\.html?$/i.test(f.name)) return bad('Тек .html немесе .htm файл.'); if (f.size > 25 * 1048576) return bad('Файл 25 МБ-тан аспауы керек.'); const head = (await f.slice(0, 4000).text()).toLowerCase(); if (!/<(html|!doctype|head|body|script|canvas)/.test(head)) return bad('Бұл HTML файлға ұқсамайды.'); }
      if (!title) return bad('Атауын жазыңыз.');
      const btn = ov.querySelector('[type=submit]'); btn.disabled = true;
      try {
        let id;
        if (f) { const r = await MT().add(LM, 'models', f, title, { cat: 'lab', ok: /\.html?$/i, meta: Object.assign({}, meta, rec ? { ts: rec.ts } : {}) }); id = r.id; if (rec) await MT().remove(rec.id); }
        else { window.PortalSync.upsert(MT().KEY, Object.assign(rec, { title }, meta)); id = rec.id; }
        close(); refreshExt(); $('#rjFrame').dataset.cur = ''; showRJ('u' + id); $('#rjSec').scrollIntoView({ behavior: 'smooth', block: 'start' });
        toast(rec ? '3D модель жаңартылды' : '3D модель зертханаға қосылды', 'fa-cube');
      } catch (er) { btn.disabled = false; bad(er.message); }
    });
  }
  if ($('#add3d')) $('#add3d').onclick = () => modal3d(null);
  addEventListener('portal-sync', e => { if (!e.detail || e.detail.key === 'portal_files_v1') { refreshExt(); renderPicker(); } });
  if ($('#rjEdit')) $('#rjEdit').onclick = () => { const L = EXT.find(x => x.id === extCur); if (L && L.user) modal3d(L.user); };
  if ($('#rjDel')) $('#rjDel').onclick = async () => { const L = EXT.find(x => x.id === extCur); if (!L || !L.user || !confirm('«' + L.title + '» 3D моделін өшіресіз бе? Бұл әрекетті қайтару мүмкін емес.')) return; await MT().remove(L.user.id); refreshExt(); hideRJ(); selectScene('unit'); toast('3D модель өшірілді', 'fa-trash'); };
  $('#rjFull').addEventListener('click', () => { const f = $('#rjFrame'); if (f.requestFullscreen) f.requestFullscreen().catch(() => { }); });
  $('#stage').addEventListener('click', e => { const h = e.target.closest('.hotspot'); if (!h) return; if (mode === 'quiz') return quizAnswer(h.dataset.id); if (hotHandler) return hotHandler(h.dataset.id); if (mode === 'study') pick(h.dataset.id); });
  $('#chipList').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b && (mode === 'study' || mode === 'scene' || mode === 'link')) { mode === 'link' && hotHandler ? hotHandler(b.dataset.id) : pick(b.dataset.id); } });
  /* lab-tasks.js үшін ортақ API */
  const API = {
    $, $$, esc, toast, GC, st, save, shuffle, ART, DEVS,
    scene: () => scene, items: () => C, item: id => C.find(c => c.id === id), dev, artOf, KIND, mode: () => mode,
    setPanel: html => { $('#panel').innerHTML = html; }, setTools: html => { $('#labTools').innerHTML = html; }, progress,
    setHot: fn => { hotHandler = fn; }, overlay: html => { let ov = $('#zoomLayer .lab-ov'); if (!ov) { layer().insertAdjacentHTML('beforeend', `<svg class="lab-ov" viewBox="0 0 ${scene.w} ${scene.h}" preserveAspectRatio="none" aria-hidden="true"></svg>`); ov = $('#zoomLayer .lab-ov'); } ov.innerHTML = html; },
    zoomTo, zoomReset, flash: id => { const h = $(`#zoomLayer .hotspot[data-id="${id}"]`); if (h) { h.classList.add('flash'); setTimeout(() => h.classList.remove('flash'), 2200); } },
    mark: (id, cls) => { const h = $(`#zoomLayer .hotspot[data-id="${id}"]`); if (h) h.classList.toggle(cls, true); }, clearMarks: () => $$('#zoomLayer .hotspot').forEach(h => h.classList.remove('flash', 'ok', 'bad', 'pair', 'on')),
    thumb: (id, w, h, zoom) => { const c = C.find(x => x.id === id); return c ? `<span class="th" style="${cropStyle(c, w, h, zoom || 1.6)}"></span>` : `<span class="th ph" style="width:${w}px;height:${h}px"><i class="fa-solid fa-microchip"></i></span>`; },
    zoomTools: () => `<div class="lt-grp"><button class="btn ghost sm" data-z="out" title="Алыстату"><i class="fa-solid fa-magnifying-glass-minus"></i></button><button class="btn ghost sm" data-z="in" title="Жақындату"><i class="fa-solid fa-magnifying-glass-plus"></i></button><button class="btn ghost sm" data-z="reset"><i class="fa-solid fa-expand"></i> Толық сурет</button></div>`,
    confetti: () => { if (window.confetti) try { window.confetti({ particleCount: 90, spread: 70, origin: { y: .6 } }); } catch (e) { } }
  };  $('#labTools').addEventListener('click', e => {
    const z = e.target.closest('[data-z]'); if (z) { z.dataset.z === 'in' ? zoomBy(1.5) : z.dataset.z === 'out' ? zoomBy(1 / 1.5) : zoomReset(); return; }
    const sc = e.target.closest('[data-sc]'); if (sc) { const a = sc.dataset.sc; if (a === 'scatter') { lerpAll(1, true); } else if (a === 'gather') { lerpAll(0, true); } else { sel = null; $$('#sv .sd').forEach(x => x.classList.remove('on')); setVB([0, 0, SW, SH], 600); panelScene(); chips(); } const sl = $('#scSl'); if (sl) sl.value = Math.round(sceneE * 100); return; }
    const g = e.target.closest('[data-g]'); if (g) gAction(g.dataset.g);
  });
  $('#labTools').addEventListener('input', e => { if (e.target.id === 'scSl') lerpAll(e.target.value / 100, false); });
  $('#labTools').addEventListener('change', e => { if (e.target.id === 'autoZ') autoZoom = e.target.checked; if (e.target.id === 'scSl') $$('#sv .sd').forEach(x => x.classList.remove('drag')); });
  function gAction(a) { if (a === 'exit') { asmIntro(); } else if (a === 'restart' && G) { G.kind === 'sys' ? asmSys(G.level) : asmDev(G.id); } else if (a === 'hint' && G && !G.done) { G.kind === 'sys' ? asmHint() : asmDevHint(); } }
  $('#panel').addEventListener('click', e => {
    const s = e.target.closest('[data-step]'); if (s) { const L = navList(), i = L.findIndex(c => c.id === sel) + +s.dataset.step; if (L[i]) pick(L[i].id); return; }
    if (e.target.closest('[data-restart]')) quizStart(); if (e.target.closest('[data-tostudy]')) setMode('study');
    const a = e.target.closest('[data-asm]'); if (a) { const [k, v] = a.dataset.asm.split(':'); k === 'sys' ? asmSys(v) : asmDev(v); return; }
    const g = e.target.closest('[data-g]'); if (g) return gAction(g.dataset.g);
    const tg = e.target.closest('[data-tg]'); if (tg && G && G.kind === 'dev') { flashGhost(tg.dataset.tg); return; }
    const pqb = e.target.closest('[data-pq]'); if (pqb) return partsAnswer(+pqb.dataset.pq);
    if (e.target.closest('[data-pnext]')) { pq.i++; pq.i >= pq.list.length ? partsEnd() : partsDraw(); return; }
    if (e.target.closest('[data-prestart]')) partsStart();
  });
  wireViewer($('#panel'));
  document.addEventListener('keydown', e => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    if (e.key === 'Escape' && (mode === 'study' || mode === 'link')) zoomReset();
    if ((mode !== 'study' && mode !== 'scene') || !sel) return; const L = navList(), i = L.findIndex(c => c.id === sel);
    if (e.key === 'ArrowRight' && L[i + 1]) pick(L[i + 1].id); if (e.key === 'ArrowLeft' && L[i - 1]) pick(L[i - 1].id);
  });
  /* Фотоны сүйреп жылжыту және Ctrl+дөңгелек арқылы жақындату */
  (function () {
    const s = $('#stage'); let drag = null;
    s.addEventListener('pointerdown', e => { if (Z.z <= 1.01 || e.target.closest('.hotspot')) return; drag = { x: e.clientX, y: e.clientY, tx: Z.tx, ty: Z.ty }; s.setPointerCapture(e.pointerId); s.classList.add('panning'); });
    s.addEventListener('pointermove', e => { if (!drag) return; Z.tx = drag.tx + e.clientX - drag.x; Z.ty = drag.ty + e.clientY - drag.y; applyZoom(false); });
    const end = () => { drag = null; s.classList.remove('panning'); }; s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
    s.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey) || SVG_MODES.includes(mode)) return; e.preventDefault(); const r = s.getBoundingClientRect(); zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    window.addEventListener('resize', () => applyZoom(false));
  })();

  const q = new URLSearchParams(location.search);
  if (EXT.some(x => x.id === q.get('lab'))) { selectScene('unit'); showRJ(q.get('lab')); } else selectScene(q.get('lab') || 'unit', q.get('m'));
  reveal();
  if (q.get('d') && dev(q.get('d')) && mode === 'study') pick(q.get('d'));
})();
