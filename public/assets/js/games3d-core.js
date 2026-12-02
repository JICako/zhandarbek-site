/* 3D ойын қозғалтқышы (Three.js): жүктеу, сахна қабығы (HUD, кезең, жүрек, дыбыс), мәтін/сурет текстуралары.
   Ойындар games3d.js ішінде. Бұл файл window.G3 экспорттайды. */
(function () {
  'use strict';
  const { esc, store } = Portal, TA = () => window.TopicArt;
  const SRC = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  let p3 = null;
  const load = () => window.THREE ? Promise.resolve() : (p3 = p3 || new Promise((res, rej) => { const s = document.createElement('script'); s.src = SRC; s.onload = res; s.onerror = () => { p3 = null; rej(new Error('Three.js жүктелмеді (интернет қосылымын тексеріңіз)')); }; document.head.appendChild(s); }));
  const hasGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { return false; } };

  /* ---------- Дыбыс ---------- */
  let AC = null, muted = store.get('portal_g3_mute', false);
  const beep = (f, d = .12, type = 'sine', v = .06, to) => {
    if (muted) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
      const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + .02);
    } catch (e) { }
  };
  const sfx = {
    ok() { beep(660, .1); setTimeout(() => beep(990, .16), 90); }, bad() { beep(180, .3, 'sawtooth', .07, 70); }, shoot() { beep(1100, .14, 'square', .035, 260); }, boom() { beep(120, .35, 'sawtooth', .08, 40); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, .2, 'triangle', .07), i * 100)); }, tick() { beep(1400, .03, 'square', .015); }, step() { beep(300, .05, 'triangle', .03); }, flip() { beep(520, .07, 'triangle', .04); }, stage() { [392, 523, 659].forEach((f, i) => setTimeout(() => beep(f, .18, 'triangle', .06), i * 110)); }
  };

  /* ---------- Текстуралар ---------- */
  function wrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/), lines = []; let line = '';
    words.forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line); return lines;
  }
  /* Мәтіндік плитка: {w,h,bg,fg,border,tag,size} */
  function textCanvas(text, o = {}) {
    const W = o.w || 512, H = o.h || 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, o.bg || '#1e1b4b'); g.addColorStop(1, o.bg2 || '#312e81');
    x.fillStyle = g; x.beginPath(); x.roundRect ? x.roundRect(6, 6, W - 12, H - 12, 34) : x.rect(6, 6, W - 12, H - 12); x.fill();
    x.lineWidth = 8; x.strokeStyle = o.border || '#a78bfa'; x.stroke();
    let size = o.size || 46; const pad = o.tag ? 92 : 40; text = String(text); if (text.length > 150) text = text.slice(0, 148) + '…';
    let lines; for (; size >= 20; size -= 2) { x.font = `700 ${size}px Inter,Arial,sans-serif`; lines = wrap(x, text, W - pad - 36); if (lines.length * size * 1.22 <= H - 56) break; }
    x.fillStyle = o.fg || '#fff'; x.textBaseline = 'middle'; x.textAlign = o.tag ? 'left' : 'center';
    const lh = size * 1.22, y0 = H / 2 - (lines.length - 1) * lh / 2, tx = o.tag ? pad : W / 2;
    lines.forEach((l, i) => x.fillText(l, tx, y0 + i * lh));
    if (o.tag) { x.fillStyle = o.border || '#a78bfa'; x.beginPath(); x.arc(52, H / 2, 30, 0, 7); x.fill(); x.fillStyle = '#0b1020'; x.font = '800 36px Inter,Arial'; x.textAlign = 'center'; x.fillText(o.tag, 52, H / 2 + 2); }
    return c;
  }
  const tex = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
  const textTex = (text, o) => tex(textCanvas(text, o));
  /* Сурет текстурасы: бірден канвасты қайтарады, сурет жүктелгенде бояйды */
  function iconTex(key, size = 256) {
    const c = document.createElement('canvas'); c.width = c.height = size; const t = new THREE.CanvasTexture(c), x = c.getContext('2d');
    x.fillStyle = '#1e1b4b'; x.fillRect(0, 0, size, size);
    if (TA()) TA().image(key).then(i => { if (i) { x.clearRect(0, 0, size, size); x.drawImage(i, 0, 0, size, size); t.needsUpdate = true; } }); return t;
  }
  const mat = (map, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ map, transparent: true }, o));
  const plane = (w, h, map, o) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(map, o));

  /* ---------- Бөлшектер (жарылыс) ---------- */
  function burst(scene, pos, color, n = 40, speed = 6) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = []; for (let i = 0; i < n; i++) { p[i * 3] = pos.x; p[i * 3 + 1] = pos.y; p[i * 3 + 2] = pos.z; v.push(new THREE.Vector3((Math.random() - .5) * speed, (Math.random() - .3) * speed, (Math.random() - .5) * speed)); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.PointsMaterial({ color, size: .35, transparent: true, depthWrite: false }), pts = new THREE.Points(g, m); scene.add(pts);
    return { life: 1, update(dt) { this.life -= dt * 1.3; const a = g.attributes.position.array; for (let i = 0; i < n; i++) { a[i * 3] += v[i].x * dt; a[i * 3 + 1] += v[i].y * dt; a[i * 3 + 2] += v[i].z * dt; v[i].y -= 4 * dt; } g.attributes.position.needsUpdate = true; m.opacity = Math.max(0, this.life); if (this.life <= 0) { scene.remove(pts); g.dispose(); m.dispose(); return false; } return true; } };
  }

  /* ---------- Сахна қабығы ----------
     cfg: {game, title, color, lives, stages:[{name,sub}], help, controls:'lr'|'dpad'|'none', foot:true} */
  async function shell(ctx, cfg) {
    if (!hasGL()) throw new Error('Бұл браузер WebGL-ді қолдамайды. Chrome, Edge не Firefox ашып көріңіз.');
    ctx.mount.innerHTML = '<div class="g3-load"><i class="fa-solid fa-cube fa-spin"></i> 3D қозғалтқыш жүктелуде…</div>';
    await load();
    const S = { cfg, THREE, dead: false, lives: cfg.lives || 3, score: 0, anims: [], effects: [], t: 0, shake: 0, hooks: [] };
    ctx.mount.innerHTML = `<div class="g3x" style="--gc:${cfg.color || '#7c5cff'}">
      <div class="g3-hud"><div class="g3-st"><b data-stage></b><small data-sub></small></div><div class="g3-hearts" data-hearts></div><div class="g3-sc">⭐ <b data-score>0</b></div>
        <div class="g3-tools"><button data-mute title="Дыбыс" aria-label="Дыбыс">${muted ? '🔇' : '🔊'}</button><button data-full title="Толық экран" aria-label="Толық экран">⛶</button></div></div>
      <div class="g3-view" data-view><canvas></canvas><div class="g3-q" data-q></div><div class="g3-bar hidden" data-bar><i></i></div><div class="g3-toast" data-toast></div><div class="g3-flash" data-flash></div><div class="g3-ov" data-ov></div>
        ${cfg.controls === 'lr' ? '<div class="g3-ctl"><button data-mv="-1" aria-label="Солға">◀</button><button data-mv="1" aria-label="Оңға">▶</button></div>' : cfg.controls === 'dpad' ? '<div class="g3-ctl dpad"><button data-dir="up">▲</button><button data-dir="left">◀</button><button data-dir="down">▼</button><button data-dir="right">▶</button></div>' : ''}</div>
      <div class="g3-foot" data-foot></div></div>`;
    const $ = s => ctx.mount.querySelector(s), view = $('[data-view]'), canvas = $('canvas');
    S.$ = $; S.view = view; S.foot = $('[data-foot]');
    const R = S.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setClearColor(0x050816);
    S.scene = new THREE.Scene(); S.camera = new THREE.PerspectiveCamera(60, 16 / 9, .1, 400);
    const size = () => { const w = view.clientWidth || 800, h = view.clientHeight || 480; R.setSize(w, h, false); S.camera.aspect = w / h; S.camera.updateProjectionMatrix(); };
    size(); const ro = new ResizeObserver(size); ro.observe(view); addEventListener('resize', size);
    /* HUD */
    S.setStage = (i, n) => { const s = cfg.stages[i] || {}; $('[data-stage]').textContent = `Кезең ${i + 1}/${cfg.stages.length}${n ? ' · ' + n : ''}`; $('[data-sub]').textContent = s.name || ''; };
    S.hearts = () => { $('[data-hearts]').innerHTML = Array.from({ length: cfg.lives || 3 }, (_, i) => `<span class="${i < S.lives ? '' : 'lost'}">❤</span>`).join(''); };
    S.addScore = n => { S.score += n; $('[data-score]').textContent = S.score; };
    S.question = (q, img) => { $('[data-q]').innerHTML = q ? `${img && TA() ? `<img src="${TA().uri(img)}" alt="" draggable="false">` : ''}<span>${esc(q)}</span>` : ''; $('[data-q]').classList.toggle('on', !!q); };
    S.toast = (html, kind, ms = 2600) => { const t = $('[data-toast]'); t.className = 'g3-toast on ' + (kind || ''); t.innerHTML = html; clearTimeout(S._tt); S._tt = setTimeout(() => t.classList.remove('on'), ms); };
    S.flash = kind => { const f = $('[data-flash]'); f.className = 'g3-flash ' + kind; void f.offsetWidth; f.classList.add('go'); };
    S.timer = (frac) => { const b = $('[data-bar]'); b.classList.toggle('hidden', frac == null); if (frac != null) b.firstElementChild.style.width = Math.max(0, Math.min(1, frac)) * 100 + '%'; };
    S.wait = ms => new Promise(r => { const id = setTimeout(r, ms); S.hooks.push(() => clearTimeout(id)); });
    S.overlay = (html, btn) => new Promise(res => {
      const o = $('[data-ov]'); o.innerHTML = `<div class="g3-card">${html}${btn ? `<button class="btn" data-go>${btn}</button>` : ''}</div>`; o.classList.add('on');
      const done = () => { o.classList.remove('on'); o.innerHTML = ''; res(); };
      if (btn) o.querySelector('[data-go]').onclick = done; else setTimeout(done, 1800);
      S.hooks.push(() => { o.onclick = null; });
    });
    S.intro = async (i, extra) => { const s = cfg.stages[i]; sfx.stage(); S.setStage(i); await S.overlay(`<div class="g3-big">${s.icon || '🚀'}</div><small>КЕЗЕҢ ${i + 1} / ${cfg.stages.length}</small><h3>${esc(s.name)}</h3><p>${esc(s.sub || '')}</p>${extra || ''}`, i === 0 ? 'Бастау' : 'Жалғастыру'); };
    S.shakeNow = (a = .5) => { S.shake = Math.max(S.shake, a); };
    S.spawn = e => S.effects.push(e);
    S.burst = (pos, color, n, sp) => S.effects.push(burst(S.scene, pos, color, n, sp));
    /* Кадр циклі */
    let last = performance.now(), raf = 0;
    const frame = now => {
      if (S.dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; S.t += dt;
      S.effects = S.effects.filter(e => e.update(dt)); S.anims = S.anims.filter(a => { a.t += dt / a.d; const k = Math.min(1, a.t), e = a.ease ? a.ease(k) : k; a.fn(e); if (k >= 1) { a.end && a.end(); return false; } return true; });
      S.onFrame && S.onFrame(dt);
      if (S.shake > 0) { S.camera.position.x += (Math.random() - .5) * S.shake; S.camera.position.y += (Math.random() - .5) * S.shake; S.shake = Math.max(0, S.shake - dt * 2.2); }
      R.render(S.scene, S.camera);
    };
    /* Анимация: S.tween(ұзақтығы, fn(0..1), ease, end) */
    S.tween = (d, fn, ease, end) => new Promise(res => S.anims.push({ t: 0, d, fn, ease, end: () => { end && end(); res(); } }));
    S.hold = (fn) => { S.hooks.push(fn); };
    S.dispose = () => {
      if (S.dead) return; S.dead = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('resize', size); S.hooks.forEach(f => { try { f(); } catch (e) { } });
      S.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); } });
      R.dispose(); try { R.forceContextLoss(); } catch (e) { }
    };
    ctx.cleanup(S.dispose);
    /* Құралдар */
    $('[data-mute]').onclick = e => { muted = !muted; store.set('portal_g3_mute', muted); e.currentTarget.textContent = muted ? '🔇' : '🔊'; };
    $('[data-full]').onclick = () => { const el = ctx.mount.querySelector('.g3x'); if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen(); setTimeout(size, 250); };
    document.addEventListener('fullscreenchange', size); S.hold(() => document.removeEventListener('fullscreenchange', size));
    S.hearts(); S.setStage(0);
    S.start = () => { last = performance.now(); raf = requestAnimationFrame(frame); };
    return S;
  }

  /* Бақылау: пернелер, сырғыту, батырмалар → callback(dir) ; dir: 'left','right','up','down' */
  function controls(S, cb, opts = {}) {
    const key = e => { const m = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' }[e.key]; if (m && !(e.target.closest && e.target.closest('input,textarea'))) { e.preventDefault(); cb(m, e.repeat); } };
    document.addEventListener('keydown', key); S.hold(() => document.removeEventListener('keydown', key));
    let sx = 0, sy = 0;
    S.view.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
    S.view.addEventListener('pointerup', e => { if (e.target.closest('button,.g3-ov')) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) cb(dx < 0 ? 'left' : 'right'); else if (opts.vertical && Math.abs(dy) > 28) cb(dy < 0 ? 'up' : 'down'); else if (opts.tap) { const r = S.view.getBoundingClientRect(); cb(e.clientX - r.left < r.width / 2 ? 'left' : 'right'); } });
    S.view.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => cb(+b.dataset.mv < 0 ? 'left' : 'right'));
    S.view.querySelectorAll('[data-dir]').forEach(b => { b.onpointerdown = e => { e.preventDefault(); cb(b.dataset.dir); }; });
  }

  window.G3 = { load, hasGL, sfx, textCanvas, textTex, iconTex, tex, mat, plane, shell, controls, wrap, isMuted: () => muted };
})();

