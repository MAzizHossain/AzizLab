/* NOTES FOR AI AGENTS / FUTURE EDITORS
   - Do NOT rewrite or regenerate this whole file. Search for the section you need and change only those lines.
   - Sections are marked "/* ===== name ===== *\/": shared helpers (top, unmarked), Tabs,
     1. DNA Expression, 2. CRISPR-Cas9, 3. Petri Dish, 4. Zebrafish, 5. Phage (host growth, MOI, resistant mutants, live plot), 6. PCR & Gel (reads window.AZL.locus / locusOrig published by section 2). 7. Restriction Digest, 8. Cloning Bench (drives the Specimen Chamber buttons), 9. Serial Dilution.
   - Each numbered section is its own IIFE; shared globals are `fluoro`, `aa()`, `translate()`, `revcomp()`, `findSites()`.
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

/* ---- Shared CRISPR helpers (used by sections 1 and 2) ---- */
const COMP = { A:'T', T:'A', G:'C', C:'G' };
const revcomp = x => [...x].reverse().map(c => COMP[c]).join('');
/* Find Cas9 (SpCas9, NGG) target sites on both strands. All indices are on the TOP strand.
   '+' : PAM = top[pam..pam+3) is NGG, guide = top[gs..ge) directly 5' of it.
   '-' : PAM on the bottom strand appears as CCN on top at [pam..pam+3), guide = revcomp(top[gs..ge)).
   cut = top index where the break falls (between cut-1 and cut), 3 bp from the PAM. */
function findSites(x) {
  const res = [];
  for (let i = 20; i <= x.length - 3; i++) if (x[i+1] === 'G' && x[i+2] === 'G') res.push({ strand:'+', pam:i, gs:i-20, ge:i, cut:i-3 });
  for (let i = 0; i <= x.length - 23; i++) if (x[i] === 'C' && x[i+1] === 'C') res.push({ strand:'-', pam:i, gs:i+3, ge:i+23, cut:i+6 });
  return res.sort((a, b) => a.pam - b.pam);
}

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
    const activeName = document.getElementById('active-module-name');
    if (activeName) activeName.textContent = t.textContent.replace(/^\s*\d+\.\s*/, '').trim();
  });
});

/* Homepage-style pointer tilt and light sweep for experiment cards. */
if (!window.matchMedia || !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = tab.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      tab.style.transition = 'transform .1s ease-out, border-color .3s, background .3s';
      tab.style.transform = `perspective(900px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg) translateY(-5px)`;
      tab.style.setProperty('--gx', `${(x + .5) * 100}%`); tab.style.setProperty('--gy', `${(y + .5) * 100}%`);
    });
    tab.addEventListener('pointerleave', () => { tab.style.transition = ''; tab.style.transform = ''; });
  });
}

