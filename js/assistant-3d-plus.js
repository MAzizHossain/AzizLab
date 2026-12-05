/* HELIX batch 3: richer 3D cores. Load AFTER assistant.js (needs window.HELIX.GL and its hooks).
   ENGINEERED   plasma core shader + flickering energy arcs from the core to the gyroscope bands
   NEURAL       connectome: glowing fibre arcs over the fissure with signals travelling along them
   PROFESSIONAL the helix reads real data: type "dna ATGGCT..." and its base pairs take your
                sequence's colours, a reading head scans along it, and the readout panel shows
                length, GC% and Tm
   ALL          the core leans in when the pointer is over it
   Everything is guarded: if WebGL or assistant.js is missing, this file does nothing. */
(function () {
  'use strict';
  const HX = window.HELIX, GL = HX && HX.GL;
  if (!GL || !GL.ok || !GL.refs || !GL.hooks) return;
  const { S, T, COL, eng, brain, dna, rung, coreM } = GL.refs;
  const box = HX.box, still = matchMedia('(prefers-reduced-motion: reduce)').matches, add = T.AdditiveBlending;
  const RED = new T.Color(0xff3b3b), WHITE = new T.Color(0xffffff), col = new T.Color(), tmp = new T.Color(), V = new T.Vector3();
  const rnd = Math.random;
  const unit = () => V.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
  const glowMat = (cls, o) => new cls(Object.assign({ color: 0xffffff, transparent: true, blending: add, depthWrite: false }, o));

  /* ---------- ENGINEERED: plasma core + energy arcs ---------- */
  const core = eng.children.find(c => c.material === coreM);
  let plasma = null;
  if (core) {
    plasma = new T.Mesh(new T.SphereGeometry(1.3, 32, 24), new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: add,
      uniforms: { uColor: { value: new T.Color() }, uTime: { value: 0 }, uAmp: { value: 1 } },
      vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vN; varying vec3 vP; uniform vec3 uColor; uniform float uTime, uAmp; void main(){ float n = sin(vP.x*7.0+uTime*2.1) * sin(vP.y*7.0-uTime*1.7) * sin(vP.z*7.0+uTime*2.4); float f = pow(1.0 - abs(dot(normalize(vN), vec3(0.0,0.0,1.0))), 2.0); vec3 c = mix(uColor, vec3(1.0), 0.35 + 0.35 * n); gl_FragColor = vec4(c, max(0.0, 0.18 + 0.7 * f + 0.3 * n) * uAmp); }'
    }));
    core.add(plasma);
  }
  const ARCS = 6, SEG = 12, arcMat = glowMat(T.LineBasicMaterial, { opacity: .5 }), arcs = [];
  function regen(a) {
    const p0 = unit().clone().multiplyScalar(.42), p1 = unit().clone().multiplyScalar(.85 + rnd() * .4), arr = a.pos;
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, j = Math.sin(Math.PI * u) * .14;
      arr[i * 3] = p0.x + (p1.x - p0.x) * u + (rnd() - .5) * j;
      arr[i * 3 + 1] = p0.y + (p1.y - p0.y) * u + (rnd() - .5) * j;
      arr[i * 3 + 2] = p0.z + (p1.z - p0.z) * u + (rnd() - .5) * j;
    }
    a.attr.needsUpdate = true;
  }
  for (let i = 0; i < ARCS; i++) {
    const pos = new Float32Array((SEG + 1) * 3), g = new T.BufferGeometry(), attr = new T.BufferAttribute(pos, 3);
    g.setAttribute('position', attr);
    const line = new T.Line(g, arcMat); line.frustumCulled = false; eng.add(line);
    const a = { line, pos, attr, next: 0 }; regen(a); arcs.push(a);
  }

  /* ---------- NEURAL: connectome fibres + travelling signals ---------- */
  const curves = [], CV = 16, segPos = [];
  function surface(sign) {
    for (let k = 0; k < 40; k++) {
      const d = unit();
      if (d.x * sign > .15 && d.y > -.2) return new T.Vector3(d.x * .92, d.y * .72, d.z * 1.22).multiplyScalar(1.02);
    }
    return new T.Vector3(sign * .5, .5, 0);
  }
  for (let i = 0; i < CV; i++) {
    const a = surface(-1), b = surface(1), c = new T.Vector3(0, Math.max(a.y, b.y) + .3 + rnd() * .3, (a.z + b.z) / 2);
    const curve = new T.QuadraticBezierCurve3(a, c, b), pts = curve.getPoints(22);
    for (let j = 0; j < pts.length - 1; j++) segPos.push(pts[j].x, pts[j].y, pts[j].z, pts[j + 1].x, pts[j + 1].y, pts[j + 1].z);
    curves.push(curve);
  }
  const conMat = glowMat(T.LineBasicMaterial, { opacity: .2 });
  const conGeo = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(segPos, 3));
  const connectome = new T.LineSegments(conGeo, conMat); connectome.frustumCulled = false; brain.add(connectome);
  const P = 22, pa = new Float32Array(P * 3), pAttr = new T.BufferAttribute(pa, 3), pGeo = new T.BufferGeometry().setAttribute('position', pAttr);
  const pulseMat = glowMat(T.PointsMaterial, { size: .075 });
  const signals = new T.Points(pGeo, pulseMat); signals.frustumCulled = false; brain.add(signals);
  const pulses = Array.from({ length: P }, () => ({ c: rnd() * CV | 0, u: rnd(), s: .5 + rnd() }));

  /* ---------- PROFESSIONAL: sequence-driven helix ---------- */
  const BASE = { A: new T.Color(0xff6b81), T: new T.Color(0xffd166), G: new T.Color(0x4dd2ff), C: new T.Color(0x7dff9a) };
  const COMP = { A: 'T', T: 'A', G: 'C', C: 'G' };
  const headRing = new T.Mesh(new T.TorusGeometry(.72, .012, 8, 64), glowMat(T.MeshBasicMaterial, { opacity: .9 }));
  headRing.rotation.x = Math.PI / 2; headRing.visible = false; dna.add(headRing);
  const MID = Math.floor(rung.count / 2);
  headRing.position.y = (MID / (rung.count - 1) - .5) * 3;

  const style = document.createElement('style');
  style.textContent = '.helix .helix-seq{order:4;display:none;width:100%;max-width:250px;margin:4px 0;font:11px/1.5 ui-monospace,Consolas,monospace;letter-spacing:.14em;overflow:hidden;white-space:nowrap;color:hsl(var(--h),40%,70%)}' +
    '.helix .helix-seq.on{display:block}.helix-seq b{color:#fff;text-shadow:0 0 6px hsl(var(--h),95%,60%)}' +
    '@media (max-width:640px){.helix .helix-seq{display:none!important}}';
  document.head.appendChild(style);
  const seqEl = document.createElement('div'); seqEl.className = 'helix-seq'; seqEl.setAttribute('aria-hidden', 'true');
  const anchor = box.querySelector('.helix-read') || box.querySelector('.helix-status');
  if (anchor) anchor.after(seqEl); else box.appendChild(seqEl);

  let offLast = -1;
  /* capture on document so we see the command before assistant.js clears the input */
  document.addEventListener('submit', e => {
    if (!box.contains(e.target) || !box.classList.contains('lab')) return;
    const m = box.querySelector('input').value.trim().match(/^dna\s+([\s\S]+)$/i);
    if (!m) return;
    const s = m[1].replace(/\s+/g, '').toUpperCase();
    if (!/^[ACGT]+$/.test(s)) return;
    const gc = (s.match(/[GC]/g) || []).length, n = s.length;
    HX.seq = s; HX.seqStats = { n, gc: 100 * gc / n, tm: n < 14 ? 2 * (n - gc) + 4 * gc : 64.9 + 41 * (gc - 16.4) / n };
    offLast = -1;
  }, true);
  function setRow(i, label, value) {
    const d = box.querySelectorAll('.helix-read div')[i]; if (!d) return;
    if (d.children[0].textContent !== label) d.children[0].textContent = label;
    if (d.children[1].textContent !== value) d.children[1].textContent = value;
  }

  /* ---------- per-frame hook ---------- */
  let lvl = 0, hv = 0, seqOn = false;
  GL.hooks.push((t, mode, dt) => {
    const k = still ? 1 : Math.min(1, dt * 6), err = HX.state === 'error';
    lvl += ((HX.state === 'thinking' ? 1 : HX.talking() ? .7 : 0) - lvl) * k;
    hv += ((box.matches(':hover') ? 1 : 0) - hv) * (still ? 1 : Math.min(1, dt * 5));
    S.scale.setScalar(1 + .06 * hv);                              /* the core leans in on hover */
    col.copy(COL[mode]).lerp(WHITE, .3); if (err) col.lerp(RED, .85);
    const busy = Math.min(1, lvl + hv * .4);
    const showSeq = mode === 'lab' && !!HX.seq;               /* sequence strip only while in professional mode */
    if (showSeq !== seqOn) { seqOn = showSeq; seqEl.classList.toggle('on', showSeq); headRing.visible = showSeq; }

    if (mode === 'amber') {
      if (plasma) {
        const u = plasma.material.uniforms;
        u.uColor.value.copy(col); u.uTime.value = t; u.uAmp.value = .7 + .6 * busy + (err ? .4 * Math.sin(t * 30) : 0);
      }
      arcMat.color.copy(col); arcMat.opacity = .35 + .5 * busy;
      arcs.forEach(a => {
        if (t < a.next) return;
        regen(a); a.next = t + .04 + rnd() * .12; a.line.visible = rnd() < .2 + .7 * busy;
      });
    } else if (mode === 'blue') {
      conMat.color.copy(col); conMat.opacity = .12 + .2 * busy;
      pulseMat.color.copy(col).lerp(WHITE, .5);
      pulses.forEach((p, i) => {
        p.u += dt * p.s * (.25 + 1.1 * busy);
        if (p.u > 1) { p.u = 0; p.c = rnd() * CV | 0; p.s = .5 + rnd(); }
        curves[p.c].getPoint(p.u, V); V.toArray(pa, i * 3);
      });
      pAttr.needsUpdate = true;
    } else {
      if (!seqOn) return;
      const s = HX.seq;
      const n = s.length, off = Math.floor(t * 1.5);
      headRing.material.color.copy(col); headRing.scale.setScalar(1 + .06 * Math.sin(t * 6) * (1 + busy));
      for (let i = 0; i < rung.count; i++) {                      /* each rung takes its base's colour */
        tmp.copy(BASE[s[(off + i) % n]]).multiplyScalar((i === MID ? 1.6 : .8) * (.8 + .2 * Math.sin(t * 5 - i * .4)));
        rung.setColorAt(i, tmp);
      }
      rung.instanceColor.needsUpdate = true;
      if (off !== offLast) {
        offLast = off;
        let top = '', bot = '';
        for (let i = 0; i < rung.count; i++) {
          const b = s[(off + i) % n], c = COMP[b];
          top += i === MID ? '<b>' + b + '</b>' : b; bot += i === MID ? '<b>' + c + '</b>' : c;
        }
        seqEl.innerHTML = '5′ ' + top + ' 3′<br>3′ ' + bot + ' 5′';
      }
      const st = HX.seqStats;
      setRow(0, 'GC CONTENT', st.gc.toFixed(1) + ' %'); setRow(1, 'LENGTH', st.n + ' nt'); setRow(2, 'TM (EST.)', st.tm.toFixed(1) + ' °C');
    }
  });
})();
