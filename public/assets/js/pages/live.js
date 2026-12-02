(function () {
  const { $, esc, toast, Auth, reveal } = Portal;
  const me = Auth.require(); if (!me) return;
  const GC = window.GameCore, L = window.Live, root = $('#root'), params = new URLSearchParams(location.search);
  const isT = me.role === 'teacher';
  const TEAMS = [['Қызыл', '#e11d48'], ['Көк', '#2563eb'], ['Сары', '#ca8a04'], ['Жасыл', '#16a34a']];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const medal = i => ['🥇', '🥈', '🥉'][i] || (i + 1);
  const warn = () => L.online() ? '' : '<div class="callout warn" style="max-width:720px;margin:0 auto 16px"><i class="fa-solid fa-triangle-exclamation"></i><div><p style="margin:0"><b>Онлайн синхрондау қосылмаған.</b> Қатысушылар тек осы құрылғыдағы браузер қойындыларынан қосыла алады (демо). Нақты сыныпта әр студент өз құрылғысынан қосылуы үшін <code class="inline-code">sync-config.js</code> ішіне Firebase мекенжайын жазыңыз.</p></div></div>';
  const board = rows => rows.map((r, i) => `<div class="lv-b"><i>${medal(i)}</i><span>${esc(r.name)}${r.team ? ` <small style="color:var(--muted)">· ${esc(r.team)}</small>` : ''}</span><em>${r.score}</em></div>`).join('');
  const teamsBoard = tm => tm ? tm.map((t, i) => `<div class="lv-b"><i>${medal(i)}</i><span><b>${esc(t.name)}</b> <small style="color:var(--muted)">${t.n} ойыншы</small></span><em>${t.avg}</em></div>`).join('') : '';

  /* =====================  ОҚЫТУШЫ (ХОСТ)  ===================== */
  function host() {
    $('#lead').textContent = 'Пән мен режимді таңдап, бөлме ашыңыз. Студенттер QR не код арқылы қосылады, сұрақтарға жарыса жауап беріп, 3D бастықты бірге жеңеді.';
    const packs = GC.allPacks().filter(p => p.kind !== 'weak' && GC.available(p) >= 4);
    const PRE = localStorage.getItem('portal_live_pack');
    root.innerHTML = `${warn()}<div class="card lv-card" style="text-align:left">
      <h3 style="margin-top:0"><i class="fa-solid fa-gear" style="color:var(--cyan)"></i> Жарыс баптауы</h3>
      <label class="lbl" style="margin-top:0" for="lvPack">Пән / тақырып</label><select class="field" id="lvPack">${packs.map(p => `<option value="${esc(p.id)}" ${p.id === PRE ? 'selected' : ''}>${esc(p.short)} · ${GC.available(p)} сұрақ</option>`).join('')}</select>
      <label class="lbl" for="lvMode">Режим</label><select class="field" id="lvMode"><option value="solo">Жеке жарыс</option><option value="teams">Командалық (2–4 команда)</option><option value="groups">Топтар арасындағы турнир</option></select>
      <div id="lvTeamsWrap" class="hidden"><label class="lbl" for="lvTeams">Команда саны</label><select class="field" id="lvTeams"><option>2</option><option selected>3</option><option>4</option></select></div>
      <div class="form-grid"><div><label class="lbl" for="lvN">Сұрақ саны</label><select class="field" id="lvN"><option>5</option><option selected>10</option><option>15</option><option>20</option></select></div><div><label class="lbl" for="lvT">Уақыт (сек)</label><select class="field" id="lvT"><option>15</option><option selected>20</option><option>30</option><option>45</option></select></div></div>
      <div class="msg" id="lvMsg" role="status"></div>
      <button class="btn" id="lvGo" style="width:100%;margin-top:6px"><i class="fa-solid fa-door-open"></i> Бөлме ашу</button>
      <p style="font-size:.82rem;color:var(--faint);margin:12px 0 0">Тек оқытушы бекіткен сұрақтар қолданылады (сұрақ банкі). Бастық — сынып: дұрыс жауап көп болса, бастықтың күші азаяды.</p></div>`;
    $('#lvMode').onchange = e => $('#lvTeamsWrap').classList.toggle('hidden', e.target.value !== 'teams');
    $('#lvGo').onclick = () => {
      const pack = GC.findPack($('#lvPack').value); if (!pack) return;
      let qs = GC.questions(pack).filter(x => !x.qid || !window.QBank || QBank.studentOk(x.subj, x.qid));
      if (qs.length < 4) { $('#lvMsg').textContent = 'Бекітілген сұрақ жеткіліксіз (кемінде 4). Сұрақ банкінде сұрақтарды бекітіңіз.'; $('#lvMsg').className = 'msg err'; return; }
      localStorage.setItem('portal_live_pack', pack.id);
      const n = Math.min(+$('#lvN').value, qs.length), mode = $('#lvMode').value, tn = +$('#lvTeams').value;
      room(pack, qs.slice(0, n), mode, mode === 'teams' ? TEAMS.slice(0, tn).map(t => t[0]) : [], +$('#lvT').value);
    };
  }

  async function room(pack, qs, mode, teamNames, limit) {
    const code = L.newCode(), R = { code, pack, qs, mode, teamNames, limit, qi: -1, status: 'lobby', rows: {}, hp: 1, rev: 0, auto: false, qStart: 0, share: 0, players: {} };
    const cleans = []; let poll = 0, tick = 0, S = null;
    window.__liveRoom = R;
    const pub = async (status, extra) => {
      R.status = status; R.rev++; const q = R.qs[R.qi];
      await L.put(code, 'state', Object.assign({ title: pack.short, mode, teams: teamNames, status, qi: R.qi, total: qs.length, limit, rev: R.rev, hp: Math.round(R.hp * 100), q: q && status !== 'lobby' && status !== 'end' ? { q: q.q, o: q.o, img: q.img, qid: q.qid || '', subj: q.subj || '' } : null, ans: status === 'reveal' ? q.a : null }, extra || {}));
    };
    await pub('lobby'); await L.put(code, 'players', null);
    const joinUrl = new URL('live.html?room=' + code, location.href).href;
    let qr = ''; try { const o = qrcode(0, 'M'); o.addData(joinUrl); o.make(); qr = o.createSvgTag({ cellSize: 6, margin: 0, scalable: true }); } catch (e) { }
    root.innerHTML = `${warn()}<div class="card lv-card" id="lobby"><span class="pill b">${esc(pack.short)} · ${qs.length} сұрақ · ${mode === 'solo' ? 'жеке' : mode === 'teams' ? 'командалық' : 'топтар турнирі'}</span>
      <div style="margin:10px 0 0;color:var(--muted)">Бөлме коды</div><div class="lv-code">${code}</div>${qr ? `<div class="lv-qr">${qr}</div>` : ''}
      <p style="font-size:.86rem;color:var(--muted);margin:0 0 6px">QR сканерлеңіз не <b>${esc(joinUrl.replace(/^https?:\/\//, ''))}</b> ашып, кодты енгізіңіз</p>
      <div class="lv-plist" id="plist"><span style="opacity:.6">Ойыншылар күтілуде…</span></div>
      <button class="btn" id="lvStart" disabled style="width:100%"><i class="fa-solid fa-play"></i> Бастау (<b id="pc">0</b> ойыншы)</button>
      <button class="btn ghost sm" id="lvCancel" style="margin-top:10px">Болдырмау</button></div>`;
    const stopAll = () => { clearInterval(poll); clearInterval(tick); cleans.forEach(f => { try { f(); } catch (e) { } }); L.del(code); };
    $('#lvCancel').onclick = () => { stopAll(); host(); };
    const lobbyTick = async () => {
      const pl = await L.get(code, 'players') || {}; R.players = pl; const ids = Object.keys(pl);
      $('#plist').innerHTML = ids.length ? ids.map(id => `<span>${esc(pl[id].name)}${pl[id].team ? ' · ' + esc(pl[id].team) : ''}</span>`).join('') : '<span style="opacity:.6">Ойыншылар күтілуде…</span>';
      $('#pc').textContent = ids.length; $('#lvStart').disabled = !ids.length;
    };
    lobbyTick(); poll = setInterval(() => { if (R.status === 'lobby') lobbyTick(); }, 1200);
    $('#lvStart').onclick = () => { clearInterval(poll); startGame(); };

    /* ---------- Ойын ---------- */
    async function startGame() {
      root.innerHTML = `<div class="lv-row" style="margin-bottom:12px;align-items:center"><div><span class="pill b">Бөлме: <b>${code}</b></span> <span class="pill" id="hPl"></span> <span class="pill y" id="hAns"></span></div><div style="text-align:right;flex:none"><button class="btn sm" id="hNext" disabled>Келесі →</button> <button class="btn ghost sm" id="hAuto">Авто: өшірулі</button> <button class="btn ghost sm" id="hClose">Жабу</button></div></div><div id="hView"></div><div class="lv-row" style="margin-top:14px"><div class="card lv-board" id="hBoard"></div><div class="card lv-board" id="hTeams"></div></div>`;
      try { S = await G3.shell({ mount: $('#hView'), cleanup: f => cleans.push(f) }, { game: 'live', color: '#ef4444', lives: 0, controls: 'none', stages: [{ name: pack.short }] }); } catch (e) { toast(e.message, 'fa-triangle-exclamation'); }
      if (S) bossScene(S);
      $('#hClose').onclick = () => { stopAll(); host(); };
      $('#hNext').onclick = next; $('#hAuto').onclick = e => { R.auto = !R.auto; e.currentTarget.textContent = 'Авто: ' + (R.auto ? 'қосулы' : 'өшірулі'); };
      tick = setInterval(loop, 500); next();
    }
    let boss = null;
    function bossScene(S) {
      const T = THREE, B = new T.Group(); S.scene.fog = new T.Fog(0x070617, 18, 60); S.scene.add(new T.AmbientLight(0x6b6fb8, .9)); const key = new T.DirectionalLight(0xffffff, 1); key.position.set(3, 8, 6); S.scene.add(key); const rim = new T.PointLight(0x7c3aed, 3, 40); rim.position.set(0, 4, -4); S.scene.add(rim);
      S.camera.position.set(0, 2.6, 5.5); S.camera.lookAt(0, 2.2, -9); S.$('[data-hearts]').innerHTML = ''; S.setStage = () => { }; S.$('[data-stage]').textContent = 'Бастық: ' + pack.short; S.$('[data-sub]').textContent = 'Сынып бастыққа қарсы';
      const floor = new T.Mesh(new T.CircleGeometry(26, 48), new T.MeshStandardMaterial({ color: 0x0c0f26, roughness: .9 })); floor.rotation.x = -Math.PI / 2; S.scene.add(floor);
      const bm = new T.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0x7c3aed, emissiveIntensity: .25, flatShading: true, metalness: .35, roughness: .45 }); B.position.set(0, 2.6, -9);
      const body = new T.Mesh(new T.IcosahedronGeometry(2.4, 1), bm); B.add(body); const r1 = new T.Mesh(new T.TorusGeometry(3.6, .13, 8, 56), new T.MeshBasicMaterial({ color: 0xffffff })), r2 = r1.clone(); r2.rotation.x = 1.2; B.add(r1, r2);
      [-1, 1].forEach(s => { const e = new T.Mesh(new T.SphereGeometry(.38, 16, 12), new T.MeshBasicMaterial({ color: 0xff3b3b })); e.position.set(s * .95, 1.15, 2); B.add(e); const h = new T.Mesh(new T.ConeGeometry(.5, 1.9, 6), bm); h.position.set(s * 1.5, 2.6, 0); h.rotation.z = -s * .45; B.add(h); });
      const screen = G3.plane(2.2, 2.2, G3.iconTex('bulb')); screen.position.set(0, -.25, 2.35); B.add(screen); S.scene.add(B);
      const cols = [0x7c3aed, 0xf97316, 0xef4444]; let hurt = 0; boss = { B, bm, screen, hit() { hurt = 1; }, setImg(k) { screen.material.map = G3.iconTex(k || 'bulb'); screen.material.needsUpdate = true; } };
      S.onFrame = dt => { B.position.y = 2.6 + Math.sin(S.t * 1.6) * .3; body.rotation.y += dt * .25; r1.rotation.z += dt; r2.rotation.y += dt * 1.3; hurt = Math.max(0, hurt - dt * 3); bm.emissiveIntensity = .25 + hurt * 1.2; B.scale.setScalar(Math.max(.01, (.35 + .65 * Math.max(R.hp, 0)) * (1 + hurt * .12))); const c = R.hp > .66 ? cols[0] : R.hp > .33 ? cols[1] : cols[2]; bm.color.set(c); bm.emissive.set(c); };
      S.start();
    }
    function bossHit(share) {
      if (!S || !boss) return; const T = THREE;
      if (share >= .4) { for (let i = 0; i < 3; i++) setTimeout(() => { G3.sfx.shoot(); const m = new T.Mesh(new T.SphereGeometry(.35, 12, 10), new T.MeshBasicMaterial({ color: 0x22d3ee })); m.position.set(0, -.4, 3); S.scene.add(m); const to = boss.B.position.clone().add(new T.Vector3(0, 0, 2.2)), from = m.position.clone(); S.tween(.45, k => m.position.lerpVectors(from, to, k), null, () => { S.scene.remove(m); S.burst(to, 0x22d3ee, 30, 7); boss.hit(); }); }, i * 130); }
      else { G3.sfx.boom(); S.shakeNow(.5); S.burst(boss.B.position.clone(), 0xff4d4d, 50, 8); }
    }

    /* Сұрақ */
    async function next() {
      if (R.qi + 1 >= qs.length) return finish();
      R.qi++; const q = qs[R.qi]; R.qStart = Date.now(); await pub('q');
      if (boss) boss.setImg(q.img); if (S) { S.question(`${R.qi + 1}/${qs.length} · ${q.q}`, q.img); S.flash(''); }
      $('#hNext').disabled = true; $('#hNext').textContent = 'Келесі →'; paintOpts(null);
    }
    function paintOpts(counts) {
      const q = qs[R.qi]; const html = `<div class="lv-opts">${q.o.map((o, i) => `<div class="lv-opt c${i} ${R.status === 'reveal' ? (i === q.a ? 'ok' : 'dim') : ''}"><b>${'ABCD'[i]}</b><span>${esc(o)}</span>${counts ? `<span class="cnt">${counts[i] || 0}</span>` : ''}</div>`).join('')}</div>`;
      if (S) S.foot.innerHTML = html;
    }
    async function loop() {
      const pl = await L.get(code, 'players') || {}; R.players = pl; const ids = Object.keys(pl); $('#hPl').textContent = ids.length + ' ойыншы';
      if (R.status === 'q') {
        const left = limit - (Date.now() - R.qStart) / 1000, answered = ids.filter(id => pl[id].ans && pl[id].ans[R.qi]).length;
        $('#hAns').textContent = `Жауап: ${answered}/${ids.length} · ${Math.max(0, Math.ceil(left))} с`; if (S) S.timer(left / limit);
        if (left <= 0 || (ids.length && answered >= ids.length)) revealNow(pl);
      } else if (R.status === 'reveal' && R.auto && Date.now() - R.revAt > 6000) next();
    }
    async function revealNow(pl) {
      if (R.status !== 'q') return; R.status = 'reveal'; R.revAt = Date.now(); const q = qs[R.qi];
      const res = L.score(R.rows, pl, R.qi, q.a, limit * 1000); R.share = res.n ? res.right / res.n : 0; R.hp = Math.max(0, R.hp - R.share * 1.25 / qs.length);
      const counts = {}; Object.values(pl).forEach(p => { const a = p.ans && p.ans[R.qi]; if (a) counts[a[0]] = (counts[a[0]] || 0) + 1; });
      const rows = Object.values(R.rows).sort((a, b) => b.score - a.score), tm = L.teams(R.rows, mode);
      await L.put(code, 'board', { rows: rows.slice(0, 40), teams: tm, right: res.right, n: res.n, qi: R.qi, hp: Math.round(R.hp * 100) });
      await pub('reveal'); if (S) { S.timer(null); S.toast(`✅ Дұрыс жауап: <b>${esc(q.o[q.a])}</b> · ${res.right}/${res.n} студент`, 'ok', 5000); S.$('[data-stage]').textContent = `Бастықтың күші: ${Math.round(R.hp * 100)}%`; }
      bossHit(R.share); paintOpts(counts);
      $('#hBoard').innerHTML = '<h4>🏆 Жеке рейтинг</h4>' + board(rows.slice(0, 5)); $('#hTeams').innerHTML = tm ? `<h4>${mode === 'groups' ? '🎓 Топтар (орташа ұпай)' : '👥 Командалар (орташа ұпай)'}</h4>` + teamsBoard(tm) : `<h4>Бастықтың күші</h4><div class="g3-hp" style="height:14px"><i style="width:${Math.round(R.hp * 100)}%;display:block;height:100%;background:linear-gradient(90deg,#ef4444,#f97316)"></i></div>`;
      $('#hNext').disabled = false; $('#hNext').textContent = R.qi + 1 >= qs.length ? 'Қорытынды →' : 'Келесі →';
    }
    async function finish() {
      clearInterval(tick); const rows = Object.values(R.rows).sort((a, b) => b.score - a.score), tm = L.teams(R.rows, mode), win = R.hp <= 0.001;
      await L.put(code, 'board', { rows: rows.slice(0, 60), teams: tm, final: true, hp: Math.round(R.hp * 100), win, qi: R.qi }); await pub('end', { win });
      if (S && boss) { if (win) { G3.sfx.win(); for (let i = 0; i < 6; i++) setTimeout(() => S.burst(boss.B.position.clone(), [0x22d3ee, 0xf472b6, 0xfacc15][i % 3], 80, 11), i * 140); S.tween(1.1, k => boss.B.scale.setScalar(Math.max(.01, (.35 + .65 * R.hp) * (1 - k)))); } S.question(win ? '🎉 Сынып бастықты жеңді!' : `Бастық аман қалды (${Math.round(R.hp * 100)}%). Келесі жолы жеңеміз!`, win ? 'bulb' : 'robot'); }
      const top = rows.slice(0, 3), pod = [top[1], top[0], top[2]].map((r, i) => r ? `<div class="p${[2, 1, 3][i]}"><div style="background:none;padding:0;min-height:0"><b style="font-size:1.6rem">${medal([1, 0, 2][i])}</b></div><div style="background:none;padding:0;min-height:0"><b>${esc(r.name)}</b></div><div style="background:none;padding:0;min-height:0">${r.score}</div></div>` : '').join('');
      if (S) S.foot.innerHTML = `<div class="lv-pod">${pod}</div>`;
      $('#hBoard').innerHTML = '<h4>🏆 Қорытынды рейтинг</h4>' + board(rows.slice(0, 15)); $('#hTeams').innerHTML = tm ? `<h4>${mode === 'groups' ? '🎓 Топтар турнирі' : '👥 Командалар'}</h4>` + teamsBoard(tm) : `<h4>Нәтиже</h4><p>${win ? 'Бастық жеңілді 🎉' : 'Бастық аман қалды'}</p>`;
      $('#hNext').textContent = 'Жаңа жарыс'; $('#hNext').disabled = false; $('#hNext').onclick = () => { stopAll(); host(); };
    }
  }

  /* =====================  СТУДЕНТ (ОЙЫНШЫ)  ===================== */
  function play() {
    $('#lead').textContent = 'Оқытушы берген кодты енгізіңіз не QR сканерлеңіз. Сұрақтарға жылдам әрі дұрыс жауап беріңіз — бастықты бірге жеңеміз.';
    const wantRoom = (params.get('room') || '').toUpperCase();
    root.innerHTML = `${warn()}<div class="card lv-card"><h3 style="margin-top:0">Жарысқа қосылу</h3><input class="field" id="jCode" maxlength="5" placeholder="КОД" value="${esc(wantRoom)}" style="text-align:center;font:800 2rem var(--mono);letter-spacing:.3em;text-transform:uppercase" aria-label="Бөлме коды" autocomplete="off"><div class="msg" id="jMsg" role="status"></div><button class="btn" id="jGo" style="width:100%;margin-top:10px">Қосылу</button><p style="font-size:.85rem;color:var(--muted);margin:12px 0 0">Атың: <b>${esc(me.fullname)}</b> · ${esc(me.group || '')}</p></div>`;
    $('#jGo').onclick = join; $('#jCode').addEventListener('keydown', e => { if (e.key === 'Enter') join(); }); if (wantRoom.length === 5) join();
  }
  async function join() {
    const code = $('#jCode').value.trim().toUpperCase(); if (code.length !== 5) { $('#jMsg').textContent = 'Код 5 таңбадан тұрады.'; $('#jMsg').className = 'msg err'; return; }
    const st = await L.get(code, 'state'); if (!st) { $('#jMsg').textContent = 'Бөлме табылмады. Кодты тексеріңіз.'; $('#jMsg').className = 'msg err'; return; }
    const sid = String(me.id).replace(/[^A-Za-z0-9]/g, ''); const P = { name: me.fullname, group: me.group || '', team: '', joined: Date.now(), ans: {} };
    const old = await L.get(code, 'players/' + sid); if (old && old.ans) P.ans = old.ans, P.team = old.team || '';
    await L.put(code, 'players/' + sid, P);
    let seenRev = -1, qSeen = 0, myQi = -2, locked = false, timer = 0, awarded = false, noted = -1;
    const save = () => L.put(code, 'players/' + sid, P);
    const view = html => { root.innerHTML = `<div class="card lv-card" style="${html.wide ? 'max-width:760px' : ''}">${html.h || html}</div>`; };
    const poll = setInterval(async () => {
      const s = await L.get(code, 'state'); if (!s) { clearInterval(poll); view('<h3>Бөлме жабылды</h3><a class="btn" href="live.html">Басқа жарыс</a>'); return; }
      if (s.rev === seenRev) return; seenRev = s.rev;
      if (s.status === 'lobby') {
        const teams = s.mode === 'teams' ? `<p>Командаңды таңда:</p><div class="lv-team">${(s.teams || []).map((t, i) => `<button data-t="${esc(t)}" class="${P.team === t ? 'on' : ''}" style="border-color:${TEAMS[i][1]}">${esc(t)}</button>`).join('')}</div>` : s.mode === 'groups' ? `<p>Командаң: <b>${esc(me.group || '—')}</b> тобы</p>` : '';
        view(`<div style="font-size:3rem">⏳</div><h3>${esc(s.title)}</h3><p>Қосылдың, <b>${esc(me.fullname)}</b>! Оқытушы бастауын күтіңіз…</p>${teams}`);
        root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { P.team = b.dataset.t; save(); root.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); });
        if (s.mode === 'teams' && !P.team) { P.team = s.teams[Math.floor(Math.random() * s.teams.length)]; save(); root.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x.dataset.t === P.team)); }
      } else if (s.status === 'q') {
        myQi = s.qi; qSeen = Date.now(); locked = !!P.ans[s.qi]; const q = s.q;
        const paint = chosen => view({ wide: true, h: `<div style="display:flex;justify-content:space-between;align-items:center"><span class="pill b">${s.qi + 1}/${s.total}</span><span class="lv-timer" id="jT">${s.limit}</span></div>${q.img && window.TopicArt ? `<img src="${TopicArt.uri(q.img)}" alt="" style="width:72px;height:72px;border-radius:18px;margin:10px 0" draggable="false">` : ''}<div class="lv-big">${esc(q.q)}</div><div class="lv-opts">${q.o.map((o, i) => `<button class="lv-opt c${i} ${chosen !== null && chosen !== i ? 'dim' : ''}" data-o="${i}" ${chosen !== null ? 'disabled' : ''}><b>${'ABCD'[i]}</b><span>${esc(o)}</span></button>`).join('')}</div>${chosen !== null ? '<p style="margin-top:12px">✅ Жауап қабылданды. Қалғандарын күтіңіз…</p>' : ''}` });
        const chosen0 = P.ans[s.qi] ? P.ans[s.qi][0] : null; paint(chosen0);
        root.onclick = e => { const b = e.target.closest('[data-o]'); if (!b || locked) return; locked = true; const i = +b.dataset.o; P.ans[s.qi] = [i, Date.now() - qSeen]; save(); G3 && G3.sfx && G3.sfx.tick(); paint(i); };
        clearInterval(timer); timer = setInterval(() => { const el = $('#jT'); if (!el) return; const left = Math.max(0, s.limit - Math.round((Date.now() - qSeen) / 1000)); el.textContent = left; if (left <= 0) clearInterval(timer); }, 300);
      } else if (s.status === 'reveal') {
        clearInterval(timer); root.onclick = null; const b = await L.get(code, 'board') || { rows: [] }, a = P.ans[s.qi], ok = !!a && a[0] === s.ans, rows = b.rows || [], rank = rows.findIndex(r => r.sid === sid), me2 = rows[rank];
        if (noted !== s.qi) { noted = s.qi; if (a && window.Weak && s.q) Weak.noteQ({ qid: s.q.qid, subj: s.q.subj, q: s.q.q }, ok); }
        view(`<div style="font-size:3.4rem">${a ? (ok ? '✅' : '❌') : '⏱️'}</div><h3>${a ? (ok ? 'Дұрыс!' : 'Қате') : 'Жауап бермедің'}</h3>${ok && me2 ? `<p style="font-size:1.4rem;font-weight:800;color:var(--green)">+${me2.last}</p>` : ''}<p>Дұрыс жауап: <b>${esc(s.q.o[s.ans])}</b></p><div style="margin:12px 0;padding:10px;border-radius:12px;background:var(--surface-2)">Ұпайың: <b>${me2 ? me2.score : 0}</b>${rank >= 0 ? ` · Орның: <b>${rank + 1}</b>` : ''}${me2 && me2.streak > 1 ? ` · 🔥 ${me2.streak} қатар` : ''}</div><p style="color:var(--muted)">Бастықтың күші: ${s.hp}%</p>`);
      } else if (s.status === 'end') {
        clearInterval(timer); clearInterval(poll); root.onclick = null; const b = await L.get(code, 'board') || { rows: [] }, rows = b.rows || [], rank = rows.findIndex(r => r.sid === sid), me2 = rows[rank];
        const xp = Math.min(70, Math.round((me2 ? me2.score : 0) / 250) + 10 + (s.win ? 10 : 0));
        if (!awarded && !localStorage.getItem('portal_live_done_' + code)) { awarded = true; localStorage.setItem('portal_live_done_' + code, '1'); GC.award(xp, 'live жарыс'); if (window.LB) LB.add(xp, 'live'); }
        view(`<div style="font-size:3.4rem">${s.win ? '🎉' : '🏁'}</div><h3>${s.win ? 'Сынып бастықты жеңді!' : 'Жарыс аяқталды'}</h3><p style="font-size:1.1rem">Орның: <b>${rank >= 0 ? medal(rank) : '—'}</b> · Ұпай: <b>${me2 ? me2.score : 0}</b></p><p>+${xp} XP алдың</p>${b.teams ? `<div style="text-align:left" class="card lv-board">${teamsBoard(b.teams)}</div>` : ''}<div style="text-align:left;margin-top:10px" class="card lv-board">${board(rows.slice(0, 8))}</div><a class="btn" href="live.html" style="margin-top:12px">Жаңа жарыс</a> <a class="btn ghost" href="jolym.html" style="margin-top:12px">Менің жолым</a>`);
      }
    }, 800);
    view('<div style="font-size:3rem">⏳</div><h3>Қосылуда…</h3>');
  }

  isT ? host() : play(); reveal();
})();