/* ===== 1. DNA Expression & Base Editing ===== */
(function () {
  let ref = 'ATGGCTAAAGGTGAACTGTTCACCTGGTAA', seq = ref, editMode = 'cycle', animT = 0, edStatus = '';
  const WIN = [4, 8]; /* base-editor activity window, protospacer positions (1 = PAM-distal end) */
  const HINT = { cycle: '', cbe: 'CBE: click a C. It is edited only if an NGG PAM (either strand) puts it in protospacer positions 4-8; every C in that window is edited (bystanders).', abe: 'ABE: click an A. It is edited only if an NGG PAM (either strand) puts it in protospacer positions 4-8; every A in that window is edited (bystanders).' };
  const inp = document.getElementById('dna-in'), box = document.getElementById('expr-codons'), out = document.getElementById('expr-out');
  const cv = document.getElementById('expr-cv'), ctx = cv.getContext('2d');

  document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('[data-edit]').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); editMode = b.dataset.edit; edStatus = HINT[editMode]; render();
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
      `<div><b>Polypeptide:</b> <span class="ok">${pep.length ? pep.join(' – ') + ` (${pep.length} aa)` : 'No valid Met start codon'}</span></div>` +
      (edStatus ? `<div>${edStatus}</div>` : '');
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
    if (editMode === 'cycle') {
      edStatus = '';
      applySeq(seq.slice(0, +k) + 'ATGC'[('ATGC'.indexOf(cur) + 1) % 4] + seq.slice(+k + 1), false);
    } else {
      const r = baseEdit(+k, editMode);
      edStatus = r.status;
      if (r.seq) applySeq(r.seq, false); else render();
    }
  });

  /* Base editing with a real activity window. Returns { seq?, status }. */
  function baseEdit(k, mode) {
    const from = mode === 'cbe' ? 'C' : 'A', to = mode === 'cbe' ? 'T' : 'G';
    for (const st of findSites(seq)) {
      const pos = i => st.strand === '+' ? i - st.gs + 1 : st.ge - i;        /* protospacer position of top index i */
      const gb = i => st.strand === '+' ? seq[i] : COMP[seq[i]];            /* base as read on the guide strand */
      if (k < st.gs || k >= st.ge || pos(k) < WIN[0] || pos(k) > WIN[1] || gb(k) !== from) continue;
      const hits = [];
      for (let i = st.gs; i < st.ge; i++) if (pos(i) >= WIN[0] && pos(i) <= WIN[1] && gb(i) === from) hits.push(i);
      let ns = seq;
      for (const i of hits) ns = ns.slice(0, i) + (st.strand === '+' ? to : COMP[to]) + ns.slice(i + 1);
      const guide = st.strand === '+' ? seq.slice(st.gs, st.ge) : revcomp(seq.slice(st.gs, st.ge));
      const pam = st.strand === '+' ? seq.slice(st.pam, st.pam + 3) : revcomp(seq.slice(st.pam, st.pam + 3));
      const edits = hits.map(i => `${from}${pos(i)}\u2192${to}${i === k ? '' : ' (bystander)'}`).join(', ');
      const codons = [...new Set(hits.map(i => Math.floor(i / 3)))].map(c => {
        const o = aa(seq, c), n = aa(ns, c);
        if (!o || !n) return '';
        const kind = o === n ? 'silent' : n === 'Stop' ? 'nonsense' : o === 'Stop' ? 'stop-loss' : c === 0 ? 'start loss' : 'missense';
        return `codon ${c + 1}: ${o}\u2192${n} (${kind})`;
      }).filter(Boolean).join('; ');
      return { seq: ns, status: `<b>${mode.toUpperCase()}</b> guide 5\u2032-${guide.replace(/T/g, 'U')}-3\u2032 (${st.strand} strand), PAM ${pam}. Window ${WIN[0]}-${WIN[1]} edited: ${edits}. ${codons}` };
    }
    return { status: `No NGG PAM (either strand) places this base in the editing window (positions ${WIN[0]}-${WIN[1]}), or it is not a ${from}. Try another base or a longer sequence.` };
  }

  document.getElementById('dna-run').addEventListener('click', () => { edStatus = ''; applySeq(inp.value, true); });
  document.getElementById('dna-preset').addEventListener('change', e => { edStatus = ''; applySeq(e.target.value, true); });
  document.getElementById('dna-reset').addEventListener('click', () => { edStatus = ''; applySeq(ref, true); });

  const BCOL = { A:'#5ee6a8', T:'#ff8f8f', U:'#ffc46b', G:'#b69cff', C:'#4cc9ff' };
  let prevFrame = performance.now();
  function loop() {
    const now = performance.now(), dt = Math.min(0.05, Math.max(0, (now - prevFrame) / 1000));
    prevFrame = now;
    animT = (animT + dt * 0.34) % 14;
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
  const orig = inp.value, origPep = translate(orig).length;
  window.AZL = Object.assign(window.AZL || {}, { locusOrig: orig }); /* read by section 6 (PCR) */
  const LOCUS_MAX = 120; /* keep equal to maxlength of #cr-seq in the HTML */
  const IDLE = 'Select a PAM site and cleave with Cas9 RNP.';
  let seq = orig, sites = [], sel = -1, cleaved = false, cutPos = -1, statusTxt = IDLE;

  const guideOf = st => st.strand === '+' ? seq.slice(st.gs, st.ge) : revcomp(seq.slice(st.gs, st.ge));
  const pamOf = st => st.strand === '+' ? seq.slice(st.pam, st.pam + 3) : revcomp(seq.slice(st.pam, st.pam + 3));

  function scan() {
    seq = inp.value.toUpperCase().replace(/[^ATGC]/g, '').slice(0, LOCUS_MAX);
    inp.value = seq; cleaved = false; cutPos = -1; window.AZL.locus = seq;
    sites = findSites(seq); sel = sites.length ? 0 : -1;
    renderPams(); draw();
  }

  function renderPams() {
    pamList.innerHTML = sites.length
      ? sites.map((st, idx) => `<button type="button" class="pam-chip ${idx === sel ? 'active' : ''}" data-i="${idx}">PAM @ ${st.pam + 1} (${pamOf(st)}) ${st.strand} strand</button>`).join('')
      : '<span style="color:var(--warn);font:12px monospace">No 5′-NGG-3′ PAM found on either strand (needs 20 nt of guide).</span>';
    const pep = translate(seq);
    let html = '';
    if (sel >= 0) {
      const st = sites[sel];
      html += `<div><b>Target sgRNA (20 nt, ${st.strand} strand):</b> <span class="hl">5′-${guideOf(st).replace(/T/g, 'U')}-3′</span> | <b>PAM:</b> <span class="ok">${pamOf(st)}</span></div>`;
    }
    html += `<div>${statusTxt}</div><div><b>Encoded peptide:</b> ${pep.length ? pep.length + ' aa' : 'no valid Met start'} (original: ${origPep} aa)</div>`;
    out.innerHTML = html;
  }

  pamList.addEventListener('click', e => {
    const i = e.target.dataset.i; if (i === undefined) return;
    sel = +i; cleaved = false; cutPos = -1; statusTxt = 'Cas9-sgRNA complex armed.'; renderPams(); draw();
  });

  document.getElementById('cr-scan').addEventListener('click', () => { statusTxt = IDLE; scan(); });
  document.getElementById('cr-cut').addEventListener('click', () => {
    if (sel < 0) return;
    cutPos = sites[sel].cut; cleaved = true;
    statusTxt = `Double-strand break 3 bp from the PAM (between nt ${cutPos} & ${cutPos + 1}). Choose NHEJ or HDR repair.`;
    renderPams(); draw();
  });
  document.getElementById('cr-nhej').addEventListener('click', () => {
    if (!cleaved) return;
    let what, delta;
    if (Math.random() < .4 && seq.length + 2 <= LOCUS_MAX) {
      delta = 1 + Math.floor(Math.random() * 2);
      const ins = Array.from({ length: delta }, () => 'ATGC'[Math.floor(Math.random() * 4)]).join('');
      seq = seq.slice(0, cutPos) + ins + seq.slice(cutPos); what = `${delta}-bp insertion (${ins})`;
    } else {
      delta = Math.min(1 + Math.floor(Math.random() * 6), seq.length - cutPos);
      seq = seq.slice(0, cutPos) + seq.slice(cutPos + delta); what = `${delta}-bp deletion`;
    }
    inp.value = seq; cleaved = false;
    statusTxt = `NHEJ repair introduced a ${what} (${delta % 3 ? 'frameshift, likely knockout' : 'in-frame change, protein may keep some function'}).`;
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
    const st = sel >= 0 ? sites[sel] : null;
    ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center';
    if (st) {
      const a = Math.min(st.pam, st.gs), b = Math.max(st.pam + 3, st.ge);
      const gx1 = x0 + a * step - 6, gx2 = x0 + (b - 1) * step + 6;
      ctx.fillStyle = cleaved ? 'rgba(255,77,109,.15)' : 'rgba(76,201,255,.12)';
      ctx.strokeStyle = cleaved ? '#ff4d6d' : '#4cc9ff';
      ctx.fillRect(gx1, 56, gx2 - gx1, 118); ctx.strokeRect(gx1, 56, gx2 - gx1, 118);
      ctx.fillStyle = '#e6f0ff';
      ctx.fillText((cleaved ? 'Cas9 DSB Cleavage' : 'Cas9-sgRNA RNP') + (st.strand === '-' ? ' (guide on bottom strand)' : ''), (gx1 + gx2) / 2, 44);
    }
    for (let i = 0; i < n; i++) {
      const x = x0 + i * step + (cleaved && i >= cutPos ? 14 : 0);
      const isPam = st && i >= st.pam && i < st.pam + 3;
      const isGuide = st && i >= st.gs && i < st.ge;
      ctx.fillStyle = isPam ? '#39ff88' : isGuide ? '#4cc9ff' : '#8fa3bf';
      ctx.fillText(seq[i], x, 92);
      ctx.fillText(COMP[seq[i]] || 'N', x, 152);
      ctx.strokeStyle = 'rgba(120,170,230,.28)';
      ctx.beginPath(); ctx.moveTo(x, 98); ctx.lineTo(x, 140); ctx.stroke();
    }
    if (cleaved) {
      const cx = x0 + (cutPos - 0.5) * step + 7;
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
/* Model: bacteria wander and divide (logistic, HOST_CAP); phages adsorb by collision (Auto-Infection) or on command,
   inject for ~1.4 s, then the cell lyses and releases `burst` phages. Resistant bacteria (red-orange) block adsorption
   and pass resistance to daughters; susceptible daughters mutate with MUT_RATE. Illustrative, not quantitative. */
(function () {
  const $ = id => document.getElementById(id);
  const cv = $('phage-cv'), ctx = cv.getContext('2d'), plot = $('phage-plot'), pctx = plot.getContext('2d');
  const out = $('phage-out'), W = cv.width, H = cv.height;
  const HOST_CAP = 60, ENTITY_CAP = 220, DOUBLING_S = 9, MUT_RATE = .03, HIST_MAX = 240; /* tunables */
  const entities = [], bursts = [], hist = [];
  let lysed = 0, grow = true, auto = true, last = 0, tick = 0;

  function add(kind, x = 80 + Math.random() * (W - 160), y = 70 + Math.random() * (H - 140), res = false) {
    if (entities.length >= ENTITY_CAP) return null;
    const o = { kind, x, y, a: Math.random() * 6.28, v: kind === 'bacterium' ? 28 : 34, age: 0, res, next: DOUBLING_S * (.4 + Math.random()) };
    entities.push(o); return o;
  }
  const bacs = () => entities.filter(e => e.kind === 'bacterium');
  function updateOut() {
    const b = bacs(), r = b.filter(x => x.res).length, p = entities.length - b.length;
    out.innerHTML = `<b>Host bacteria:</b> ${b.length} (<span class="warn">${r} resistant</span>) | <b>Bacteriophages:</b> ${p} | <b>Phage : bacteria ratio:</b> ${b.length ? (p / b.length).toFixed(2) : '–'} | <b>Cells lysed:</b> ${lysed}`;
  }
  function seed() {
    entities.length = 0; bursts.length = 0; hist.length = 0; lysed = 0;
    add('bacterium'); add('bacterium'); add('bacterium'); add('phage'); add('phage');
    updateOut(); drawPlot();
  }

  function startAttack(ph, tgt) {
    if (!ph) ph = entities.find(e => e.kind === 'phage' && !e.atk) || add('phage');
    if (!ph) return;
    if (!tgt) { const c = bacs().filter(b => !b.lysing); tgt = c.length ? c[Math.floor(Math.random() * c.length)] : add('bacterium'); }
    if (!tgt) return;
    ph.atk = { tgt, stage: 'seek', t: 0 };
  }

  /* ---- controls ---- */
  $('ph-bac').addEventListener('click', () => { add('bacterium'); updateOut(); });
  $('ph-res').addEventListener('click', () => { add('bacterium', undefined, undefined, true); updateOut(); });
  $('ph-phage').addEventListener('click', () => { add('phage'); updateOut(); });
  $('ph-reset').addEventListener('click', seed);
  $('ph-attack').addEventListener('click', () => { startAttack(null); updateOut(); });
  $('ph-infect').addEventListener('click', () => {
    const c = bacs().filter(b => !b.lysing); if (!c.length) return;
    const n = Math.min(Math.max(1, Math.round(+$('ph-moi').value * c.length)), ENTITY_CAP - entities.length);
    for (let i = 0; i < n; i++) { const ph = add('phage'); if (ph) startAttack(ph, c[Math.floor(Math.random() * c.length)]); }
    updateOut();
  });
  $('ph-moi').addEventListener('input', e => { $('ph-moi-val').textContent = (+e.target.value).toFixed(1) + '  (' + Math.round(100 * (1 - Math.exp(-e.target.value))) + '% infected)'; });
  $('ph-burst').addEventListener('input', e => { $('ph-burst-val').textContent = e.target.value; });
  function toggle(id, label, get, set) {
    $(id).addEventListener('click', e => {
      set(!get()); const b = e.currentTarget;
      b.classList.toggle('active', get()); b.setAttribute('aria-pressed', get()); b.textContent = label + (get() ? ': On' : ': Off');
    });
  }
  toggle('ph-grow', 'Host Growth', () => grow, v => { grow = v; });
  toggle('ph-auto', 'Auto-Infection', () => auto, v => { auto = v; });

  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
    const ph = entities.find(o => o.kind === 'phage' && !o.atk && Math.hypot(o.x - x, o.y - y) < 32);
    if (ph) { startAttack(ph); updateOut(); }
  });

  /* ---- live population plot ---- */
  function drawPlot() {
    const pw = plot.width, ph = plot.height, pad = 8;
    pctx.fillStyle = '#03060c'; pctx.fillRect(0, 0, pw, ph);
    pctx.strokeStyle = 'rgba(120,170,230,.18)'; pctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { const y = ph * i / 4; pctx.beginPath(); pctx.moveTo(0, y); pctx.lineTo(pw, y); pctx.stroke(); }
    const ymax = Math.max(10, ...hist.map(h => Math.max(h.b, h.p)));
    const line = (key, col) => {
      pctx.strokeStyle = col; pctx.lineWidth = 2; pctx.beginPath();
      hist.forEach((h, i) => { const x = i / (HIST_MAX - 1) * pw, y = ph - pad - (h[key] / ymax) * (ph - 2 * pad); i ? pctx.lineTo(x, y) : pctx.moveTo(x, y); });
      pctx.stroke();
    };
    line('b', fluoro ? '#39ff88' : '#5ee6a8'); line('r', '#ffb347'); line('p', fluoro ? '#ff4d6d' : '#c9a8ff');
    pctx.font = '11px ui-monospace, Consolas, monospace'; pctx.textAlign = 'left';
    [['bacteria', fluoro ? '#39ff88' : '#5ee6a8'], ['resistant', '#ffb347'], ['phage', fluoro ? '#ff4d6d' : '#c9a8ff']].forEach(([t, c], i) => { pctx.fillStyle = c; pctx.fillText('■ ' + t, 10 + i * 100, 16); });
    pctx.fillStyle = '#8fa3bf'; pctx.textAlign = 'right'; pctx.fillText('max ' + ymax + ' · last ' + Math.round(HIST_MAX * .5 / 60) + ' min', pw - 8, 16);
  }
  function sample() {
    const b = bacs();
    hist.push({ b: b.length, r: b.filter(x => x.res).length, p: entities.length - b.length });
    if (hist.length > HIST_MAX) hist.shift();
    updateOut(); drawPlot();
  }

  function frame(now = 0) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    const burst = +$('ph-burst').value;
    ctx.fillStyle = fluoro ? '#010402' : '#030812'; ctx.fillRect(0, 0, W, H);
    let nBac = 0; for (const e of entities) if (e.kind === 'bacterium') nBac++;

    for (let i = entities.length - 1; i >= 0; i--) {
      const o = entities[i]; if (!o) continue; o.age += dt;
      if (o.kind === 'phage' && o.atk && !entities.includes(o.atk.tgt)) o.atk = null;
      if (o.kind === 'phage' && o.atk) {
        const atk = o.atk, tgt = atk.tgt; atk.t += dt;
        if (atk.stage === 'seek') {
          if (tgt.lysing) { o.atk = null; }
          else {
            const dx = tgt.x - o.x, dy = tgt.y - 22 - o.y, d = Math.hypot(dx, dy), step = 190 * dt;
            if (d < Math.max(6, step)) {
              if (tgt.res) { /* adsorption fails on a resistant host */
                for (let k = 0; k < 6; k++) bursts.push({ x: o.x, y: o.y, vx: (Math.random() - .5) * 90, vy: (Math.random() - .5) * 90, l: .8, c: '#ffb347' });
                o.atk = null; o.cool = 3;
              } else { atk.stage = 'inject'; atk.t = 0; tgt.lysing = true; }
            } else { o.x += (dx / d) * step; o.y += (dy / d) * step; }
          }
        } else if (atk.stage === 'inject') {
          o.x = tgt.x; o.y = tgt.y - 22;
          ctx.strokeStyle = fluoro ? '#ff4d6d' : '#ffc46b'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(o.x, o.y + 16); ctx.lineTo(tgt.x, tgt.y); ctx.stroke();
          if (atk.t > 1.35) {
            for (let k = 0; k < 20; k++) bursts.push({ x: tgt.x, y: tgt.y, vx: (Math.random() - .5) * 160, vy: (Math.random() - .5) * 160, l: 1, c: fluoro ? '#39ff88' : '#5ee6a8' });
            entities.splice(entities.indexOf(tgt), 1);
            entities.splice(entities.indexOf(o), 1);
            for (let k = 0; k < burst; k++) add('phage', tgt.x + (Math.random() - .5) * 44, tgt.y + (Math.random() - .5) * 44);
            lysed++;
            continue;
          }
        }
      } else {
        o.a += (Math.random() - .5) * .08 * (dt / .016);
        o.x += Math.cos(o.a) * o.v * dt; o.y += Math.sin(o.a) * o.v * dt;
        if (o.x < 30 || o.x > W - 30) { o.a = Math.PI - o.a; o.x = Math.max(30, Math.min(W - 30, o.x)); }
        if (o.y < 30 || o.y > H - 30) { o.a = -o.a; o.y = Math.max(30, Math.min(H - 30, o.y)); }
        if (o.kind === 'phage' && auto) { /* adsorption by collision with a susceptible host */
          o.cool = Math.max(0, (o.cool || 0) - dt);
          if (!o.cool) {
            const hit = entities.find(b => b.kind === 'bacterium' && !b.lysing && !b.res && Math.hypot(b.x - o.x, b.y - o.y) < 26);
            if (hit) startAttack(o, hit);
          }
        }
        if (o.kind === 'bacterium' && grow && !o.lysing) { /* binary fission */
          o.next -= dt;
          if (o.next <= 0) {
            o.next = DOUBLING_S * (.7 + .6 * Math.random());
            if (nBac < HOST_CAP && add('bacterium', o.x + (Math.random() - .5) * 24, o.y + (Math.random() - .5) * 24, o.res || Math.random() < MUT_RATE)) nBac++;
          }
        }
      }

      ctx.save(); ctx.translate(o.x, o.y);
      if (fluoro) { ctx.shadowColor = o.kind === 'bacterium' ? (o.res ? '#ffb347' : '#39ff88') : '#ff4d6d'; ctx.shadowBlur = 14; }
      if (o.kind === 'bacterium') {
        ctx.rotate(o.a);
        if (o.lysing) { const k = 1 + Math.sin(o.age * 24) * .08 + .2; ctx.scale(k, k); }
        ctx.strokeStyle = o.res ? '#ffb347' : fluoro ? '#39ff88' : '#5ee6a8';
        ctx.fillStyle = o.res ? 'rgba(255,179,71,.25)' : fluoro ? 'rgba(57,255,136,.3)' : 'rgba(94,230,168,.25)';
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
    tick += dt; if (tick >= .5) { tick = 0; sample(); }
    requestAnimationFrame(frame);
  }
  seed();
  requestAnimationFrame(frame);
})();

/* ===== 6. PCR & Virtual Gel ===== */
/* Exact-match primer binding, basic Tm formula (Wallace <14 nt, else 64.9 + 41*(GC-16.4)/N), qualitative band brightness.
   Reads the CRISPR locus from window.AZL (set in section 2): locusOrig = wild type, locus = current/edited; both are embedded in simulated flanks (wrap()). */
(function () {
  const $ = id => document.getElementById(id);
  const tpl = $('pcr-tpl'), fwd = $('pcr-fwd'), rev = $('pcr-rev'), cyc = $('pcr-cyc'), out = $('pcr-out');
  const cv = $('pcr-gel'), ctx = cv.getContext('2d');
  const A = () => window.AZL || {};
  /* Simulated genomic context: 150 nt of fixed pseudo-random flank each side, so primers sit outside the CRISPR edit. */
  let seedN = 12345;
  const flank = () => Array.from({ length: 150 }, () => { seedN = (seedN * 1103515245 + 12345) & 0x7fffffff; return 'ACGT'[(seedN >> 16) & 3]; }).join('');
  const FL = flank(), FR = flank();
  const wrap = l => l ? FL + l + FR : '';
  const clean = x => x.toUpperCase().replace(/[^ATGC]/g, '');
  const gcN = x => [...x].filter(c => c === 'G' || c === 'C').length;
  const gcPct = x => x.length ? 100 * gcN(x) / x.length : 0;
  const tm = x => x.length < 14 ? 2 * (x.length - gcN(x)) + 4 * gcN(x) : 64.9 + 41 * (gcN(x) - 16.4) / x.length;
  const sitesOf = (t, p) => { const r = []; let i = t.indexOf(p); while (i >= 0) { r.push(i); i = t.indexOf(p, i + 1); } return r; };

  function amplify(t, f, r) {
    if (f.length < 15 || r.length < 15) return { err: 'primers must be at least 15 nt' };
    const rc = revcomp(r), fs = sitesOf(t, f), rs = sitesOf(t, rc);
    if (!fs.length) return { err: 'forward primer does not bind' };
    if (!rs.length) return { err: 'reverse primer does not bind' };
    const fi = fs[0], ri = rs.find(x => x >= fi);
    if (ri === undefined) return { err: 'reverse site lies upstream of forward primer' };
    return { size: ri + rc.length - fi, multi: fs.length > 1 || rs.length > 1 };
  }
  function design(t) { /* one primer per end, 18-24 nt, Tm closest to 60 C, prefers a G/C at the 3' end */
    if (t.length < 40) return null;
    const pick = at => { let best = null; for (let L = 18; L <= 24; L++) { const p = at(L), pen = Math.abs(tm(p) - 60) + (/[GC]$/.test(p) ? 0 : 1.5); if (!best || pen < best.pen) best = { p, pen }; } return best.p; };
    return { f: pick(L => t.slice(0, L)), r: pick(L => revcomp(t.slice(t.length - L))) };
  }
  function autoDesign() { const d = design(clean(tpl.value)); if (d) { fwd.value = d.f; rev.value = d.r; } }

  function drawGel(lanes, n) {
    const W = cv.width, H = cv.height, yTop = 76, yBot = H - 24;
    const maxSz = Math.max(0, ...lanes.map(l => l.size || 0));
    const ladder = maxSz <= 150 ? [10, 20, 30, 40, 50, 60, 80, 100, 150] : [100, 200, 300, 500, 750, 1000, 1500, 2000, 3000];
    const lo = ladder[0] * .9, hi = ladder[ladder.length - 1] * 1.1;
    const yOf = sz => yTop + (Math.log(hi) - Math.log(Math.min(hi, Math.max(lo, sz)))) / (Math.log(hi) - Math.log(lo)) * (yBot - yTop);
    const ink = fluoro ? '57,255,136' : '159,216,255';
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#07111f'); g.addColorStop(1, '#030710');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center';
    const bright = Math.min(1, Math.max(.08, (n - 8) / 22));
    lanes.forEach((l, i) => {
      const x = 190 + i * 230;
      ctx.fillStyle = '#020509'; ctx.strokeStyle = 'rgba(120,170,230,.35)'; ctx.fillRect(x - 40, 52, 80, 14); ctx.strokeRect(x - 40, 52, 80, 14);
      ctx.fillStyle = '#8fa3bf'; ctx.fillText(l.name, x, 40);
      const bands = l.ladder ? ladder.map(sz => [sz, .7]) : l.size ? [[l.size, bright]] : [];
      bands.forEach(([sz, a]) => {
        const y = yOf(sz);
        ctx.save(); ctx.shadowColor = `rgb(${ink})`; ctx.shadowBlur = 10 * a;
        ctx.fillStyle = `rgba(${ink},${a})`; ctx.fillRect(x - 34, y - 2, 68, 4); ctx.restore();
        if (l.ladder) { ctx.fillStyle = '#8fa3bf'; ctx.textAlign = 'right'; ctx.fillText(sz + ' bp', x - 42, y + 4); ctx.textAlign = 'center'; }
        else { ctx.fillStyle = '#e6f0ff'; ctx.textAlign = 'left'; ctx.fillText(sz + ' bp', x + 40, y + 4); ctx.textAlign = 'center'; }
      });
    });
  }

  function run() {
    const t = clean(tpl.value), f = clean(fwd.value), r = clean(rev.value), n = +cyc.value, ref = wrap(A().locusOrig);
    $('pcr-cyc-val').textContent = n + ' cycles';
    const s = t ? amplify(t, f, r) : { err: 'enter a template' };
    const w = ref ? amplify(ref, f, r) : { err: 'no reference locus' };
    drawGel([{ name: 'LADDER', ladder: true }, { name: 'SAMPLE', size: s.size }, { name: 'WT REFERENCE', size: w.size }, { name: 'NO TEMPLATE', size: 0 }], n);

    const pinfo = (lab, p) => {
      const w = [];
      if (p.length && (gcPct(p) < 40 || gcPct(p) > 60)) w.push('GC outside 40-60%');
      if (p.length && !/[GC]$/.test(p)) w.push("no G/C clamp at 3′ end");
      return `<div><b>${lab}</b> 5′-${p || '…'}-3′ · ${p.length} nt · Tm ${p.length ? tm(p).toFixed(1) : '–'} °C · GC ${gcPct(p).toFixed(0)}%${w.length ? ` <span class="warn">⚠ ${w.join(', ')}</span>` : ''}</div>`;
    };
    let html = pinfo('Forward', f) + pinfo('Reverse', r);
    if (f.length && r.length && Math.abs(tm(f) - tm(r)) > 5) html += `<div class="warn">⚠ Primer Tm differ by ${Math.abs(tm(f) - tm(r)).toFixed(1)} °C (aim for ≤ 5 °C).</div>`;
    html += s.size ? `<div><b>Sample amplicon:</b> <span class="ok">${s.size} bp</span>${s.multi ? ' <span class="warn">⚠ multiple binding sites</span>' : ''}</div>` : `<div><b>Sample:</b> <span class="warn">no product (${s.err})</span></div>`;
    if (w.size && s.size && t !== ref) {
      const d = s.size - w.size, pct = Math.abs(d) / w.size * 100;
      html += `<div><b>WT reference:</b> ${w.size} bp · <b>Δ</b> ${d > 0 ? '+' : ''}${d} bp (${pct.toFixed(1)}%) — ` +
        (d === 0 ? 'same size on a gel; an edit may still be present (check by sequencing).' :
         pct < 5 ? '<span class="warn">too small to resolve on a standard agarose gel (needs roughly 5–10%); use sequencing, T7E1 or a high-resolution gel.</span>' :
         '<span class="ok">should resolve as separate bands.</span>') + '</div>';
    } else if (!w.size && ref) html += `<div class="warn">WT reference gives no product with these primers (${w.err}).</div>`;
    html += `<div><b>Yield:</b> ~10<sup>${(n * Math.log10(1.9)).toFixed(1)}</sup>-fold at 90% efficiency (idealised)${n > 35 ? ' — in practice reagents run out and the reaction plateaus.' : '.'} Band brightness is qualitative. <b>No-template lane</b> stays empty unless contaminated.</div>`;
    html += '<div style="opacity:.8">Workflow: the CRISPR locus sits inside 150 nt of simulated flank on each side. Load the original locus (designs primers) → cut and repair in tab 2 → load the edited locus here to compare it with the WT lane.</div>';
    out.innerHTML = html;
  }

  tpl.value = wrap(A().locusOrig); autoDesign();
  $('pcr-run').addEventListener('click', run);
  cyc.addEventListener('input', run);
  [tpl, fwd, rev].forEach(el => el.addEventListener('change', run));
  $('pcr-orig').addEventListener('click', () => { tpl.value = wrap(A().locusOrig); autoDesign(); run(); });
  $('pcr-edit').addEventListener('click', () => { tpl.value = wrap(A().locus); run(); }); /* keeps current primers on purpose */
  $('pcr-auto').addEventListener('click', () => { autoDesign(); run(); });
  fbtn.addEventListener('click', run); /* recolour the gel with the fluorescence toggle */
  run();
})();

/* ===== 7. Restriction Digest & Gel ===== */
/* Real sites: EcoRI G^AATTC, BamHI G^GATCC, HindIII A^AGCTT. Substrates: simulated 3,000 bp plasmid pAzL-1 (circular: n cuts = n fragments) or the
   CRISPR locus from window.AZL inside the PCR tab's simulated flanks (linear: n cuts = n+1 fragments). Log-scale gel, brightness ~ DNA mass. */
(function () {
  const $ = id => document.getElementById(id);
  const ENZ = { EcoRI: 'GAATTC', BamHI: 'GGATCC', HindIII: 'AAGCTT' };
  const mk = seed => { let s = seed; return n => Array.from({ length: n }, () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return 'ACGT'[(s >> 16) & 3]; }).join(''); };
  const fl = mk(12345), FL = fl(150), FR = fl(150); /* same flanks as the PCR tab */
  let PLAS = mk(777)(3000);
  for (let again = true; again;) { again = false; for (const s of Object.values(ENZ)) { const i = PLAS.indexOf(s); if (i >= 0) { PLAS = PLAS.slice(0, i + 2) + 'ACGT'[('ACGT'.indexOf(PLAS[i + 2]) + 1) % 4] + PLAS.slice(i + 3); again = true; } } }
  [['GAATTC', 500], ['GGATCC', 1100], ['AAGCTT', 1900], ['GGATCC', 2300]].forEach(([s, p]) => { PLAS = PLAS.slice(0, p) + s + PLAS.slice(p + 6); });
  const cv = $('rd-gel'), ctx = cv.getContext('2d'), out = $('rd-out'), sub = $('rd-sub'), LAD = [100, 200, 300, 500, 750, 1000, 1500, 2000, 3000];
  const cuts = (seq, names) => names.flatMap(n => { const r = []; let i = seq.indexOf(ENZ[n]); while (i >= 0) { r.push(i + 1); i = seq.indexOf(ENZ[n], i + 1); } return r; }).sort((a, b) => a - b);
  const frags = (L, c, circ) => !c.length ? [L] : circ ? c.map((x, i) => i < c.length - 1 ? c[i + 1] - x : L - x + c[0]) : [c[0], ...c.slice(1).map((x, i) => x - c[i]), L - c[c.length - 1]];
  const picked = () => [...document.querySelectorAll('[data-enz]')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.enz);
  function substrate() {
    const v = sub.value, A = window.AZL || {};
    if (v === 'plasmid') return { seq: PLAS, circ: true };
    return { seq: FL + ((v === 'edit' ? (A.locus || A.locusOrig) : A.locusOrig) || '') + FR, circ: false };
  }
  function draw(lanes) {
    const W = cv.width, H = cv.height, yTop = 76, yBot = H - 24, lo = LAD[0] * .9, hi = LAD[LAD.length - 1] * 1.1;
    const yOf = sz => yTop + (Math.log(hi) - Math.log(Math.min(hi, Math.max(lo, sz)))) / (Math.log(hi) - Math.log(lo)) * (yBot - yTop);
    const ink = fluoro ? '57,255,136' : '159,216,255';
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#07111f'); g.addColorStop(1, '#030710');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center';
    lanes.forEach((l, i) => {
      const x = 110 + i * 165;
      ctx.fillStyle = '#020509'; ctx.strokeStyle = 'rgba(120,170,230,.35)'; ctx.fillRect(x - 40, 52, 80, 14); ctx.strokeRect(x - 40, 52, 80, 14);
      ctx.fillStyle = '#8fa3bf'; ctx.fillText(l.name, x, 40);
      (l.ladder ? LAD.map(s => [s, s, .7, '']) : l.bands).forEach(([sz, ap, a, lab]) => {
        const y = yOf(ap);
        ctx.save(); ctx.shadowColor = `rgb(${ink})`; ctx.shadowBlur = 10 * a; ctx.fillStyle = `rgba(${ink},${a})`; ctx.fillRect(x - 34, y - 2, 68, 4); ctx.restore();
        ctx.fillStyle = l.ladder ? '#8fa3bf' : '#e6f0ff'; ctx.textAlign = l.ladder ? 'right' : 'left';
        ctx.fillText(lab || sz + ' bp', l.ladder ? x - 42 : x + 40, y + 4); ctx.textAlign = 'center';
      });
    });
  }
  function run() {
    const { seq, circ } = substrate(), L = seq.length, E = picked();
    const lane = (name, names) => { const c = cuts(seq, names), f = frags(L, c, circ).sort((a, b) => b - a), unc = circ && !c.length;
      return { name, f, c, bands: f.map(s => [s, unc ? s * .65 : s, Math.max(.2, Math.min(1, .25 + .75 * s / L)), unc ? s + ' bp sc' : '']) }; };
    const lanes = [{ name: 'LADDER', ladder: true }, lane('UNCUT', [])];
    if (E.length > 1) E.forEach(n => lanes.push(lane(n.toUpperCase(), [n])));
    if (E.length) lanes.push(lane(E.length === 1 ? E[0].toUpperCase() : E.length === 2 ? E.join('+') : 'ALL 3', E));
    draw(lanes);
    let h = `<div><b>Substrate:</b> ${circ ? 'circular plasmid pAzL-1' : 'linear CRISPR locus + simulated flanks'} · ${L} bp</div>`;
    Object.keys(ENZ).forEach(n => { const c = cuts(seq, [n]); h += `<div><b>${n}</b> (${ENZ[n][0]}^${ENZ[n].slice(1)}): ${c.length ? `<span class="hl">${c.length} site${c.length > 1 ? 's' : ''}</span>, cuts after nt ${c.join(', ')}` : '<span class="warn">no site</span>'}</div>`; });
    if (E.length) { const l = lanes[lanes.length - 1]; h += `<div><b>${E.join(' + ')}:</b> ${l.c.length ? `<span class="ok">${l.f.join(' + ')} bp</span> (${l.f.length} fragment${l.f.length > 1 ? 's' : ''}; ${circ ? 'circular: n cuts → n fragments' : 'linear: n cuts → n + 1 fragments'})` : '<span class="warn">no cuts, DNA stays intact</span>'}</div>`; }
    else h += '<div class="warn">Select one or more enzymes to digest.</div>';
    if (!circ && !Object.keys(ENZ).some(n => cuts(seq, [n]).length)) h += '<div class="warn">None of these enzymes cuts this locus. Real labs pick an enzyme whose site overlaps the Cas9 cut site, so an edit destroys the site and the band pattern changes (an RFLP assay). Try the plasmid instead.</div>';
    h += '<div style="opacity:.8">Smaller fragments run farther; brightness tracks DNA mass, so big fragments look brighter. Uncut circular plasmid is supercoiled (sc) and runs faster than its length suggests. Predict the bands before you run it! The edited locus comes from tab 2.</div>';
    out.innerHTML = h;
  }
  document.querySelectorAll('[data-enz]').forEach(b => b.addEventListener('click', () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); run(); }));
  sub.addEventListener('change', run); $('rd-run').addEventListener('click', run); fbtn.addEventListener('click', run);
  document.querySelector('.tab[data-tab="digest"]').addEventListener('click', run); /* pick up edits made in tab 2 */
  run();
})();

