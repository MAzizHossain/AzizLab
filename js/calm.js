/* calm.js: adds the "Open lab tools" button. Load LAST. */
(function () {
  const anchor = document.querySelector('.gene');
  if (!anchor) return;
  const wrap = document.createElement('div');
  wrap.className = 'lab-toggle';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('aria-expanded', 'false');
  btn.textContent = 'Open lab tools';
  wrap.appendChild(btn);
  anchor.before(wrap);

  btn.addEventListener('click', () => {
    const open = document.body.classList.toggle('show-lab');
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Hide lab tools' : 'Open lab tools';
    if (!open) return;
    // let canvases that were hidden re-measure themselves
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      anchor.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    });
  });
})();
