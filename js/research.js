(function () {
  'use strict';

  const container = document.getElementById('publications');
  const summaryEl = document.getElementById('summary');
  const filtersEl = document.getElementById('filters');

  /* =======================================================
     Settings you may want to edit
     ======================================================= */

  // Your name as it appears in author lists. Matches are shown in bold.
  const ME_PATTERN = /(Mohammed\s+Aziz\s+Hossain|Mohammed\s+A\.?\s*Hossain|M\.?\s*Aziz\s+Hossain|M\.?\s*A\.?\s*Hossain|Aziz\s+Hossain|Hossain,?\s+M(?:ohammed)?\.?\s*A(?:ziz)?\.?)/gi;

  // Filter chips stay hidden until you have at least this many papers.
  const MIN_PAPERS_FOR_FILTERS = 6;

  // Research areas. Use these keys in the optional "topic" field in publications.json.
  const TOPICS = {
    crispr:    'CRISPR / Base Editing',
    zebrafish: 'Zebrafish Bio-Imaging',
    phage:     'Phage & AMR',
    protein:   'Protein & Structure',
    general:   'Other'
  };

  /* =======================================================
     Small helpers
     ======================================================= */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  // Allows http(s) links and relative paths. Blocks javascript:, data: and similar.
  // A bare DOI such as "10.1234/abcd" is turned into a doi.org link.
  function safeUrl(u) {
    const s = String(u == null ? '' : u).trim();
    if (!s) return '';
    if (/^10\.\d{4,9}\//.test(s)) return 'https://doi.org/' + s;
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
    return s;
  }

  // Keeps only simple inline formatting (i, em, b, strong, sub, sup) from the JSON.
  function sanitizeInline(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const root = doc.body;
    root.querySelectorAll('*').forEach(el => {
      if (!/^(I|EM|B|STRONG|SUB|SUP)$/i.test(el.tagName)) {
        el.replaceWith(doc.createTextNode(el.textContent));
      } else {
        Array.from(el.attributes).forEach(a => el.removeAttribute(a.name));
      }
    });
    return root.innerHTML;
  }

  function plainText(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    return doc.body.textContent.replace(/\s+/g, ' ').trim();
  }

  function highlightMe(authorsHtml) {
    return authorsHtml.replace(ME_PATTERN, '<mark class="me">$1</mark>');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy') ? resolve() : reject();
      } catch (e) {
        reject(e);
      }
      document.body.removeChild(ta);
    });
  }

  /* =======================================================
     Topics and illustrations
     ======================================================= */

  // Used only when a paper has no "topic" in publications.json.
  // Patterns match the start of whole words, so "general" no longer matches "gene".
  function guessTopic(title, journal) {
    const t = (title + ' ' + journal).toLowerCase();
    if (/\b(crispr|cas9|cas12|cas13|base[- ]edit|prime[- ]edit|genome[- ]edit|gene[- ]edit)/.test(t)) return 'crispr';
    if (/\b(zebrafish|danio|embryo|gfp|mcherry|fluoresc|imaging|microscop|fish\b)/.test(t)) return 'zebrafish';
    if (/\b(phage|bacteri|microb|antibiotic|antimicrobial|amr\b|resistan|infect|virus|viral|pathogen|genom|sequenc|acinetobacter|klebsiella|pseudomonas|escherichia|staphylococc|salmonella|enterobacter)/.test(t)) return 'phage';
    if (/\b(protein|proteom|enzym|molecular docking|protein folding|crystal structure)/.test(t)) return 'protein';
    return 'general';
  }

  function topicOf(p) {
    const given = String(p.topic || '').toLowerCase().trim();
    return TOPICS[given] ? given : guessTopic(String(p.title || ''), String(p.journal || ''));
  }

  const VISUALS = {
    crispr: `<svg viewBox="0 0 180 130">
        <line x1="15" y1="45" x2="165" y2="45" stroke="#4cc9ff" stroke-width="2.5"/>
        <line x1="15" y1="85" x2="165" y2="85" stroke="#7f8cff" stroke-width="2.5"/>
        <rect x="48" y="30" width="76" height="70" rx="10" fill="rgba(76,201,255,.12)" stroke="#4cc9ff" stroke-dasharray="4 3"/>
        <rect x="106" y="40" width="14" height="50" fill="rgba(57,255,136,.22)" stroke="#39ff88"/>
        <line x1="94" y1="25" x2="94" y2="105" stroke="#ff4d6d" stroke-width="2" stroke-dasharray="3 3"/>
        <text x="86" y="20" fill="#e6f0ff" font-family="monospace" font-size="9" text-anchor="middle">LOCUS</text>
      </svg>`,
    zebrafish: `<svg viewBox="0 0 180 130">
        <rect x="8" y="8" width="164" height="114" fill="#020604" stroke="rgba(57,255,136,.25)"/>
        <ellipse cx="78" cy="54" rx="34" ry="13" fill="rgba(57,255,136,.28)" stroke="#39ff88" stroke-width="2"/>
        <polygon points="44,54 25,40 31,54 25,68" fill="rgba(57,255,136,.35)" stroke="#39ff88"/>
        <circle cx="99" cy="51" r="3" fill="#fff"/>
        <ellipse cx="114" cy="88" rx="26" ry="10" fill="rgba(255,77,109,.28)" stroke="#ff4d6d" stroke-width="2"/>
        <circle cx="98" cy="86" r="2.2" fill="#fff"/>
      </svg>`,
    phage: `<svg viewBox="0 0 180 130">
        <circle cx="90" cy="65" r="48" fill="#06111c" stroke="rgba(120,170,230,.35)" stroke-width="2"/>
        <circle cx="72" cy="62" r="20" fill="rgba(76,201,255,.06)" stroke="#4cc9ff" stroke-dasharray="3 3"/>
        <circle cx="72" cy="62" r="5" fill="#e6f0ff"/>
        <circle cx="114" cy="52" r="4.5" fill="#5ee6a8"/>
        <circle cx="120" cy="76" r="5" fill="#5ee6a8"/>
        <polygon points="116,22 124,27 124,35 116,40 108,35 108,27" fill="rgba(255,77,109,.3)" stroke="#ff4d6d"/>
        <line x1="116" y1="40" x2="116" y2="50" stroke="#ff4d6d" stroke-width="2"/>
      </svg>`,
    protein: `<svg viewBox="0 0 180 130">
        <path d="M25 85 Q50 25 75 65 T125 65 T155 45" fill="none" stroke="#4cc9ff" stroke-width="5" stroke-linecap="round"/>
        <path d="M35 95 Q65 45 95 85 T145 55" fill="none" stroke="#39ff88" stroke-width="3" stroke-linecap="round" opacity=".7"/>
        <circle cx="75" cy="65" r="5" fill="#ffc46b"/>
        <circle cx="125" cy="65" r="5" fill="#ff4d6d"/>
      </svg>`,
    general: `<svg viewBox="0 0 180 130">
      <g stroke="rgba(76,201,255,.35)" stroke-width="1.5">
        <line x1="35" y1="40" x2="85" y2="35"/><line x1="85" y1="35" x2="135" y2="55"/>
        <line x1="85" y1="35" x2="65" y2="90"/><line x1="65" y1="90" x2="125" y2="95"/>
        <line x1="135" y1="55" x2="125" y2="95"/>
      </g>
      <circle cx="35" cy="40" r="6" fill="#4cc9ff"/><circle cx="85" cy="35" r="8" fill="#39ff88"/>
      <circle cx="135" cy="55" r="6" fill="#7f8cff"/><circle cx="65" cy="90" r="7" fill="#ffc46b"/>
      <circle cx="125" cy="95" r="6" fill="#ff4d6d"/>
    </svg>`
  };

  /* =======================================================
     Data loading
     ======================================================= */

  async function fetchPubs() {
    const urls = ['publications.json', 'https://mazizhossain.github.io/publications.json'];
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (res.ok) return await res.json();
      } catch (e) {}
    }
    throw new Error('Fetch failed');
  }

  /* =======================================================
     Rendering
     ======================================================= */

  let allCards = [];     // { el, topic, featured }
  let activeFilter = 'all';
  let baseSummary = '';

  function buildCard(p, topic) {
    const title = sanitizeInline(p.title);
    const authors = highlightMe(sanitizeInline(p.authors));
    const doiUrl = safeUrl(p.doi);
    const imgUrl = safeUrl(p.image);

    const visual = imgUrl
      ? `<img src="${esc(imgUrl)}" alt="" loading="lazy">`
      : VISUALS[topic];

    const titleHtml = doiUrl
      ? `<a href="${esc(doiUrl)}" target="_blank" rel="noopener noreferrer">${title}</a>`
      : title;

    const type = p.type ? `<span class="badge">${esc(p.type)}</span>` : '';
    const where = esc(p.journal) + (p.year ? ' &middot; ' + esc(p.year) : '');

    const card = document.createElement('article');
    card.className = 'pub';
    card.innerHTML = `
      <div class="vis" aria-hidden="true">${visual}</div>
      <div>
        <div class="meta"><span>${where}</span>${type}</div>
        <h2>${titleHtml}</h2>
        <div class="authors">${authors}</div>
        <div class="links">
          ${doiUrl ? `<a class="btn" href="${esc(doiUrl)}" target="_blank" rel="noopener noreferrer">Open DOI &#8599;</a>` : ''}
          <button class="btn" type="button" data-copy>Copy citation</button>
        </div>
      </div>
    `;

    // If a figure fails to load, fall back to the drawn illustration
    const img = card.querySelector('.vis img');
    if (img) {
      img.addEventListener('error', () => {
        card.querySelector('.vis').innerHTML = VISUALS[topic];
      });
    }

    const citation = [
      plainText(p.authors),
      plainText(p.title),
      plainText(p.journal) + (p.year ? ' (' + p.year + ')' : ''),
      doiUrl
    ].filter(Boolean).join('. ').replace(/\.\./g, '.');

    const copyBtn = card.querySelector('[data-copy]');
    copyBtn.addEventListener('click', () => {
      copyText(citation).then(() => {
        copyBtn.textContent = 'Copied';
      }).catch(() => {
        copyBtn.textContent = 'Copy failed';
      }).then(() => {
        setTimeout(() => { copyBtn.textContent = 'Copy citation'; }, 1600);
      });
    });

    return card;
  }

  function buildFilters(cards) {
    const topicsPresent = Object.keys(TOPICS).filter(k => cards.some(c => c.topic === k));
    const hasFeatured = cards.some(c => c.featured);

    const options = [{ key: 'all', label: 'All' }];
    if (hasFeatured) options.push({ key: 'featured', label: 'Featured' });
    topicsPresent.forEach(k => options.push({ key: k, label: TOPICS[k] }));

    // A filter bar is only useful when there is something to choose between,
    // and not worth the clutter while the list is short
    if (options.length < 3 || cards.length < MIN_PAPERS_FOR_FILTERS) return;

    filtersEl.innerHTML = '';
    options.forEach(o => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = o.label;
      btn.dataset.filter = o.key;
      btn.setAttribute('aria-pressed', o.key === activeFilter ? 'true' : 'false');
      btn.addEventListener('click', () => applyFilter(o.key));
      filtersEl.appendChild(btn);
    });
    filtersEl.hidden = false;
  }

  function applyFilter(key) {
    activeFilter = key;

    filtersEl.querySelectorAll('.chip').forEach(btn => {
      btn.setAttribute('aria-pressed', btn.dataset.filter === key ? 'true' : 'false');
    });

    let visible = 0;
    allCards.forEach(c => {
      const show = key === 'all'
        || (key === 'featured' ? c.featured : c.topic === key);
      c.el.hidden = !show;
      if (show) visible++;
    });

    container.querySelectorAll('.year-group').forEach(group => {
      group.hidden = !group.querySelector('.pub:not([hidden])');
    });

    summaryEl.innerHTML = key === 'all'
      ? baseSummary
      : `Showing <strong>${visible}</strong> of <strong>${allCards.length}</strong> publications`;
  }

  function render(data) {
    const pubs = (data.publications || []).slice().sort((a, b) => (b.year || 0) - (a.year || 0));

    if (!pubs.length) {
      container.innerHTML = '<div class="status-msg">No publications found in publications.json.</div>';
      return;
    }

    container.innerHTML = '';
    allCards = [];

    let currentYear = null;
    let list = null;

    pubs.forEach(p => {
      if (p.year !== currentYear || !list) {
        currentYear = p.year;

        const group = document.createElement('section');
        group.className = 'year-group';

        const heading = document.createElement('h2');
        heading.className = 'year-heading';
        heading.textContent = currentYear || 'Publications';
        group.appendChild(heading);

        list = document.createElement('div');
        list.className = 'pubs';
        group.appendChild(list);

        container.appendChild(group);
      }

      const topic = topicOf(p);
      const el = buildCard(p, topic);
      list.appendChild(el);
      allCards.push({ el, topic, featured: !!p.featured });
    });

    // Summary line
    const years = pubs.map(p => p.year).filter(Boolean);
    const areas = new Set(allCards.map(c => c.topic).filter(t => t !== 'general'));
    const parts = [`<strong>${pubs.length}</strong> publication${pubs.length === 1 ? '' : 's'}`];
    if (years.length) {
      const min = Math.min.apply(null, years);
      const max = Math.max.apply(null, years);
      parts.push(min === max ? String(min) : `${min}\u2013${max}`);
    }
    if (areas.size) parts.push(`${areas.size} research area${areas.size === 1 ? '' : 's'}`);
    baseSummary = parts.join(' &middot; ');
    summaryEl.innerHTML = baseSummary;

    buildFilters(allCards);
  }

  function showError() {
    const isFile = location.protocol === 'file:';
    const link = '<a href="https://mazizhossain.github.io/publications.html" rel="noopener">mazizhossain.github.io/publications.html</a>';
    container.innerHTML = `<div class="status-msg" role="alert">${
      isFile
        ? 'Publications cannot be fetched from <code>file://</code> due to browser security rules. Host via GitHub Pages or a local HTTP server, or view directly on ' + link + '.'
        : 'Unable to load <code>publications.json</code> right now. View at ' + link + '.'
    }</div>`;
  }

  fetchPubs().then(render).catch(showError);
})();