/* ===== 8. Cloning Bench ===== */
/* Insert = reporter flanked by EcoRI (5') + BamHI (3'). pAzL-Amp MCS = EcoRI, BamHI; pAzL-Kan MCS = EcoRI, HindIII.
   Two shared enzymes = directional (mostly correct); one shared = insert can go either way and the vector can re-close (CIP prevents that); none = no insert.
   Glow needs: correct orientation + working reporter + promoter (inducible also needs IPTG). Colony mix is random per run. "Send" drives the Specimen Chamber's own buttons. */
(function () {
  const $ = id => document.getElementById(id);
  const cv = $('cl-plate'), ctx = cv.getContext('2d'), out = $('cl-out'), R = 220;
  const RGB = { gfp: '60,255,120', yfp: '255,230,60', rfp: '255,80,70', cfp: '70,225,255', bfp: '100,130,255' };
  const MCS = { amp: ['EcoRI', 'BamHI'], kan: ['EcoRI', 'HindIII'] }, ENDS = ['EcoRI', 'BamHI'];
  let colonies = [], picked = -1, ind = false, cip = false, built = null, note = '';
  const glows = c => built && c.kind === 'ok' && built.rep !== 'broken' && (built.prom === 'con' || (built.prom === 'ind' && ind));
  function plan() {
    const E = $('cl-enz').value.split(','), cutV = E.filter(e => MCS[$('cl-vec').value].includes(e)), sh = cutV.filter(e => ENDS.includes(e));
    if (!cutV.length) return { n: 8, p: { empty: 1 }, why: 'No chosen enzyme cuts this vector, so it never opens. Only a few uncut empty plasmids transform.' };
    if (cutV.length === 2 && sh.length < 2) return { n: 6, p: { empty: 1 }, why: 'The vector has two different sticky ends but the insert matches only one, so nothing can close the circle. A few leftover uncut empties grow.' };
    if (sh.length === 2) return { n: 40, p: { ok: .95, empty: .05 }, why: 'Double digest: two different compatible ends force the insert in one direction, so most clones are correct.' };
    if (!sh.length) return cip ? { n: 0, p: {}, why: 'The cut vector cannot re-close (CIP) and the insert has no matching ends: no colonies.' } : { n: 30, p: { empty: 1 }, why: 'The insert has no matching ends, so the cut vector just re-closes: all empty vector.' };
    return cip ? { n: 40, p: { ok: .475, rev: .475, empty: .05 }, why: 'Single enzyme + CIP: the vector cannot re-close, so nearly every colony has an insert, but it goes in either direction (about half reversed).' }
      : { n: 40, p: { ok: .275, rev: .275, empty: .45 }, why: 'Single enzyme: the vector re-closes without insert (empty), and the insert can go in either direction. Expect many failures. Try a double digest or CIP.' };
  }
  function go() {
    const { n, p, why } = plan(); colonies = []; picked = -1; $('cl-send').disabled = true;
    built = { rep: $('cl-rep').value, prom: $('cl-prom').value, ab: $('cl-vec').value === 'amp' ? 'ampicillin' : 'kanamycin' };
    for (let i = 0, t = 0; i < n && t < 4000; t++) {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * (R - 40), x = R + Math.cos(a) * d, y = R + Math.sin(a) * d;
      if (colonies.some(c => (c.x - x) ** 2 + (c.y - y) ** 2 < 400)) continue;
      let u = Math.random(), kind = 'empty'; for (const k of ['ok', 'rev', 'empty']) { if (p[k] && u < p[k]) { kind = k; break; } u -= p[k] || 0; }
      colonies.push({ x, y, r: 6 + Math.random() * 2, kind }); i++;
    }
    note = why; render(); draw();
  }
  function render() {
    if (!built) { out.innerHTML = 'Choose a vector, promoter, reporter and enzymes. The reporter insert is flanked by <b>EcoRI</b> and <b>BamHI</b>; check each vector&rsquo;s MCS. Then digest, ligate and transform, switch on <b>Fluorescence</b> to screen colonies, and click one to pick it.'; return; }
    const k = x => colonies.filter(c => c.kind === x).length;
    let h = `<div><b>Strategy:</b> ${note}</div>`;
    h += colonies.length ? `<div><b>Plate (${built.ab} agar):</b> ${colonies.length} colonies · <span class="ok">${k('ok')} correct</span> · <span class="warn">${k('rev')} reversed insert</span> · ${k('empty')} empty vector</div>` : '<div class="warn">No colonies grew.</div>';
    if (picked >= 0) {
      const c = colonies[picked];
      h += `<div><b>Picked clone:</b> ` + (c.kind === 'empty' ? 'empty vector (no insert). Not fluorescent.' : c.kind === 'rev' ? '<span class="warn">insert is backwards: the promoter points away from the reporter, so no expression.</span>'
        : built.rep === 'broken' ? '<span class="warn">correct construct, but the reporter has a frameshift: protein is non-fluorescent.</span>'
        : built.prom === 'none' ? '<span class="warn">promoterless: nothing drives transcription, so no signal.</span>'
        : built.prom === 'ind' && !ind ? '<span class="warn">inducible promoter is OFF. Add IPTG to switch it on.</span>' : '<span class="ok">correct clone, expressing the reporter.</span>') + '</div>';
    } else if (colonies.length) h += '<div>Click a colony to pick it (white ring). Toggle Fluorescence in the header to screen them.</div>';
    out.innerHTML = h;
  }
  function draw() {
    ctx.clearRect(0, 0, 440, 440); ctx.fillStyle = fluoro ? '#02070a' : '#7a6a3a'; ctx.fillRect(0, 0, 440, 440);
    colonies.forEach((c, i) => {
      const g = glows(c); ctx.save();
      if (fluoro) { ctx.fillStyle = g ? `rgb(${RGB[built.rep]})` : '#12201c'; if (g) { ctx.shadowColor = `rgb(${RGB[built.rep]})`; ctx.shadowBlur = 14; } } else ctx.fillStyle = '#f0e6c8';
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.283); ctx.fill(); ctx.restore();
      if (i === picked) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 5, 0, 6.283); ctx.stroke(); }
    });
    if (!built) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '13px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText('Design your construct, then transform', 220, 220); }
  }
  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * 440 / r.width, y = (e.clientY - r.top) * 440 / r.height; let b = -1, bd = 196;
    colonies.forEach((c, i) => { const d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd) { bd = d; b = i; } });
    picked = b; $('cl-send').disabled = b < 0; render(); draw();
  });
  $('cl-go').addEventListener('click', go);
  $('cl-cip').addEventListener('click', e => { cip = !cip; e.target.setAttribute('aria-pressed', cip); e.target.textContent = 'Dephosphorylate vector (CIP): ' + (cip ? 'On' : 'Off'); });
  $('cl-ind').addEventListener('click', e => { ind = !ind; e.target.setAttribute('aria-pressed', ind); e.target.textContent = 'IPTG inducer: ' + (ind ? 'On' : 'Off'); render(); draw(); });
  $('cl-send').addEventListener('click', () => {
    if (picked < 0) return;
    const c = colonies[picked], q = s => document.querySelector(s), key = c.kind === 'empty' ? null : glows(c) ? built.rep : 'broken';
    q('.tab[data-tab="specimen"]').click(); q('[data-specimen="bacteria"]').click(); q('[data-action="clear"]').click();
    if (key) q(`[data-reporter="${key}"]`).click(); /* non-glowing inserts show as the chamber's non-fluorescent reporter */
  });
  fbtn.addEventListener('click', draw);
  render(); draw();
})();

