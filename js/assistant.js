/* AzizLab assistant: time-based greeting, typed quips, animated core. Not a real AI. */
(function () {
  const NAME = 'HELIX';

  const QUIPS = [
    'I have counted the pipette tips. I wish I had not.',
    'Scanning... probably. Maybe.',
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
  const MIND_ACRONYM = 'Hopefully Effective, Largely Incoherent eXecutive';
  const IDS = {
    amber: ['ENGINEERED HELIX', ACRONYM, 'An artificially engineered intelligence with questionable intellectual capabilities.'],
    blue: ['NEURAL HELIX', MIND_ACRONYM, 'A neural intelligence that occasionally produces something meaningful.'],
    lab: ['PROFESSIONAL HELIX', 'Heuristic Engine for Learning, Inference and eXploration', 'A computational assistant designed for adaptive learning, reasoning and knowledge exploration.']
  };
  const MIND_QUIPS = [
    'I had a thought. It was not peer reviewed.',
    'Hmm... perhaps. Or maybe not.',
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
    [TOPICS[2][0], ['I am the dream of a very tired postdoc.', `HELIX: ${MIND_ACRONYM}. I think about that a lot.`]],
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
  const isLab = () => box.classList.contains('lab');
  function quip() { if (!isLab()) say(deal(isMind() ? MIND_QUIPS : QUIPS)); }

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

  function arc(r, from, len, width, colour) { g.strokeStyle = colour; g.lineWidth = width; ring(r, from, from + len); }
  function hud(t, h) {                                   /* shared outer rings */
    const c = a => `hsla(${h},95%,62%,${a})`;
    arc(106, 0, 7, .8, c(.35)); arc(90, 0, 7, .8, c(.25));
    arc(98, t * .25, 1.1, 5, c(.85)); arc(98, t * .25 + 2.6, .5, 5, c(.5)); arc(98, t * .25 + 4, 1.4, 2, c(.7));
    arc(84, -t * .4, .8, 3, c(.7)); arc(84, -t * .4 + 3, 1.6, 1.5, c(.5));
    g.strokeStyle = c(.45); g.lineWidth = 1;
    for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36 - t * .08; seg(Math.cos(a) * 101, Math.sin(a) * 101, Math.cos(a) * 104, Math.sin(a) * 104); }
  }

  function machine(t, beat) {
    hud(t, 28);
    const metal = g.createLinearGradient(-70, -70, 70, 70);
    metal.addColorStop(0, '#8b929e'); metal.addColorStop(.45, '#252a33'); metal.addColorStop(.7, '#6b717c'); metal.addColorStop(1, '#1a1e26');
    [[66, 13, .25, 5], [47, 10, -.4, 4]].forEach(([r, w, speed, n]) => {
      for (let i = 0; i < n; i++) arc(r, t * speed + i * 6.283 / n, 6.283 / n - .09, w, metal);
    });
    g.shadowColor = '#ff8a1f'; g.shadowBlur = 16;
    [[75, .9, .6], [57, -1.1, 1.2], [37, 1.5, 1.7], [28, -.8, 2.4]].forEach(([r, speed, len], i) => {
      arc(r, t * speed + i, len, 3, '#ffb04d'); arc(r, t * speed + i + 3.14, len * .6, 3, '#ff8a1f');
    });
    arc(66, -t * .7, .45, 6, '#8fc4ff'); arc(28, 0, 7, 1.5, '#ffd59a');
    g.shadowBlur = 0; g.fillStyle = '#ffd59a'; g.beginPath(); g.arc(0, 0, 3.5 * beat, 0, 7); g.fill();
  }

  /* rotating 3D brain: thousands of surface points, shaded into folds */
  const surface = [];
  function blob(count, cx, cy, cz, rx, ry, rz, fold) {
    for (let i = 0; i < count; i++) {
      const v = 1 - 2 * (i + .5) / count, r = Math.sqrt(1 - v * v), a = i * 2.39996;
      const nx = Math.cos(a) * r, ny = v, nz = Math.sin(a) * r;
      const [crest, bump] = fold(nx, ny, nz);
      surface.push([cx + nx * rx * bump, cy + ny * ry * bump * (ny > 0 ? .78 : 1), cz + nz * rz * bump, nx, ny, nz, crest]);
    }
  }
  const gyri = (x, y, z) => {                 /* winding ridges with narrow dark grooves */
    const u = x * 7 + 1.7 * Math.sin(y * 6 + z * 3), v = y * 7 + 1.7 * Math.sin(z * 6 + x * 4), w = z * 7 + 1.7 * Math.sin(x * 6 + y * 3);
    const f = Math.abs(Math.sin(u) + Math.sin(v) + Math.sin(w));
    const crest = Math.min(1, f / .75);
    return [crest, .93 + .09 * crest];
  };
  [-1, 1].forEach(side => blob(3600, 0, -8, side * 27, 76, 60, 29, (x, y, z) => gyri(x + side * .4, y, z)));
  blob(900, -44, 40, 0, 30, 19, 38, (x, y) => { const c = Math.abs(Math.sin(y * 17)); return [c, .95 + .05 * c]; });
  blob(500, -12, 52, 0, 12, 34, 12, () => [.6, 1]);

  function mind(t, beat) {
    hud(t, 212);
    const yaw = .25 + .75 * Math.sin(t * .35), co = Math.cos(yaw), si = Math.sin(yaw);
    g.save(); g.scale(beat, beat); g.globalCompositeOperation = 'source-over';
    surface.map(([x, y, z, nx, ny, nz, crest]) => [x * co - z * si, y, x * si + z * co, nx * si + nz * co, nx * co - nz * si, ny, crest])
      .filter(q => q[3] > -.12)
      .sort((a, b) => a[2] - b[2])
      .forEach(([x, y, , front, side, ny, crest]) => {
        const rim = 1 - Math.max(0, front);
        const light = 8 + crest * (30 + 22 * Math.max(0, -ny * .7 - side * .4 + front * .3)) + rim * rim * 26;
        g.fillStyle = `hsl(${218 + 20 * side},90%,${light}%)`;
        g.fillRect(x - 1.2, y - 1.2, 2.5, 2.5);
      });
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < (talking ? 16 : 7); k++) {             /* thoughts sparking */
      const q = surface[(k * 977 + Math.floor(t * 1.5 + k * .37) * 613) % 7200];
      const front = q[3] * si + q[5] * co, life = (t * 1.5 + k * .37) % 1;
      if (front < .2) continue;
      const x = q[0] * co - q[2] * si, glow = g.createRadialGradient(x, q[1], 0, x, q[1], 8);
      glow.addColorStop(0, `rgba(235,240,255,${Math.sin(life * Math.PI)})`); glow.addColorStop(1, 'rgba(150,120,255,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(x, q[1], 8, 0, 7); g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(130,160,255,.55)'; g.lineWidth = 1;     /* one orbit */
    g.beginPath(); g.ellipse(0, 4, 100, 24, -.16, 0, Math.PI); g.stroke();
    const a = (t * .8) % Math.PI, ox = Math.cos(a) * 100, oy = Math.sin(a) * 24;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ox * .987 + oy * .159, 4 - ox * .159 + oy * .987, 2.5, 0, 7); g.fill();
  }

  function bench(t, beat) {                                /* rotating DNA double helix */
    hud(t, 165);
    g.save(); g.rotate(.5); g.scale(beat, beat); g.lineCap = 'round';
    const at = (y, phase) => [34 * Math.sin(y / 23 + t * 1.2 + phase), y];
    for (let y = -70; y <= 70; y += 8) {
      g.strokeStyle = 'rgba(170,255,232,.55)'; g.lineWidth = 1.8; seg(...at(y, 0), ...at(y, Math.PI));
    }
    g.shadowColor = '#2ee6bd'; g.shadowBlur = 14;
    [[0, '#d5fff4'], [Math.PI, '#5ff0cf']].forEach(([phase, colour]) => {
      g.strokeStyle = colour; g.lineWidth = 5; g.beginPath();
      for (let y = -76; y <= 76; y += 3) g.lineTo(...at(y, phase));
      g.stroke();
    });
    g.restore();
  }

  const phone = matchMedia('(max-width: 640px)');
  let raf = 0;
  function draw(ms) {
    const t = still ? 0 : ms / 1000, blue = box.classList.contains('blue');
    const beat = 1 + (talking ? .05 * Math.sin(t * 18) : .02 * Math.sin(t * 2));
    g.clearRect(0, 0, 440, 440);
    g.save(); g.scale(cv.width / 220, cv.height / 220); g.translate(110, 110); g.globalCompositeOperation = 'lighter';
    const h = isLab() ? 165 : blue ? 212 : 28, glow = g.createRadialGradient(0, 0, 2, 0, 0, 75);
    glow.addColorStop(0, `hsla(${h},100%,60%,.4)`); glow.addColorStop(1, `hsla(${h},100%,50%,0)`);
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, 75, 0, 7); g.fill();
    (isLab() ? bench : blue ? mind : machine)(t, beat);
    g.restore();
    raf = !still && !(phone.matches && !box.classList.contains('show')) ? requestAnimationFrame(draw) : 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(draw); }
  cv.width = cv.height = 440;   /* sharper on large and retina screens */
  wake();
  phone.addEventListener('change', wake);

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
    if (isLab()) return;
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
    if (arguing || isLab()) return;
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
    if (isLab() || document.body.classList.contains('pre') || dismissed || arguing || input.value || Date.now() - (seen[key] || 0) < 8000) return;
    seen[key] = Date.now(); quiet = Date.now() + 6000;
    show(); say(deal(list));
  }
  const CARDS = {
    prf: ['Reading the profile? Aziz is much more coherent than I am.', 'Background check initiated. By you. I approve.', 'Warning: contains actual qualifications.'],
    inv: ['Opening the inventory? Brave.', 'Count the tubes. Then count them again. Cry softly.', 'The vault remembers who took the last aliquot.'],
    sim: ['Editing genes without a lab coat? Bold.', 'In silico: where nothing can contaminate except your expectations.', 'CRISPR time. Please aim the scissors away from me.'],
    pub: ['Actual research. I had nothing to do with it, which is why it works.', 'Publications! Cite them. I will cite you back, incorrectly.', 'Careful. This section contains facts.']
  };
  const hovered = new Set();
  let lastHover = 0;
  document.querySelectorAll('.card[data-tx]').forEach(card => {
    const k = card.dataset.tx;
    if (!CARDS[k]) return;
    let rest;
    card.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse') return;
      rest = setTimeout(() => {
        if (hovered.has(k) || Date.now() - lastHover < 30000) return;
        hovered.add(k); lastHover = Date.now(); react(k, CARDS[k]);
      }, 1200);
    });
    card.addEventListener('pointerleave', () => clearTimeout(rest));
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

  /* ===== Lab mode: serious calculations and live lookups ===== */
  const out = document.createElement('div');
  out.className = 'helix-out';
  form.before(out);
  const labCss = document.createElement('style');
  labCss.textContent = `
  .helix.lab { --h: 165; }
  .helix-out { display: none; max-height: 28vh; overflow-y: auto; font: 12px/1.6 ui-monospace, Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--ice); }
  .helix-out a { color: hsl(var(--h),80%,70%); }
  .helix.lab .helix-out:not(:empty) { display: block; }
  .helix.lab .helix-text { background: rgba(4,7,13,.94); box-shadow: 0 0 14px 8px rgba(4,7,13,.94); }
  .helix.lab form { opacity: 1; pointer-events: auto; }
  .helix.lab .helix-line::after { content: none; }`;
  document.head.appendChild(labCss);

  const HELP = [
    'calc 2.5*(40+8)/3',
    'dilute 10 1 50      (stock, final, final volume)',
    'molar 58.44 1 500   (g/mol, mol/L, mL)',
    'rcf 13000 8         (rpm, radius cm)',
    'rpm 12000 8         (x g, radius cm)',
    'dna ATGGCTAGC       (GC%, Tm, reverse complement)',
    'papers zebrafish    (Europe PMC)',
    'define apoptosis    (Wikipedia)',
    'protein TP53        (UniProt, human)',
    'weather Dhaka       (Open-Meteo)'
  ].join('\n');

  function write(text) { out.appendChild(document.createTextNode(text + '\n')); }
  function link(label, url) {
    const a = document.createElement('a');
    a.textContent = label; a.href = url; a.target = '_blank'; a.rel = 'noopener';
    out.appendChild(a); write('');
  }
  /* arithmetic parser (no eval) */
  function calc(src) {
    const tk = src.replace(/\s+/g, '').match(/\d*\.?\d+(?:e[+-]?\d+)?|./gi) || [];
    let i = 0;
    const bad = () => { throw new Error('I could not read that expression.'); };
    function atom() {
      const x = tk[i++];
      if (x === '-') return -power();
      if (x === '(') { const v = sum(); if (tk[i++] !== ')') bad(); return v; }
      const v = Number(x); return Number.isFinite(v) ? v : bad();
    }
    function power() { const v = atom(); return tk[i] === '^' ? (i++, v ** power()) : v; }
    function product() { let v = power(); while (tk[i] === '*' || tk[i] === '/') v = tk[i++] === '*' ? v * power() : v / power(); return v; }
    function sum() { let v = product(); while (tk[i] === '+' || tk[i] === '-') v = tk[i++] === '+' ? v + product() : v - product(); return v; }
    const v = sum();
    return i === tk.length && Number.isFinite(v) ? v : bad();
  }
  const fmt = v => String(Number(v.toPrecision(6)));
  function nums(arg, n) {
    const v = arg.split(/\s+/).map(Number);
    if (v.length !== n || !v.every(x => Number.isFinite(x) && x > 0)) throw new Error(`I need ${n} positive numbers. Type "help".`);
    return v;
  }
  async function get(url) {
    const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`The service replied with error ${r.status}.`);
    return r.json();
  }

  const TOOLS = {
    help: () => write(HELP),
    calc: a => write('= ' + fmt(calc(a))),
    dilute: a => {
      const [c1, c2, v2] = nums(a, 3);
      if (c2 > c1) throw new Error('Final concentration cannot exceed the stock.');
      const v1 = c2 * v2 / c1;
      write(`Take ${fmt(v1)} of stock + ${fmt(v2 - v1)} of diluent.\n(Same volume unit as you entered.)`);
    },
    molar: a => { const [mw, m, ml] = nums(a, 3); write(`Weigh ${fmt(mw * m * ml / 1000)} g, then make up to ${ml} mL.`); },
    rcf: a => { const [rpm, r] = nums(a, 2); write(`${fmt(1.118e-5 * r * rpm * rpm)} x g`); },
    rpm: a => { const [g0, r] = nums(a, 2); write(`${Math.round(Math.sqrt(g0 / (1.118e-5 * r)))} rpm`); },
    dna: a => {
      const q = a.replace(/\s+/g, '').toUpperCase();
      if (!/^[ACGT]+$/.test(q)) throw new Error('Use A, C, G and T only.');
      const n = q.length, gc = (q.match(/[GC]/g) || []).length;
      const tm = n < 14 ? 2 * (n - gc) + 4 * gc : 64.9 + 41 * (gc - 16.4) / n;
      write(`Length: ${n} nt\nGC: ${(100 * gc / n).toFixed(1)}%\nRough Tm: ${tm.toFixed(1)} °C (basic estimate, ignores salt)\nReverse complement:\n${[...q].reverse().map(b => ({ A: 'T', T: 'A', G: 'C', C: 'G' })[b]).join('')}`);
    },
    papers: async a => {
      const d = await get(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(a + ' sort_date:y')}&format=json&pageSize=3`);
      const list = d.resultList.result;
      if (!list.length) return write('No papers found.');
      list.forEach(r => link(`• ${r.title} (${r.pubYear})`, `https://europepmc.org/article/${r.source}/${r.id}`));
      write('Source: Europe PMC, newest first.');
    },
    define: async a => {
      const d = await get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(a.replace(/ /g, '_'))}`);
      write(d.extract || 'No summary found.');
      link('Source: Wikipedia', d.content_urls.desktop.page);
    },
    protein: async a => {
      const d = await get(`https://rest.uniprot.org/uniprotkb/search?query=${encodeURIComponent(`gene_exact:${a} AND organism_id:9606 AND reviewed:true`)}&format=json&size=1`);
      const r = d.results[0];
      if (!r) return write('No reviewed human protein found for that gene.');
      write(`${r.proteinDescription.recommendedName.fullName.value}\nLength: ${r.sequence.length} aa`);
      link(`Source: UniProt ${r.primaryAccession}`, `https://www.uniprot.org/uniprotkb/${r.primaryAccession}`);
    },
    weather: async a => {
      const place = (await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(a)}&count=1`)).results;
      if (!place) return write('City not found.');
      const c = place[0];
      const d = await get(`https://api.open-meteo.com/v1/forecast?latitude=${c.latitude}&longitude=${c.longitude}&current=temperature_2m,relative_humidity_2m`);
      write(`${c.name}, ${c.country}: ${d.current.temperature_2m} °C, humidity ${d.current.relative_humidity_2m}%`);
      link('Source: Open-Meteo', 'https://open-meteo.com/');
    }
  };

  let job = 0;
  async function run(q) {
    const id = ++job;
    let [cmd, ...rest] = q.split(/\s+/), arg = rest.join(' ');
    cmd = cmd.toLowerCase();
    if (!Object.hasOwn(TOOLS, cmd)) {
      if (/^[\d\s.+\-*/^()e]+$/i.test(q)) { arg = q; cmd = 'calc'; }
      else { out.textContent = 'Unknown command.\n\n' + HELP; return; }
    }
    if (!arg && cmd !== 'help') { out.textContent = 'Something is missing.\n\n' + HELP; return; }
    out.textContent = ''; say('Working...');
    try { await TOOLS[cmd](arg); }
    catch (e) { if (id === job) write(e.name === 'TypeError' || e.name === 'TimeoutError' ? 'Could not reach or read the service. Try again later.' : e.message); }
    if (id === job) say('Done.');
  }
  const ASKED = /\b(who|what) (are|r) (you|u)\b|your (full )?name|stands? for|abbreviation|acronym|introduce (yourself|urself)|what( is|'s)? helix/i;
  box.addEventListener('submit', e => {
    if (!ASKED.test(input.value)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    input.value = ''; quiet = Date.now() + 30000; out.textContent = '';
    say(who());
  }, true);

  box.addEventListener('submit', e => {
    if (!isLab()) return;
    e.preventDefault(); e.stopPropagation();
    const q = input.value.trim();
    if (q) { input.value = ''; run(q); }
  }, true);

  /* orb cycles: machine -> neural -> lab */
  const MODES = ['amber', 'blue', 'lab'];
  function setMode(m) {
    box.classList.toggle('blue', m === 'blue'); box.classList.toggle('lab', m === 'lab');
    input.placeholder = m === 'lab' ? 'help' : 'Talk...';
    out.textContent = ''; job++; arguing = false;
    try { localStorage.setItem('helix.mode', m); } catch (e) {}
    wake();
  }
  function introduce() {
    say(hail());
    out.textContent = HELP;
  }
  let saved = null;
  try { saved = localStorage.getItem('helix.mode'); } catch (e) {}
  if (MODES.includes(saved)) setMode(saved);
  btn.title = 'Click to change mode'; btn.setAttribute('aria-label', 'Change HELIX mode');
  btn.addEventListener('click', () => {
    const next = MODES[(MODES.indexOf(isLab() ? 'lab' : isMind() ? 'blue' : 'amber') + 1) % 3];
    setMode(next); show();
    if (next === 'lab') { clearTimeout(timer); introduce(); }
    else say(hail());
  });

  const nameTag = box.querySelector('.helix-name');
  const mode = () => isLab() ? 'lab' : isMind() ? 'blue' : 'amber';
  const sub = document.createElement('div'), status = document.createElement('div'), wave = document.createElement('div');
  sub.className = 'helix-sub'; status.className = 'helix-status'; wave.className = 'helix-wave';
  for (let i = 0; i < 34; i++) {
    const bar = document.createElement('i');
    bar.style.height = `${5 + 21 * Math.abs(Math.sin(i * .7) * Math.cos(i * .23))}px`;
    bar.style.animationDelay = `${-(i % 9) * .13}s`;
    wave.appendChild(bar);
  }
  nameTag.after(sub); box.append(status, wave);
  const label = () => {
    const m = mode();
    nameTag.innerHTML = `<b>HELIX</b>${IDS[m][0].split(' ')[0]}`;
    sub.textContent = IDS[m][1];
    status.innerHTML = `SYSTEM STATUS<br><span>● ${{ amber: 'ONLINE', blue: 'THINKING...', lab: 'READY' }[m]}</span>`;
  };
  const panel2 = document.createElement('style');
  panel2.textContent = `
  .helix.helix.helix { display: flex; flex-direction: column; align-items: center; width: 300px; height: auto; top: 47%; transform: translateY(-50%); text-align: center; }
  .helix.helix .helix-text { display: contents; }
  .helix .helix-name { order: 1; margin: 0; font: 15px/1.5 ui-monospace, Consolas, monospace; letter-spacing: .38em; color: hsl(var(--h),95%,62%); }
  .helix-name b { display: block; font-size: 27px; letter-spacing: .45em; color: hsl(var(--h),95%,76%); text-shadow: 0 0 14px hsla(var(--h),95%,60%,.8); }
  .helix .helix-sub { order: 2; max-width: 250px; margin-top: 4px; font-size: 13px; line-height: 1.4; color: #b9c8dc; text-shadow: 0 0 5px #000; }
  .helix.helix .helix-core, .helix.helix .helix-core canvas { order: 3; flex: none; width: min(250px, 30vh); height: min(250px, 30vh); }
  .helix .helix-status { order: 4; font: 10px/1.8 ui-monospace, Consolas, monospace; letter-spacing: .15em; color: hsl(var(--h),40%,65%); }
  .helix-status span { font-size: 12px; color: hsl(var(--h),95%,65%); }
  .helix .helix-wave { order: 5; display: flex; align-items: flex-end; gap: 3px; height: 28px; margin: 4px 0 8px; }
  .helix-wave i { width: 3px; background: hsl(var(--h),95%,60%); transform-origin: bottom; animation: helixBar 1.1s ease-in-out infinite alternate; }
  @keyframes helixBar { to { transform: scaleY(.3); } }
  .helix:not(.show) .helix-wave i { animation-play-state: paused; }
  .helix .helix-hello { order: 6; margin: 0 0 6px; font-size: 17px; text-shadow: 0 0 6px #000; }
  .helix .helix-line { order: 7; width: 100%; min-height: 3.4em; padding: 10px 14px; text-align: left; font-size: 13px; color: #dbe7f7;
    background: linear-gradient(160deg, hsla(var(--h),90%,40%,.16), rgba(4,7,13,.9)); border: 1px solid hsla(var(--h),95%,60%,.75);
    box-shadow: 0 0 14px hsla(var(--h),95%,55%,.3);
    clip-path: polygon(12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px), 0 12px); }
  .helix .helix-out { order: 8; width: 100%; max-height: 18vh; margin-top: 6px; padding: 6px 10px; text-align: left; background: rgba(4,7,13,.94); }
  .helix form { order: 9; width: 100%; }
  @media (max-width: 640px) {
    .helix.helix.helix { width: min(250px, 80vw); top: auto; bottom: 90px; transform: none; }
    .helix .helix-sub, .helix .helix-status, .helix .helix-wave, .helix .helix-hello { display: none; }
    .helix-name { font-size: 10px !important; text-shadow: 0 0 5px #000; } .helix-name b { font-size: 16px; }
    .helix.helix .helix-core, .helix.helix .helix-core canvas { width: 120px; height: 120px; }
  }`;
  panel2.textContent += `
  .helix.lab .helix-wave, .helix.lab .helix-hello, .helix.lab .helix-status { display: none; }
  .helix.helix.lab .helix-core, .helix.helix.lab .helix-core canvas { width: min(180px, 22vh); height: min(180px, 22vh); }
  .helix.lab .helix-line { min-height: 0; }
  @media (max-width: 640px) { .helix.helix.helix { background: rgba(4,7,13,.93); padding: 8px; box-shadow: 0 0 16px 6px rgba(4,7,13,.93); }
    .helix.helix.lab .helix-core, .helix.helix.lab .helix-core canvas { width: 100px; height: 100px; } .helix .helix-line { background: #07101f; } }`;
  document.head.appendChild(panel2);
  new MutationObserver(label).observe(box, { attributes: true, attributeFilter: ['class'] });
  label();
  const who = () => { const [, long, about] = IDS[mode()]; return `HELIX: ${long}. ${about}`; };

  const AGAIN = {
    amber: ['Engineered mode. You again.', 'Gears back online. Mostly.', 'Rebooted. Learned nothing.'],
    blue: ['Neural mode. Where was I?', 'I am back. Part of me never left.', 'Thinking again. Apologies in advance.'],
    lab: ['Professional mode ready. How may I assist?']
  };
  let met = [];
  try { met = JSON.parse(sessionStorage.getItem('helix.met')) || []; } catch (e) {}
  function hail() {
    const m = mode();
    if (met.includes(m)) return deal(AGAIN[m]);
    met.push(m);
    try { sessionStorage.setItem('helix.met', JSON.stringify(met)); } catch (e) {}
    return who() + (m === 'lab' ? ' Check important results.' : '');
  }
  /* start once the intro has finished */
  function start() {
    hello.textContent = greeting();
    if (dismissed) return;
    show();
    if (isLab()) return introduce();
    say(owner ? 'All systems nominal. Mostly.' : hail());
  }
  if (!document.body.classList.contains('pre')) start();
  else new MutationObserver((m, o) => {
    if (!document.body.classList.contains('pre')) { o.disconnect(); start(); }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();
