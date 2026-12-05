/* ===== Gene model ===== */
const GENE = (function () {
  const WILD = 'ATGGCTAAAGGTGAACTGTTCACCTGGTAA';
  const GFP = 'ATGAGTAAAGGAGAAGAACTTTTCACTGGTTAA';
  const CODE = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG';
  const NAME = { A:'Ala', C:'Cys', D:'Asp', E:'Glu', F:'Phe', G:'Gly', H:'His', I:'Ile', K:'Lys', L:'Leu', M:'Met', N:'Asn', P:'Pro', Q:'Gln', R:'Arg', S:'Ser', T:'Thr', V:'Val', W:'Trp', Y:'Tyr', '*':'Stop' };
  const aa = (seq, i) => {
    if (i * 3 + 2 >= seq.length) return '';
    return NAME[CODE[[0, 1, 2].reduce((n, j) => n * 4 + 'TCAG'.indexOf(seq[i * 3 + j]), 0)]];
  };
  const protein = seq => {
    const out = [], maxC = Math.floor(seq.length / 3);
    if (!maxC || aa(seq, 0) !== 'Met') return out;
    for (let i = 0; i < maxC && aa(seq, i) !== 'Stop'; i++) out.push(aa(seq, i));
    return out;
  };
  return { WILD, GFP, seq: WILD, aa, protein };
})();

/* ===== Sound (off until tapped) ===== */
const SFX = (function () {
  let ac, out, on = false;
  const btn = document.getElementById('snd');
  function tone(f, dur, vol, delay = 0, type = 'sine') {
    if (!on) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur);
  }
  btn.addEventListener('click', () => {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.connect(ac.destination);
      [55, 110.5].forEach(f => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.value = .045; o.connect(g).connect(out); o.start(); });
    }
    on = !on; ac.resume(); out.gain.value = on ? 1 : 0;
    btn.setAttribute('aria-pressed', on); btn.title = on ? 'Sound on' : 'Sound off'; btn.textContent = on ? '\u{1F50A}' : '\u{1F507}';
    blip();
  });
  const blip = () => tone(1400 + Math.random() * 600, .07, .05, 0, 'square');
  const pop = () => tone(240 + Math.random() * 140, .14, .08, 0, 'triangle');
  return { blip, pop, chime: () => [660, 880, 1320].forEach((f, i) => tone(f, .6, .12, i * .11)) };
})();

/* ===== Fluorescence mode ===== */
const LAB = { fluoro: false };
(function () {
  const btn = document.getElementById('fluoro-btn');
  window.setFluoro = state => {
    LAB.fluoro = typeof state === 'boolean' ? state : !LAB.fluoro;
    document.body.classList.toggle('fluoro', LAB.fluoro);
    btn.setAttribute('aria-pressed', LAB.fluoro);
    btn.textContent = LAB.fluoro ? 'Fluorescence: GFP/mCh' : 'Fluorescence: Off';
    SFX.blip();
  };
  btn.addEventListener('click', () => window.setFluoro());
})();