/* ===== 9. Serial Dilution & CFU Counting ===== */
/* Hidden stock 2e8-5e9 CFU/mL. 1 mL into 9 mL (10-fold) steps; 0.1 mL plated; counts are Poisson. Countable range 30-300 colonies. Illustrative. */
(function () {
  const $ = id => document.getElementById(id);
  const cv = $('sd-cv'), ctx = cv.getContext('2d'), out = $('sd-out'), N = 7, VOL = .1, SUP = ['⁻¹', '⁻²', '⁻³', '⁻⁴', '⁻⁵', '⁻⁶', '⁻⁷'];
  let stock, made, plates, sel;
  const colX = k => 70 + k * 130, f = x => x.toExponential(2);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
  const pois = l => { if (l > 30) return Math.max(0, Math.round(l + Math.sqrt(l) * gauss())); const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; };
  const info = h => { out.innerHTML = h; };
  function reset() {
    stock = Math.pow(10, 8.3 + Math.random() * 1.4); made = 0; plates = Array(N).fill(null); sel = -1; $('sd-ans').value = '';
    draw(); info('<b>Unknown culture ready.</b> 1) Press <b>Transfer</b> to make tubes (1 mL into 9 mL each, a 10-fold step). 2) Click a tube to plate 0.1 mL on agar. 3) Pick a dish with 30–300 colonies, then work out <b>CFU/mL = colonies ÷ (dilution × mL plated)</b>.');
  }
  function draw() {
    ctx.clearRect(0, 0, 1040, 330); ctx.fillStyle = '#04080f'; ctx.fillRect(0, 0, 1040, 330);
    ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center';
    for (let k = 0; k <= N; k++) {
      const x = colX(k), conc = stock * Math.pow(10, -k);
      ctx.strokeStyle = 'rgba(143,163,191,.8)'; ctx.lineWidth = 1; ctx.strokeRect(x - 16, 30, 32, 80);
      if (k <= made) { ctx.fillStyle = `rgba(230,225,170,${Math.min(.8, Math.max(.06, (Math.log10(conc) - 1) / 10))})`; ctx.fillRect(x - 15, 52, 30, 57); }
      ctx.fillStyle = '#8fa3bf'; ctx.fillText(k ? '10' + SUP[k - 1] : 'STOCK', x, 22);
      if (!k) continue;
      const p = plates[k - 1], y = 215; ctx.beginPath(); ctx.arc(x, y, 52, 0, 6.283);
      if (!p) { ctx.setLineDash([4, 4]); ctx.strokeStyle = '#26364f'; ctx.stroke(); ctx.setLineDash([]); continue; }
      ctx.fillStyle = '#5d5230'; ctx.fill(); ctx.strokeStyle = k - 1 === sel ? '#4cc9ff' : '#16243d'; ctx.lineWidth = k - 1 === sel ? 3 : 2; ctx.stroke();
      ctx.fillStyle = '#f0e6c8'; p.pts.forEach(([a, b]) => { ctx.beginPath(); ctx.arc(x + a, y + b, 1.7, 0, 6.283); ctx.fill(); });
      ctx.fillStyle = '#e6f0ff'; ctx.fillText(p.c > 300 ? 'TNTC' : String(p.c), x, 288);
      ctx.fillStyle = p.c > 300 ? '#ffc46b' : p.c < 30 ? '#ff4d6d' : '#39ff88'; ctx.fillText(p.c > 300 ? 'too many' : p.c < 30 ? 'too few' : 'countable', x, 304);
    }
  }
  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * 1040 / r.width, k = Math.round((x - 70) / 130);
    if (k < 0 || k > N || Math.abs(x - colX(k)) > 56) return;
    if (!k) return info('Plating undiluted stock gives a solid lawn you cannot count. Dilute first.');
    if (plates[k - 1]) { sel = k - 1; draw(); return info(`Selected the 10${SUP[k - 1]} dish: <b>${plates[k - 1].c > 300 ? 'TNTC (>300)' : plates[k - 1].c + ' colonies'}</b>. Dilution factor = 10${SUP[k - 1]}, volume plated = 0.1 mL.`); }
    if (k > made) return info('Make that tube first with the Transfer button.');
    const c = pois(stock * Math.pow(10, -k) * VOL), n = Math.min(c, 380);
    plates[k - 1] = { c, pts: Array.from({ length: n }, () => { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 46; return [Math.cos(a) * d, Math.sin(a) * d]; }) };
    sel = k - 1; draw(); info(`Plated 0.1 mL from tube 10${SUP[k - 1]}: ${c > 300 ? '<span class="warn">too numerous to count (TNTC)</span>' : c < 30 ? `<span class="warn">only ${c} colonies, too few for a reliable count</span>` : `<span class="ok">${c} colonies, countable</span>`}.`);
  });
  $('sd-dil').addEventListener('click', () => { if (made >= N) return info('All 7 tubes are made.'); made++; draw(); info(`Tube ${made}: 1 mL moved into 9 mL diluent, so it is 10${SUP[made - 1]} of the stock. Click it to plate.`); });
  $('sd-new').addEventListener('click', reset);
  $('sd-check').addEventListener('click', () => {
    const v = parseFloat($('sd-ans').value);
    if (sel < 0) return info('Select a plated dish first (click it).');
    if (!(v > 0)) return info('Enter your CFU/mL estimate, e.g. 2.4e9.');
    const p = plates[sel], est = p.c / (Math.pow(10, -(sel + 1)) * VOL), r = v / est, ok = p.c >= 30 && p.c <= 300;
    let h = r > .95 && r < 1.05 ? '<div class="ok">✓ Your arithmetic matches this dish.</div>' : r > .09 && r < .11 ? '<div class="warn">10× too low: did you divide by the 0.1 mL plated?</div>' : r > 9 && r < 11 ? '<div class="warn">10× too high: check the dilution factor.</div>' : '<div class="warn">Not matching this dish. CFU/mL = colonies ÷ (dilution × mL plated).</div>';
    h += `<div><b>This dish gives:</b> ${f(est)} CFU/mL · ${ok ? '<span class="ok">within the 30–300 countable range</span>' : '<span class="warn">outside 30–300, statistically unreliable</span>'}</div>`;
    h += `<div><b>Actual stock:</b> ${f(stock)} CFU/mL · counting noise on ${p.c} colonies is about ±${p.c ? (100 / Math.sqrt(p.c)).toFixed(0) : '–'}%, so small differences are normal.</div>`;
    info(h);
  });
  fbtn.addEventListener('click', draw);
  reset();
})();

