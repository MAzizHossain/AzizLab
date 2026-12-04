(function () {
  const container = document.getElementById('publications');

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m]));
  }
  function sanitizeInline(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = String(html || '');
    tmp.querySelectorAll('*').forEach(el => {
      if (!/^(I|EM|B|STRONG|SUB|SUP)$/i.test(el.tagName)) el.replaceWith(document.createTextNode(el.textContent));
      else for (const a of [...el.attributes]) el.removeAttribute(a.name);
    });
    return tmp.innerHTML;
  }

  function visualFor(title, journal) {
    const txt = (title + ' ' + journal).toLowerCase();
    if (/crispr|cas9|edit|gene|dna|rna|genom|sequenc|transcri|mutat/.test(txt)) {
      return `<svg viewBox="0 0 180 130">
        <line x1="15" y1="45" x2="165" y2="45" stroke="#4cc9ff" stroke-width="2.5"/>
        <line x1="15" y1="85" x2="165" y2="85" stroke="#7f8cff" stroke-width="2.5"/>
        <rect x="48" y="30" width="76" height="70" rx="10" fill="rgba(76,201,255,.12)" stroke="#4cc9ff" stroke-dasharray="4 3"/>
        <rect x="106" y="40" width="14" height="50" fill="rgba(57,255,136,.22)" stroke="#39ff88"/>
        <line x1="94" y1="25" x2="94" y2="105" stroke="#ff4d6d" stroke-width="2" stroke-dasharray="3 3"/>
        <text x="86" y="20" fill="#e6f0ff" font-family="monospace" font-size="9" text-anchor="middle">LOCUS</text>
      </svg>`;
    }
    if (/zebrafish|danio|fish|embryo|gfp|fluores|imaging|microscop/.test(txt)) {
      return `<svg viewBox="0 0 180 130">
        <rect x="8" y="8" width="164" height="114" fill="#020604" stroke="rgba(57,255,136,.25)"/>
        <ellipse cx="78" cy="54" rx="34" ry="13" fill="rgba(57,255,136,.28)" stroke="#39ff88" stroke-width="2"/>
        <polygon points="44,54 25,40 31,54 25,68" fill="rgba(57,255,136,.35)" stroke="#39ff88"/>
        <circle cx="99" cy="51" r="3" fill="#fff"/>
        <ellipse cx="114" cy="88" rx="26" ry="10" fill="rgba(255,77,109,.28)" stroke="#ff4d6d" stroke-width="2"/>
        <circle cx="98" cy="86" r="2.2" fill="#fff"/>
      </svg>`;
    }
    if (/phage|bacter|microb|antibiotic|amr|resistan|infect|virus|viral/.test(txt)) {
      return `<svg viewBox="0 0 180 130">
        <circle cx="90" cy="65" r="48" fill="#06111c" stroke="rgba(120,170,230,.35)" stroke-width="2"/>
        <circle cx="72" cy="62" r="20" fill="rgba(76,201,255,.06)" stroke="#4cc9ff" stroke-dasharray="3 3"/>
        <circle cx="72" cy="62" r="5" fill="#e6f0ff"/>
        <circle cx="114" cy="52" r="4.5" fill="#5ee6a8"/>
        <circle cx="120" cy="76" r="5" fill="#5ee6a8"/>
        <polygon points="116,22 124,27 124,35 116,40 108,35 108,27" fill="rgba(255,77,109,.3)" stroke="#ff4d6d"/>
        <line x1="116" y1="40" x2="116" y2="50" stroke="#ff4d6d" stroke-width="2"/>
      </svg>`;
    }
    if (/protein|struct|fold|proteom|enzym|bind|dock/.test(txt)) {
      return `<svg viewBox="0 0 180 130">
        <path d="M25 85 Q50 25 75 65 T125 65 T155 45" fill="none" stroke="#4cc9ff" stroke-width="5" stroke-linecap="round"/>
        <path d="M35 95 Q65 45 95 85 T145 55" fill="none" stroke="#39ff88" stroke-width="3" stroke-linecap="round" opacity=".7"/>
        <circle cx="75" cy="65" r="5" fill="#ffc46b"/>
        <circle cx="125" cy="65" r="5" fill="#ff4d6d"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 180 130">
      <g stroke="rgba(76,201,255,.35)" stroke-width="1.5">
        <line x1="35" y1="40" x2="85" y2="35"/><line x1="85" y1="35" x2="135" y2="55"/>
        <line x1="85" y1="35" x2="65" y2="90"/><line x1="65" y1="90" x2="125" y2="95"/>
        <line x1="135" y1="55" x2="125" y2="95"/>
      </g>
      <circle cx="35" cy="40" r="6" fill="#4cc9ff"/><circle cx="85" cy="35" r="8" fill="#39ff88"/>
      <circle cx="135" cy="55" r="6" fill="#7f8cff"/><circle cx="65" cy="90" r="7" fill="#ffc46b"/>
      <circle cx="125" cy="95" r="6" fill="#ff4d6d"/>
    </svg>`;
  }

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

  fetchPubs().then(data => {
    const pubs = (data.publications || []).slice().sort((a, b) => (b.year || 0) - (a.year || 0));
    if (!pubs.length) {
      container.innerHTML = '<div class="status-msg">No publications found in publications.json.</div>';
      return;
    }
    container.innerHTML = '';
    let currentYear = null, list = null;
    pubs.forEach(p => {
      if (p.year !== currentYear) {
        currentYear = p.year;
        const yh = document.createElement('div');
        yh.className = 'year-heading';
        yh.textContent = currentYear || 'Publications';
        container.appendChild(yh);
        list = document.createElement('div');
        list.className = 'pubs';
        container.appendChild(list);
      }
      const card = document.createElement('article');
      card.className = 'pub';
      const doiUrl = esc(p.doi || '#');
      card.innerHTML = `
        <div class="vis" aria-hidden="true">${visualFor(p.title, p.journal)}</div>
        <div>
          <div class="meta">${esc(p.journal)}${p.year ? ' · ' + esc(p.year) : ''}</div>
          <h2><a href="${doiUrl}" target="_blank" rel="noopener noreferrer">${sanitizeInline(p.title)}</a></h2>
          <div class="authors">${sanitizeInline(p.authors)}</div>
          <div class="links">
            ${p.doi ? `<a class="btn" href="${doiUrl}" target="_blank" rel="noopener noreferrer">Open DOI &#8599;</a>` : ''}
          </div>
        </div>
      `;
      list.appendChild(card);
    });
  }).catch(() => {
    const isFile = location.protocol === 'file:';
    container.innerHTML = `<div class="status-msg">${
      isFile
        ? 'Publications cannot be fetched from <code>file://</code> due to browser security rules. Host via GitHub Pages or a local HTTP server, or view directly on <a href="https://mazizhossain.github.io/publications.html" style="color:var(--cyan)" rel="noopener">mazizhossain.github.io/publications.html</a>.'
        : 'Unable to load <code>publications.json</code> right now. View at <a href="https://mazizhossain.github.io/publications.html" style="color:var(--cyan)" rel="noopener">mazizhossain.github.io/publications.html</a>.'
    }</div>`;
  });
})();