/* ===== Background: rotating DNA helix + molecular network + interactive organisms ===== */
(function () {
  const cv = document.getElementById('bg'), back2d = cv.getContext('2d'), fx = document.getElementById('fx'), front2d = fx.getContext('2d');
  let ctx = back2d;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, dpr, nodes = [];

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fx.width = W * dpr; fx.height = H * dpr; front2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(70, W * H / 22000));
    nodes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25, r: 1 + Math.random() * 2 }));
  }
  addEventListener('resize', resize); resize();

  let tx = null, clock = 0, phase = 0, last = 0, hover = false, pinned = false;
  let scanTarget = null, scanPointer = { x: 0, y: 0 }, crisprUntil = 0;
  const scanEl = document.getElementById('organism-scan');
  window.triggerCrisprCut = () => { crisprUntil = performance.now() + 1900; SFX.pop(); };
  const WAITED_TX = ['divide', 'bloom', 'lattice', 'ripple'];
  const FORCED_TX = ['shatter', 'emp', 'swarm', 'purge'];
  window.playTransition = forced => {
    const pool = forced ? FORCED_TX : WAITED_TX;
    const kind = pool[Math.random() * pool.length | 0];
    const sparks = Array.from({ length: 42 }, (_, i) => {
      const a = (i / 42) * 6.283 + (Math.random() - .5) * .3, sp = 140 + Math.random() * 340;
      return { a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 3 + Math.random() * 7, rot: Math.random() * 6.28, vr: (Math.random() - .5) * 9 };
    });
    tx = { kind, start: performance.now(), sparks };
    if (forced) SFX.pop(); else SFX.chime();
  };
  window.divideCells = () => window.playTransition(false);
  const geo = () => { const wide = W >= 1380; return { wide, cx: wide ? W - 128 : W * 0.5, R: wide ? 66 : 54 }; };
  const onHelix = e => { const g = geo(); return Math.abs(e.clientX - g.cx) < g.R + 44 && e.clientY > 60 && !e.target.closest('a,button,input,aside,header,.gene,.searchbox,#intro,#term'); };

  let protein = null, nextLife = 1.5;
  const life = [], bursts = [];

  function findPhageAt(x, y) {
    let best = null, bestD = 36;
    for (const o of life) {
      if (o.kind !== 'phage' || o.attack) continue;
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  function findOrganismAt(x, y) {
    let best = null, bestD = Infinity;
    for (const o of life) {
      const radius = o.kind === 'fish' ? 54 * o.s : o.kind === 'phage' ? 40 * o.s : 38 * o.s;
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < radius && d < bestD) { bestD = d; best = o; }
    }
    return best;
  }
  function organismLabel(o) {
    if (o.kind === 'fish') {
      const names = {
        'wt': 'Danio rerio · Wild-Type',
        'fli1:GFP': 'Danio rerio · Tg(fli1:GFP)',
        'cmlc2:mCh': 'Danio rerio · Tg(cmlc2:mCherry)',
        'ectopic:GFP': 'Danio rerio · GFP reporter',
        'ectopic:mCh': 'Danio rerio · mCherry reporter',
        'neural:CFP': 'Danio rerio · CFP neural line',
        'somite:YFP': 'Danio rerio · YFP somite line'
      };
      return names[o.fishTag] || 'Danio rerio · Transgenic line';
    }
    if (o.kind === 'phage') return 'Bacteriophage · Click to lyse';
    if (o.kind === 'bacterium') return 'Bacterium · Host cell';
    return 'Virus-like particle · Background model';
  }
  function drawScanner() {
    if (!scanTarget) return;
    const x = scanTarget.x, y = scanTarget.y, r = scanTarget.kind === 'fish' ? 34 : 24;
    front2d.save(); front2d.strokeStyle = '#39ff88'; front2d.fillStyle = '#39ff88';
    front2d.shadowColor = '#39ff88'; front2d.shadowBlur = 10; front2d.lineWidth = 1;
    front2d.beginPath(); front2d.arc(x, y, r, 0, Math.PI * 2); front2d.stroke();
    const L = 9;
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sy]) => {
      front2d.beginPath(); front2d.moveTo(x + sx*r, y + sy*(r-L)); front2d.lineTo(x + sx*r, y + sy*r); front2d.lineTo(x + sx*(r-L), y + sy*r); front2d.stroke();
    });
    front2d.beginPath(); front2d.moveTo(x-4,y); front2d.lineTo(x+4,y); front2d.moveTo(x,y-4); front2d.lineTo(x,y+4); front2d.stroke();
    front2d.restore();
  }
  function drawCrispr(ms) {
    if (ms >= crisprUntil) return;
    const g = geo(), y = H * .48, alpha = Math.min(1, (crisprUntil - ms) / 450);
    back2d.save(); back2d.globalAlpha = alpha; back2d.globalCompositeOperation = 'destination-out';
    back2d.fillRect(g.cx - 58, y - 7, 116, 14);
    back2d.globalCompositeOperation = 'source-over';
    back2d.strokeStyle = '#ff4d6d'; back2d.shadowColor = '#ff4d6d'; back2d.shadowBlur = 18; back2d.lineWidth = 3;
    back2d.beginPath(); back2d.moveTo(g.cx - 30, y - 24); back2d.lineTo(g.cx + 30, y + 24);
    back2d.moveTo(g.cx - 30, y + 24); back2d.lineTo(g.cx + 30, y - 24); back2d.stroke();
    back2d.fillStyle = '#ff4d6d'; back2d.font = '10px ui-monospace, monospace'; back2d.textAlign = 'center';
    back2d.fillText('CAS9 // CUT SITE', g.cx, y - 34); back2d.restore();
  }

  function triggerPhageAttack(phage) {
    if (!phage) phage = life.find(o => o.kind === 'phage' && !o.attack);
    if (!phage) {
      phage = { kind: 'phage', x: 80 + Math.random() * (W - 160), y: 120 + Math.random() * (H - 220), a: 0, v: 26, s: .95, age: 0, turn: 0, fp: 'mch' };
      life.push(phage);
    }
    let target = life.find(o => o.kind === 'bacterium' && !o.lysing);
    if (!target) {
      target = { kind: 'bacterium', x: Math.min(W - 90, Math.max(90, phage.x + (Math.random() < .5 ? 140 : -140))), y: Math.min(H - 100, Math.max(110, phage.y + (Math.random() - .5) * 120)), a: Math.random() * 6.28, v: 22, s: 1.05, age: 0, turn: 0, fp: 'gfp' };
      life.push(target);
    }
    phage.attack = { target, stage: 'seek', t: 0 };
    SFX.blip();
  }
  window.triggerPhageAttack = () => triggerPhageAttack(null);

  addEventListener('pointermove', e => {
    const blocked = e.target.closest('a,button,input,aside,header,.gene,.searchbox,#intro,#term,#scope-control');
    hover = e.pointerType === 'mouse' && !blocked && onHelix(e);
    scanTarget = e.pointerType === 'mouse' && !blocked && !document.body.classList.contains('pre')
      ? findOrganismAt(e.clientX, e.clientY) : null;
    scanPointer = { x: e.clientX, y: e.clientY };
    if (scanTarget) {
      scanEl.textContent = organismLabel(scanTarget);
      scanEl.style.left = Math.min(innerWidth - 210, e.clientX) + 'px';
      scanEl.style.top = Math.min(innerHeight - 62, e.clientY) + 'px';
      scanEl.classList.add('on');
    } else scanEl.classList.remove('on');
    const overPhage = scanTarget && scanTarget.kind === 'phage';
    document.body.style.cursor = (hover || overPhage) ? 'pointer' : '';
  });
  document.documentElement.addEventListener('pointerleave', () => {
    hover = false; scanTarget = null; scanEl.classList.remove('on'); document.body.style.cursor = '';
  });

  addEventListener('click', e => {
    if (document.body.classList.contains('pre')) return;
    if (e.target.closest('a,button,input,aside,header,.gene,.searchbox,#intro,#term')) return;
    const ph = findPhageAt(e.clientX, e.clientY);
    if (ph) { triggerPhageAttack(ph); return; }
    if (onHelix(e)) { pinned = !pinned; SFX.blip(); if (reduce) requestAnimationFrame(frame); }
  });

  function cell(x, y, r, a) {
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(76,201,255,.16)'; ctx.strokeStyle = '#4cc9ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(127,140,255,.8)'; ctx.beginPath(); ctx.arc(x, y, r * .35, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
  }
  function runTransition(ms) {
    const s = (ms - tx.start) / 1000, ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
    const cx = W / 2, cy = H / 2, k = tx.kind;
    if (k === 'divide') {
      const a = ease((s - .5) / .6), b = ease((s - 1.2) / .6), m = ease((s - 1.9) / 1.3);
      const quad = i => ({ x: cx + (i % 2 ? 1 : -1) * 70 * a, y: cy + (i < 2 ? -1 : 1) * 60 * b });
      if (m === 0) {
        const r = 52 * ease(s / .4) * (1 - .18 * a - .12 * b);
        for (let i = 0; i < 4; i++) { const q = quad(i); cell(q.x, q.y, r, 1); }
        return true;
      }
      for (let i = 0; i < 4; i++) { const q = quad(i); cell(q.x, q.y, 36 * (1 - m), 1 - m); }
      ctx.fillStyle = `rgba(150,200,255,${1 - .45 * m})`;
      nodes.forEach((p, i) => { const q = quad(i % 4); ctx.beginPath(); ctx.arc(q.x + (p.x - q.x) * m, q.y + (p.y - q.y) * m, p.r + 3 * (1 - m), 0, 6.283); ctx.fill(); });
      return m < 1;
    }
    if (k === 'bloom') {
      const p = clamp(s / 2.8), maxR = Math.hypot(cx, cy);
      for (let w = 0; w < 3; w++) {
        const wp = clamp((s - w * .35) / 1.8);
        if (wp > 0 && wp < 1) {
          ctx.strokeStyle = w % 2 ? `rgba(57,255,136,${(1 - wp) * .65})` : `rgba(76,201,255,${(1 - wp) * .8})`;
          ctx.lineWidth = 2.5 * (1 - wp); ctx.beginPath(); ctx.arc(cx, cy, wp * maxR * .75, 0, 6.283); ctx.stroke();
        }
      }
      const m = ease((s - .7) / 1.9);
      nodes.forEach((n, i) => {
        const ang = i * .45 + s * 1.4, rad = 28 * (1 - m);
        const sx = cx + Math.cos(ang) * rad, sy = cy + Math.sin(ang) * rad;
        dot(mix(sx, n.x, m), mix(sy, n.y, m), mix(4.5, n.r, m), i % 3 ? '#4cc9ff' : '#39ff88', .9);
      });
      ctx.globalAlpha = 1;
      return p < 1;
    }
    if (k === 'lattice') {
      const p = clamp(s / 2.6), rad = ease(p) * Math.hypot(cx, cy) * 1.1;
      ctx.strokeStyle = `rgba(76,201,255,${(1 - p) * .5})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 6.283); ctx.stroke();
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i], da = Math.hypot(a.x - cx, a.y - cy);
        if (da > rad) continue;
        dot(a.x, a.y, a.r + (1 - p) * 2.5, '#4cc9ff', .85);
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          if (Math.hypot(b.x - cx, b.y - cy) <= rad && Math.hypot(a.x - b.x, a.y - b.y) < 170) {
            line(a.x, a.y, b.x, b.y, '#4cc9ff', (1 - p * .6) * .35, 1);
          }
        }
      }
      ctx.globalAlpha = 1;
      return p < 1;
    }
    if (k === 'ripple') {
      const p = clamp(s / 2.8);
      for (let r = 0; r < 5; r++) {
        const rp = clamp((s - r * .28) / 1.7);
        if (rp > 0 && rp < 1) {
          ctx.strokeStyle = `rgba(94,230,168,${(1 - rp) * .55})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy, rp * Math.min(W, H) * .65, 0, 6.283); ctx.stroke();
        }
      }
      tx.sparks.slice(0, 20).forEach((sp, i) => {
        const dp = ease(s / 2.4), x = cx + sp.vx * dp * .8, y = cy + sp.vy * dp * .8;
        cell(x, y, sp.r * (1.2 - dp * .5), (1 - p) * .85);
      });
      return p < 1;
    }
    if (k === 'shatter') {
      const p = clamp(s / 2.4), fade = 1 - clamp((p - .5) / .5);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.283 + .2, len = ease(Math.min(1, s / .4)) * Math.hypot(cx, cy) * .9;
        line(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len, '#ff4d4d', fade * .55, 1.5);
      }
      tx.sparks.forEach((sp, i) => {
        const x = cx + sp.vx * s * 1.15, y = cy + sp.vy * s * 1.15;
        ctx.save(); ctx.translate(x, y); ctx.rotate(sp.rot + sp.vr * s);
        ctx.globalAlpha = fade; ctx.fillStyle = i % 3 ? 'rgba(255,77,77,.65)' : 'rgba(255,196,107,.7)';
        ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-sp.r, -sp.r * .5); ctx.lineTo(sp.r, 0); ctx.lineTo(-sp.r * .3, sp.r); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      });
      ctx.globalAlpha = 1;
      return p < 1;
    }
    if (k === 'emp') {
      const p = clamp(s / 2.3), fade = 1 - p;
      for (let w = 0; w < 3; w++) {
        const wp = clamp((s - w * .22) / 1.1);
        if (wp > 0 && wp < 1) {
          ctx.strokeStyle = w === 0 ? `rgba(255,77,77,${(1 - wp) * .9})` : `rgba(255,160,90,${(1 - wp) * .7})`;
          ctx.lineWidth = 4 * (1 - wp); ctx.beginPath(); ctx.arc(cx, cy, wp * Math.hypot(cx, cy), 0, 6.283); ctx.stroke();
        }
      }
      for (let g = 0; g < 8; g++) {
        if (Math.random() < .65 * fade) {
          ctx.fillStyle = `rgba(255,77,77,${.18 * fade})`;
          ctx.fillRect(0, Math.random() * H, W, 3 + Math.random() * 14);
        }
      }
      nodes.forEach(n => dot(n.x + (Math.random() - .5) * 14 * fade, n.y, n.r + 1.5 * fade, '#ff4d4d', .85));
      ctx.globalAlpha = 1;
      return p < 1;
    }
    if (k === 'swarm') {
      const p = clamp(s / 2.6), fade = 1 - clamp((p - .6) / .4);
      tx.sparks.slice(0, 18).forEach((sp, i) => {
        const d = ease(Math.min(1, s / 2.0)) * (160 + (i % 4) * 110);
        const a = sp.a + s * 1.1, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = fade;
        ctx.strokeStyle = '#ff4d6d'; ctx.fillStyle = 'rgba(255,77,77,.28)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(8, -8); ctx.lineTo(8, 0); ctx.lineTo(0, 5); ctx.lineTo(-8, 0); ctx.lineTo(-8, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(0, 16); ctx.moveTo(0, 16); ctx.lineTo(-7, 21); ctx.moveTo(0, 16); ctx.lineTo(7, 21); ctx.stroke();
        ctx.restore();
      });
      ctx.globalAlpha = 1;
      return p < 1;
    }
    /* 'purge': emergency thermal decontamination sweep */
    const p = clamp(s / 2.4), fade = 1 - clamp((p - .6) / .4);
    const sweepY = ease(Math.min(1, s / 1.5)) * H;
    const grad = ctx.createLinearGradient(0, sweepY - 80, 0, sweepY + 80);
    grad.addColorStop(0, 'transparent');
    grad.addColorStop(.5, `rgba(255,77,77,${.45 * fade})`);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad; ctx.fillRect(0, sweepY - 80, W, 160);
    line(0, sweepY, W, sweepY, '#ff9a9a', fade * .9, 2);
    tx.sparks.forEach(sp => {
      const y = (sweepY - Math.abs(sp.vy) * .35 * s + H) % H, x = cx + sp.vx * .9;
      dot(x, y, 2.5, '#ffc46b', fade * .8);
    });
    ctx.globalAlpha = 1;
    return p < 1;
  }

  function network() {
    for (const p of nodes) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
    }
    const lineRgb = LAB.fluoro ? '57,255,136' : '110,170,240';
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 150) { ctx.strokeStyle = `rgba(${lineRgb},${(1 - d / 150) * (LAB.fluoro ? .18 : .22)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      }
    }
    ctx.fillStyle = LAB.fluoro ? 'rgba(57,255,136,.5)' : 'rgba(150,200,255,.55)';
    for (const p of nodes) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
  }

  /* DNA -> unwinding -> transcription -> translation, looping */
  const PAIR = { A: 'T', T: 'A', G: 'C', C: 'G' };
  const COL = { A: '#5ee6a8', T: '#ff8f8f', U: '#ffc46b', G: '#b69cff', C: '#4cc9ff' };
  const clamp = v => Math.max(0, Math.min(1, v)), mix = (a, b, v) => a + (b - a) * v;

  function dot(x, y, r, fill, a) { if (a <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }
  function text(str, x, y, a, color = '#e6f0ff', size = 11) {
    if (a <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = color; ctx.font = size + 'px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
  }
  function line(x1, y1, x2, y2, color, a, w = 2) { if (a <= 0) return; ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function blob(x, y, rx, ry, color, a) { if (a <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.283); ctx.fill(); }

  const FOLD = Array.from({ length: 90 }, (_, i) => {
    if (i < 30) { const a = i * .75; return [-24 + Math.cos(a) * 13, -36 + i * 2.5, Math.sin(a) * 13]; }
    if (i < 45) { const u = (i - 30) / 15, a = u * Math.PI; return [-24 + u * 48, 38 + Math.sin(a) * 18, Math.sin(u * 6.283) * 22]; }
    if (i < 75) { const a = i * .75; return [24 + Math.cos(a) * 13, 38 - (i - 45) * 2.5, Math.sin(a) * 13]; }
    const u = (i - 75) / 14; return [24 - u * 44, -36 + Math.sin(u * 9) * 8, 26 * Math.sin(u * 3.14) + (i % 2) * 5];
  });

  function move(p, dt) {
    let vx = Math.cos(p.a), vy = Math.sin(p.a);
    p.x += vx * 34 * dt; p.y += vy * 34 * dt;
    if (W >= 1000) for (const el of document.querySelectorAll('.card, .scope, .hud, .gene')) {
      const b = el.getBoundingClientRect(), l = b.left - 62, r = b.right + 62, t = b.top - 78, u = b.bottom + 78;
      if (p.x <= l || p.x >= r || p.y <= t || p.y >= u) continue;
      const d = [p.x - l, r - p.x, p.y - t, u - p.y], side = d.indexOf(Math.min(...d));
      if (side === 0) { p.x = l; vx = -Math.abs(vx); } else if (side === 1) { p.x = r; vx = Math.abs(vx); }
      else if (side === 2) { p.y = t; vy = -Math.abs(vy); } else { p.y = u; vy = Math.abs(vy); }
    }
    if (p.x < 65) { p.x = 65; vx = Math.abs(vx); } if (p.x > W - 65) { p.x = W - 65; vx = -Math.abs(vx); }
    if (p.y < 130) { p.y = 130; vy = Math.abs(vy); } if (p.y > H - 115) { p.y = H - 115; vy = -Math.abs(vy); }
    p.a = Math.atan2(vy, vx);
  }

  function drawProtein(dt) {
    const p = protein; if (!p) return;
    p.age += dt; p.a += (Math.random() - .5) * dt * .8;
    const fold = clamp(p.age / 2.5), eaten = clamp((p.age - 15) / 4);
    if (!eaten) move(p, dt);
    const ry = p.age * .8, rx = p.age * .35;
    const pts = FOLD.slice(0, p.n).map((q, i) => {
      const x = mix(Math.sin(i * .2) * 8, q[0], fold), y = mix((i - 45) * 1.9, q[1], fold), z = q[2] * fold;
      const X = x * Math.cos(ry) + z * Math.sin(ry), Z = z * Math.cos(ry) - x * Math.sin(ry);
      const Yy = y * Math.cos(rx) - Z * Math.sin(rx), Zz = y * Math.sin(rx) + Z * Math.cos(rx);
      const k = 1.3 * 320 / (320 - Zz);
      return { x: p.x + X * k, y: p.y + Yy * k, z: Zz, k, i };
    });
    const first = Math.floor(eaten * p.n);
    ctx.lineCap = 'round';
    pts.slice(first + 1).map(b => [pts[b.i - 1], b]).sort((m, n) => m[1].z - n[1].z).forEach(([a, b]) => {
      const hue = LAB.fluoro ? 140 : 165 + b.i * 1.3, light = 52 + Math.max(-22, Math.min(24, b.z * .6));
      line(a.x, a.y, b.x, b.y, `hsl(${hue},85%,${light}%)`, .92, 7 * b.k);
    });
    ctx.lineCap = 'butt';
    if (p.age > 2.5 && p.age < 15) text(LAB.fluoro ? 'GFP Fold' : 'Protein', p.x, p.y + 100, .8);
    if (p.age > 13.5) {
      const here = clamp((p.age - 13.5) / 1.5), fade = 1 - clamp((p.age - 19) / 1.5);
      const t0 = pts[Math.min(p.n - 1, first)], px = mix(t0.x - 60, t0.x - 18, here), py = mix(t0.y + 30, t0.y, here);
      if (p.age < 17) for (let u = 0; u < 4; u++) dot(t0.x + 8 + u * 8, t0.y - 10 - u * 5, 5, '#ffc46b', 1 - eaten);
      for (let r = 0; r < 4; r++) blob(px, py - 21 + r * 14, r === 0 || r === 3 ? 20 : 24, 7, r === 0 || r === 3 ? '#7f8cff' : '#4a56b8', .85 * fade * here);
      text('Proteasome', px, py + 44, fade * here);
      for (let n = 0; n < Math.floor(eaten * 24); n++) {
        const since = p.age - 15 - n / 6, a = n * 2.4, d = since * 22;
        dot(px - 20 + Math.cos(a) * d, py + Math.sin(a) * d, 3, '#4cc9ff', 1 - since / 3);
      }
    }
    ctx.globalAlpha = 1;
    if (p.age > 22) protein = null;
  }

  const FISH_TAGS = ['wt', 'fli1:GFP', 'cmlc2:mCh', 'ectopic:GFP', 'ectopic:mCh', 'neural:CFP', 'somite:YFP'];
  function spawn() {
    const kind = ['fish', 'bacterium', 'phage', 'virus'][Math.random() * 4 | 0], left = Math.random() < .5;
    const fishTag = kind === 'fish' ? FISH_TAGS[Math.random() * FISH_TAGS.length | 0] : null;
    const patches = kind === 'fish' ? Array.from({ length: 4 }, () => ({ x: -20 + Math.random() * 44, y: -7 + Math.random() * 14, r: 3 + Math.random() * 4 })) : null;
    life.push({ kind, x: left ? -70 : W + 70, y: 90 + Math.random() * (H - 180), a: (left ? 0 : Math.PI) + (Math.random() - .5) * .9,
      v: kind === 'fish' ? 55 + Math.random() * 40 : 22 + Math.random() * 28, s: .75 + Math.random() * .55, age: 0, turn: 0,
      fishTag, patches,
      fp: kind === 'bacterium' ? 'gfp' : kind === 'phage' || kind === 'virus' ? 'mch' : (fishTag && /mCh/i.test(fishTag) ? 'mch' : fishTag === 'wt' ? 'wt' : 'gfp') });
  }

  function spawnBurst(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283, sp = 35 + Math.random() * 75;
      bursts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2 + Math.random() * 3, color, life: 1 });
    }
  }

  function drawBursts(dt) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .96; b.vy *= .96; b.life -= dt * .9;
      if (b.life <= 0) { bursts.splice(i, 1); continue; }
      dot(b.x, b.y, b.r, b.color, b.life);
    }
  }

  function organisms(dt) {
    nextLife -= dt;
    if (nextLife <= 0 && life.length < 5) { spawn(); nextLife = 3 + Math.random() * 6; }

    for (let i = life.length - 1; i >= 0; i--) {
      const o = life[i]; o.age += dt;

      /* Phage attack state machine */
      if (o.kind === 'phage' && o.attack) {
        const atk = o.attack, tgt = atk.target;
        atk.t += dt;
        if (!tgt || !life.includes(tgt)) { o.attack = null; continue; }
        if (atk.stage === 'seek') {
          const dx = tgt.x - o.x, dy = (tgt.y - 18 * tgt.s) - o.y, d = Math.hypot(dx, dy);
          if (d < 8) {
            atk.stage = 'inject'; atk.t = 0; tgt.lysing = true; tgt.v = 4; SFX.blip();
          } else {
            o.x += (dx / d) * 170 * dt; o.y += (dy / d) * 170 * dt;
          }
        } else if (atk.stage === 'inject') {
          o.x = tgt.x; o.y = tgt.y - 20 * tgt.s;
          if (atk.t > 1.5) { atk.stage = 'lyse'; atk.t = 0; SFX.pop(); }
        } else if (atk.stage === 'lyse') {
          o.x = tgt.x; o.y = tgt.y - 20 * tgt.s;
          if (atk.t > .9) {
            spawnBurst(tgt.x, tgt.y, LAB.fluoro ? '#39ff88' : '#5ee6a8', 22);
            spawnBurst(tgt.x, tgt.y, LAB.fluoro ? '#ff4d6d' : '#c9a8ff', 10);
            for (let k = 0; k < 2; k++) {
              life.push({ kind: 'phage', x: tgt.x + (k ? 12 : -12), y: tgt.y, a: Math.random() * 6.28, v: 32, s: .7, age: 0, turn: 0, fp: 'mch' });
            }
            const ti = life.indexOf(tgt);
            if (ti !== -1) life.splice(ti, 1);
            const oi = life.indexOf(o);
            if (oi !== -1) life.splice(oi, 1);
            continue;
          }
        }
      } else {
        o.turn = (o.turn + (Math.random() - .5) * dt * 3) * .98; o.a += o.turn * dt;
        o.x += Math.cos(o.a) * o.v * dt; o.y += Math.sin(o.a) * o.v * dt;
        if (o.x < -120 || o.x > W + 120 || o.y < -120 || o.y > H + 120 || o.age > 65) { life.splice(i, 1); continue; }
      }

      ctx.save(); ctx.translate(o.x, o.y);
      if (LAB.fluoro && o.fp !== 'wt') {
        const glow = o.fishTag === 'neural:CFP' ? '#4cc9ff' : o.fishTag === 'somite:YFP' ? '#ffd447' : o.fp === 'gfp' ? '#39ff88' : '#ff4d6d';
        ctx.shadowColor = glow; ctx.shadowBlur = 18;
      }
      ctx.rotate(o.kind === 'phage' ? (o.attack ? 0 : Math.sin(o.age * .7) * .6) : o.kind === 'virus' ? o.age * .4 : o.a);
      ctx.scale(o.s, o.kind === 'fish' && Math.cos(o.a) < 0 ? -o.s : o.s);
      ({ fish, bacterium, phage, virus })[o.kind](o.age, o);
      ctx.restore();

      /* Injection DNA line between docked phage and bacterium */
      if (o.kind === 'phage' && o.attack && (o.attack.stage === 'inject' || o.attack.stage === 'lyse')) {
        const tgt = o.attack.target;
        const p = Math.min(1, o.attack.t / 1.1);
        line(o.x, o.y + 18 * o.s, o.x, mix(o.y + 18 * o.s, tgt.y, p), LAB.fluoro ? '#ff4d6d' : '#ffc46b', .9, 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  function path(color, a, w, pts, fill) {
    ctx.globalAlpha = a; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
    if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
  }
  function fish(t, o) {
    const tag = o.fishTag || 'wt', fl = LAB.fluoro;
    const wag = Math.sin(t * 9) * 7;
    const isWT = tag === 'wt';
    const tagCol = tag.includes('GFP') ? '#39ff88' : tag.includes('mCh') ? '#ff4d6d' : tag.includes('CFP') ? '#4cc9ff' : '#ffd447';
    const finC = fl && !isWT && tag === 'fli1:GFP' ? '#39ff88' : '#9fd8ff';
    const bodyC = fl ? (isWT ? '#384659' : 'rgba(65,90,115,.65)') : '#b9c9d8';
    const stripeC = fl ? (isWT ? '#162030' : '#1b2b3d') : '#2b4f9e';

    path(finC, .85, 1.5, [[-30, 0], [-50, -13 + wag], [-43, wag], [-50, 13 + wag]], fl && tag === 'fli1:GFP' ? 'rgba(57,255,136,.38)' : 'rgba(120,190,255,.25)');
    const body = () => { ctx.beginPath(); ctx.moveTo(42, 0); ctx.quadraticCurveTo(15, -18, -32, -3); ctx.lineTo(-32, 3); ctx.quadraticCurveTo(15, 18, 42, 0); };
    ctx.globalAlpha = .88; body(); ctx.fillStyle = bodyC; ctx.fill();
    ctx.save(); body(); ctx.clip();
    ctx.fillStyle = stripeC; [-8, -2, 4, 10].forEach(y => ctx.fillRect(-34, y, 62, 2.8));

    /* Specific transgenic & ectopic reporter domains */
    if (tag === 'fli1:GFP') {
      line(-28, 0, 24, 0, '#39ff88', fl ? .95 : .22, 2.5);
    } else if (tag === 'cmlc2:mCh') {
      dot(17, 5, fl ? 5.5 : 3.2, '#ff4d6d', fl ? 1 : .35);
    } else if (tag === 'ectopic:GFP' || tag === 'ectopic:mCh') {
      (o.patches || []).forEach(pt => dot(pt.x, pt.y, pt.r, tagCol, fl ? .92 : .28));
    } else if (tag === 'neural:CFP') {
      line(-24, -4, 24, -4, '#4cc9ff', fl ? .95 : .25, 3);
      dot(20, -5, 4, '#4cc9ff', fl ? .95 : .25);
    } else if (tag === 'somite:YFP') {
      [-18, -6, 6, 16].forEach(sx => line(sx, -8, sx - 4, 8, '#ffd447', fl ? .9 : .25, 2.5));
    }
    ctx.restore();

    dot(29, -3, 3.8, '#fff', .95); dot(30, -3, 2, '#05070c', 1);
    path(finC, .7, 1, [[2, -10], [-14, -19], [-18, -7]], fl && tag === 'fli1:GFP' ? 'rgba(57,255,136,.35)' : 'rgba(120,190,255,.22)');
  }
  function bacterium(t, o) {
    const col = LAB.fluoro ? '#39ff88' : '#5ee6a8';
    const swell = o.lysing ? 1 + Math.sin(t * 25) * .08 + .22 : 1;
    ctx.scale(swell, swell);
    path(col, .75, 1.5, Array.from({ length: 22 }, (_, i) => [-20 - i * 2.4, Math.sin(i * .7 - t * 11) * (2 + i * .25)]));
    ctx.globalAlpha = .82; ctx.beginPath(); ctx.arc(-9, 0, 11, Math.PI / 2, Math.PI * 1.5); ctx.arc(14, 0, 11, -Math.PI / 2, Math.PI / 2); ctx.closePath();
    ctx.fillStyle = LAB.fluoro ? 'rgba(57,255,136,.32)' : 'rgba(94,230,168,.28)'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    path('#c8ffe6', .7, 1.5, [[-8, 1], [-3, -4], [2, 3], [7, -3], [12, 2]]);
    if (o.lysing) { dot(-4, 0, 3, '#ff4d6d', .9); dot(6, -3, 2.5, '#ff4d6d', .9); dot(3, 4, 2.5, '#ffc46b', .9); }
  }
  function phage() {
    const col = LAB.fluoro ? '#ff4d6d' : '#c9a8ff';
    const fill = LAB.fluoro ? 'rgba(255,77,109,.35)' : 'rgba(182,156,255,.3)';
    path(col, .9, 2, [[0, -30], [13, -22], [13, -8], [0, 0], [-13, -8], [-13, -22]], fill);
    path(col, .9, 5, [[0, 0], [0, 22]]);
    [-1, 1].forEach(d => { path(col, .9, 1.5, [[0, 22], [d * 12, 17], [d * 19, 33]]); path(col, .7, 1.5, [[0, 22], [d * 6, 21], [d * 9, 35]]); });
  }
  function virus() {
    const col = LAB.fluoro ? '#ff4d6d' : '#ff8f8f';
    for (let i = 0; i < 12; i++) { const a = i * .5236, x = Math.cos(a), y = Math.sin(a); path(col, .75, 2, [[x * 14, y * 14], [x * 23, y * 23]]); dot(x * 24, y * 24, 3, col, .85); }
    dot(0, 0, 15, col, .35); dot(-4, -3, 4, '#ffc0c0', .65); dot(5, 4, 3, '#ffc0c0', .65);
  }

  window.restartGene = () => { clock = 9; protein = null; };

  function helix(t, clock) {
    const CODING = GENE.seq, N = Math.max(3, CODING.length), AA = GENE.protein(CODING), L = AA.length;
    const { wide, cx, R } = geo(), labels = hover || pinned;
    const T = clock % 34, top = 96, gap = (H - 60 - top) / Math.max(1, N - 1), Y = i => top + i * gap;
    const dim = wide || labels ? 1 : .3;
    const back = clamp((T - 31.5) / 2);
    const old = (1 - clamp((T - 30) / 1.5)) * dim;
    const unwind = clamp((T - 6) / 3), loseCoding = clamp((T - 9) / 1.2);
    const made = clamp((T - 10) / 6) * N, loseTemplate = clamp((T - 16) / 1.2), centre = clamp((T - 17) / 1.2);
    const stage = T < 6 || T >= 31.5 ? 'DNA' : T < 9 ? 'UNWINDING' : T < 17 ? 'TRANSCRIPTION' : 'TRANSLATION';
    text(stage, cx, 74, dim, LAB.fluoro ? '#39ff88' : '#4cc9ff', 12);
    const loose = clamp((T - 16.5) / 2.5) * (1 - back);
    const bend = i => {
      const f = i / Math.max(1, N - 1);
      const d = Math.sin(f * 5 + t * .45) * 24 + (.5 - f) * 40;
      const r = Math.sin(f * 9 - t * .8) * 38 + Math.sin(f * 4 + t * .5) * 16;
      return mix(d, r, loose);
    };

    const dna = (alphaCoding, alphaTemplate, u) => {
      for (let i = 0; i < N; i++) {
        const k = clamp(u * 1.7 - i / N * .7), a = t + i * .55, z = Math.sin(a) * (1 - k), y = Y(i);
        const o = bend(i), x1 = o + mix(cx + Math.cos(a) * R, cx - 46, k), x2 = o + mix(cx - Math.cos(a) * R, cx + 46, k);
        const b1 = CODING[i], b2 = PAIR[b1] || 'N';
        line(x1, y, x2, y, 'rgb(110,170,240)', .35 * (1 - k) * Math.min(alphaCoding, alphaTemplate));
        if (i < N - 1) {
          const n = clamp(u * 1.7 - (i + 1) / N * .7), c = Math.cos(t + (i + 1) * .55) * R;
          line(x1, y, bend(i + 1) + mix(cx + c, cx - 46, n), Y(i + 1), LAB.fluoro ? '#39ff88' : '#4cc9ff', .45 * alphaCoding);
          line(x2, y, bend(i + 1) + mix(cx - c, cx + 46, n), Y(i + 1), LAB.fluoro ? '#ff4d6d' : '#7f8cff', .45 * alphaTemplate);
        }
        dot(x1, y, 4 + z * 1.6, LAB.fluoro ? '#39ff88' : '#4cc9ff', (.8 + z * .2) * alphaCoding);
        dot(x2, y, 4 - z * 1.6, LAB.fluoro ? '#ff4d6d' : '#7f8cff', (.8 - z * .2) * alphaTemplate);
        if (labels || k > .6) { text(b1, x1 - 12, y, alphaCoding); text(b2, x2 + 12, y, alphaTemplate); }
      }
    };
    if (T < 17.2) dna((1 - loseCoding) * dim, (1 - loseTemplate) * dim, unwind);
    if (back > 0) dna(back * dim, back * dim, 0);

    if (T >= 10 && T < 31.5) {
      const mx = mix(cx - 4, cx, centre), count = Math.min(N, Math.floor(made));
      for (let i = 0; i < count; i++) {
        const b = CODING[i] === 'T' ? 'U' : CODING[i], y = Y(i);
        const x = mx + bend(i);
        if (i) line(mx + bend(i - 1), Y(i - 1), x, y, '#ffc46b', .7 * old);
        line(x, y, cx + 46 + bend(i), y, COL[b] || '#fff', .5 * (1 - loseTemplate) * old);
        dot(x, y, 4, COL[b] || '#fff', old); text(b, x + 14, y, old, COL[b] || '#fff');
      }
      if (T < 16) { const idx = Math.min(N - 1, Math.floor(made)), y = Y(idx), o = bend(idx); blob(cx + 14 + o, y, 62, 30, 'rgba(127,140,255,.28)', old); text('RNA Pol', cx - 76 + o, y, old); }
      if (count) { text('5′', mx + bend(0), top - 11, centre * old, '#ffc46b'); text('3′', mx + bend(N - 1), Y(N - 1) + 16, centre * clamp(made - N + 1) * old, '#ffc46b'); }
    }

    if (T >= 18) {
      const p = clamp((T - 19) / 10) * L, done = Math.min(L, Math.floor(p) + (T >= 19 ? 1 : 0));
      const pos = Math.floor(p) + clamp((p % 1) * 3 - 2);
      const y = Y(Math.min(N - 1, pos * 3 + 1)), arrive = clamp(T - 18), released = clamp((T - 29.2) / 1);
      const ra = arrive * (1 - released) * old, o = bend(Math.min(N - 1, pos * 3 + 1)), rx = cx + o + (1 - arrive) * 80 + released * 60;
      blob(rx + 14, y, 36, Math.min(48, gap * 2.1), 'rgba(76,201,255,.2)', ra);
      blob(rx - 6, y, 22, Math.min(36, gap * 1.6), 'rgba(127,140,255,.25)', ra);
      const maxCodons = Math.floor(N / 3);
      text(!L ? 'No start codon' : pos >= L ? (L < maxCodons ? 'STOP' : 'No stop codon') : 'Ribosome', rx + 62, y, ra);
      const step = Math.max(24, gap * 1.15);
      let px = cx + o - 36, py = y;
      const gone = clamp((T - 29.2) / .5);
      for (let j = done - 1; j >= 0; j--) {
        const age = done - 1 - j;
        const bx = cx + o - 50 - (age % 2) * 26 - Math.sin(age * .9 + t * 2) * 8, by = y - age * step * .8;
        if (age) line(px, py, bx, by, '#e6f0ff', .5 * old * (1 - gone));
        dot(bx, by, 12, j ? '#2f6bff' : '#1f9d78', old * (1 - gone)); text(AA[j], bx, by, old * (1 - gone), '#fff', 10);
        px = bx; py = by;
      }
      if (L && T >= 29.2 && T < 30 && !protein) protein = { n: Math.max(12, Math.min(90, L * 10)), x: cx + o - 60, y: Math.max(130, y - 90), age: 0, a: Math.PI * (.5 + Math.random()) };
    }
    ctx.globalAlpha = 1;
  }

  function frame(ms) {
    ctx.clearRect(0, 0, W, H);
    const dt = Math.max(0, Math.min(50, ms - last)) / 1000 * (hover ? 2.5 : 1); last = ms;
    phase += dt * .65; if (!document.body.classList.contains('pre')) clock += dt * .6;
    if (tx !== null) { if (!runTransition(ms)) tx = null; } else if (!window.LAB3D) network();
    helix(phase, clock);
    drawCrispr(ms);
    if (!document.body.classList.contains('pre')) {
      organisms(dt * .85);
      drawBursts(dt);
      front2d.clearRect(0, 0, W, H); ctx = W >= 1000 ? front2d : back2d; drawProtein(dt * .6); ctx = back2d;
      drawScanner();
    }
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

/* ===== Clock + DNA sequence ticker ===== */
(function () {
  const clock = document.getElementById('clock');
  const tick = () => clock.textContent = new Date().toLocaleTimeString('en-GB');
  tick(); setInterval(tick, 1000);
  let s = ''; for (let i = 0; i < 260; i++) s += 'ATGC'[Math.random() * 4 | 0] + (i % 4 === 3 ? ' ' : '');
  document.getElementById('seq').textContent = 'SEQ // ' + s +
    '   //   LATEST PUB: J. GLOB. ANTIMICROB. RESIST. 2026   //   UNITS ONLINE: 3   //   ACTIVE GENE: GFP   //   ';
})();

/* ===== Inventory: Stats and Alerts Panel ===== */
(function () {
  const alertList = document.getElementById('alert-list'), alertCount = document.getElementById('alert-count');
  const records = [];

  function parseDate(raw) {
    if (!raw) return null;
    const d = new Date(raw);
    return isNaN(d.getTime()) ? null : d;
  }
  function pushItem(raw, loc, kind) {
    if (raw == null) return;
    const obj = typeof raw === 'string' ? { name: raw } : raw;
    const name = String(obj.name || obj.reagent || obj.title || obj.label || obj.chemical || '').trim();
    if (!name) return;
    const qty = obj.qty ?? obj.quantity ?? obj.stock ?? obj.amount ?? obj.count;
    const min = obj.minQty ?? obj.min ?? obj.threshold ?? 1;
    const exp = parseDate(obj.expiry ?? obj.exp ?? obj.expires ?? obj.expiryDate ?? obj.expiresAt);
    const notes = obj.notes || obj.cat || obj.category || obj.cas || '';
    records.push({ name, loc, kind, qty, min, exp, unit: obj.unit || '', status: obj.status || '', low: !!obj.lowStock, notes });
  }

  try {
    const saved = JSON.parse(localStorage.getItem('labInventory.v1'));
    if (saved) {
      const units = saved.profiles ? saved.profiles.flatMap(p => p.units || []) : (saved.units || []);
      const boxes = units.flatMap(u => (u.sections || []).flatMap(s => s.boxes || []));
      const filled = boxes.reduce((n, b) => n + Object.keys(b.items || {}).length, 0);
      const ps = saved.profiles || [saved];
      const eq = ps.reduce((n, p) => n + (p.equipment || []).length, 0);
      const ch = ps.reduce((n, p) => n + (p.chemicals || []).length, 0);
      const cell = (v, l) => `<div><strong>${v}</strong>${l}</div>`;
      document.getElementById('stats').innerHTML = cell(units.length, 'Fridges') + cell(boxes.length, 'Boxes') + cell(filled, 'Filled') + cell(eq + ' / ' + ch, 'Equip / Chem');

      units.forEach(u => {
        const uName = u.name || u.label || u.id || 'Fridge';
        (u.sections || []).forEach(s => {
          const sName = s.name || s.label || '';
          (s.boxes || []).forEach(b => {
            const bName = b.name || b.label || b.id || 'Box';
            const locBase = [uName, sName, bName].filter(Boolean).join(' › ');
            Object.entries(b.items || {}).forEach(([slot, item]) => pushItem(item, `${locBase} [${slot}]`, 'Box'));
          });
        });
      });
      ps.forEach(p => {
        (p.chemicals || []).forEach(c => pushItem(c, c.location || c.shelf || 'Chemical Storage', 'Chemical'));
        (p.equipment || []).forEach(e => pushItem(e, e.location || 'Lab Equipment', 'Equipment'));
      });
    }
  } catch (e) {}

  /* Populate Alerts Panel */
  const now = Date.now(), soonMs = 30 * 864e5;
  const alerts = [];
  for (const r of records) {
    if (r.exp) {
      const diff = r.exp.getTime() - now;
      if (diff < 0) alerts.push({ name: r.name, loc: r.loc, tag: 'Expired', crit: true });
      else if (diff < soonMs) alerts.push({ name: r.name, loc: r.loc, tag: `Exp ${Math.ceil(diff / 864e5)}d`, crit: false });
    }
    const numQty = typeof r.qty === 'number' ? r.qty : parseFloat(r.qty);
    if (r.low || String(r.status).toLowerCase() === 'low' || (!isNaN(numQty) && numQty <= r.min)) {
      alerts.push({ name: r.name, loc: r.loc, tag: isNaN(numQty) ? 'Low stock' : `Qty: ${numQty}${r.unit}`, crit: !isNaN(numQty) && numQty <= 0 });
    }
  }
  alertCount.textContent = alerts.length;
  const attn = document.getElementById('inv-attn');
  if (attn) { attn.hidden = !alerts.length; attn.textContent = alerts.length + (alerts.length === 1 ? ' item needs attention' : ' items need attention'); }
  if (!records.length) {
    alertList.innerHTML = `<div class="alert-row ok"><span>No inventory saved yet</span><span class="alert-tag">Sync</span></div>`;
  } else if (!alerts.length) {
    alertList.innerHTML = `<div class="alert-row ok"><span>All ${records.length} items nominal</span><span class="alert-tag">OK</span></div>`;
  } else {
    alertList.innerHTML = alerts.slice(0, 8).map(a =>
      `<div class="alert-row ${a.crit ? 'crit' : ''}" title="${a.loc}"><span>${a.name}</span><span class="alert-tag">${a.tag}</span></div>`
    ).join('');
  }
})();

/* ===== Startup replay trigger ===== */
(function () {
  function replayIntro() {
    const u = new URL(location.href);
    u.searchParams.set('intro', '1');
    location.assign(u.href);
  }
  document.getElementById('reboot-btn').addEventListener('click', replayIntro);
  document.getElementById('system-online').addEventListener('click', replayIntro);
  document.getElementById('system-online').style.cursor = 'pointer';
})();

/* ===== Intro sequence ===== */
(function () {
  const intro = document.getElementById('intro'), body = document.body;
  const shell = document.querySelectorAll('header.top, main');
  const finishPage = () => { body.classList.remove('pre'); shell.forEach(el => { el.inert = false; }); };

  let seen = false; try { seen = localStorage.getItem('introSeen.v2'); } catch (e) {}
  if (/[?&]intro(?:=1)?(?:&|$)/.test(location.search)) {
    seen = false;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
  }
  if (seen || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    intro.remove();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) finishPage();
    else requestAnimationFrame(() => requestAnimationFrame(finishPage));
    return;
  }
  try { localStorage.setItem('introSeen.v2', '1'); } catch (e) {}

  /* keep keyboard / screen-reader focus inside the intro while it plays */
  shell.forEach(el => { el.inert = true; });

  let h = '';
  for (let k = 0; k < 12; k++) { const y = 14 + k * 18;
    h += `<g style="--i:${k}"><line x1="20" x2="100" y1="${y}" y2="${y}"/><circle class="a" cx="60" cy="${y}" r="6"/><circle class="b" cx="60" cy="${y}" r="6"/></g>`; }
  document.getElementById('ih').innerHTML = h;

  const title = document.getElementById('ititle'), strand = document.getElementById('strand'), log = document.getElementById('log');
  const ring = document.getElementById('ringp'), bar = document.getElementById('pbar'), pct = document.getElementById('pct');
  const hint = document.getElementById('hint'), badge = document.getElementById('badge'), skipBtn = document.getElementById('skip');
  const timers = []; const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const GL = 'ATGC<>/#%01', clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Press and hold to override';

  const DURATION = 6, HOLD_SPEED = 3;                 // seconds at normal speed / override multiplier
  const pace = p => p < .3 ? 1.6 : p < .7 ? .7 : 1.4; // fast start, short stall, quick finish
  const STEPS = [
    [.04, 'Initializing genomic core'], [.16, 'Calibrating sequencer array'], [.28, 'Culturing cell lines'],
    [.40, 'Sterilizing pipettes'], [.52, 'Feeding the zebrafish'], [.64, 'Counting reagents (twice)'],
    [.76, 'Waking the centrifuge'], [.86, 'Verifying researcher credentials']
  ];
  const BREACH = [
    ['Unauthorized override key inserted', 'FAIL'], ['Security failure. Security failure.', 'FAIL'],
    ['Alerting the lab cat', 'SENT'], ['Bypassing firewall with a pipette', 'LOL'],
    ['Who gave you a key?!', 'WHO'], ['Deleting evidence (Ctrl+Z)', 'FAIL'],
    ['Fume hood is judging you', 'YES'], ['Intruder detected: probably Dr. Aziz', 'BREACH'],
    ['Autoclaving the firewall', 'OOPS'], ['Pretending this is fine', 'FINE']
  ];

  const strandIv = setInterval(() => { let s = ''; for (let i = 0; i < 28; i++) s += 'ATGC'[Math.random() * 4 | 0]; strand.textContent = s; }, 70);

  let scrIv;
  function scramble(text, dur) {
    clearInterval(scrIv); const t0 = performance.now();
    scrIv = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / dur), n = Math.floor(p * text.length);
      title.textContent = text.slice(0, n) + Array.from(text.slice(n), c => c === ' ' ? ' ' : GL[Math.random() * GL.length | 0]).join('');
      if (p >= 1) clearInterval(scrIv);
    }, 40);
  }
  function addLine(msg, res, bad) {
    const d = document.createElement('div'); if (bad) d.className = 'bad'; d.textContent = '> ' + msg;
    const r = document.createElement('span'); r.className = 'ok'; r.textContent = res; d.appendChild(r); log.appendChild(d);
    while (log.children.length > 5) log.removeChild(log.firstChild);
    SFX.blip();
  }
  const progress = v => {
    ring.style.strokeDashoffset = (553 * (1 - v / 100)).toFixed(2);
    bar.style.width = v.toFixed(2) + '%';
    pct.textContent = Math.round(v) + '%';
  };

  /* heartbeat trace: sharp on high-DPI screens, redrawn on resize */
  const ecg = document.getElementById('ecg'), ex = ecg.getContext('2d');
  let cw = innerWidth;
  function sizeEcg() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cw = innerWidth;
    ecg.width = cw * dpr; ecg.height = 90 * dpr;
    ex.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeEcg(); addEventListener('resize', sizeEcg);
  const bump = (u, c, w, hh) => hh * Math.exp(-(((u - c) / w) ** 2));
  const wave = x => { const u = (x % 220) / 220; return bump(u, .2, .04, 7) - bump(u, .37, .012, 8) + bump(u, .4, .014, 38) - bump(u, .43, .012, 14) + bump(u, .65, .06, 11); };

  let p = 0, held = false, granted = false, wasForced = false, loopOn = true, ended = false, stepIdx = 0, bi = 0, nextMsg = 0, last = performance.now();
  const col = () => intro.classList.contains('breach') ? '#ff4d4d' : '#4cc9ff';

  function setBreach(on) {
    intro.classList.toggle('breach', on);
    title.classList.remove('ok');
    if (on) { nextMsg = 0; scramble('SECURITY BREACH', 500); }
    else { scramble('AzizLab', 400); addLine('Override aborted. We saw nothing.', 'OK'); }
  }

  function grant() {
    granted = true;
    const forced = intro.classList.contains('breach');
    wasForced = forced;
    if (forced) {
      scramble('ACCESS FORCED', 500);
      addLine('Override successful. Nobody saw anything.', 'SHH', true);
      badge.innerHTML = '<strong>Intruder</strong>AzizLab<br>Clearance: Stolen';
    } else {
      title.classList.add('ok'); scramble('ACCESS GRANTED', 500); SFX.chime();
      addLine('Verifying researcher credentials', 'GRANTED');
      /* "ready" beat: brief white flash on the ring */
      ring.style.stroke = '#fff';
      later(() => { ring.style.stroke = ''; }, 150);
    }
    later(() => { badge.classList.add('on'); SFX.blip(); }, 400);
  }

  function loop(now) {
    if (!loopOn || !intro.isConnected) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    p = Math.min(1, p + dt * (held && !granted ? HOLD_SPEED : pace(p)) / DURATION);

    if (held && !granted) { nextMsg -= dt; if (nextMsg <= 0) { const m = BREACH[bi++ % BREACH.length]; addLine(m[0], m[1], true); nextMsg = .45; } }
    while (stepIdx < STEPS.length - 1 && p >= STEPS[stepIdx][0]) {
      const breach = intro.classList.contains('breach');
      addLine(STEPS[stepIdx][1], breach ? 'BYPASSED' : 'OK', breach); stepIdx++;
    }
    progress(p * 100);

    const s = clamp(p / .5), flat = clamp((p - .88) / .04);
    ex.clearRect(0, 0, cw, 90); ex.strokeStyle = col(); ex.lineWidth = 2;
    ex.shadowColor = col(); ex.shadowBlur = p < .05 ? 0 : 8 + 18 * flat;   // blur is the costliest part of this loop
    ex.beginPath(); for (let x = 0; x <= s * cw; x += 2) ex.lineTo(x, 52 - wave(x) * (1 - flat)); ex.stroke();

    if (p >= .9 && !granted) grant();
    if (p >= 1 && !ended) { ended = true; later(reveal, 700); }
    requestAnimationFrame(loop);
  }

  let done = false;
  function reveal(skipped) {
    if (done) return; done = true; loopOn = false;
    timers.forEach(clearTimeout); clearInterval(strandIv); clearInterval(scrIv);
    removeEventListener('keydown', onKey); removeEventListener('resize', sizeEcg);
    intro.classList.add('open');
    if (skipped === true) finishPage();
    else {
      window.playTransition(wasForced || intro.classList.contains('breach'));
      setTimeout(finishPage, 350);            // page rises in as the doors open
    }
    setTimeout(() => intro.remove(), 1200);
  }

  /* keyboard skip (Esc / Enter / Space) */
  function onKey(e) {
    if (done) return;
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(true); }
  }
  addEventListener('keydown', onKey);

  /* hold left click (or press and hold on touch) to override */
  intro.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('#skip') || granted || done) return;
    held = true; setBreach(true);
  });
  const release = () => { if (!held) return; held = false; if (!granted && !done) setBreach(false); };
  addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('blur', release);

  scramble('AzizLab', 1000);
  later(() => hint.classList.add('on'), 1200);
  skipBtn.addEventListener('click', () => reveal(true));
  skipBtn.focus({ preventScroll: true });
  later(() => reveal(true), 15000);           // failsafe: never trap a visitor on the intro
  requestAnimationFrame(loop);
})();

/* ===== Interactive microscope & tab title ===== */
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.getElementById('scope');
  const c = canvas.getContext('2d');
  const control = document.getElementById('scope-control');
  const magLabel = document.getElementById('scope-mag');
  const modeLabel = document.getElementById('scope-mode');
  const mags = ['100×', '400×', '1000× OIL'];
  const modes = ['PHASE CONTRAST', 'DUAL-CHANNEL FLUORESCENCE'];
  let mag = 1, mode = 0;
  const cells = Array.from({ length: 11 }, (_, i) => ({ x: Math.random() * 440, y: Math.random() * 440, r: 18 + Math.random() * 28, v: .15 + Math.random() * .4, p: Math.random() * 6, mch: i % 2 === 1 }));
  function advanceScope(switchMode = false) {
    if (switchMode) mode = (mode + 1) % modes.length;
    else mag = (mag + 1) % mags.length;
    magLabel.textContent = 'MAG ' + mags[mag];
    modeLabel.textContent = modes[mode] + ' · SHIFT-CLICK TO SWITCH MODE';
    SFX.blip();
  }
  control.addEventListener('click', e => advanceScope(e.shiftKey));
  control.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); advanceScope(e.shiftKey); }
  });
  function draw(ms) {
    const dual = mode === 1 || LAB.fluoro;
    const zoom = [0.72, 1, 1.42][mag];
    c.fillStyle = dual ? '#020503' : '#0a1626'; c.fillRect(0, 0, 440, 440);
    c.save(); c.translate(220, 220); c.scale(zoom, zoom); c.translate(-220, -220);
    for (const k of cells) {
      k.x += k.v; k.y += Math.sin(ms / 1400 + k.p) * .25; if (k.x - k.r > 440) k.x = -k.r;
      c.save();
      if (dual) {
        const col = k.mch ? '#ff4d6d' : '#39ff88';
        c.shadowColor = col; c.shadowBlur = 16;
        c.fillStyle = k.mch ? 'rgba(255,77,109,.28)' : 'rgba(57,255,136,.28)';
        c.strokeStyle = col;
      } else {
        c.fillStyle = 'rgba(76,201,255,.14)'; c.strokeStyle = 'rgba(140,210,255,.7)';
      }
      c.lineWidth = 2;
      c.beginPath(); c.ellipse(k.x, k.y, k.r, k.r * (.8 + Math.sin(ms / 900 + k.p) * .08), k.p, 0, 6.283); c.fill(); c.stroke();
      c.fillStyle = dual ? (k.mch ? '#ff99ac' : '#a8ffcb') : 'rgba(127,140,255,.65)';
      c.beginPath(); c.arc(k.x + k.r * .2, k.y, k.r * .3, 0, 6.283); c.fill();
      c.restore();
    }
    c.restore();
    c.strokeStyle = dual ? 'rgba(57,255,136,.35)' : 'rgba(230,240,255,.45)'; c.lineWidth = 1.5; c.beginPath();
    c.moveTo(220, 0); c.lineTo(220, 440); c.moveTo(0, 220); c.lineTo(440, 220); c.stroke();
    c.beginPath(); c.arc(220, 220, 40, 0, 6.283); c.stroke();
    if (!still) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
  const title = document.title;
  document.addEventListener('visibilitychange', () => { document.title = document.hidden ? 'Signal lost… return to AzizLab' : title; });
})();

/* ===== Mutation & custom DNA sequence editor ===== */
(function () {
  const box = document.getElementById('codons'), out = document.getElementById('gresult'), input = document.getElementById('ginput');
  if (!box || !input) return; // gene editor now lives on the Bio-Sim page
  let baseRef = GENE.WILD;

  function render() {
    const s = GENE.seq, maxC = Math.floor(s.length / 3), p = GENE.protein(s);
    input.value = s;
    box.innerHTML = Array.from({ length: maxC }, (_, i) => `<div class="codon">` + [0, 1, 2].map(j => { const k = i * 3 + j;
      return `<button type="button" data-k="${k}" class="${s[k] === baseRef[k] ? '' : 'mut'}" aria-label="Base ${k + 1}, ${s[k]}">${s[k]}</button>`; }).join('') + `<span>${GENE.aa(s, i)}</span></div>`).join('');
    const notes = [];
    if (s.length === baseRef.length) {
      for (let i = 0; i < maxC; i++) {
        if (s.substr(i * 3, 3) === baseRef.substr(i * 3, 3)) continue;
        const a = GENE.aa(baseRef, i), b = GENE.aa(s, i);
        if (p.length && i > p.length) continue;
        notes.push(i === 0 ? 'Start codon lost' : a === b ? `Silent (${a}${i + 1})` : b === 'Stop' ? `Nonsense: premature stop at codon ${i + 1}` : a === 'Stop' ? 'Stop codon lost' : `Missense: ${a}${i + 1}${b}`);
      }
    } else {
      notes.push(`Custom sequence (${s.length} nt)`);
    }
    const mrna = s.replace(/T/g, 'U');
    out.textContent = (notes.join(' · ') || (s === baseRef ? 'Reference sequence' : 'No effect on the protein')) +
      ` | mRNA: 5′-${mrna.slice(0, 18)}${mrna.length > 18 ? '…' : ''}-3′ → ` +
      (p.length ? `${p.length} aa: ${p.join('–')}` : 'no protein made (needs ATG start)');
  }

  window.setGeneSeq = (seq, asRef = false) => {
    const clean = String(seq || '').toUpperCase().replace(/[^ATGC]/g, '').slice(0, 45);
    if (clean.length < 3) return false;
    GENE.seq = clean;
    if (asRef) baseRef = clean;
    render();
    if (window.restartGene) window.restartGene();
    SFX.blip();
    return true;
  };

  box.addEventListener('click', e => {
    const k = e.target.dataset.k; if (k === undefined) return;
    const next = 'ATGC'[('ATGC'.indexOf(GENE.seq[k]) + 1) % 4];
    window.setGeneSeq(GENE.seq.slice(0, +k) + next + GENE.seq.slice(+k + 1));
    const btn = box.querySelector(`[data-k="${k}"]`);
    if (btn) btn.focus();
  });
  document.getElementById('gapply').addEventListener('click', () => window.setGeneSeq(input.value, true));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') window.setGeneSeq(input.value, true); });
  document.getElementById('gwild').addEventListener('click', () => window.setGeneSeq(GENE.WILD, true));
  document.getElementById('ggfp').addEventListener('click', () => window.setGeneSeq(GENE.GFP, true));
  document.getElementById('greset').addEventListener('click', () => window.setGeneSeq(GENE.WILD, true));
  render();
})();

/* ===== Global red-alert effect ===== */
window.triggerBreachAlert = () => {
  const flash = document.getElementById('breach-flash');
  flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
  setTimeout(() => flash.classList.remove('on'), 1700);
};

/* ===== Secret Terminal ===== */
(function () {
  const modal = document.getElementById('term'), out = document.getElementById('term-out');
  const form = document.getElementById('term-form'), inp = document.getElementById('term-cmd');
  const steam = document.getElementById('steam');

  function log(txt, cls = '') {
    const div = document.createElement('div');
    if (cls) div.className = cls;
    div.textContent = txt;
    out.appendChild(div);
    out.scrollTop = out.scrollHeight;
  }
  function toggle(force) {
    const open = typeof force === 'boolean' ? force : !modal.classList.contains('open');
    modal.classList.toggle('open', open);
    if (open) {
      if (!out.childElementCount) log('AZIZLAB BIO-SHELL v4.2 // Level 4 Clearance verified. Type "help" for commands.', 'ok');
      inp.focus();
    }
  }

  addEventListener('keydown', e => {
    if (document.body.classList.contains('pre')) return;
    if (e.key === '`' || (e.ctrlKey && e.key.toLowerCase() === 'k')) {
      e.preventDefault(); toggle();
    } else if (e.key === 'Escape' && modal.classList.contains('open')) {
      toggle(false);
    }
  });
  document.getElementById('term-close').addEventListener('click', () => toggle(false));
  document.getElementById('brand-trig').addEventListener('dblclick', () => toggle(true));

  form.addEventListener('submit', e => {
    e.preventDefault();
    const raw = inp.value.trim(); inp.value = '';
    if (!raw) return;
    log('az@lab:~$ ' + raw, 'cmd');
    const [cmd, ...rest] = raw.split(/\s+/);
    const arg = rest.join('');
    switch (cmd.toLowerCase()) {
      case 'help':
        log('Commands: transcribe <DNA>, autoclave, phage, fluoro, gfp, crispr, breach, inventory, status, clear, exit');
        break;
      case 'transcribe': {
        const seq = (arg || GENE.seq).toUpperCase().replace(/[^ATGC]/g, '');
        if (seq.length < 3) { log('Error: provide >= 3 A/T/G/C bases.', 'warn'); break; }
        if (window.setGeneSeq) window.setGeneSeq(seq, true);
        const mrna = seq.replace(/T/g, 'U'), aa = GENE.protein(seq);
        log(`5'-${mrna}-3'`, 'ok');
        log(`Peptide (${aa.length} aa): ${aa.length ? aa.join('-') : 'No Met start codon'}`);
        break;
      }
      case 'autoclave':
        log('Pressurizing chamber... heating to 121 °C @ 15 PSI...', 'warn');
        steam.classList.add('on'); SFX.chime();
        setTimeout(() => { steam.classList.remove('on'); log('Sterilization complete. All stray spores neutralized.', 'ok'); SFX.blip(); }, 2600);
        break;
      case 'phage':
        window.triggerPhageAttack();
        log('Bacteriophage lytic cycle initiated on background canvas.', 'ok');
        break;
      case 'fluoro':
      case 'gfp':
        window.setFluoro();
        log('Fluorescence excitation toggled: ' + (LAB.fluoro ? 'GFP / mCherry ACTIVE' : 'OFF'), 'ok');
        break;
      case 'crispr':
        if (window.triggerCrisprCut) window.triggerCrisprCut();
        log('CRISPR-Cas9 guide locked. Visual DNA cleavage event triggered.', 'ok');
        break;
      case 'breach':
        if (window.triggerBreachAlert) window.triggerBreachAlert();
        log('SECURITY BREACH // RED ALERT STROBE ENGAGED.', 'warn');
        break;
      case 'inventory': {
        const count = document.getElementById('alert-count')?.textContent || '0';
        const rows = [...document.querySelectorAll('#alert-list .alert-row')].map(el => el.textContent.trim()).join(' | ');
        log(`FRIDGE / BOX SUMMARY: ${rows || 'No saved inventory records'} | ALERT COUNT: ${count}`, 'ok');
        break;
      }
      case 'status':
        log(`Active gene: ${GENE.seq} | Fluorescence: ${LAB.fluoro ? 'ON' : 'OFF'} | Clearance: Level 4`, 'ok');
        break;
      case 'clear':
        out.innerHTML = '';
        break;
      case 'exit':
      case 'quit':
        toggle(false);
        break;
      default:
        log(`Unknown command "${cmd}". Type "help".`, 'warn');
    }
  });
})();