/* ===== 10. Accessibility ===== */
(function () {
  const tabs = [...document.querySelectorAll('.tab')], sync = () => tabs.forEach(t => { t.tabIndex = t.classList.contains('active') ? 0 : -1; });
  tabs.forEach((t, i) => {
    t.id = 'tabbtn-' + t.dataset.tab; t.setAttribute('aria-controls', 'tab-' + t.dataset.tab);
    const p = document.getElementById('tab-' + t.dataset.tab); p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', t.id);
    t.addEventListener('click', sync);
    t.addEventListener('keydown', e => { const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (k === undefined) return; e.preventDefault(); const n = tabs[(k + tabs.length) % tabs.length]; n.click(); n.focus(); });
  }); sync();
  ['expr-out', 'cr-out', 'petri-out', 'pcr-out', 'rd-out', 'cl-out', 'sd-out'].forEach(id => document.getElementById(id).setAttribute('role', 'status')); /* announced to screen readers; fast-updating tank/phage readouts are left silent on purpose */
  const L = { 'expr-cv': 'Transcription and translation diagram of the current DNA sequence', 'cr-cv': 'CRISPR locus showing the Cas9 target and cut site', petri: 'Petri dish simulation. Use the buttons beside it for keyboard control', 'fish-cv': 'Zebrafish tank simulation. Use the buttons above it for keyboard control', 'phage-cv': 'Phage and bacteria micro-arena. Use the buttons above it for keyboard control', 'cl-plate': 'Transformation plate with colonies', 'sd-cv': 'Serial dilution tubes and agar plates' };
  Object.entries(L).forEach(([id, t]) => { const c = document.getElementById(id); if (c && !c.getAttribute('aria-label')) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', t); } });
})();
