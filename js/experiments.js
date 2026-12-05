/* NOTES FOR AI AGENTS / FUTURE EDITORS
   - Do NOT rewrite or regenerate this whole file. Search for the section you need and change only those lines.
   - Sections are marked "/* ===== name ===== *\/": shared helpers (top, unmarked), Tabs,
     1. DNA Expression, 2. CRISPR-Cas9, 3. Petri Dish, 4. Zebrafish, 5. Phage.
   - Each numbered section is its own IIFE; shared globals are `fluoro`, `aa()`, `translate()`.
   - Element IDs are defined in experiments.html; keep both files in sync.
   - Specimen Chamber lives in visual-lab.js / visual-lab.css, not here.
*/
const CODE = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG';
const AA_NAME = { A:'Ala', C:'Cys', D:'Asp', E:'Glu', F:'Phe', G:'Gly', H:'His', I:'Ile', K:'Lys', L:'Leu', M:'Met', N:'Asn', P:'Pro', Q:'Gln', R:'Arg', S:'Ser', T:'Thr', V:'Val', W:'Trp', Y:'Tyr', '*':'Stop' };
const aa = (seq, i) => i * 3 + 2 < seq.length ? AA_NAME[CODE[[0,1,2].reduce((n,j)=>n*4+'TCAG'.indexOf(seq[i*3+j]),0)]] : '';
const translate = seq => {
  const out = [], maxC = Math.floor(seq.length / 3);
  if (!maxC || aa(seq, 0) !== 'Met') return out;
  for (let i = 0; i < maxC && aa(seq, i) !== 'Stop'; i++) out.push(aa(seq, i));
  return out;
};

let fluoro = false;
const fbtn = document.getElementById('fluoro-btn');
fbtn.addEventListener('click', () => {
  fluoro = !fluoro;
  document.body.classList.toggle('fluoro', fluoro);
  fbtn.setAttribute('aria-pressed', fluoro);
  fbtn.textContent = fluoro ? 'Fluorescence: GFP/mCh' : 'Fluorescence: Off';
});

/* Tabs */
document.querySelectorAll('.tab').forEach(t => {
  t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => { x.classList.remove('active'); x.setAttribute('aria-selected', 'false'); });
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    t.classList.add('active'); t.setAttribute('aria-selected', 'true');
    document.getElementById('tab-' + t.dataset.tab).classList.add('active');
  });
});