/* ===== Live Research Showcase preview from publications.json ===== */
(function () {
  const box = document.getElementById('pub-mini');
  if (!box) return;
  const esc = s => String(s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m]));
  const sanitizeInline = html => {
    const tmp = document.createElement('div');
    tmp.innerHTML = String(html || '');
    tmp.querySelectorAll('*').forEach(el => {
      if (!/^(I|EM|B|STRONG|SUB|SUP)$/i.test(el.tagName)) el.replaceWith(document.createTextNode(el.textContent));
      else for (const a of [...el.attributes]) el.removeAttribute(a.name);
    });
    return tmp.innerHTML;
  };
  const iconFor = txt => {
    const t = txt.toLowerCase();
    if (/crispr|cas9|edit|gene|dna|rna|genom/.test(t)) return `<svg viewBox="0 0 32 32"><path d="M4 16h24M11 8l5 8-5 8M21 8l-5 8 5 8" stroke="#4cc9ff" fill="none" stroke-width="2"/></svg>`;
    if (/zebrafish|danio|fish|gfp|fluores|imaging/.test(t)) return `<svg viewBox="0 0 32 32"><ellipse cx="16" cy="16" rx="10" ry="5" stroke="#39ff88" fill="rgba(57,255,136,.15)" stroke-width="1.8"/><circle cx="21" cy="15" r="1.5" fill="#fff"/></svg>`;
    if (/phage|bacter|microb|antibiotic|amr|virus|acinetobacter|resistan/.test(t)) return `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" stroke="#ffc46b" fill="none" stroke-width="1.8"/><circle cx="12" cy="14" r="2.2" fill="#5ee6a8"/><circle cx="20" cy="18" r="3" stroke="#ff4d6d" fill="none" stroke-dasharray="2 2"/></svg>`;
    return `<svg viewBox="0 0 32 32"><circle cx="10" cy="12" r="3" fill="#4cc9ff"/><circle cx="22" cy="10" r="3" fill="#39ff88"/><circle cx="17" cy="22" r="3" fill="#ffc46b"/><path d="M10 12L22 10L17 22Z" stroke="rgba(120,170,230,.5)" fill="none" stroke-width="1.4"/></svg>`;
  };
  (async () => {
    for (const url of ['publications.json', 'https://mazizhossain.github.io/publications.json']) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const data = await res.json();
        const pubs = (data.publications || []).slice().sort((a, b) => (b.year || 0) - (a.year || 0)).slice(0, 3);
        if (!pubs.length) return;
        box.innerHTML = pubs.map(p =>
          `<div class="pub-row">${iconFor(p.title + ' ' + p.journal)}<div><b>${sanitizeInline(p.title)}</b>${esc(p.journal)}${p.year ? ' · ' + esc(p.year) : ''}</div></div>`
        ).join('');
        return;
      } catch (e) {}
    }
  })();
})();

