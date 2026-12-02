/* Теория материалдары: docx / pdf / xlsx / pptx / jpg / png файлдарын жүктеу және сайтта көру.
   Сақтау: файл IndexedDB-да (жүктеген құрылғыда, 40 МБ-қа дейін); метадерек пен шағын файлдар (≤700 КБ) PortalSync 'portal_files_v1' арқылы
   басқа құрылғыларға да жетеді (Firebase қосылса). Көру: сурет — бетте, pdf — шағын терезеде, docx — mammoth, xlsx — SheetJS, pptx — слайд мәтіні.
   Әр файлдың түрі (cat): 'lec' — дәріс материалы, 'prac' — практикалық тапсырма, 'mat' — сабақ материалы. */
(function () {
  'use strict';
  const KEY = 'portal_files_v1', DB = 'portal_materials', ST = 'files', MAX = 40 * 1048576, SMALL = 700 * 1024;
  const OK = /\.(docx?|pdf|xlsx?|pptx?|jpe?g|png)$/i, ACCEPT = '.doc,.docx,.pdf,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png';
  const CATS = { lec: ['Дәріс материалы', 'fa-book-open'], prac: ['Практикалық тапсырма', 'fa-laptop-code'], mat: ['Сабақ материалы', 'fa-paperclip'] };
  const S = () => window.PortalSync;
  const me = () => { try { return Portal.Auth.user(); } catch (e) { return null; } };
  const kindOf = n => { const e = ((String(n).match(/\.(\w+)$/) || [])[1] || '').toLowerCase(); return ({ doc: 'docx', docx: 'docx', pdf: 'pdf', xls: 'xlsx', xlsx: 'xlsx', ppt: 'pptx', pptx: 'pptx', jpg: 'img', jpeg: 'img', png: 'img', html: 'html', htm: 'html' })[e] || 'file'; };
  const ICON = { docx: ['fa-file-word', '#2563eb'], pdf: ['fa-file-pdf', '#ef4444'], xlsx: ['fa-file-excel', '#16a34a'], pptx: ['fa-file-powerpoint', '#ea580c'], img: ['fa-file-image', '#db2777'], file: ['fa-file', '#94a3b8'] };
  const uid = () => 'f_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const db = () => new Promise((res, rej) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
  const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(ST, mode), s = t.objectStore(ST), q = fn(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  const blobToData = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
  const dataToBlob = d => fetch(d).then(r => r.blob());

  /* Метадерек тізімі (барлық құрылғыдағы) */
  const metas = () => (S() ? S().list(KEY) : []);
  const list = (m, key) => metas().filter(f => f.m === m && (key === undefined || f.key === key)).sort((a, b) => a.ts - b.ts);
  const count = (m, key) => list(m, key).length;
  const byCat = (m, key, cat) => list(m, key).filter(f => (f.cat || 'mat') === cat);

  async function add(m, key, file, title, opt) {
    const u = me(); if (!u || u.role !== 'teacher') throw new Error('Файл жүктеу тек оқытушыға қолжетімді');
    if (!((opt && opt.ok) || OK).test(file.name)) throw new Error(opt && opt.ok ? 'Бұл форматтағы файлға рұқсат жоқ' : 'Тек docx, pdf, xlsx, pptx, jpg, png форматтары');
    if (file.size > MAX) throw new Error('Файл 40 МБ-тан үлкен болмауы керек');
    const id = uid(), rec = Object.assign({ uid: id, id, m, key, name: file.name, title: title || file.name.replace(/\.\w+$/, ''), kind: kindOf(file.name), size: file.size, ts: Date.now(), by: u.fullname, cat: (opt && opt.cat) || 'mat' }, (opt && opt.meta) || {});
    await tx('readwrite', s => s.put({ id, blob: file }));
    /* Firebase қосылса ғана шағын файлдың көшірмесі метадерекке жазылады (басқа құрылғыға жету үшін); жергілікті режимде — тек IndexedDB */
    if (file.size <= SMALL && S() && S().url && S().url()) rec.data = await blobToData(file);
    if (S()) S().upsert(KEY, rec);
    return rec;
  }
  async function remove(id) { try { await tx('readwrite', s => s.delete(id)); } catch (e) { } if (S()) S().remove(KEY, id); }
  /* Blob алу: алдымен жергілікті IndexedDB, болмаса метадеректегі data */
  async function blob(rec) {
    try { const r = await tx('readonly', s => s.get(rec.id)); if (r && r.blob) return r.blob; } catch (e) { }
    if (rec.data) return dataToBlob(rec.data);
    return null;
  }
  const urls = {};
  async function url(rec) { if (urls[rec.id]) return urls[rec.id]; const b = await blob(rec); return b ? (urls[rec.id] = URL.createObjectURL(b)) : ''; }
  const download = async rec => { const b = await blob(rec); if (!b) return false; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = rec.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true; };

  /* ---------- Сайтта көру ---------- */
  const loadScript = (src, glob) => window[glob] ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(glob + ' жүктелмеді (интернет қажет)')); document.head.appendChild(s); });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  async function render(rec, host) {
    const b = await blob(rec);
    if (!b) { host.innerHTML = '<div class="callout warn"><i class="fa-solid fa-triangle-exclamation"></i><div><p style="margin:0">Файл бұл құрылғыда жоқ: ол жүктелген құрылғыда ғана сақталған (көлемі 700 КБ-тан үлкен). Оқытушыдан сілтеме не шағын нұсқасын сұраңыз.</p></div></div>'; return; }
    host.innerHTML = '<p style="color:var(--muted)"><i class="fa-solid fa-spinner fa-spin"></i> Ашылуда…</p>';
    try {
      if (rec.kind === 'img') { const u = await url(rec); host.innerHTML = `<a href="${u}" target="_blank" rel="noopener"><img class="mt-img" src="${u}" alt="${esc(rec.title || rec.name)}"></a>`; }
      else if (rec.kind === 'pdf') { const u = URL.createObjectURL(b); host.innerHTML = `<iframe class="mt-pdf" src="${u}" title="${esc(rec.name)}"></iframe>`; }
      else if (rec.kind === 'docx') { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js', 'mammoth'); const r = await mammoth.convertToHtml({ arrayBuffer: await b.arrayBuffer() }); host.innerHTML = `<article class="mt-doc">${r.value}</article>`; }
      else if (rec.kind === 'xlsx') { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'XLSX'); const wb = XLSX.read(await b.arrayBuffer(), { type: 'array' }); host.innerHTML = wb.SheetNames.map(n => `<h4>${esc(n)}</h4><div class="table-wrap mt-xl">${XLSX.utils.sheet_to_html(wb.Sheets[n], { header: '', footer: '' }).replace(/^[\s\S]*?<table/, '<table class="tbl"').replace(/<\/body>[\s\S]*$/, '')}</div>`).join(''); }
      else if (rec.kind === 'pptx') {
        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'JSZip'); const z = await JSZip.loadAsync(await b.arrayBuffer());
        const names = Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, c) => parseInt(a.match(/\d+/)[0]) - parseInt(c.match(/\d+/)[0]));
        const slides = []; for (const n of names) { const x = await z.file(n).async('string'); slides.push((x.match(/<a:t>[^<]*<\/a:t>/g) || []).map(t => t.replace(/<\/?a:t>/g, '')).filter(Boolean)); }
        host.innerHTML = `<div class="callout info"><i class="fa-solid fa-circle-info"></i><div><p style="margin:0">Слайдтардың мәтіні көрсетілген. Толық безендіру үшін файлды жүктеп алыңыз.</p></div></div>` + slides.map((l, i) => `<div class="card mt-slide"><small>Слайд ${i + 1}</small>${l.length ? `<h4>${esc(l[0])}</h4>${l.slice(1).length ? '<ul>' + l.slice(1).map(t => `<li>${esc(t)}</li>`).join('') + '</ul>' : ''}` : '<p style="color:var(--muted)">(мәтінсіз слайд)</p>'}</div>`).join('');
      } else host.innerHTML = '<p>Бұл форматты сайтта көруге болмайды — жүктеп алыңыз.</p>';
    } catch (e) { host.innerHTML = `<div class="callout warn"><i class="fa-solid fa-triangle-exclamation"></i><div><p style="margin:0">Көрсету мүмкін болмады: ${esc(e.message)}. Файлды жүктеп алыңыз.</p></div></div>`; }
  }
  /* Файлдың мәтінін алу (ЖИ тексеру үшін): docx, pptx, xlsx, txt */
  async function textOf(file) {
    const n = String(file.name || '').toLowerCase();
    if (/\.txt$|\.md$|\.html?$|\.cpp$|\.py$|\.js$|\.css$/.test(n)) return await file.text();
    if (/\.docx$/.test(n)) { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js', 'mammoth'); return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value; }
    if (/\.pptx$/.test(n)) { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'JSZip'); const z = await JSZip.loadAsync(await file.arrayBuffer()); const names = Object.keys(z.files).filter(x => /^ppt\/slides\/slide\d+\.xml$/.test(x)).sort((a, c) => parseInt(a.match(/\d+/)[0]) - parseInt(c.match(/\d+/)[0])); let out = ''; for (const x of names) { const s = await z.file(x).async('string'); out += (s.match(/<a:t>[^<]*<\/a:t>/g) || []).map(t => t.replace(/<\/?a:t>/g, '')).join(' ') + '\n'; } return out; }
    if (/\.xlsx?$/.test(n)) { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'XLSX'); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); return wb.SheetNames.map(s => XLSX.utils.sheet_to_csv(wb.Sheets[s])).join('\n'); }
    throw new Error('Бұл форматтан мәтін алу мүмкін емес (docx, pptx, xlsx, txt қолдау табады)');
  }
  window.Materials = { KEY, OK, ACCEPT, CATS, ICON, kindOf, list, count, byCat, add, remove, blob, url, download, render, metas, textOf, loadScript, MAX, SMALL };
})();
