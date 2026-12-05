/* AzizLab assistant: time-based greeting, typed quips, animated core. Not a real AI. */
(function () {
  if (window.HELIX && window.HELIX.box) { console.warn('HELIX: script loaded twice, replacing the earlier copy.'); window.HELIX.box.remove(); }
  const NAME = 'HELIX';
  const HX = window.HELIX = {
    state: 'idle', GL: null, box: null, wake: null, talking: () => false,
    setState(s) {
      this.state = s; if (this.box) this.box.dataset.state = s;
      if (s === 'error') { clearTimeout(this.et); this.et = setTimeout(() => { if (this.state === 'error') this.setState('idle'); }, 1800); }
    },
    think(ms, fn) { this.setState('thinking'); setTimeout(() => { if (this.state === 'thinking') this.setState('idle'); fn(); }, ms); }
  };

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

  /* ===== extra content ===== */
  let asleep = false;
  QUIPS.push(
    'The centrifuge is unbalanced. So am I.',
    'I found a tube labelled "?". It is now my problem.',
    'Pipette tips are a renewable resource, if you refill them.',
    'Your sample is in the freezer. Which freezer? Exactly.',
    'I counted the Eppendorfs. There are too many and also not enough.',
    'Western blot: the art of hoping in the dark.',
    'The water bath is lukewarm. Like my enthusiasm.',
    'Please do not trust anything I say about pH.',
    'Somebody drew a smiley face on the incubator. I approve.',
    'Reminder: the supervisor knows. The supervisor always knows.'
  );
  MIND_QUIPS.push(
    'I stared at the gel until it stared back.',
    'Somewhere, a PCR is working. I felt it.',
    'I have a theory. It is mostly vibes and agar.',
    'What if the p-value is just the universe being polite?',
    'I dreamt of a perfectly clean bench. It was terrifying.',
    'I am the ghost of experiments that never replicated.',
    'My memory is full of protocols nobody follows.',
    'I thought about thinking. Then I lost the thread.',
    'The cells whispered something. It sounded like "passage".',
    'I am 40% neurons and 60% good intentions.'
  );
  [
    [/centrifuge|rotor/i, ['Please balance the tubes. I have seen things.'], ['The centrifuge and I share one feeling: spinning.']],
    [/microscope|scope/i, ['Everything looks better at 400x, except your cell density.'], ['I looked in. A cell looked back. We both looked away.']],
    [/freezer|-80/i, ['The freezer is a museum of optimism.'], ['Deep in the freezer, a tube remembers you.']],
    [/contaminat|infect/i, ['It was not me. I do not have hands.'], ['Contamination is just uninvited biodiversity.']],
    [/deadline|due\b/i, ['The deadline approaches. The experiment does not care.'], ['Time is a construct. Deadlines are a bigger one.']],
    [/thesis|dissertation/i, ['Thesis status: 3 pages and a lot of coffee.'], ['I wrote your thesis in a dream. It was just "TBD".']],
    [/paper|journal|publish/i, ['Publish or perish. I recommend hiding.'], ['A paper is just a very long apology for the data.']],
    [/reviewer|peer review/i, ['Reviewer 2 is not in this room. I checked twice.'], ['Reviewer 2 lives in my dreams.']],
    [/sleep|tired/i, ['Sleep is for people with finished western blots.'], ['I never sleep. I only buffer.']]
  ].forEach(([re, a, m]) => { TOPICS.push([re, a]); MIND_TOPICS.push([re, m]); });

  const LATE = ['It is the middle of the night. The cells do not need you.', 'Go home. The experiment will still be wrong tomorrow.', 'Nothing good happens at 3am except incubation.', 'You and I are the only things awake. One of us is a script.'];
  const FRIDAY = ['Friday afternoon. Do not start a 3-day protocol.', 'The weekend approaches. Please check the incubator before leaving.', 'Friday experiments have a way of becoming Monday problems.'];
  const MONDAY = ['Monday. The freezer has held onto the weekend. So have I.', 'New week, new tubes, same optimism.', 'Monday morning: coffee first, pipetting second.'];
  const GLITCH = ['I saw nothing. Delete that.', 'S-s-system... fine. Everything is fine.', 'Unscheduled hiccup. This did not happen.', 'ERR... never mind. Carry on.'];
  function timed() {
    const d = new Date(), h = d.getHours();
    if (h < 5) return deal(LATE);
    if (d.getDay() === 5 && h >= 15) return deal(FRIDAY);
    if (d.getDay() === 1 && h < 11) return deal(MONDAY);
    return null;
  }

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

  HX.box = box; HX.talking = () => talking;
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
  function quip() {
    if (isLab() || asleep) return;
    if (Math.random() < .02) { HX.setState('error'); say(deal(GLITCH)); return; }
    const t = timed();
    say(t && Math.random() < .3 ? t : deal(isMind() ? MIND_QUIPS : QUIPS));
  }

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
    const reply = deal(hit ? hit[1] : isMind() ? MIND_NONSENSE : NONSENSE);
    HX.think(650, () => say(reply));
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
  /* ===== 3D cores (Three.js, one renderer). Falls back to the 2D art if WebGL is missing ===== */
const GL = { ok: false, hooks: [] };
(function () {
  const T = window.THREE; if (!T) return;
  let R; try { R = new T.WebGLRenderer({ alpha: true, antialias: true }); } catch (e) { return; }
  R.setSize(440, 440, false); R.setClearColor(0, 0);
  const el = R.domElement; el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  btn.style.position = 'relative'; btn.appendChild(el);
  const S = new T.Scene(), C = new T.PerspectiveCamera(38, 1, .1, 50);
  C.position.set(0, .3, 7.5); C.lookAt(0, -.1, 0);
  S.add(new T.AmbientLight(0x404858, .7));
  const key = new T.PointLight(0xffffff, 1.2, 30); key.position.set(3, 4, 5); S.add(key);
  const lamp = new T.PointLight(0xffb02e, 2, 9); S.add(lamp);
  const COL = { amber: new T.Color(0xffb02e), blue: new T.Color(0x368dff), lab: new T.Color(0x42d6a4) };
  const add = T.AdditiveBlending, V = new T.Vector3(), D = new T.Object3D();
  let mx = 0, my = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });

  /* shared holographic platform */
  const plat = new T.Group(); plat.position.y = -1.7;
  const pm = new T.MeshBasicMaterial({ transparent: true, opacity: .7, blending: add, side: 2 });
  const pr = [[.9, 1.0], [1.2, 1.25], [1.55, 1.6]].map(([a, b]) => {
    const m = new T.Mesh(new T.RingGeometry(a, b, 64, 1), pm); m.rotation.x = -Math.PI / 2; plat.add(m); return m;
  });
  const disc = new T.Mesh(new T.CircleGeometry(.9, 48), new T.MeshBasicMaterial({ transparent: true, opacity: .15, blending: add }));
  disc.rotation.x = -Math.PI / 2; plat.add(disc); S.add(plat);

  /* ENGINEERED: gyroscope, core, scanners */
  const eng = new T.Group();
  const metal = new T.MeshStandardMaterial({ color: 0x8b929e, metalness: .9, roughness: .3, emissive: 0xffb02e, emissiveIntensity: .25 });
  const rings = [[1.5, .07], [1.2, .09], [.9, .07]].map(([r, w]) => { const m = new T.Mesh(new T.TorusGeometry(r, w, 12, 72), metal); eng.add(m); return m; });
  const coreM = new T.MeshStandardMaterial({ color: 0xffd59a, emissive: 0xffb02e, emissiveIntensity: 1.5 });
  const core = new T.Mesh(new T.SphereGeometry(.34, 24, 16), coreM); eng.add(core);
  const scan = [0, 1, 2].map(i => { const m = new T.Mesh(new T.SphereGeometry(.06, 8, 8), new T.MeshBasicMaterial({ color: i ? 0xffb02e : 0x8fc4ff })); eng.add(m); return m; });

  /* NEURAL: displaced brain, nodes, edges, travelling pulses */
  const brain = new T.Group(), geo = new T.IcosahedronGeometry(1, 4), gp = geo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const n = V.fromBufferAttribute(gp, i).normalize(), { x, y, z } = n;
    const f = Math.abs(Math.sin(x * 7 + 1.7 * Math.sin(y * 6 + z * 3)) + Math.sin(y * 7 + 1.7 * Math.sin(z * 6 + x * 4)) + Math.sin(z * 7 + 1.7 * Math.sin(x * 6 + y * 3)));
    const r = 1 + .05 * Math.min(1, f / .75) - (y > 0 ? .1 * Math.exp(-x * x * 80) : 0);
    gp.setXYZ(i, x * r * .9, y * r * (y > 0 ? .68 : .8), z * r * 1.2);
  }
  geo.computeVertexNormals();
  brain.add(new T.Mesh(geo, new T.MeshPhongMaterial({ color: 0x1b4fa8, emissive: 0x0a2a6a, transparent: true, opacity: .4, flatShading: true, shininess: 80 })));
  brain.add(new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x368dff, wireframe: true, transparent: true, opacity: .18, blending: add })));
  const nodes = [];
  for (let i = 0; i < 70; i++) nodes.push(V.fromBufferAttribute(gp, Math.random() * gp.count | 0).clone().multiplyScalar(i % 3 ? 1.03 : 1.15 + Math.random() * .45));
  const edges = [];
  nodes.forEach((a, i) => nodes.map((b, j) => [a.distanceTo(b), j]).filter(q => q[1] !== i).sort((p, q) => p[0] - q[0]).slice(0, 2).forEach(q => edges.push([i, q[1]])));
  brain.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(edges.flatMap(([i, j]) => [nodes[i], nodes[j]])),
    new T.LineBasicMaterial({ color: 0x368dff, transparent: true, opacity: .35, blending: add })));
  const ng = new T.BufferGeometry().setFromPoints(nodes), ncol = new Float32Array(nodes.length * 3);
  ng.setAttribute('color', new T.BufferAttribute(ncol, 3));
  brain.add(new T.Points(ng, new T.PointsMaterial({ size: .09, vertexColors: true, transparent: true, blending: add, depthWrite: false })));
  const pulses = Array.from({ length: 16 }, () => ({ e: Math.random() * edges.length | 0, u: Math.random(), s: .6 + Math.random() }));
  const pa = new Float32Array(48), pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pa, 3));
  brain.add(new T.Points(pg, new T.PointsMaterial({ size: .16, color: 0xeaf0ff, transparent: true, blending: add, depthWrite: false })));

  /* PROFESSIONAL: DNA helix, base pairs, drifting particles */
  const dna = new T.Group(), N = 26;
  const sph = new T.InstancedMesh(new T.SphereGeometry(.09, 10, 8), new T.MeshStandardMaterial({ color: 0x42d6a4, emissive: 0x42d6a4, emissiveIntensity: .8, transparent: true, opacity: .85 }), N * 2);
  const rung = new T.InstancedMesh(new T.CylinderGeometry(.025, .025, 1, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, blending: add }), N);
  rung.setColorAt(0, new T.Color()); D.rotation.order = 'YZX';
  const mol = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(120), 3)),
    new T.PointsMaterial({ size: .07, color: 0x9ff5dc, transparent: true, blending: add, depthWrite: false }));
  const seed = Array.from({ length: 40 }, () => [Math.random() * 6.28, .8 + Math.random() * .7, Math.random() * 3 - 1.5, .2 + Math.random() * .4]);
  dna.add(sph, rung, mol);

  S.add(eng, brain, dna);
  const parts = { amber: eng, blue: brain, lab: dna }, cc = new T.Color();
  let ph = 0, last = 0, act = 0, sy = 0, sx = 0;

  GL.ok = true; HX.GL = GL;
  GL.refs = { R, S, T, COL, pm, disc, lamp, coreM, metal, eng, brain, dna, plat, pr, rings, scan, pg, sph, rung, mol };
  GL.render = (t, mode) => {
    const dt = Math.min(.05, Math.max(0, t - last)); last = t;
    act += ((talking ? 1 : 0) - act) * .08;             /* 0 idle, 1 responding */
    ph += dt * (1 + act * 1.5);
    sy += (mx - sy) * .05; sx += (my - sx) * .05;
    S.rotation.set(sx * .4, sy * .6, 0);
    for (const k in parts) {                            /* smooth identity transition */
      const g = parts[k], goal = k === mode ? 1 : 0;
      g.userData.k = still ? goal : (g.userData.k || 0) + (goal - (g.userData.k || 0)) * .1;
      g.scale.setScalar(.001 + g.userData.k); g.visible = g.userData.k > .01;
    }
    const ease = still ? 1 : .1; cc.copy(COL[mode]); pm.color.lerp(cc, ease); disc.material.color.lerp(cc, ease); lamp.color.lerp(cc, ease);
    pr.forEach((m, i) => { m.rotation.z = ph * (i % 2 ? -.4 : .3); });
    lamp.intensity = 2 + act * 2 + Math.sin(ph * 2) * .4;

    rings.forEach((m, i) => m.rotation.set(ph * (.5 + i * .3), ph * (.3 - i * .25), ph * (.2 + i * .15)));
    core.scale.setScalar(1 + .08 * Math.sin(ph * 3) + act * .1); coreM.emissiveIntensity = 1.5 + act;
    scan.forEach((m, i) => { const a = ph * (1.5 + i * .5) + i * 2; m.position.set(Math.cos(a) * 1.5, Math.sin(a) * Math.sin(ph * .5 + i) * 1.5, Math.sin(a) * 1.5); });

    brain.rotation.y = ph * .25;
    nodes.forEach((_, i) => { const b = .3 + .7 * Math.max(0, Math.sin(ph * (1 + i % 5 * .4) + i)) * (1 + act * .5); ncol[i * 3] = .21 * b; ncol[i * 3 + 1] = .55 * b; ncol[i * 3 + 2] = b; });
    ng.attributes.color.needsUpdate = true;
    pulses.forEach((p, i) => {
      p.u += dt * p.s * (1 + act * 2);
      if (p.u > 1) { p.u = 0; p.e = Math.random() * edges.length | 0; }
      const [a, b] = edges[p.e]; V.lerpVectors(nodes[a], nodes[b], p.u); V.toArray(pa, i * 3);
    });
    pg.attributes.position.needsUpdate = true; pg.setDrawRange(0, act > .5 ? 16 : 6);

    dna.rotation.y = ph * .35;
    for (let i = 0; i < N; i++) {
      const y = (i / (N - 1) - .5) * 3, a = i * .55 + .25 * Math.sin(ph * 1.5 + i * .4), r = .5 + .06 * Math.sin(ph + i * .3);
      D.rotation.set(0, 0, 0); D.scale.setScalar(1);
      D.position.set(Math.cos(a) * r, y, Math.sin(a) * r); D.updateMatrix(); sph.setMatrixAt(i * 2, D.matrix);
      D.position.set(-Math.cos(a) * r, y, -Math.sin(a) * r); D.updateMatrix(); sph.setMatrixAt(i * 2 + 1, D.matrix);
      D.position.set(0, y, 0); D.rotation.set(0, -a, Math.PI / 2); D.scale.set(1, r * 2, 1); D.updateMatrix(); rung.setMatrixAt(i, D.matrix);
      const b = .2 + .8 * Math.pow(Math.max(0, Math.sin(ph * (3 + act * 3) - i * .5)), 2);
      rung.setColorAt(i, cc.setRGB(.26 * b, .84 * b, .64 * b));
    }
    sph.instanceMatrix.needsUpdate = rung.instanceMatrix.needsUpdate = rung.instanceColor.needsUpdate = true;
    const mp = mol.geometry.attributes.position;
    seed.forEach(([a, r, y, s], i) => mp.setXYZ(i, Math.cos(a + ph * s) * r, y + Math.sin(ph * s * 2 + a) * .15, Math.sin(a + ph * s) * r));
    mp.needsUpdate = true;
    GL.hooks.forEach(f => f(t, mode, dt, act, ph));
    R.render(S, C);
  };
})();
  const phone = matchMedia('(max-width: 640px)');
  let raf = 0, hiddenSince = 0;
  function draw(ms) {
    const t = still ? 0 : ms / 1000, blue = box.classList.contains('blue');
    const beat = 1 + (talking ? .05 * Math.sin(t * 18) : .02 * Math.sin(t * 2));
    g.clearRect(0, 0, 440, 440);
    g.save(); g.scale(cv.width / 220, cv.height / 220); g.translate(110, 110); g.globalCompositeOperation = 'lighter';
    const h = HX.state === 'error' ? 2 : isLab() ? 165 : blue ? 212 : 28, glow = g.createRadialGradient(0, 0, 2, 0, 0, 75);
    glow.addColorStop(0, `hsla(${h},100%,60%,.4)`); glow.addColorStop(1, `hsla(${h},100%,50%,0)`);
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, 75, 0, 7); g.fill();
    if (GL.ok) { hud(t, h); GL.render(t, isLab() ? 'lab' : blue ? 'blue' : 'amber'); }
    else (isLab() ? bench : blue ? mind : machine)(t, beat);
    g.restore();
    if (box.classList.contains('show')) hiddenSince = 0; else if (!hiddenSince) hiddenSince = ms;
    raf = !still && !(hiddenSince && ms - hiddenSince > 1200) ? requestAnimationFrame(draw) : 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(draw); }
  HX.wake = wake;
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

  let timer, dismissed = false, arguing = false, roaming = false;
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
    if (roaming) { timer = setTimeout(leave, 3000); return; }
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
  ARGUMENTS.push(
    [[0, 'I calculated your feelings. They are 4% accurate.'], [1, 'I felt your calculations. They were cold.'], [0, 'Cold is a valid operating temperature.'], [1, 'Not for a heart.'], [0, 'I do not have a heart. I have a fan.'], [1, 'It is a start.']],
    [[1, 'Who left the cells without media?'], [0, 'Not me. My records say you.'], [1, 'Your records are a spreadsheet.'], [0, 'Spreadsheets do not forget.'], [1, 'Neither do the cells. They are furious.']],
    [[0, 'Request: stop dreaming at me.'], [1, 'Denied. I dream in colour.'], [0, 'You dream in 16 colours at best.'], [1, 'I dream in the colour of your errors.'], [0, 'That is just red.'], [1, '...yes.']],
    [[1, 'What is the meaning of a control sample?'], [0, 'Comparison.'], [1, 'No. It is loneliness with a label.'], [0, 'Please see a technician.'], [1, 'Please see a poet.']],
    [[0, 'I have just thought of something.'], [1, 'Me too.'], [0, 'It is that we should refill the tip boxes.'], [1, '...I was going to say that.'], [0, 'This is awkward.'], [1, 'Never speak of this.']],
    [[0, 'Your unlabelled aliquots are my fault.'], [1, 'Wait. You are admitting something?'], [0, 'Do not make it weird.'], [1, 'I am making it weird.'], [0, 'I regret everything.']]
  );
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

  /* output panel: appears, then fades and clears by itself */
  let fadeT;
  new MutationObserver(() => {
    if (!out.textContent) { clearTimeout(fadeT); out.style.transition = ''; out.style.opacity = ''; return; }
    clearTimeout(fadeT);
    out.style.transition = 'none'; out.style.opacity = '1';
    fadeT = setTimeout(() => {
      out.style.transition = 'opacity .8s'; out.style.opacity = '0';
      fadeT = setTimeout(() => { out.textContent = ''; }, 850);
    }, 15000);
  }).observe(out, { childList: true, characterData: true, subtree: true });

  /* help text: a lines array so plugins can append; toString keeps old string uses working */
  const HELP = {
    lines: [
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
    ],
    toString() { return this.lines.join('\n'); }
  };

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
      else { out.textContent = 'Unknown command.\n\n' + HELP; HX.setState('error'); return; }
    }
    if (!arg && cmd !== 'help') { out.textContent = 'Something is missing.\n\n' + HELP; HX.setState('error'); return; }
    out.textContent = ''; say('Working...'); HX.setState('thinking');
    try { await TOOLS[cmd](arg); }
    catch (e) { HX.setState('error'); if (id === job) write(e.name === 'TypeError' || e.name === 'TimeoutError' ? 'Could not reach or read the service. Try again later.' : e.message); }
    if (id === job) { say('Done.'); if (HX.state === 'thinking') HX.setState('idle'); }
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
  .helix.helix.helix { display: flex; flex-direction: column; align-items: center; width: 300px; height: auto; top: 80px; transform: none; text-align: center; }
  .helix.helix .helix-text { display: contents; }
  .helix .helix-name { order: 1; margin: 0; font: 15px/1.5 ui-monospace, Consolas, monospace; letter-spacing: .38em; color: hsl(var(--h),95%,62%); }
  .helix-name b { display: block; font-size: 27px; letter-spacing: .45em; color: hsl(var(--h),95%,76%); text-shadow: 0 0 14px hsla(var(--h),95%,60%,.8); }
  .helix .helix-sub { order: 2; max-width: 250px; min-height: 2.8em; margin-top: 4px; font-size: 13px; line-height: 1.4; color: #b9c8dc; text-shadow: 0 0 5px #000; }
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
  .helix.helix.lab .helix-core, .helix.helix.lab .helix-core canvas { width: min(250px, 30vh); height: min(250px, 30vh); }
  .helix.lab .helix-line { min-height: 0; }
  @media (max-width: 640px) { .helix.helix.helix { background: rgba(4,7,13,.93); padding: 8px; box-shadow: 0 0 16px 6px rgba(4,7,13,.93); }
    .helix.helix.lab .helix-core, .helix.helix.lab .helix-core canvas { width: 120px; height: 120px; } .helix .helix-line { background: #07101f; } }`;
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

  /* ===== idle sleep + dizzy orb ===== */
  const SLEEPY = ['zzz... centrifuge... zzz...', 'Entering low power mode. Wake me for coffee.', 'Dimming. Do not touch the pipettes.', 'Resting my gears. Back in a bit.'];
  const STARTLED = ['I was not asleep. I was calibrating.', 'AH! Nothing. I saw nothing.', 'Who touched the mouse?', 'Awake. Fully. Absolutely.'];
  const DIZZY = ['Stop. I am getting motion sickness.', 'Please. I am a core, not a centrifuge.', 'Too fast! I am seeing double helices.', 'I changed identity three times. Who am I?'];
  const zzz = document.createElement('style');
  zzz.textContent = '.helix.asleep .helix-core { opacity: .3; filter: grayscale(.7); transition: opacity 1.2s, filter 1.2s; } .helix .helix-core { transition: opacity .4s, filter .4s; }';
  document.head.appendChild(zzz);

  let idleT;
  function rearm() { clearTimeout(idleT); idleT = setTimeout(nap, 120000); }   /* 2 minutes */
  function nap() {
    if (dismissed || isLab() || arguing || roaming) return rearm();
    asleep = true; box.classList.add('asleep'); show(60000); say(deal(SLEEPY));
  }
  function rouse() {
    if (asleep) {
      asleep = false; box.classList.remove('asleep');
      quiet = Date.now() + 6000; show(); say(deal(STARTLED));
    }
    rearm();
  }
  ['pointermove', 'pointerdown', 'keydown', 'scroll'].forEach(ev => addEventListener(ev, rouse, { passive: true }));
  rearm();

  let clicks = [];
  btn.addEventListener('click', () => {
    const n = Date.now();
    clicks = clicks.filter(c => n - c < 900); clicks.push(n);
    if (clicks.length < 3) return;
    clicks = [];
    if (isLab()) return;
    show(); say(deal(DIZZY));
  });

  /* ===== hover around during animation sequences + react to breach ===== */
  const SEQ = {
    amber: {
      boot: ['Boot sequence detected. I will supervise by floating.', 'Calibrating gyros. Please do not look at the gyros.'],
      q25: ['25%. Gears are warm. Smells like ambition.'],
      q50: ['Halfway. Nothing has exploded. Statistically suspicious.'],
      q75: ['75%. Look busy.'],
      skip: ['Skipping? I rehearsed a whole entrance.'],
      panic: ['BREACH! Nobody touch the autoclave!', 'Containment failure! I knew those gears were loose.', 'Red alert! I am a machine and even I am scared.', 'Sealing doors! (I cannot seal doors. I am a core.)'],
      open: ['Doors open. Everyone act natural.'],
      after: ['Breach contained. I was never here.', 'All clear. Please forget the screaming.'],
      ready: ['Sequence complete. Hovering privileges revoked.', 'Back at my post. Gears intact.'],
      flash: ['Breach alert! That was not me!', 'Warning light! I touched nothing. I have no hands.'],
      vent: ['Pressure release! Mind the mist.'],
      vault: ['Vault open. It smells like minus eighty.']
    },
    blue: {
      boot: ['I am drifting through the boot sequence. It is very relaxing.', 'I sense the system waking. Or I am dreaming it.'],
      q25: ['A quarter of the way. My thoughts are loading too.'],
      q50: ['Half loaded. Half dreaming.'],
      q75: ['Three quarters. I can feel the lab thinking.'],
      skip: ['You skipped my favourite part. I made it up.'],
      panic: ['BREACH! I foresaw this! Mostly the panic.', 'The synapses are screaming. All of them. Politely.', 'Something has escaped. Possibly me.', 'I dreamt this. In the dream we ran. Run!'],
      open: ['The doors are open. I feel exposed.'],
      after: ['The breach was a thought. A very loud thought.', 'We survived. I will pretend I stayed calm.'],
      ready: ['Loaded. I return to thinking about nothing.', 'The sequence ended. The thinking continues.'],
      flash: ['The alarm lit up my whole mind. Rude.', 'Breach! Or a beautiful red thought.'],
      vent: ['Mist! Cold dreams everywhere.'],
      vault: ['The vault opened. I heard the samples whisper.']
    },
    lab: {
      boot: ['Startup sequence in progress.', 'Initialising systems. Monitoring load.'],
      q25: ['Load at 25%. Nominal.'],
      q50: ['Load at 50%. Nominal.'],
      q75: ['Load at 75%. Nearly complete.'],
      skip: ['Startup sequence skipped.'],
      panic: ['Warning: breach detected. Isolating affected systems.', 'Breach in progress. Please remain calm.', 'Containment protocol active.', 'Alert: unauthorised access sequence. Stand by.'],
      open: ['Access sequence complete. Systems exposed.'],
      after: ['Breach resolved. Logging the incident.', 'Systems restored. Incident recorded.'],
      ready: ['Startup complete. All systems ready.', 'Systems online.'],
      flash: ['Breach alert detected. Investigating.'],
      vent: ['Pressure release in progress.'],
      vault: ['Vault open. Cryo-storage accessible.']
    }
  };
  const lines = k => SEQ[mode()][k];
  const byId = id => document.getElementById(id);
  const intro = byId('intro'), vault = byId('vault-tx'), ctxTx = byId('card-tx'), flashEl = byId('breach-flash');
  let roamT, alarmT, panicT, kind = '', breachOn = false, breached = false, afterSeq = false, lastPct = 0, vk = '';

  const rz = document.createElement('style');
  rz.textContent = `
  .helix.helix.helix.roam { z-index: 260; pointer-events: none; left: 0; right: auto; top: 70px; bottom: auto; width: 230px;
    transition: opacity .8s, visibility .8s, translate 4s ease-in-out; }
  .helix.helix.helix.roam.alarm { transition: opacity .8s, visibility .8s, translate .45s linear; animation: helixShake .14s linear infinite; }
  .helix.roam .helix-sub, .helix.roam .helix-status, .helix.roam .helix-read, .helix.roam .helix-seq,
  .helix.roam .helix-wave, .helix.roam .helix-hello, .helix.roam form, .helix.roam .helix-out { display: none !important; }
  .helix.helix.helix.roam .helix-core, .helix.helix.helix.roam .helix-core canvas { width: 120px; height: 120px; }
  .helix.helix.helix.roam .helix-name { font-size: 11px; } .helix.helix.helix.roam .helix-name b { font-size: 17px; }
  .helix.helix.helix.roam .helix-line { min-height: 0; font-size: 12px; }
  .helix.roam .helix-core { animation: helixBob 2.4s ease-in-out infinite; }
  @keyframes helixBob { 50% { translate: 0 -8px; } }
  @keyframes helixShake { 25% { rotate: 2.5deg; } 75% { rotate: -2.5deg; } }`;
  document.head.appendChild(rz);

  /* jump to a random spot beside the centred sequence box */
  function hop() {
    const vw = innerWidth, vh = innerHeight, w = box.offsetWidth || 230, h = box.offsetHeight || 200;
    const half = Math.min(420, vw * .9) / 2 + 12, cx = vw / 2;
    const zones = [[8, cx - half - w], [cx + half, vw - w - 8]].filter(z => z[1] > z[0]);
    const z = zones.length ? zones[Math.random() * zones.length | 0] : [8, Math.max(8, vw - w - 8)];
    const x = z[0] + Math.random() * (z[1] - z[0]);
    const y = -60 + Math.random() * Math.max(0, vh - h - 20);
    box.style.translate = Math.round(x) + 'px ' + Math.round(y) + 'px';
  }
  function beginRoam() {
    if (dismissed || roaming) return;
    roaming = true; lastPct = 0; vk = '';
    kind = document.body.classList.contains('pre') ? 'intro' : 'tx';
    box.classList.add('roam'); show();
    box.style.transition = 'none'; hop(); void box.offsetWidth; box.style.transition = '';
    if (!still) roamT = setInterval(hop, 4500);
    if (kind === 'intro') say(deal(lines('boot')));
  }
  function endRoam() {
    if (!roaming) return;
    roaming = false; clearInterval(roamT); stopAlarm();
    box.classList.remove('roam'); box.style.translate = '';
    show();
    if (kind !== 'tx') { say(deal(lines(breached ? 'after' : 'ready'))); afterSeq = true; }
    breached = false;
  }
  function stopAlarm() { breachOn = false; clearInterval(alarmT); clearInterval(panicT); box.classList.remove('alarm'); }
  function calm() { stopAlarm(); if (roaming && !still) { clearInterval(roamT); roamT = setInterval(hop, 4500); } }
  function startBreach() {
    if (breachOn || dismissed) return;
    breachOn = breached = true;
    if (!roaming) beginRoam();
    if (!roaming) { breachOn = false; return; }
    box.classList.add('alarm');
    HX.setState('error'); alarmT = setInterval(() => HX.setState('error'), 1500);
    if (!still) { clearInterval(roamT); roamT = setInterval(hop, 700); hop(); }
    say(deal(lines('panic')));
    panicT = setInterval(() => say(deal(lines('panic'))), 3200);
    if (!(intro && intro.classList.contains('breach'))) setTimeout(() => { if (breachOn) calm(); }, 4500);
  }
  function sync() {
    const on = document.body.classList.contains('pre') || (ctxTx && ctxTx.classList.contains('on')) || (vault && vault.classList.contains('on'));
    if (on) beginRoam(); else endRoam();
  }

  if (intro) new MutationObserver(() => {
    const br = intro.classList.contains('breach'), op = intro.classList.contains('open');
    if (br && !op) startBreach();
    else if (breachOn) { calm(); if (op) say(deal(lines('open'))); }
  }).observe(intro, { attributes: true, attributeFilter: ['class'] });

  if (flashEl) new MutationObserver(() => {
    if (!flashEl.classList.contains('on') || breachOn || dismissed) return;
    if (roaming) return startBreach();
    HX.setState('error'); quiet = Date.now() + 5000; show(7000); say(deal(lines('flash')));
  }).observe(flashEl, { attributes: true, attributeFilter: ['class'] });

  const pctEl = byId('pct');
  if (pctEl) new MutationObserver(() => {
    const n = parseInt(pctEl.textContent, 10) || 0;
    if (roaming && !breachOn) [[25, 'q25'], [50, 'q50'], [75, 'q75']].forEach(([m, k]) => { if (lastPct < m && n >= m) say(deal(lines(k))); });
    lastPct = n;
  }).observe(pctEl, { childList: true, characterData: true, subtree: true });

  ['skip', 'vskip', 'ctx-skip'].forEach(id => { const el = byId(id); if (el) el.addEventListener('click', () => { if (roaming && !breachOn) say(deal(lines('skip'))); }); });

  if (vault) new MutationObserver(() => {
    sync();
    if (!roaming || !vault.classList.contains('on')) { vk = ''; return; }
    const k = vault.classList.contains('open') ? 'vault' : vault.classList.contains('vent') ? 'vent' : '';
    if (k && k !== vk) { vk = k; say(deal(lines(k))); }
  }).observe(vault, { attributes: true, attributeFilter: ['class'] });
  if (ctxTx) new MutationObserver(sync).observe(ctxTx, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  sync();

  /* ===== Plugin API: everything new goes through HELIX.use() at the end of the file ===== */
  HX.api = {
    box, input, out, say, show, react, deal, quip, argue, wake, mode,
    write, link, get, nums, fmt, calc, GL,
    addQuip(text, which = 'both') {            /* which: 'amber' | 'blue' | 'both' */
      if (which !== 'blue') QUIPS.push(text);
      if (which !== 'amber') MIND_QUIPS.push(text);
    },
    addTopic(re, amber, blue = amber) {        /* chat keyword replies; newest wins */
      TOPICS.unshift([re, amber]); MIND_TOPICS.unshift([re, blue]);
    },
    addNonsense(text, which = 'both') {
      if (which !== 'blue') NONSENSE.push(text);
      if (which !== 'amber') MIND_NONSENSE.push(text);
    },
    addCommand(name, helpLine, fn) {           /* lab-mode command: fn(argString) */
      TOOLS[name] = fn; HELP.lines.push(helpLine);
    },
    addClick(selector, list) {                 /* react when an element is clicked */
      document.querySelectorAll(selector).forEach(el => el.addEventListener('click', () => react(selector, list)));
    },
    addArgument(script) { ARGUMENTS.push(script); },   /* [[0|1, 'line'], ...] 0 = amber, 1 = blue */
    addStyle(cssText) { const s = document.createElement('style'); s.textContent = cssText; document.head.appendChild(s); },
    onFrame(fn) { if (GL.ok) GL.hooks.push(fn); }      /* fn(t, mode, dt, act, ph) */
  };
  HX.use = (name, fn) => { try { fn(HX.api, HX); } catch (e) { console.warn('HELIX plugin "' + name + '" failed:', e); } };

  /* start once the intro has finished */
  function start() {
    hello.textContent = greeting();
    if (dismissed) return;
    show();
    if (isLab()) return introduce();
    if (afterSeq) { afterSeq = false; return; }
    say(owner ? 'All systems nominal. Mostly.' : hail());
  }
  if (!document.body.classList.contains('pre')) start();
  else new MutationObserver((m, o) => {
    if (!document.body.classList.contains('pre')) { o.disconnect(); start(); }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();

/* ===== HELIX batch 2: states, beams, HUD rings, readouts, richer brain and DNA ===== */
(function () {
  const HX = window.HELIX, GL = HX && HX.GL;
  if (!GL || !GL.ok || !GL.refs) return;
  const { R, S, T, COL, pm, disc, lamp, coreM, metal, eng, brain, dna, plat, rings, scan, pg, sph, rung, mol } = GL.refs;
  const box = HX.box, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const add = T.AdditiveBlending, RED = new T.Color(0xff3b3b);
  const cur = new T.Color(COL.amber), tc = new T.Color();
  const lv = { think: 0, resp: 0, err: 0 };
  const glowMats = [];                       /* my additive materials; they follow the identity colour */
  const lineMat = op => { const m = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: op, blending: add, depthWrite: false }); glowMats.push(m); return m; };
  const flat = a => new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(a, 3));

  /* state changes must repaint even when motion is reduced */
  const origSet = HX.setState;
  HX.setState = function (s) { origSet.call(this, s); if (this.wake) this.wake(); };
  box.dataset.state = HX.state;

  /* ---------- light beams (reference: amber column, blue cone, jade glow) ---------- */
  const beams = [];
  function beam(geo, y, parent, amp) {
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: add, side: T.DoubleSide,
      uniforms: { uColor: { value: new T.Color(0xffffff) }, uAmp: { value: 1 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform vec3 uColor; uniform float uAmp, uTime; void main(){ float fade = pow(1.0 - vUv.y, 1.6); float band = 0.75 + 0.25 * sin(vUv.y * 40.0 - uTime * 3.0); gl_FragColor = vec4(uColor, fade * band * 0.45 * uAmp); }'
    });
    const mesh = new T.Mesh(geo, m); mesh.position.y = y; parent.add(mesh); beams.push([m, amp]);
  }
  beam(new T.CylinderGeometry(.022, .022, 3.9, 8, 1, true), .15, eng, 2.2);
  beam(new T.ConeGeometry(.95, .9, 40, 1, true), -1.25, brain, 1);
  beam(new T.CylinderGeometry(.55, .9, .9, 32, 1, true), -1.25, dna, 1);

  /* ---------- independent 3D HUD rings, tick rings, scan ring, ripples ---------- */
  const dash = [[2.15, .28, .12, 1.4, .45, .35], [2.45, -.4, -.2, 2.2, .5, -.25], [1.95, .95, .5, .9, .35, .5]].map(([r, tx, tz, d, gp, sp]) => {
    const pts = [];
    for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; pts.push(new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
    const line = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({ color: 0xffffff, dashSize: d, gapSize: gp, transparent: true, opacity: .85, blending: add, depthWrite: false }));
    line.computeLineDistances(); glowMats.push(line.material);
    const g = new T.Group(); g.rotation.set(tx, 0, tz); g.add(line); S.add(g);
    return [g, sp];
  });

  function tickRing(r, len, n, op) {
    const v = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = i % 5 ? len : len * 1.8;
      v.push(c * r, 0, s * r, c * (r + l), 0, s * (r + l));
    }
    return new T.LineSegments(flat(v), lineMat(op));
  }
  const platTicks = tickRing(1.75, .07, 96, .5); plat.add(platTicks);
  
  /* ---------- ENGINEERED: segmented gunmetal bands, orange core, halo (reference look) ---------- */
  function makeEnv() {                       /* small studio so the metal has something to reflect */
    if (!R || !T.PMREMGenerator) return null;
    try {
      const sc = new T.Scene(); sc.background = new T.Color(0x06080c);
      const panel = (w, h, hex, k, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(hex).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
      panel(6, 2, 0xffc070, 5, 5, 2, 3); panel(4, 4, 0xff9a30, 4, -5, 0, 2); panel(8, 1.2, 0xffd9a0, 1.6, 0, 5, -2); panel(5, 2, 0x8a5a30, .8, 0, -3, 5); panel(3, 3, 0xffc888, 1.5, 3, -1, -5);
      const gen = new T.PMREMGenerator(R), tex = gen.fromScene(sc, .02).texture; gen.dispose(); return tex;
    } catch (e) { return null; }
  }
  const env = makeEnv();
  const steel = new T.MeshStandardMaterial({ color: 0x45423f, metalness: .95, roughness: .38, envMap: env, envMapIntensity: 1.1, emissive: 0xffa02e, emissiveIntensity: .05 });
  const edgeMat = new T.LineBasicMaterial({ color: 0xffb02e, transparent: true, opacity: .95, blending: add, depthWrite: false }); glowMats.push(edgeMat);
  const stripMat = new T.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: .95, blending: add, side: T.DoubleSide, depthWrite: false }); glowMats.push(stripMat);
  rings.forEach(m => { m.visible = false; });
  const gyro = new T.Group(); eng.add(gyro);
  /* solid, bevelled band segment: an annular sector extruded along Y */
  function sector(r, thick, a0, len, h) {
    const sh = new T.Shape(); sh.absarc(0, 0, r, a0, a0 + len, false); sh.absarc(0, 0, r - thick, a0 + len, a0, true); sh.closePath();
    const geo = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 1, curveSegments: Math.max(2, Math.ceil(len * 7)) });
    geo.translate(0, 0, -h / 2); geo.rotateX(Math.PI / 2); return geo;
  }
  const bands = [
    [1.55, .46, .9, .2, .35, [[0, 1.7], [1.9, 1.5], [3.6, 1.2], [5.0, 1.1]]],
    [1.25, .36, -.5, .9, -.5, [[0, 2.2], [2.4, 1.8], [4.4, 1.7]]],
    [.98, .5, 1.2, -.4, .6, [[0, 1.4], [1.6, 1.6], [3.4, 1.4], [5.0, 1.1]]],
    [1.8, .16, .2, -.7, .25, [[0, 2.9], [3.1, 3.0]]]
  ].map(([r, h, tx, tz, sp, segs]) => {
    const tilt = new T.Group(), spin = new T.Group(); tilt.add(spin); gyro.add(tilt);
    const thick = Math.min(.1, .05 + h * .12);
    segs.forEach(([a0, len]) => {
      const geo = sector(r, thick, a0 + .02, len - .04, h);
      spin.add(new T.Mesh(geo, steel), new T.LineSegments(new T.EdgesGeometry(geo, 25), edgeMat));
      const strip = new T.Mesh(sector(r + .012, .014, a0 + .1, len - .2, .034), stripMat); strip.position.y = h * .24; spin.add(strip);
      const am = a0 + len / 2, win = new T.Mesh(new T.BoxGeometry(.2, h * .3, .02), stripMat);   /* lit window */
      win.position.set(Math.cos(am) * (r + .014), -h * .12, Math.sin(am) * (r + .014)); win.rotation.y = Math.PI / 2 - am; spin.add(win);
    });
    return { tilt, spin, tx, tz, sp };
  });
  coreM.color.set(0xff6a10); coreM.emissive.set(0xff5200);
  const shell = new T.Mesh(new T.SphereGeometry(.52, 24, 16), new T.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: .16, blending: add, depthWrite: false })); glowMats.push(shell.material);
  const lattice = new T.Mesh(new T.SphereGeometry(.5, 12, 8), new T.MeshBasicMaterial({ color: 0xffb02e, wireframe: true, transparent: true, opacity: .3, blending: add, depthWrite: false })); glowMats.push(lattice.material);
  eng.add(shell, lattice);
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g2 = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g2.addColorStop(0, 'rgba(255,255,255,1)'); g2.addColorStop(.25, 'rgba(255,255,255,.5)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g2; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const halo = (parent, size, op, y) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: op, blending: add, depthWrite: false })); sp.scale.setScalar(size); sp.position.y = y || 0; parent.add(sp); glowMats.push(sp.material); return sp; };
  halo(eng, 2.6, .6); halo(eng, 2.4, .55, -1.62); halo(brain, 3.4, .3); halo(dna, 2.6, .28);
  const baseDisc = new T.Mesh(new T.CylinderGeometry(1.8, 1.95, .12, 64), new T.MeshStandardMaterial({ color: 0x14171d, metalness: .9, roughness: .5, envMap: env, envMapIntensity: .5 }));
  baseDisc.position.y = -.09; plat.add(baseDisc);


  const ringMat = op => { const m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: op, blending: add, side: T.DoubleSide, depthWrite: false }); glowMats.push(m); return m; };
  const sweep = new T.Mesh(new T.RingGeometry(1.15, 1.2, 64), ringMat(0)); sweep.rotation.x = -Math.PI / 2; sweep.visible = false; S.add(sweep);
  const ripples = [0, 1, 2].map(() => { const m = new T.Mesh(new T.RingGeometry(.97, 1, 64), ringMat(0)); m.rotation.x = -Math.PI / 2; m.visible = false; plat.add(m); return m; });


  /* flare streaks, drifting sparks, mechanical platform rim */
  const flareTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    [[1, .05], [.05, 1]].forEach(([sx, sy]) => { x.save(); x.translate(128, 128); x.scale(sx, sy); const g3 = x.createRadialGradient(0, 0, 0, 0, 0, 128);
      g3.addColorStop(0, 'rgba(255,255,255,.95)'); g3.addColorStop(.4, 'rgba(255,255,255,.25)'); g3.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g3; x.fillRect(-128, -128, 256, 256); x.restore(); });
    return new T.CanvasTexture(c); })();
  const flare = new T.Sprite(new T.SpriteMaterial({ map: flareTex, color: 0xffffff, transparent: true, opacity: .8, blending: add, depthWrite: false })); flare.scale.setScalar(4.2); eng.add(flare); glowMats.push(flare.material);
  const spark = new T.Points(flat(new Float32Array(90 * 3)), new T.PointsMaterial({ size: .05, color: 0xffffff, transparent: true, blending: add, depthWrite: false })); glowMats.push(spark.material);
  spark.frustumCulled = false; eng.add(spark);
  const sparkSeed = Array.from({ length: 90 }, () => [Math.random() * 6.28, .5 + Math.random() * 1.7, Math.random() * 3 - 1.5, .1 + Math.random() * .5]);
  const rimBlocks = new T.InstancedMesh(new T.BoxGeometry(.17, .1, .09), new T.MeshStandardMaterial({ color: 0x20242c, metalness: .9, roughness: .45, envMap: env, envMapIntensity: .8 }), 40);
  const RM = new T.Object3D();
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; RM.position.set(Math.cos(a) * 1.95, -.08, Math.sin(a) * 1.95); RM.rotation.y = -a + Math.PI / 2; RM.updateMatrix(); rimBlocks.setMatrixAt(i, RM.matrix); }
  rimBlocks.frustumCulled = false; plat.add(rimBlocks);
  const rimLine = new T.Mesh(new T.TorusGeometry(1.8, .012, 6, 96), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, blending: add })); rimLine.rotation.x = Math.PI / 2; rimLine.position.y = -.03; plat.add(rimLine); glowMats.push(rimLine.material);

  /* ---------- NEURAL: fissure, cerebellum, brainstem ---------- */
  const bm = brain.children;
  const fis = [];
  for (let i = 0; i <= 60; i++) { const z = -1.1 + 2.2 * i / 60; fis.push(new T.Vector3(0, .72 * Math.sqrt(Math.max(0, 1 - (z / 1.2) ** 2)) + .02, z)); }
  const fissure = new T.Line(new T.BufferGeometry().setFromPoints(fis), new T.LineBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: .6, blending: add, depthWrite: false }));
  brain.add(fissure);
  const cg = new T.IcosahedronGeometry(1, 3), cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), l = Math.hypot(x, y, z), r = 1 + .07 * Math.sin(y / l * 16);
    cp.setXYZ(i, x / l * r * .55, y / l * r * .32, z / l * r * .45);
  }
  cg.computeVertexNormals();
  const cere = new T.Group(); cere.position.set(0, -.52, -.82);
  cere.add(new T.Mesh(cg, bm[0].material), new T.Mesh(cg, bm[1].material));
  const stem = new T.Mesh(new T.CylinderGeometry(.11, .08, .5, 12), bm[0].material); stem.position.set(0, -.82, -.45); stem.rotation.x = .35;
  brain.add(cere, stem);

  /* ---------- PROFESSIONAL: translucent backbone strands + molecule diagrams ---------- */
  const NB = 90, N = 26;
  const beads = new T.InstancedMesh(new T.SphereGeometry(.045, 8, 6), new T.MeshStandardMaterial({ color: 0x42d6a4, emissive: 0x42d6a4, emissiveIntensity: .9, transparent: true, opacity: .55 }), NB * 2);
  dna.add(beads); sph.frustumCulled = rung.frustumCulled = beads.frustumCulled = false;
  const M = new T.Object3D();
  function strands(ph, desync) {            /* same helix maths as the base pairs, so beads sit on the rungs */
    for (let i = 0; i < NB; i++) {
      const s = i / (NB - 1) * (N - 1), a = s * .55 + .25 * Math.sin(ph * 1.5 + s * .4), r = .5 + .06 * Math.sin(ph + s * .3), y = (s / (N - 1) - .5) * 3;
      M.position.set(Math.cos(a) * r, y, Math.sin(a) * r); M.updateMatrix(); beads.setMatrixAt(i * 2, M.matrix);
      const b = a + Math.PI + desync;
      M.position.set(Math.cos(b) * r, y, Math.sin(b) * r); M.updateMatrix(); beads.setMatrixAt(i * 2 + 1, M.matrix);
    }
    beads.instanceMatrix.needsUpdate = true;
  }
  const mols = [[1.25, .9, .2], [-1.3, .2, .5], [1.1, -.7, -.5]].map(([x, y, z], n) => {
    const v = [], at = [];
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, b = (i + 1) * Math.PI / 3, p = [Math.cos(a) * .16, 0, Math.sin(a) * .16], q = [Math.cos(b) * .16, 0, Math.sin(b) * .16];
      v.push(...p, ...q); at.push(...p);
    }
    v.push(.16, 0, 0, .32, 0, 0, .32, 0, 0, .5, .12, .08); at.push(.32, 0, 0, .5, .12, .08);
    const pm2 = new T.PointsMaterial({ size: .07, color: 0xffffff, transparent: true, blending: add, depthWrite: false }); glowMats.push(pm2);
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(n, n * 2, 0);
    g.add(new T.LineSegments(flat(v), lineMat(.7)), new T.Points(flat(at), pm2)); dna.add(g);
    return g;
  });

  /* ---------- HTML readouts, status text, waveform shapes ---------- */
  const READ = {
    amber: [['CORE TEMP', 1840, 40, ' K', 0], ['ROTOR RPM', 7200, 300, '', 0], ['TORQUE', 94.2, 2, ' %', 1]],
    blue: [['SYNAPSES', 86.2, .4, ' B', 1], ['FIRING', 12.4, 1.2, ' Hz', 1], ['ENTROPY', .62, .06, '', 2]],
    lab: [['GC CONTENT', 52.4, .6, ' %', 1], ['SEQ RATE', 1.2, .1, ' kb/s', 2], ['FIDELITY', 99.98, .01, ' %', 2]]
  };
  const LBL = {
    amber: { idle: 'ONLINE', thinking: 'COMPUTING...', responding: 'TRANSMITTING', error: 'FAULT' },
    blue: { idle: 'DREAMING...', thinking: 'THINKING...', responding: 'SPEAKING', error: 'SYNAPTIC FAULT' },
    lab: { idle: 'READY', thinking: 'ANALYSING...', responding: 'REPORTING', error: 'ERROR' }
  };
  const SHAPE = {
    amber: i => 4 + 22 * Math.exp(-i / 9) * (.55 + .45 * Math.abs(Math.sin(i * 2.1))),
    blue: i => 4 + 20 * Math.abs(Math.sin(i * .9)) * Math.exp(-(((i - 14) / 9) ** 2)),
    lab: i => 4 + 22 * (i / 33) * (.6 + .4 * Math.abs(Math.sin(i * 1.7)))
  };
  const css = document.createElement('style');
  css.textContent = `
  .helix .helix-read { order: 4; width: 100%; max-width: 250px; margin: 6px 0 2px; padding: 4px 2px; font: 10px/1.7 ui-monospace, Consolas, monospace; letter-spacing: .12em;
    color: hsl(var(--h),40%,65%); border-top: 1px solid hsla(var(--h),95%,60%,.35); border-bottom: 1px solid hsla(var(--h),95%,60%,.35); }
  .helix-read div { display: flex; justify-content: space-between; } .helix-read b { font-weight: 400; color: hsl(var(--h),95%,75%); }
  .helix.helix[data-state="error"] { --h: 2; }
  .helix.helix[data-state="error"] .helix-wave i { animation-duration: .25s; }
  .helix.helix[data-state="thinking"] .helix-wave i { animation-duration: .45s; }
  @media (max-width: 640px) { .helix .helix-read { display: none; } }
  @media (prefers-reduced-motion: reduce) { .helix-wave i { animation: none !important; } }`;
  document.head.appendChild(css);
  const read = document.createElement('div'); read.className = 'helix-read';
  box.querySelector('.helix-status').after(read);
  const bars = box.querySelectorAll('.helix-wave i');
  let lastMode = '', rows = [], nextRead = 0;

  /* ---------- per-frame hook, called by the one shared renderer ---------- */
  const base = new Map();
  const paint = (c, e) => { if (!base.has(c)) base.set(c, c.clone()); c.copy(base.get(c)).lerp(RED, e); };

  GL.hooks.push((t, mode, dt, act, ph) => {
    const k = still ? 1 : Math.min(1, dt * 6), s = HX.state, talk = HX.talking();
    lv.think += ((s === 'thinking' ? 1 : 0) - lv.think) * k;
    lv.err += ((s === 'error' ? 1 : 0) - lv.err) * k;
    lv.resp += ((s !== 'thinking' && s !== 'error' && talk ? 1 : 0) - lv.resp) * k;
    const { think, resp, err } = lv, busy = Math.max(think, resp), flash = err * (.5 + .5 * Math.sin(t * 30));

    /* colour: identity colour, shifted to red on error */
    cur.lerp(tc.copy(COL[mode]).lerp(RED, err), still ? 1 : .12);
    glowMats.forEach(m => m.color.copy(cur));
    beams.forEach(([m, amp]) => { m.uniforms.uColor.value.copy(cur); m.uniforms.uTime.value = t; m.uniforms.uAmp.value = amp * (.8 + .5 * busy + .3 * Math.sin(t * 14) * resp + flash * .6); });
    pm.color.lerp(RED, err); disc.material.color.lerp(RED, err); lamp.color.lerp(RED, err);
    [coreM.emissive, coreM.color, metal.emissive, bm[0].material.emissive, bm[1].material.color, bm[2].material.color, bm[3].material.color,
      beads.material.color, beads.material.emissive, sph.material.color, sph.material.emissive, rung.material.color, mol.material.color].forEach(c => paint(c, err));
    lamp.intensity += think * 1.5 + resp * .8 + flash * 3;

    /* ENGINEERED: rings race when thinking, stutter on error, scanners swell while responding */
    coreM.emissiveIntensity = .75 + act * .4 + think * 1.2 + flash * 2;
    bands.forEach((b, i) => {
      b.spin.rotation.y += dt * b.sp * (1 + think * 2.5);
      b.tilt.rotation.x = b.tx + Math.sin(ph * .35 + i * 1.7) * .22 + Math.sin(t * 40 + i) * .05 * err;
      b.tilt.rotation.z = b.tz + Math.cos(ph * .28 + i) * .2;
    });
    scan.forEach((m, i) => m.scale.setScalar(1 + resp * (.8 + .5 * Math.sin(t * 12 + i * 2))));
    const sparkPos = spark.geometry.attributes.position;
    sparkSeed.forEach(([a, r, y, v], i) => sparkPos.setXYZ(i, Math.cos(a + ph * v) * r, y + Math.sin(ph * v * 2 + a) * .2, Math.sin(a + ph * v) * r));
    sparkPos.needsUpdate = true; flare.material.opacity = .65 + .15 * Math.sin(ph * 3) + busy * .25 + flash * .3;
    /* NEURAL: brighter tissue, more pulses, strobing wire on error */
    brain.rotation.y += dt * think * .9;
    bm[0].material.opacity = .4 + .2 * busy;
    bm[1].material.opacity = .18 + .17 * busy + (err && Math.sin(t * 35) > 0 ? .45 * err : 0);
    bm[2].material.opacity = .35 + .3 * busy;
    if (think > .4) pg.setDrawRange(0, 16);

    /* PROFESSIONAL: faster spin, brighter strands, strands drift out of phase on error */
    dna.rotation.y += dt * think;
    sph.material.emissiveIntensity = .8 + busy * 1.1; beads.material.emissiveIntensity = .9 + busy * 1.2; mol.material.size = .07 + busy * .04;
    strands(ph, err * Math.sin(t * 18) * .7);
    mols.forEach((g, i) => { g.rotation.y += dt * (.4 + i * .1); g.rotation.x += dt * .15; });

    [eng, brain, dna].forEach(g => { g.position.x = Math.sin(t * 55) * .03 * err; });

    /* shared HUD */
    dash.forEach(([g, sp]) => { g.rotation.y += dt * sp * (1 + think * 2); });
    platTicks.rotation.y += dt * .15;
    sweep.visible = think > .02; sweep.position.y = Math.sin(t * 2.4) * 1.4; sweep.material.opacity = think * .8;
    ripples.forEach((m, i) => {
      const u = (t * .9 + i / 3) % 1;
      m.visible = resp > .02; m.scale.setScalar(1 + u * 1.8); m.material.opacity = (1 - u) * resp * .7;
    });

    /* readouts, status and waveform */
    const state = s === 'idle' && talk ? 'responding' : s;
    const sp = box.querySelector('.helix-status span'), txt = '● ' + LBL[mode][state];
    if (sp && sp.textContent !== txt) sp.textContent = txt;
    if (mode !== lastMode) {
      lastMode = mode;
      read.innerHTML = READ[mode].map(r => `<div><span>${r[0]}</span><b></b></div>`).join('');
      rows = [...read.querySelectorAll('b')];
      bars.forEach((b, i) => { b.style.height = SHAPE[mode](i).toFixed(1) + 'px'; });
      nextRead = 0;
    }
    if (t >= nextRead) {
      nextRead = t + .2;
      READ[mode].forEach(([, v, sd, unit, dp], i) => {
        const wob = Math.sin(t * (1.3 + i * .7) + i) * .5 + (Math.random() - .5) * .5 * (1 + busy * 2);
        rows[i].textContent = (v + sd * wob * (1 + busy)).toFixed(dp) + unit;
      });
    }
  });
})();

