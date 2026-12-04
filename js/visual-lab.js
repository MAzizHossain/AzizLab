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
  function drawBacterium(cx, cy, scale, a, palette) {
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(Math.sin(state.t*.45)*.12 + state.pointer*.35);
    const w=105*scale, h=46*scale;
    glow(palette[0], state.mode==='fluoro'?20:10);
    ctx.beginPath(); ctx.roundRect(-w/2,-h/2,w,h,h/2);
    ctx.fillStyle=state.mode==='fluoro'?'rgba(35,150,95,.17)':'rgba(100,210,195,.12)';ctx.fill();
    ctx.strokeStyle=palette[0];ctx.lineWidth=2;ctx.stroke();resetGlow();
    ctx.save();ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,h/2);ctx.clip();
    for(let i=0;i<13;i++){const x=Math.sin(i*9.1+state.t*.22)*w*.38,y=Math.cos(i*4.7+state.t*.3)*h*.27;glow(palette[1],5);ctx.beginPath();ctx.arc(x,y,1.8*scale,0,Math.PI*2);ctx.fillStyle=palette[1];ctx.fill();resetGlow();}
    ctx.beginPath();for(let i=0;i<100;i++){const x=-w*.38+i*w*.76/99,y=Math.sin(i*.22+state.t*.5)*h*.19;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle=palette[1];ctx.globalAlpha=.7;ctx.lineWidth=1.5;ctx.stroke();ctx.globalAlpha=1;ctx.restore();
    for(let side of [-1,1]){ctx.beginPath();ctx.moveTo(side*w*.43,0);for(let i=0;i<30;i++){const x=side*(w*.43+i*1.8*scale),y=Math.sin(i*.65+state.t)*8*scale;ctx.lineTo(x,y);}ctx.strokeStyle=palette[2];ctx.lineWidth=1;ctx.globalAlpha=.6;ctx.stroke();ctx.globalAlpha=1;}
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
  function drawCell(cx,cy,scale,palette){
    ctx.save();ctx.translate(cx,cy);ctx.rotate(Math.sin(state.t*.22)*.04+state.pointer*.15);
    glow(palette[0],18);ctx.beginPath();ctx.ellipse(0,0,105*scale,78*scale,0,0,Math.PI*2);ctx.fillStyle='rgba(65,155,165,.08)';ctx.fill();ctx.strokeStyle=palette[0];ctx.lineWidth=2;ctx.stroke();resetGlow();
    ctx.beginPath();ctx.ellipse(14*scale,-3*scale,35*scale,29*scale,-.2,0,Math.PI*2);ctx.fillStyle='rgba(75,155,220,.2)';ctx.fill();ctx.strokeStyle=palette[1];ctx.stroke();
    for(let i=0;i<9;i++){const a=i*2.4+state.t*.12,x=Math.cos(a)*(57+9*Math.sin(i))*scale,y=Math.sin(a)*(40+7*Math.cos(i*2))*scale;ctx.beginPath();ctx.ellipse(x,y,10*scale,4*scale,a,0,Math.PI*2);ctx.strokeStyle=palette[2];ctx.lineWidth=1.5;ctx.stroke();}
    for(let i=0;i<18;i++){const a=i*2.399+state.t*.04,r=(22+(i%5)*12)*scale;ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r,1.5*scale,0,Math.PI*2);ctx.fillStyle=palette[1];ctx.fill();}
    ctx.restore();
  }
  function draw(){
    if(!ctx||!state.width)return;
    const w=state.width,h=state.height,p=colors[state.mode];ctx.clearRect(0,0,w,h);
    const cx=w/2,cy=h/2,scale=state.mag===100?1.05:state.mag===1000?1.48:1.25;
    // soft optical field
    const grad=ctx.createRadialGradient(cx,cy,10,cx,cy,Math.min(w,h)*.48);grad.addColorStop(0,'rgba(42,120,145,.10)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(cx,cy,55+i*34+Math.sin(state.t*.5+i)*2,0,Math.PI*2);ctx.strokeStyle=`rgba(100,190,210,${.07-i*.012})`;ctx.lineWidth=1;ctx.stroke();}
    if(state.specimen==='bacteria')drawBacterium(cx,cy,scale,state.t,p);
    if(state.specimen==='phage')drawPhage(cx,cy,scale,p);
    if(state.specimen==='cell')drawCell(cx,cy,scale,p);
    // drifting particles and scale marker
    for(let i=0;i<24;i++){const a=i*2.4+state.t*(.06+(i%3)*.012),r=115+(i%5)*15,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.65;ctx.beginPath();ctx.arc(x,y,1+(i%2),0,Math.PI*2);ctx.fillStyle=p[i%3];ctx.globalAlpha=.25+(i%4)*.1;ctx.fill();ctx.globalAlpha=1;}
    const sx=22,sy=h-39;line(sx,sy,sx+64,sy,p[0],2);line(sx,sy-4,sx,sy+4,p[0],1);line(sx+64,sy-4,sx+64,sy+4,p[0],1);
    ctx.fillStyle='rgba(155,205,220,.65)';ctx.font='9px monospace';ctx.fillText('50 µm',sx,sy-9);
  }
  function animate(){state.t+=reduced?0:.016;draw();if(!reduced)raf=requestAnimationFrame(animate);}
  function setActive(selector,attr,value){root.querySelectorAll(selector).forEach(el=>el.classList.toggle('active',el.getAttribute(attr)===value));}
  root.querySelectorAll('[data-specimen]').forEach(btn=>btn.addEventListener('click',()=>{state.specimen=btn.dataset.specimen;setActive('[data-specimen]','data-specimen',state.specimen);const names={bacteria:'ACTIVE · MOTILE',phage:'ACTIVE · VIRION',cell:'ACTIVE · VIABLE'};root.querySelector('#specimen-status').textContent=names[state.specimen];draw();}));
  root.querySelectorAll('[data-mode]').forEach(btn=>btn.addEventListener('click',()=>{state.mode=btn.dataset.mode;setActive('[data-mode]','data-mode',state.mode);draw();}));
  root.querySelectorAll('[data-mag]').forEach(btn=>btn.addEventListener('click',()=>{state.mag=Number(btn.dataset.mag);setActive('[data-mag]','data-mag',btn.dataset.mag);root.querySelector('#specimen-zoom').textContent=state.mag+'×';draw();}));
  canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();state.pointer=((e.clientX-r.left)/r.width-.5)*.7;root.querySelector('#specimen-coordinate').textContent=`X: ${(42.8+state.pointer*8).toFixed(1)} · Y: ${(19.3+Math.sin(state.t)*2).toFixed(1)}`;});
  canvas.addEventListener('pointerleave',()=>{state.pointer=0;});
  if('ResizeObserver'in window)new ResizeObserver(resize).observe(canvas);else window.addEventListener('resize',resize);
  resize();if(!reduced)raf=requestAnimationFrame(animate);else draw();
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);}else if(!reduced)raf=requestAnimationFrame(animate);});
})();
