// Праздник: фейерверк и конфетти поверх страницы. Party.start(секунды)
window.Party = (() => {
  const COLORS = ['#ffd76a', '#ff5a4d', '#4fd08c', '#fff3cf', '#ffa63d', '#ff9ecb'];
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const rand = (a, b) => a + Math.random() * (b - a);
  let canvas, ctx, w, h, small;
  let rockets = [], sparks = [], papers = [];
  let left = 0, nextRocket = 0, nextCannon = 0, last = 0, running = false;

  function size() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight; small = w < 760;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function launch() {
    const x = rand(w * 0.12, w * 0.88), y = rand(h * 0.12, h * 0.45);
    rockets.push({ x: x + rand(-60, 60), y: h + 10, tx: x, ty: y, t: 0, from: null, color: pick(COLORS) });
  }
  function burst(x, y, color) {
    const n = small ? 60 : 100, power = small ? rand(150, 230) : rand(230, 360);
    const second = Math.random() < 0.5 ? color : pick(COLORS);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05), v = power * (i % 3 ? rand(0.75, 1) : rand(0.25, 0.6));
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rand(1.1, 1.9), color: i % 3 ? color : second });
    }
  }
  function cannon() {
    for (const side of [0, 1]) {
      for (let i = 0; i < (small ? 22 : 45); i++) {
        const a = rand(-1.4, -0.75), v = rand(0.55, 1.15) * Math.min(1050, h * 1.25);
        papers.push({ x: side ? w + 8 : -8, y: h * 0.82, vx: Math.cos(a) * v * (side ? -1 : 1) * (small ? 0.5 : 1), vy: Math.sin(a) * v, turn: rand(0, 6), spin: rand(-9, 9), flip: rand(0, 6), fs: rand(5, 12), size: rand(6, 11), color: pick(COLORS) });
      }
    }
  }

  function frame(t) {
    const dt = Math.min(0.04, (t - last) / 1000); last = t;
    ctx.clearRect(0, 0, w, h);
    // Время считается по кадрам: если вкладка была скрыта, праздник начнётся, когда её откроют.
    left -= dt; nextRocket -= dt; nextCannon -= dt;
    if (left > 0 && nextRocket <= 0) { launch(); if (Math.random() < 0.35) launch(); nextRocket = rand(0.35, 0.9); }
    if (left > 0 && nextCannon <= 0) { cannon(); nextCannon = 3.2; }

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    rockets = rockets.filter((r) => {
      r.from ??= { x: r.x, y: r.y };
      r.t += dt / 0.9;
      const e = 1 - (1 - Math.min(1, r.t)) ** 2, px = r.x, py = r.y;
      r.x = r.from.x + (r.tx - r.from.x) * e; r.y = r.from.y + (r.ty - r.from.y) * e;
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffe3a3'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px, py + 10); ctx.lineTo(r.x, r.y); ctx.stroke();
      if (r.t >= 1) burst(r.x, r.y, r.color);
      return r.t < 1;
    });
    sparks = sparks.filter((s) => {
      s.life += dt;
      const drag = Math.exp(-1.7 * dt);
      s.vx *= drag; s.vy = s.vy * drag + 120 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      const k = 1 - s.life / s.max;
      if (k <= 0) return false;
      ctx.globalAlpha = Math.min(1, k * 1.6); ctx.strokeStyle = s.color; ctx.lineWidth = 1 + 2 * k;
      ctx.beginPath(); ctx.moveTo(s.x - s.vx * 0.05, s.y - s.vy * 0.05); ctx.lineTo(s.x, s.y); ctx.stroke();
      return true;
    });
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    papers = papers.filter((p) => {
      const drag = Math.exp(-1.5 * dt);
      p.vx *= drag; p.vy = p.vy * drag + 330 * dt;
      p.flip += p.fs * dt; p.turn += p.spin * dt;
      p.x += (p.vx + Math.sin(p.flip) * 26) * dt; p.y += p.vy * dt;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.turn); ctx.scale(1, Math.cos(p.flip));
      ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
      ctx.restore();
      return p.y < h + 20;
    });

    if (left > 0 || rockets.length || sparks.length || papers.length) return requestAnimationFrame(frame);
    running = false;
    removeEventListener('resize', size);
    canvas.remove();
  }

  function start(seconds) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    left = Math.max(left, seconds);
    if (running) return;
    running = true;
    canvas = document.createElement('canvas');
    canvas.className = 'party';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    ctx = canvas.getContext('2d');
    size();
    addEventListener('resize', size);
    nextRocket = nextCannon = 0;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  // Горсть конфетти из одной точки
  function pop(x, y) {
    start(0);
    if (!running) return;
    for (let i = 0; i < 46; i++) {
      const a = rand(-2.6, -0.55), v = rand(260, 720);
      papers.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, turn: rand(0, 6), spin: rand(-9, 9), flip: rand(0, 6), fs: rand(5, 12), size: rand(6, 11), color: pick(COLORS) });
    }
  }
  return { start, pop };
})();