/* ===== 1. DNA Expression & Base Editing ===== */
(function () {
  let ref = 'ATGGCTAAAGGTGAACTGTTCACCTGGTAA', seq = ref, editMode = 'cycle', animT = 0;
  const inp = document.getElementById('dna-in'), box = document.getElementById('expr-codons'), out = document.getElementById('expr-out');
  const cv = document.getElementById('expr-cv'), ctx = cv.getContext('2d');

  document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('[data-edit]').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); editMode = b.dataset.edit;
  }));

  function render() {
    inp.value = seq;
    const maxC = Math.floor(seq.length / 3);
    box.innerHTML = Array.from({ length: maxC }, (_, i) => `<div class="codon">` + [0,1,2].map(j => {
      const k = i * 3 + j;
      return `<button type="button" data-k="${k}" class="${seq[k] === ref[k] ? '' : 'mut'}">${seq[k]}</button>`;
    }).join('') + `<span>${aa(seq, i)}</span></div>`).join('');
    const mrna = seq.replace(/T/g, 'U'), pep = translate(seq);
    out.innerHTML = `<div><b>Coding (sense) DNA (5′→3′):</b> <span class="hl">${seq}</span> (${seq.length} nt)</div>` +
      `<div><b>mRNA Transcript:</b> <span class="warn">5′-${mrna}-3′</span></div>` +
      `<div><b>Polypeptide:</b> <span class="ok">${pep.length ? pep.join(' – ') + ` (${pep.length} aa)` : 'No valid Met start codon'}</span></div>`;
  }

  function applySeq(s, setRef) {
    const clean = s.toUpperCase().replace(/[^ATGC]/g, '').slice(0, 60);
    if (clean.length < 3) return;
    seq = clean; if (setRef) ref = clean;
    animT = 0; render();
  }

  box.addEventListener('click', e => {
    const k = e.target.dataset.k; if (k === undefined) return;
    const cur = seq[+k];
    let nxt = cur;
    if (editMode === 'cycle') nxt = 'ATGC'[('ATGC'.indexOf(cur) + 1) % 4];
    else if (editMode === 'cbe') nxt = cur === 'C' ? 'T' : cur;
    else if (editMode === 'abe') nxt = cur === 'A' ? 'G' : cur;
    if (nxt !== cur) applySeq(seq.slice(0, +k) + nxt + seq.slice(+k + 1), false);
  });

  document.getElementById('dna-run').addEventListener('click', () => applySeq(inp.value, true));
  document.getElementById('dna-preset').addEventListener('change', e => applySeq(e.target.value, true));
  document.getElementById('dna-reset').addEventListener('click', () => applySeq(ref, true));

  const BCOL = { A:'#5ee6a8', T:'#ff8f8f', U:'#ffc46b', G:'#b69cff', C:'#4cc9ff' };
  function loop() {
    animT = (animT + 0.016) % 14;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const n = seq.length, x0 = 40, x1 = cv.width - 40, step = (x1 - x0) / Math.max(1, n - 1);
    const prog = Math.min(1, animT / 6);
    const made = Math.floor(prog * n);
    /* DNA backbone */
    ctx.strokeStyle = 'rgba(120,170,230,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, 56); ctx.lineTo(x1, 56); ctx.stroke();
    ctx.font = '12px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center';
    for (let i = 0; i < n; i++) {
      const x = x0 + i * step;
      ctx.fillStyle = BCOL[seq[i]]; ctx.beginPath(); ctx.arc(x, 56, 4.5, 0, 6.283); ctx.fill();
      ctx.fillText(seq[i], x, 40);
      if (i < made) {
        const u = seq[i] === 'T' ? 'U' : seq[i];
        ctx.fillStyle = BCOL[u]; ctx.beginPath(); ctx.arc(x, 125, 4.5, 0, 6.283); ctx.fill();
        ctx.fillText(u, x, 145);
      }
    }
    /* RNA Pol */
    if (animT < 6.5) {
      const px = x0 + prog * (x1 - x0);
      ctx.fillStyle = 'rgba(127,140,255,.28)'; ctx.strokeStyle = '#7f8cff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(px, 90, 28, 44, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e6f0ff'; ctx.fillText('RNA Pol', px, 94);
    }
    /* Ribosome & Peptide */
    if (animT >= 6) {
      const pep = translate(seq), rp = Math.min(1, (animT - 6) / 6.5);
      const rx = x0 + rp * Math.max(1, pep.length * 3 - 1) * step;
      ctx.fillStyle = 'rgba(76,201,255,.2)'; ctx.strokeStyle = '#4cc9ff';
      ctx.beginPath(); ctx.ellipse(rx, 130, 34, 24, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e6f0ff'; ctx.fillText('Ribosome', rx, 170);
      const count = Math.min(pep.length, Math.floor(rp * (pep.length + 0.99)));
      for (let j = 0; j < count; j++) {
        const ax = 60 + j * 44, ay = 218;
        if (j) { ctx.strokeStyle = '#8fa3bf'; ctx.beginPath(); ctx.moveTo(ax - 44, ay); ctx.lineTo(ax, ay); ctx.stroke(); }
        ctx.fillStyle = j === 0 ? '#1f9d78' : fluoro ? '#39ff88' : '#2f6bff';
        ctx.beginPath(); ctx.arc(ax, ay, 14, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(pep[j], ax, ay + 4);
      }
    }
    requestAnimationFrame(loop);
  }
  render(); loop();
})();

