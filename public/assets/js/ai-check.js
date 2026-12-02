/* ЖИ арқылы тапсырманы тексеру (тек оқытушы, «Тапсырмалар» беті → «ЖИ арқылы тексеру»).
   Қадамдар: 1) тапсырма сұрағы мен білім алушы жауабы енгізіледі (немесе жіберілген жұмыстан алынады, файлдан мәтін шығарылады);
             2) «Бекіту» — мәтіндер бекітіліп, өзгертуге жабылады; 3) ЖИ-ге жіберіледі → 0–100 балл, орындалу деңгейі, дұрыстығы, қателер, ұсыныстар.
   Провайдер: OpenRouter (порталдың voice-config.js кілті), Anthropic Claude, OpenAI-үйлесімді қызмет немесе Ollama — ⚙ баптауда.
   Нәтижелер тарихы: portal_aichecks_v1 (PortalSync). */
(function () {
  'use strict';
  const { $, $$, esc, toast, Auth, store } = Portal;
  const me = Auth.user(); if (!me || me.role !== 'teacher') return;
  const CFG = 'portal_aicheck_cfg_v1', HK = 'portal_aichecks_v1', S = () => window.PortalSync;
  const cfg = () => Object.assign({ prov: 'openrouter', key: '', model: '', base: 'https://openrouter.ai/api/v1', ollama: 'http://localhost:11434' }, store.get(CFG, {}));
  const DEF = { openrouter: 'deepseek/deepseek-v3.2', anthropic: 'claude-sonnet-5-5', openai: 'gpt-4o-mini', ollama: 'llama3.1' };
  const loadVoice = () => window.VOICE_CONFIG ? Promise.resolve(window.VOICE_CONFIG) : new Promise(res => { const s = document.createElement('script'); s.src = 'assets/js/data/voice-config.js'; s.onload = () => res(window.VOICE_CONFIG || null); s.onerror = () => res(null); document.body.appendChild(s); });
  const STRICT = { soft: 'Жұмсақ (негізгі ойды табу жеткілікті)', norm: 'Қалыпты', hard: 'Қатаң (толықтық пен дәлдік маңызды)' };

  const host = $('#aiBox'); if (!host) return;
  host.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
      <div><h3 style="margin:0 0 4px"><i class="fa-solid fa-robot" style="color:var(--cyan)"></i> ЖИ арқылы тапсырманы тексеру</h3><p style="margin:0;font-size:.88rem">Сұрақ пен жауапты бекітіп, жасанды интеллектке жіберіңіз — ол орындалу деңгейін және жауаптың дұрыстығын 0–100 балдық шкаламен бағалайды. Соңғы шешім — оқытушыда.</p></div>
      <div style="display:flex;gap:8px"><button class="btn ghost sm" id="aiHist"><i class="fa-solid fa-clock-rotate-left"></i> Тарих</button><button class="btn ghost sm" id="aiSet" title="ЖИ баптауы"><i class="fa-solid fa-gear"></i></button><button class="btn ghost sm" id="aiClose" title="Жабу"><i class="fa-solid fa-xmark"></i></button></div>
    </div>
    <div class="ai-set hidden" id="aiSetBox"></div>
    <div class="ai-steps"><span class="on" data-st="1">1 · Сұрақ пен жауап</span><span data-st="2">2 · Бекіту</span><span data-st="3">3 · ЖИ тексеруі</span></div>
    <div class="form-grid" style="margin-top:6px"><div><label class="lbl" for="aiSrc">Жіберілген жұмыстан алу (міндетті емес)</label><select class="field" id="aiSrc"></select></div><div><label class="lbl" for="aiStrict">Тексеру қатаңдығы</label><select class="field" id="aiStrict">${Object.entries(STRICT).map(([k, v]) => `<option value="${k}" ${k === 'norm' ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div>
    <label class="lbl" for="aiQ">Тапсырманың сұрағы / шарты *</label><textarea class="field ai-lock" id="aiQ" rows="4" placeholder="Мысалы: Компьютердің негізгі құрылғыларын атап, әрқайсысының қызметін түсіндіріңіз."></textarea>
    <label class="lbl" for="aiKey">Эталон жауап немесе бағалау критерийлері (міндетті емес)</label><textarea class="field ai-lock" id="aiKey" rows="3" placeholder="Мысалы: процессор, жедел жад, қатқыл диск, аналық плата, қорек блогы — әрқайсысының қызметі көрсетілуі керек."></textarea>
    <label class="lbl" for="aiA">Білім алушының жауабы *</label><textarea class="field ai-lock" id="aiA" rows="7" placeholder="Жауап мәтінін осында қойыңыз немесе төменнен файл таңдаңыз."></textarea>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px"><label class="btn ghost sm" style="cursor:pointer"><i class="fa-solid fa-file-import"></i> Файлдан мәтін алу (docx, pptx, xlsx, txt)<input type="file" id="aiFile" accept=".docx,.pptx,.xlsx,.xls,.txt,.md,.html,.cpp,.py,.js,.css" hidden></label><input class="field" id="aiWho" placeholder="Білім алушы (міндетті емес)" style="max-width:280px"><small id="aiCnt" style="color:var(--faint);margin-left:auto"></small></div>
    <div class="msg err" id="aiMsg"></div>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px">
      <button class="btn ghost" id="aiReset"><i class="fa-solid fa-eraser"></i> Тазалау</button>
      <button class="btn ghost" id="aiLock"><i class="fa-solid fa-lock"></i> Бекіту</button>
      <button class="btn" id="aiRun" disabled><i class="fa-solid fa-wand-magic-sparkles"></i> ЖИ-ге тексеруге жіберу</button>
    </div>
    <div id="aiOut"></div>`;

  /* ---------- Жіберілген жұмыстар тізімі ---------- */
  let ctx = null;
  function fillSrc() {
    const tasks = store.get('portal_tasks_v1', []), subs = store.get('portal_submissions_v1', []);
    const opts = subs.map((s, i) => { const t = tasks.find(x => x.id === s.taskId); return t ? `<option value="${i}">${esc(t.title.slice(0, 50))} — ${esc(s.student)} (${esc(s.group || '')})${s.ai ? ' · ЖИ: ' + s.ai.score : ''}</option>` : ''; }).join('');
    $('#aiSrc').innerHTML = '<option value="">— қолмен енгізу —</option>' + opts;
  }
  fillSrc();
  const dataToFile = (data, name) => fetch(data).then(r => r.blob()).then(b => new File([b], name));
  async function fromSub(i) {
    const subs = store.get('portal_submissions_v1', []), s = subs[i], t = s && store.get('portal_tasks_v1', []).find(x => x.id === s.taskId);
    if (!s || !t) return;
    unlock(); ctx = { subIndex: i, taskId: t.id, student: s.student, studentId: s.studentId, group: s.group };
    $('#aiQ').value = t.title + '\n\n' + t.desc; $('#aiWho').value = s.student + (s.group ? ' · ' + s.group : '');
    let ans = s.text || '';
    if (s.data && s.file && window.Materials) { try { const txt = await Materials.textOf(await dataToFile(s.data, s.file)); ans = (ans ? ans + '\n\n' : '') + txt.trim(); } catch (e) { toast(s.file + ': ' + e.message, 'fa-circle-exclamation'); } }
    else if (s.file && !s.data) toast('Файл сақталмаған — жауапты қолмен қойыңыз', 'fa-circle-info');
    $('#aiA').value = ans; count();
  }
  $('#aiSrc').onchange = e => { if (e.target.value !== '') fromSub(+e.target.value); else ctx = null; };
  $('#aiFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const t = await Materials.textOf(f); $('#aiA').value = ($('#aiA').value ? $('#aiA').value + '\n\n' : '') + t.trim(); count(); toast('Мәтін алынды: ' + f.name, 'fa-file-import'); } catch (er) { toast(er.message, 'fa-circle-exclamation'); } e.target.value = ''; };
  const count = () => { const a = $('#aiA').value.trim(); $('#aiCnt').textContent = a ? a.split(/\s+/).length + ' сөз · ' + a.length + ' таңба' : ''; };
  $('#aiA').addEventListener('input', count);

  /* ---------- Бекіту ---------- */
  let locked = false;
  const steps = n => $$('.ai-steps span', host).forEach(s => s.classList.toggle('on', +s.dataset.st <= n));
  function lock() {
    const q = $('#aiQ').value.trim(), a = $('#aiA').value.trim(), m = $('#aiMsg');
    if (q.length < 5) { m.textContent = 'Тапсырманың сұрағын жазыңыз.'; return; }
    if (a.length < 2) { m.textContent = 'Білім алушының жауабын қойыңыз.'; return; }
    m.textContent = ''; locked = true; $$('.ai-lock', host).forEach(x => x.readOnly = true); host.classList.add('locked');
    $('#aiLock').innerHTML = '<i class="fa-solid fa-lock-open"></i> Бекітуден шығару'; $('#aiRun').disabled = false; steps(2); toast('Сұрақ пен жауап бекітілді', 'fa-lock');
  }
  function unlock() { locked = false; $$('.ai-lock', host).forEach(x => x.readOnly = false); host.classList.remove('locked'); $('#aiLock').innerHTML = '<i class="fa-solid fa-lock"></i> Бекіту'; $('#aiRun').disabled = true; steps(1); }
  $('#aiLock').onclick = () => locked ? unlock() : lock();
  $('#aiReset').onclick = () => { unlock(); ['aiQ', 'aiKey', 'aiA', 'aiWho'].forEach(id => $('#' + id).value = ''); $('#aiSrc').value = ''; ctx = null; $('#aiOut').innerHTML = ''; count(); };

  /* ---------- ЖИ шақыру ---------- */
  const SYS = 'Сен — колледж оқытушысының көмекшісісің: білім алушылардың тапсырмаларын әділ әрі нақты тексересің. Тек JSON қайтар, басқа мәтін жазба.';
  function prompt(q, key, a, strict) {
    return `Тапсырма (сұрақ/шарт):\n"""${q}"""\n\n${key ? `Эталон жауап / бағалау критерийлері:\n"""${key}"""\n\n` : ''}Білім алушының жауабы:\n"""${a}"""\n\nТексеру қатаңдығы: ${STRICT[strict]}.\n` +
      `Жауапты тапсырма шартымен салыстыр: (1) тапсырма қаншалықты толық орындалды (completion, 0–100), (2) жауаптың фактілік және логикалық дұрыстығы (correctness, 0–100), (3) жалпы балл (score, 0–100) = орындалу мен дұрыстықты ескеріп. ` +
      `Жауап бос, тақырыптан тыс немесе көшірілген мәтін болса — төмен балл қой. Код болса, синтаксис пен логиканы тексер.\n` +
      `Қазақ тілінде, мына JSON құрылымымен жауап бер:\n{"score": сан, "completion": сан, "correctness": сан, "level": "Өте жақсы|Жақсы|Қанағаттанарлық|Қанағаттанғысыз", "verdict": "1-2 сөйлем қорытынды", "done": ["орындалған талаптар"], "missing": ["орындалмаған/жетіспейтін талаптар"], "mistakes": ["нақты қателер"], "tips": ["білім алушыға ұсыныстар"]}`;
  }
  /* Сұраныс ортақ ЖИ клиенті арқылы (assets/js/ai-client.js) */
  const call = messages => window.PortalAI.call(messages, { system: SYS, maxTokens: 1500, temperature: 0.2, json: true });
  const clamp = v => Math.max(0, Math.min(100, Math.round(+v || 0)));
  const level = s => s >= 90 ? 'Өте жақсы' : s >= 75 ? 'Жақсы' : s >= 50 ? 'Қанағаттанарлық' : 'Қанағаттанғысыз';
  function parse(txt) {
    const m = String(txt || '').replace(/```json|```/g, '').match(/\{[\s\S]*\}/); if (!m) throw new Error('ЖИ жауабын оқу мүмкін болмады');
    const o = JSON.parse(m[0]), arr = x => (Array.isArray(x) ? x : x ? [x] : []).map(String).filter(Boolean).slice(0, 8);
    const score = clamp(o.score), r = { score, completion: clamp(o.completion ?? score), correctness: clamp(o.correctness ?? score), verdict: String(o.verdict || ''), done: arr(o.done), missing: arr(o.missing), mistakes: arr(o.mistakes), tips: arr(o.tips) };
    r.level = level(score); return r;
  }
  $('#aiRun').onclick = async () => {
    if (!locked) return; const btn = $('#aiRun'), q = $('#aiQ').value.trim(), key = $('#aiKey').value.trim(), a = $('#aiA').value.trim(), strict = $('#aiStrict').value;
    btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> ЖИ тексеруде…'; $('#aiOut').innerHTML = '<div class="ai-wait"><i class="fa-solid fa-robot fa-bounce"></i> Жауап талдануда, бірнеше секунд…</div>';
    try {
      const raw = await call([{ role: 'user', content: prompt(q, key, a.slice(0, 12000), strict) }]); const r = parse(raw);
      const c = cfg(), rec = { uid: 'aic_' + Date.now().toString(36), q, key, a, strict, who: $('#aiWho').value.trim(), ctx, res: r, prov: c.prov, model: c.model || '', by: me.fullname, ts: Date.now() };
      if (S()) S().upsert(HK, rec);
      if (ctx && ctx.subIndex !== undefined) { const subs = store.get('portal_submissions_v1', []), s = subs[ctx.subIndex]; if (s) { s.ai = { score: r.score, level: r.level, ts: rec.ts }; store.set('portal_submissions_v1', subs); fillSrc(); $('#aiSrc').value = String(ctx.subIndex); document.dispatchEvent(new CustomEvent('aicheck-done')); } }
      show(r, rec); steps(3);
    } catch (e) { $('#aiOut').innerHTML = `<div class="callout warn" style="margin-top:14px"><i class="fa-solid fa-triangle-exclamation"></i><div><p style="margin:0"><b>Тексеру орындалмады:</b> ${esc(e.message)}</p><p style="margin:6px 0 0;font-size:.85rem">Интернет байланысын және ⚙ баптаудағы ЖИ провайдерін/кілтін тексеріңіз.</p></div></div>`; }
    btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Қайта тексеру';
  };
  function show(r, rec) {
    const col = r.score >= 90 ? '#34d399' : r.score >= 75 ? '#22d3ee' : r.score >= 50 ? '#facc15' : '#f87171';
    const li = (t, a, ic, c) => a.length ? `<div class="ai-col"><h4><i class="fa-solid ${ic}" style="color:${c}"></i> ${t}</h4><ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
    $('#aiOut').innerHTML = `<div class="ai-res">
      <div class="ai-top"><div class="ai-gauge" style="--p:${r.score};--c:${col}"><b>${r.score}</b><small>/ 100</small></div>
        <div style="flex:1;min-width:220px"><span class="pill" style="background:${col}22;color:${col};border-color:${col}66">${esc(r.level)}</span>${rec.who ? ` <span class="pill b">${esc(rec.who)}</span>` : ''}<p style="margin:10px 0 12px;font-size:1rem">${esc(r.verdict)}</p>
          <div class="ai-bar"><span>Орындалу деңгейі</span><div class="progress"><i style="width:${r.completion}%"></i></div><b>${r.completion}%</b></div>
          <div class="ai-bar"><span>Жауаптың дұрыстығы</span><div class="progress"><i style="width:${r.correctness}%"></i></div><b>${r.correctness}%</b></div></div></div>
      <div class="ai-cols">${li('Орындалғаны', r.done, 'fa-circle-check', '#34d399')}${li('Жетіспейтіні', r.missing, 'fa-circle-minus', '#facc15')}${li('Қателер', r.mistakes, 'fa-circle-xmark', '#f87171')}${li('Ұсыныстар', r.tips, 'fa-lightbulb', '#22d3ee')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;align-items:center"><small style="color:var(--faint)">${esc(rec.prov)}${rec.model ? ' · ' + esc(rec.model) : ''} · ${new Date(rec.ts).toLocaleString('kk-KZ')}</small><span style="flex:1"></span><button class="btn ghost sm" data-copyres><i class="fa-regular fa-copy"></i> Пікірді көшіру</button>${rec.ctx && rec.ctx.studentId ? `<a class="btn ghost sm" href="keri.html"><i class="fa-solid fa-comments"></i> Білім алушыға жазу</a>` : ''}</div>
      <p style="font-size:.78rem;color:var(--faint);margin:10px 0 0"><i class="fa-solid fa-circle-info"></i> ЖИ бағасы — ұсыныс. Қорытынды бағаны оқытушы қояды.</p></div>`;
    $('#aiOut [data-copyres]').onclick = () => { const t = `Балл: ${r.score}/100 (${r.level})\n${r.verdict}\n${r.mistakes.length ? 'Қателер: ' + r.mistakes.join('; ') + '\n' : ''}${r.tips.length ? 'Ұсыныстар: ' + r.tips.join('; ') : ''}`; navigator.clipboard && navigator.clipboard.writeText(t).then(() => toast('Көшірілді', 'fa-copy')); };
  }

  /* ---------- Баптау және тарих ---------- */
  $('#aiSet').onclick = () => {
    const b = $('#aiSetBox'), c = cfg(); if (!b.classList.toggle('hidden')) {
      b.innerHTML = `<div class="form-grid"><div><label class="lbl" style="margin-top:0" for="csP">Провайдер</label><select class="field" id="csP"><option value="openrouter">OpenRouter (порталдың кілті)</option><option value="anthropic">Anthropic Claude</option><option value="openai">OpenAI-үйлесімді (Groq, Gemini, OpenAI…)</option><option value="ollama">Ollama (жергілікті)</option></select></div><div><label class="lbl" style="margin-top:0" for="csM">Модель (бос — әдепкі)</label><input class="field" id="csM" placeholder="${DEF[c.prov]}"></div></div>
        <div class="form-grid"><div><label class="lbl" for="csK">API кілті (OpenRouter-де бос қалса — порталдың кілті)</label><input class="field" id="csK" type="password" autocomplete="off"></div><div><label class="lbl" for="csB">Base URL (OpenAI-үйлесімді / Ollama)</label><input class="field" id="csB"></div></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="btn sm" id="csSave">Сақтау</button></div><p style="font-size:.76rem;color:var(--faint);margin:8px 0 0"><i class="fa-solid fa-shield-halved"></i> Кілт тек осы браузерде сақталады. Тексеру кезінде сұрақ пен жауап мәтіні таңдалған ЖИ қызметіне жіберіледі — жеке деректерді (ЖСН, телефон) қоймаңыз.</p>`;
      $('#csP').value = c.prov; $('#csM').value = c.model; $('#csK').value = c.key; $('#csB').value = c.prov === 'ollama' ? c.ollama : c.base;
      $('#csP').onchange = e => { $('#csM').placeholder = DEF[e.target.value]; $('#csB').value = e.target.value === 'ollama' ? c.ollama : c.base; };
      $('#csSave').onclick = () => { const p = $('#csP').value, n = { prov: p, model: $('#csM').value.trim(), key: $('#csK').value.trim() }; if (p === 'ollama') n.ollama = $('#csB').value.trim() || c.ollama; else n.base = $('#csB').value.trim() || c.base; store.set(CFG, Object.assign(c, n)); b.classList.add('hidden'); toast('ЖИ баптауы сақталды', 'fa-gear'); };
    }
  };
  $('#aiHist').onclick = () => {
    const h = S() ? S().list(HK).sort((a, b) => b.ts - a.ts) : [];
    $('#aiOut').innerHTML = `<div class="ai-res"><h4 style="margin:0 0 10px"><i class="fa-solid fa-clock-rotate-left"></i> Тексеру тарихы (${h.length})</h4>${h.length ? `<div class="table-wrap"><table class="tbl" style="min-width:560px"><thead><tr><th>Күні</th><th>Білім алушы</th><th>Тапсырма</th><th>Балл</th><th></th></tr></thead><tbody>${h.slice(0, 50).map(x => `<tr><td>${new Date(x.ts).toLocaleString('kk-KZ', { dateStyle: 'short', timeStyle: 'short' })}</td><td>${esc(x.who || '—')}</td><td>${esc(x.q.slice(0, 70))}</td><td><b>${x.res.score}</b> <small>${esc(x.res.level)}</small></td><td><button class="btn ghost sm" data-hopen="${esc(x.uid)}">Ашу</button></td></tr>`).join('')}</tbody></table></div>` : '<p style="margin:0;color:var(--muted)">Тарих бос.</p>'}</div>`;
    $$('[data-hopen]').forEach(b => b.onclick = () => { const x = h.find(r => r.uid === b.dataset.hopen); if (!x) return; unlock(); $('#aiQ').value = x.q; $('#aiKey').value = x.key || ''; $('#aiA').value = x.a; $('#aiWho').value = x.who || ''; $('#aiStrict').value = x.strict || 'norm'; ctx = null; lock(); show(x.res, x); steps(3); count(); });
  };
  $('#aiClose').onclick = () => { host.classList.add('hidden'); };

  window.AICheck = {
    open(o) { host.classList.remove('hidden'); fillSrc(); if (o && o.subIndex !== undefined) { $('#aiSrc').value = String(o.subIndex); fromSub(o.subIndex); } host.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    toggle() { const h = host.classList.toggle('hidden'); if (!h) { fillSrc(); host.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
  };
})();
