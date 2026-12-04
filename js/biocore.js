/* biocore.js: holographic cell + simulated telemetry. Load after index.js. */
(function () {
  const cv = document.getElementById('bc-cell');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const col = n => getComputedStyle(document.body).getPropertyValue(n).trim() || '#4cc9ff';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, t = 0, drift = 0, live = true;

  function size() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    if (still) draw();
  }
  const sphere = (n, r) => Array.from({ length: n }, (_, i) => {
    const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996;
    return [Math.cos(a) * q * r, y * r, Math.sin(a) * q * r];
  });
  const mem = sphere(150, 1), nuc = sphere(70, .36), edges = [];
  for (let i = 0; i < mem.length; i++) for (let j = i + 1; j < mem.length; j++)
    if (Math.hypot(mem[i][0] - mem[j][0], mem[i][1] - mem[j][1], mem[i][2] - mem[j][2]) < .36) edges.push([i, j]);
  const orgs = [[.62, 0, .1, 5], [.7, 2.1, -.3, 4], [.55, 4.2, .35, 4.5], [.68, 5.3, -.12, 3.5], [.5, 1.1, -.5, 3.5]]; // radius, phase, y, size

  function P(p, ry) {
    const c = Math.cos(ry), s = Math.sin(ry), x = p[0] * c + p[2] * s, z = -p[0] * s + p[2] * c;
    const y = p[1] * .955 - z * .296, z2 = p[1] * .296 + z * .955;
    const k = Math.min(W * .3, H * .44) * (1 + z2 * .18);
    return [W / 2 + x * k, H / 2 + y * k, z2];
  }
  function glow(x, y, r, c, a) {
    ctx.globalAlpha = a; ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = r * 3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
  function draw() {
    const cy = col('--cyan'), rd = col('--mch'), gr = col('--gfp'), wn = col('--warn'), st = col('--steel');
    ctx.clearRect(0, 0, W, H);
    const m = mem.map(p => P(p, t));
    ctx.lineWidth = 1; ctx.strokeStyle = cy;
    for (const [i, j] of edges) {
      ctx.globalAlpha = .06 + .22 * ((m[i][2] + m[j][2]) / 2 + 1) / 2;
      ctx.beginPath(); ctx.moveTo(m[i][0], m[i][1]); ctx.lineTo(m[j][0], m[j][1]); ctx.stroke();
    }
    for (const p of m) glow(p[0], p[1], 1.4 + (p[2] + 1) * .7, cy, .35 + .4 * (p[2] + 1) / 2);
    glow(W / 2, H / 2, 22, rd, .12);
    for (const p of nuc) { const q = P(p, t * 1.4); glow(q[0], q[1], 1.6, rd, .5 + .4 * (q[2] / .36 + 1) / 2); }
    const o = orgs.map(([r, a, y, s]) => [P([Math.cos(a + t * 2) * r, y, Math.sin(a + t * 2) * r], t), s]);
    o.forEach(([q, s], i) => glow(q[0], q[1], s, i % 2 ? wn : gr, .85));
    if (W < 480) { ctx.globalAlpha = 1; return; }
    ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.lineWidth = 1;
    [[[W / 2, H / 2], 'Nucleus · chromatin', 18, .2, rd, 1], [o[0][0], 'Mitochondrion', W - 18, .34, gr, 0], [m[40], 'Plasma membrane', W - 18, .8, cy, 0]]
      .forEach(([pt, label, x, fy, c, left]) => {
        const y = H * fy, tw = ctx.measureText(label).width, x0 = left ? x : x - tw, x1 = x0 + tw;
        ctx.globalAlpha = .75; ctx.strokeStyle = c; ctx.fillStyle = st;
        ctx.beginPath(); ctx.moveTo(pt[0], pt[1]); ctx.lineTo(left ? x1 : x0, y + 4); ctx.lineTo(left ? x0 : x1, y + 4); ctx.stroke();
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 4, 0, 7); ctx.stroke();
        ctx.globalAlpha = 1; ctx.fillText(label, x0, y);
      });
    ctx.globalAlpha = 1;
  }
  function frame() {
    if (live && !document.hidden) { t += .004 + drift * .004; draw(); }
    requestAnimationFrame(frame);
  }
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); drift = ((e.clientX - r.left) / r.width - .5) * 2; });
  cv.addEventListener('pointerleave', () => { drift = 0; });
  new IntersectionObserver(e => { live = e[0].isIntersecting; }).observe(cv);
  addEventListener('resize', size);
  size();
  if (!still) frame();

  /* simulated telemetry: random walk pulled toward the midpoint */
  document.querySelectorAll('.bc-m').forEach(el => {
    const d = el.dataset, min = +d.min, max = +d.max, step = +d.step, dec = +d.dec || 0;
    let v = +d.v; const h = Array(30).fill(v);
    const b = el.querySelector('b'), pl = el.querySelector('polyline'), ring = el.querySelector('.bc-ring');
    const paint = () => {
      b.textContent = v.toFixed(dec);
      ring.style.setProperty('--p', ((v - min) / (max - min) * 100).toFixed(1));
      pl.setAttribute('points', h.map((y, i) => (i * 100 / 29).toFixed(1) + ',' + (25 - (y - min) / (max - min) * 24).toFixed(1)).join(' '));
    };
    paint();
    if (!still) setInterval(() => {
      if (document.hidden) return;
      v = Math.min(max, Math.max(min, v + (Math.random() - .5) * step * 2 + ((min + max) / 2 - v) * .04));
      h.push(v); h.shift(); paint();
    }, 1200);
  });
})();
