/* Қолжетімділік: қаріп өлшемі, жоғары контраст, қозғалысты азайту, оқуға ыңғайлы қаріп, күшті фокус,
   пернетақта басқаруы, дауыспен оқу (қазақша дауыс болса — соны таңдайды) және субтитр. Баптау localStorage-да (барлық бетте). */
(function () {
  'use strict';
  const KEY = 'portal_a11y_v1', D = document, H = D.documentElement;
  const DEF = { fs: 100, hc: false, rm: false, dys: false, focus: true, cap: true, rate: 1, voice: '' };
  const load = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return Object.assign({}, DEF); } };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } };
  let S = load();
  const apply = () => { H.style.fontSize = S.fs + '%'; H.classList.toggle('a11y-hc', !!S.hc); H.classList.toggle('a11y-rm', !!S.rm); H.classList.toggle('a11y-dys', !!S.dys); H.classList.toggle('a11y-focus', !!S.focus); };
  apply();
  if (window.__a11yLoaded) return; window.__a11yLoaded = true;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Негізгі мазмұнға өту сілтемесі ---------- */
  function skip() {
    const m = D.querySelector('main'); if (!m) return; if (!m.id) m.id = 'main-content'; m.setAttribute('tabindex', '-1');
    const a = D.createElement('a'); a.className = 'a11y-skip'; a.href = '#' + m.id; a.textContent = 'Негізгі мазмұнға өту'; a.onclick = e => { e.preventDefault(); m.focus(); m.scrollIntoView(); };
    D.body.insertBefore(a, D.body.firstChild);
  }

  /* ---------- Дауыспен оқу ---------- */
  const synth = window.speechSynthesis; let voices = [], queue = [], reading = false, capT = 0;
  const loadVoices = () => { try { voices = synth ? synth.getVoices() : []; } catch (e) { voices = []; } };
  if (synth) { loadVoices(); synth.onvoiceschanged = () => { loadVoices(); if (panel) paintVoice(); }; }
  const pickVoice = () => voices.find(v => v.name === S.voice) || voices.find(v => /^kk/i.test(v.lang)) || voices.find(v => /^ru/i.test(v.lang)) || voices[0] || null;
  const hasKk = () => voices.some(v => /^kk/i.test(v.lang));
  function caption(text, ms) {
    const el = D.getElementById('a11yCap'); if (!el || !S.cap) return; clearTimeout(capT);
    if (!text) { el.classList.remove('on'); return; } el.textContent = text; el.classList.add('on'); if (ms) capT = setTimeout(() => el.classList.remove('on'), ms);
  }
  const sentences = t => String(t).replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*\s*/g) || [];
  function stop() { reading = false; queue = []; try { synth && synth.cancel(); } catch (e) { } caption(''); paintBtn(); }
  function next() {
    if (!reading || !queue.length) { reading = false; caption('', 1200); paintBtn(); return; }
    const t = queue.shift(), u = new SpeechSynthesisUtterance(t), v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'kk-KZ'; u.rate = S.rate;
    u.onstart = () => caption(t.trim()); u.onend = u.onerror = () => next(); try { synth.speak(u); } catch (e) { stop(); }
  }
  function speak(text) {
    if (!synth) { caption('Бұл браузер дауыспен оқуды қолдамайды', 3000); return; }
    stop(); const parts = []; sentences(text).forEach(s => { while (s.length > 220) { const i = s.lastIndexOf(' ', 220); parts.push(s.slice(0, i > 0 ? i : 220)); s = s.slice(i > 0 ? i : 220); } if (s.trim()) parts.push(s); });
    if (!parts.length) return; queue = parts; reading = true; paintBtn(); next();
  }
  function pageText() {
    const sel = String(window.getSelection ? window.getSelection() : '').trim(); if (sel.length > 3) return sel;
    const m = D.querySelector('main'); if (!m) return ''; const c = m.cloneNode(true); c.querySelectorAll('script,style,svg,canvas,nav,button,select,input,textarea,[aria-hidden="true"],.g3x,.toasts').forEach(e => e.remove());
    return (c.innerText || c.textContent || '').slice(0, 7000);
  }

  /* ---------- Панель ---------- */
  let btn, panel;
  const css = D.createElement('style'); css.textContent = `
  #a11yBtn{position:fixed;left:16px;bottom:88px;z-index:2147481000;width:46px;height:46px;border-radius:50%;border:1px solid var(--border-2);background:var(--surface-solid);color:var(--text);font-size:1.25rem;cursor:pointer;display:grid;place-items:center;box-shadow:0 8px 24px -8px rgba(0,0,0,.6)}
  #a11yBtn.speaking{background:var(--grad);color:#06101a}
  #a11yPanel{position:fixed;left:16px;bottom:144px;z-index:2147481000;width:min(340px,calc(100vw - 32px));max-height:calc(100vh - 170px);overflow:auto;padding:14px;border-radius:18px;background:var(--surface-solid);border:1px solid var(--border-2);box-shadow:0 20px 50px -10px rgba(0,0,0,.6);color:var(--text);font-size:.88rem;font-family:inherit}
  #a11yPanel[hidden]{display:none}#a11yPanel h4{margin:0 0 10px;font-size:1rem;display:flex;justify-content:space-between;align-items:center}
  #a11yPanel .row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--border)}
  #a11yPanel button,#a11yPanel select{padding:6px 10px;border-radius:9px;border:1px solid var(--border-2);background:var(--surface-2);color:var(--text);font:inherit;cursor:pointer}
  #a11yPanel input[type=checkbox]{width:20px;height:20px}#a11yPanel .grp{display:flex;gap:6px;flex-wrap:wrap}
  #a11yPanel small{color:var(--muted);display:block;line-height:1.5;margin-top:8px}
  #a11yCap{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147481500;max-width:min(860px,92vw);padding:10px 18px;border-radius:12px;background:rgba(0,0,0,.88);color:#fff;font-size:1.15rem;line-height:1.5;text-align:center;display:none;pointer-events:none;border:1px solid rgba(255,255,255,.35)}
  #a11yCap.on{display:block}
  @media(max-width:560px){#a11yBtn{bottom:150px}#a11yPanel{bottom:204px}}`;
  D.head.appendChild(css);
  const row = (label, ctl) => `<div class="row"><label>${label}</label>${ctl}</div>`;
  const chk = (id, label) => row(label, `<input type="checkbox" id="${id}" ${S[id] ? 'checked' : ''}>`);
  function paintBtn() { if (btn) btn.classList.toggle('speaking', reading); }
  function paintVoice() {
    const el = D.getElementById('a11yVoice'); if (!el) return; const v = pickVoice();
    el.innerHTML = `<select id="a11yVoiceSel" aria-label="Дауыс"><option value="">Автоматты (${v ? esc(v.name) : 'дауыс жоқ'})</option>${voices.map(x => `<option value="${esc(x.name)}" ${x.name === S.voice ? 'selected' : ''}>${esc(x.name)} (${esc(x.lang)})</option>`).join('')}</select>`;
    D.getElementById('a11yKkNote').textContent = !synth ? 'Бұл браузер дауыспен оқуды қолдамайды.' : hasKk() ? '✓ Қазақша дауыс табылды.' : 'Қазақша дауыс жоқ: орысша дауыс қолданылады (айтылуы дәл болмауы мүмкін). Windows/Android баптауларынан қазақ тілін қосыңыз.';
    D.getElementById('a11yVoiceSel').onchange = e => { S.voice = e.target.value; save(S); };
  }
  function build() {
    btn = D.createElement('button'); btn.id = 'a11yBtn'; btn.setAttribute('aria-label', 'Қолжетімділік баптаулары (Alt+A)'); btn.title = 'Қолжетімділік (Alt+A)'; btn.innerHTML = '<i class="fa-solid fa-universal-access"></i>';
    panel = D.createElement('div'); panel.id = 'a11yPanel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Қолжетімділік');
    panel.innerHTML = `<h4><span><i class="fa-solid fa-universal-access"></i> Қолжетімділік</span><button id="a11yX" aria-label="Жабу">✕</button></h4>
      ${row('Қаріп өлшемі', `<span class="grp"><button id="fsM" aria-label="Кішірейту">A−</button><button id="fsR" aria-label="Қалыпты"><b id="fsV">${S.fs}%</b></button><button id="fsP" aria-label="Үлкейту">A+</button></span>`)}
      ${chk('hc', 'Жоғары контраст')}${chk('rm', 'Қозғалысты азайту')}${chk('dys', 'Оқуға ыңғайлы қаріп')}${chk('focus', 'Күшті фокус белгісі')}${chk('cap', 'Субтитр')}
      <div class="row"><label>Дауыспен оқу</label><span class="grp"><button id="rdGo"><i class="fa-solid fa-play"></i> Оқу</button><button id="rdStop"><i class="fa-solid fa-stop"></i></button></span></div>
      ${row('Жылдамдық', `<select id="rate" aria-label="Жылдамдық"><option value="0.8">Баяу</option><option value="1">Қалыпты</option><option value="1.25">Жылдам</option></select>`)}
      <div class="row"><label>Дауыс</label><span id="a11yVoice"></span></div>
      <small id="a11yKkNote"></small>
      <small><b>Пернелер:</b> Alt+A — осы панель · Alt+R — оқу (таңдалған мәтін не бет) · Alt+S — тоқтату · Alt+(+/−) — қаріп · Tab — өту · Esc — жабу.</small>`;
    D.body.appendChild(btn); D.body.appendChild(panel);
    const cap = D.createElement('div'); cap.id = 'a11yCap'; cap.setAttribute('role', 'status'); cap.setAttribute('aria-live', 'polite'); D.body.appendChild(cap);
    const $ = id => D.getElementById(id), upd = () => { save(S); apply(); $('fsV').textContent = S.fs + '%'; };
    btn.onclick = toggle; $('a11yX').onclick = () => toggle(false);
    $('fsM').onclick = () => { S.fs = Math.max(80, S.fs - 10); upd(); }; $('fsP').onclick = () => { S.fs = Math.min(200, S.fs + 10); upd(); }; $('fsR').onclick = () => { S.fs = 100; upd(); };
    ['hc', 'rm', 'dys', 'focus', 'cap'].forEach(k => { $(k).onchange = e => { S[k] = e.target.checked; upd(); if (k === 'cap' && !S.cap) caption(''); }; });
    $('rate').value = String(S.rate); $('rate').onchange = e => { S.rate = +e.target.value; save(S); };
    $('rdGo').onclick = () => speak(pageText()); $('rdStop').onclick = stop; paintVoice();
  }
  function toggle(on) { const show = typeof on === 'boolean' ? on : panel.hidden; panel.hidden = !show; btn.setAttribute('aria-expanded', show); if (show) { const f = panel.querySelector('button,input,select'); f && f.focus(); } else btn.focus(); }

  /* ---------- Пернелер ---------- */
  D.addEventListener('keydown', e => {
    const k = e.key, inField = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName) || (e.target && e.target.isContentEditable);
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      if (e.code === 'KeyA') { e.preventDefault(); toggle(); } else if (e.code === 'KeyR') { e.preventDefault(); reading ? stop() : speak(pageText()); } else if (e.code === 'KeyS') { e.preventDefault(); stop(); }
      else if (k === '+' || k === '=' || e.code === 'NumpadAdd') { e.preventDefault(); S.fs = Math.min(200, S.fs + 10); save(S); apply(); const v = D.getElementById('fsV'); if (v) v.textContent = S.fs + '%'; }
      else if (k === '-' || e.code === 'NumpadSubtract') { e.preventDefault(); S.fs = Math.max(80, S.fs - 10); save(S); apply(); const v = D.getElementById('fsV'); if (v) v.textContent = S.fs + '%'; }
    } else if (k === 'Escape' && panel && !panel.hidden) toggle(false);
    /* div/span түймелерін Enter/Бос орын арқылы басу */
    if ((k === 'Enter' || k === ' ') && !inField && e.target && e.target.getAttribute && e.target.getAttribute('role') === 'button' && !/^(BUTTON|A|INPUT)$/.test(e.target.tagName)) { e.preventDefault(); e.target.click(); }
  });
  addEventListener('beforeunload', () => { try { synth && synth.cancel(); } catch (e) { } });

  window.A11y = { speak, stop, caption, settings: () => S };
  const init = () => { skip(); build(); };
  if (D.body) init(); else D.addEventListener('DOMContentLoaded', init);
})();
