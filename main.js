document.addEventListener('DOMContentLoaded', () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Mobile menu ---------- */
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('nav');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
  });
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = 'Menu';
  }));

  document.getElementById('year').textContent = new Date().getFullYear();

  /* ---------- Hero: linear programme ---------- */
  // max c·x  s.t.  2x1 + x2 <= 10,  x1 + 3x2 <= 15,  x1 <= 4.5,  x >= 0
  const canvas = document.getElementById('lp-canvas');
  const out = document.getElementById('lp-opt');
  const ctx = canvas.getContext('2d');

  const constraints = [
    { a: [2, 1], b: 10, label: '2x₁ + x₂ ≤ 10', note: 'machine hours' },
    { a: [1, 3], b: 15, label: 'x₁ + 3x₂ ≤ 15', note: 'labour' },
    { a: [1, 0], b: 4.5, label: 'x₁ ≤ 4.5', note: 'demand for A' },
  ];
  const vertices = [[0, 0], [4.5, 0], [4.5, 1], [3, 4], [0, 5]];
  const centroid = vertices.reduce((s, v) => [s[0] + v[0] / 5, s[1] + v[1] / 5], [0, 0]);
  const X = [0, 6.4], Y = [0, 6];

  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const C = {
    ink: css('--ink'), graphite: css('--graphite'), grid: css('--grid'),
    hi: css('--highlight'), cobalt: css('--cobalt'),
  };

  let W = 0, H = 0, pad = { l: 46, r: 18, t: 18, b: 40 };
  let theta = Math.atan2(2, 3); // start pointing so (3,4) is optimal
  let lastPointer = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pad = W < 420 ? { l: 34, r: 10, t: 12, b: 32 } : { l: 46, r: 18, t: 18, b: 40 };
    draw();
  }
  const sx = x => pad.l + (x - X[0]) / (X[1] - X[0]) * (W - pad.l - pad.r);
  const sy = y => H - pad.b - (y - Y[0]) / (Y[1] - Y[0]) * (H - pad.t - pad.b);
  const ix = px => X[0] + (px - pad.l) / (W - pad.l - pad.r) * (X[1] - X[0]);
  const iy = py => Y[0] + (H - pad.b - py) / (H - pad.t - pad.b) * (Y[1] - Y[0]);

  // endpoints of a1 x + a2 y = b inside the plotting box
  function clip(a1, a2, b) {
    const pts = [];
    const add = (x, y) => {
      if (x >= X[0] - 1e-9 && x <= X[1] + 1e-9 && y >= Y[0] - 1e-9 && y <= Y[1] + 1e-9 &&
          !pts.some(p => Math.hypot(p[0] - x, p[1] - y) < 1e-6)) pts.push([x, y]);
    };
    if (Math.abs(a2) > 1e-9) { add(X[0], (b - a1 * X[0]) / a2); add(X[1], (b - a1 * X[1]) / a2); }
    if (Math.abs(a1) > 1e-9) { add((b - a2 * Y[0]) / a1, Y[0]); add((b - a2 * Y[1]) / a1, Y[1]); }
    return pts.length >= 2 ? pts.slice(0, 2) : null;
  }

  const fmt = n => (Math.round(n * 10) / 10).toString();

  function draw() {
    if (!W) return;
    const small = W < 420;
    const c = [Math.cos(theta), Math.sin(theta)];
    let best = 0, bestVal = -Infinity;
    vertices.forEach((v, i) => {
      const val = c[0] * v[0] + c[1] * v[1];
      if (val > bestVal + 1e-9) { bestVal = val; best = i; }
    });
    const opt = vertices[best];

    ctx.clearRect(0, 0, W, H);

    // grid
    ctx.lineWidth = 1; ctx.strokeStyle = C.grid;
    for (let x = 1; x <= 6; x++) { ctx.beginPath(); ctx.moveTo(sx(x), sy(Y[0])); ctx.lineTo(sx(x), sy(Y[1])); ctx.stroke(); }
    for (let y = 1; y <= 6; y++) { ctx.beginPath(); ctx.moveTo(sx(X[0]), sy(y)); ctx.lineTo(sx(X[1]), sy(y)); ctx.stroke(); }

    // feasible region
    ctx.beginPath();
    vertices.forEach((v, i) => (i ? ctx.lineTo(sx(v[0]), sy(v[1])) : ctx.moveTo(sx(v[0]), sy(v[1]))));
    ctx.closePath();
    ctx.globalAlpha = 0.55; ctx.fillStyle = C.hi; ctx.fill(); ctx.globalAlpha = 1;

    // iso-objective lines
    ctx.save();
    ctx.beginPath(); ctx.rect(pad.l, pad.t, W - pad.l - pad.r, H - pad.t - pad.b); ctx.clip();
    ctx.setLineDash([3, 5]); ctx.strokeStyle = C.graphite; ctx.globalAlpha = 0.45;
    for (let k = -8; k <= 10; k++) {
      const val = bestVal - k * 0.9;
      if (k === 0) continue;
      const seg = clip(c[0], c[1], val);
      if (seg) { ctx.beginPath(); ctx.moveTo(sx(seg[0][0]), sy(seg[0][1])); ctx.lineTo(sx(seg[1][0]), sy(seg[1][1])); ctx.stroke(); }
    }
    ctx.restore();

    // constraints
    ctx.setLineDash([]); ctx.lineWidth = 1.5; ctx.strokeStyle = C.ink;
    ctx.font = `italic ${small ? 12 : 14}px "STIX Two Text", Georgia, serif`;
    ctx.fillStyle = C.ink;
    constraints.forEach((k, i) => {
      const seg = clip(k.a[0], k.a[1], k.b);
      if (!seg) return;
      ctx.beginPath(); ctx.moveTo(sx(seg[0][0]), sy(seg[0][1])); ctx.lineTo(sx(seg[1][0]), sy(seg[1][1])); ctx.stroke();
    });
    // outline of feasible region
    ctx.beginPath();
    vertices.forEach((v, i) => (i ? ctx.lineTo(sx(v[0]), sy(v[1])) : ctx.moveTo(sx(v[0]), sy(v[1]))));
    ctx.closePath(); ctx.lineWidth = 2; ctx.strokeStyle = C.ink; ctx.stroke();

    // supporting line at optimum
    const sup = clip(c[0], c[1], bestVal);
    if (sup) {
      ctx.save();
      ctx.beginPath(); ctx.rect(pad.l, pad.t, W - pad.l - pad.r, H - pad.t - pad.b); ctx.clip();
      ctx.strokeStyle = C.cobalt; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx(sup[0][0]), sy(sup[0][1])); ctx.lineTo(sx(sup[1][0]), sy(sup[1][1])); ctx.stroke();
      ctx.restore();
    }

    // objective direction from centroid
    const L = 1.25;
    const from = [sx(centroid[0]), sy(centroid[1])];
    const to = [sx(centroid[0] + c[0] * L), sy(centroid[1] + c[1] * L)];
    ctx.strokeStyle = C.cobalt; ctx.fillStyle = C.cobalt; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(from[0], from[1]); ctx.lineTo(to[0], to[1]); ctx.stroke();
    const ang = Math.atan2(to[1] - from[1], to[0] - from[0]);
    ctx.beginPath();
    ctx.moveTo(to[0], to[1]);
    ctx.lineTo(to[0] - 10 * Math.cos(ang - 0.4), to[1] - 10 * Math.sin(ang - 0.4));
    ctx.lineTo(to[0] - 10 * Math.cos(ang + 0.4), to[1] - 10 * Math.sin(ang + 0.4));
    ctx.closePath(); ctx.fill();
    ctx.font = `italic ${small ? 14 : 16}px "STIX Two Text", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('c', to[0] + 12 * Math.cos(ang), to[1] + 12 * Math.sin(ang));

    // vertices
    vertices.forEach((v, i) => {
      ctx.beginPath(); ctx.arc(sx(v[0]), sy(v[1]), i === best ? 7 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = i === best ? C.cobalt : C.ink; ctx.fill();
      if (i === best) {
        ctx.beginPath(); ctx.arc(sx(v[0]), sy(v[1]), 12, 0, Math.PI * 2);
        ctx.strokeStyle = C.cobalt; ctx.lineWidth = 1.5; ctx.stroke();
      }
    });

    // constraint labels, drawn last with a paper halo so moving lines never hide them
    ctx.font = `italic ${small ? 12 : 14}px "STIX Two Text", Georgia, serif`;
    ctx.fillStyle = C.ink;
    const halo = (t, x, y) => { ctx.save(); ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#f6f8f9'; ctx.strokeText(t, x, y); ctx.restore(); ctx.fillText(t, x, y); };
    // labels placed by hand along each line
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    halo(constraints[0].label, sx(2.32) + 6, sy(5.72));
    halo(constraints[1].label, sx(0.15), sy(5.6));
    halo(constraints[2].label, sx(4.5) + 6, sy(5.6));
    if (!small) {
      ctx.font = '12px "Schibsted Grotesk", system-ui, sans-serif';
      ctx.fillStyle = C.graphite;
      halo(constraints[0].note, sx(2.32) + 6, sy(5.72) + 16);
      halo(constraints[1].note, sx(0.15), sy(5.6) + 16);
      halo(constraints[2].note, sx(4.5) + 6, sy(5.6) + 16);
    }

    // axes
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(sx(0), sy(Y[1])); ctx.lineTo(sx(0), sy(0)); ctx.lineTo(sx(X[1]), sy(0)); ctx.stroke();
    ctx.fillStyle = C.graphite; ctx.font = `${small ? 11 : 12}px "Schibsted Grotesk", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let x = 1; x <= 6; x++) ctx.fillText(x, sx(x), sy(0) + 6);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let y = 1; y <= 6; y++) ctx.fillText(y, sx(0) - 8, sy(y));
    ctx.font = `italic ${small ? 13 : 15}px "STIX Two Text", Georgia, serif`;
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText('x₁  units of product A', sx(X[1]), sy(0) + (small ? 16 : 20));
    ctx.save(); ctx.translate(sx(0) - (small ? 24 : 32), sy(Y[1])); ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('x₂  units of product B', 0, 0); ctx.restore();

    out.textContent = `(${fmt(opt[0])}, ${fmt(opt[1])})`;
  }

  function aimAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const dx = ix(clientX - r.left) - centroid[0];
    const dy = iy(clientY - r.top) - centroid[1];
    if (Math.hypot(dx, dy) > 0.15) { theta = Math.atan2(dy, dx); draw(); }
  }
  canvas.addEventListener('pointermove', e => { lastPointer = performance.now(); aimAt(e.clientX, e.clientY); });
  canvas.addEventListener('pointerdown', e => { lastPointer = performance.now(); aimAt(e.clientX, e.clientY); });
  canvas.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') theta += 0.08;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') theta -= 0.08;
    else return;
    e.preventDefault(); lastPointer = performance.now(); draw();
  });

  // slow idle rotation until someone takes over
  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);
  function tick(t) {
    if (!reduceMotion && visible && t - lastPointer > 3500) { theta += 0.0035; draw(); }
    requestAnimationFrame(tick);
  }

  window.addEventListener('resize', resize);
  resize();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  requestAnimationFrame(tick);

  /* ---------- Project filters ---------- */
  const filters = document.querySelectorAll('.filter');
  const projects = document.querySelectorAll('.project');
  filters.forEach(btn => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    filters.forEach(b => { const on = b === btn; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    projects.forEach(p => { p.hidden = f !== 'all' && !p.dataset.kind.split(' ').includes(f); });
  }));

  /* ---------- Repeated Prisoner's Dilemma vs tit-for-tat ---------- */
  const PAY = { CC: [3, 3], CD: [0, 5], DC: [5, 0], DD: [1, 1] };
  const ROUNDS = 5;
  const moves = document.querySelectorAll('[data-move]');
  const cells = document.querySelectorAll('.payoff td[data-cell]');
  const list = document.querySelector('.rounds');
  const status = document.querySelector('.game-status');
  const reset = document.querySelector('.game-reset');
  let history = [], you = 0, me = 0;

  function play(m) {
    const mine = history.length ? history[history.length - 1][0] : 'C';
    const key = m + mine;
    history.push([m, mine]);
    you += PAY[key][0]; me += PAY[key][1];

    cells.forEach(td => td.classList.toggle('is-hit', td.dataset.cell === key));
    const li = document.createElement('li');
    li.innerHTML = `<span>${m}/${mine}</span><b>${PAY[key][0]}</b>`;
    li.title = `Round ${history.length}: you ${m === 'C' ? 'cooperated' : 'defected'}, I ${mine === 'C' ? 'cooperated' : 'defected'}`;
    list.appendChild(li);

    if (history.length < ROUNDS) {
      status.textContent = `Round ${history.length + 1} of ${ROUNDS}. You have ${you}, I have ${me}.`;
    } else {
      moves.forEach(b => (b.disabled = true));
      reset.hidden = false;
      const coop = history.filter(h => h[0] === 'C').length;
      let verdict;
      if (coop === ROUNDS) verdict = 'You cooperated throughout, and we both did well.';
      else if (coop === 0) verdict = 'You defected every round, the textbook equilibrium, and we both ended up poorer.';
      else if (history[ROUNDS - 1][0] === 'D' && coop === ROUNDS - 1) verdict = 'You cooperated, then defected on the last round. Tit-for-tat never gets the chance to punish that.';
      else verdict = `You cooperated in ${coop} of ${ROUNDS} rounds.`;
      status.textContent = `Final score: you ${you}, me ${me}. ${verdict}`;
    }
  }
  moves.forEach(b => b.addEventListener('click', () => play(b.dataset.move)));
  reset.addEventListener('click', () => {
    history = []; you = 0; me = 0; list.innerHTML = '';
    cells.forEach(td => td.classList.remove('is-hit'));
    moves.forEach(b => (b.disabled = false));
    reset.hidden = true;
    status.textContent = `Round 1 of ${ROUNDS}. Your move.`;
    moves[0].focus();
  });
});