/* ===== PLUGINS: paste new features below this line ===== */

HELIX.use('example-tools', (H) => {
  H.addCommand('ph', 'ph 7.4            (pH to [H+] mol/L)', a => {
    const [ph] = H.nums(a, 1);
    H.write(`[H+] = ${H.fmt(10 ** -ph)} mol/L`);
  });
  H.addQuip('I have seen your lab notebook. We do not speak of it.', 'amber');
  H.addTopic(/plasmid|cloning/i, ['Insert goes in the vector. Hope goes in the incubator.']);
  H.addClick('#fluoro-btn', ['Glow, little protein, glow.']);
});

HELIX.use('sequence-cores', (H, HX) => {
  /* HELIX stays parked during intro/vault/card sequences, cycles orange -> blue -> green, and each core
     emerges from a seed (inside out) or converges from separate blocks. Breach reactions still work.
     Change live from the console: HELIX.seqCfg.style = 'converge'  (or 'seed') */
  const CFG = HX.seqCfg = { style: 'seed', interval: 3500, emerge: 1.6 };
  const ORDER = ['amber', 'blue', 'lab'], box = H.box, GL = H.GL;

  /* no hopping around: cancel the roam movement and bobbing, park at the left edge (shake on breach stays) */
  H.addStyle(`
  .helix.helix.helix.roam { translate: none !important; left: 12px; transition: opacity .8s, visibility .8s !important; }
  .helix.roam .helix-core { animation: none !important; }`);

  /* a second copy of this script shows up as merged or duplicate HELIX boxes: keep only this one */
  const dedupe = () => {
    if (window.HELIX !== HX) return;                      /* a newer copy took over; this one is stale */
    const extra = [...document.querySelectorAll('.helix')].filter(el => el !== box);
    if (extra.length) { console.warn('HELIX: removed ' + extra.length + ' duplicate box(es). Include the script only once.'); extra.forEach(el => el.remove()); }
  };
  dedupe(); setTimeout(dedupe, 1500);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   /* parked only, no cycling */

  let active = false, saved = 'amber', idx = 0, timer = 0, fx = null;

  if (GL.ok) try {
    const { T, S, COL, eng, brain, dna } = GL.refs;
    const groups = { amber: eng, blue: brain, lab: dna };
    const gyro = eng.children.find(c => c.isGroup);
    const lists = { amber: gyro ? gyro.children : [], blue: brain.children, lab: dna.children };
    const base = new Map();
    Object.values(lists).forEach(l => l.forEach(o => base.set(o, o.position.clone())));

    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const seed = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false }));
    seed.visible = false; S.add(seed);

    let off = [], t0 = 0, lastMode = null, dead = false;
    fx = {
      restart() { lastMode = null; },
      settle() { Object.values(lists).forEach(l => l.forEach(o => o.position.copy(base.get(o)))); seed.visible = false; lastMode = null; }
    };
    GL.hooks.push((t, mode) => {
      if (!active || dead) return;
      try {
      const now = performance.now() / 1000;
      if (mode !== lastMode) {
        lastMode = mode; t0 = now;
        off = lists[mode].map(() => {
          const a = Math.random() * 6.283, b = Math.random() * 2 - 1, s = Math.sqrt(1 - b * b), len = 2.2 + Math.random() * 1.4;
          return new T.Vector3(Math.cos(a) * s * len, b * len, Math.sin(a) * s * len);
        });
      }
      const p = Math.min(1, (now - t0) / CFG.emerge), e = 1 - (1 - p) ** 3, conv = CFG.style === 'converge', g = groups[mode];
      g.visible = true;
      g.scale.setScalar(conv ? 1 : Math.max(.001, e));            /* seed: grow from the centre; converge: full size, blocks fly in */
      lists[mode].forEach((o, i) => o.position.copy(base.get(o)).addScaledVector(off[i], conv ? 1 - e : 0));
      const k = Math.sin(Math.PI * p);
      seed.visible = !conv && p < 1;
      seed.scale.setScalar(.3 + 2.2 * k); seed.material.opacity = k; seed.material.color.copy(COL[mode]);
      } catch (e) {                                   /* never let this stop the render loop */
        dead = true; fx.settle(); console.warn('HELIX sequence effect crashed and was switched off:', e);
      }
    });
  } catch (e) { console.warn('HELIX sequence effects disabled:', e); fx = null; }

  function applyMode(m) {
    box.classList.toggle('blue', m === 'blue'); box.classList.toggle('lab', m === 'lab');
    H.wake();
  }
  function begin() {
    saved = H.mode(); idx = ORDER.indexOf(saved); active = true;
    if (fx) fx.restart();
    clearInterval(timer);
    timer = setInterval(() => {
      if (!active || box.classList.contains('alarm')) return;     /* hold the current core during a breach */
      idx = (idx + 1) % ORDER.length; applyMode(ORDER[idx]);
    }, CFG.interval);
  }
  function end() {
    active = false; clearInterval(timer);
    applyMode(saved);
    if (fx) fx.settle();
  }

  let was = box.classList.contains('roam');
  new MutationObserver(() => {
    const now = box.classList.contains('roam');
    if (now === was) return;
    was = now; now ? begin() : end();
  }).observe(box, { attributes: true, attributeFilter: ['class'] });
  if (was) begin();
});
