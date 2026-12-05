/* AzizLab specimen chamber: self-contained canvas visualization. */
(() => {
  const canvas = document.getElementById('specimen-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const root = canvas.closest('.visual-lab');
  const state = { specimen: 'bacteria', mode: 'phase', mag: 400, t: 0, pointer: 0, width: 0, height: 0 };
  const colors = { phase: ['#75d8d0', '#b7e9df', '#4aa9ad'], fluoro: ['#71ffad', '#6abfff', '#d5ff76'] };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;

  /* ---------- reporter plasmids ---------- */
  // Set to false if you want unlabeled specimens to keep the old bright green look in FLUORO mode.
  const DIM_UNLABELED = true;
  const DIM_PAL = ['#6f9aa5', '#8fb4bd', '#587a85'];
  const REPORTERS = {
    gfp:    { label: 'GFP',    pal: ['#5dff8f', '#b9ffcf', '#2ee06a'], rgb: '60,255,120',  glows: true,  ex: 488, em: 509 },
    yfp:    { label: 'YFP',    pal: ['#ffe94d', '#fff6a8', '#e6c800'], rgb: '255,230,60',  glows: true,  ex: 514, em: 527 },
    rfp:    { label: 'RFP',    pal: ['#ff5a52', '#ffa6a0', '#e8332b'], rgb: '255,80,70',   glows: true,  ex: 558, em: 583 },
    cfp:    { label: 'CFP',    pal: ['#4de3ff', '#b0f3ff', '#25bfe0'], rgb: '70,225,255',  glows: true,  ex: 433, em: 475 },
    bfp:    { label: 'BFP',    pal: ['#6f8dff', '#b7c6ff', '#4663e8'], rgb: '100,130,255', glows: true,  ex: 380, em: 448 },
    broken: { label: 'Broken', pal: ['#8a8f98', '#b0b5bd', '#6b7078'], rgb: '140,145,155', glows: false }
  };
  // bacteria / cell: any number of plasmids at once, each with its own uptake clock
  const plasmids = { bacteria: [], cell: [] };
  // zebrafish: pick an injection mix, then microinject it into the one-cell embryo
  const zf = { mix: [], items: [], injected: false, t0: 0, prom: 'ubi' }; // mix/items: [{ type, prom }]
  const names = { bacteria: 'ACTIVE · MOTILE', phage: 'ACTIVE · VIRION', cell: 'ACTIVE · VIABLE', zebrafish: 'ACTIVE · EMBRYO' };
  const UPTAKE = 2, RAMP = 3; // animation time units (~1 unit = 1 second)
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const isCellular = () => state.specimen === 'bacteria' || state.specimen === 'cell';
  const canTransform = () => isCellular() || state.specimen === 'zebrafish';
  const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  // Weighted blend of several reporters so co-expression shows as a merged colour.
  function mixCols(defs, w, idx) {
    let sw = 0, r = 0, g = 0, b = 0;
    defs.forEach((d, i) => { const c = hex2rgb(d.pal[idx]); sw += w[i]; r += c[0] * w[i]; g += c[1] * w[i]; b += c[2] * w[i]; });
    sw = sw || 1; return `rgb(${Math.round(r / sw)},${Math.round(g / sw)},${Math.round(b / sw)})`;
  }
  function mixRgb(defs, w) {
    let sw = 0, r = 0, g = 0, b = 0;
    defs.forEach((d, i) => { const c = d.rgb.split(',').map(Number); sw += w[i]; r += c[0] * w[i]; g += c[1] * w[i]; b += c[2] * w[i]; });
    sw = sw || 1; return `${Math.round(r / sw)},${Math.round(g / sw)},${Math.round(b / sw)}`;
  }
  function repList() {
    return (plasmids[state.specimen] || []).map(p => {
      const def = REPORTERS[p.type], age = state.t - p.t0;
      return { type: p.type, def, age, take: clamp(age / UPTAKE), expr: def.glows ? clamp((age - UPTAKE) / RAMP) : 0 };
    });
  }
  // Everything the draw functions need to know about how the specimen should look right now.
  function makeView() {
    const fl = state.mode === 'fluoro', reps = isCellular() ? repList() : [];
    const v = { pal: colors[state.mode], rgb: fl ? '35,150,95' : '100,210,195', fa: fl ? .17 : .12, gb: fl ? 20 : 10,
      cellRgb: '65,155,165', cellFa: .08, gc: 18, lit: false, lum: 0, reps };
    if (fl && canTransform()) {
      const on = reps.filter(r => r.def.glows && r.expr > 0);
      if (on.length) {
        const w = on.map(r => r.expr), defs = on.map(r => r.def);
        const lum = .18 + .82 * Math.max(...w), flick = .88 + .12 * Math.sin(state.t * 2.3), rgb = mixRgb(defs, w);
        Object.assign(v, { pal: [mixCols(defs, w, 0), mixCols(defs, w, 1), mixCols(defs, w, 2)], rgb, cellRgb: rgb,
          fa: .05 + .3 * lum, cellFa: .05 + .3 * lum, gb: 4 + 32 * lum * flick, gc: 4 + 32 * lum * flick, lit: true, lum });
      } else if (DIM_UNLABELED) {
        Object.assign(v, { pal: DIM_PAL, rgb: '90,130,140', fa: .05, gb: 3, cellRgb: '70,110,120', cellFa: .04, gc: 4 });
      }
    }
    return v;
  }
  // One plasmid ring drifting in from outside, then orbiting inside. The broken reporter has a cracked gene.
  function drawRing(rep, i, sx, sy, ex, ey, scale) {
    const e = 1 - Math.pow(1 - rep.take, 3), settled = rep.take >= 1 ? 1 : 0;
    const x = sx + (ex - sx) * e + Math.cos(state.t * .9 + i * 1.7) * 3 * scale * settled;
    const y = sy + (ey - sy) * e + Math.sin(state.t * 1.1 + i * 1.7) * 3 * scale * settled;
    const r = 7 * scale, col = rep.def.pal[0], broken = rep.type === 'broken';
    ctx.save(); ctx.translate(x, y); ctx.rotate(state.t * .8 + i);
    ctx.globalAlpha = .45 + .55 * Math.min(1, rep.take * 3);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(190,225,240,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.lineCap = 'round';
    if (broken) {
      ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * .55); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r, Math.PI * .95, Math.PI * 1.35); ctx.stroke();
      const a = Math.PI * .75, cx = Math.cos(a) * r, cy = Math.sin(a) * r, k = 2.4 * scale;
      line(cx - k, cy - k, cx + k, cy + k, '#ff8a7a', 1.2); line(cx - k, cy + k, cx + k, cy - k, '#ff8a7a', 1.2);
    } else {
      glow(col, 8); ctx.strokeStyle = col; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 1.1); ctx.stroke(); resetGlow();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  // All plasmids inside a bacterium/cell, plus misfolded clumps if a broken reporter is present.
  function drawCargo(reps, sx, sy, slots, scale, spots) {
    const bro = reps.find(r => r.type === 'broken');
    if (bro && bro.take >= 1) {
      const fade = clamp((bro.age - UPTAKE) / 2);
      spots.forEach((s, i) => {
        ctx.beginPath(); ctx.arc(s[0], s[1], (1.6 + (i % 3) * .6) * scale, 0, Math.PI * 2);
        ctx.globalAlpha = .85 * fade; ctx.fillStyle = 'rgba(125,130,140,.7)'; ctx.fill();
        ctx.strokeStyle = 'rgba(185,190,200,.5)'; ctx.lineWidth = 1; ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    reps.forEach((rep, i) => { const s = slots[i % slots.length]; drawRing(rep, i, sx, sy + (i % 2) * 12 * scale, s[0], s[1], scale); });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = Math.max(1, rect.width); state.height = Math.max(1, rect.height);
    canvas.width = Math.round(state.width * dpr); canvas.height = Math.round(state.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function glow(color, blur = 16) { ctx.shadowColor = color; ctx.shadowBlur = blur; }
  function resetGlow() { ctx.shadowBlur = 0; }
  function line(x1,y1,x2,y2,color,width=1){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  function drawBacterium(cx, cy, scale, a, v) {
    const palette = v.pal;
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(Math.sin(state.t*.45)*.12 + state.pointer*.35);
    const w=105*scale, h=46*scale;
    glow(palette[0], v.gb);
    ctx.beginPath(); ctx.roundRect(-w/2,-h/2,w,h,h/2);
    ctx.fillStyle=`rgba(${v.rgb},${v.fa})`;ctx.fill();
    ctx.strokeStyle=palette[0];ctx.lineWidth=2;ctx.stroke();resetGlow();
    ctx.save();ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,h/2);ctx.clip();
    for(let i=0;i<13;i++){const x=Math.sin(i*9.1+state.t*.22)*w*.38,y=Math.cos(i*4.7+state.t*.3)*h*.27;glow(palette[1],5);ctx.beginPath();ctx.arc(x,y,1.8*scale,0,Math.PI*2);ctx.fillStyle=palette[1];ctx.fill();resetGlow();}
    ctx.beginPath();for(let i=0;i<100;i++){const x=-w*.38+i*w*.76/99,y=Math.sin(i*.22+state.t*.5)*h*.19;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle=palette[1];ctx.globalAlpha=.7;ctx.lineWidth=1.5;ctx.stroke();ctx.globalAlpha=1;ctx.restore();
    for(let side of [-1,1]){ctx.beginPath();ctx.moveTo(side*w*.43,0);for(let i=0;i<30;i++){const x=side*(w*.43+i*1.8*scale),y=Math.sin(i*.65+state.t)*8*scale;ctx.lineTo(x,y);}ctx.strokeStyle=palette[2];ctx.lineWidth=1;ctx.globalAlpha=.6;ctx.stroke();ctx.globalAlpha=1;}
    if (v.reps.length) {
      // misfolded protein clumps collect at the poles (only drawn for the broken reporter)
      const spots = [[-.36,-.08],[-.32,.1],[-.4,.02],[.36,.07],[.31,-.1],[.4,-.02]].map(s => [s[0]*w, s[1]*h*2]);
      const slots = [[-.2,.02],[0,-.08],[.18,.05],[-.08,.14],[.1,.14],[.28,-.06]].map(s => [s[0]*w, s[1]*h*2]);
      drawCargo(v.reps, -w*.85, -h*2.2, slots, scale, spots);
    }
    ctx.restore();
  }
  function drawPhage(cx,cy,scale,palette){
    ctx.save();ctx.translate(cx,cy);ctx.rotate(Math.sin(state.t*.35)*.09+state.pointer*.2);
    glow(palette[0],18);ctx.beginPath();for(let i=0;i<6;i++){const a=-Math.PI/2+i*Math.PI/3,x=Math.cos(a)*31*scale,y=Math.sin(a)*31*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();ctx.fillStyle='rgba(70,160,185,.12)';ctx.fill();ctx.strokeStyle=palette[0];ctx.lineWidth=2;ctx.stroke();resetGlow();
    for(let i=0;i<6;i++){const a=-Math.PI/2+i*Math.PI/3;line(Math.cos(a)*31*scale,Math.sin(a)*31*scale,Math.cos(a)*42*scale,Math.sin(a)*42*scale,palette[1],2);ctx.beginPath();ctx.arc(Math.cos(a)*43*scale,Math.sin(a)*43*scale,3*scale,0,Math.PI*2);ctx.fillStyle=palette[1];ctx.fill();}
    line(0,31*scale,0,85*scale,palette[1],3);line(-8*scale,85*scale,8*scale,85*scale,palette[1],2);line(-5*scale,92*scale,5*scale,92*scale,palette[1],1.5);
    for(let i=0;i<3;i++){const x=(i-1)*8*scale;line(x,88*scale,x+(i-1)*9*scale,104*scale,palette[2],1.4);}
    ctx.restore();
  }
  function drawCell(cx,cy,scale,v){
    const palette = v.pal;
    ctx.save();ctx.translate(cx,cy);ctx.rotate(Math.sin(state.t*.22)*.04+state.pointer*.15);
    glow(palette[0],v.gc);ctx.beginPath();ctx.ellipse(0,0,105*scale,78*scale,0,0,Math.PI*2);ctx.fillStyle=`rgba(${v.cellRgb},${v.cellFa})`;ctx.fill();ctx.strokeStyle=palette[0];ctx.lineWidth=2;ctx.stroke();resetGlow();
    // when a reporter is lit it fills the cytoplasm and is excluded from the nucleus, so the nucleus goes dark
    ctx.beginPath();ctx.ellipse(14*scale,-3*scale,35*scale,29*scale,-.2,0,Math.PI*2);ctx.fillStyle=v.lit?'rgba(8,20,32,.62)':'rgba(75,155,220,.2)';ctx.fill();ctx.strokeStyle=v.lit?'#5f95b5':palette[1];ctx.stroke();
    for(let i=0;i<9;i++){const a=i*2.4+state.t*.12,x=Math.cos(a)*(57+9*Math.sin(i))*scale,y=Math.sin(a)*(40+7*Math.cos(i*2))*scale;ctx.beginPath();ctx.ellipse(x,y,10*scale,4*scale,a,0,Math.PI*2);ctx.strokeStyle=palette[2];ctx.lineWidth=1.5;ctx.stroke();}
    for(let i=0;i<18;i++){const a=i*2.399+state.t*.04,r=(22+(i%5)*12)*scale;ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r,1.5*scale,0,Math.PI*2);ctx.fillStyle=palette[1];ctx.fill();}
    if (v.reps.length) {
      const spots = [[52,34],[60,40],[68,32],[57,48],[72,42],[64,26]].map(s => [s[0]*scale, s[1]*scale]);
      const slots = [[-62,18],[-44,32],[-72,-6],[-38,6],[-58,44],[-82,26]].map(s => [s[0]*scale, s[1]*scale]);
      drawCargo(v.reps, -150*scale, -105*scale, slots, scale, spots);
    }
    ctx.restore();
  }

  /* ---------- zebrafish: microinjection -> cleavage -> gastrula -> larva, with promoter-driven expression ---------- */
  // [start (dev. seconds after injection), name, real-time label, cells in cap (0 = no discrete cap)]
  const ZF_STAGES = [[0,'1-CELL','0.2 HPF',1],[1.1,'2-CELL','0.75 HPF',2],[2.2,'4-CELL','1 HPF',4],[3.3,'8-CELL','1.25 HPF',8],
    [4.4,'16-CELL','1.5 HPF',16],[5.5,'64-CELL','2 HPF',64],[6.6,'SPHERE','4 HPF',0],[8.6,'GASTRULA','6 HPF',0],
    [12,'24 HPF','24 HPF',0],[15,'48 HPF','48 HPF',0],[18,'72 HPF','72 HPF',0],[21,'5 DPF','5 DPF',0]];
  const ZF_NEEDLE = 3.2, ZF_EXPR_START = 7.5, ZF_TISSUE_START = 12.2;
  // Promoters that can be paired with a reporter. Ubiquitous = expressed everywhere (ectopic); the rest restrict it to one tissue.
  const PROMOTERS = {
    ubi:  { chip: 'UBIQ',   label: 'Ubiquitous', short: 'UBI', blurb: 'every cell, including places it normally would not be (ectopic)' },
    neu:  { chip: 'NEURAL', label: 'Neural',     short: 'NEU', blurb: 'neurons of the brain and spinal cord' },
    mus:  { chip: 'MUSCLE', label: 'Muscle',     short: 'MUS', blurb: 'skeletal muscle blocks along the trunk' },
    hrt:  { chip: 'HEART',  label: 'Heart',      short: 'HRT', blurb: 'the beating heart' },
    ves:  { chip: 'VESSEL', label: 'Vessel',     short: 'VES', blurb: 'blood vessels (trunk vessels and intersegmental vessels)' },
    lens: { chip: 'LENS',   label: 'Lens',       short: 'LNS', blurb: 'the lens of the eye' }
  };
  const zfStage = dt => { let s = ZF_STAGES[0]; for (const st of ZF_STAGES) if (dt >= st[0]) s = st; return s; };
  // Ubiquitous promoters start reading out at the sphere stage; tissue promoters wait until their tissue forms.
  const zExpr = (prom, dt) => prom === 'ubi' ? clamp((dt - ZF_EXPR_START) / 5) : clamp((dt - ZF_TISSUE_START) / 3);
  function zfInfo() {
    if (!zf.injected) return { injected: false, age: 0, dt: -9 };
    const age = state.t - zf.t0; return { injected: true, age, dt: age - ZF_NEEDLE };
  }
  // Mosaic clones: injected plasmid DNA is inherited unevenly, so only some cells express (and not always every plasmid).
  const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(20261205);
  const PATCHES = Array.from({ length: 90 }, () => ({ u: rng(), off: rng() * 2 - 1, size: 2 + rng() * 3.4,
    rw: Array.from({ length: 6 }, () => .55 + rng() * .45), rd: Array.from({ length: 6 }, () => rng() < .14), ph: rng() * 6.28 }));
  function bodyPoint(u, m, s) {
    const R = (58 + 37 * m) * s, ang = (200 + 25 * m + (190 - 70 * m) * u) * Math.PI / 180;
    const rr = R + Math.sin(state.t * 3 - u * 6) * u * 5 * s * m;
    return { x: Math.cos(ang) * rr, y: 8 * s + Math.sin(ang) * rr, nx: Math.cos(ang), ny: Math.sin(ang), w: (1.4 + 9.6 * Math.pow(1 - u, 1.1)) * s };
  }
  // Where the heart sits: just ventral to the head, beating.
  function heartPos(m, s) {
    const b = bodyPoint(.09, m, s), beat = 1 + .15 * Math.sin(state.t * 9);
    return { x: b.x - b.nx * (b.w + 7 * s), y: b.y - b.ny * (b.w + 7 * s), beat };
  }
  // Map one mosaic clone onto the tissue its promoter is active in. (normal points dorsal, away from the yolk)
  function tissuePos(prom, p, idx, m, s) {
    const size = p.size * .8 * s;
    if (prom === 'hrt') { const h = heartPos(m, s), r = Math.sqrt(p.u) * 5.5 * s * h.beat; return { x: h.x + Math.cos(p.ph) * r, y: h.y + Math.sin(p.ph) * r, size: p.size * .55 * s }; }
    if (prom === 'lens') { const e = bodyPoint(.06, m, s), r = Math.sqrt(p.u) * 2.3 * s; return { x: e.x + Math.cos(p.ph) * r, y: e.y + Math.sin(p.ph) * r, size: p.size * .3 * s }; }
    let u, off;
    if (prom === 'neu') { if (p.u < .4) { u = p.u / .4 * .17; off = p.off * .55; } else { u = .2 + (p.u - .4) / .6 * .77; off = .4 + p.off * .1; } }
    else if (prom === 'mus') { u = .22 + p.u * .74; off = p.off * .62; }
    else if (prom === 'ves') { if (p.off > .35) { u = .18 + Math.round(p.u * 8) / 8 * .74; off = (p.u * 7 % 1) * 1.2 - .6; } else { u = .14 + p.u * .84; off = -.62; } }
    else { u = .1 + p.u * .86; off = p.off; }
    const b = bodyPoint(u, m, s);
    return { x: b.x + b.nx * off * b.w * .8, y: b.y + b.ny * off * b.w * .8, size: size * (.45 + .55 * Math.min(1, b.w / (6 * s))) };
  }
  // Draws every injected reporter where its promoter is active. Additive blending makes overlapping reporters merge colour.
  function drawExpression(posFn, dt, onlyUbi) {
    if (state.mode !== 'fluoro') return;
    const base = ctx.globalAlpha;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    zf.items.forEach((it, j) => {
      const def = REPORTERS[it.type], e = zExpr(it.prom, dt);
      if (e <= 0 || (onlyUbi && it.prom !== 'ubi')) return;
      PATCHES.forEach((p, idx) => {
        if (p.rd[j % 6]) return;
        if ((it.prom === 'hrt' || it.prom === 'lens') && idx >= 28) return;
        const q = posFn(it.prom, p, idx); if (!q) return;
        const a = clamp((.35 + .65 * e) * (.85 + .15 * Math.sin(state.t * 2 + p.ph + j)));
        ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2);
        if (def.glows) { ctx.globalAlpha = base * a * p.rw[j % 6]; glow(def.pal[0], 6 + 10 * e); ctx.fillStyle = def.pal[0]; ctx.fill(); resetGlow(); }
        else { ctx.globalAlpha = base * .22 * e; ctx.fillStyle = 'rgb(125,130,140)'; ctx.fill(); }
      });
    });
    ctx.restore();
  }
  function drawNeedle(s, info) {
    const rest = [-80 * s, -108 * s], tin = [-6 * s, -56 * s];
    let p = 0, alpha = 1;
    if (info.injected) {
      const a = info.age;
      if (a < 1) p = ease(a); else if (a < 2.2) p = 1; else if (a < ZF_NEEDLE) p = 1 - ease(a - 2.2); else { p = 0; alpha = 1 - clamp(a - ZF_NEEDLE); }
    }
    if (alpha <= 0) return;
    let tx = lerp(rest[0], tin[0], p), ty = lerp(rest[1], tin[1], p);
    if (info.injected && info.age > 1 && info.age < 2.2) tx += Math.sin(state.t * 40) * .6 * s;
    const dx = -.87, dy = -.5, L = 240 * s, px = .5, py = -.87;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + dx * L + px * 7 * s, ty + dy * L + py * 7 * s); ctx.lineTo(tx + dx * L - px * 7 * s, ty + dy * L - py * 7 * s); ctx.closePath();
    ctx.fillStyle = 'rgba(185,225,240,.10)'; ctx.fill(); ctx.strokeStyle = 'rgba(185,225,240,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    line(tx + dx * 10 * s, ty + dy * 10 * s, tx + dx * 150 * s, ty + dy * 150 * s, 'rgba(255,110,110,.45)', 2 * s);
    ctx.restore();
  }
  function zfEarly(s, v, info, alpha) {
    const fl = state.mode === 'fluoro', dt = info.dt, yc = 10 * s, yr = 62 * s;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.arc(0, yc, yr, 0, Math.PI * 2); ctx.fillStyle = fl ? 'rgba(120,130,120,.07)' : 'rgba(215,185,95,.13)'; ctx.fill();
    ctx.strokeStyle = v.pal[2]; ctx.lineWidth = 1.2; ctx.stroke();
    const st = info.injected ? zfStage(dt) : ZF_STAGES[0], n = st[3];
    if (n > 0) {
      const r = { 1: 17, 2: 17, 4: 11, 8: 9, 16: 6.5, 64: 3.6 }[n] * s, cy = -54 * s;
      let pos;
      if (n === 1) pos = [[0, 0]];
      else if (n === 2) pos = [[-17, 0], [17, 0]];
      else if (n === 4) pos = [[-23, 0], [-8, -5], [8, -5], [23, 0]];
      else pos = Array.from({ length: n }, (_, i) => { const a = i * 2.399, q = Math.sqrt((i + .5) / n); return [Math.cos(a) * q * 40, Math.sin(a) * q * 15]; });
      pos.forEach(p => {
        ctx.beginPath(); ctx.arc(p[0] * s, cy + p[1] * s, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(120,200,215,.16)'; ctx.fill(); ctx.strokeStyle = v.pal[1]; ctx.lineWidth = 1; ctx.stroke();
      });
      if (info.injected && info.age > 1 && info.age < 7) {
        const br = 11 * s * ease((info.age - 1) / 1.2), ba = .55 * (1 - clamp((info.age - 2.2) / 4.5));
        ctx.beginPath(); ctx.arc(-2 * s, cy, br, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,100,100,${ba})`; ctx.fill();
      }
    } else {
      const theta = dt < 8.6 ? .55 + (dt - 6.6) * .1 : lerp(.9, 2.9, clamp((dt - 8.6) / 3.4));
      const thick = (dt < 8.6 ? 18 : lerp(14, 7, clamp((dt - 8.6) / 3.4))) * s;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, yc, yr + thick / 2, -Math.PI / 2 - theta, -Math.PI / 2 + theta); ctx.strokeStyle = 'rgba(110,200,215,.25)'; ctx.lineWidth = thick; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, yc, yr + thick, -Math.PI / 2 - theta, -Math.PI / 2 + theta); ctx.strokeStyle = v.pal[0]; ctx.lineWidth = 1.2; ctx.stroke();
      for (let i = 0; i < 70; i++) {
        const a = -Math.PI / 2 + (((i * .618) % 1) * 2 - 1) * theta, r = yr + ((i * .37) % 1) * thick;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r, yc + Math.sin(a) * r, 1.5 * s, 0, Math.PI * 2); ctx.fillStyle = v.pal[1]; ctx.globalAlpha = alpha * .5; ctx.fill();
      }
      ctx.globalAlpha = alpha;
      // only ubiquitous promoters are active this early
      drawExpression((prom, p) => { const a = -Math.PI / 2 + (p.u * 2 - 1) * theta * .92, r = yr + (p.off + 1) / 2 * thick; return { x: Math.cos(a) * r, y: yc + Math.sin(a) * r, size: p.size * s * .8 }; }, dt, true);
    }
    ctx.restore();
  }
  function zfBody(s, v, info, alpha) {
    const fl = state.mode === 'fluoro', dt = info.dt, m = clamp((dt - 15) / 4), N = 36;
    ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = 'round';
    // yolk sac: absorbed by the larva, gone by ~5 dpf
    const yk = 1 - ease((dt - 16) / 7);
    if (yk > .02) {
      const hp = bodyPoint(.1, m, s), c0 = [0, 8 * s], tgt = [c0[0] + (hp.x - c0[0]) * .6, c0[1] + (hp.y - c0[1]) * .6];
      ctx.beginPath(); ctx.arc(lerp(0, tgt[0], m), lerp(8 * s, tgt[1], m), lerp(36, 24, m) * yk * s, 0, Math.PI * 2);
      ctx.fillStyle = fl ? 'rgba(120,130,120,.07)' : 'rgba(215,185,95,.15)'; ctx.fill(); ctx.strokeStyle = v.pal[2]; ctx.lineWidth = 1.2; ctx.stroke();
    }
    // body: outline pass then opaque fill pass
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < N; k++) {
      const a = bodyPoint(k / N, m, s), b = bodyPoint((k + 1) / N, m, s);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.lineWidth = pass === 0 ? (a.w + b.w) + 3 * s : (a.w + b.w);
      ctx.strokeStyle = pass === 0 ? v.pal[0] : (fl ? '#06121b' : '#134556'); ctx.stroke();
    }
    for (let u = .25; u < .9; u += .07) { const p = bodyPoint(u, m, s); line(p.x - p.nx * p.w * .85, p.y - p.ny * p.w * .85, p.x + p.nx * p.w * .85, p.y + p.ny * p.w * .85, 'rgba(120,200,215,.3)', 1); }
    // tail fin grows as the larva matures
    const tp = bodyPoint(1, m, s), tg = [-tp.ny, tp.nx], fm = .25 + .75 * m;
    ctx.beginPath(); ctx.moveTo(tp.x, tp.y);
    ctx.lineTo(tp.x + tg[0] * 14 * s * fm + tp.nx * 7 * s * fm, tp.y + tg[1] * 14 * s * fm + tp.ny * 7 * s * fm);
    ctx.lineTo(tp.x + tg[0] * 14 * s * fm - tp.nx * 7 * s * fm, tp.y + tg[1] * 14 * s * fm - tp.ny * 7 * s * fm);
    ctx.closePath(); ctx.fillStyle = 'rgba(110,200,215,.14)'; ctx.fill(); ctx.strokeStyle = v.pal[2]; ctx.lineWidth = 1; ctx.stroke();
    // swim bladder inflates around 4-5 dpf
    const sbA = clamp((dt - 19.5) / 2.5);
    if (sbA > 0) {
      const b = bodyPoint(.2, m, s);
      ctx.save(); ctx.globalAlpha = alpha * sbA; ctx.translate(b.x - b.nx * b.w * .15, b.y - b.ny * b.w * .15); ctx.rotate(Math.atan2(b.ny, b.nx) + Math.PI / 2);
      ctx.beginPath(); ctx.ellipse(0, 0, 5.5 * s, 3.2 * s, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(150,220,235,.22)'; ctx.fill(); ctx.strokeStyle = v.pal[1]; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
    // beating heart
    const h = heartPos(m, s);
    ctx.beginPath(); ctx.ellipse(h.x, h.y, 5.5 * s * h.beat, 4.5 * s * h.beat, 0, 0, Math.PI * 2);
    ctx.fillStyle = fl ? 'rgba(255,120,120,.07)' : 'rgba(255,140,140,.26)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,150,150,.35)'; ctx.lineWidth = 1; ctx.stroke();
    // eye
    const ep = bodyPoint(.06, m, s);
    ctx.beginPath(); ctx.arc(ep.x, ep.y, 5 * s, 0, Math.PI * 2); ctx.fillStyle = '#03080d'; ctx.fill(); ctx.strokeStyle = v.pal[1]; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(ep.x, ep.y, 2 * s, 0, Math.PI * 2); ctx.fillStyle = v.pal[1]; ctx.fill();
    drawExpression((prom, p, idx) => tissuePos(prom, p, idx, m, s), dt, false);
    ctx.restore();
  }
  function drawZebrafish(cx, cy, scale, v) {
    const s = scale * .82, info = zfInfo(), dt = info.dt;
    const bodyA = info.injected ? clamp((dt - 12) / 1.2) : 0, chorA = info.injected ? 1 - clamp((dt - 14.5) / 2) : 1;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.pointer * .12);
    if (chorA > 0) {
      ctx.globalAlpha = chorA; glow(v.pal[0], v.gc * .5);
      ctx.beginPath(); ctx.arc(0, 0, 100 * s, 0, Math.PI * 2); ctx.fillStyle = `rgba(${v.cellRgb},.05)`; ctx.fill();
      ctx.strokeStyle = v.pal[0]; ctx.lineWidth = 1.5; ctx.stroke(); resetGlow(); ctx.globalAlpha = 1;
    }
    if (bodyA < 1) zfEarly(s, v, info, 1 - bodyA);
    if (bodyA > 0) zfBody(s, v, info, bodyA);
    drawNeedle(s, info);
    ctx.restore();
  }

  /* ---------- readouts ---------- */
  let lastStatus = '', lastNote = '', noteEl = null;
  const labelsOf = reps => reps.filter(r => r.def.glows).map(r => r.def.label);
  function statusText() {
    if (state.specimen === 'zebrafish') {
      if (!zf.injected) return zf.mix.length ? 'ONE-CELL EMBRYO · READY' : 'ONE-CELL EMBRYO · AWAITING';
      const { dt } = zfInfo();
      if (dt < 0) return 'MICROINJECTION IN PROGRESS';
      const st = zfStage(dt), glowing = zf.items.filter(it => REPORTERS[it.type].glows);
      const on = glowing.filter(it => zExpr(it.prom, dt) > 0);
      if (on.length) {
        const pre = on.every(it => it.prom === 'ubi') ? 'ECTOPIC' : 'TARGETED';
        return `${pre} ${on.map(it => it.prom === 'ubi' ? REPORTERS[it.type].label : `${REPORTERS[it.type].label}:${PROMOTERS[it.prom].short}`).join('+')} · ${st[2]}`;
      }
      if (dt >= 8.6 && !zf.items.length) return `MOCK INJECTED · ${st[2]}`;
      if (dt >= 8.6 && !glowing.length) return `PLASMID INJECTED · NO SIGNAL · ${st[2]}`;
      return st[1] === st[2] ? st[1] : `${st[1]} · ${st[2]}`;
    }
    if (!isCellular()) return names[state.specimen];
    const reps = repList();
    if (!reps.length) return names[state.specimen];
    if (reps.some(r => r.take < 1)) return 'TRANSFORMING · PLASMID UPTAKE';
    const labs = labelsOf(reps), hasBroken = reps.some(r => r.type === 'broken');
    if (!labs.length) return 'PLASMID ACCEPTED · NO SIGNAL';
    const tail = hasBroken ? ' · +BROKEN' : '';
    if (reps.some(r => r.def.glows && r.expr < 1)) return `EXPRESSING ${labs.join('+')}…${tail}`;
    return `ACTIVE · ${labs.join('+')}+${tail}`;
  }
  function noteText() {
    const hint = state.mode === 'fluoro' ? '' : ' Switch to FLUORO to see it.';
    if (state.specimen === 'zebrafish') {
      const tag = it => `${REPORTERS[it.type].label} (${PROMOTERS[it.prom].label.toLowerCase()})`;
      if (!zf.injected) return zf.mix.length ? `Injection mix: ${zf.mix.map(tag).join(' + ')}. Click a reporter again to re-tag it with the selected promoter, or to remove it. Press Microinject when ready.` : 'Choose a promoter, then add reporters to the injection mix (or none for a mock injection control). Press Microinject when ready.';
      const { dt } = zfInfo();
      if (dt < 0) return 'Needle is delivering plasmid DNA with a red tracer dye into the one-cell embryo.';
      if (!zf.items.length) return dt < 8.6 ? 'Mock injection: tracer dye only, no plasmid. This control embryo will never glow.' : 'Mock-injected control: development is normal and nothing fluoresces.';
      const glowing = zf.items.filter(it => REPORTERS[it.type].glows), hasBroken = zf.items.some(it => it.type === 'broken');
      if (dt < ZF_EXPR_START) return 'Embryo is cleaving. Injected plasmids are not read out until the embryo switches on its own genes, around the sphere stage.';
      if (!glowing.length) return 'Plasmid was injected but the reporter is broken, so cells carry it silently with no fluorescence.';
      const lines = glowing.map(it => `${REPORTERS[it.type].label} → ${PROMOTERS[it.prom].blurb}`).join('; ');
      const anyUbi = glowing.some(it => it.prom === 'ubi'), anyTissue = glowing.some(it => it.prom !== 'ubi');
      const wait = anyTissue && dt < ZF_TISSUE_START + 3 ? ' Tissue-specific promoters only switch on once their tissue forms (about 12 to 24 hpf).' : '';
      return `${lines}.${anyUbi ? ' Ubiquitous expression is ectopic, and patchy because injected DNA is inherited unevenly.' : ' Expression is mosaic: only some cells in the tissue received the plasmid.'}${wait}${hasBroken ? ' The broken reporter adds no signal.' : ''}${hint}`;
    }
    if (!canTransform()) return 'Phages have no cell machinery of their own, so they cannot be transformed. Select bacteria, a cell or zebrafish.';
    const reps = repList();
    if (!reps.length) return 'Pick one or more reporters to transform the selected specimen, then view it under FLUORO. Click a chip again to remove it.';
    if (reps.some(r => r.take < 1)) return 'Plasmids are crossing the membrane…';
    const labs = labelsOf(reps), hasBroken = reps.some(r => r.type === 'broken');
    if (!labs.length) return 'Plasmid is inside and accepted, but the reporter gene is broken (e.g. a frameshift or premature stop). The protein misfolds into non-fluorescent clumps, so there is no glow.';
    const extra = hasBroken ? ' The broken reporter is accepted too but stays dark (misfolded clumps).' : '';
    if (labs.length > 1) return `${labs.join(' + ')} co-expressed: the signals overlap and blend into a merged colour.${extra}${hint}`;
    const d = reps.find(r => r.def.glows).def;
    return `${d.label}: excited at ~${d.ex} nm, emits at ~${d.em} nm.${extra}${hint}`;
  }
  function updateReadouts() {
    const s = statusText(), n = noteText();
    if (s !== lastStatus) { const el = root.querySelector('#specimen-status'); if (el) el.textContent = s; lastStatus = s; }
    if (n !== lastNote && noteEl) { noteEl.textContent = n; lastNote = n; }
  }
  function draw(){
    if(!ctx||!state.width)return;
    const w=state.width,h=state.height,p=colors[state.mode];ctx.clearRect(0,0,w,h);
    const cx=w/2,cy=h/2,scale=state.mag===100?1.05:state.mag===1000?1.48:1.25;
    const view=makeView();
    // soft optical field
    const grad=ctx.createRadialGradient(cx,cy,10,cx,cy,Math.min(w,h)*.48);grad.addColorStop(0,'rgba(42,120,145,.10)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(cx,cy,55+i*34+Math.sin(state.t*.5+i)*2,0,Math.PI*2);ctx.strokeStyle=`rgba(100,190,210,${.07-i*.012})`;ctx.lineWidth=1;ctx.stroke();}
    // fluorescent bloom behind a glowing specimen
    if(view.lit&&isCellular()){const R=175*scale,g=ctx.createRadialGradient(cx,cy,5,cx,cy,R);g.addColorStop(0,`rgba(${view.rgb},${.22*view.lum})`);g.addColorStop(1,`rgba(${view.rgb},0)`);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}
    if(state.specimen==='bacteria')drawBacterium(cx,cy,scale,state.t,view);
    if(state.specimen==='phage')drawPhage(cx,cy,scale,p);
    if(state.specimen==='cell')drawCell(cx,cy,scale,view);
    if(state.specimen==='zebrafish')drawZebrafish(cx,cy,scale,view);
    // drifting particles and scale marker
    for(let i=0;i<24;i++){const a=i*2.4+state.t*(.06+(i%3)*.012),r=115+(i%5)*15,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.65;ctx.beginPath();ctx.arc(x,y,1+(i%2),0,Math.PI*2);ctx.fillStyle=p[i%3];ctx.globalAlpha=.25+(i%4)*.1;ctx.fill();ctx.globalAlpha=1;}
    const sx=22,sy=h-39;line(sx,sy,sx+64,sy,p[0],2);line(sx,sy-4,sx,sy+4,p[0],1);line(sx+64,sy-4,sx+64,sy+4,p[0],1);
    ctx.fillStyle='rgba(155,205,220,.65)';ctx.font='9px monospace';ctx.fillText(state.specimen==='zebrafish'?'500 µm':'50 µm',sx,sy-9);
    updateReadouts();
  }
  function animate(){state.t+=reduced?0:.016;draw();if(!reduced)raf=requestAnimationFrame(animate);}
  function setActive(selector,attr,value){root.querySelectorAll(selector).forEach(el=>el.classList.toggle('active',el.getAttribute(attr)===value));}

  /* ---------- zebrafish specimen button (cloned from an existing one, so no HTML changes are needed) ---------- */
  if (!root.querySelector('[data-specimen="zebrafish"]')) {
    const all = root.querySelectorAll('[data-specimen]'), last = all[all.length - 1];
    if (last) {
      const btn = last.cloneNode(true);
      btn.dataset.specimen = 'zebrafish'; btn.classList.remove('active');
      const icon = btn.querySelector('.vl-choice-icon'), b = btn.querySelector('b'), sm = btn.querySelector('small');
      if (icon) icon.textContent = '≈';
      if (b) { b.textContent = 'Zebrafish'; if (sm) sm.textContent = 'Danio rerio · embryo'; } else btn.textContent = 'Zebrafish';
      last.after(btn);
    }
  }

  /* ---------- reporter plasmid controls (built here, so no HTML changes are needed) ---------- */
  let clearBtn = null, injectBtn = null, promWrap = null;
  const controls = root.querySelector('.vl-controls');
  if (controls) {
    const group = document.createElement('div');
    group.className = 'vl-control-group vl-plasmid-group';
    const chips = Object.keys(REPORTERS).map(k => {
      const d = REPORTERS[k];
      return `<button type="button" class="vl-reporter" data-reporter="${k}" title="${k === 'broken' ? 'Plasmid with a non-working reporter gene' : d.label + ' reporter plasmid'}"><i style="background:${d.pal[0]};box-shadow:0 0 6px ${d.pal[0]}"></i><span>${d.label}</span><em></em></button>`;
    }).join('');
    const proms = Object.keys(PROMOTERS).map(k => `<button type="button" class="vl-reporter vl-promoter" data-promoter="${k}" title="${PROMOTERS[k].label} promoter: ${PROMOTERS[k].blurb}">${PROMOTERS[k].chip}</button>`).join('');
    group.innerHTML = `<span class="vl-label">Reporter plasmids</span><div class="vl-promoter-wrap" hidden><span class="vl-sublabel">Promoter for the next reporter you click</span><div class="vl-reporter-row">${proms}</div></div><div class="vl-reporter-row">${chips}</div><button type="button" class="vl-reporter vl-inject" data-action="inject" hidden>Microinject ▸</button><button type="button" class="vl-reporter vl-reporter-clear" data-action="clear">Clear all plasmids</button><p class="vl-plasmid-note" aria-live="polite"></p>`;
    const anchor = root.querySelector('.vl-readout');
    controls.insertBefore(group, anchor && anchor.parentNode === controls ? anchor : null);
    noteEl = group.querySelector('.vl-plasmid-note');
    clearBtn = group.querySelector('[data-action="clear"]');
    injectBtn = group.querySelector('[data-action="inject"]');
    promWrap = group.querySelector('.vl-promoter-wrap');
    group.querySelectorAll('[data-promoter]').forEach(btn => btn.addEventListener('click', () => {
      if (zf.injected) return;
      zf.prom = btn.dataset.promoter; syncReporterUI();
    }));
    group.querySelectorAll('[data-reporter]').forEach(btn => btn.addEventListener('click', () => {
      const k = btn.dataset.reporter;
      if (state.specimen === 'zebrafish') {
        if (zf.injected) return;
        const i = zf.mix.findIndex(it => it.type === k);
        if (i < 0) zf.mix.push({ type: k, prom: zf.prom });            // add with the selected promoter
        else if (zf.mix[i].prom !== zf.prom) zf.mix[i].prom = zf.prom; // re-tag with a different promoter
        else zf.mix.splice(i, 1);                                      // same promoter again: remove
      } else if (isCellular()) {
        const arr = plasmids[state.specimen], i = arr.findIndex(p => p.type === k);
        if (i >= 0) arr.splice(i, 1);
        else {
          arr.push({ type: k, t0: reduced ? -1e3 : state.t });
          // fluorescence only shows under fluorescence imaging, so jump there automatically
          state.mode = 'fluoro'; setActive('[data-mode]', 'data-mode', 'fluoro');
        }
      } else return;
      syncReporterUI(); draw();
    }));
    clearBtn.addEventListener('click', () => {
      if (state.specimen === 'zebrafish') { zf.mix = []; zf.items = []; zf.injected = false; }
      else if (isCellular()) plasmids[state.specimen] = [];
      syncReporterUI(); draw();
    });
    injectBtn.addEventListener('click', () => {
      if (state.specimen !== 'zebrafish' || zf.injected) return;
      zf.items = zf.mix.map(it => ({ ...it })); zf.injected = true; zf.t0 = reduced ? -1e3 : state.t;
      state.mode = 'fluoro'; setActive('[data-mode]', 'data-mode', 'fluoro');
      syncReporterUI(); draw();
    });
  }
  function syncReporterUI() {
    const z = state.specimen === 'zebrafish', ok = canTransform();
    const zl = z ? (zf.injected ? zf.items : zf.mix) : null;
    const cur = z ? zl.map(it => it.type) : (plasmids[state.specimen] || []).map(p => p.type);
    root.querySelectorAll('[data-reporter]').forEach(b => {
      b.disabled = !ok || (z && zf.injected);
      b.classList.toggle('active', ok && cur.includes(b.dataset.reporter));
      const em = b.querySelector('em'), it = z && zl.find(x => x.type === b.dataset.reporter);
      if (em) em.textContent = it ? PROMOTERS[it.prom].short : '';
    });
    root.querySelectorAll('[data-promoter]').forEach(b => { b.classList.toggle('active', b.dataset.promoter === zf.prom); b.disabled = zf.injected; });
    if (promWrap) promWrap.hidden = !z;
    if (injectBtn) { injectBtn.hidden = !z; injectBtn.disabled = zf.injected; }
    if (clearBtn) { clearBtn.textContent = z ? 'Reset embryo' : 'Clear all plasmids'; clearBtn.disabled = !ok; }
  }

  root.querySelectorAll('[data-specimen]').forEach(btn=>btn.addEventListener('click',()=>{state.specimen=btn.dataset.specimen;setActive('[data-specimen]','data-specimen',state.specimen);syncReporterUI();draw();}));
  root.querySelectorAll('[data-mode]').forEach(btn=>btn.addEventListener('click',()=>{state.mode=btn.dataset.mode;setActive('[data-mode]','data-mode',state.mode);draw();}));
  root.querySelectorAll('[data-mag]').forEach(btn=>btn.addEventListener('click',()=>{state.mag=Number(btn.dataset.mag);setActive('[data-mag]','data-mag',btn.dataset.mag);root.querySelector('#specimen-zoom').textContent=state.mag+'×';draw();}));
  canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();state.pointer=((e.clientX-r.left)/r.width-.5)*.7;root.querySelector('#specimen-coordinate').textContent=`X: ${(42.8+state.pointer*8).toFixed(1)} · Y: ${(19.3+Math.sin(state.t)*2).toFixed(1)}`;});
  canvas.addEventListener('pointerleave',()=>{state.pointer=0;});
  if('ResizeObserver'in window)new ResizeObserver(resize).observe(canvas);else window.addEventListener('resize',resize);
  syncReporterUI();
  resize();if(!reduced)raf=requestAnimationFrame(animate);else draw();
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);}else if(!reduced)raf=requestAnimationFrame(animate);});
})();