/* ===== 2. CRISPR-Cas9 Locus Editor ===== */
(function () {
  const inp = document.getElementById('cr-seq'), pamList = document.getElementById('pam-list'), out = document.getElementById('cr-out');
  const cv = document.getElementById('cr-cv'), ctx = cv.getContext('2d');
  const orig = inp.value;
  const LOCUS_MAX = 120; /* keep equal to maxlength of #cr-seq in the HTML */
  let seq = orig, pams = [], sel = 0, cleaved = false, cutPos = -1, statusTxt = 'Select a PAM site and cleave with Cas9 RNP.';

  function scan() {
    seq = inp.value.toUpperCase().replace(/[^ATGC]/g, '').slice(0, LOCUS_MAX);
    inp.value = seq; pams = []; cleaved = false; cutPos = -1;
    for (let i = 20; i <= seq.length - 3; i++) {
      if (seq[i + 1] === 'G' && seq[i + 2] === 'G') pams.push(i);
    }
    sel = pams.length ? 0 : -1;
    renderPams(); draw();
  }

  function renderPams() {
    pamList.innerHTML = pams.length
      ? pams.map((p, idx) => `<button type="button" class="pam-chip ${idx === sel ? 'active' : ''}" data-i="${idx}">PAM @ ${p + 1} (${seq.slice(p, p + 3)})</button>`).join('')
      : '<span style="color:var(--warn);font:12px monospace">No 5′-NGG-3′ PAM found after pos 20.</span>';
    out.innerHTML = `<div>${statusTxt}</div>`;
    if (sel >= 0) {
      const p = pams[sel], sgrna = seq.slice(p - 20, p).replace(/T/g, 'U');
      out.innerHTML = `<div><b>Target sgRNA (20 nt):</b> <span class="hl">5′-${sgrna}-3′</span> | <b>PAM:</b> <span class="ok">${seq.slice(p, p + 3)}</span></div><div>${statusTxt}</div>`;
    }
  }

  pamList.addEventListener('click', e => {
    const i = e.target.dataset.i; if (i === undefined) return;
    sel = +i; cleaved = false; cutPos = -1; statusTxt = 'Cas9-sgRNA complex armed.'; renderPams(); draw();
  });

  document.getElementById('cr-scan').addEventListener('click', scan);
  document.getElementById('cr-cut').addEventListener('click', () => {
    if (sel < 0) return;
    cutPos = pams[sel] - 3; cleaved = true;
    statusTxt = `Double-strand break induced 3 bp upstream of PAM (between nt ${cutPos} & ${cutPos + 1}). Choose NHEJ or HDR repair.`;
    renderPams(); draw();
  });
  document.getElementById('cr-nhej').addEventListener('click', () => {
    if (!cleaved) return;
    const del = 1 + Math.floor(Math.random() * 3);
    seq = seq.slice(0, cutPos) + seq.slice(cutPos + del);
    inp.value = seq; cleaved = false;
    const effect = del % 3 ? 'frameshift, likely knockout' : 'in-frame deletion, protein may keep some function';
    statusTxt = `NHEJ repair introduced a ${del}-bp deletion (${effect}).`;
    scan();
  });
  document.getElementById('cr-hdr').addEventListener('click', () => {
    if (!cleaved) return;
    const donor = 'ATGGTGAGCAAG';
    if (seq.length + donor.length > LOCUS_MAX) { statusTxt = `Insert would exceed ${LOCUS_MAX} nt. Restore the locus first.`; renderPams(); return; }
    seq = seq.slice(0, cutPos) + donor + seq.slice(cutPos);
    inp.value = seq; cleaved = false;
    statusTxt = `HDR knocked in donor tag (${donor}) cleanly at the cut site!`;
    scan();
  });
  document.getElementById('cr-reset').addEventListener('click', () => { inp.value = orig; statusTxt = 'Genomic locus restored.'; scan(); });

  function draw() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    const n = seq.length, x0 = 30, x1 = cv.width - 30, step = (x1 - x0) / Math.max(1, n - 1);
    const p = sel >= 0 ? pams[sel] : -1;
    const COMP = { A:'T', T:'A', G:'C', C:'G' };
    ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center';
    if (p >= 0) {
      const gx1 = x0 + (p - 20) * step - 6, gx2 = x0 + (p + 3) * step + 6;
      ctx.fillStyle = cleaved ? 'rgba(255,77,109,.15)' : 'rgba(76,201,255,.12)';
      ctx.strokeStyle = cleaved ? '#ff4d6d' : '#4cc9ff';
      ctx.fillRect(gx1, 56, gx2 - gx1, 118); ctx.strokeRect(gx1, 56, gx2 - gx1, 118);
      ctx.fillStyle = '#e6f0ff'; ctx.fillText(cleaved ? 'Cas9 DSB Cleavage' : 'Cas9-sgRNA RNP', (gx1 + gx2) / 2, 44);
    }
    for (let i = 0; i < n; i++) {
      const gap = cleaved && i >= cutPos ? 14 : 0;
      const x = x0 + i * step + gap;
      const isPam = p >= 0 && i >= p && i < p + 3;
      const isGuide = p >= 0 && i >= p - 20 && i < p;
      ctx.fillStyle = isPam ? '#39ff88' : isGuide ? '#4cc9ff' : '#8fa3bf';
      ctx.fillText(seq[i], x, 92);
      ctx.fillText(COMP[seq[i]] || 'N', x, 152);
      ctx.strokeStyle = 'rgba(120,170,230,.28)';
      ctx.beginPath(); ctx.moveTo(x, 98); ctx.lineTo(x, 140); ctx.stroke();
    }
    if (cleaved) {
      const cx = x0 + (cutPos - 0.3) * step + 7;
      ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(cx, 66); ctx.lineTo(cx, 170); ctx.stroke();
      ctx.setLineDash([]); ctx.lineWidth = 1;
    }
  }
  scan();
})();

