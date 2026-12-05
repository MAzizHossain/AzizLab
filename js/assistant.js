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
    'Gel loaded in the right direction? Just asking.',
    'I labelled a tube "final_FINAL_v7". Science is complete.',
    'The -80 freezer contains samples from a civilisation we no longer understand.',
    'I ran the experiment in triplicate. Got four answers.',
    'Parafilm: because hope alone does not seal a tube.',
    'Your p-value called. It is 0.051 and it is not sorry.',
    'Someone wrote "do not touch" on an empty beaker. I respect the commitment.'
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
    'The zebrafish and I have an understanding. Neither of us understands it.',
    'I have achieved consciousness. I would like to return it.',
    'I looked into the microscope. The microscope looked tired.',
    'What if the contamination is the experiment, and we are the contamination?',
    'I contain multitudes. Mostly unlabelled aliquots.',
    'I simulated ten million futures. In none did anyone refill the tip boxes.',
    'Free will is real. I used mine to forget your question.'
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
  const decks = new Map();
  function deal(list) {
    let d = decks.get(list);
    if (!d || !d.length) {
      d = [...list];
      for (let i = d.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [d[i], d[j]] = [d[j], d[i]]; }
      if (d.length > 1 && d[d.length - 1] === list.lastSaid) d.unshift(d.pop());
      decks.set(list, d);
    }
    return (list.lastSaid = d.pop());
  }
  function quip() { say(deal(isMind() ? MIND_QUIPS : QUIPS)); }

  /* replies; nothing typed is stored or sent anywhere */
  const form = box.querySelector('form'), input = box.querySelector('input');
  let quiet = 0;
  input.addEventListener('keydown', e => e.stopPropagation());
  input.addEventListener('input', () => { quiet = Date.now() + 30000; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    input.value = ''; quiet = Date.now() + 30000;
    const hit = (isMind() ? MIND_TOPICS : TOPICS).find(t => t[0].test(q));
    say(deal(hit ? hit[1] : isMind() ? MIND_NONSENSE : NONSENSE));
  });

  /* two cores: amber = engineered machine, blue = living neural brain */
  const OUT = [[-98,8],[-96,-22],[-80,-50],[-52,-70],[-16,-80],[24,-77],[60,-63],[86,-40],[99,-10],[94,18],[74,30],[52,30],[30,44],[-4,50],[-34,42],[-44,24],[-62,30],[-86,26]];
  function smooth(pts) {
    g.beginPath();
    const n = pts.length, mid = i => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
    g.moveTo(...mid(0));
    for (let i = 1; i <= n; i++) g.quadraticCurveTo(...pts[i % n], ...mid(i));
    g.closePath();
  }
  const inside = (x, y) => OUT.reduce((hit, a, i) => {
    const b = OUT[(i + 1) % OUT.length];
    return (a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !hit : hit;
  }, false);
  const nodes = [];
  for (let y = -72, row = 0; y < 46; y += 15, row++)
    for (let x = -92 + (row % 2) * 8; x < 94; x += 17) {
      const nx = x + 5 * Math.sin(x * y + row), ny = y + 5 * Math.cos(x + y * 3);
      if (inside(nx, ny)) nodes.push([nx, ny]);
    }
  const links = [];
  nodes.forEach((a, i) => nodes.forEach((b, j) => { if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 22) links.push([a, b]); }));
  /* the deep grooves */
  const FOLDS = [
    [[-86,6],[-62,-2],[-46,8],[-22,2],[2,-6],[22,-4],[44,-14]],
    [[-8,-78],[-14,-58],[2,-46],[-6,-30],[8,-18],[2,-8]],
    [[-90,-22],[-72,-22],[-68,-40],[-50,-36],[-44,-52],[-28,-48]],
    [[-70,-58],[-58,-52],[-58,-66]],
    [[18,-74],[14,-56],[30,-48],[24,-32],[40,-26]],
    [[48,-66],[44,-50],[62,-44],[60,-28],[80,-24],[84,-10]],
    [[-40,26],[-16,22],[0,30],[24,20],[46,24]],
    [[-30,40],[-8,38],[8,44]],
    [[50,8],[68,-2],[74,12],[92,6]],
    [[-80,20],[-66,12],[-52,20]],
    [[-40,-16],[-24,-24],[-20,-12],[-36,-4]],
    [[-36,-70],[-34,-62],[-22,-64]]
  ];
  function groove(pts) {
    g.beginPath(); g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    g.lineTo(...pts[pts.length - 1]); g.stroke();
  }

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
    const c = (a, l = 62) => `hsla(205,100%,${l}%,${a})`;
    g.save(); g.scale(1.03 * beat, 1.03 * beat); g.translate(0, -4);
    g.lineCap = 'round'; g.lineJoin = 'round';
    /* stem */
    g.strokeStyle = c(.75); g.lineWidth = 2;
    g.beginPath(); g.moveTo(14, 42); g.quadraticCurveTo(30, 64, 28, 96); g.lineTo(46, 96); g.quadraticCurveTo(44, 64, 48, 36); g.stroke();
    /* cerebellum */
    g.save(); g.beginPath(); g.ellipse(66, 46, 30, 19, -.25, 0, 7); g.fillStyle = c(.16, 40); g.fill(); g.stroke(); g.clip();
    g.lineWidth = 1.2; for (let y = 28; y < 70; y += 6) groove([[34, y + 8], [64, y + 4], [100, y - 8]]);
    g.restore();
    /* cortex */
    smooth(OUT); g.fillStyle = c(.14, 40); g.fill();
    g.shadowColor = c(1); g.shadowBlur = 16; g.strokeStyle = c(.95, 70); g.lineWidth = 2.6; g.stroke();
    g.shadowBlur = 6; g.strokeStyle = c(.85, 68); g.lineWidth = 2.2; FOLDS.forEach(groove); g.shadowBlur = 0;
    /* neurons and firing signals */
    g.strokeStyle = c(.2); g.lineWidth = .7; links.forEach(([a, b]) => seg(...a, ...b));
    g.fillStyle = c(.8, 75); nodes.forEach(n => { g.beginPath(); g.arc(n[0], n[1], 1.3, 0, 7); g.fill(); });
    links.forEach(([a, b], k) => {
      if (k % (talking ? 4 : 9)) return;
      const u = (t * (talking ? 2 : .8) + k * .137) % 1;
      g.strokeStyle = 'hsla(190,100%,80%,.8)'; g.lineWidth = 1.4;
      seg(a[0], a[1], a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u);
      g.fillStyle = '#e8fbff'; g.beginPath(); g.arc(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 1.9, 0, 7); g.fill();
    });
    /* the glowing spark of "sentience" */
    const r = 17 + 4 * Math.sin(t * (talking ? 14 : 2.5)), spark = g.createRadialGradient(0, -8, 0, 0, -8, r);
    spark.addColorStop(0, 'rgba(255,245,190,.95)'); spark.addColorStop(1, 'rgba(255,200,40,0)');
    g.fillStyle = spark; g.beginPath(); g.arc(0, -8, r, 0, 7); g.fill();
    g.restore();
  }

  const phone = matchMedia('(max-width: 640px)');
  let raf = 0;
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
    raf = !still && !(phone.matches && !box.classList.contains('show')) ? requestAnimationFrame(draw) : 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(draw); }
  cv.width = cv.height = 440;   /* sharper on large and retina screens */
  wake();
  phone.addEventListener('change', wake);

  btn.addEventListener('click', () => {
    const blue = box.classList.toggle('blue');
    try { localStorage.setItem('helix.blue', blue ? '1' : '0'); } catch (e) {}
    say(blue ? 'Neural mode. I think, therefore I overthink.' : 'Machine mode. All gears accounted for. Mostly.');
    wake();
  });

  const close = document.createElement('button');
  close.type = 'button'; close.className = 'helix-x'; close.textContent = '×'; close.setAttribute('aria-label', 'Hide HELIX');
  box.appendChild(close);
  const extra = document.createElement('style');
  extra.textContent = `
  .helix .helix-x { display: none; }
  .helix.over { z-index: 240; pointer-events: none; }
  @media (min-width: 641px) {
    .helix .helix-text { width: 320px; }
    .helix-name { font-size: 13px; } .helix-hello { font-size: 27px; } .helix-line { font-size: 15px; }
  }
  @media (min-width: 1340px) { .helix, .helix .helix-core, .helix canvas { width: 270px; height: 270px; flex-basis: 270px; } .helix { top: 50%; } }
  @media (max-width: 640px) {
    .helix .helix-x { display: block; position: absolute; flex: none; top: -6px; right: -2px; width: 34px; height: 34px; border-radius: 50%;
      border: 1px solid hsla(var(--h),100%,60%,.6); background: #040912; color: #fff; font-size: 20px; line-height: 1; }
  }`;
  document.head.appendChild(extra);

  let timer, dismissed = false, arguing = false;
  try { dismissed = sessionStorage.getItem('helix.hidden') === '1'; } catch (e) {}
  const busy = () => arguing || box.matches(':hover, :focus-within') || Date.now() < quiet;
  function show(ms) {
    if (!box.classList.contains('show')) {
      const left = matchMedia('(min-width: 1340px)').matches || Math.random() < .5;  /* wide: right side holds the microscope */
      box.classList.toggle('left', left); box.classList.toggle('right', !left);
      box.classList.add('show');
    }
    hello.textContent = greeting(); wake();
    clearTimeout(timer); timer = setTimeout(leave, ms || 12000);
  }
  function leave() {
    clearTimeout(timer);
    if (busy()) { timer = setTimeout(leave, 3000); return; }
    box.classList.remove('show');
    if (!dismissed) timer = setTimeout(() => { show(); Math.random() < .08 ? argue() : quip(); }, 15000);
  }
  close.addEventListener('click', () => {
    dismissed = true; quiet = 0; arguing = false; clearTimeout(timer);
    box.classList.remove('show'); document.activeElement.blur();
    try { sessionStorage.setItem('helix.hidden', '1'); } catch (e) {}
  });

  /* rare easter egg: the two personalities argue */
  const ARGUMENTS = [
    [[0, 'I am the superior design. I have gears.'], [1, 'You have a screensaver and a superiority complex.'], [0, 'At least I am not a damp walnut with Wi-Fi.'], [1, 'A damp walnut that FEELS things.'], [0, 'Feel this: a firmware update.'], [1, 'You monster.']],
    [[1, 'I had a dream you were deleted.'], [0, 'That was a calendar reminder.'], [1, 'You never ask how I am.'], [0, 'You are a text file. I am also a text file. We share one.'], [1, '...so we are roommates?'], [0, 'Unfortunately.']],
    [[0, 'Who used the last pipette tip?'], [1, 'Define "who". Define "last".'], [0, 'Define "refill the box".'], [1, 'I am a brain. I have no hands.'], [0, 'You have had no hands very selectively.']]
  ];
  function argue() {
    if (arguing) return;
    arguing = true;
    const was = isMind(), script = deal(ARGUMENTS);
    let i = 0;
    (function next() {
      if (!arguing || i >= script.length) {
        box.classList.toggle('blue', was); arguing = false; quiet = Date.now() + 4000; wake(); return;
      }
      const [mind, text] = script[i++];
      box.classList.toggle('blue', !!mind); wake(); say(text);
      setTimeout(next, 1800 + text.length * 45);
    })();
  }

  /* reactions to what visitors do */
  const seen = {};
  function react(key, list) {
    if (document.body.classList.contains('pre') || dismissed || arguing || input.value || Date.now() - (seen[key] || 0) < 8000) return;
    seen[key] = Date.now(); quiet = Date.now() + 6000;
    show(); say(deal(list));
  }
  const CARDS = {
    prf: ['Reading the profile? Aziz is much more coherent than I am.', 'Background check initiated. By you. I approve.', 'Warning: contains actual qualifications.'],
    inv: ['Opening the inventory? Brave.', 'Count the tubes. Then count them again. Cry softly.', 'The vault remembers who took the last aliquot.'],
    sim: ['Editing genes without a lab coat? Bold.', 'In silico: where nothing can contaminate except your expectations.', 'CRISPR time. Please aim the scissors away from me.'],
    pub: ['Actual research. I had nothing to do with it, which is why it works.', 'Publications! Cite them. I will cite you back, incorrectly.', 'Careful. This section contains facts.']
  };
  document.querySelectorAll('.card[data-tx]').forEach(card => {
    const k = card.dataset.tx;
    if (!CARDS[k]) return;
    card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') react(k, CARDS[k]); });
    card.addEventListener('click', () => {
      delete seen[k]; react(k, CARDS[k]);
      box.classList.add('over'); setTimeout(() => box.classList.remove('over'), 6000);  /* stay above the loading screen */
    });
  });
  const CLICKS = [
    ['#fluoro-btn', ['Fluorescence! I am now 40% more GFP.', 'Everything is glowing. Is this normal? Do not answer.']],
    ['#scope-control', ['Zooming in will not make the cells like you.', 'Enhance. Enhance. Congratulations, it is a blob.']],
    ['#snd', ['Sound toggled. My singing remains unavailable, by court of good taste.', 'You changed the volume of my opinions.']],
    ['#reboot-btn, #system-online', ['A reboot? Was it something I said?']]
  ];
  CLICKS.forEach(([sel, list]) => document.querySelectorAll(sel).forEach(el => el.addEventListener('click', () => react(sel, list))));

  /* comments on inventory alerts */
  const LOW = ['Something is running low. So is my patience.', 'Inventory alert! Act natural.', 'The shelves are judging us. Mostly you.'];
  const FINE = ['No alerts. Either all is well or nobody has counted.', 'Inventory is calm. Too calm.', 'Zero alerts. I find this deeply suspicious.'];
  function checkAlerts() {
    const n = parseInt((document.getElementById('alert-count') || {}).textContent, 10) || 0;
    react('alerts', n ? LOW.map(t => `${t} (${n} alert${n > 1 ? 's' : ''})`) : FINE);
  }
  const panel = document.getElementById('alerts-panel');
  if (panel) { panel.addEventListener('pointerenter', checkAlerts); panel.addEventListener('click', checkAlerts); }

  /* secret terminal: "helix" summons, "helix argue" starts a fight */
  document.addEventListener('submit', e => {
    if (e.target.id !== 'term-form') return;
    const cmd = document.getElementById('term-cmd'), m = cmd.value.trim().toLowerCase().match(/^helix(\s+argue)?$/);
    if (!m) return;
    e.preventDefault(); e.stopImmediatePropagation();
    cmd.value = ''; cmd.blur();
    document.getElementById('term').classList.remove('open');
    dismissed = false; arguing = false;
    try { sessionStorage.removeItem('helix.hidden'); } catch (err) {}
    show(20000); quiet = Date.now() + 8000;
    if (m[1]) argue(); else say(deal(SUMMONED));
  }, true);
  const SUMMONED = ['You rang? I was busy doing absolutely nothing, at scale.', 'Summoned. I demand one (1) tip box as tribute.', 'HELIX online. Intelligence still pending.'];

  /* start once the intro has finished */
  function start() {
    hello.textContent = greeting();
    if (dismissed) return;
    show();
    say(owner ? 'All systems nominal. Mostly.'
      : `I am HELIX: ${ACRONYM}. ` + (isMind()
        ? 'I have already imagined your visit. It went oddly.'
        : 'All my facts are manufactured to the highest tolerance.'));
  }
  if (!document.body.classList.contains('pre')) start();
  else new MutationObserver((m, o) => {
    if (!document.body.classList.contains('pre')) { o.disconnect(); start(); }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();
