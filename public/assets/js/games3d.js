/* 5 үшөлшемді (3D) ойын — әрқайсысы 3 кезеңнен тұрады және пән/тақырып пакетіне байланысты:
   Неон жолы, Ғарыш ұшқышы, Кристалл лабиринті, Бастықпен шайқас, 3D жад кубтары.
   Сұрақтар GameCore.questions(), суреттер TopicArt арқылы алынады. */
(function () {
  'use strict';
  const PG = window.PortalGames, GC = window.GameCore, G3 = window.G3, TA = window.TopicArt; if (!PG || !GC || !G3) return;
  const { esc } = Portal, shuffle = GC.shuffle, sfx = G3.sfx;
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const COL = [0x22d3ee, 0xa78bfa, 0xf472b6, 0xfacc15], HEX = ['#22d3ee', '#a78bfa', '#f472b6', '#facc15'];

  /* Сұрақтар тізбегі: жеткіліксіз болса, қайта араластырып толтырады */
  function seq(pack, total) {
    let pool = GC.questions(pack); if (pool.length < 4) return null; const out = []; let cur = [];
    while (out.length < total) { if (!cur.length) cur = GC.questions(pack); out.push(cur.pop()); } return out;
  }
  const fail = (ctx, e) => { ctx.mount.innerHTML = `<div class="empty"><i class="fa-solid fa-triangle-exclamation"></i><h3>3D ойын іске қосылмады</h3><p>${esc(e.message || e)}</p><button class="btn ghost" data-act="menu">Ойындар тізіміне</button></div>`; ctx.mount.onclick = ev => { if (ev.target.closest('[data-act]')) ctx.menu(); }; };
  const prep = async (ctx, total, cfg) => {
    const qs = seq(ctx.pack, total); if (!qs) { PG.lack(ctx, 'кемінде 4 термин немесе сұрақ'); return null; }
    try { const S = await G3.shell(ctx, cfg); G3.last = { S, qs }; return { S, qs }; } catch (e) { fail(ctx, e); return null; }
  };
  const stars = (ok, n) => ok >= n ? 3 : ok >= n * .6 ? 2 : 1;
  function finish(ctx, S, r) {
    S.dispose();
    const pct = r.max ? Math.round(r.score / r.max * 100) : 0, st = r.win ? stars(r.score, r.max) : 0;
    PG.finish(ctx, { game: r.game, score: r.score, max: r.max, xp: r.xp, perfect: r.win && r.score >= r.max, emoji: r.win ? (st === 3 ? '🏆' : '🚀') : '💥', title: r.win ? r.title : 'Ойын аяқталды', lines: [r.win ? `Барлық 3 кезеңнен өттіңіз! ${'⭐'.repeat(st)}${'☆'.repeat(3 - st)}` : `Өмірлер таусылды: ${r.score}/${r.max} дұрыс жауап. Қайтадан көріңіз!`, ...(r.lines || [])] });
  }
  const feedback = (S, q, ok, chosenText) => {
    const ans = q.o[q.a]; if (window.Weak) Weak.noteQ(q, ok);
    S.toast(ok ? `✅ <b>Дұрыс!</b> ${esc(q.ex || '')}` : `❌ <b>Қате.</b> Дұрыс жауап: <b>${esc(ans)}</b>${q.ex ? '<br><small>' + esc(q.ex) + '</small>' : ''}`, ok ? 'ok' : 'bad', 3200);
    if (ok) { sfx.ok(); S.flash('ok'); } else { sfx.bad(); S.flash('bad'); S.shakeNow(.55); }
  };
  const stageBg = (S, c) => { S.renderer.setClearColor(c); if (S.scene.fog) S.scene.fog.color.set(c); };

  /* ======================= 1. НЕОН ЖОЛЫ ======================= */
  async function runner(ctx) {
    const stages = [{ name: 'Қала көшесі', sub: 'Дұрыс жауап жазылған жолақпен жүгір', icon: '🏙️', speed: 11, bg: 0x050816, c: 0x22d3ee }, { name: 'Неон туннелі', sub: 'Жылдамдық артады', icon: '🌀', speed: 14.5, bg: 0x0b0620, c: 0xa78bfa }, { name: 'Финал жолы', sub: 'Ең жылдам кезең!', icon: '🏁', speed: 18, bg: 0x1a0612, c: 0xf472b6 }];
    const g = await prep(ctx, 9, { game: 'runner', color: '#22d3ee', lives: 3, controls: 'lr', stages }); if (!g) return; const { S, qs } = g, T = THREE;
    const LANES = [-4.5, -1.5, 1.5, 4.5];
    S.scene.fog = new T.Fog(0x050816, 25, 140); S.scene.add(new T.AmbientLight(0x8899ff, .8)); const sun = new T.DirectionalLight(0xffffff, .9); sun.position.set(4, 10, 6); S.scene.add(sun);
    const narrow = S.camera.aspect < 1.1; if (narrow) { S.camera.fov = 84; S.camera.updateProjectionMatrix(); } const camZ = narrow ? 12 : 8;
    S.camera.position.set(0, 4.6, camZ); S.camera.lookAt(0, 1.4, -10);
    const road = new T.Mesh(new T.PlaneGeometry(15, 700), new T.MeshStandardMaterial({ color: 0x0b1226, roughness: .95 })); road.rotation.x = -Math.PI / 2; road.position.z = -300; S.scene.add(road);
    const neon = new T.MeshBasicMaterial({ color: stages[0].c }), glowMats = [neon];
    [-7.4, 7.4].forEach(x => { const b = new T.Mesh(new T.BoxGeometry(.18, .3, 700), neon); b.position.set(x, .15, -300); S.scene.add(b); });
    const movers = [], dashM = new T.MeshBasicMaterial({ color: 0x334155 }), pilM = new T.MeshStandardMaterial({ color: 0x151b3a, emissive: stages[0].c, emissiveIntensity: .35 }); glowMats.push(pilM);
    [-3, 0, 3].forEach(x => { for (let i = 0; i < 28; i++) { const d = new T.Mesh(new T.BoxGeometry(.12, .02, 2.4), dashM); d.position.set(x, .02, -i * 8); S.scene.add(d); movers.push({ m: d, wrap: 224 }); } });
    [-10, 10].forEach(x => { for (let i = 0; i < 18; i++) { const h = rnd(3, 11), p = new T.Mesh(new T.BoxGeometry(2.2, h, 2.2), pilM); p.position.set(x + (x < 0 ? -rnd(0, 6) : rnd(0, 6)), h / 2, -i * 12); S.scene.add(p); movers.push({ m: p, wrap: 216 }); } });
    const sg = new T.BufferGeometry(), sp = new Float32Array(900); for (let i = 0; i < 300; i++) { sp[i * 3] = rnd(-90, 90); sp[i * 3 + 1] = rnd(12, 70); sp[i * 3 + 2] = rnd(-220, -20); } sg.setAttribute('position', new T.BufferAttribute(sp, 3)); S.scene.add(new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: .6, fog: false })));
    /* кеме */
    const ship = new T.Group(), body = new T.Mesh(new T.ConeGeometry(.7, 2.2, 6), new T.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0e7490, metalness: .5, roughness: .3 })); body.rotation.x = -Math.PI / 2; ship.add(body);
    const wing = new T.Mesh(new T.BoxGeometry(2.4, .1, .8), new T.MeshStandardMaterial({ color: 0x7c5cff, emissive: 0x3b2a99 })); wing.position.z = .5; ship.add(wing);
    const glow = new T.PointLight(0x22d3ee, 1.6, 12); glow.position.set(0, 1, 1); ship.add(glow); ship.position.set(0, .8, 0); S.scene.add(ship);
    let li = 1; const recolor = i => { const s = stages[i]; neon.color.set(s.c); pilM.emissive.set(s.c); stageBg(S, s.bg); ship.children[0].material.emissive.set(s.c === 0x22d3ee ? 0x0e7490 : s.c); glow.color.set(s.c); };
    G3.controls(S, (d) => { if (d === 'left') li = Math.max(0, li - 1); else if (d === 'right') li = Math.min(3, li + 1); }, { tap: true });
    /* қақпа */
    let gate = null, gateRes = null, speed = stages[0].speed;
    const makeGate = q => {
      const grp = new T.Group();
      q.o.forEach((o, k) => {
        const p = G3.plane(2.8, 2.3, G3.textTex(o, { tag: 'ABCD'[k], bg: '#12163a', bg2: '#1e1b4b', border: HEX[k], size: 44 })); p.position.set(LANES[k], 1.9, 0); grp.add(p); p.userData.k = k;
        const pad = new T.Mesh(new T.PlaneGeometry(2.9, 7), new T.MeshBasicMaterial({ color: COL[k], transparent: true, opacity: .18 })); pad.rotation.x = -Math.PI / 2; pad.position.set(LANES[k], .03, 3.5); grp.add(pad);
        [-1.5, 1.5].forEach(dx => { const post = new T.Mesh(new T.BoxGeometry(.12, 3.3, .12), new T.MeshBasicMaterial({ color: COL[k] })); post.position.set(LANES[k] + dx, 1.65, 0); grp.add(post); });
      });
      const top = G3.plane(3.6, 3.6, G3.iconTex(q.img)); top.position.set(0, 6.2, 0); grp.add(top); grp.userData = { q, top }; return grp;
    };
    const resolveNow = () => { gate.userData.done = true; const idx = LANES.reduce((b, x, i) => Math.abs(x - ship.position.x) < Math.abs(LANES[b] - ship.position.x) ? i : b, 0); gateRes && gateRes(idx); };
    S.onFrame = dt => {
      movers.forEach(o => { o.m.position.z += speed * dt; if (o.m.position.z > 14) o.m.position.z -= o.wrap; });
      ship.position.x += (LANES[li] - ship.position.x) * Math.min(1, dt * 11); ship.rotation.z = (ship.position.x - LANES[li]) * .22; ship.position.y = .8 + Math.sin(S.t * 6) * .06;
      S.camera.position.x += (ship.position.x * .4 - S.camera.position.x) * Math.min(1, dt * 5); S.camera.position.y = 4.6; S.camera.position.z = camZ; S.camera.lookAt(ship.position.x * .3, 1.4, -10);
      if (gate) { gate.position.z += speed * dt; gate.userData.top.position.y = 6.2 + Math.sin(S.t * 3) * .25; if (!gate.userData.done && gate.position.z >= -.2) resolveNow(); if (gate.position.z > 16) { S.scene.remove(gate); gate = null; } }
    };
    S.start();
    let qi = 0, correct = 0, combo = 0;
    for (let si = 0; si < 3; si++) {
      speed = stages[si].speed; recolor(si); await S.intro(si); if (S.dead) return;
      for (let k = 0; k < 3; k++) {
        const q = qs[qi++]; S.setStage(si, `${k + 1}/3`); S.question(q.q, q.img);
        gate = makeGate(q); gate.position.z = -speed * 6.6; S.scene.add(gate);
        const idx = await new Promise(r => { gateRes = r; }); if (S.dead) return;
        const ok = idx === q.a; feedback(S, q, ok);
        const gp = gate.children[idx * 4]; if (gp) { gp.material.color.set(ok ? 0x4ade80 : 0xf87171); S.burst(new T.Vector3(LANES[idx], 1.9, gate.position.z), ok ? 0x4ade80 : 0xf87171, 50, 7); }
        if (!ok) { const rp = gate.children[q.a * 4]; if (rp) rp.material.color.set(0x4ade80); }
        if (ok) { correct++; combo++; S.addScore(100 + (combo - 1) * 25); } else { combo = 0; S.lives--; S.hearts(); }
        await S.wait(1900); if (S.dead) return;
        if (S.lives <= 0) return finish(ctx, S, { game: 'runner', score: correct, max: qs.length, xp: 6 + correct * 3, win: false });
      }
      if (si < 2) { S.toast(`🏁 <b>${si + 1}-кезең аяқталды!</b>`, 'ok', 1400); await S.wait(1200); }
    }
    sfx.win(); finish(ctx, S, { game: 'runner', score: correct, max: qs.length, xp: 14 + correct * 5, win: true, title: 'Финишке жеттіңіз!', lines: [`Ұпай: ${S.score}`] });
  }

  /* ======================= 2. ҒАРЫШ ҰШҚЫШЫ ======================= */
  async function space(ctx) {
    const stages = [{ name: 'Сектор Альфа', sub: 'Дұрыс жауап жазылған астероидты ат', icon: '🪐', v: 2.3, bg: 0x050816, pc: '#6366f1' }, { name: 'Сектор Бета', sub: 'Астероидтар жылдамдайды', icon: '☄️', v: 3.1, bg: 0x0b0620, pc: '#ec4899' }, { name: 'Сектор Гамма', sub: 'Соңғы шайқас!', icon: '🌌', v: 3.9, bg: 0x160710, pc: '#f59e0b' }];
    const g = await prep(ctx, 9, { game: 'space', color: '#6366f1', lives: 3, controls: 'none', stages }); if (!g) return; const { S, qs } = g, T = THREE;
    S.scene.add(new T.AmbientLight(0x8899ff, .9)); const sun = new T.DirectionalLight(0xffffff, 1.1); sun.position.set(-5, 8, 5); S.scene.add(sun);
    S.camera.fov = 68; S.camera.updateProjectionMatrix(); S.camera.position.set(0, 0, 0); S.camera.lookAt(0, 0, -20);
    const N = 1400, sg = new T.BufferGeometry(), sa = new Float32Array(N * 3); for (let i = 0; i < N; i++) { sa[i * 3] = rnd(-130, 130); sa[i * 3 + 1] = rnd(-70, 70); sa[i * 3 + 2] = rnd(-220, 0); } sg.setAttribute('position', new T.BufferAttribute(sa, 3)); const stars = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: .55, sizeAttenuation: true })); S.scene.add(stars);
    const planetTex = c => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext('2d'); for (let i = 0; i < 12; i++) { x.fillStyle = `hsla(${(i * 23) % 360},60%,${38 + (i % 3) * 8}%,1)`; x.fillRect(0, i * 11, 256, 11); } x.globalAlpha = .35; x.fillStyle = c; x.fillRect(0, 0, 256, 128); return G3.tex(cv); };
    const planet = new T.Mesh(new T.SphereGeometry(16, 40, 28), new T.MeshStandardMaterial({ map: planetTex(stages[0].pc), roughness: .9 })); planet.position.set(-34, 9, -125); S.scene.add(planet);
    const ring = new T.Mesh(new T.TorusGeometry(25, .8, 2, 80), new T.MeshBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: .45 })); ring.rotation.x = 1.25; ring.position.copy(planet.position); S.scene.add(ring);
    const ship = new T.Group(), hull = new T.Mesh(new T.ConeGeometry(.8, 2.6, 6), new T.MeshStandardMaterial({ color: 0xe2e8f0, metalness: .6, roughness: .3, emissive: 0x1e293b })); hull.rotation.x = -Math.PI / 2; ship.add(hull);
    const wg = new T.Mesh(new T.BoxGeometry(3, .12, 1), new T.MeshStandardMaterial({ color: 0x6366f1, emissive: 0x312e81 })); wg.position.z = .7; ship.add(wg); const eng = new T.PointLight(0x38bdf8, 2, 10); eng.position.set(0, 0, 1.5); ship.add(eng); ship.position.set(0, -3.1, -7); S.scene.add(ship);
    const holo = G3.plane(4.2, 4.2, G3.iconTex('bulb'), { opacity: .92 }); holo.position.set(0, 5.5, -22); S.scene.add(holo);
    const ray = new T.Raycaster(), ndc = new T.Vector2(); let zStart = -26, targets = [], rocks = [], asteroidSpeed = stages[0].v, resolve = null, active = false, tx = 0;
    const rockGeo = () => { const g = new T.IcosahedronGeometry(2.1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = rnd(.85, 1.15); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
    const spawn = q => {
      rocks.forEach(r => S.scene.remove(r)); rocks = []; targets = []; const narrow = S.camera.aspect < 1.1, xs = narrow ? [-3.7, 3.7, -3.7, 3.7] : [-9.6, -3.2, 3.2, 9.6], ys = narrow ? [3.2, 1.2, -1.4, -3.4] : null;
      q.o.forEach((o, k) => {
        const grp = new T.Group(), rock = new T.Mesh(rockGeo(), new T.MeshStandardMaterial({ color: 0x57534e, roughness: .95, flatShading: true, emissive: COL[k], emissiveIntensity: .12 })); rock.userData.k = k; grp.add(rock);
        const lab = G3.plane(7, 3.5, G3.textTex(o, { tag: 'ABCD'[k], bg: '#12163a', bg2: '#1e1b4b', border: HEX[k], size: 46 })); lab.position.set(0, 0, 2.6); lab.userData.k = k; if (narrow) lab.scale.setScalar(.62); grp.add(lab);
        grp.position.set(xs[k] + (narrow ? 0 : rnd(-.8, .8)), ys ? ys[k] : rnd(-2.5, 3.6), -26 - (narrow ? 0 : rnd(0, 3))); zStart = -26; grp.userData = { k, spin: rnd(-.8, .8), rock, lab }; S.scene.add(grp); rocks.push(grp); targets.push(rock, lab);
      });
      holo.material.map = G3.iconTex(q.img); holo.material.needsUpdate = true; active = true;
    };
    const laser = (to, color) => { const geo = new T.BufferGeometry().setFromPoints([ship.position.clone().add(new T.Vector3(0, 0, -1.4)), to]), m = new T.LineBasicMaterial({ color, transparent: true }), l = new T.Line(geo, m); S.scene.add(l); let life = 1; S.spawn({ update(dt) { life -= dt * 5; m.opacity = Math.max(0, life); if (life <= 0) { S.scene.remove(l); geo.dispose(); m.dispose(); return false; } return true; } }); };
    const shoot = k => { if (!active || !resolve) return; const r = rocks.find(x => x.userData.k === k); if (!r) return; active = false; sfx.shoot(); laser(r.position.clone(), 0x4ade80); const f = resolve; resolve = null; setTimeout(() => f(k), 160); };
    S.view.addEventListener('pointerdown', e => { if (e.target.closest('.g3-ov')) return; const b = S.view.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, S.camera); const h = ray.intersectObjects(targets, false)[0]; if (h) shoot(h.object.userData.k); });
    S.view.addEventListener('pointermove', e => { const b = S.view.getBoundingClientRect(); tx = ((e.clientX - b.left) / b.width * 2 - 1) * 6; });
    const kd = e => { const i = '1234'.indexOf(e.key); if (i >= 0) shoot(i); }; document.addEventListener('keydown', kd); S.hold(() => document.removeEventListener('keydown', kd));
    S.onFrame = dt => {
      const sa2 = sg.attributes.position.array; for (let i = 0; i < N; i++) { sa2[i * 3 + 2] += 14 * dt; if (sa2[i * 3 + 2] > 2) sa2[i * 3 + 2] -= 222; } sg.attributes.position.needsUpdate = true;
      planet.rotation.y += dt * .05; ring.rotation.z += dt * .03; ship.position.x += (tx - ship.position.x) * Math.min(1, dt * 6); ship.rotation.z = (tx - ship.position.x) * -.12; holo.position.y = 5.5 + Math.sin(S.t * 2) * .3; holo.rotation.y = Math.sin(S.t) * .25;
      if (active) { rocks.forEach(r => { r.position.z += asteroidSpeed * dt; r.userData.rock.rotation.x += r.userData.spin * dt; r.userData.rock.rotation.y += r.userData.spin * dt * .7; }); S.timer(1 - Math.min(1, (rocks[0].position.z - zStart + 3) / (-9.5 - zStart + 3))); if (rocks[0].position.z > -9.5 && resolve) { active = false; const f = resolve; resolve = null; f(-1); } }
    };
    S.start(); let qi = 0, correct = 0, combo = 0;
    for (let si = 0; si < 3; si++) {
      asteroidSpeed = stages[si].v; stageBg(S, stages[si].bg); planet.material.map = planetTex(stages[si].pc); planet.material.needsUpdate = true; await S.intro(si, '<p class="g3-hint">🖱️ Дұрыс жауап жазылған астероидқа бас (не 1–4 пернесі)</p>'); if (S.dead) return;
      for (let k = 0; k < 3; k++) {
        const q = qs[qi++]; S.setStage(si, `${k + 1}/3`); S.question(q.q, q.img); spawn(q);
        const idx = await new Promise(r => { resolve = r; }); if (S.dead) return; S.timer(null);
        const ok = idx === q.a, hit = rocks.find(r => r.userData.k === (idx >= 0 ? idx : q.a)), right = rocks.find(r => r.userData.k === q.a);
        if (hit) { S.burst(hit.position.clone().setZ(hit.position.z + 1), ok ? 0x4ade80 : 0xf87171, 70, 9); sfx.boom(); S.scene.remove(hit); }
        if (!ok && right && right !== hit) right.userData.lab.material.color.set(0x4ade80);
        if (idx < 0) rocks.forEach(r => { if (r !== hit) S.burst(r.position.clone(), 0xf87171, 30, 6); });
        feedback(S, q, ok); if (ok) { correct++; combo++; S.addScore(100 + (combo - 1) * 25); } else { combo = 0; S.lives--; S.hearts(); }
        await S.wait(2000); if (S.dead) return; rocks.forEach(r => S.scene.remove(r)); rocks = []; targets = [];
        if (S.lives <= 0) return finish(ctx, S, { game: 'space', score: correct, max: qs.length, xp: 6 + correct * 3, win: false });
      }
      if (si < 2) { S.toast(`🌠 <b>${si + 1}-сектор тазаланды!</b>`, 'ok', 1400); await S.wait(1200); }
    }
    sfx.win(); finish(ctx, S, { game: 'space', score: correct, max: qs.length, xp: 14 + correct * 5, win: true, title: 'Галактика құтқарылды!', lines: [`Ұпай: ${S.score}`] });
  }

  /* ======================= 3. КРИСТАЛЛ ЛАБИРИНТІ ======================= */
  function genMaze(w, h) {
    const cs = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => ({ x, y, n: 1, e: 1, s: 1, w: 1, v: 0 }))), st = [cs[0][0]]; cs[0][0].v = 1;
    const D = [['n', 0, -1, 's'], ['e', 1, 0, 'w'], ['s', 0, 1, 'n'], ['w', -1, 0, 'e']];
    while (st.length) {
      const c = st[st.length - 1], nb = []; D.forEach(([d, dx, dy, o]) => { const nx = c.x + dx, ny = c.y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && !cs[ny][nx].v) nb.push([d, o, cs[ny][nx]]); });
      if (!nb.length) { st.pop(); continue; } const [d, o, n] = pick(nb); c[d] = 0; n[o] = 0; n.v = 1; st.push(n);
    }
    for (let i = 0; i < Math.floor(w * h / 5); i++) { const c = cs[Math.floor(rnd(0, h))][Math.floor(rnd(0, w))], [d, dx, dy, o] = pick(D), nx = c.x + dx, ny = c.y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h) { c[d] = 0; cs[ny][nx][o] = 0; } }
    return cs;
  }
  async function maze(ctx) {
    const stages = [{ name: 'Кіші лабиринт', sub: '3 кристалды жина, порталға жет', icon: '🧭', w: 6, h: 6, k: 3, bg: 0x050816 }, { name: 'Орта лабиринт', sub: '4 кристалл', icon: '🗺️', w: 8, h: 8, k: 4, bg: 0x0a0720 }, { name: 'Үлкен лабиринт', sub: '5 кристалл — ең қиын жол', icon: '🌋', w: 10, h: 10, k: 5, bg: 0x14060e }];
    const g = await prep(ctx, 12, { game: 'maze', color: '#a78bfa', lives: 4, controls: 'dpad', stages }); if (!g) return; const { S, qs } = g, T = THREE, CS = 4;
    const pool = qs.slice(); const nextQ = () => pool.length ? pool.pop() : seq(ctx.pack, 1)[0];
    S.scene.add(new T.AmbientLight(0x8a8fd8, .75)); const hemi = new T.HemisphereLight(0xa5b4fc, 0x1e1b4b, .6); S.scene.add(hemi);
    const plight = new T.PointLight(0xc4b5fd, 2.2, 26); S.scene.add(plight);
    S.camera.fov = 55; S.camera.updateProjectionMatrix();
    const wallMat = new T.MeshStandardMaterial({ color: 0x3730a3, emissive: 0x1e1b4b, roughness: .6 }), capMat = new T.MeshBasicMaterial({ color: 0x818cf8 });
    const gridTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#0b1026'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#1e2a5e'; x.lineWidth = 3; x.strokeRect(0, 0, 128, 128); const t = G3.tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
    const player = new T.Mesh(new T.SphereGeometry(.85, 24, 18), new T.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: .8, roughness: .2 })); player.position.y = .9; S.scene.add(player);
    let level = null, pos = { x: 0, y: 0 }, moving = false, busy = false, keys = 0, K = 0, correct = 0, stageDone = null, crystals = [], exit = null, cam = new T.Vector3();
    const cellPos = (x, y) => new T.Vector3(x * CS, 0, y * CS);
    const clear = () => { if (level) S.scene.remove(level); level = new T.Group(); S.scene.add(level); crystals = []; exit = null; };
    function build(st) {
      clear(); const { w, h } = st, cells = genMaze(w, h); stageBg(S, st.bg); S.scene.fog = new T.Fog(st.bg, 22, 62);
      const floor = new T.Mesh(new T.PlaneGeometry(w * CS + 12, h * CS + 12), new T.MeshStandardMaterial({ map: gridTex, roughness: .9 })); gridTex.repeat.set(w * 1.5 + 3, h * 1.5 + 3); floor.rotation.x = -Math.PI / 2; floor.position.set((w - 1) * CS / 2, 0, (h - 1) * CS / 2); level.add(floor);
      const hz = new T.BoxGeometry(CS + .5, 2.6, .5), vt = new T.BoxGeometry(.5, 2.6, CS + .5), add = (g, x, z) => { const m = new T.Mesh(g, wallMat); m.position.set(x, 1.3, z); level.add(m); const cap = new T.Mesh(g === hz ? new T.BoxGeometry(CS + .5, .08, .56) : new T.BoxGeometry(.56, .08, CS + .5), capMat); cap.position.set(x, 2.64, z); level.add(cap); };
      cells.forEach(row => row.forEach(c => { const cx = c.x * CS, cz = c.y * CS; if (c.s) add(hz, cx, cz + CS / 2); if (c.e) add(vt, cx + CS / 2, cz); if (c.y === 0 && c.n) add(hz, cx, cz - CS / 2); if (c.x === 0 && c.w) add(vt, cx - CS / 2, cz); }));
      /* BFS қашықтық */
      const dist = Array.from({ length: h }, () => Array(w).fill(-1)); dist[0][0] = 0; const qq = [[0, 0]]; while (qq.length) { const [x, y] = qq.shift(), c = cells[y][x]; [['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]].forEach(([d, dx, dy]) => { const nx = x + dx, ny = y + dy; if (!c[d] && nx >= 0 && ny >= 0 && nx < w && ny < h && dist[ny][nx] < 0) { dist[ny][nx] = dist[y][x] + 1; qq.push([nx, ny]); } }); }
      const all = []; cells.forEach(r => r.forEach(c => all.push(c))); all.sort((a, b) => dist[b.y][b.x] - dist[a.y][a.x]); const ex = all[0];
      const cand = shuffle(all.filter(c => dist[c.y][c.x] > 3 && c !== ex)), chosen = []; cand.forEach(c => { if (chosen.length < st.k && chosen.every(o => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) > 2)) chosen.push(c); }); while (chosen.length < st.k) chosen.push(cand[chosen.length]);
      chosen.forEach((c, i) => {
        const q = nextQ(), grp = new T.Group(), cr = new T.Mesh(new T.OctahedronGeometry(.95), new T.MeshStandardMaterial({ color: COL[i % 4], emissive: COL[i % 4], emissiveIntensity: .55, roughness: .15, metalness: .3, transparent: true, opacity: .95 })); grp.add(cr);
        const ic = G3.plane(1.9, 1.9, G3.iconTex(q.img)); ic.position.y = 2.1; ic.rotation.x = -.5; grp.add(ic); const pl = new T.PointLight(COL[i % 4], 1.1, 7); pl.position.y = 1; grp.add(pl);
        grp.position.copy(cellPos(c.x, c.y)); grp.position.y = 1.2; level.add(grp); crystals.push({ x: c.x, y: c.y, q, grp, cr, got: false, i });
      });
      const ring = new T.Mesh(new T.TorusGeometry(1.35, .2, 12, 40), new T.MeshStandardMaterial({ color: 0x64748b, emissive: 0x334155 })); ring.rotation.x = Math.PI / 2; const disc = new T.Mesh(new T.CircleGeometry(1.2, 32), new T.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: .55 })); disc.rotation.x = -Math.PI / 2; disc.position.y = .06;
      const eg = new T.Group(); eg.add(ring, disc); eg.position.copy(cellPos(ex.x, ex.y)); eg.position.y = .5; level.add(eg); exit = { x: ex.x, y: ex.y, ring, disc, eg };
      level.userData.cells = cells; busy = false; moving = false; pos = { x: 0, y: 0 }; player.position.set(0, .9, 0); keys = 0; K = st.k; cam.set(0, 0, 0);
      S.camera.position.set(0, 21, 13); S.camera.lookAt(0, 0, 0);
    }
    const hud = () => S.setStage(si, `🔑 ${keys}/${K}`); let si = 0;
    const canGo = (x, y, d) => { const c = level.userData.cells[y][x]; return !c[{ up: 'n', down: 's', left: 'w', right: 'e' }[d]]; };
    function tryMove(d) {
      if (moving || busy || S.dead || !level) return; if (!canGo(pos.x, pos.y, d)) { sfx.tick(); return; }
      const dx = d === 'left' ? -1 : d === 'right' ? 1 : 0, dy = d === 'up' ? -1 : d === 'down' ? 1 : 0, from = { x: pos.x, y: pos.y }; pos = { x: pos.x + dx, y: pos.y + dy }; moving = true; sfx.step();
      S.tween(.15, k => { player.position.x = (from.x + dx * k) * CS; player.position.z = (from.y + dy * k) * CS; player.position.y = .9 + Math.sin(k * Math.PI) * .25; }, null, () => { moving = false; arrive(from); });
    }
    async function arrive(from) {
      const c = crystals.find(k => !k.got && k.x === pos.x && k.y === pos.y);
      if (c) {
        busy = true; const ov = S.$('[data-ov]'), q = c.q; let locked = false;
        S.question(null); ov.innerHTML = `<div class="g3-card g3-qcard">${PG.qCard(q, null, false)}</div>`; ov.classList.add('on');
        const idx = await new Promise(res => { ov.onclick = e => { const b = e.target.closest('[data-o]'); if (b && !locked) { locked = true; res(+b.dataset.o); } }; }); if (S.dead) return;
        const ok = idx === q.a; if (window.Weak) Weak.noteQ(q, ok); ov.innerHTML = `<div class="g3-card g3-qcard">${PG.qCard(q, null, true, idx)}<p class="g3-ex">${ok ? '✅' : '❌'} ${esc(q.ex || '')}</p></div>`; ok ? (sfx.ok(), S.flash('ok')) : (sfx.bad(), S.flash('bad'), S.shakeNow(.4));
        await S.wait(1700); if (S.dead) return; ov.classList.remove('on'); ov.innerHTML = ''; ov.onclick = null;
        if (ok) { c.got = true; keys++; correct++; S.addScore(100 + keys * 20); S.burst(c.grp.position.clone(), COL[c.i % 4], 60, 8); S.tween(.5, k => c.grp.scale.setScalar(1 - k), null, () => c.grp.visible = false); if (keys >= K) { exit.ring.material.color.set(0x22c55e); exit.ring.material.emissive.set(0x16a34a); exit.disc.material.color.set(0x4ade80); S.toast('🔓 <b>Портал ашылды!</b> Оған жет.', 'ok', 2400); } }
        else { S.lives--; S.hearts(); c.q = nextQ(); c.grp.children[1].material.map = G3.iconTex(c.q.img); c.grp.children[1].material.needsUpdate = true; pos = { x: from.x, y: from.y }; player.position.set(from.x * CS, .9, from.y * CS); }
        hud(); busy = false; if (S.lives <= 0) stageDone && stageDone('dead'); return;
      }
      if (exit && pos.x === exit.x && pos.y === exit.y) { if (keys >= K) { busy = true; sfx.stage(); stageDone && stageDone('ok'); } else { S.toast(`🔒 Порталды ашу үшін ${K - keys} кристалл жетіспейді`, 'bad', 1800); } }
    }
    G3.controls(S, d => tryMove(d), { vertical: true });
    G3.last.dbg = { cells: () => level.userData.cells, pos: () => pos, crystals: () => crystals, exit: () => exit, busy: () => busy, moving: () => moving };
    S.onFrame = dt => {
      if (!level) return; crystals.forEach(c => { if (!c.got) { c.cr.rotation.y += dt * 1.6; c.grp.position.y = 1.2 + Math.sin(S.t * 2 + c.i) * .22; } }); if (exit) { exit.ring.rotation.z += dt * (keys >= K ? 3 : .6); exit.eg.position.y = .5 + Math.sin(S.t * 2) * .08; }
      plight.position.set(player.position.x, 4, player.position.z); cam.lerp(new T.Vector3(player.position.x, 0, player.position.z), Math.min(1, dt * 4)); S.camera.position.set(cam.x, 20, cam.z + 12.5); S.camera.lookAt(cam.x, 0, cam.z - .5);
    };
    S.start();
    for (si = 0; si < 3; si++) {
      build(stages[si]); S.setStage(si); await S.intro(si, '<p class="g3-hint">⌨️ ←↑↓→ / WASD · 📱 сырғыту не ◀▲▼▶ батырмалары</p>'); if (S.dead) return; hud(); S.question(null);
      const r = await new Promise(res => { stageDone = res; }); if (S.dead) return;
      if (r === 'dead') return finish(ctx, S, { game: 'maze', score: correct, max: stages.reduce((a, s) => a + s.k, 0), xp: 6 + correct * 3, win: false });
      if (si < 2) { S.toast(`💎 <b>${si + 1}-лабиринт өтілді!</b>`, 'ok', 1400); await S.wait(1300); }
    }
    sfx.win(); finish(ctx, S, { game: 'maze', score: correct, max: stages.reduce((a, s) => a + s.k, 0), xp: 14 + correct * 4, win: true, title: 'Барлық кристалл жиналды!', lines: [`Ұпай: ${S.score}`] });
  }

  /* ======================= 4. БАСТЫҚПЕН ШАЙҚАС ======================= */
  const BOSS = { akt: 'Хаос-Кесте', komp: 'Вирус-Процессор', web: '404 Қатесі', scratch: 'Қате-Блок', inf: 'Бит-Монстр', ai: 'Галлюцинация', _: 'Білімсіздік Дрондары' };
  async function boss(ctx) {
    const stages = [{ name: 'Фаза 1 · Ояну', sub: 'Бастық шабуылға дайындалуда', icon: '👾', time: 24, c: 0x7c3aed, bg: 0x070617 }, { name: 'Фаза 2 · Ашу', sub: 'Бастық күшейді!', icon: '😈', time: 18, c: 0xf97316, bg: 0x130a05 }, { name: 'Фаза 3 · Соңғы соққы', sub: 'Бастық әлсіреді — аяқта!', icon: '💀', time: 14, c: 0xef4444, bg: 0x160607 }];
    const NEED = 9, g = await prep(ctx, 14, { game: 'boss', color: '#ef4444', lives: 3, controls: 'none', stages }); if (!g) return; const { S, qs } = g, T = THREE, name = BOSS[ctx.pack.id] || BOSS._;
    const pool = qs.slice(), nextQ = () => pool.length ? pool.pop() : seq(ctx.pack, 1)[0];
    S.scene.fog = new T.Fog(0x070617, 18, 60); S.scene.add(new T.AmbientLight(0x6b6fb8, .8)); const key = new T.DirectionalLight(0xffffff, 1); key.position.set(3, 8, 6); S.scene.add(key); const rim = new T.PointLight(0x7c3aed, 3, 40); rim.position.set(0, 4, -4); S.scene.add(rim);
    S.camera.position.set(0, 2.6, 5.5); S.camera.lookAt(0, 2.2, -9);
    const floor = new T.Mesh(new T.CircleGeometry(26, 48), new T.MeshStandardMaterial({ color: 0x0c0f26, roughness: .9, metalness: .2 })); floor.rotation.x = -Math.PI / 2; S.scene.add(floor); const fr = new T.Mesh(new T.RingGeometry(9, 9.3, 64), new T.MeshBasicMaterial({ color: 0x7c3aed, side: T.DoubleSide })); fr.rotation.x = -Math.PI / 2; fr.position.y = .02; S.scene.add(fr);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, p = new T.Mesh(new T.CylinderGeometry(.5, .7, rnd(4, 9), 6), new T.MeshStandardMaterial({ color: 0x151a3d, emissive: 0x1e1b4b })); p.position.set(Math.cos(a) * 18, 3, Math.sin(a) * 18 - 8); S.scene.add(p); }
    const bm = new T.MeshStandardMaterial({ color: stages[0].c, emissive: stages[0].c, emissiveIntensity: .25, flatShading: true, metalness: .35, roughness: .45 }), B = new T.Group(); B.position.set(0, 2.6, -9);
    const body = new T.Mesh(new T.IcosahedronGeometry(2.4, 1), bm); B.add(body); const r1 = new T.Mesh(new T.TorusGeometry(3.6, .13, 8, 56), new T.MeshBasicMaterial({ color: 0xffffff })), r2 = r1.clone(); r2.rotation.x = 1.2; B.add(r1, r2);
    [-1, 1].forEach(s => { const eye = new T.Mesh(new T.SphereGeometry(.38, 16, 12), new T.MeshBasicMaterial({ color: 0xff3b3b })); eye.position.set(s * .95, 1.15, 2.0); B.add(eye); const horn = new T.Mesh(new T.ConeGeometry(.5, 1.9, 6), bm); horn.position.set(s * 1.5, 2.6, 0); horn.rotation.z = -s * .45; B.add(horn); });
    const screen = G3.plane(2.2, 2.2, G3.iconTex('bulb')); screen.position.set(0, -.25, 2.35); B.add(screen); S.scene.add(B);
    const hero = new T.Group(), hb = new T.Mesh(new T.BoxGeometry(1.4, .6, 1.8), new T.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x0e7490 })), cannon = new T.Mesh(new T.CylinderGeometry(.18, .26, 1.6, 12), new T.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2 })); cannon.rotation.x = Math.PI / 2; cannon.position.z = -1.2; hero.add(hb, cannon); hero.position.set(0, -.4, 1.4); S.scene.add(hero);
    let hp = NEED, phase = 0, qLeft = 0, qTime = 24, activeQ = null, answerRes = null, hurt = 0;
    const bar = S.foot; bar.innerHTML = '';
    const hpHtml = () => `<div class="g3-boss"><b>${esc(name)}</b><div class="g3-hp"><i style="width:${hp / NEED * 100}%"></i></div><span>${hp}/${NEED}</span></div>`;
    const paint = q => { bar.innerHTML = hpHtml() + `<div class="g-card2">${PG.qCard(q, null, false)}</div>`; };
    bar.onclick = e => { const b = e.target.closest('[data-o]'); if (b && answerRes) { const f = answerRes; answerRes = null; f(+b.dataset.o); } };
    const bolt = (delay) => setTimeout(() => { if (S.dead) return; sfx.shoot(); const m = new T.Mesh(new T.SphereGeometry(.35, 12, 10), new T.MeshBasicMaterial({ color: 0x22d3ee })); m.position.copy(hero.position).add(new T.Vector3(0, .2, -2)); S.scene.add(m); const to = B.position.clone().add(new T.Vector3(0, 0, 2.2)); const from = m.position.clone(); S.tween(.45, k => m.position.lerpVectors(from, to, k), null, () => { S.scene.remove(m); S.burst(to, 0x22d3ee, 36, 7); }); }, delay);
    const enemyShot = () => { sfx.boom(); const m = new T.Mesh(new T.SphereGeometry(.7, 14, 12), new T.MeshBasicMaterial({ color: 0xff4d4d })); m.position.copy(B.position); S.scene.add(m); const from = B.position.clone(), to = new T.Vector3(0, 1.5, 5); return S.tween(.7, k => { m.position.lerpVectors(from, to, k); m.scale.setScalar(1 + k * 2); }, null, () => { S.scene.remove(m); S.burst(to, 0xff4d4d, 50, 8); }); };
    S.onFrame = dt => {
      B.position.y = 2.6 + Math.sin(S.t * 1.6) * .3; body.rotation.y += dt * .25; r1.rotation.z += dt * (1 + phase * .6); r2.rotation.y += dt * (1.3 + phase * .6); rim.intensity = 3 + Math.sin(S.t * 5) * .8 + hurt * 4;
      hurt = Math.max(0, hurt - dt * 3); bm.emissiveIntensity = .25 + hurt * 1.2; B.scale.setScalar(1 + hurt * .12);
      if (activeQ && answerRes) { qLeft -= dt; S.timer(qLeft / qTime); if (qLeft <= 0) { const f = answerRes; answerRes = null; f(-1); } }
    };
    S.start();
    let correct = 0, wrong = 0;
    for (let si = 0; si < 3; si++) {
      phase = si; qTime = stages[si].time; bm.color.set(stages[si].c); bm.emissive.set(stages[si].c); rim.color.set(stages[si].c); fr.material.color.set(stages[si].c); stageBg(S, stages[si].bg); S.scene.fog.color.set(stages[si].bg);
      await S.intro(si, si === 0 ? `<p class="g3-hint">Бастық: <b>${esc(name)}</b>. Дұрыс жауап — соққы, қате жауап не уақыт бітсе — бастық шабуылдайды.</p>` : ''); if (S.dead) return;
      const goal = (si + 1) * 3; let n = 0;
      while (correct < goal && S.lives > 0) {
        const q = nextQ(); activeQ = q; S.setStage(si, `соққы ${Math.min(n + 1, 3)}/3`); screen.material.map = G3.iconTex(q.img); screen.material.needsUpdate = true; paint(q); qLeft = qTime; S.question(null);
        const idx = await new Promise(r => { answerRes = r; }); if (S.dead) return; activeQ = null; S.timer(null);
        const ok = idx === q.a; bar.innerHTML = hpHtml() + `<div class="g-card2">${PG.qCard(q, null, true, idx)}</div>`; feedback(S, q, ok);
        if (ok) { correct++; n++; hp--; S.addScore(100 + si * 40); bolt(0); bolt(130); bolt(260); setTimeout(() => { hurt = 1; S.shakeNow(.4); }, 560); }
        else { wrong++; S.lives--; S.hearts(); await enemyShot(); }
        bar.firstElementChild.outerHTML = hpHtml(); await S.wait(2000); if (S.dead) return;
      }
      if (S.lives <= 0) return finish(ctx, S, { game: 'boss', score: correct, max: NEED, xp: 6 + correct * 3, win: false });
      if (si < 2) { S.toast(`⚡ <b>${si + 1}-фаза жеңілді!</b>`, 'ok', 1500); S.burst(B.position.clone(), stages[si + 1].c, 90, 10); await S.wait(1500); }
    }
    sfx.win(); for (let i = 0; i < 6; i++) setTimeout(() => S.burst(B.position.clone().add(new T.Vector3(rnd(-2, 2), rnd(-1, 2), rnd(-1, 2))), pick(COL), 80, 11), i * 140);
    S.tween(1.1, k => B.scale.setScalar(1 - k)); await S.wait(1500); if (S.dead) return;
    finish(ctx, S, { game: 'boss', score: correct, max: NEED, xp: 16 + correct * 5 - wrong * 2, win: true, title: `${name} жеңілді!`, lines: [`Ұпай: ${S.score}`, wrong ? `Қателер: ${wrong}` : 'Бірде-бір қатесіз — тамаша!'] });
  }

  /* ======================= 5. 3D ЖАД КУБТАРЫ ======================= */
  function pairsOf(pack, n) {
    let ps = shuffle((pack.terms || []).map(t => ({ a: t[0], b: t[1], img: TA ? TA.forText(t[0] + ' ' + t[1], pack.art || pack.id) : 'bulb' })));
    if (ps.length < n) { const extra = shuffle((pack.bank || []).map(r => ({ a: r.c, b: r.q, img: TA ? TA.forText(r.q + ' ' + r.c, pack.art || pack.id) : 'bulb' }))); ps = ps.concat(extra); }
    return ps.slice(0, n);
  }
  async function cards3d(ctx) {
    const pack = ctx.pack, avail = pairsOf(pack, 12).length; if (avail < 3) return PG.lack(ctx, 'кемінде 3 термин (жұп)');
    const counts = [3, Math.min(4, avail), Math.min(6, avail)], stages = [{ name: 'Жылыну', sub: `${counts[0]} жұп`, icon: '🎴' }, { name: 'Негізгі кезең', sub: `${counts[1]} жұп`, icon: '🃏' }, { name: 'Шебер деңгей', sub: `${counts[2]} жұп`, icon: '🔮' }];
    let S; try { S = await G3.shell(ctx, { game: 'cards3d', color: '#34d399', lives: 0, controls: 'none', stages }); } catch (e) { return fail(ctx, e); } G3.last = { S, qs: [] }; const T = THREE;
    S.$('[data-hearts]').innerHTML = '<span class="moves" data-moves>Қадам: 0</span>';
    S.scene.add(new T.AmbientLight(0xaab4ff, .85)); const dl = new T.DirectionalLight(0xffffff, .9); dl.position.set(2, 8, 8); S.scene.add(dl); stageBg(S, 0x061015);
    const floor = new T.Mesh(new T.PlaneGeometry(60, 40), new T.MeshStandardMaterial({ color: 0x0a1a20, roughness: .6, metalness: .3 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -5; S.scene.add(floor);
    const backTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 360; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 256, 360); g.addColorStop(0, '#0f766e'); g.addColorStop(1, '#134e4a'); x.fillStyle = g; x.fillRect(0, 0, 256, 360); x.strokeStyle = '#5eead4'; x.lineWidth = 8; x.strokeRect(10, 10, 236, 340); x.fillStyle = '#5eead4'; x.font = '800 150px Inter,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 128, 185); return G3.tex(c); })();
    const faceTex = (text, img, isTerm) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 360; const x = c.getContext('2d'); x.fillStyle = isTerm ? '#1e1b4b' : '#052e2b'; x.fillRect(0, 0, 256, 360); x.strokeStyle = isTerm ? '#a78bfa' : '#34d399'; x.lineWidth = 8; x.strokeRect(10, 10, 236, 340);
      const t = new T.CanvasTexture(c); if (TA) TA.image(img).then(i => { if (i) { x.drawImage(i, 78, 24, 100, 100); t.needsUpdate = true; } });
      let size = isTerm ? 34 : 24; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'top'; const s = String(text).slice(0, 96); let ln; for (; size >= 13; size -= 1) { x.font = `700 ${size}px Inter,Arial`; ln = G3.wrap(x, s, 206); if (ln.length * size * 1.2 < 210) break; } ln.forEach((l, i) => x.fillText(l, 128, 138 + i * size * 1.2)); t.needsUpdate = true; return t;
    };
    let cards = [], open = [], matched = 0, moves = 0, lock = false, hover = null, total = 0, correct = 0, stageRes = null; const ray = new T.Raycaster(), ndc = new T.Vector2();
    const layout = n => { const cols = n <= 6 ? 3 : n <= 8 ? 4 : 6, rows = Math.ceil(n / cols), gx = 2.5, gy = 3.4; return { cols, rows, gx, gy }; };
    function build(pairs) {
      cards.forEach(c => S.scene.remove(c.m)); cards = []; open = []; matched = 0; moves = 0; S.$('[data-moves]').textContent = 'Қадам: 0';
      const list = shuffle(pairs.flatMap((p, i) => [{ id: i, text: p.a, img: p.img, term: true }, { id: i, text: p.b, img: p.img, term: false }])), L = layout(list.length);
      list.forEach((d, i) => { const col = i % L.cols, row = Math.floor(i / L.cols), m = new T.Mesh(new T.BoxGeometry(2.1, 2.95, .16), [0, 1, 2, 3].map(() => new T.MeshStandardMaterial({ color: 0x0f3a36 })).concat([new T.MeshStandardMaterial({ map: faceTex(d.text, d.img, d.term) }), new T.MeshStandardMaterial({ map: backTex })]));
        /* BoxGeometry материалдары: +x,-x,+y,-y,+z,-z. Бет (+z) — мәтін; артқы жағы (-z) — «?». Бастапқыда артқы жақ камераға қарайды. */
        m.rotation.y = Math.PI; m.position.set((col - (L.cols - 1) / 2) * L.gx, ((L.rows - 1) / 2 - row) * L.gy + .3, 0); m.userData.i = i; S.scene.add(m); cards.push({ m, id: d.id, up: false, done: false, x: m.position.x, y: m.position.y }); });
      const w = L.cols * L.gx, h = L.rows * L.gy, dist = Math.max(h / 2 / Math.tan(T.MathUtils.degToRad(S.camera.fov / 2)) + 1, w / 2 / (Math.tan(T.MathUtils.degToRad(S.camera.fov / 2)) * S.camera.aspect) + 1);
      S.camera.position.set(0, 1.6 + L.rows * .45, dist * .9); S.camera.lookAt(0, .1, 0);
    }
    const flipTo = (c, up) => S.tween(.35, k => { c.m.rotation.y = up ? Math.PI * (1 - k) : Math.PI * k; c.m.position.z = Math.sin(k * Math.PI) * 1.2; }, null, () => { c.m.position.z = 0; c.up = up; });
    S.view.addEventListener('pointermove', e => { const b = S.view.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, S.camera); const h = ray.intersectObjects(cards.map(c => c.m))[0]; hover = h ? h.object.userData.i : null; S.view.style.cursor = hover != null ? 'pointer' : 'default'; });
    S.view.addEventListener('pointerdown', async e => {
      if (e.target.closest('.g3-ov') || lock) return; const b = S.view.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, S.camera); const h = ray.intersectObjects(cards.map(c => c.m))[0]; if (!h) return;
      const c = cards[h.object.userData.i]; if (c.up || c.done) return; sfx.flip(); open.push(c); await flipTo(c, true); if (S.dead) return;
      if (open.length === 2) {
        lock = true; moves++; S.$('[data-moves]').textContent = 'Қадам: ' + moves; const [a, d] = open;
        if (a.id === d.id) { sfx.ok(); [a, d].forEach(x => { x.done = true; x.m.children.length || 0; S.burst(x.m.position.clone().setZ(1), 0x34d399, 30, 6); x.m.material.forEach && x.m.material.forEach(mt => { if (mt.emissive) mt.emissive.set(0x0f9b6e); }); }); matched++; correct++; S.addScore(100 + Math.max(0, 30 - moves * 2)); open = []; lock = false; if (matched === cards.length / 2) stageRes && stageRes(); }
        else { sfx.bad(); S.shakeNow(.12); await S.wait(850); if (S.dead) return; await Promise.all([flipTo(a, false), flipTo(d, false)]); open = []; lock = false; }
      }
    });
    G3.last.dbg = { cards: () => cards, lock: () => lock };
    S.onFrame = dt => { cards.forEach((c, i) => { const ty = c.y + (hover === i && !c.up && !c.done ? .35 : 0) + (c.done ? Math.sin(S.t * 3 + i) * .06 : 0); c.m.position.y += (ty - c.m.position.y) * Math.min(1, dt * 10); }); };
    S.start();
    for (let si = 0; si < 3; si++) {
      const pairs = pairsOf(pack, counts[si]); total += pairs.length; await S.intro(si, '<p class="g3-hint">Термин мен оның анықтамасын тап: карточкаға бас</p>'); if (S.dead) return; S.setStage(si); build(pairs); S.question(null);
      await new Promise(r => { stageRes = r; }); if (S.dead) return; if (si < 2) { S.toast(`🎉 <b>${si + 1}-кезең аяқталды!</b> ${moves} қадам`, 'ok', 1600); sfx.stage(); await S.wait(1700); }
    }
    sfx.win(); finish(ctx, S, { game: 'cards3d', score: correct, max: total, xp: 12 + correct * 4, win: true, title: 'Барлық жұп табылды!', lines: [`Ұпай: ${S.score}`] });
  }

  /* ---------- Тіркеу ---------- */
  const NEW = [
    { id: 'runner', n: 'Неон жолы', ic: 'fa-person-running', c: '#22d3ee', t: '3D · 3 кезең · жүгіру', d: 'Төрт жолақпен жүгіріп, дұрыс жауап жазылған қақпадан өт. Әр кезеңде жылдамдық артады.', d3: true, run: runner },
    { id: 'space', n: 'Ғарыш ұшқышы', ic: 'fa-user-astronaut', c: '#6366f1', t: '3D · 3 сектор · ату', d: 'Астероидтар жақындап келеді: дұрыс жауап жазылған тасты ат. Қате не кеш — қорғаныс азаяды.', d3: true, run: space },
    { id: 'maze', n: 'Кристалл лабиринті', ic: 'fa-gem', c: '#a78bfa', t: '3D · 3 лабиринт · кілттер', d: 'Лабиринтте кристалдарды тап, әрқайсысының сұрағына жауап бер, ашылған порталға жет.', d3: true, run: maze },
    { id: 'boss', n: 'Бастықпен шайқас', ic: 'fa-skull-crossbones', c: '#ef4444', t: '3D · 3 фаза · бастық', d: 'Тақырып бастығын жеңу үшін 9 дұрыс жауап қажет. Әр фазада ол күшейіп, уақыт азаяды.', d3: true, run: boss },
    { id: 'cards3d', n: '3D жад кубтары', ic: 'fa-cubes', c: '#34d399', t: '3D · 3 кезең · жұптау', d: 'Айналатын 3D карточкалардан термин мен анықтаманы жұптап тап. Суреттер көмектеседі.', d3: true, run: cards3d }
  ];
  NEW.slice().reverse().forEach(g => { if (!PG.list.find(x => x.id === g.id)) PG.list.unshift(g); });
  /* Жетістіктер */
  const is3d = s => ['runner', 'space', 'maze', 'boss', 'cards3d'].filter(g => (s.byGame || {})[g]);
  if (!GC.BADGES.find(b => b.id === 'd3')) GC.BADGES.push({ id: 'd3', n: '3D зерттеуші', ic: 'fa-cube', c: '#22d3ee', d: 'Кез келген 3D ойынды аяқта', t: s => is3d(s).length >= 1 }, { id: 'd3all', n: '3D шебері', ic: 'fa-vr-cardboard', c: '#f472b6', d: 'Барлық 5 3D ойынды ойна', t: s => is3d(s).length >= 5 });
})();
