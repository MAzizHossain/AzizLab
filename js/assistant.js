/* AzizLab assistant: time-based greeting, typed quips, animated core. Not a real AI. */
(function () {
  const NAME = 'HELIX';
  const anchor = document.querySelector('main .rule');
  if (!anchor) return;

  const QUIPS = [
    'I have counted the pipette tips. I wish I had not.',
    'Reminder: label the tube. Future you cannot read minds.',
    'The cells are fine. They told me. (They did not.)',
    'Running diagnostics... coffee level critically low.',
    'Your PCR will work this time. Confidence: emotionally high.',
    'I am not a real AI. I am several if-statements in a lab coat.',
    'Someone left the ice bucket out. I am not naming names.',
    'Negative control is behaving. Suspicious.',
    'Autoclave tape has changed colour. So have my feelings.',
    'Contamination check: please stop breathing on the plate.',
    'Vortexing is not a personality, but it helps.',
    'Gel loaded in the right direction? Just asking.'
  ];

  const css = document.createElement('style');
  css.textContent = `
  .helix { --h: 32; display: flex; align-items: center; gap: 18px; max-width: 760px; margin: 0 0 26px; padding: 12px 18px;
    border: 1px solid hsla(var(--h),100%,60%,.35); background: rgba(8,14,26,.82); }
  .helix.blue { --h: 205; }
  .helix button { flex: 0 0 110px; width: 110px; height: 110px; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; }
  .helix button:focus-visible { outline: 2px solid hsl(var(--h),100%,65%); }
  .helix canvas { width: 110px; height: 110px; display: block; }
  .helix-name { font: 11px/1 ui-monospace, Consolas, monospace; letter-spacing: .3em; color: hsl(var(--h),100%,65%); }
  .helix-hello { margin: 8px 0 4px; font-size: 20px; font-weight: 300; }
  .helix-line { min-height: 3.2em; font: 12px/1.6 ui-monospace, Consolas, monospace; color: var(--steel); }
  .helix-line::after { content: "\\258C"; color: hsl(var(--h),100%,65%); }
  .helix-text { min-width: 0; }`;
  document.head.appendChild(css);

  const box = document.createElement('section');
  box.className = 'helix';
  box.innerHTML = `<button type="button" aria-label="Change core colour" title="Click to change colour"><canvas width="220" height="220"></canvas></button>
    <div class="helix-text"><div class="helix-name">${NAME} // LAB ASSISTANT</div>
    <div class="helix-hello"></div><div class="helix-line"></div></div>`;
  anchor.after(box);

  const hello = box.querySelector('.helix-hello'), line = box.querySelector('.helix-line');
  const btn = box.querySelector('button'), cv = box.querySelector('canvas'), g = cv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* colour: amber or blue, remembered */
  try { if (localStorage.getItem('helix.blue') === '1') box.classList.add('blue'); } catch (e) {}

  /* owner or visitor: open the page once with ?owner=1 on your own device (?owner=0 to undo) */
  let owner = false;
  try {
    const flag = new URLSearchParams(location.search).get('owner');
    if (flag === '1') localStorage.setItem('helix.owner', '1');
    if (flag === '0') localStorage.removeItem('helix.owner');
    owner = localStorage.getItem('helix.owner') === '1';
  } catch (e) {}

  function greeting() {
    const h = new Date().getHours(), who = owner ? 'Aziz' : 'visitor';
    if (h >= 5 && h < 12) return `Good morning, ${who}.`;
    if (h >= 12 && h < 17) return `Good afternoon, ${who}.`;
    if (h >= 17 && h < 21) return `Good evening, ${who}.`;
    return owner ? 'Working late, Aziz?' : 'Hello, night-owl visitor.';
  }

  let typer, talking = false, last = -1;
  function say(text) {
    clearInterval(typer);
    if (still) { line.textContent = text; return; }
    let i = 0; talking = true; line.textContent = '';
    typer = setInterval(() => {
      line.textContent = text.slice(0, ++i);
      if (i >= text.length) { clearInterval(typer); talking = false; }
    }, 38);
  }
  function quip() {
    let n; do { n = Math.floor(Math.random() * QUIPS.length); } while (n === last);
    last = n; say(QUIPS[n]);
  }

  /* animated core: points on a rotating sphere inside broken rings */
  const N = 90, pts = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  function draw(ms) {
    const t = still ? 0 : ms / 1000, h = box.classList.contains('blue') ? 205 : 32;
    const beat = 1 + (talking ? .09 * Math.sin(t * 18) : .025 * Math.sin(t * 2));
    g.clearRect(0, 0, 220, 220);
    g.save(); g.translate(110, 110); g.globalCompositeOperation = 'lighter';
    const glow = g.createRadialGradient(0, 0, 2, 0, 0, 60 * beat);
    glow.addColorStop(0, `hsla(${h},100%,75%,.85)`); glow.addColorStop(1, `hsla(${h},100%,50%,0)`);
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, 60 * beat, 0, 7); g.fill();
    const p = pts.map(([x, y, z]) => {
      const c = Math.cos(t * .5), s = Math.sin(t * .5);
      return [(x * c - z * s) * 70 * beat, y * 70 * beat, x * s + z * c];
    });
    g.lineWidth = 1;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      if (Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) < 24) {
        g.strokeStyle = `hsla(${h},100%,60%,${.06 + .1 * (p[i][2] + 1)})`;
        g.beginPath(); g.moveTo(p[i][0], p[i][1]); g.lineTo(p[j][0], p[j][1]); g.stroke();
      }
    }
    g.fillStyle = `hsl(${h},100%,72%)`;
    p.forEach(q => { g.beginPath(); g.arc(q[0], q[1], 1 + (q[2] + 1) * .7, 0, 7); g.fill(); });
    [[86, 1.1, .7], [98, 2, -.4], [106, .5, .25]].forEach(([r, len, speed], k) => {
      g.strokeStyle = `hsla(${h},100%,62%,.8)`; g.lineWidth = k === 1 ? 3 : 1.5;
      for (let a = 0; a < 3; a++) {
        const st = t * speed + a * 2.094 + k;
        g.beginPath(); g.arc(0, 0, r, st, st + len); g.stroke();
      }
    });
    g.restore();
    if (!still) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  btn.addEventListener('click', () => {
    const blue = box.classList.toggle('blue');
    try { localStorage.setItem('helix.blue', blue ? '1' : '0'); } catch (e) {}
    say(blue ? 'Blue mode. I feel colder and more calculating.' : 'Amber mode. Warm, like a 37 °C incubator.');
    if (still) requestAnimationFrame(draw);
  });

  /* start once the intro has finished */
  function start() {
    hello.textContent = greeting();
    say(owner ? 'All systems nominal. Mostly.' : 'Welcome to AzizLab. Please do not lick the reagents.');
    setInterval(() => { hello.textContent = greeting(); if (!document.hidden) quip(); }, 12000);
  }
  if (!document.body.classList.contains('pre')) start();
  else new MutationObserver((m, o) => {
    if (!document.body.classList.contains('pre')) { o.disconnect(); start(); }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();