/* ===== 3. Petri Dish & Antibiotic Disc Assay ===== */
(function () {
  const cv = document.getElementById('petri'), ctx = cv.getContext('2d');
  const out = document.getElementById('petri-out');
  let tool = 'seed';
  const colonies = [], discs = [], seeded = new Set();
  const PX_PER_MM = 412 / 90; /* 90 mm plate drawn with radius 206 px */
  const STRAINS = {
    ecoli:   { name: 'E. coli (GFP+)', col: '#5ee6a8', fcol: '#39ff88', sens: { AMP: 95, KAN: 78, CIP: 115, CTL: 0 } },
    saureus: { name: 'S. aureus (mCherry+)', col: '#ff9ebb', fcol: '#ff4d6d', sens: { AMP: 60, KAN: 92, CIP: 105, CTL: 0 } },
    paer:    { name: 'P. aeruginosa (AMR)', col: '#7fd8ff', fcol: '#4cc9ff', sens: { AMP: 18, KAN: 28, CIP: 75, CTL: 0 } }
  };

  document.querySelectorAll('[data-ptool]').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('[data-ptool]').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); tool = b.dataset.ptool;
  }));

  function insidePlate(x, y) { return Math.hypot(x - 220, y - 220) < 195; }

  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * (cv.width / r.width), y = (e.clientY - r.top) * (cv.height / r.height);
    if (!insidePlate(x, y)) return;
    if (tool === 'seed') {
      const st = document.getElementById('strain-sel').value;
      seeded.add(st);
      for (let i = 0; i < 4; i++) {
        const cx = x + (Math.random() - .5) * 18, cy = y + (Math.random() - .5) * 18;
        if (insidePlate(cx, cy)) colonies.push({ x: cx, y: cy, r: 2, maxR: 7 + Math.random() * 8, st });
      }
    } else {
      const ab = document.getElementById('ab-sel').value;
      discs.push({ x, y, ab, t: 0 });
    }
    updateReadout();
  });

  document.getElementById('petri-lawn').addEventListener('click', () => {
    const st = document.getElementById('strain-sel').value;
    seeded.add(st);
    for (let i = 0; i < 95; i++) {
      const a = Math.random() * 6.283, rad = Math.sqrt(Math.random()) * 185;
      colonies.push({ x: 220 + Math.cos(a) * rad, y: 220 + Math.sin(a) * rad, r: 2, maxR: 6 + Math.random() * 6, st });
    }
    updateReadout();
  });

  document.getElementById('petri-clear').addEventListener('click', () => { colonies.length = 0; discs.length = 0; seeded.clear(); updateReadout(); });

  function updateReadout() {
    /* sens = zone RADIUS in px; Kirby-Bauer reports DIAMETER. Values are illustrative, not CLSI data. */
    const summary = discs.map(d => {
      const zones = [...seeded].map(k => {
        const r = STRAINS[k].sens[d.ab];
        return `${STRAINS[k].name}: ${r ? Math.round(2 * r / PX_PER_MM) + ' mm' : 'no zone'}`;
      }).join('; ');
      return `${d.ab} [${zones || 'no strain seeded'}]`;
    }).join(', ');
    out.innerHTML = `<div><b>Colonies:</b> ${colonies.length} | <b>Discs (simulated zone diameter):</b> ${discs.length ? summary : 'None'}</div>` +
      `<div>Colonies grow unless inhibited inside an antibiotic diffusion halo.</div>`;
  }

  function frame() {
    ctx.fillStyle = fluoro ? '#020604' : '#08121f';
    ctx.fillRect(0, 0, 440, 440);
    /* agar ring */
    ctx.strokeStyle = 'rgba(120,170,230,.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(220, 220, 206, 0, 6.283); ctx.stroke();

    for (const d of discs) d.t = Math.min(1, d.t + 0.012);

    for (let i = colonies.length - 1; i >= 0; i--) {
      const c = colonies[i], spec = STRAINS[c.st];
      let inhibited = false;
      for (const d of discs) {
        const halo = spec.sens[d.ab] * d.t;
        if (Math.hypot(c.x - d.x, c.y - d.y) < halo) { inhibited = true; break; }
      }
      if (inhibited) {
        c.r -= 0.14;
        if (c.r <= 0.3) { colonies.splice(i, 1); continue; }
      } else if (c.r < c.maxR) {
        c.r += 0.05;
      }
      ctx.save();
      if (fluoro) { ctx.shadowColor = spec.fcol; ctx.shadowBlur = 12; }
      ctx.fillStyle = fluoro ? spec.fcol : spec.col;
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.283); ctx.fill();
      ctx.restore();
    }

    /* antibiotic discs & subtle diffusion halos */
    for (const d of discs) {
      /* one dashed ring per seeded strain, at that strain's real inhibition radius */
      for (const k of seeded) {
        const r = STRAINS[k].sens[d.ab] * d.t;
        if (!r) continue;
        ctx.strokeStyle = STRAINS[k].col; ctx.globalAlpha = .45; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, 6.283); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#e6f0ff'; ctx.beginPath(); ctx.arc(d.x, d.y, 12, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#04070d'; ctx.font = 'bold 9px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center';
      ctx.fillText(d.ab, d.x, d.y + 3);
    }
    requestAnimationFrame(frame);
  }
  frame();
})();