/* ---------- Басты бет үшін 3D hero: айналатын тақырыптық карточкалар ---------- */
(function () {
  'use strict';
  const G = window.G3; if (!G) return;
  G.hero = async function (canvas, packId) {
    if (!G.hasGL() || !canvas) return null; await G.load(); const T = THREE, TA = window.TopicArt;
    const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setClearColor(0x000000, 0);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .1, 100); cam.position.set(0, 0, 13);
    scene.add(new T.AmbientLight(0xffffff, .9)); const L = new T.PointLight(0x7c5cff, 2.4, 40); L.position.set(5, 5, 8); scene.add(L);
    const core = new T.Mesh(new T.IcosahedronGeometry(2.2, 1), new T.MeshStandardMaterial({ color: 0x7c5cff, emissive: 0x3b2a99, flatShading: true, metalness: .4, roughness: .35 })), wire = new T.Mesh(new T.IcosahedronGeometry(2.55, 1), new T.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: .45 }));
    scene.add(core, wire); const ring = new T.Mesh(new T.TorusGeometry(4.3, .03, 8, 100), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35 })); ring.rotation.x = 1.25; scene.add(ring);
    const cards = []; const N = 8; for (let i = 0; i < N; i++) { const m = G.plane(1.9, 1.9, G.iconTex('bulb'), { side: T.DoubleSide }); scene.add(m); cards.push(m); }
    const keys = id => (TA ? TA.setOf(id) : ['bulb']); const setPack = id => { const k = keys(id); cards.forEach((c, i) => { c.material.map = G.iconTex(k[i % k.length]); c.material.needsUpdate = true; }); };
    setPack(packId); let mx = 0, my = 0, t = 0, run = true, raf = 0, last = performance.now();
    const size = () => { const w = canvas.clientWidth || 400, h = canvas.clientHeight || 400; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }; size(); const ro = new ResizeObserver(size); ro.observe(canvas);
    const mv = e => { mx = (e.clientX / innerWidth - .5) * 2; my = (e.clientY / innerHeight - .5) * 2; }; addEventListener('pointermove', mv);
    const io = new IntersectionObserver(es => { run = es[0].isIntersecting; if (run) { last = performance.now(); loop(last); } }); io.observe(canvas);
    function loop(now) { cancelAnimationFrame(raf); if (!run) return; raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; core.rotation.y += dt * .35; core.rotation.x += dt * .12; wire.rotation.y -= dt * .22; ring.rotation.z += dt * .15;
      cards.forEach((c, i) => { const a = t * .45 + i / N * Math.PI * 2, r = 4.6 + Math.sin(t + i) * .25; c.position.set(Math.cos(a) * r, Math.sin(a * 1.0) * 1.8 + Math.sin(t * 1.3 + i) * .35, Math.sin(a) * r * .7); c.rotation.y = -a * .35; const s = .75 + (c.position.z + 4.6) / 12; c.scale.setScalar(s); });
      cam.position.x += (mx * 1.6 - cam.position.x) * .04; cam.position.y += (-my * 1.1 - cam.position.y) * .04; cam.lookAt(0, 0, 0); R.render(scene, cam); }
    loop(performance.now());
    return { setPack, dispose() { run = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); removeEventListener('pointermove', mv); R.dispose(); } };
  };
})();