/* ===== First-time Card Transition Sequences ===== */
(function () {
  const KEY = 'azizlab.cardSeen.v1';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ov = document.getElementById('card-tx'), prog = document.getElementById('ctx-prog');
  const ico = document.getElementById('ctx-ico'), codeEl = document.getElementById('ctx-code');
  const titleEl = document.getElementById('ctx-title'), logEl = document.getElementById('ctx-log');
  const bar = document.getElementById('ctx-bar'), skipBtn = document.getElementById('ctx-skip');

  const vOv = document.getElementById('vault-tx'), vLog = document.getElementById('vlog');
  const vTitle = document.getElementById('vtitle'), vSkip = document.getElementById('vskip');
  const vPins = [0, 1, 2, 3].map(i => document.getElementById('vp' + i));

  const SEQS = {
    prf: {
      code: 'ID // PRF-01', title: 'Accessing Dossier',
      icon: '<circle cx="32" cy="22" r="11"/><path d="M10 56q0-18 22-18t22 18"/>',
      steps: [
        ['Verifying biometric signature', 'OK'],
        ['Decrypting researcher dossier', 'OK'],
        ['Syncing academic profile', 'OK'],
        ['Clearance confirmed', 'GRANTED']
      ]
    },
    sim: {
      code: 'ID // SIM-03', title: 'Booting Bio-Sandbox',
      icon: '<circle cx="32" cy="32" r="22"/><path d="M22 22c6 6 14-6 20 0M22 42c6-6 14 6 20 0M28 16v32M36 16v32"/>',
      steps: [
        ['Loading CRISPR-Cas9 & base editors', 'OK'],
        ['Seeding petri dish & phage engines', 'OK'],
        ['Calibrating fluorescence optics', 'OK'],
        ['Pressurizing simulation bay', 'READY']
      ]
    },
    pub: {
      code: 'ID // PUB-04', title: 'Querying Archive',
      icon: '<path d="M12 10h28l12 12v32H12z"/><path d="M40 10v12h12M20 32h24M20 40h18M20 24h12"/>',
      steps: [
        ['Connecting to publications.json', 'OK'],
        ['Resolving DOI & citation index', 'OK'],
        ['Generating molecular visuals', 'OK'],
        ['Archive ready', 'OPEN']
      ]
    }
  };

  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  let timers = [], targetUrl = null;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  function resetAll() {
    timers.forEach(clearTimeout); timers = [];
    ov.classList.remove('on');
    prog.style.strokeDashoffset = '289';
    bar.style.width = '0%';
    vOv.classList.remove('on', 'spin', 'vent', 'open');
    vPins.forEach(p => p.classList.remove('off'));
    targetUrl = null;
  }
  addEventListener('pageshow', e => { if (e.persisted) resetAll(); });

  function goNow() {
    const url = targetUrl;
    resetAll();
    if (url) location.href = url;
  }
  skipBtn.addEventListener('click', goNow);
  vSkip.addEventListener('click', goNow);

  function addLog(el, [msg, res]) {
    const d = document.createElement('div'); d.textContent = '> ' + msg;
    const s = document.createElement('span'); s.className = 'ok'; s.textContent = res;
    d.appendChild(s); el.appendChild(d);
    while (el.children.length > 4) el.removeChild(el.firstChild);
  }

  function runVault(url) {
    targetUrl = url;
    vLog.innerHTML = '';
    vTitle.textContent = 'Unsealing Vault';
    vPins.forEach(p => p.classList.remove('off'));
    vOv.classList.remove('spin', 'vent', 'open');
    vOv.classList.add('on');
    void vOv.offsetWidth;
    SFX.blip();
    addLog(vLog, ['Engaging −80 °C cryo-lock protocol', 'ARMED']);

    [0, 1, 2, 3].forEach(i => later(() => {
      vPins[i].classList.add('off');
      SFX.blip();
      if (i === 1) addLog(vLog, ['Retracting quad locking bolts', '2/4']);
      if (i === 3) addLog(vLog, ['All mechanical bolts retracted', '4/4']);
    }, 350 + i * 320));

    later(() => {
      vOv.classList.add('spin');
      addLog(vLog, ['Rotating vault seal & venting N₂', '−80 °C']);
      SFX.blip();
    }, 1550);

    later(() => {
      vOv.classList.add('vent');
      vTitle.textContent = 'Seal Released';
      SFX.chime();
    }, 2350);

    later(() => {
      vOv.classList.add('open');
      addLog(vLog, ['Cryo-vault doors open', 'ACCESS']);
    }, 2900);

    later(goNow, 4200);
  }

  document.querySelectorAll('.card[data-tx]').forEach(card => {
    card.addEventListener('click', e => {
      if (reduce || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const id = card.dataset.tx;
      if (seen[id]) return;

      if (id === 'inv') {
        e.preventDefault();
        seen[id] = 1;
        try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (err) {}
        runVault(card.href);
        return;
      }

      const cfg = SEQS[id];
      if (!cfg) return;
      e.preventDefault();
      seen[id] = 1;
      try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (err) {}

      targetUrl = card.href;
      codeEl.textContent = cfg.code;
      titleEl.textContent = cfg.title;
      ico.innerHTML = cfg.icon;
      logEl.innerHTML = '';
      prog.style.strokeDashoffset = '289';
      bar.style.width = '0%';
      ov.classList.add('on');
      void ov.offsetWidth;
      SFX.blip();

      requestAnimationFrame(() => {
        prog.style.strokeDashoffset = '0';
        bar.style.width = '100%';
        addLog(logEl, cfg.steps[0]);
      });
      later(() => { addLog(logEl, cfg.steps[1]); SFX.blip(); }, 850);
      later(() => { addLog(logEl, cfg.steps[2]); SFX.blip(); }, 1700);
      later(() => { addLog(logEl, cfg.steps[3]); SFX.chime(); }, 2550);
      later(goNow, 3500);
    });
  });
})();