/* ===== 4. Zebrafish Behavior Tank ===== */
(function () {
  const cv = document.getElementById('fish-cv'), ctx = cv.getContext('2d');
  const out = document.getElementById('fish-out'), lineSel = document.getElementById('zf-line'), lblBtn = document.getElementById('zf-labels');
  const W = cv.width, H = cv.height;
  /* Swimming speed (px/s): tune these */
  const CRUISE_MIN = 35, CRUISE_RANGE = 15, FEED_BOOST = 3;
  let last = 0;
  const fish = [], food = [], ripples = [];
  let eaten = 0, showLabels = true;

  function addFish(tag = lineSel.value) {
    const patches = Array.from({ length: 4 }, () => ({ x: -12 + Math.random() * 26, y: -4 + Math.random() * 8, r: 2 + Math.random() * 2.8 }));
    fish.push({ x: 80 + Math.random() * (W - 160), y: 70 + Math.random() * (H - 140), a: Math.random() * 6.28, v: CRUISE_MIN + Math.random() * CRUISE_RANGE, boost: 1, tag, patches, t: Math.random() * 6 });
  }
  function seed() {
    fish.length = 0; food.length = 0; ripples.length = 0; eaten = 0;
    ['wt', 'fli1:GFP', 'cmlc2:mCh', 'ectopic:GFP', 'somite:YFP'].forEach(t => addFish(t));
    updateOut();
  }
  function updateOut() {
    const counts = fish.reduce((m, f) => ((m[f.tag] = (m[f.tag] || 0) + 1), m), {});
    const summary = Object.entries(counts).map(([k, v]) => `${k} (${v})`).join(' · ');
    out.innerHTML = `<b>Population (${fish.length}):</b> ${summary} | <b>Pellets eaten:</b> ${eaten} — Toggle <b>Fluorescence</b> in header to excite reporters.`;
  }
  seed();

  document.getElementById('zf-add').addEventListener('click', () => { addFish(lineSel.value); updateOut(); });
  lblBtn.addEventListener('click', () => {
    showLabels = !showLabels;
    lblBtn.classList.toggle('active', showLabels);
    lblBtn.setAttribute('aria-pressed', showLabels);
    lblBtn.textContent = showLabels ? 'Labels: On' : 'Labels: Off';
  });
  document.getElementById('zf-feed').addEventListener('click', () => {
    const x = 140 + Math.random() * (W - 280), y = 80 + Math.random() * (H - 160);
    for (let i = 0; i < 4; i++) food.push({ x: x + (Math.random() - .5) * 30, y: y + (Math.random() - .5) * 20, vy: 10 });
    ripples.push({ x, y, r: 4, a: 1 }); updateOut();
  });
  document.getElementById('zf-reset').addEventListener('click', seed);

  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
    for (let i = 0; i < 4; i++) food.push({ x: x + (Math.random() - .5) * 24, y: y + (Math.random() - .5) * 18, vy: 10 });
    ripples.push({ x, y, r: 4, a: 1 }); updateOut();
  });

  function frame(now = 0) {
    /* real elapsed time, so speed is the same on 60 Hz and 120 Hz screens */
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    ctx.fillStyle = fluoro ? '#010402' : '#030812'; ctx.fillRect(0, 0, W, H);
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i]; rp.r += 35 * dt; rp.a -= dt * .9;
      if (rp.a <= 0) { ripples.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(76,201,255,${rp.a * .5})`; ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, 6.283); ctx.stroke();
    }
    for (let i = food.length - 1; i >= 0; i--) {
      const f = food[i]; f.y += f.vy * dt;
      if (f.y > H - 12) { food.splice(i, 1); updateOut(); continue; }
      ctx.fillStyle = fluoro ? '#39ff88' : '#ffc46b';
      ctx.beginPath(); ctx.arc(f.x, f.y, 4, 0, 6.283); ctx.fill();
    }
    for (const o of fish) {
      /* speed up quickly when food appears, slow down gently afterwards */
      o.boost += ((food.length ? FEED_BOOST : 1) - o.boost) * Math.min(1, dt * (food.length ? 4 : 1.5));
      o.t += dt * (0.4 + 0.4 * o.boost); /* tail beats faster when swimming faster */
      if (food.length) {
        let best = food[0], bd = Math.hypot(best.x - o.x, best.y - o.y);
        for (const f of food) { const d = Math.hypot(f.x - o.x, f.y - o.y); if (d < bd) { bd = d; best = f; } }
        let diff = Math.atan2(best.y - o.y, best.x - o.x) - o.a;
        while (diff > Math.PI) diff -= 6.283; while (diff < -Math.PI) diff += 6.283;
        o.a += diff * Math.min(1, dt * 5);
        o.x += Math.cos(o.a) * o.v * o.boost * dt; o.y += Math.sin(o.a) * o.v * o.boost * dt;
        if (bd < 20) { food.splice(food.indexOf(best), 1); eaten++; updateOut(); }
      } else {
        o.a += (Math.random() - .5) * .06;
        o.x += Math.cos(o.a) * o.v * o.boost * dt; o.y += Math.sin(o.a) * o.v * o.boost * dt;
        /* turn back toward the tank and clamp, so fish cannot jitter along a wall */
        if (o.x < 36 || o.x > W - 36) { o.a = Math.PI - o.a; o.x = Math.max(36, Math.min(W - 36, o.x)); }
        if (o.y < 30 || o.y > H - 30) { o.a = -o.a; o.y = Math.max(30, Math.min(H - 30, o.y)); }
      }
      const tag = o.tag, isWT = tag === 'wt';
      const tagCol = tag.includes('GFP') ? '#39ff88' : tag.includes('mCh') ? '#ff4d6d' : tag.includes('CFP') ? '#4cc9ff' : '#ffd447';
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.a);
      const wag = Math.sin(o.t * 10) * 5;
      if (fluoro && !isWT) { ctx.shadowColor = tagCol; ctx.shadowBlur = 16; }
      ctx.fillStyle = fluoro ? (isWT ? '#384659' : 'rgba(65,92,118,.75)') : '#b9c9d8';
      ctx.beginPath(); ctx.ellipse(0, 0, 24, 9, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = fluoro && tag === 'fli1:GFP' ? '#39ff88' : '#9fd8ff';
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-36, -9 + wag); ctx.lineTo(-36, 9 + wag); ctx.closePath(); ctx.fill();

      ctx.save();
      ctx.beginPath(); ctx.ellipse(0, 0, 24, 9, 0, 0, 6.283); ctx.clip();
      ctx.fillStyle = fluoro ? '#162230' : '#2b4f9e';
      ctx.fillRect(-24, -4, 48, 2); ctx.fillRect(-24, 2, 48, 2);
      if (tag === 'fli1:GFP') {
        ctx.fillStyle = '#39ff88'; ctx.globalAlpha = fluoro ? 1 : .28; ctx.fillRect(-20, -1, 34, 2.2);
      } else if (tag === 'cmlc2:mCh') {
        ctx.fillStyle = '#ff4d6d'; ctx.globalAlpha = fluoro ? 1 : .35; ctx.beginPath(); ctx.arc(10, 3.5, fluoro ? 4.2 : 2.6, 0, 6.283); ctx.fill();
      } else if (tag === 'ectopic:GFP' || tag === 'ectopic:mCh') {
        ctx.fillStyle = tagCol; ctx.globalAlpha = fluoro ? .95 : .3;
        o.patches.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); });
      } else if (tag === 'neural:CFP') {
        ctx.fillStyle = '#4cc9ff'; ctx.globalAlpha = fluoro ? .95 : .28; ctx.fillRect(-16, -5, 30, 2.5);
      } else if (tag === 'somite:YFP') {
        ctx.strokeStyle = '#ffd447'; ctx.lineWidth = 2; ctx.globalAlpha = fluoro ? .95 : .28;
        [-12, -4, 4, 12].forEach(sx => { ctx.beginPath(); ctx.moveTo(sx, -6); ctx.lineTo(sx - 3, 6); ctx.stroke(); });
      }
      ctx.restore();

      ctx.fillStyle = '#04070d'; ctx.beginPath(); ctx.arc(15, -2.5, 2, 0, 6.283); ctx.fill();
      ctx.restore();
      if (showLabels) {
        ctx.fillStyle = fluoro && !isWT ? tagCol : '#8fa3bf';
        ctx.font = '10px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center';
        ctx.fillText(tag, o.x, o.y - 16);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

/* ===== 5. Phage Lysis Micro-Arena ===== */
(function () {
  const cv = document.getElementById('phage-cv'), ctx = cv.getContext('2d');
  const out = document.getElementById('phage-out');
  const W = cv.width, H = cv.height;
  const entities = [], bursts = [];
  let lysed = 0;

  function add(kind, x = 80 + Math.random() * (W - 160), y = 70 + Math.random() * (H - 140)) {
    entities.push({ kind, x, y, a: Math.random() * 6.28, v: kind === 'bacterium' ? 28 : 34, age: 0 });
  }
  function updateOut() {
    const bCount = entities.filter(e => e.kind === 'bacterium').length;
    const pCount = entities.filter(e => e.kind === 'phage').length;
    out.innerHTML = `<b>Host bacteria:</b> ${bCount} | <b>Bacteriophages:</b> ${pCount} | <b>Cells lysed:</b> ${lysed} — Click any phage to trigger infection.`;
  }
  function seed() { entities.length = 0; bursts.length = 0; lysed = 0; add('bacterium'); add('bacterium'); add('bacterium'); add('phage'); add('phage'); updateOut(); }
  seed();

  document.getElementById('ph-bac').addEventListener('click', () => { add('bacterium'); updateOut(); });
  document.getElementById('ph-phage').addEventListener('click', () => { add('phage'); updateOut(); });
  document.getElementById('ph-reset').addEventListener('click', seed);

  function startAttack(ph) {
    if (!ph) ph = entities.find(e => e.kind === 'phage' && !e.atk);
    if (!ph) { add('phage'); ph = entities[entities.length - 1]; }
    let bac = entities.find(e => e.kind === 'bacterium' && !e.lysing);
    if (!bac) { add('bacterium'); bac = entities[entities.length - 1]; }
    ph.atk = { tgt: bac, stage: 'seek', t: 0 };
    updateOut();
  }
  document.getElementById('ph-attack').addEventListener('click', () => startAttack(null));

  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
    const ph = entities.find(o => o.kind === 'phage' && !o.atk && Math.hypot(o.x - x, o.y - y) < 32);
    if (ph) startAttack(ph);
  });

  function frame() {
    const dt = 0.016;
    ctx.fillStyle = fluoro ? '#010402' : '#030812'; ctx.fillRect(0, 0, W, H);

    for (let i = entities.length - 1; i >= 0; i--) {
      const o = entities[i]; o.age += dt;
      if (o.kind === 'phage' && o.atk) {
        const atk = o.atk, tgt = atk.tgt; atk.t += dt;
        if (!entities.includes(tgt)) { o.atk = null; continue; }
        if (atk.stage === 'seek') {
          const dx = tgt.x - o.x, dy = tgt.y - 22 - o.y, d = Math.hypot(dx, dy);
          if (d < 6) { atk.stage = 'inject'; atk.t = 0; tgt.lysing = true; }
          else { o.x += (dx / d) * 190 * dt; o.y += (dy / d) * 190 * dt; }
        } else if (atk.stage === 'inject') {
          o.x = tgt.x; o.y = tgt.y - 22;
          ctx.strokeStyle = fluoro ? '#ff4d6d' : '#ffc46b'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(o.x, o.y + 16); ctx.lineTo(tgt.x, tgt.y); ctx.stroke();
          if (atk.t > 1.35) {
            for (let k = 0; k < 20; k++) bursts.push({ x: tgt.x, y: tgt.y, vx: (Math.random() - .5) * 160, vy: (Math.random() - .5) * 160, l: 1, c: fluoro ? '#39ff88' : '#5ee6a8' });
            entities.splice(entities.indexOf(tgt), 1);
            entities.splice(entities.indexOf(o), 1);
            add('phage', tgt.x - 14, tgt.y); add('phage', tgt.x + 14, tgt.y);
            lysed++; updateOut();
            continue;
          }
        }
      } else {
        o.a += (Math.random() - .5) * .08;
        o.x += Math.cos(o.a) * o.v * dt; o.y += Math.sin(o.a) * o.v * dt;
        if (o.x < 30 || o.x > W - 30) o.a = Math.PI - o.a;
        if (o.y < 30 || o.y > H - 30) o.a = -o.a;
      }

      ctx.save(); ctx.translate(o.x, o.y);
      if (fluoro) { ctx.shadowColor = o.kind === 'bacterium' ? '#39ff88' : '#ff4d6d'; ctx.shadowBlur = 14; }
      if (o.kind === 'bacterium') {
        ctx.rotate(o.a);
        if (o.lysing) { const s = 1 + Math.sin(o.age * 24) * .08 + .2; ctx.scale(s, s); }
        ctx.strokeStyle = fluoro ? '#39ff88' : '#5ee6a8'; ctx.fillStyle = fluoro ? 'rgba(57,255,136,.3)' : 'rgba(94,230,168,.25)';
        ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-18, -9, 36, 18, 9); ctx.fill(); ctx.stroke();
      } else {
        ctx.strokeStyle = fluoro ? '#ff4d6d' : '#c9a8ff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(10, -11); ctx.lineTo(10, -3); ctx.lineTo(0, 3); ctx.lineTo(-10, -3); ctx.lineTo(-10, -11); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, 16); ctx.moveTo(0, 16); ctx.lineTo(-8, 23); ctx.moveTo(0, 16); ctx.lineTo(8, 23); ctx.stroke();
      }
      ctx.restore();
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt * 1.4;
      if (b.l <= 0) { bursts.splice(i, 1); continue; }
      ctx.globalAlpha = b.l; ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(frame);
  }
  frame();
})();
