(function () {
  const { $, $$, esc, toast, Auth, reveal } = Portal;
  const me = Auth.require(); if (!me) return;
  const isT = me.role === 'teacher';
  const S = window.PortalSync;
  const GR = 'portal_tgrades_v1', FB = 'portal_ratings_v2', MS = 'portal_msgs_v1';
  const q = new URLSearchParams(location.search);

  const T_CRIT = [['know', 'Теорияны меңгеру', 'fa-book-open'], ['prac', 'Практикалық жұмыс', 'fa-laptop-code'], ['act', 'Сабақтағы белсенділік', 'fa-hand'], ['indep', 'Дербестік', 'fa-person-walking'], ['cult', 'Цифрлық мәдениет және тәртіп', 'fa-shield-halved']];
  const T_TAGS = ['Тамаша жауап', 'Тапсырма толық орындалды', 'Белсенді қатысты', 'Қосымша материал қолданды', 'Қате көп', 'Кешікті', 'Тапсырма жоқ', 'Қайта тапсыру керек'];
  const T_STARS = ['', 'Өте нашар', 'Нашар', 'Орташа', 'Жақсы', 'Тамаша!'];
  const F_CRIT = [['clear', 'Түсініктілік', 'fa-lightbulb'], ['fun', 'Қызықтылық', 'fa-face-smile'], ['level', 'Қиындық деңгейі', 'fa-gauge-high'], ['useful', 'Практикалық пайдасы', 'fa-screwdriver-wrench'], ['quality', 'Материал сапасы', 'fa-gem']];
  const F_TAGS = ['Мысалдар көп', 'Қызықты өтті', 'Түсінікті', 'Тым күрделі', 'Көбірек практика керек', 'Бейне керек', 'Тым жылдам', 'Тапсырмалар ұнады'];
  const F_STARS = ['', 'Өте нашар', 'Нашар', 'Орташа', 'Жақсы', 'Тамаша!'];

  const mods = window.PORTAL_MODULES.map(m => window.getModule(m.id));
  const ACC = window.PORTAL_ACCOUNTS || { students: [], teachers: [] };
  const STU = (Portal.Auth.students ? Portal.Auth.students() : ACC.students) || [];
  const byId = Object.fromEntries(STU.map(s => [s.id, s]));
  const teacherName = (ACC.teachers && ACC.teachers[0] && ACC.teachers[0].name) || 'Оқытушы';
  const studentsOf = g => STU.filter(s => s.group === g);
  const groups = (window.PORTAL_GROUPS_INFO || []).map(g => g.id).filter(g => studentsOf(g).length);

  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const stamp = r => r.upd || r.ts || 0;
  const fmtD = ts => new Date(ts).toLocaleDateString('kk-KZ');
  const fmtDT = ts => new Date(ts).toLocaleString('kk-KZ', { dateStyle: 'short', timeStyle: 'short' });
  const level = sc => sc >= 90 ? ['Өте жақсы', 'g'] : sc >= 75 ? ['Жақсы', 'g'] : sc >= 50 ? ['Қанағаттанарлық', 'y'] : ['Қанағаттанғысыз', 'r'];
  const ini = n => (n || '?').trim().charAt(0).toUpperCase();
  const grades = () => S.list(GR), feedbacks = () => S.list(FB), msgs = () => S.list(MS);
  const trunc = (s, n) => s.length > n ? s.slice(0, n - 2) + '…' : s;
  const LIGHT = { g: ['🟢', 'Толық меңгерді'], y: ['🟡', 'Ішінара меңгерді'], r: ['🔴', 'Қайталау керек'] };

  /* ---------- Тақырып таңдау ---------- */
  const st = { m: q.get('m') || mods[0].id, s: +(q.get('s') ?? 0), t: +(q.get('t') ?? 0) };
  if (!mods.find(x => x.id === st.m)) st.m = mods[0].id;
  const modOf = () => mods.find(x => x.id === st.m);
  const topics = () => window.visibleTopics(modOf()).map(x => ({ s: x.i, t: x.j, title: x.t.title, sec: x.s.title }));
  const cur = () => { const m = modOf(), s = m.sections[st.s], t = s && s.topics[st.t]; return { m, s, t }; };
  const tkey = () => `${st.m}|${st.s}|${st.t}`;
  function fillSel() {
    $('#selM').innerHTML = mods.map(m => `<option value="${m.id}" ${m.id === st.m ? 'selected' : ''}>${esc(m.code + ' · ' + m.short)}</option>`).join('');
    const tp = topics(); if (!tp.find(x => x.s === st.s && x.t === st.t)) { st.s = tp[0].s; st.t = tp[0].t; }
    $('#selT').innerHTML = tp.map(x => `<option value="${x.s}-${x.t}" ${x.s === st.s && x.t === st.t ? 'selected' : ''}>${esc(trunc(x.title, 90))}</option>`).join('');
  }
  function head() {
    const { m, s, t } = cur();
    $('#ctx').innerHTML = `<b style="color:var(--text)">${esc(m.code)}</b> · ${esc(s.title)}<br>${esc(t.title)}`;
    $('#backMod').href = `module.html?m=${st.m}#t-${st.s}-${st.t}`;
  }

  /* ---------- Қайта қолданылатын баға формасы ---------- */
  function rateForm(o) {
    const s = { stars: 0, crit: {}, light: '', tags: new Set() };
    o.critEl.innerHTML = o.crit.map(([k, n, ic]) => `<div class="crit-row" data-k="${k}"><span><i class="fa-solid ${ic}"></i>${n}</span><div class="seg5">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-v="${v}">${v}</button>`).join('')}</div></div>`).join('');
    o.tagsEl.innerHTML = o.tags.map(t => `<button type="button" class="chip" data-tag="${esc(t)}">${esc(t)}</button>`).join('');
    const changed = () => o.onChange && o.onChange();
    const paintStars = (n, hover) => { $$('button', o.starsEl).forEach(b => b.classList.toggle('on', +b.dataset.v <= (hover || n))); o.starTxt.textContent = (hover || n) ? o.starNames[hover || n] : 'Жұлдызды таңдаңыз'; };
    const paintAll = () => {
      paintStars(s.stars);
      $$('.crit-row', o.critEl).forEach(r => { const v = s.crit[r.dataset.k] || 0; $$('button', r).forEach(b => b.classList.toggle('on', +b.dataset.v <= v)); });
      $$('button', o.lightsEl).forEach(b => b.classList.toggle('on', b.dataset.v === s.light));
      $$('[data-tag]', o.tagsEl).forEach(b => b.classList.toggle('on', s.tags.has(b.dataset.tag)));
      if (o.cntEl) o.cntEl.textContent = o.cmEl.value.length + ' / ' + o.cmEl.maxLength;
    };
    o.starsEl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; s.stars = +b.dataset.v; paintStars(s.stars); b.classList.add('pop'); setTimeout(() => b.classList.remove('pop'), 400); changed(); });
    o.starsEl.addEventListener('mouseover', e => { const b = e.target.closest('button'); if (b) paintStars(s.stars, +b.dataset.v); });
    o.starsEl.addEventListener('mouseleave', () => paintStars(s.stars));
    o.critEl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const row = b.closest('.crit-row'); s.crit[row.dataset.k] = +b.dataset.v; paintAll(); changed(); });
    o.lightsEl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; s.light = b.dataset.v; paintAll(); changed(); });
    o.tagsEl.addEventListener('click', e => { const b = e.target.closest('[data-tag]'); if (!b) return; const t = b.dataset.tag; s.tags.has(t) ? s.tags.delete(t) : s.tags.add(t); paintAll(); });
    o.cmEl.addEventListener('input', paintAll);
    return {
      s,
      get: () => ({ stars: s.stars, crit: { ...s.crit }, light: s.light, tags: [...s.tags], comment: o.cmEl.value.trim() }),
      set: (d = {}) => { s.stars = d.stars || 0; s.crit = { ...(d.crit || {}) }; s.light = d.light || ''; s.tags = new Set(d.tags || []); o.cmEl.value = d.comment || ''; paintAll(); }
    };
  }

  /* =====================================================
     ОҚЫТУШЫ: топ → білім алушы → сабақ бойынша бағалау
     ===================================================== */
  let sel = null, scoreManual = false, GF = null;
  const gid = sid => `g_${sid}_${st.m}_${st.s}_${st.t}`;
  const gradeOf = sid => grades().find(g => g.uid === gid(sid));

  function autoScore() {
    const f = GF.s, arr = Object.values(f.crit); if (f.stars) arr.push(f.stars);
    return arr.length ? Math.round(avg(arr) * 20) : null;
  }
  function paintLevel() {
    const v = $('#gScore').value, el = $('#gLevel');
    if (v === '' || isNaN(+v)) { el.className = 'pill'; el.textContent = '—'; return; }
    const [t, c] = level(+v); el.className = 'pill ' + c; el.textContent = t;
  }
  function initGrade() {
    GF = rateForm({
      starsEl: $('#gStars'), starTxt: $('#gStarTxt'), starNames: T_STARS, critEl: $('#gCrit'), lightsEl: $('#gLights'), tagsEl: $('#gTags'), cmEl: $('#gCm'), cntEl: $('#gCnt'),
      crit: T_CRIT, tags: T_TAGS,
      onChange: () => { if (!scoreManual) { const a = autoScore(); if (a != null) $('#gScore').value = a; } paintLevel(); }
    });
    $('#gScore').addEventListener('input', () => { scoreManual = true; paintLevel(); });
    $('#gGroup').innerHTML = groups.map(g => `<option value="${esc(g)}">${esc(g)} · ${studentsOf(g).length} білім алушы</option>`).join('');
    $('#gGroup').onchange = () => { sel = null; renderPeople(); loadForm(); };
    $('#gQ').oninput = renderPeople;
    $('#gList').onclick = e => { const b = e.target.closest('[data-id]'); if (!b) return; sel = byId[b.dataset.id]; renderPeople(); loadForm(); if (innerWidth < 900) $('#gWho').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    $('#gFormEl').addEventListener('submit', e => { e.preventDefault(); saveGrade(false); });
    $('#gNext').onclick = () => saveGrade(true);
    $('#gDel').onclick = () => { const g = sel && gradeOf(sel.id); if (g && confirm('Бұл бағаны жою керек пе?')) { S.remove(GR, g.uid); toast('Баға жойылды', 'ok'); renderPeople(); loadForm(); } };
    $('#gMsgBtn').onclick = () => { if (sel) openChat(sel.id); };
  }
  function renderPeople() {
    const grp = $('#gGroup').value, all = studentsOf(grp), qq = $('#gQ').value.trim().toLowerCase();
    const gs = grades(), un = S.unread(me).bySid || {};
    const done = all.filter(s => gs.some(g => g.uid === gid(s.id))).length;
    $('#gProg').innerHTML = `<div class="gr-prog-t"><span>Осы тақырып бағаланды</span><b>${done} / ${all.length}</b></div><div class="progress"><i style="width:${all.length ? done / all.length * 100 : 0}%"></i></div>`;
    $('#gList').innerHTML = all.filter(s => !qq || s.name.toLowerCase().includes(qq)).map(s => {
      const g = gs.find(x => x.uid === gid(s.id));
      return `<button type="button" class="gr-stu ${sel && sel.id === s.id ? 'on' : ''}" data-id="${s.id}"><span class="av">${esc(ini(s.name))}</span><span class="nm">${esc(s.name)}</span>${un[s.id] ? '<i class="dot" title="Жаңа хабарлама"></i>' : ''}${g ? `<span class="pill ${level(g.score)[1]}">${g.score}</span>` : '<span class="gr-none">—</span>'}</button>`;
    }).join('') || '<div class="empty" style="padding:20px"><i class="fa-regular fa-folder-open"></i>Білім алушы табылмады.</div>';
  }
  function loadForm() {
    const has = !!sel;
    $('#gEmpty').classList.toggle('hidden', has); $('#gFormEl').classList.toggle('hidden', !has);
    $('#gMsg').textContent = '';
    if (!has) { $('#gWho').innerHTML = ''; return; }
    const g = gradeOf(sel.id), { t } = cur();
    $('#gWho').innerHTML = `<span class="av lg">${esc(ini(sel.name))}</span><div><b>${esc(sel.name)}</b><small>${esc(sel.group)} · ${esc(trunc(t.title, 70))}</small></div><span class="pill ${g ? 'g' : ''}">${g ? 'Бағаланған · өзгерту' : 'Әлі бағаланбаған'}</span>`;
    scoreManual = !!g;
    GF.set(g || {}); $('#gScore').value = g ? g.score : ''; paintLevel();
    $('#gDel').classList.toggle('hidden', !g);
  }
  function saveGrade(next) {
    if (!sel) return;
    const d = GF.get(), raw = $('#gScore').value, msg = t => $('#gMsg').textContent = t;
    let score = raw === '' ? autoScore() : Math.round(+raw);
    if (score == null || isNaN(score)) return msg('Жұлдыз, критерийлер немесе балл қойыңыз.');
    if (score < 0 || score > 100) return msg('Балл 0 мен 100 аралығында болуы керек.');
    const { t } = cur(), uid = gid(sel.id), old = grades().find(x => x.uid === uid);
    S.upsert(GR, { uid, sid: sel.id, sname: sel.name, group: sel.group, m: st.m, s: st.s, t: st.t, topic: t.title, mcode: modOf().code, ...d, stars: d.stars || Math.max(1, Math.round(score / 20)), score, by: me.fullname, ts: old ? old.ts : Date.now() });
    toast(`${sel.name}: ${score} балл сақталды`, 'ok'); burstOn($('#gWho'));
    if (next) {
      const list = studentsOf($('#gGroup').value), i = list.findIndex(x => x.id === sel.id);
      sel = list[i + 1] || sel;
    }
    renderPeople(); loadForm(); refreshBadges();
    if (next) { const on = $('#gList .on'); if (on) on.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
  function burstOn(box) {
    for (let i = 0; i < 16; i++) { const s = document.createElement('i'); s.className = 'conf'; s.textContent = ['★', '✦', '●'][i % 3]; s.style.cssText = `left:${40 + Math.random() * 20}%;--dx:${(Math.random() - .5) * 300}px;--dy:${-40 - Math.random() * 120}px;color:${['#facc15', '#22d3ee', '#f472b6', '#34d399', '#a78bfa'][i % 5]}`; box.appendChild(s); setTimeout(() => s.remove(), 1500); }
  }

  /* ---------- Оқытушы: бағалар тізімі ---------- */
  function initJournal() {
    $('#jGroup').innerHTML = '<option value="">Барлық топ</option>' + groups.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
    $('#jMod').innerHTML = '<option value="">Барлық пән</option>' + mods.map(m => `<option value="${m.id}">${esc(m.code + ' · ' + m.short)}</option>`).join('');
    ['jGroup', 'jMod'].forEach(i => $('#' + i).onchange = renderJournal); $('#jQ').oninput = renderJournal;
    $('#jTable').onclick = e => {
      const ed = e.target.closest('[data-edit]'), dl = e.target.closest('[data-del]');
      if (ed) { const g = grades().find(x => x.uid === ed.dataset.edit); if (!g) return; st.m = g.m; st.s = g.s; st.t = g.t; fillSel(); head(); $('#gGroup').value = g.group; sel = byId[g.sid]; show('grade'); renderPeople(); loadForm(); }
      if (dl && confirm('Бұл бағаны жою керек пе?')) { S.remove(GR, dl.dataset.del); renderJournal(); renderPeople(); }
    };
    $('#jCsv').onclick = () => {
      const rows = jRows(), head = ['Күні', 'Топ', 'Білім алушы', 'Пән', 'Тақырып', 'Балл', 'Жұлдыз', ...T_CRIT.map(c => c[1]), 'Деңгей', 'Белгілер', 'Пікір'];
      csv('baga-oqushylar.csv', [head, ...rows.map(g => [fmtDT(stamp(g)), g.group, g.sname, g.mcode, g.topic, g.score, g.stars, ...T_CRIT.map(([k]) => g.crit && g.crit[k] || ''), g.light ? LIGHT[g.light][1] : '', (g.tags || []).join(', '), g.comment || ''])]);
    };
  }
  function jRows() {
    const g = $('#jGroup').value, m = $('#jMod').value, qq = $('#jQ').value.trim().toLowerCase();
    return grades().filter(x => (!g || x.group === g) && (!m || x.m === m) && (!qq || (x.sname + ' ' + x.topic).toLowerCase().includes(qq))).sort((a, b) => stamp(b) - stamp(a));
  }
  function renderJournal() {
    const rows = jRows(), sc = rows.map(r => r.score);
    $('#jKpi').innerHTML = [['Қойылған баға', rows.length, 'fa-clipboard-check'], ['Орташа балл', rows.length ? avg(sc).toFixed(1) : '—', 'fa-chart-simple'], ['Білім алушы', new Set(rows.map(r => r.sid)).size, 'fa-user-graduate'], ['Қайталау керек', rows.filter(r => r.light === 'r' || r.score < 50).length, 'fa-triangle-exclamation']].map(([l, v, ic]) => `<div class="br-kpi"><i class="fa-solid ${ic}"></i><b>${v}</b><span>${l}</span></div>`).join('');
    $('#jTable').innerHTML = rows.length ? `<div class="table-wrap" style="max-height:480px;overflow:auto"><table class="tbl" style="min-width:560px"><thead><tr><th>Білім алушы</th><th>Тақырып</th><th>Балл</th><th></th></tr></thead><tbody>${rows.map(g => `<tr><td><b>${esc(g.sname)}</b><br><small style="color:var(--faint)">${esc(g.group)} · ${fmtD(stamp(g))}</small></td><td>${esc(trunc(g.topic, 60))}<br><small style="color:var(--faint)">${esc(g.mcode)}${g.comment ? ' · ' + esc(trunc(g.comment, 50)) : ''}</small></td><td><span class="pill ${level(g.score)[1]}">${g.score}</span></td><td style="white-space:nowrap"><button class="btn ghost sm" data-edit="${g.uid}" title="Өзгерту"><i class="fa-solid fa-pen"></i></button> <button class="btn ghost sm" data-del="${g.uid}" title="Жою"><i class="fa-solid fa-trash"></i></button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><i class="fa-regular fa-folder-open"></i>Әзірге баға жоқ. «Бағалау» бөлімінде бастаңыз.</div>';
    const by = {}; rows.forEach(r => (by[r.sid] = by[r.sid] || []).push(r));
    const rk = Object.entries(by).map(([sid, rs]) => ({ n: (byId[sid] || {}).name || rs[0].sname, g: rs[0].group, c: rs.length, a: avg(rs.map(r => r.score)) })).sort((a, b) => b.a - a.a);
    $('#jRank').innerHTML = rk.length ? `<div class="gr-rank">${rk.map((r, i) => `<div><span class="rk">${i + 1}</span><span class="nm">${esc(r.n)}<small>${esc(r.g)} · ${r.c} баға</small></span><span class="pill ${level(r.a)[1]}">${r.a.toFixed(1)}</span></div>`).join('')}</div>` : '<p style="margin:0;font-size:.88rem">Деректер жоқ.</p>';
  }
  function csv(name, rows) {
    const text = '﻿' + rows.map(r => r.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(';')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
  }

  /* =====================================================
     Тақырып бойынша кері байланыс (білім алушы жібереді, оқытушы көреді)
     ===================================================== */
  let FF = null, chart = null;
  const fbOf = () => feedbacks().filter(r => `${r.m}|${r.s}|${r.t}` === tkey());
  function initFeedback() {
    if (!isT) {
      FF = rateForm({ starsEl: $('#stars'), starTxt: $('#starTxt'), starNames: F_STARS, critEl: $('#crit'), lightsEl: $('#lights'), tagsEl: $('#tags'), cmEl: $('#cm'), cntEl: $('#cnt'), crit: F_CRIT, tags: F_TAGS });
      $('#form').addEventListener('submit', e => {
        e.preventDefault(); const d = FF.get(), msg = t => $('#msg').textContent = t;
        if (!d.stars) return msg('Алдымен жалпы бағаны (жұлдыз) таңдаңыз.');
        const day = new Date().toISOString().slice(0, 10), uid = `f_${me.id}_${st.m}_${st.s}_${st.t}_${day}`;
        if (feedbacks().some(r => r.uid === uid)) return msg('Бүгін бұл тақырыпқа кері байланыс жібергенсіз. Ертең қайта жаза аласыз.');
        const { t } = cur(), anon = $('#anon').checked;
        S.upsert(FB, { uid, id: me.id, m: st.m, s: st.s, t: st.t, topic: t.title, ...d, name: anon ? '' : me.fullname, anon, role: 'student', group: me.group || '', ts: Date.now(), day });
        if (window.GameCore) GameCore.award(5, 'кері байланыс үшін');
        $('#thanksTxt').textContent = `Сіз «${trunc(t.title, 70)}» тақырыбына ${d.stars} ★ бердіңіз. Оқытушы пікіріңізді көреді. Бұл тақырыпты бағалағандар: ${fbOf().length}.`;
        $('#form').classList.add('hidden'); $('#thanks').classList.remove('hidden'); burstOn($('#thanks')); FF.set({}); $('#anon').checked = false; msg(''); dash();
      });
      $('#again').onclick = () => { $('#thanks').classList.add('hidden'); $('#form').classList.remove('hidden'); };
    } else {
      $('#formCard').classList.add('hidden'); $('.rate-layout').classList.add('teach');
    }
    $('#comments').onclick = e => { const b = e.target.closest('[data-reply]'); if (b) openChat(b.dataset.reply, true); };
    $('#csv').onclick = () => {
      const head = ['Күні', 'Пән', 'Тақырып', 'Баға', ...F_CRIT.map(c => c[1]), 'Түсіну', 'Белгілер', 'Пікір', 'Аты'];
      csv('kери-байланыс.csv', [head, ...feedbacks().map(r => [fmtDT(r.ts), r.m, r.topic, r.stars, ...F_CRIT.map(([k]) => r.crit && r.crit[k] || ''), r.light, (r.tags || []).join(', '), r.comment, r.anon ? '' : r.name])]);
    };
  }
  function dash() {
    const rs = fbOf(), n = rs.length, a = avg(rs.map(r => r.stars));
    const dist = [5, 4, 3, 2, 1].map(v => rs.filter(r => r.stars === v).length);
    $('#sumCard').innerHTML = `<div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap"><div class="big-avg"><b>${n ? a.toFixed(1) : '—'}</b><div class="stars-ro">${[1, 2, 3, 4, 5].map(v => `<i class="${v <= Math.round(a) ? 'on' : ''}">★</i>`).join('')}</div><small>${n} баға</small></div>
      <div style="flex:1;min-width:180px">${[5, 4, 3, 2, 1].map((v, i) => `<div class="dist"><span>${v}★</span><div class="progress"><i style="width:${n ? dist[i] / n * 100 : 0}%"></i></div><b>${dist[i]}</b></div>`).join('')}</div></div>
      <div class="g-summary" style="margin-top:14px">${['g', 'y', 'r'].map(k => `<span class="pill ${k}">${LIGHT[k][0]} ${rs.filter(r => r.light === k).length}</span>`).join('')}${(() => { const c = {}; rs.forEach(r => (r.tags || []).forEach(t => c[t] = (c[t] || 0) + 1)); return Object.entries(c).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([t, v]) => `<span class="pill">${esc(t)} · ${v}</span>`).join(''); })()}</div>`;
    const vals = F_CRIT.map(([k]) => +avg(rs.map(r => r.crit && r.crit[k]).filter(Boolean)).toFixed(2));
    if (window.Chart) {
      const data = { labels: F_CRIT.map(c => c[1]), datasets: [{ data: vals, backgroundColor: 'rgba(124,92,255,.28)', borderColor: '#22d3ee', pointBackgroundColor: '#7c5cff', borderWidth: 2 }] };
      if (chart) { chart.data = data; chart.update(); } else chart = new Chart($('#radar'), { type: 'radar', data, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { r: { min: 0, max: 5, ticks: { stepSize: 1, color: '#9aa4c4', backdropColor: 'transparent' }, grid: { color: 'rgba(150,160,200,.2)' }, angleLines: { color: 'rgba(150,160,200,.2)' }, pointLabels: { color: '#c6cdea', font: { size: 11 } } } } } });
    } else $('#radar').parentElement.innerHTML = '<p style="font-size:.85rem">Диаграмма кітапханасы жүктелмеді.</p>';
    $('#comments').innerHTML = rs.filter(r => r.comment).sort((x, y) => y.ts - x.ts).slice(0, 10).map(r => {
      const who = r.anon || !r.name ? 'Аноним' : esc(r.name);
      return `<div><span><b>${who}</b> · ${'★'.repeat(r.stars)}<br>${esc(r.comment)}${isT && !r.anon && byId[r.id] ? `<br><button type="button" class="link-btn" data-reply="${r.id}"><i class="fa-solid fa-reply"></i> Жауап беру</button>` : ''}</span><small>${fmtD(r.ts)}</small></div>`;
    }).join('') || '<p style="margin:0;font-size:.88rem">Әзірге пікір жоқ.</p>';
    ranking();
  }
  function ranking() {
    if (!isT) return; $('#allCard').classList.remove('hidden');
    const by = {}; feedbacks().forEach(r => { const k = `${r.m}|${r.s}|${r.t}`; (by[k] = by[k] || []).push(r); });
    const rows = Object.entries(by).map(([k, rs]) => { const [m, s, t] = k.split('|'); const mm = mods.find(x => x.id === m); return { m: mm ? mm.short : m, topic: rs[0].topic, n: rs.length, a: avg(rs.map(r => r.stars)), red: rs.filter(r => r.light === 'r').length, href: `bagalau.html?m=${m}&s=${s}&t=${t}&tab=fb` }; }).sort((x, y) => x.a - y.a);
    $('#rank').innerHTML = rows.length ? `<div class="table-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>Тақырып</th><th>Баға</th><th>Саны</th><th>🔴</th></tr></thead><tbody>${rows.map(r => `<tr><td><a href="${r.href}">${esc(trunc(r.topic, 60))}</a><br><small style="color:var(--faint)">${esc(r.m)}</small></td><td><span class="pill ${r.a >= 4 ? 'g' : r.a >= 3 ? 'y' : 'r'}">${r.a.toFixed(1)}</span></td><td>${r.n}</td><td>${r.red}</td></tr>`).join('')}</tbody></table></div><p style="font-size:.78rem;color:var(--faint);margin:8px 0 0">Ең төмен бағалар жоғарыда — сол тақырыпты қайта түсіндіру қажет болуы мүмкін.</p>` : '<p style="margin:0;font-size:.88rem">Әзірге кері байланыс жоқ.</p>';
  }

  /* =====================================================
     БІЛІМ АЛУШЫ: менің бағаларым
     ===================================================== */
  let mChart = null;
  function initMine() {
    $('#mMod').innerHTML = '<option value="">Барлық пән</option>' + mods.map(m => `<option value="${m.id}">${esc(m.code + ' · ' + m.short)}</option>`).join('');
    $('#mMod').onchange = renderMine;
    $('#mList').onclick = e => {
      const a = e.target.closest('[data-ask]'), f = e.target.closest('[data-fb]');
      const g = grades().find(x => x.uid === (a || f || {}).dataset?.[a ? 'ask' : 'fb']); if (!g) return;
      st.m = g.m; st.s = g.s; st.t = g.t; fillSel(); head(); onTopic();
      if (a) { $('#cRef').checked = true; show('msg'); } else show('fb');
    };
  }
  const myGrades = () => grades().filter(g => g.sid === me.id).sort((a, b) => stamp(b) - stamp(a));
  function renderMine() {
    const all = myGrades(), mod = $('#mMod').value, rows = all.filter(g => !mod || g.m === mod), sn = S.seenOf(me);
    const isNew = g => !(sn.g[g.uid] >= stamp(g));
    $('#mKpi').innerHTML = [['Орташа балл', all.length ? avg(all.map(g => g.score)).toFixed(1) : '—', 'fa-chart-simple'], ['Қойылған баға', all.length, 'fa-clipboard-check'], ['Жаңа баға', all.filter(isNew).length, 'fa-bell'], ['Соңғы баға', all.length ? all[0].score : '—', 'fa-star']].map(([l, v, ic]) => `<div class="br-kpi"><i class="fa-solid ${ic}"></i><b>${v}</b><span>${l}</span></div>`).join('');
    $('#mList').innerHTML = rows.length ? rows.map(g => {
      const [lv, lc] = level(g.score);
      return `<article class="br-gcard ${isNew(g) ? 'new' : ''}"><div class="br-score ${lc}"><b>${g.score}</b><small>${lv}</small></div><div class="br-gbody">
        <div class="br-gtop"><b>${esc(g.topic)}</b><span>${esc(g.mcode || '')} · ${fmtD(stamp(g))}${g.by ? ' · ' + esc(g.by.split(' ').slice(0, 2).join(' ')) : ''}${isNew(g) ? ' <i class="br-new">Жаңа</i>' : ''}</span></div>
        <div class="stars-ro">${[1, 2, 3, 4, 5].map(v => `<i class="${v <= g.stars ? 'on' : ''}">★</i>`).join('')}</div>
        <div class="br-cb">${T_CRIT.filter(([k]) => g.crit && g.crit[k]).map(([k, n]) => `<div><span>${n}</span><div class="progress"><i style="width:${g.crit[k] * 20}%"></i></div><b>${g.crit[k]}</b></div>`).join('')}</div>
        <div class="g-summary">${g.light ? `<span class="pill ${g.light}">${LIGHT[g.light][0]} ${LIGHT[g.light][1]}</span>` : ''}${(g.tags || []).map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div>
        ${g.comment ? `<blockquote class="br-quote"><i class="fa-solid fa-quote-left"></i> ${esc(g.comment)}</blockquote>` : ''}
        <div class="gr-actions" style="margin-top:10px"><button class="btn ghost sm" data-fb="${g.uid}"><i class="fa-solid fa-pen-to-square"></i> Тақырыпқа кері байланыс</button><button class="btn ghost sm" data-ask="${g.uid}"><i class="fa-solid fa-envelope"></i> Оқытушыға жазу</button></div>
      </div></article>`;
    }).join('') : `<div class="card empty"><i class="fa-regular fa-star"></i>${all.length ? 'Бұл пән бойынша баға жоқ.' : 'Әзірге оқытушы баға қойған жоқ. Баға қойылғанда осы жерде және мәзірдегі белгіде көрінеді.'}${S.status().mode === 'local' ? '<br><label class="btn ghost sm" style="margin-top:14px;cursor:pointer"><i class="fa-solid fa-upload"></i> Оқытушы берген файлды жүктеу<input type="file" id="mImport" accept="application/json,.json" hidden></label>' : ''}</div>`;
    const imp = $('#mImport'); if (imp) imp.onchange = importFile;
    const pts = all.slice().reverse();
    if (window.Chart) {
      const data = { labels: pts.map(g => fmtD(stamp(g))), datasets: [{ data: pts.map(g => g.score), borderColor: '#22d3ee', backgroundColor: 'rgba(34,211,238,.15)', fill: true, tension: .35, pointBackgroundColor: '#7c5cff' }] };
      if (mChart) { mChart.data = data; mChart.update(); } else mChart = new Chart($('#mChart'), { type: 'line', data, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { min: 0, max: 100, ticks: { color: '#9aa4c4' }, grid: { color: 'rgba(150,160,200,.15)' } }, x: { ticks: { color: '#9aa4c4', maxTicksLimit: 6 }, grid: { display: false } } } } });
    }
    $('#mChartNote').textContent = pts.length < 2 ? 'Динамика екі және одан көп баға болғанда көрінеді.' : '';
  }
  function markSeenNow() {
    if (isT) return; myGrades().forEach(g => S.markSeen(me, 'g', g.uid, stamp(g))); refreshBadges();
  }

  /* =====================================================
     Хабарламалар
     ===================================================== */
  let chatSid = q.get('sid') || null;
  function lastBySid() { const l = {}; msgs().forEach(x => { if (!l[x.sid] || x.ts > l[x.sid].ts) l[x.sid] = x; }); return l; }
  function initChat() {
    if (isT) {
      $('#mGroup').innerHTML = '<option value="__all">Хабарласқандар</option>' + groups.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
      $('#mGroup').onchange = renderThreads; $('#mQ').oninput = renderThreads;
      $('#mThreads').onclick = e => { const b = e.target.closest('[data-id]'); if (b) { chatSid = b.dataset.id; renderChat(); } };
      /* Барлық хаттарды тазалау (жад босайды) */
      $('#mThreads').insertAdjacentHTML('afterend', '<button type="button" class="btn ghost sm" id="mClearAll" style="margin-top:10px;width:100%"><i class="fa-solid fa-eraser"></i> Барлық хаттарды тазалау</button>');
      $('#mClearAll').onclick = () => { const ids = msgs().map(x => x.uid); if (!ids.length) return toast('Хат жоқ', 'fa-circle-info'); if (confirm(`Барлық білім алушылармен ${ids.length} хатты өшіресіз бе? Қайтару мүмкін емес.`)) { S.removeMany(MS, ids); toast('Хаттар тазаланды', 'fa-eraser'); renderChat(); } };
    } else { $('#mPeople').classList.add('hidden'); $('#chat').classList.add('solo'); chatSid = me.id; }
    $('#cSend').onclick = send;
    /* Жеке хатты өшіру: оқытушы — кез келгенін, білім алушы — өзінікін; оқытушы — бүкіл хат алмасуды */
    $('#cList').addEventListener('click', e => { const b = e.target.closest('[data-mdel]'); if (!b) return; if (confirm('Бұл хатты өшіресіз бе?')) { S.remove(MS, b.dataset.mdel); renderChat(); } });
    $('#cWho').addEventListener('click', e => { if (!e.target.closest('[data-mclr]')) return; const ids = msgs().filter(x => x.sid === chatSid).map(x => x.uid); if (!ids.length) return toast('Хат жоқ', 'fa-circle-info'); if (confirm(`Осы білім алушымен ${ids.length} хатты өшіресіз бе? Қайтару мүмкін емес.`)) { S.removeMany(MS, ids); toast('Хат алмасу тазаланды', 'fa-eraser'); renderChat(); } });
    $('#cText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  }
  function renderThreads() {
    const g = $('#mGroup').value, qq = $('#mQ').value.trim().toLowerCase(), last = lastBySid(), sn = S.seenOf(me);
    let people = g === '__all' ? STU.filter(s => last[s.id]) : studentsOf(g);
    people = people.filter(s => !qq || s.name.toLowerCase().includes(qq)).sort((a, b) => ((last[b.id] || {}).ts || 0) - ((last[a.id] || {}).ts || 0) || a.name.localeCompare(b.name));
    const unr = sid => msgs().filter(x => x.sid === sid && x.from === 'student' && x.ts > (sn.m[sid] || 0)).length;
    $('#mThreads').innerHTML = people.map(s => { const l = last[s.id], n = unr(s.id); return `<button type="button" class="gr-stu ${chatSid === s.id ? 'on' : ''}" data-id="${s.id}"><span class="av">${esc(ini(s.name))}</span><span class="nm">${esc(s.name)}<small>${l ? esc(trunc((l.from === 'teacher' ? 'Сіз: ' : '') + l.text, 38)) : 'Хабарлама жоқ'}</small></span>${n ? `<span class="nb inl">${n}</span>` : ''}</button>`; }).join('') || '<div class="empty" style="padding:20px"><i class="fa-regular fa-envelope"></i>Әзірге хабарлама жоқ. Топты таңдап, білім алушыға жазыңыз.</div>';
  }
  function renderChat() {
    const sid = chatSid, stu = byId[sid];
    if (isT) renderThreads();
    $('#cRefTxt').textContent = 'Ағымдағы тақырыпқа қатысты: ' + trunc(cur().t.title, 40);
    if (!stu) { $('#cWho').innerHTML = ''; $('#cList').innerHTML = '<div class="empty"><i class="fa-regular fa-comments"></i>Сол жақтан білім алушыны таңдаңыз.</div>'; $('.br-compose').classList.add('hidden'); return; }
    $('.br-compose').classList.remove('hidden');
    $('#cWho').innerHTML = isT ? `<span class="av lg">${esc(ini(stu.name))}</span><div style="flex:1"><b>${esc(stu.name)}</b><small>${esc(stu.group)}</small></div><button type="button" class="btn ghost sm" data-mclr title="Осы білім алушымен барлық хатты өшіру"><i class="fa-solid fa-eraser"></i> Тазалау</button>` : `<span class="av lg">${esc(ini(teacherName))}</span><div><b>${esc(teacherName)}</b><small>Информатика оқытушысы</small></div>`;
    const list = msgs().filter(x => x.sid === sid).sort((a, b) => a.ts - b.ts), mineFrom = isT ? 'teacher' : 'student';
    $('#cList').innerHTML = list.length ? list.map(x => `<div class="br-b ${x.from === mineFrom ? 'me' : 'them'}">${x.ref ? `<a class="br-ref" href="bagalau.html?m=${x.ref.m}&s=${x.ref.s}&t=${x.ref.t}${isT ? '&tab=grade' : ''}"><i class="fa-solid fa-book-open"></i> ${esc(trunc(x.ref.title, 50))}</a>` : ''}<p>${esc(x.text).replace(/\n/g, '<br>')}</p><small>${fmtDT(x.ts)}${isT || x.from === mineFrom ? ` <button type="button" class="br-del" data-mdel="${esc(x.uid)}" title="Хатты өшіру" aria-label="Хатты өшіру"><i class="fa-solid fa-trash"></i></button>` : ''}</small></div>`).join('') : '<div class="empty"><i class="fa-regular fa-comments"></i>Әңгіме әлі басталған жоқ. Бірінші хабарламаны жазыңыз.</div>';
    const box = $('#cList'); box.scrollTop = box.scrollHeight;
    const lastTs = list.length ? list[list.length - 1].ts : 0;
    if (lastTs && active === 'msg') { S.markSeen(me, 'm', sid, lastTs); refreshBadges(); if (isT) renderThreads(); }
  }
  function send() {
    const text = $('#cText').value.trim(); if (!text || !chatSid || !byId[chatSid]) return;
    const stu = byId[chatSid], ref = $('#cRef').checked ? { m: st.m, s: st.s, t: st.t, title: cur().t.title } : null;
    S.upsert(MS, { uid: 'm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), sid: stu.id, sname: stu.name, group: stu.group, from: isT ? 'teacher' : 'student', by: me.fullname, text, ref, ts: Date.now() });
    $('#cText').value = ''; $('#cRef').checked = false; renderChat();
  }
  function openChat(sid, fromFeedback) {
    chatSid = sid; if (isT && byId[sid]) { const g = $('#mGroup'); g.value = byId[sid].group; }
    if (fromFeedback) $('#cRef').checked = true;
    show('msg');
  }

  /* =====================================================
     Байланыс режимі (оқытушы)
     ===================================================== */
  function initLink() {
    const fresh = () => {
      const s = S.status(), local = (() => { try { return JSON.parse(localStorage.getItem('portal_sync_url') || '""'); } catch (e) { return ''; } })();
      $('#lUrl').value = local || (window.PORTAL_SYNC && window.PORTAL_SYNC.url) || '';
      $('#lState').innerHTML = s.mode === 'online' ? `<div class="br-state ok"><i class="fa-solid fa-cloud"></i><div><b>Онлайн режим қосулы</b><small>${s.ok === false ? 'Байланыс қатесі: ' + esc(s.err) : s.last ? 'Соңғы синхрондау: ' + fmtDT(s.last) : 'Синхрондау күтілуде…'}</small></div></div>` : '<div class="br-state"><i class="fa-solid fa-hard-drive"></i><div><b>Жергілікті режим</b><small>Деректер тек осы құрылғыда. Білім алушы бағаны өз құрылғысында көру үшін онлайн режим қажет.</small></div></div>';
    };
    fresh();
    const msg = (t, ok) => { const m = $('#lMsg'); m.textContent = t; m.className = 'msg ' + (ok ? 'ok' : 'err'); };
    $('#lTest').onclick = async () => {
      const u = $('#lUrl').value.trim(); msg('Тексерілуде…', true);
      const r = await S.test(u); msg(r.msg, r.ok);
      if (r.ok) { try { localStorage.setItem('portal_sync_url', JSON.stringify(u)); } catch (e) { } S.start(); await S.sync(); fresh(); modeBar(); }
    };
    $('#lSync').onclick = async () => { if (!S.url()) return msg('Алдымен URL енгізіп, «Тексеру» батырмасын басыңыз.', false); msg('Синхрондалуда…', true); await S.sync(); fresh(); const s = S.status(); msg(s.ok ? 'Синхрондау аяқталды.' : 'Қате: ' + s.err, s.ok); };
    $('#lClear').onclick = () => { try { localStorage.removeItem('portal_sync_url'); } catch (e) { } fresh(); modeBar(); msg('Осы құрылғыдағы URL өшірілді.', true); };
    $('#lExport').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S.exportAll())], { type: 'application/json' })); a.download = 'portal-baga-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); URL.revokeObjectURL(a.href); };
    $('#lImport').onchange = importFile;
  }
  function importFile(e) {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { const n = S.importAll(JSON.parse(r.result)); toast(n < 0 ? 'Файл форматы дұрыс емес' : `Жүктелді: ${n} жазба`, n < 0 ? 'err' : 'ok'); renderAll(); } catch (er) { toast('Файлды оқу мүмкін болмады', 'err'); } };
    r.readAsText(f); e.target.value = '';
  }

  /* =====================================================
     Беттер, белгілер, режим жолағы
     ===================================================== */
  const TABS = isT
    ? [['grade', 'fa-user-pen', 'Бағалау'], ['journal', 'fa-table-list', 'Бағалар тізімі'], ['fb', 'fa-comments', 'Кері байланыс'], ['msg', 'fa-envelope', 'Хабарламалар'], ['link', 'fa-link', 'Байланыс режимі']]
    : [['mine', 'fa-star', 'Менің бағаларым'], ['fb', 'fa-pen-to-square', 'Тақырыпқа кері байланыс'], ['msg', 'fa-envelope', 'Оқытушыға жазу']];
  let active = '';
  function show(tab) {
    if (!TABS.find(t => t[0] === tab)) tab = TABS[0][0];
    active = tab;
    $$('.br-pane').forEach(p => p.classList.toggle('hidden', p.id !== 'p-' + tab));
    $$('#tabs .tab').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    $('#topicBar').classList.toggle('hidden', !['grade', 'fb'].includes(tab));
    try { history.replaceState(null, '', '#' + tab); } catch (e) { }
    renderTab(tab);
  }
  function renderTab(tab) {
    if (tab === 'grade') { renderPeople(); loadForm(); }
    if (tab === 'journal') renderJournal();
    if (tab === 'fb') dash();
    if (tab === 'mine') { renderMine(); setTimeout(() => { if (active === 'mine') { markSeenNow(); renderMine(); } }, 2500); }
    if (tab === 'msg') renderChat();
    if (tab === 'link') initLinkState();
  }
  const initLinkState = () => { };
  function refreshBadges() {
    const u = S.unread(me), set = (id, n) => { const b = $('#tb-' + id); if (b) { b.textContent = n > 9 ? '9+' : n; b.classList.toggle('hidden', !n); } };
    set('mine', u.grades); set('msg', u.msgs);
    window.dispatchEvent(new CustomEvent('portal-sync', { detail: { key: 'badge' } }));
  }
  function modeBar() {
    const s = S.status();
    $('#modeBar').innerHTML = s.mode === 'online'
      ? `<span class="pill g"><i class="fa-solid fa-cloud"></i> Онлайн: оқытушы мен білім алушы деректері синхрондалады</span>${s.ok === false ? `<span class="pill r">байланыс қатесі</span>` : ''}`
      : `<span class="pill y"><i class="fa-solid fa-hard-drive"></i> Жергілікті режим: деректер осы құрылғыда</span>${isT ? ' <button type="button" class="link-btn" id="goLink">Құрылғылар арасындағы байланысты қосу</button>' : ''}`;
    const g = $('#goLink'); if (g) g.onclick = () => show('link');
  }
  function onTopic() { fillSel(); head(); if (active === 'grade') { renderPeople(); loadForm(); } if (active === 'fb') dash(); if (active === 'msg') renderChat(); }
  function renderAll() { refreshBadges(); renderTab(active); modeBar(); }

  /* ---------- Іске қосу ---------- */
  $('#eyebrow').textContent = isT ? 'Бағалау және байланыс' : 'Менің нәтижелерім';
  $('#ttl').innerHTML = isT ? 'Білім алушыларды <span class="grad-text">бағалау</span>' : 'Бағалар және <span class="grad-text">кері байланыс</span>';
  $('#lead').textContent = isT
    ? 'Топ пен білім алушыны таңдап, сабақ бойынша баға қойыңыз — баға білім алушыға көрінеді. Студенттердің кері байланысы мен хабарламалары да осында.'
    : 'Оқытушы қойған бағаларды көріңіз, тақырып бойынша кері байланыс қалдырыңыз және оқытушыға сұрақ жазыңыз.';
  $('#tabs').innerHTML = TABS.map(([id, ic, n]) => `<button class="tab" data-t="${id}" role="tab"><i class="fa-solid ${ic}"></i> ${n} <span class="tb hidden" id="tb-${id}"></span></button>`).join('');
  $('#tabs').onclick = e => { const b = e.target.closest('.tab'); if (b) show(b.dataset.t); };
  $('#selM').onchange = e => { st.m = e.target.value; st.s = 0; st.t = 0; onTopic(); };
  $('#selT').onchange = e => { const [s, t] = e.target.value.split('-'); st.s = +s; st.t = +t; onTopic(); };

  fillSel(); head();
  if (isT) { initGrade(); initJournal(); initLink(); }
  initFeedback(); initChat(); if (!isT) initMine();
  window.addEventListener('portal-sync', e => { if (e.detail && e.detail.key === 'badge') return; renderAll(); });
  const first = q.get('tab') || location.hash.slice(1) || (q.has('m') ? (isT ? 'grade' : 'fb') : TABS[0][0]);
  if (q.get('sid') && byId[q.get('sid')] && isT) { sel = byId[q.get('sid')]; $('#gGroup').value = sel.group; }
  show(first); refreshBadges(); modeBar(); reveal();
  addEventListener('load', () => { if (window.PortalSync) PortalSync.start(); });
})();
