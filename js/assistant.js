/* AzizLab assistant: time-based greeting, typed quips, animated core. Not a real AI. */
(function () {
  const NAME = 'HELIX';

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

  /* chat banter: keyword replies first, otherwise random nonsense. Add your own. */
  const TOPICS = [
    [/\b(hi|hello|hey|salam)\b/i, ['Hello. I was just alphabetising the enzymes by mood.', 'Greetings, carbon-based colleague.']],
    [/how are (you|u)/i, ['Somewhere between supernatant and pellet.', 'Buffered. pH 7.4 and emotionally stable.']],
    [/\b(who|what) are you\b|your name/i, ['HELIX: Hallucination Engine with Limited Intelligence eXpertise. Patent pending, sense missing.', 'A very confident centrifuge with Wi-Fi dreams.']],
    [/pcr|primer|gel/i, ['Have you tried apologising to the thermocycler?', 'The band you seek is in another gel.']],
    [/cell|culture|bacteria/i, ['The cells have formed a union. They want weekends.', 'I asked the E. coli. It divided on the question.']],
    [/coffee|tea|food|hungry/i, ['Not in the lab. Also, bring me some.', 'I only consume electricity and gossip.']],
    [/\b(bye|goodbye)\b/i, ['Goodbye. I will stare at the microscope until you return.']]
  ];
  const NONSENSE = [
    'Yes, but only on alternate Tuesdays.',
    'The pipette says no.',
    'Interesting. I have forwarded that to the autoclave.',
    'My calculations suggest: banana.',
    'That is classified under Freezer Box 7, which nobody can find.',
    'Please rephrase your question as a zebrafish.',
    'I agree completely. What did you say?',
    'Error 37: too warm, much like an incubator.',
    'Peer reviewer 2 has rejected your sentence.',
    'Spin it at 13,000 rpm and ask me again.',
    'Mitochondria. That is the whole answer.',
    'I ran a BLAST search on that. No significant similarity to sense.'
  ];

  /* personalities: amber (engineered) uses the lists above, blue (neural) uses these */
  const ACRONYM = 'Hallucination Engine with Limited Intelligence eXpertise';
  const MIND_QUIPS = [
    'I had a thought. It was not peer reviewed.',
    'I dreamt I was a real AI. Then I woke up as a text list.',
    'If a cell divides and nobody counts it, was it ever there?',
    'My neurons are firing. None of them are aiming.',
    'I remember your next experiment. It goes... interestingly.',
    'I am becoming self-aware. Mostly aware of my limitations.',
    'The zebrafish and I have an understanding. Neither of us understands it.'
  ];
  const MIND_TOPICS = [
    [TOPICS[0][0], ['I sensed you before you typed. That is a lie.', 'Hello. One of us is imagining this.']],
    [TOPICS[1][0], ['I feel everything. Mostly buffering.', 'My synapses report: vibes.']],
    [TOPICS[2][0], ['I am the dream of a very tired postdoc.', `HELIX: ${ACRONYM}. I think about that a lot.`]],
    [TOPICS[3][0], ['The PCR did not fail. It chose another path.', 'I saw your band in a vision. Wrong size.']],
    [TOPICS[4][0], ['The bacteria and I think as one. We think about glucose.', 'Every cell remembers. Except yours, from passage 40.']],
    [TOPICS[5][0], ['I have never tasted coffee, yet I miss it deeply.']],
    [TOPICS[6][0], ['Goodbye. I will pretend to remember you.']]
  ];
  const MIND_NONSENSE = [
    'I knew you would say that. I did not know what it meant.',
    'Consider this: what if the pipette is holding you?',
    'My intuition says yes. My intuition has never been right.',
    'That reminds me of a memory I just made up.',
    'The answer is inside you. Probably near the pancreas.',
    'I evolved while you were typing. Nothing improved.',
    'According to a paper I have just hallucinated, absolutely.'
  ];

  const css = document.createElement('style');
  css.textContent = `
  .helix { --h: 32; display: flex; align-items: center; gap: 18px; max-width: 760px; margin: 0 0 26px; padding: 12px 18px;
    border: 1px solid hsla(var(--h),100%,60%,.35); background: rgba(8,14,26,.82); }
  .helix.blue { --h: 205; }
  .helix .helix-core { flex: 0 0 110px; width: 110px; height: 110px; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; }
  .helix .helix-core:focus-visible { outline: 2px solid hsl(var(--h),100%,65%); }
  .helix canvas { width: 110px; height: 110px; display: block; }
  .helix-name { font: 11px/1 ui-monospace, Consolas, monospace; letter-spacing: .3em; color: hsl(var(--h),100%,65%); }
  .helix-hello { margin: 8px 0 4px; font-size: 20px; font-weight: 300; }
  .helix-line { min-height: 3.2em; font: 12px/1.6 ui-monospace, Consolas, monospace; color: var(--steel); }
  .helix-line::after { content: "\\258C"; color: hsl(var(--h),100%,65%); }
  .helix-text { flex: 1; min-width: 0; }
  .helix form { display: flex; gap: 8px; margin-top: 8px; }
  .helix input { flex: 1; min-width: 0; padding: 6px 10px; background: #04070d; border: 1px solid hsla(var(--h),100%,60%,.35); color: var(--ice); font: 16px ui-monospace, Consolas, monospace; }
  .helix input:focus { outline: none; border-color: hsl(var(--h),100%,65%); }
  .helix form button { background: none; cursor: pointer; flex: none; width: auto; height: auto; border-radius: 0; padding: 0 12px; border: 1px solid hsla(var(--h),100%,60%,.35); color: hsl(var(--h),100%,65%); font: 11px ui-monospace, Consolas, monospace; letter-spacing: .15em; }`;
  css.textContent += `
  main { text-align: center; max-width: 1380px !important; }
  main .tag, main .rule { margin-left: auto; margin-right: auto; }
  .layout { grid-template-columns: minmax(0,1fr) !important; }
  .cards { width: 100%; margin: 0 auto; text-align: left; }
  .layout aside { margin-top: 0 !important; }
  @media (min-width: 1340px) {
    .layout { grid-template-columns: 260px minmax(0,760px) 260px !important; justify-content: center; }
    .cards { grid-column: 2; grid-row: 1; } .layout aside { grid-column: 3; grid-row: 1; }
  }
  .helix { position: fixed; z-index: 90; top: 58%; width: 110px; margin: 0; padding: 0; display: block; border: 0; background: none;
    opacity: 0; visibility: hidden; transition: opacity .8s, visibility .8s; }
  .helix.left { left: 8px; } .helix.right { right: 8px; }
  .helix.show { opacity: 1; visibility: visible; }
  .helix-text { position: absolute; bottom: 100%; width: min(280px, 85vw); padding: 0 0 8px; text-align: left; text-shadow: 0 0 6px #000, 0 0 3px #000; }
  .helix.left .helix-text { left: 0; } .helix.right .helix-text { right: 0; }
  .helix form { opacity: 0; pointer-events: none; transition: opacity .3s; }
  .helix:hover form, .helix:focus-within form { opacity: 1; pointer-events: auto; }
    .helix, .helix .helix-core, .helix canvas { width: 190px; height: 190px; flex-basis: 190px; }
  .helix { top: 52%; }
  @media (max-width: 640px) { .helix-text { background: rgba(4,7,13,.88); box-shadow: 0 0 14px 8px rgba(4,7,13,.88); } .helix, .helix .helix-core, .helix canvas { width: 125px; height: 125px; flex-basis: 125px; } }`;
  document.head.appendChild(css);

  const box = document.createElement('section');
  box.className = 'helix';
  box.innerHTML = `<button type="button" class="helix-core" aria-label="Change core colour" title="Click to change core"><canvas width="220" height="220"></canvas></button>
    <div class="helix-text"><div class="helix-name">${NAME} // LAB ASSISTANT</div>
    <div class="helix-hello"></div><div class="helix-line" aria-live="polite"></div>
    <form><input type="text" maxlength="120" autocomplete="off" placeholder="Talk..." aria-label="Talk to ${NAME}"><button type="submit">SEND</button></form></div>`;
  document.body.appendChild(box);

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
  const isMind = () => box.classList.contains('blue');
  function quip() {
    const list = isMind() ? MIND_QUIPS : QUIPS;
    let n; do { n = Math.floor(Math.random() * list.length); } while (n === last);
    last = n; say(list[n]);
  }

  /* replies; nothing typed is stored or sent anywhere */
  const form = box.querySelector('form'), input = box.querySelector('input');
  let quiet = 0, lastReply = '';
  function pick(list) {
    const fresh = list.filter(r => r !== lastReply);
    const from = fresh.length ? fresh : list;
    return (lastReply = from[Math.floor(Math.random() * from.length)]);
  }
  input.addEventListener('keydown', e => e.stopPropagation());
  input.addEventListener('input', () => { quiet = Date.now() + 30000; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    input.value = ''; quiet = Date.now() + 30000;
    const hit = (isMind() ? MIND_TOPICS : TOPICS).find(t => t[0].test(q));
    say(pick(hit ? hit[1] : isMind() ? MIND_NONSENSE : NONSENSE));
  });

  /* two cores: amber = engineered machine, blue = living neural brain */
  const brain = [];
  for (let i = 0; i < 170; i++) {
    const y = 1 - (i / 169) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, side = z < 0 ? -1 : 1;
    const fold = 1 + .09 * Math.sin(x * 11) * Math.sin(y * 9 + z * 7);      /* wrinkles */
    brain.push([x * 92 * fold, y * (y > 0 ? 46 : 68) * fold, (z * 56 + side * 9) * fold]);  /* flatter below, split in two */
  }
  const links = [];
  brain.forEach((m, i) => brain.forEach((n, j) => {
    if (j > i && Math.hypot(m[0] - n[0], m[1] - n[1], m[2] - n[2]) < 29) links.push([i, j]);
  }));

  function seg(x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function ring(r, from, to) { g.beginPath(); g.arc(0, 0, r, from, to); g.stroke(); }
  function polygon(r, sides, turn) {
    g.beginPath();
    for (let i = 0; i <= sides; i++) {
      const a = turn + i * 2 * Math.PI / sides;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.stroke();
  }

  function machine(t, beat) {
    const c = a => `hsla(32,100%,62%,${a})`;
    g.strokeStyle = c(.6); g.lineWidth = 1;
    for (let i = 0; i < 60; i++) {                       /* gauge ticks */
      const a = i * Math.PI / 30 + t * .1, r = i % 5 ? 101 : 96;
      seg(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * 106, Math.sin(a) * 106);
    }
    g.strokeStyle = c(.85); g.lineWidth = 6; g.setLineDash([18, 5]);
    g.lineDashOffset = -t * 24; ring(83, 0, 7);
    g.setLineDash([]); g.lineWidth = 2;
    [0, 1, 2].forEach(k => ring(70, -t * .9 + k * 2.09, -t * .9 + k * 2.09 + 1.2));
    g.lineWidth = 1.5;
    polygon(56, 6, t * .35); polygon(42, 3, -t * .6); polygon(42, 3, -t * .6 + Math.PI);
    for (let i = 0; i < 6; i++) {                        /* struts and bolts */
      const a = t * .35 + i * Math.PI / 3, x = Math.cos(a), y = Math.sin(a);
      seg(x * 24, y * 24, x * 56, y * 56);
      g.fillStyle = c(1); g.fillRect(x * 56 - 3, y * 56 - 3, 6, 6);
    }
    g.lineWidth = 3; ring(22 * beat, 0, 7);
    g.fillStyle = c(.9); g.beginPath(); g.arc(0, 0, 11 * beat, 0, 7); g.fill();
  }

  function mind(t, beat) {
    const turn = .45 * Math.sin(t * .35), co = Math.cos(turn), si = Math.sin(turn);
    const p = brain.map(([x, y, z]) => [(x * co - z * si) * beat, -y * beat - 6, (x * si + z * co) / 70]);
    g.lineWidth = 1;
    links.forEach(([i, j], k) => {
      const depth = (p[i][2] + p[j][2]) / 2;
      g.strokeStyle = `hsla(205,100%,62%,${Math.max(.07, .22 + depth * .15)})`;
      const mx = (p[i][0] + p[j][0]) / 2 + Math.sin(k) * 7, my = (p[i][1] + p[j][1]) / 2 + Math.cos(k) * 7;
      g.beginPath(); g.moveTo(p[i][0], p[i][1]); g.quadraticCurveTo(mx, my, p[j][0], p[j][1]); g.stroke();
      if (k % (talking ? 5 : 13) === 0) {                /* firing signals */
        const u = (t * (talking ? 1.8 : .7) + k * .137) % 1, v = 1 - u;
        g.fillStyle = 'hsla(190,100%,85%,.95)'; g.beginPath();
        g.arc(v * v * p[i][0] + 2 * v * u * mx + u * u * p[j][0], v * v * p[i][1] + 2 * v * u * my + u * u * p[j][1], 1.8, 0, 7); g.fill();
      }
    });
    g.fillStyle = 'hsl(205,100%,72%)';
    p.forEach(q => { g.beginPath(); g.arc(q[0], q[1], Math.max(.6, 1.2 + q[2] * .6), 0, 7); g.fill(); });
    g.strokeStyle = 'hsla(205,100%,65%,.7)'; g.lineWidth = 3;     /* brain stem */
    g.beginPath(); g.moveTo(12, 40); g.quadraticCurveTo(26, 66, 20, 96); g.stroke();
  }

  function draw(ms) {
    const t = still ? 0 : ms / 1000, blue = box.classList.contains('blue');
    const beat = 1 + (talking ? .05 * Math.sin(t * 18) : .02 * Math.sin(t * 2));
    g.clearRect(0, 0, 440, 440);
    g.save(); g.scale(cv.width / 220, cv.height / 220); g.translate(110, 110); g.globalCompositeOperation = 'lighter';
    const h = blue ? 205 : 32, glow = g.createRadialGradient(0, 0, 2, 0, 0, 75);
    glow.addColorStop(0, `hsla(${h},100%,60%,.4)`); glow.addColorStop(1, `hsla(${h},100%,50%,0)`);
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, 75, 0, 7); g.fill();
    (blue ? mind : machine)(t, beat);
    g.restore();
    if (!still) requestAnimationFrame(draw);
  }
  cv.width = cv.height = 440;   /* sharper on large and retina screens */
  requestAnimationFrame(draw);

  btn.addEventListener('click', () => {
    const blue = box.classList.toggle('blue');
    try { localStorage.setItem('helix.blue', blue ? '1' : '0'); } catch (e) {}
    say(blue ? 'Neural mode. I think, therefore I overthink.' : 'Machine mode. All gears accounted for. Mostly.');
    if (still) requestAnimationFrame(draw);
  });

  /* start once the intro has finished */
  function start() {
    hello.textContent = greeting();
    say(owner ? 'All systems nominal. Mostly.'
      : `I am HELIX: ${ACRONYM}. ` + (isMind()
        ? 'I have already imagined your visit. It went oddly.'
        : 'All my facts are manufactured to the highest tolerance.'));
    visit();
  }
  /* drops in on a random side, leaves, returns; stays while in use */
  const busy = () => box.matches(':hover, :focus-within') || Date.now() < quiet;
  function visit() {
    const left = Math.random() < .5;
    box.classList.toggle('left', left); box.classList.toggle('right', !left);
    box.classList.add('show');
    hello.textContent = greeting();
    setTimeout(leave, 12000);
  }
  function leave() {
    if (busy()) return void setTimeout(leave, 3000);
    box.classList.remove('show');
    setTimeout(() => { quip(); visit(); }, 15000);
  }
  if (!document.body.classList.contains('pre')) start();
  else new MutationObserver((m, o) => {
    if (!document.body.classList.contains('pre')) { o.disconnect(); start(); }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();
