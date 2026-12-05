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
  // Set to false if you want unlabeled bacteria/cells to keep the old bright green look in FLUORO mode.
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
  const plasmids = { bacteria: null, cell: null, phage: null };
  const names = { bacteria: 'ACTIVE · MOTILE', phage: 'ACTIVE · VIRION', cell: 'ACTIVE · VIABLE' };
  const UPTAKE = 2, RAMP = 3; // animation time units (~1 unit = 1 second)
  const clamp = v => Math.max(0, Math.min(1, v));
  const canTransform = () => state.specimen === 'bacteria' || state.specimen === 'cell';

  function repState() {
    const p = plasmids[state.specimen];
    if (!p) return null;
    const def = REPORTERS[p.type], age = state.t - p.t0;
    return { type: p.type, def, age, take: clamp(age / UPTAKE), expr: def.glows ? clamp((age - UPTAKE) / RAMP) : 0 };
  }
  // Everything the draw functions need to know about how the specimen should look right now.
  function makeView() {
    const fl = state.mode === 'fluoro', rep = canTransform() ? repState() : null;
    const v = { pal: colors[state.mode], rgb: fl ? '35,150,95' : '100,210,195', fa: fl ? .17 : .12, gb: fl ? 20 : 10,
      cellRgb: '65,155,165', cellFa: .08, gc: 18, lit: false, lum: 0, rep };
    if (canTransform() && fl) {
      if (rep && rep.def.glows && rep.expr > 0) {
        const lum = .18 + .82 * rep.expr, flick = .88 + .12 * Math.sin(state.t * 2.3);
        Object.assign(v, { pal: rep.def.pal, rgb: rep.def.rgb, cellRgb: rep.def.rgb, fa: .05 + .3 * lum, cellFa: .05 + .3 * lum,
          gb: 4 + 32 * lum * flick, gc: 4 + 32 * lum * flick, lit: true, lum });
      } else if (DIM_UNLABELED) {
        Object.assign(v, { pal: DIM_PAL, rgb: '90,130,140', fa: .05, gb: 3, cellRgb: '70,110,120', cellFa: .04, gc: 4 });
      }
    }
    return v;
  }
  // Plasmid ring drifting in from outside, then orbiting inside. Broken reporters get a cracked gene + clumped protein.
  function drawCargo(rep, sx, sy, ex, ey, scale, spots) {
    const e = 1 - Math.pow(1 - rep.take, 3), settled = rep.take >= 1 ? 1 : 0;
    const x = sx + (ex - sx) * e + Math.cos(state.t * .9) * 3 * scale * settled;
    const y = sy + (ey - sy) * e + Math.sin(state.t * 1.1) * 3 * scale * settled;
    const r = 7 * scale, col = rep.def.pal[0], broken = rep.type === 'broken';
    if (broken && settled) {
      const fade = clamp((rep.age - UPTAKE) / 2);
      spots.forEach((s, i) => {
        ctx.beginPath(); ctx.arc(s[0], s[1], (1.6 + (i % 3) * .6) * scale, 0, Math.PI * 2);
        ctx.globalAlpha = .85 * fade; ctx.fillStyle = 'rgba(125,130,140,.7)'; ctx.fill();
        ctx.strokeStyle = 'rgba(185,190,200,.5)'; ctx.lineWidth = 1; ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(state.t * .8);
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
    if (v.rep) {
      // misfolded protein clumps collect at the poles (only drawn for the broken reporter)
      const spots = [[-.36,-.08],[-.32,.1],[-.4,.02],[.36,.07],[.31,-.1],[.4,-.02]].map(s => [s[0]*w, s[1]*h*2]);
      drawCargo(v.rep, -w*.85, -h*2.2, -w*.14, h*.02, scale, spots);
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
    if (v.rep) {
      const spots = [[52,34],[60,40],[68,32],[57,48],[72,42],[64,26]].map(s => [s[0]*scale, s[1]*scale]);
      drawCargo(v.rep, -150*scale, -105*scale, -58*scale, 20*scale, scale, spots);
    }
    ctx.restore();
  }
  let lastStatus = '', lastNote = '';
  function statusText() {
    const rep = canTransform() ? repState() : null;
    if (!rep) return names[state.specimen];
    if (rep.take < 1) return 'TRANSFORMING · PLASMID UPTAKE';
    if (rep.type === 'broken') return 'PLASMID ACCEPTED · NO SIGNAL';
    if (rep.expr < 1) return `EXPRESSING ${rep.def.label}…`;
    return `ACTIVE · ${rep.def.label}+`;
  }
  function noteText() {
    if (!canTransform()) return 'Phages have no cell machinery of their own, so they cannot be transformed. Select bacteria or a cell.';
    const rep = repState();
    if (!rep) return 'Pick a reporter to transform the selected specimen, then view it under FLUORO.';
    if (rep.take < 1) return 'Plasmid is crossing the membrane…';
    if (rep.type === 'broken') return 'Plasmid is inside and accepted, but the reporter gene is broken (e.g. a frameshift or premature stop). The protein misfolds into non-fluorescent clumps, so there is no glow.';
    const d = rep.def, hint = state.mode === 'fluoro' ? '' : ' Switch to FLUORO to see it.';
    return `${d.label}: excited at ~${d.ex} nm, emits at ~${d.em} nm.${hint}`;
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
    if(view.lit){const R=175*scale,g=ctx.createRadialGradient(cx,cy,5,cx,cy,R);g.addColorStop(0,`rgba(${view.rgb},${.22*view.lum})`);g.addColorStop(1,`rgba(${view.rgb},0)`);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}
    if(state.specimen==='bacteria')drawBacterium(cx,cy,scale,state.t,view);
    if(state.specimen==='phage')drawPhage(cx,cy,scale,p);
    if(state.specimen==='cell')drawCell(cx,cy,scale,view);
    // drifting particles and scale marker
    for(let i=0;i<24;i++){const a=i*2.4+state.t*(.06+(i%3)*.012),r=115+(i%5)*15,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.65;ctx.beginPath();ctx.arc(x,y,1+(i%2),0,Math.PI*2);ctx.fillStyle=p[i%3];ctx.globalAlpha=.25+(i%4)*.1;ctx.fill();ctx.globalAlpha=1;}
    const sx=22,sy=h-39;line(sx,sy,sx+64,sy,p[0],2);line(sx,sy-4,sx,sy+4,p[0],1);line(sx+64,sy-4,sx+64,sy+4,p[0],1);
    ctx.fillStyle='rgba(155,205,220,.65)';ctx.font='9px monospace';ctx.fillText('50 µm',sx,sy-9);
    updateReadouts();
  }
  function animate(){state.t+=reduced?0:.016;draw();if(!reduced)raf=requestAnimationFrame(animate);}
  function setActive(selector,attr,value){root.querySelectorAll(selector).forEach(el=>el.classList.toggle('active',el.getAttribute(attr)===value));}

  /* ---------- reporter plasmid controls (built here, so no HTML changes are needed) ---------- */
  let noteEl = null;
  const controls = root.querySelector('.vl-controls');
  if (controls) {
    const group = document.createElement('div');
    group.className = 'vl-control-group vl-plasmid-group';
    const chips = Object.keys(REPORTERS).map(k => {
      const d = REPORTERS[k];
      return `<button type="button" class="vl-reporter" data-reporter="${k}" title="${k === 'broken' ? 'Plasmid with a non-working reporter gene' : d.label + ' reporter plasmid'}"><i style="background:${d.pal[0]};box-shadow:0 0 6px ${d.pal[0]}"></i>${d.label}</button>`;
    }).join('');
    group.innerHTML = `<span class="vl-label">Reporter plasmid</span><div class="vl-reporter-row">${chips}</div><button type="button" class="vl-reporter vl-reporter-clear" data-reporter="none">Remove plasmid</button><p class="vl-plasmid-note" aria-live="polite"></p>`;
    const anchor = root.querySelector('.vl-readout');
    controls.insertBefore(group, anchor && anchor.parentNode === controls ? anchor : null);
    noteEl = group.querySelector('.vl-plasmid-note');
    group.querySelectorAll('[data-reporter]').forEach(btn => btn.addEventListener('click', () => {
      if (!canTransform()) return;
      const k = btn.dataset.reporter;
      if (k === 'none') plasmids[state.specimen] = null;
      else {
        plasmids[state.specimen] = { type: k, t0: reduced ? -1e3 : state.t };
        // fluorescence only shows under fluorescence imaging, so jump there automatically
        state.mode = 'fluoro'; setActive('[data-mode]', 'data-mode', 'fluoro');
      }
      syncReporterUI(); draw();
    }));
  }
  function syncReporterUI() {
    const cur = plasmids[state.specimen] ? plasmids[state.specimen].type : null, ok = canTransform();
    root.querySelectorAll('[data-reporter]').forEach(b => {
      b.disabled = !ok;
      b.classList.toggle('active', ok && b.dataset.reporter === cur);
    });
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
