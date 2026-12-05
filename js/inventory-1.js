let roomId = null;
const KEY = 'labInventory.v1';
const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function sample() {
  const box = (name, size, items = {}) => ({ id: uid(), name, size, items });
  return { units: [
    { id: uid(), name: '-20 °C Freezer', temp: '-20', sections: [
      { id: uid(), name: 'Shelf 1', temp: '-20', boxes: [ box('Enzymes', 9, {
        '0-0': { name: 'Sample polymerase', type: 'Enzyme', qty: '5', min: '2' },
        '0-1': { name: 'Sample primer F', type: 'Primer', qty: '1', min: '1' } }) ] } ] },
    { id: uid(), name: '4 °C Fridge', temp: '4', sections: [
      { id: uid(), name: 'Door', temp: '4', boxes: [ box('Buffers', 5) ] } ] },
    { id: uid(), name: '-80 °C Freezer', temp: '-80', sections: [
      { id: uid(), name: 'Rack A', temp: '-80', boxes: [ box('Cell stocks', 10) ] } ] }
  ] };
}

function valid(d) {
  return d && Array.isArray(d.units) && d.units.every(u => Array.isArray(u.sections) &&
    u.sections.every(s => Array.isArray(s.boxes) &&
      s.boxes.every(b => b.size >= 1 && b.size <= 12 && b.items && typeof b.items === 'object')));
}

const validStore = s => s && Array.isArray(s.profiles) && s.profiles.length > 0 &&
  s.profiles.every(p => p && typeof p.id === 'string' && typeof p.name === 'string' && valid(p));
const upgrade = d => validStore(d) ? d : valid(d) ? { current: 'first', profiles: [{ id: 'first', name: 'My lab', units: d.units }] } : null;

let SNAP = null;
try { SNAP = upgrade(JSON.parse($('snapshot').textContent)); } catch (e) {}
let store;
if (SNAP) store = SNAP;
else { try { store = upgrade(JSON.parse(localStorage.getItem(KEY))); } catch (e) {} }
if (!store) store = upgrade(sample());
let data, unitId, boxId = null, hit = null, editing = null, typeFilter = 'ALL', viewMode3D = 'unit';
function openProfile(id) {
  data = store.profiles.find(p => p.id === id) || store.profiles[0];
  store.current = data.id; unitId = data.units[0]?.id; boxId = null; hit = null; viewMode3D = 'unit';
}
openProfile(store.current);

const params = new URLSearchParams(location.search);
let isOwner = false;
try {
  if (!SNAP && params.has('edit')) localStorage.setItem('azizlab.owner', '1');
  isOwner = localStorage.getItem('azizlab.owner') === '1' || localStorage.getItem(KEY) !== null || localStorage.getItem('azizlab.cloudsess') !== null;
} catch (e) {}
let viewer = !!SNAP || params.has('view') || !isOwner;
document.body.classList.toggle('viewer', viewer);
if (viewer) {
  const isEditable = target => !!target?.closest?.('input, textarea, select, [contenteditable="true"]');
  document.addEventListener('copy', e => { if (!isEditable(e.target)) e.preventDefault(); });
  document.addEventListener('cut', e => { if (!isEditable(e.target)) e.preventDefault(); });
  document.addEventListener('contextmenu', e => { if (!isEditable(e.target)) e.preventDefault(); });
  document.addEventListener('keydown', e => {
    if (isEditable(e.target)) return;
    if ((e.ctrlKey || e.metaKey) && ['a', 'c', 's', 'p', 'u'].includes(e.key.toLowerCase())) e.preventDefault();
  });
}
$('ownerBtn').hidden = !viewer || !!SNAP;
if (SNAP) $('home').hidden = true;
let lastShared = '';
async function fetchShared() {
  if (!CLOUD.url || !CLOUD.key) throw new Error('not configured');
  const r = await fetch(`${CLOUD.url.replace(/\/+$/, '')}/rest/v1/azizlab_public?select=data&id=eq.main`, { headers: { apikey: CLOUD.key }, cache: 'no-store' });
  if (!r.ok) throw new Error('nothing published');
  const rows = await r.json();
  if (!rows.length) throw new Error('nothing published');
  if (!rows[0].data.profiles?.length) throw new Error('empty');
  return { text: JSON.stringify(rows[0].data), shared: upgrade(rows[0].data) };
}
async function loadShared() {
  if (!viewer || SNAP) return;
  try {
    const { text, shared } = await fetchShared();
    if (!shared) throw new Error('nothing published');
    lastShared = text; store = shared; openProfile(store.current);
  } catch (e) { $('viewNote').textContent = e.message === 'empty' ? 'Nothing is shared right now.' : 'The inventory could not be loaded right now. Please try again later.'; return; }
  render();
  if (viewer) {
    setInterval(refreshShared, 60000);
    document.addEventListener('visibilitychange', refreshShared);
  }
}
async function refreshShared() {
  if (!viewer || SNAP || document.hidden) return;
  try {
    const { text, shared } = await fetchShared();
    if (!shared || text === lastShared) return;
    lastShared = text;
    const keep = { profile: data.id, unit: unitId, box: boxId, hit };
    store = shared;
    data = store.profiles.find(p => p.id === keep.profile) || store.profiles[0];
    store.current = data.id;
    unitId = data.units.some(u => u.id === keep.unit) ? keep.unit : data.units[0]?.id;
    const stillThere = data.units.some(u => u.sections.some(s => s.boxes.some(b => b.id === keep.box)));
    boxId = stillThere ? keep.box : null; hit = stillThere ? keep.hit : null;
    if (!stillThere) viewMode3D = 'unit';
    render();
  } catch (e) {}
}

function save() {
  if (viewer) return;
  try { localStorage.setItem(KEY, JSON.stringify(store)); }
  catch (e) { alert('Could not save in this browser. Use Backup to keep a copy.'); }
  syncSoon(); cloudSoon();
}

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}
const EDIT_BUTTONS = ['+ Add fridge / freezer', '+ Shelf', '+ Add reagent box', 'Rename', 'Delete', 'Rename box', 'Delete box', 'Select multiple', 'Set temp', '+ Add equipment', '+ Add chemical', 'Use one'];
const btn = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick,
  className: EDIT_BUTTONS.includes(text) ? `${className} editonly` : className });

function allItems() {
  const out = [];
  data.units.forEach(unit => unit.sections.forEach(section => section.boxes.forEach(box =>
    Object.entries(box.items).forEach(([pos, item]) => out.push({ unit, section, box, pos, item })))));
  return out;
}
const tempLabel = t => `${String(t).replace('-', '\u2212')} °C`;
const shelfName = s => s.temp === undefined ? s.name : `${s.name} (${tempLabel(s.temp)})`;
function setTemp(section) {
  const v = prompt('Temperature of this shelf in °C (for example 4, -20 or -80).\nLeave empty to clear.', section.temp ?? '');
  if (v === null) return;
  const t = v.trim();
  if (t === '') delete section.temp;
  else if (isNaN(Number(t))) { alert('Please type a number, for example 4 or -20.'); return; }
  else section.temp = String(Number(t));
  save(); render();
}
const label = pos => { const [r, c] = pos.split('-').map(Number); return String.fromCharCode(65 + r) + (c + 1); };

function status(item, section) {
  const flags = [];
  if (section && section.temp !== undefined && item.storeAt !== undefined && item.storeAt !== '' && Number(item.storeAt) !== Number(section.temp)) flags.push('wrong temperature');
  if (item.expiry) {
    const days = (new Date(item.expiry + 'T23:59:59') - Date.now()) / 86400000;
    if (days < 0) flags.push('expired');
    else if (days <= 30) flags.push('expires soon');
  }
  if (item.min && item.qty && Number(item.qty) <= Number(item.min)) flags.push('low stock');
  return flags.join(', ');
}

function ask(message, current = '') {
  const v = prompt(message, current);
  return v && v.trim() ? v.trim() : null;
}
function rename(obj) { const n = ask('New name', obj.name); if (n) { obj.name = n; save(); render(); } }
function removeFrom(list, obj) {
  if (!confirm(`Delete "${obj.name}" and everything inside it?`)) return;
  list.splice(list.indexOf(obj), 1); boxId = null; viewMode3D = 'unit'; save(); render();
}

function goTo(found) {
  unitId = found.unit.id; boxId = found.box.id; hit = found.pos; render();
  $('view3d').scrollIntoView({ behavior: 'smooth' });
}
const resultButton = (f, extra) => btn(
  `${f.item.name} → ${f.unit.name} / ${shelfName(f.section)} / ${f.box.name} / ${label(f.pos)}${extra}`,
  () => goTo(f), 'link');

function renderSummary() {
  const units = data.units;
  const boxes = units.flatMap(u => u.sections.flatMap(s => s.boxes));
  const capacity = boxes.reduce((n, b) => n + b.size * b.size, 0);
  const filled = boxes.reduce((n, b) => n + Object.keys(b.items).length, 0);
  const pct = capacity ? Math.round((filled / capacity) * 100) : 0;
  const alertsN = allItems().filter(f => status(f.item, f.section)).length + stockFlagged().length;
  const tile = (lbl, val, cls = '') => el('div', { className: `stat-tile ${cls}` }, el('span', { textContent: lbl }), el('strong', { textContent: String(val) }));
  $('summary').replaceChildren(
    tile('Cryo Units', units.length),
    tile('Boxes / Occupancy', `${boxes.length} · ${pct}%`),
    tile('Catalogued Slots', `${filled} / ${capacity}`),
    tile('Needs Attention', alertsN, alertsN ? 'warn-tile' : 'ok-tile')
  );
}

function renderSidebar() {
  $('sidebar').replaceChildren(
    el('h3', { textContent: 'Storage Units', style: 'margin:0 0 10px' }),
    ...data.units.map(u => {
      const nBoxes = u.sections.reduce((n, s) => n + s.boxes.length, 0);
      const b = el('button', { type: 'button', className: 'unit' + (u.id === unitId ? ' active' : ''),
        onclick: () => { unitId = u.id; boxId = null; hit = null; viewMode3D = 'unit'; render(); } });
      b.append(el('span', { textContent: u.name }), el('small', { textContent: `${nBoxes} box${nBoxes === 1 ? '' : 'es'}` }));
      return b;
    }),
    btn('+ Add fridge / freezer', () => { $('unitForm').reset(); syncCombo(); $('unitDlg').showModal(); }, 'unit'));
}
$('unitCancel').onclick = () => $('unitDlg').close();
function syncCombo() {
  const t = $('unitForm').elements.temp.value;
  const combo = t === 'combo';
  $('comboFields').hidden = !combo;
  $('shelvesText').textContent = combo ? 'Fridge shelves' : t.startsWith('chest') ? 'Number of vertical racks' : 'Number of shelves';
}
$('unitForm').elements.temp.onchange = syncCombo;
$('unitForm').onsubmit = () => {
  const { name, modelNo, temp, shelves, freezerShelves, freezerPos } = Object.fromEntries(new FormData($('unitForm')));
  const make = (prefix, n, t) => Array.from({ length: n }, (_, i) =>
    ({ id: uid(), name: `${prefix} ${i + 1}`, ...(t ? { temp: t } : {}), boxes: [] }));
  let sections;
  if (temp === 'combo') {
    const fridge = make('Fridge shelf', Number(shelves), '4');
    const freezer = make('Freezer shelf', Math.max(1, Number(freezerShelves) || 1), '-20');
    sections = freezerPos === 'top' ? [...freezer, ...fridge] : [...fridge, ...freezer];
  } else if (temp.startsWith('chest')) {
    const cTemp = temp === 'chest-80' ? '-80' : '-20';
    sections = make('Rack', Number(shelves), cTemp);
  } else sections = make('Shelf', Number(shelves));
  const defName = temp === 'combo' ? 'Fridge + freezer' : temp === 'chest-80' ? '-80 °C Chest Freezer' : temp === 'chest-20' ? '-20 °C Chest Freezer' : `${temp} °C unit`;
  const unit = { id: uid(), name: name.trim() || defName, ...(modelNo?.trim() ? { modelNo: modelNo.trim() } : {}), temp, sections };
  data.units.push(unit); unitId = unit.id; boxId = null; hit = null; save(); render();
};

function renderContent() {
  const unit = data.units.find(u => u.id === unitId) || data.units[0];
  const root = $('content');
  root.replaceChildren();
  if (!unit) return;
  unitId = unit.id;
  root.append(el('div', { className: 'panel panel-hud row' }, el('h2', { textContent: unit.name }),
    btn('+ Shelf', () => {
      const name = ask('Shelf name', `Shelf ${unit.sections.length + 1}`); if (!name) return;
      unit.sections.push({ id: uid(), name, boxes: [] }); save(); render();
    }),
    btn('Rename', () => rename(unit)),
    btn('Delete', () => removeFrom(data.units, unit), 'danger')));

  unit.sections.forEach(section => {
    const panel = el('div', { className: 'panel panel-hud' },
      el('div', { className: 'row' }, el('h3', { textContent: shelfName(section) }),
        btn('+ Add reagent box', () => {
          const name = ask('Box name'); if (!name) return;
          const size = Number(ask('Grid size from 1 to 12 (9 means 9 × 9)', '9'));
          if (!Number.isInteger(size) || size < 1 || size > 12) return;
          const b = { id: uid(), name, size, items: {} };
          section.boxes.push(b); boxId = b.id; save(); render();
        }),
        btn('Set temp', () => setTemp(section)),
        btn('Rename', () => rename(section)),
        btn('Delete', () => removeFrom(unit.sections, section), 'danger')),
      el('div', { className: 'row' }, ...section.boxes.map(b => {
        const used = Object.keys(b.items).length, cap = b.size * b.size;
        const pct = Math.round((used / cap) * 100);
        const bb = el('button', { type: 'button', className: 'box-btn' + (b.id === boxId ? ' active' : ''),
          onclick: () => { boxId = b.id; hit = null; render(); } });
        bb.append(el('span', { textContent: `${b.name} (${used}/${cap})` }),
          el('span', { className: 'occ' }, el('i', { style: `width:${pct}%` })));
        return bb;
      })));
    const box = section.boxes.find(b => b.id === boxId);
    if (box) panel.append(renderBox(section, box));
    root.append(panel);
  });
}

let selBox = null, anchor = null;
const picked = new Set();
function resetSelection() { picked.clear(); anchor = null; }
const allPositions = box => Array.from({ length: box.size * box.size },
  (_, i) => `${Math.floor(i / box.size)}-${i % box.size}`);
function pick(box, pos, range) {
  const all = allPositions(box);
  if (range && anchor) {
    const [a, b] = [all.indexOf(anchor), all.indexOf(pos)].sort((x, y) => x - y);
    all.slice(a, b + 1).forEach(p => picked.add(p));
  } else if (picked.has(pos)) picked.delete(pos);
  else picked.add(pos);
  anchor = pos; render();
}
function selectionBar(box) {
  if (!picked.size) return el('div');
  const fill = btn(`Fill ${picked.size} selected`, () => openForm(box, [...picked]), 'primary');
  const empty = btn('Empty selected', () => {
    if (!confirm(`Remove the contents of ${picked.size} selected positions?`)) return;
    picked.forEach(p => delete box.items[p]); resetSelection(); save(); render();
  }, 'danger');
  return el('div', { className: 'row', style: 'margin-bottom:10px' },
    fill, empty,
    btn('Clear selection', () => { resetSelection(); render(); }));
}

const KNOWN_TYPES = ['Enzyme', 'Primer', 'gRNA', 'Antibody', 'Plasmid', 'Chemical', 'Buffer', 'Cells', 'Other'];
function renderBox(section, box) {
  if (selBox !== box.id) { resetSelection(); selBox = box.id; }
  const inspector = el('div', { className: 'inspector' },
    el('span', { textContent: 'Hover to inspect · Hold left-click & drag to select multiple · Alt+drag filled slot to swap.' }));

  const typesPresent = [...new Set(Object.values(box.items).map(it => KNOWN_TYPES.includes(it.type) ? it.type : 'Other'))];
  const featPresent = [...new Set(Object.values(box.items).flatMap(it => String(it.features || '').split(/[,;\s]+/).map(s => s.trim()).filter(Boolean)))];
  const filterBar = el('div', { className: 'filter-bar' },
    el('span', { textContent: 'Filter:', style: 'font:10.5px ui-monospace,Consolas,monospace;color:var(--steel);letter-spacing:.12em;text-transform:uppercase' }),
    ...['ALL', ...typesPresent, ...featPresent.map(ft => 'F:' + ft), 'FLAGGED'].map(f => {
      const lbl = f === 'ALL' ? 'All' : f === 'FLAGGED' ? 'Alerts' : f.startsWith('F:') ? '#' + f.slice(2) : f;
      const chip = el('button', { type: 'button', textContent: lbl,
        className: 'fchip' + (typeFilter === f ? ' on' : '') + (KNOWN_TYPES.includes(f) ? ' ' + f : ''),
        onclick: () => { typeFilter = f; render(); } });
      return chip;
    }));

  const grid = el('div', { className: 'coord-grid' });
  grid.style.gridTemplateColumns = `26px repeat(${box.size}, minmax(66px, 1fr))`;
  grid.append(el('div', { className: 'coord-hdr' }));
  for (let c = 0; c < box.size; c++) grid.append(el('div', { className: 'coord-hdr', textContent: String(c + 1) }));

  let dragSel = null, swapFrom = null;
  grid.onpointerdown = e => {
    if (e.button !== 0) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const r = Number(cell.dataset.r), c = Number(cell.dataset.c), pos = `${r}-${c}`;
    if (e.altKey && box.items[pos] && !viewer) {
      swapFrom = pos;
      cell.classList.add('picked');
      grid.setPointerCapture(e.pointerId);
      return;
    }
    const base = (e.ctrlKey || e.metaKey) ? new Set(picked) : new Set();
    dragSel = { startR: r, startC: c, curR: r, curC: c, moved: false, base, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey };
    grid.setPointerCapture(e.pointerId);
  };
  grid.onpointermove = e => {
    if (!dragSel) return;
    const elUnder = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.cell');
    if (!elUnder || !grid.contains(elUnder)) return;
    const nr = Number(elUnder.dataset.r), nc = Number(elUnder.dataset.c);
    if (nr === dragSel.curR && nc === dragSel.curC) return;
    dragSel.curR = nr; dragSel.curC = nc;
    if (nr !== dragSel.startR || nc !== dragSel.startC) dragSel.moved = true;
    picked.clear();
    dragSel.base.forEach(p => picked.add(p));
    const r0 = Math.min(dragSel.startR, nr), r1 = Math.max(dragSel.startR, nr);
    const c0 = Math.min(dragSel.startC, nc), c1 = Math.max(dragSel.startC, nc);
    for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) picked.add(`${rr}-${cc}`);
    grid.querySelectorAll('.cell').forEach(btnEl => {
      const p = `${btnEl.dataset.r}-${btnEl.dataset.c}`;
      btnEl.classList.toggle('picked', picked.has(p));
    });
  };
  grid.onpointerup = e => {
    if (swapFrom) {
      const elUnder = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.cell');
      const toPos = elUnder && grid.contains(elUnder) ? `${elUnder.dataset.r}-${elUnder.dataset.c}` : null;
      const from = swapFrom; swapFrom = null;
      if (toPos && toPos !== from && box.items[from]) {
        const moving = box.items[from];
        if (box.items[toPos]) box.items[from] = box.items[toPos]; else delete box.items[from];
        box.items[toPos] = moving; save();
      }
      render(); return;
    }
    if (!dragSel) return;
    const d = dragSel; dragSel = null;
    const pos = `${d.startR}-${d.startC}`;
    if (d.moved) { anchor = `${d.curR}-${d.curC}`; render(); return; }
    if (d.shift && anchor) { pick(box, pos, true); return; }
    if (d.ctrl) { pick(box, pos, false); return; }
    if (picked.size) { resetSelection(); render(); return; }
    openForm(box, [pos]);
  };
  grid.onpointercancel = () => { dragSel = null; swapFrom = null; };

  for (let r = 0; r < box.size; r++) {
    grid.append(el('div', { className: 'coord-hdr', textContent: String.fromCharCode(65 + r) }));
    for (let c = 0; c < box.size; c++) {
      const pos = `${r}-${c}`, item = box.items[pos];
      const cell = el('button', { type: 'button', className: 'cell' });
      cell.dataset.r = r; cell.dataset.c = c;
      cell.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openForm(box, [pos]); return; }
        let nr = r, nc = c;
        if (e.key === 'ArrowRight') nc = Math.min(box.size - 1, c + 1);
        else if (e.key === 'ArrowLeft') nc = Math.max(0, c - 1);
        else if (e.key === 'ArrowDown') nr = Math.min(box.size - 1, r + 1);
        else if (e.key === 'ArrowUp') nr = Math.max(0, r - 1);
        else if ((e.key === 'd' || e.key === 'D') && item && !viewer) {
          e.preventDefault();
          const nextPos = allPositions(box).find(p => !box.items[p]);
          if (!nextPos) { alert('Box is full.'); return; }
          box.items[nextPos] = { ...item }; save(); render();
          return;
        } else return;
        e.preventDefault();
        grid.querySelector(`[data-r="${nr}"][data-c="${nc}"]`)?.focus();
      };
      if (picked.has(pos)) cell.classList.add('picked');
      if (item) {
        const tCls = KNOWN_TYPES.includes(item.type) ? item.type : 'Other';
        cell.classList.add(tCls);
        const st = status(item, section);
        if (st) cell.classList.add('warn');
        if (typeFilter !== 'ALL') {
          const match = typeFilter === 'FLAGGED' ? !!st
            : typeFilter.startsWith('F:') ? String(item.features || '').toLowerCase().includes(typeFilter.slice(2).toLowerCase())
            : tCls === typeFilter;
          if (!match) cell.classList.add('dim');
        }
        const metaParts = [item.qty !== undefined && item.qty !== '' ? `×${item.qty}` : '', item.conc || item.aliquot].filter(Boolean);
        cell.append(
          el('span', { className: 'cpos', textContent: `${label(pos)} · ${tCls}` }),
          el('span', { className: 'cname', textContent: item.name }),
          el('span', { className: 'cmeta', textContent: metaParts.join(' · ') || '—' })
        );
        cell.title = [item.name, item.type, item.conc, item.aliquot, st].filter(Boolean).join(' | ');
        cell.onmouseenter = () => {
          inspector.replaceChildren(
            el('span', {}, el('b', { textContent: `${label(pos)} — ${item.name}` }), ` (${tCls})`),
            el('span', { textContent: [item.lot && `Lot: ${item.lot}`, item.conc, item.qty !== undefined && item.qty !== '' && `Qty: ${item.qty}`, item.expiry && `Exp: ${item.expiry}`, st && `⚠ ${st}`].filter(Boolean).join(' · ') || 'No extra metadata' })
          );
        };
      } else {
        cell.classList.add('empty');
        if (typeFilter !== 'ALL') cell.classList.add('dim');
        cell.append(el('span', { className: 'cpos', textContent: label(pos) }));
        cell.onmouseenter = () => {
          inspector.replaceChildren(el('span', {}, el('b', { textContent: `${label(pos)}` }), ' — Empty cryo-slot (click to add item)'));
        };
      }
      if (pos === hit) cell.classList.add('hit');
      grid.append(cell);
    }
  }
  return el('div', { style: 'margin-top:8px' },
    el('div', { className: 'row' }, el('h3', { textContent: `${box.name} (${box.size}×${box.size})` }),
      btn('Inspect 3D Tubes', () => { viewMode3D = 'box'; update3D(); $('view3d').scrollIntoView({ behavior: 'smooth' }); }),
      btn('Download Excel', () => exportExcel(box)),
      btn('Rename box', () => rename(box)),
      btn('Delete box', () => removeFrom(section.boxes, box), 'danger')),
    selectionBar(box),
    filterBar,
    inspector,
    el('div', { className: 'scroll' }, grid));
}

function openForm(box, positions) {
  editing = { box, positions };
  const f = $('form'), many = positions.length > 1;
  f.reset();
  const items = positions.map(p => box.items[p]);
  if (viewer && !items[0]) return;
  [...f.elements].forEach(input => { if (input.name) input.disabled = viewer; });
  f.querySelector('[value=save]').hidden = viewer;
  $('cancel').textContent = viewer ? 'Close' : 'Cancel';
  if (items.every(Boolean)) [...f.elements].forEach(input => {
    const v = items[0][input.name];
    if (input.name && v !== undefined && items.every(i => i[input.name] === v)) input.value = v;
  });
  else if (many) f.elements.qty.value = 1;
  $('dlgTitle').textContent = many ? `${box.name}: ${positions.length} positions`
    : `${box.name}: position ${label(positions[0])}`;
  $('remove').hidden = viewer || many || !items[0];
  $('useOne').hidden = viewer || many || !items[0];
  $('revComp').hidden = viewer; seqInfo(); $('dlg').showModal();
}
window.openSlot3D = (box, pos) => openForm(box, [pos]);

const SEQ_OK = { DNA: /^[ACGTNRYSWKMBDHV]*$/, RNA: /^[ACGUNRYSWKMBDHV]*$/, gRNA: /^[ACGUTN]*$/, Protein: /^[ACDEFGHIKLMNPQRSTVWYXBZUJO*]*$/ };
const cleanSeq = v => v.replace(/[\s\d]/g, '').toUpperCase();
function seqInfo() {
  const f = $('form').elements, q = cleanSeq(f.seq.value), k = f.seqKind.value, out = $('seqInfo');
  if (!q) { out.textContent = ''; return; }
  const bad = k && !SEQ_OK[k].test(q);
  const n = k === 'DNA' ? (q.match(/[ACGT]/g) || []) : [];
  const gcN = (q.match(/[GC]/g) || []).length;
  const tm = k === 'DNA' && n.length === q.length && q.length >= 8 ? ` · Tm ≈ ${(q.length < 14 ? 2 * (q.length - gcN) + 4 * gcN : 64.9 + 41 * (gcN - 16.4) / q.length).toFixed(1)} °C` : '';
  const g20 = k === 'gRNA' && q.length !== 20 ? ' · spacer is usually 20 nt' : '';
  const gc = k && k !== 'Protein' ? ` · GC ${Math.round(100 * (q.match(/[GC]/g) || []).length / q.length)}%` : '';
  out.textContent = `${q.length} ${k === 'Protein' ? 'aa' : 'nt'}${gc}` + tm + g20 + (k ? '' : ' · pick a sequence type') + (bad ? ' · contains letters not valid for this type' : '');
}
const COMP = { A: 'T', T: 'A', U: 'A', G: 'C', C: 'G', N: 'N', R: 'Y', Y: 'R', K: 'M', M: 'K', S: 'S', W: 'W', B: 'V', V: 'B', D: 'H', H: 'D' };
$('revComp').onclick = () => {
  const f = $('form').elements, q = cleanSeq(f.seq.value), k = f.seqKind.value;
  if (!q || k === 'Protein') { alert('Enter a DNA, RNA or gRNA sequence first.'); return; }
  const rna = k === 'RNA' || (k === 'gRNA' && q.includes('U') && !q.includes('T'));
  f.seq.value = [...q].reverse().map(c => { const x = COMP[c] || c; return rna && x === 'T' ? 'U' : x; }).join('');
  seqInfo();
};
$('form').elements.seq.oninput = $('form').elements.seqKind.onchange = seqInfo;
$('form').onsubmit = e => {
  if (viewer) return;
  const item = Object.fromEntries(new FormData($('form')));
  item.seq = cleanSeq(item.seq || '');
  if (item.seq && (!item.seqKind || !SEQ_OK[item.seqKind].test(item.seq))) {
    e.preventDefault(); alert('Choose a sequence type, and check the sequence only has letters valid for it.'); return;
  }
  if (!item.seq) { delete item.seq; delete item.seqKind; }
  const { box, positions } = editing;
  const filled = positions.filter(p => box.items[p]).length;
  if (positions.length > 1 && filled &&
      !confirm(`${filled} selected position(s) already have contents. Replace them?`)) return;
  positions.forEach(p => { box.items[p] = { ...item }; });
  resetSelection(); save(); render();
};
$('cancel').onclick = () => $('dlg').close();
const today = () => new Date().toISOString().slice(0, 10);
const useOne = it => { it.qty = String(Math.max(0, Number(it.qty || 0) - 1)); it.lastUsed = today(); };
$('useOne').onclick = () => { useOne(editing.box.items[editing.positions[0]]); $('dlg').close(); save(); render(); };
$('remove').onclick = () => {
  if (!confirm('Delete this item?')) return;
  delete editing.box.items[editing.positions[0]]; $('dlg').close(); save(); render();
};
$('quickAliquot').onclick = () => {
  if (viewer) return;
  const f = $('form'), item = Object.fromEntries(new FormData(f));
  if (!item.name) { alert('Enter an item name first.'); return; }
  const { box } = editing;
  const free = allPositions(box).filter(p => !box.items[p]);
  if (!free.length) { alert('No empty slots left in this box.'); return; }
  const n = Number(ask(`Split into how many empty slots? (${free.length} available)`, String(Math.min(10, free.length))));
  if (!Number.isInteger(n) || n < 1 || n > free.length) return;
  item.qty = item.qty || '1';
  free.slice(0, n).forEach(p => { box.items[p] = { ...item }; });
  $('dlg').close(); save(); render();
};

/* ---- PCR / Gibson Mastermix Calculator ---- */
(function () {
  const dlg = $('mixDlg'), sels = ['mxPol', 'mxBuf', 'mxFwd', 'mxRev', 'mxTpl'];
  let entries = [];
  function fillSelect(id, filterFn) {
    const sel = $(id), list = entries.filter(filterFn);
    sel.replaceChildren(el('option', { value: '', textContent: '— None —' }),
      ...list.map((f, i) => el('option', { value: String(entries.indexOf(f)), textContent: `${f.item.name} (${f.box.name} ${label(f.pos)})` })));
  }
  function calc() {
    const n = Math.max(1, Number($('mxN').value) || 1), vol = Math.max(5, Number($('mxVol').value) || 25);
    const mult = n * 1.1; // 10% overage
    const buf = +(vol * 0.2 * mult).toFixed(1), dntp = +(vol * 0.02 * mult).toFixed(1);
    const prim = +(vol * 0.05 * mult).toFixed(1), pol = +(vol * 0.01 * mult).toFixed(1), tpl = +(vol * 0.04 * mult).toFixed(1);
    const h2o = Math.max(0, +(vol * mult - buf - dntp - prim * 2 - pol - tpl).toFixed(1));
    $('mxOut').innerHTML =
      `<div><b>${n} rxns × ${vol} µL (+10% overage = ${(vol * mult).toFixed(1)} µL):</b></div>` +
      `<div>• Nuclease-free H₂O: <b>${h2o} µL</b></div>` +
      `<div>• 5× Buffer: <b>${buf} µL</b> · dNTPs (10 mM): <b>${dntp} µL</b></div>` +
      `<div>• Fwd Primer: <b>${prim} µL</b> · Rev Primer: <b>${prim} µL</b></div>` +
      `<div>• Polymerase: <b>${pol} µL</b> · Template: <b>${tpl} µL</b></div>`;
  }
  $('mixBtn').onclick = () => {
    entries = allItems();
    fillSelect('mxPol', f => f.item.type === 'Enzyme' || /pol|taq|q5|phusion|gibson/i.test(f.item.name));
    fillSelect('mxBuf', f => f.item.type === 'Buffer' || /buffer|mix/i.test(f.item.name));
    fillSelect('mxFwd', f => f.item.type === 'Primer');
    fillSelect('mxRev', f => f.item.type === 'Primer');
    fillSelect('mxTpl', f => f.item.type === 'Plasmid' || f.item.type === 'Cells' || f.item.type === 'Other');
    calc(); dlg.showModal();
  };
  $('mixClose').onclick = () => dlg.close();
  ['mxN', 'mxVol', ...sels].forEach(id => $(id).oninput = calc);
  $('mxDeduct').onclick = () => {
    if (viewer) return;
    let count = 0;
    sels.forEach(id => { const idx = $(id).value; if (idx !== '' && entries[idx]) { useOne(entries[idx].item); count++; } });
    if (count) { save(); render(); alert(`Deducted 1× from ${count} selected stock(s).`); }
  };
})();

/* ---- Global search: fridges + equipment + chemicals; click a result to jump to it ---- */
const searchHaystack = o => Object.entries(o).filter(([k]) => k !== 'id').map(([, v]) => v).join(' ').toLowerCase();
const matchesQuery = (o, q) => { const h = searchHaystack(o); return q.split(/\s+/).every(t => h.includes(t)); };
$('tabs').after(el('div', { id: 'gresults', className: 'panel panel-hud', hidden: true, style: 'max-height:280px;overflow:auto' }));
function renderSearch() {
  const raw = $('search').value.trim(), q = raw.toLowerCase(), box = $('gresults');
  $('results').hidden = true; // old reagents-only list, replaced by #gresults
  box.hidden = !q;
  if (!q) return;
  const fridge = allItems().filter(f => matchesQuery(f.item, q)).map(f => ({
    text: `${f.item.name || 'Unnamed item'} \u2192 ${f.unit.name} / ${shelfName(f.section)} / ${f.box.name} / ${label(f.pos)}`,
    go: () => { tab = 'reagents'; goTo(f); } }));
  const stock = ['equipment', 'chemicals'].flatMap(k => (data[k] || []).filter(i => matchesQuery(i, q)).map(i => ({
    text: `${i.name || 'Unnamed item'} \u2192 ${k === 'equipment' ? 'Equipment' : 'Chemicals'} / ${i.location || 'No shelf'}`,
    go: () => { tab = k; hit = null; render(); $('tabs').scrollIntoView({ behavior: 'smooth' }); } })));
  const all = [...fridge, ...stock], MAX = 50;
  box.replaceChildren(
    el('h3', { textContent: all.length ? `${all.length} match${all.length === 1 ? '' : 'es'}` : `No match for \u201c${raw}\u201d` }),
    ...all.slice(0, MAX).map(r => btn(r.text, r.go, 'link')),
    ...(all.length > MAX ? [el('small', { textContent: `Showing the first ${MAX}. Type more to narrow it down.`, style: 'color:var(--steel)' })] : []));
}
$('search').oninput = renderSearch;

function renderAlerts() {
  const flagged = allItems().filter(f => status(f.item, f.section));
  const days = store.lastBackup ? Math.floor((Date.now() - store.lastBackup) / 86400000) : null;
  const nag = !viewer && !cloudOn() && (days === null || days >= 30)
    ? [el('p', { style: 'color:#ff6a1a;margin:0 0 8px;font-size:12px', textContent: days === null ? 'No backup yet. Click Backup (top) to save a copy.' : `Last backup was ${days} days ago. Click Backup (top) to save a new copy.` })] : [];
  $('alerts').replaceChildren(el('h3', { textContent: `Needs attention (${flagged.length + stockFlagged().length})` }), ...nag,
    ...flagged.map(f => resultButton(f, ` (${status(f.item, f.section)})`)),
    ...stockFlagged().map(({ k, item }) => btn(`${item.name} [${k}] (${status(item)})`, () => { tab = k; render(); openStock(k, item); }, 'link')));
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('exportJson').onclick = () => { if (viewer) return; store.lastBackup = Date.now(); save(); renderAlerts(); download('inventory-backup.json', JSON.stringify(store, null, 2), 'application/json'); };
$('exportCsv').onclick = () => {
  if (viewer) return;
  const keys = ['name','type','lot','conc','aliquot','qty','min','owner','expiry','seqKind','seq','target','notes'];
  const quote = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [['storage','section','temperature','box','position', ...keys],
    ...allItems().map(f => [f.unit.name, f.section.name, f.section.temp === undefined ? '' : tempLabel(f.section.temp), f.box.name, label(f.pos), ...keys.map(k => f.item[k])])];
  download('inventory.csv', '\ufeff' + rows.map(r => r.map(quote).join(',')).join('\n'), 'text/csv');
};
function loadExcel() {
  if (window.XLSX) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const tag = el('script', { src: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js', onload: resolve,
      onerror: () => { tag.remove(); reject(new Error('offline')); } });
    document.head.append(tag);
  });
}
const FIELDS = [['name','Name'],['type','Type'],['lot','Lot number'],['conc','Concentration'],['aliquot','Aliquot amount'],['qty','Quantity'],
  ['min','Low-stock level'],['owner','Owner'],['expiry','Expiry date'],['storeAt','Store at (°C)'],['lastUsed','Last used'],['seqKind','Sequence type'],['seq','Sequence'],['target','Target'],['notes','Notes']];
const sortPos = (a, b) => { const x = a.split('-').map(Number), y = b.split('-').map(Number); return x[0] - y[0] || x[1] - y[1]; };

async function exportExcel(only) {
  if (viewer) return;
  try { await loadExcel(); } catch (e) { alert('Excel download needs an internet connection. CSV works offline.'); return; }
  const boxes = [];
  data.units.forEach(unit => unit.sections.forEach(section => section.boxes.forEach(box => {
    if (!only || box === only) boxes.push({ unit, section, box });
  })));
  if (!boxes.length) { alert('There are no boxes to export yet.'); return; }
  const book = XLSX.utils.book_new();
  const addSheet = (name, rows, widths) => {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols'] = widths.map(wch => ({ wch }));
    XLSX.utils.book_append_sheet(book, sheet, name);
  };
  const itemRows = box => Object.keys(box.items).sort(sortPos)
    .map(pos => [label(pos), ...FIELDS.map(([k]) => box.items[pos][k] ?? '')]);
  const titles = ['Position', ...FIELDS.map(f => f[1])];
  if (!only) addSheet('All items', [['Fridge / freezer', 'Shelf', 'Temperature', 'Box', ...titles],
    ...boxes.flatMap(b => itemRows(b.box).map(r => [b.unit.name, b.section.name, b.section.temp === undefined ? '' : tempLabel(b.section.temp), b.box.name, ...r]))],
    [20, 12, 12, 18, 9, 24, 10, 14, 14, 16, 9, 15, 12, 12, 12, 12, 12, 40, 16, 30]);
  boxes.forEach(({ unit, section, box }, i) => {
    const sheetName = `${i + 1} ${box.name}`.replace(/[\\/?*:\[\]']/g, ' ').slice(0, 31).trim();
    const numbers = Array.from({ length: box.size }, (_, c) => c + 1);
    const map = numbers.map((_, r) => [String.fromCharCode(65 + r), ...numbers.map((_, c) => box.items[`${r}-${c}`]?.name ?? '')]);
    addSheet(sheetName, [['Profile', data.name], ['Fridge / freezer', unit.name], ['Shelf', section.name], ['Temperature', section.temp === undefined ? '' : tempLabel(section.temp)], ['Box', box.name], [],
      ['Box map'], ['', ...numbers], ...map, [], ['Contents'], titles, ...itemRows(box)],
      [16, ...Array(12).fill(18)]);
  });
  if (!only) ['equipment', 'chemicals'].forEach(k => { const cfg = STOCK[k], rows = data[k] || [];
    if (rows.length) addSheet(k === 'equipment' ? 'Equipment' : 'Chemicals', [cfg.fields.map(f => f[1]), ...rows.map(r => cfg.fields.map(f => r[f[0]] ?? ''))], cfg.fields.map(() => 18)); });
  const safe = (only ? only.name : data.name).replace(/[^\p{L}\p{N} _.-]/gu, ' ').trim() || 'inventory';
  XLSX.writeFile(book, `${safe} inventory.xlsx`);
}
$('exportXlsx').onclick = () => exportExcel();

function publicCopy(profile) {
  const copy = JSON.parse(JSON.stringify(profile));
  copy.units.forEach(u => u.sections.forEach(sec => sec.boxes.forEach(b =>
    Object.values(b.items).forEach(item => { delete item.owner; delete item.notes; delete item.seq; delete item.seqKind; delete item.target; }))));
  ['equipment', 'chemicals'].forEach(k => (copy[k] || []).forEach(i => delete i.notes));
  return copy;
}
const SYNC_KEY = 'azizlab.sync';
let sync = null, syncTimer = null, syncBusy = false, syncDirty = false, lastPushed = '', fileSha = null;
try { if (!SNAP) sync = JSON.parse(localStorage.getItem(SYNC_KEY)); } catch (e) {}
const setStatus = text => { $('syncStatus').textContent = text; };
if (sync) { try { localStorage.removeItem(SYNC_KEY); } catch (e) {} sync = null; }

function toBase64(text) {
  let bin = '';
  for (const byte of new TextEncoder().encode(text)) bin += String.fromCharCode(byte);
  return btoa(bin);
}
function github(method, body) {
  const path = sync.path.split('/').map(encodeURIComponent).join('/');
  const url = `https://api.github.com/repos/${encodeURIComponent(sync.owner)}/${encodeURIComponent(sync.repo)}/contents/${path}`;
  return fetch(method === 'GET' ? `${url}?ref=${encodeURIComponent(sync.branch)}` : url, {
    method, headers: { Authorization: `Bearer ${sync.token}`, Accept: 'application/vnd.github+json' },
    body: body && JSON.stringify(body) });
}
const explain = status => status === 401 || status === 403 ? 'GitHub rejected the token (it needs "Contents: Read and write" on this repository)'
  : status === 404 ? 'repository, branch or token access not found' : `GitHub answered ${status}`;

async function pushShared(force) {
  const profile = store.profiles.find(p => p.id === sync.profile);
  if (!profile) throw new Error('the shared profile no longer exists');
  const payload = { current: profile.id, profiles: [publicCopy(profile)] };
  const key = JSON.stringify(payload);
  if (!force && key === lastPushed) return;
  const content = toBase64(JSON.stringify({ ...payload, updated: new Date().toISOString() }));
  for (let attempt = 0; attempt < 2; attempt++) {
    if (fileSha === null) {
      const r = await github('GET');
      if (r.ok) fileSha = (await r.json()).sha;
      else if (r.status === 404) fileSha = '';
      else throw new Error(explain(r.status));
    }
    const r = await github('PUT', { message: 'Update inventory', content, branch: sync.branch, ...(fileSha ? { sha: fileSha } : {}) });
    if (r.ok) { fileSha = (await r.json()).content.sha; lastPushed = key; return; }
    fileSha = null;
    if (r.status !== 409 && r.status !== 422) throw new Error(explain(r.status));
  }
  throw new Error('the file changed on GitHub, will retry on the next change');
}
async function runSync(force) {
  if (syncBusy) { syncDirty = true; return; }
  syncBusy = true; setStatus('Syncing…');
  try { await pushShared(force); setStatus(`Synced ${new Date().toLocaleTimeString()}`); }
  catch (e) { setStatus(`Sync failed: ${e.message}`); }
  syncBusy = false;
  if (syncDirty) { syncDirty = false; syncSoon(); }
}
function syncSoon() {
  if (!sync || viewer) return;
  setStatus('Changes waiting to sync…');
  clearTimeout(syncTimer); syncTimer = setTimeout(runSync, 4000);
}
addEventListener('online', syncSoon);

$('syncBtn').onclick = () => {
  const f = $('syncForm');
  $('syncProfile').replaceChildren(...store.profiles.map(p => el('option', { value: p.id, textContent: p.name })));
  for (const [k, v] of Object.entries(sync || { branch: 'main', path: 'shared.json', profile: data.id })) if (f.elements[k]) f.elements[k].value = v;
  $('syncMsg').textContent = ''; $('syncOff').hidden = !sync;
  f.elements.owner.focus();
  $('syncDlg').showModal();
};
$('syncCancel').onclick = () => $('syncDlg').close();
$('syncOff').onclick = () => {
  sync = null; clearTimeout(syncTimer); fileSha = null; lastPushed = '';
  try { localStorage.removeItem(SYNC_KEY); } catch (e) {}
  setStatus(''); $('syncDlg').close();
};
$('syncForm').onsubmit = async e => {
  e.preventDefault();
  const cfg = Object.fromEntries([...new FormData($('syncForm'))].map(([k, v]) => [k, v.trim()]));
  const previous = sync;
  sync = cfg; fileSha = null; lastPushed = '';
  $('syncMsg').textContent = 'Checking…';
  try {
    await pushShared(true);
    try { localStorage.setItem(SYNC_KEY, JSON.stringify(cfg)); } catch (err) {}
    setStatus(`Synced ${new Date().toLocaleTimeString()}`); $('syncDlg').close();
  } catch (err) { sync = previous; $('syncMsg').textContent = `Could not sync: ${err.message}`; }
};

$('publish').onclick = async () => {
  if (!confirm(`Create a shareable snapshot of "${data.name}"?\n\nIt becomes a single file (inventory-view.html). Anyone who gets that file or its link can read everything in it. Owner and Notes fields are left out.`)) return;
  const copy = publicCopy(data);
  const snapshot = JSON.stringify({ current: copy.id, profiles: [copy], updated: new Date().toISOString() }).replace(/</g, '\\u003c');
  let page;
  try {
    const r = await fetch(location.href.split(/[?#]/)[0], { cache: 'no-store' });
    if (!r.ok) throw new Error('not served');
    page = await r.text();
  } catch (e) { page = '<!DOCTYPE html>\n' + document.documentElement.outerHTML; }
  const slot = /(<script id="snapshot"[^>]*>)[\s\S]*?(<\/script>)/;
  if (!slot.test(page)) { alert('Could not build the snapshot.'); return; }
  download('inventory-view.html', page.replace(slot, (m, open, close) => open + snapshot + close), 'text/html');
};

$('importBtn').onclick = () => $('importFile').click();
$('importFile').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const incoming = upgrade(JSON.parse(await file.text()));
    if (!incoming) throw new Error('bad file');
    if (confirm('Replace ALL profiles with this backup?')) {
      store = incoming; switchProfile(store.current);
    }
  } catch (err) { alert('That is not a valid inventory backup.'); }
  e.target.value = '';
};

const SHAPES = {
  '4':        { w: 0.95, h: 1.75, d: 0.72, across: 2, color: 0x1c2838, tempTxt: '4 °C' },
  '-20':      { w: 1.05, h: 1.92, d: 0.82, across: 2, color: 0x172233, tempTxt: '-20 °C' },
  '-80':      { w: 1.35, h: 1.96, d: 0.92, across: 3, color: 0x131d2d, tempTxt: '-80 °C' },
  'chest-20': { w: 1.78, h: 0.96, d: 0.94, across: 2, chest: true, color: 0x162436, tempTxt: '-20 °C CHEST' },
  'chest-80': { w: 1.98, h: 1.02, d: 1.02, across: 2, chest: true, color: 0x111a2c, tempTxt: '-80 °C CHEST' },
  combo:      { w: 1.05, h: 1.94, d: 0.82, across: 2, color: 0x172233, tempTxt: '4 / -20 °C' }
};
const shapeOf = unit => {
  const base = SHAPES[unit.temp] || SHAPES[unit.name.toLowerCase().includes('chest') ? (unit.name.includes('80') ? 'chest-80' : 'chest-20') : unit.name.includes('80') ? '-80' : unit.name.includes('4 °C') ? '4' : '-20'];
  const mn = String(unit.modelNo || '').toLowerCase();
  if (!mn) return base;
  const mod = { ...base, modelNo: unit.modelNo };
  if (/chest|fc\d|mdf-c|dw-86w/.test(mn)) { mod.chest = true; mod.w = Math.max(base.w, 1.85); mod.h = 1.0; mod.d = 0.98; }
  if (/double|twin|728|f740|tsx700|2-door/.test(mn)) { mod.w = Math.max(mod.w, 1.55); mod.across = 3; mod.doubleDoor = true; }
  if (/tsx|cryocube|mdf|dw-86|ult|-80/.test(mn)) { mod.ult = true; mod.color = 0x101c2e; }
  if (/glass|hyc|chrom/.test(mn)) { mod.glass = true; }
  return mod;
};

function findSelectedBox() {
  for (const u of data.units) for (const s of u.sections) for (const b of s.boxes) if (b.id === boxId) return { u, s, b };
  return null;
}

$('btnMap3d').onclick = () => { viewMode3D = 'map'; update3D(); };
$('btnUnit3d').onclick = () => { viewMode3D = 'unit'; update3D(); };
$('mode3d').onclick = () => {
  viewMode3D = viewMode3D === 'box' ? 'unit' : 'box';
  update3D();
};

function cabinetsFor(kind) {
  const savedShelves = data.stockShelves?.[kind] || [];
  const list = data[kind] || [];
  const used = list.map(i => i.location).filter(l => l && !savedShelves.includes(l));
  const names = [...savedShelves, ...new Set(used)];
  if (list.some(i => !i.location)) names.push('General Cabinet');
  return names.map(name => ({ key: `${kind === 'chemicals' ? 'c' : 'e'}:${name}`, kind, name, items: list.filter(i => (i.location || 'General Cabinet') === name) }));
}

function defaultFloorplan(nodes) {
  const out = {};
  const units = nodes.filter(n => n.type === 'unit');
  const cabs = nodes.filter(n => n.type !== 'unit');
  const placeRow = (arr, z) => {
    const gap = 0.65;
    const totalW = arr.reduce((s, n) => s + n.w, 0) + Math.max(0, arr.length - 1) * gap;
    let cx = -totalW / 2;
    arr.forEach(n => {
      out[n.key] = { x: +(cx + n.w / 2).toFixed(2), z, rot: 0 };
      cx += n.w + gap;
    });
  };
  placeRow(units, cabs.length ? -1.4 : 0);
  placeRow(cabs, units.length ? 1.4 : 0);
  return out;
}

const LANDMARK_SPECS = {
  fume:    { label: 'Fume Hood', w: 1.5, d: 0.85 },
  pcr:     { label: 'PCR Bench', w: 1.6, d: 0.78 },
  bsc:     { label: 'Biosafety Cab', w: 1.45, d: 0.82 },
  bench:   { label: 'Wet Bench', w: 2.0, d: 0.85 },
  sink:    { label: 'Sink', w: 0.9, d: 0.7 },
  door:    { label: 'Doorway', w: 1.1, d: 0.25 },
  wall:    { label: 'Lab Wall', w: 2.6, d: 0.16 },
  wallcab: { label: 'Wall Cabinet', w: 1.4, d: 0.42 },
  scope:   { label: 'Microscope', w: 1.35, d: 0.8 },
  island:  { label: 'Island Bench', w: 2.4, d: 1.0 },
  column:  { label: 'Column', w: 0.45, d: 0.45 },
  stool:   { label: 'Stool', w: 0.45, d: 0.45 },
  shelf:   { label: 'Overhead Shelf', w: 2.0, d: 0.35 },
  undercab:{ label: 'Under-bench Unit', w: 0.6, d: 0.6 }
};

function roomsOf() {
  const r = (data.rooms ||= [{ id: 'r1', name: 'Room 1' }]);
  if (roomId !== '__all' && !r.some(x => x.id === roomId)) roomId = r[0].id;
  return r;
}
const validRoom = id => (roomsOf().some(r => r.id === id) ? id : roomsOf()[0].id);
function fillRooms() {
  $('roomSel').replaceChildren(...roomsOf().map(r => el('option', { value: r.id, textContent: r.name })), el('option', { value: '__all', textContent: 'All rooms (side by side)' }));
  $('roomSel').value = roomId;
}
if ($('roomSel')) $('roomSel').onchange = e => { roomId = e.target.value; update3D(); };
if ($('roomAdd')) $('roomAdd').onclick = () => {
  const n = ask('Room name'); if (!n) return;
  const rooms = roomsOf(), room = { id: uid(), name: n };
  if (rooms.some(r => r.assembly)) {
    const posed = roomLayout(rooms, true);
    const right = Math.max(...posed.map(r => r.cx + (Math.abs(Math.cos(r.rot)) * r.w + Math.abs(Math.sin(r.rot)) * r.d) / 2));
    room.assembly = { x: right + 0.14 + 6, z: 0, rot: 0 };
  }
  rooms.push(room); roomId = room.id; save(); render();
};
function single() { if (roomId !== '__all') return true; alert('Pick a single room first.'); return false; }
function roomDims() { const r = roomsOf().find(x => x.id === roomId) || {}; return { w: r.w || 12, d: r.d || 7.6 }; }
function roomLayout(list, allRooms = false) {
  const g = 0.14, total = list.reduce((s, r) => s + (r.w || 12), 0) + g * (list.length - 1);
  let x = -total / 2;
  return list.map(r => {
    const w = r.w || 12, d = r.d || 7.6, legacyX = x + w / 2; x += w + g;
    const pose = r.assembly || {};
    const px = Number.isFinite(pose.x) ? pose.x : legacyX, pz = Number.isFinite(pose.z) ? pose.z : 0, rot = Number.isFinite(pose.rot) ? pose.rot : 0;
    return { id: r.id, name: r.name, w, d, cx: allRooms ? px : 0, cz: allRooms ? pz : 0, rot };
  });
}
if ($('roomSize')) $('roomSize').onclick = () => {
  if (!single()) return;
  const r = roomsOf().find(x => x.id === roomId), v = ask('Room size in metres: width x depth', `${r.w || 12} x ${r.d || 7.6}`);
  if (!v) return;
  const m = String(v).match(/(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)/);
  if (!m) { alert('Type it like 14 x 8'); return; }
  r.w = Math.min(40, Math.max(3, +m[1])); r.d = Math.min(40, Math.max(3, +m[2])); save(); render();
};
if ($('roomRen')) $('roomRen').onclick = () => { if (!single()) return; const r = roomsOf().find(x => x.id === roomId), n = ask('New name', r.name); if (!n) return; r.name = n; save(); render(); };
if ($('roomDel')) $('roomDel').onclick = () => {
  if (!single()) return;
  const l = roomsOf();
  if (l.length < 2) { alert('Keep at least one room.'); return; }
  if (!confirm('Delete this room? Its fixtures move to the first remaining room.')) return;
  const deleted = roomId;
  l.splice(l.findIndex(x => x.id === roomId), 1);
  if (Array.isArray(data.roomLinks)) data.roomLinks = data.roomLinks.filter(link => link && link.roomA !== deleted && link.roomB !== deleted);
  roomId = l[0].id; save(); render();
};

function getProfileFloorNodes() {
  const nodes = [
    ...data.units.map(u => {
      const m = shapeOf(u);
      return { key: 'u:' + u.id, type: 'unit', label: u.name, w: m.w, d: m.d, unit: u, model: m };
    }),
    ...cabinetsFor('chemicals').map(c => ({ key: c.key, type: 'chemicals', label: c.name, w: 1.25, d: 0.72, cab: c })),
    ...cabinetsFor('equipment').map(c => ({ key: c.key, type: 'equipment', label: c.name, w: 1.25, d: 0.72, cab: c }))
  ];
  const defs = {};
  nodes.forEach(n => { n.room = validRoom(data.roomOf?.[n.key]); });
  roomsOf().forEach(r => Object.assign(defs, defaultFloorplan(nodes.filter(n => n.room === r.id))));
  const saved = data.floorplan || {};
  nodes.forEach(n => {
    const p = saved[n.key] || defs[n.key];
    n.x = p.x; n.z = p.z; n.rot = p.rot || 0;
  });
  (data.landmarks || []).forEach(lm => {
    const sp = LANDMARK_SPECS[lm.kind] || LANDMARK_SPECS.bench;
    nodes.push({ key: 'lm:' + lm.id, type: 'landmark', lmKind: lm.kind, id: lm.id, label: lm.label || sp.label, w: sp.w, d: sp.d, x: lm.x, z: lm.z, rot: lm.rot || 0, room: validRoom(lm.room) });
  });
  return nodes;
}

function update3D() {
  const showRooms = tab === 'reagents' && viewMode3D === 'map';
  if ($('roomBar')) $('roomBar').style.display = showRooms ? '' : 'none';
  if (showRooms && $('roomSel')) fillRooms();
  const unit = data.units.find(u => u.id === unitId);
  const foundBox = findSelectedBox();
  const q = $('search').value.trim().toLowerCase();

  if (viewMode3D === 'map') {
    const allNodes = getProfileFloorNodes(), all = roomId === '__all';
    const nodes = all ? allNodes : allNodes.filter(n => n.room === roomId);
    const rooms = roomLayout(all ? roomsOf() : roomsOf().filter(r => r.id === roomId), all).map(L => ({ ...L, nodes: allNodes.filter(n => n.room === L.id) }));
    $('btnMap3d').hidden = false;
    $('btnUnit3d').hidden = false;
    $('btnMap3d').classList.add('active');
    $('btnUnit3d').classList.remove('active');
    $('mode3d').hidden = true;
    $('door').hidden = false;
    $('view3dTitle').textContent = `Full Lab 3D Map // ${data.name} · ${all ? 'All rooms' : roomsOf().find(r => r.id === roomId).name} (${nodes.length} fixtures)`;
    $('view3dHint').textContent = 'Full Lab 3D Map for this profile: Click Floorplan to arrange units/cabinets · Click any box, bottle, or crate to jump straight to it.';
    window.drawFullMap3D?.({ rooms, nodes, roomLinks: all ? (data.roomLinks || []) : [], activeUnitId: unitId, selected: boxId, hitPos: hit, searchQ: q });
    render3dNav(unit, foundBox);
    return;
  }

  $('btnMap3d').hidden = false;
  $('btnUnit3d').hidden = false;
  $('btnMap3d').classList.remove('active');
  $('btnUnit3d').classList.add('active');

  if (tab !== 'reagents') {
    $('mode3d').hidden = true;
    $('door').hidden = false;
    const cabs = cabinetsFor(tab);
    $('view3dTitle').textContent = tab === 'chemicals' ? '3D Chemical Storage Cabinets' : '3D Equipment & Supply Cabinets';
    $('view3dHint').textContent = 'Drag to orbit · Switch to Full Lab 3D Map to see fridges & cabinets together · Click any 3D bottle or supply item to edit.';
    window.drawStock3D?.(tab, cabs.map(c => c.name), data[tab] || [], q);
    render3dNav(unit, foundBox);
    return;
  }

  if (!foundBox && viewMode3D === 'box') viewMode3D = 'unit';
  const modeBtn = $('mode3d');
  modeBtn.hidden = !foundBox;
  modeBtn.textContent = viewMode3D === 'box' ? '← Back to Cryo-Unit' : 'Inspect Box Tubes in 3D';
  $('door').hidden = viewMode3D === 'box';
  $('view3dHint').textContent = viewMode3D === 'box'
    ? 'Inspecting 3D cryo-vials · Click any slot or vial to edit metadata.'
    : 'Drag to orbit · Click a 3D box (or switch to Full Lab 3D Map to view the whole lab).';
  $('view3dTitle').textContent = viewMode3D === 'box' && foundBox
    ? `3D Cryo-Box // ${foundBox.b.name} (${foundBox.b.size}×${foundBox.b.size})`
    : `3D Cryo-Chamber${unit ? ' // ' + unit.name : ''}`;

  window.draw3D?.({
    mode: viewMode3D,
    unit,
    model: unit && shapeOf(unit),
    selected: boxId,
    hitPos: hit,
    foundBox: viewMode3D === 'box' ? foundBox : null,
    searchQ: q
  });
  render3dNav(unit, foundBox);
}

function render3dNav(unit, foundBox) {
  const nav = $('hud3dNav');
  if (!nav) return;
  if (tab !== 'reagents') { nav.replaceChildren(); return; }
  const items = [
    el('button', { type: 'button', textContent: 'Lab Map', className: viewMode3D === 'map' ? 'active' : '',
      onclick: () => { viewMode3D = 'map'; update3D(); } })
  ];
  if (unit) {
    items.push(el('span', { className: 'sep', textContent: '›' }));
    items.push(el('button', { type: 'button', textContent: unit.name, className: viewMode3D === 'unit' && !foundBox ? 'active' : '',
      onclick: () => { viewMode3D = 'unit'; boxId = null; render(); } }));
  }
  if (foundBox) {
    items.push(el('span', { className: 'sep', textContent: '›' }));
    items.push(el('button', { type: 'button', textContent: foundBox.b.name, className: viewMode3D === 'box' ? 'active' : '',
      onclick: () => { viewMode3D = 'box'; update3D(); } }));
    if (!viewer) {
      const nextFree = allPositions(foundBox.b).find(p => !foundBox.b.items[p]);
      if (nextFree) {
        items.push(el('button', { type: 'button', textContent: `+ Quick Catalog (${label(nextFree)})`, className: 'primary',
          onclick: () => openForm(foundBox.b, [nextFree]) }));
      }
    }
  }
  nav.replaceChildren(...items);
}
window.update3D = update3D;
window.pick3D = (uId, bId, focusUnit) => {
  if (tab !== 'reagents') tab = 'reagents';
  if (uId) unitId = uId;
  boxId = bId ?? null;
  hit = null;
  if (focusUnit && viewMode3D === 'map') viewMode3D = 'unit';
  render();
};
window.pickStockItem3D = (kind, item) => {
  if (tab !== kind) { tab = kind; render(); }
  openStock(kind, item);
};

/* ---- Custom 2D Room Floorplan & Landmarks Editor ---- */
(function () {
  const cv = $('floorCv'), ctx = cv.getContext('2d'), info = $('floorSelInfo'), delBtn = $('lmDel'), dupBtn = $('lmDup'), renBtn = $('lmRen'), snapChk = $('floorSnap');
  let draft = [], selKey = null, dragging = null;
  const vis = () => draft.filter(n => n.room === roomId);
  const W = cv.width, H = cv.height; let SCALE = 46;
  const toPx = (x, z) => [W / 2 + x * SCALE, H / 2 + z * SCALE];
  const toWorld = (px, py) => [(px - W / 2) / SCALE, (py - H / 2) / SCALE];
  function hitRotated(n, wx, wz) {
    const dx = wx - n.x, dz = wz - n.z, c = Math.cos(-(n.rot || 0)), s = Math.sin(-(n.rot || 0));
    const lx = c * dx - s * dz, lz = s * dx + c * dz;
    return Math.abs(lx) <= Math.max(n.w / 2, 0.22) && Math.abs(lz) <= Math.max(n.d / 2, 0.22);
  }

  /* Movement limits: a fixture's centre may go as far as keeps its whole (rotated) footprint inside its room.
     Coordinates are room-local metres with the room centred on 0,0 (same convention as the 3D map). */
  const dimsOf = id => { const r = roomsOf().find(x => x.id === id) || {}; return { w: r.w || 12, d: r.d || 7.6 }; };
  function nodeLimits(n, R) {
    const c = Math.abs(Math.cos(n.rot || 0)), s = Math.abs(Math.sin(n.rot || 0));
    const hx = (c * n.w + s * n.d) / 2, hz = (s * n.w + c * n.d) / 2;           // half-extents of the rotated footprint
    const lim = v => Math.floor(Math.max(0, v) * 1000 + 1e-6) / 1000;           // never negative; floored to 1 mm so it cannot poke through the wall
    return { x: lim(R.w / 2 - hx), z: lim(R.d / 2 - hz) };                      // 0 = object is as big as the room on that axis: pinned to centre
  }
  function clampToRoom(n, R = roomDims()) {
    const L = nodeLimits(n, R);
    n.x = Math.max(-L.x, Math.min(L.x, n.x));
    n.z = Math.max(-L.z, Math.min(L.z, n.z));
  }

  function drawPlan() {
    ctx.fillStyle = '#040812'; ctx.fillRect(0, 0, W, H);
    const R = roomDims(), [rx, ry] = toPx(-R.w / 2, -R.d / 2), rw = R.w * SCALE, rd = R.d * SCALE;
    ctx.fillStyle = 'rgba(12,22,38,.55)'; ctx.fillRect(rx, ry, rw, rd);
    /* 0.5m minor + 1m major architectural grid */
    for (let x = -R.w / 2; x <= R.w / 2 + 1e-4; x += 0.5) {
      const [px] = toPx(x, 0), major = Math.abs(x % 1) < 1e-4;
      ctx.strokeStyle = major ? 'rgba(76,201,255,.16)' : 'rgba(76,201,255,.06)';
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, ry); ctx.lineTo(px, ry + rd); ctx.stroke();
    }
    for (let z = -R.d / 2; z <= R.d / 2 + 1e-4; z += 0.5) {
      const [, py] = toPx(0, z), major = Math.abs(z % 1) < 1e-4;
      ctx.strokeStyle = major ? 'rgba(76,201,255,.16)' : 'rgba(76,201,255,.06)';
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(rx, py); ctx.lineTo(rx + rw, py); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(76,201,255,.78)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.strokeRect(rx, ry, rw, rd); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(76,201,255,.7)'; ctx.font = '10px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(`${R.w} m`, rx + rw / 2, Math.max(12, ry - 3));
    ctx.save(); ctx.translate(Math.max(12, rx - 5), ry + rd / 2); ctx.rotate(-Math.PI / 2);
    ctx.fillText(`${R.d} m`, 0, 0); ctx.restore();

    vis().forEach(n => {
      const [px, py] = toPx(n.x, n.z);
      const pw = n.w * SCALE, pd = n.d * SCALE;
      const col = n.type === 'unit' ? '#4cc9ff' : n.type === 'chemicals' ? '#ffc46b' : n.type === 'equipment' ? '#7f8cff' : '#39ff88';
      ctx.save(); ctx.translate(px, py); ctx.rotate(n.rot);
      ctx.fillStyle = n.key === selKey ? 'rgba(255,43,214,.26)' : n.type === 'landmark' ? 'rgba(18,38,32,.84)' : 'rgba(20,34,58,.88)';
      ctx.strokeStyle = n.key === selKey ? '#ff2bd6' : col;
      ctx.lineWidth = n.key === selKey ? 2.5 : 1.5;
      if (n.type === 'landmark') ctx.setLineDash([4, 3]);
      ctx.fillRect(-pw / 2, -pd / 2, pw, pd); ctx.strokeRect(-pw / 2, -pd / 2, pw, pd);
      ctx.setLineDash([]);
      /* Front-facing edge + directional chevron */
      ctx.fillStyle = n.key === selKey ? '#ff2bd6' : col;
      ctx.fillRect(-pw / 2 + 3, pd / 2 - 3.5, Math.max(4, pw - 6), 3);
      ctx.beginPath(); ctx.moveTo(0, pd / 2 + 5); ctx.lineTo(-4, pd / 2); ctx.lineTo(4, pd / 2); ctx.closePath(); ctx.fill();
      if (n.lmKind === 'door') {
        ctx.strokeStyle = 'rgba(57,255,136,.5)'; ctx.lineWidth = 1; ctx.beginPath();
        ctx.arc(-pw / 2, pd / 2, pw * 0.75, 0, Math.PI / 2); ctx.stroke();
      }
      ctx.fillStyle = '#e6f0ff'; ctx.font = '10.5px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(n.label.slice(0, 14), 0, 0, Math.max(12, pw - 8));
      ctx.restore();
    });
    const sel = draft.find(n => n.key === selKey);
    const isLm = !!(sel && sel.type === 'landmark');
    delBtn.disabled = !isLm;
    if (dupBtn) dupBtn.disabled = !isLm;
    if (renBtn) renBtn.disabled = !isLm;
    info.textContent = sel ? `${sel.label} (${sel.w}×${sel.d}m) · (${sel.x.toFixed(2)}m, ${sel.z.toFixed(2)}m) · ${Math.round(sel.rot * 180 / Math.PI)}°` : 'Drag fixtures · R rotate · Arrows nudge · Dbl-click landmark to rename';
  }

  $('floorBtn').onclick = () => {
    if (!single()) return;
    { const R = roomDims(); SCALE = Math.min(46, (W - 28) / R.w, (H - 28) / R.d); }
    draft = getProfileFloorNodes().map(n => ({ ...n }));
    selKey = vis()[0]?.key || null;
    $('moveRoom')?.replaceChildren(el('option', { value: '', textContent: 'Move selected to…' }), ...roomsOf().filter(r => r.id !== roomId).map(r => el('option', { value: r.id, textContent: r.name })));
    drawPlan();
    $('floorDlg').showModal();
  };
  $('lmAdd').onclick = () => {
    const kind = $('lmType').value, sp = LANDMARK_SPECS[kind];
    const id = uid(), key = 'lm:' + id;
    draft.push({ key, type: 'landmark', lmKind: kind, id, label: sp.label, w: sp.w, d: sp.d, x: 0, z: 0, rot: 0, room: roomId });
    selKey = key;
    drawPlan();
  };
  if (dupBtn) dupBtn.onclick = () => {
    const s = draft.find(n => n.key === selKey && n.type === 'landmark');
    if (!s) return;
    const id = uid(), key = 'lm:' + id, copy = { ...s, id, key, x: s.x + 0.4, z: s.z + 0.4 };
    clampToRoom(copy, dimsOf(copy.room));
    draft.push(copy); selKey = key; drawPlan();
  };
  if (renBtn) renBtn.onclick = () => {
    const s = draft.find(n => n.key === selKey && n.type === 'landmark');
    if (!s) return;
    const n = ask('Landmark label', s.label);
    if (n) { s.label = n; drawPlan(); }
  };
  $('lmDel').onclick = () => {
    const idx = draft.findIndex(n => n.key === selKey && n.type === 'landmark');
    if (idx === -1) return;
    draft.splice(idx, 1);
    selKey = draft[0]?.key || null;
    drawPlan();
  };
  $('floorRot').onclick = () => {
    const s = draft.find(n => n.key === selKey);
    if (!s) return;
    s.rot = ((Math.round(s.rot / (Math.PI / 2)) + 1) % 4) * (Math.PI / 2);
    clampToRoom(s, dimsOf(s.room));   // the rotated footprint may now cross a wall
    drawPlan();
  };
  $('floorReset').onclick = () => {
    const inv = draft.filter(n => n.type !== 'landmark' && n.room === roomId);
    const defs = defaultFloorplan(inv);
    inv.forEach(n => { n.x = defs[n.key].x; n.z = defs[n.key].z; n.rot = 0; });
    drawPlan();
  };
  if ($('moveRoom')) $('moveRoom').onchange = e => {
    const s = draft.find(n => n.key === selKey);
    if (s && e.target.value) { s.room = e.target.value; clampToRoom(s, dimsOf(s.room)); selKey = vis()[0]?.key || null; drawPlan(); }
    e.target.value = '';
  };
  $('floorCancel').onclick = () => $('floorDlg').close();
  $('floorForm').onsubmit = () => {
    if (viewer) return;
    const fp = {}, lms = [], ro = {};
    draft.forEach(n => {
      if (n.type === 'landmark') lms.push({ id: n.id, kind: n.lmKind, label: n.label, x: n.x, z: n.z, rot: n.rot, room: n.room });
      else { fp[n.key] = { x: n.x, z: n.z, rot: n.rot }; ro[n.key] = n.room; }
    });
    data.floorplan = fp;
    data.roomOf = ro;
    data.landmarks = lms;
    viewMode3D = 'map';
    save(); render();
  };

  cv.onpointerdown = e => {
    const r = cv.getBoundingClientRect();
    const px = (e.clientX - r.left) * (W / r.width), py = (e.clientY - r.top) * (H / r.height);
    const [wx, wz] = toWorld(px, py);
    const hitNode = [...vis()].reverse().find(n => hitRotated(n, wx, wz));
    if (hitNode) {
      selKey = hitNode.key;
      dragging = { node: hitNode, dx: hitNode.x - wx, dz: hitNode.z - wz };
      cv.setPointerCapture(e.pointerId);
      drawPlan();
    }
  };
  cv.ondblclick = () => { if (renBtn && !renBtn.disabled) renBtn.click(); };
  cv.onpointermove = e => {
    if (!dragging) return;
    const r = cv.getBoundingClientRect();
    const [wx, wz] = toWorld((e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height));
    const snap = v => snapChk?.checked ? Math.round(v * 4) / 4 : Math.round(v * 100) / 100;
    dragging.node.x = snap(wx + dragging.dx);
    dragging.node.z = snap(wz + dragging.dz);
    clampToRoom(dragging.node);
    drawPlan();
  };
  cv.onpointerup = cv.onpointercancel = () => { dragging = null; };
  $('floorDlg').addEventListener('keydown', e => {
    if (e.target?.closest?.('input, select, textarea')) return;
    const s = draft.find(n => n.key === selKey);
    if (!s) return;
    const step = e.shiftKey ? 0.5 : 0.1;
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); $('floorRot').click(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && s.type === 'landmark') { e.preventDefault(); delBtn.click(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); s.x -= step; clampToRoom(s, dimsOf(s.room)); drawPlan(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); s.x += step; clampToRoom(s, dimsOf(s.room)); drawPlan(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); s.z -= step; clampToRoom(s, dimsOf(s.room)); drawPlan(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); s.z += step; clampToRoom(s, dimsOf(s.room)); drawPlan(); }
  });
})();

/* ---- Whole-room assembly editor ---- */
(function () {
  const dlg = $('assemblyDlg'), form = $('assemblyForm'), cv = $('assemblyCv'), ctx = cv.getContext('2d');
  const roomSelect = $('assemblyRoom'), rotationLabel = $('assemblyRotationLabel');
  const W = cv.width, H = cv.height, sides = ['north', 'east', 'south', 'west'];
  let draftRooms = [], draftLinks = [], selectedId = null, dragging = null, snapPreview = null, scale = 1, originX = W / 2, originZ = H / 2;
  const SNAP_RANGE = 1.1, SNAP_LOCK = 0.08;
  const roomById = id => draftRooms.find(r => r.id === id);
  const poseOf = r => r.assembly || (r.assembly = { x: 0, z: 0, rot: 0 });
  const point = (r, x, z) => {
    const p = poseOf(r), c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0);
    return { x: p.x + c * x - s * z, z: p.z + s * x + c * z };
  };
  const vector = (r, x, z) => {
    const p = poseOf(r), c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0);
    return { x: c * x - s * z, z: s * x + c * z };
  };
  function corners(r) {
    return [[-r.w/2,-r.d/2],[r.w/2,-r.d/2],[r.w/2,r.d/2],[-r.w/2,r.d/2]].map(([x,z]) => point(r,x,z));
  }
  function wallAnchor(r, side, offset = 0) {
    const p = side === 'north' ? point(r, offset, -r.d/2) : side === 'south' ? point(r, offset, r.d/2) : side === 'west' ? point(r, -r.w/2, offset) : point(r, r.w/2, offset);
    const n = side === 'north' ? vector(r,0,-1) : side === 'south' ? vector(r,0,1) : side === 'west' ? vector(r,-1,0) : vector(r,1,0);
    return { ...p, nx:n.x, nz:n.z };
  }
  function wallOpeningEnds(r,side,width) {
    const half=width/2;
    return side==='north'?[point(r,-half,-r.d/2),point(r,half,-r.d/2)]:side==='south'?[point(r,-half,r.d/2),point(r,half,r.d/2)]:side==='west'?[point(r,-r.w/2,-half),point(r,-r.w/2,half)]:[point(r,r.w/2,-half),point(r,r.w/2,half)];
  }
  function wallEnds(r,side) {
    return side==='north'?[point(r,-r.w/2,-r.d/2),point(r,r.w/2,-r.d/2)]:side==='south'?[point(r,r.w/2,r.d/2),point(r,-r.w/2,r.d/2)]:side==='west'?[point(r,-r.w/2,r.d/2),point(r,-r.w/2,-r.d/2)]:[point(r,r.w/2,-r.d/2),point(r,r.w/2,r.d/2)];
  }
  function fitView() {
    if (!draftRooms.length) return;
    const pts = draftRooms.flatMap(corners), xs = pts.map(p=>p.x), zs = pts.map(p=>p.z);
    const minX=Math.min(...xs)-1, maxX=Math.max(...xs)+1, minZ=Math.min(...zs)-1, maxZ=Math.max(...zs)+1;
    const cx=(minX+maxX)/2, cz=(minZ+maxZ)/2;
    scale=Math.max(0.5,Math.min(36,(W-48)/Math.max(1,maxX-minX),(H-48)/Math.max(1,maxZ-minZ)));
    originX=W/2-cx*scale; originZ=H/2-cz*scale;
  }
  const px = p => [originX+p.x*scale, originZ+p.z*scale];
  function hitPolygon(p, poly) {
    const [x,y]=px(p); let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
      const [xi,yi]=px(poly[i]), [xj,yj]=px(poly[j]);
      if(((yi>y)!==(yj>y)) && x<(xj-xi)*(y-yi)/(yj-yi)+xi) inside=!inside;
    }
    return inside;
  }
  function wallOverlap(a, wallA, b, wallB) {
    const endsA = wallEnds(a, wallA), endsB = wallEnds(b, wallB);
    const A = wallAnchor(a, wallA, 0), B = wallAnchor(b, wallB, 0);
    if (A.nx * B.nx + A.nz * B.nz > -0.96) return null;
    const normalDist = Math.abs((B.x - A.x) * A.nx + (B.z - A.z) * A.nz);
    if (normalDist > 0.35) return null;
    const dx = endsA[1].x - endsA[0].x, dz = endsA[1].z - endsA[0].z, lenA = Math.hypot(dx, dz);
    if (lenA < 0.1) return null;
    const tx = dx / lenA, tz = dz / lenA;
    const proj = p => (p.x - A.x) * tx + (p.z - A.z) * tz;
    const a0 = -lenA / 2, a1 = lenA / 2;
    const b0 = Math.min(proj(endsB[0]), proj(endsB[1])), b1 = Math.max(proj(endsB[0]), proj(endsB[1]));
    const ov0 = Math.max(a0, b0), ov1 = Math.min(a1, b1), overlap = ov1 - ov0;
    if (overlap < 0.6) return null;
    const mid = (ov0 + ov1) / 2;
    const mx = A.x + tx * mid, mz = A.z + tz * mid;
    const lenB = Math.hypot(endsB[1].x - endsB[0].x, endsB[1].z - endsB[0].z);
    const tbx = (endsB[1].x - endsB[0].x) / lenB, tbz = (endsB[1].z - endsB[0].z) / lenB;
    const offsetB = (mx - B.x) * tbx + (mz - B.z) * tbz;
    return { offsetA: mid, offsetB, overlap, normalDist };
  }
  function linkAligned(link) {
    const a=roomById(link.roomA), b=roomById(link.roomB); if(!a||!b) return false;
    return !!wallOverlap(a, link.wallA, b, link.wallB);
  }
  function findTouchingPair(preferA, preferB) {
    let best = null;
    for (let i = 0; i < draftRooms.length; i++) for (let j = i + 1; j < draftRooms.length; j++) {
      const ra = draftRooms[i], rb = draftRooms[j];
      for (const wa of sides) for (const wb of sides) {
        const ov = wallOverlap(ra, wa, rb, wb);
        if (!ov) continue;
        const matchPref = (ra.id === preferA && rb.id === preferB) || (ra.id === preferB && rb.id === preferA);
        const score = ov.normalDist - (matchPref ? 1 : 0) - ov.overlap * 0.01;
        if (!best || score < best.score) best = { roomA: ra.id, wallA: wa, roomB: rb.id, wallB: wb, ...ov, score };
      }
    }
    return best;
  }
  function drawLinks() {
    draftLinks.forEach(link=>{
      const a=roomById(link.roomA), b=roomById(link.roomB); if(!a||!b) return;
      const A=wallAnchor(a,link.wallA,link.offsetA||0), B=wallAnchor(b,link.wallB,link.offsetB||0), [ax,az]=px(A), [bx,bz]=px(B);
      const color=link.type==='corridor'?'#39ff88':'#4cc9ff', width=Math.max(0.8,Math.min(3,Number(link.width)||1.2));
      ctx.save(); ctx.strokeStyle=color; ctx.lineWidth=link.type==='corridor'?Math.max(2,width*scale*0.35):2.5; ctx.setLineDash(link.type==='corridor'?[]:[5,4]);
      ctx.beginPath(); ctx.moveTo(ax,az); ctx.lineTo(bx,bz); ctx.stroke(); ctx.restore();
      if(link.type==='door') for(const [r,side] of [[a,link.wallA],[b,link.wallB]]) {
        const [p1,p2]=wallOpeningEnds(r,side,width),[x1,y1]=px(p1),[x2,y2]=px(p2);
        ctx.save();ctx.strokeStyle=color;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.restore();
      }
    });
  }
  function drawSnapPreview() {
    if(!snapPreview)return;
    for(const [r,side] of [[snapPreview.moving,snapPreview.movingSide],[snapPreview.other,snapPreview.otherSide]]) {
      const ends=wallEnds(r,side),[x1,y1]=px(ends[0]),[x2,y2]=px(ends[1]);
      ctx.save();ctx.globalAlpha=0.55+snapPreview.strength*0.45;ctx.strokeStyle='#ffe66d';ctx.lineWidth=5+snapPreview.strength*3;ctx.lineCap='round';ctx.shadowColor='#ffe66d';ctx.shadowBlur=8;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.restore();
    }
  }
  function render(fit=false) {
    if(fit) fitView();
    ctx.fillStyle='#040812'; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='rgba(76,201,255,.1)'; ctx.lineWidth=1;
    const grid=Math.max(12,scale); for(let x=originX%grid;x<W;x+=grid){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();} for(let y=originZ%grid;y<H;y+=grid){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    draftRooms.forEach(r=>{
      const poly=corners(r), [cx,cz]=px({x:poseOf(r).x,z:poseOf(r).z});
      ctx.beginPath(); poly.forEach((p,i)=>{const [x,y]=px(p);i?ctx.lineTo(x,y):ctx.moveTo(x,y);}); ctx.closePath();
      ctx.fillStyle=r.id===selectedId?'rgba(255,43,214,.22)':'rgba(20,34,58,.82)'; ctx.strokeStyle=r.id===selectedId?'#ff2bd6':'#4cc9ff'; ctx.lineWidth=r.id===selectedId?3:2; ctx.fill(); ctx.stroke();
      ctx.fillStyle='#e6f0ff'; ctx.font='600 12px ui-monospace,Consolas,monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(r.name||'Room',cx,cz-7); ctx.font='10px ui-monospace,Consolas,monospace'; ctx.fillStyle='#8fa3bf'; ctx.fillText(`${r.w} × ${r.d} m`,cx,cz+9);
      /* Local N / E / S / W wall labels inside the room so rotated walls stay unambiguous */
      ctx.font='700 10px ui-monospace,Consolas,monospace';
      for (const [side, lx, lz] of [['N',0,-r.d/2],['E',r.w/2,0],['S',0,r.d/2],['W',-r.w/2,0]]) {
        const wPos=point(r,lx,lz), nVec=vector(r,lx===0?0:-Math.sign(lx),lz===0?0:-Math.sign(lz));
        const [wx,wy]=px(wPos);
        ctx.fillStyle=side==='N'?'#4cc9ff':'rgba(230,240,255,.72)';
        ctx.fillText(side, wx+nVec.x*11, wy+nVec.z*11);
      }
    });
    drawSnapPreview(); drawLinks();
    /* Global Compass Rose (top-right) */
    {
      const rx = W - 44, ry = 44, rr = 22;
      ctx.save();
      ctx.fillStyle = 'rgba(6,12,24,.88)'; ctx.strokeStyle = 'rgba(76,201,255,.45)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(143,163,191,.4)';
      ctx.beginPath(); ctx.moveTo(rx - 10, ry); ctx.lineTo(rx + 10, ry); ctx.moveTo(rx, ry - 10); ctx.lineTo(rx, ry + 10); ctx.stroke();
      ctx.fillStyle = '#4cc9ff'; ctx.beginPath(); ctx.moveTo(rx, ry - 13); ctx.lineTo(rx - 4, ry - 3); ctx.lineTo(rx + 4, ry - 3); ctx.closePath(); ctx.fill();
      ctx.font = '700 10px ui-monospace,Consolas,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#4cc9ff'; ctx.fillText('N', rx, ry - 18);
      ctx.fillStyle = '#8fa3bf'; ctx.fillText('S', rx, ry + 17); ctx.fillText('E', rx + 16, ry); ctx.fillText('W', rx - 16, ry);
      ctx.restore();
    }
    const selected=roomById(selectedId), angle=selected?((Math.round((poseOf(selected).rot||0)*180/Math.PI)%360)+360)%360:0;
    rotationLabel.textContent=`${angle}°`;
    $('assemblyInfo').textContent=selected?`${selected.name} · centre (${poseOf(selected).x.toFixed(2)} m, ${poseOf(selected).z.toFixed(2)} m) · ${angle}°`:'Select a room to move or rotate it.';
    renderLinksList();
  }
  function renderLinksList() {
    const host=$('roomLinksList'); host.replaceChildren();
    draftLinks.forEach((link,i)=>{
      const a=roomById(link.roomA),b=roomById(link.roomB), aligned=linkAligned(link);
      const row=el('div',{className:'row',style:'margin:2px 0'});
      row.append(el('small',{textContent:`${a?.name||'?'}.${link.wallA} ↔ ${b?.name||'?'}.${link.wallB} · ${link.type} · ${link.width} m${link.type==='door'&&!aligned?' · walls not aligned':''}`,style:'margin-right:auto;color:var(--steel)'}));
      row.append(btn('Remove',()=>{draftLinks.splice(i,1);render(false);},'danger'));
      host.append(row);
    });
  }
  function syncRoomControls() {
    const opts=draftRooms.map(r=>el('option',{value:r.id,textContent:r.name}));
    roomSelect.replaceChildren(...opts.map(o=>o.cloneNode(true)));
    $('linkRoomA').replaceChildren(...opts.map(o=>o.cloneNode(true)));
    $('linkRoomB').replaceChildren(...opts.map(o=>o.cloneNode(true)));
    if(draftRooms.length>1){$('linkRoomB').selectedIndex=1;}
    if(selectedId) roomSelect.value=selectedId;
  }
  $('assembleRooms').onclick=()=>{
    if(viewer) return;
    const rooms=roomsOf(), poses=roomLayout(rooms,true);
    draftRooms=rooms.map(r=>({...r,assembly:{x:poses.find(p=>p.id===r.id).cx,z:poses.find(p=>p.id===r.id).cz,rot:poses.find(p=>p.id===r.id).rot}}));
    draftLinks=(Array.isArray(data.roomLinks)?data.roomLinks:[]).filter(l=>l&&l.roomA!==l.roomB&&sides.includes(l.wallA)&&sides.includes(l.wallB)&&(l.type==='door'||l.type==='corridor')&&rooms.some(r=>r.id===l.roomA)&&rooms.some(r=>r.id===l.roomB)).map(l=>({...l}));
    selectedId=draftRooms[0]?.id||null; syncRoomControls(); render(true); dlg.showModal();
  };
  roomSelect.onchange=()=>{selectedId=roomSelect.value;render(false);};
  function rotateSelected90(dir) {
    const r = roomById(selectedId); if (!r) return;
    const step = Math.PI / 2;
    const cur = Math.round((poseOf(r).rot || 0) / step);
    poseOf(r).rot = ((cur + dir) % 4) * step;
    applyRoomSnap(r, poseOf(r).x, poseOf(r).z);
    render(true);
  }
  $('assemblyRotL').onclick = () => rotateSelected90(-1);
  $('assemblyRotR').onclick = () => rotateSelected90(1);
  $('linkAuto').onclick = () => {
    const pair = findTouchingPair($('linkRoomA').value, $('linkRoomB').value);
    if (!pair) { alert('No touching walls found yet. Drag two rooms together until their shared walls snap yellow.'); return; }
    $('linkRoomA').value = pair.roomA; $('linkWallA').value = pair.wallA;
    $('linkRoomB').value = pair.roomB; $('linkWallB').value = pair.wallB;
    $('linkType').value = 'door';
  };
  $('linkAdd').onclick=()=>{
    const roomA=roomById($('linkRoomA').value),roomB=roomById($('linkRoomB').value); if(!roomA||!roomB||roomA===roomB){alert('Choose two different rooms.');return;}
    let wallA=$('linkWallA').value,wallB=$('linkWallB').value,type=$('linkType').value;
    let offsetA = 0, offsetB = 0;
    if (type === 'door') {
      let ov = wallOverlap(roomA, wallA, roomB, wallB);
      if (!ov) {
        const auto = findTouchingPair(roomA.id, roomB.id);
        if (auto && ((auto.roomA === roomA.id && auto.roomB === roomB.id) || (auto.roomA === roomB.id && auto.roomB === roomA.id))) {
          wallA = auto.roomA === roomA.id ? auto.wallA : auto.wallB;
          wallB = auto.roomA === roomA.id ? auto.wallB : auto.wallA;
          $('linkWallA').value = wallA; $('linkWallB').value = wallB;
          ov = wallOverlap(roomA, wallA, roomB, wallB);
        }
      }
      if (!ov) { alert('Those two rooms do not have touching walls yet. Drag them together until they snap, or choose Corridor.'); return; }
      offsetA = ov.offsetA; offsetB = ov.offsetB;
    }
    const width=Math.max(0.8,Math.min(Number($('linkWidth').value)||1.2,3,wallA==='north'||wallA==='south'?roomA.w:roomA.d,wallB==='north'||wallB==='south'?roomB.w:roomB.d));
    const link={id:uid(),roomA:roomA.id,wallA,offsetA,roomB:roomB.id,wallB,offsetB,type,width};
    draftLinks.push(link);render(false);
  };
  $('assemblyCancel').onclick=()=>dlg.close();
  form.onsubmit=()=>{
    if(viewer)return;
    const byId=new Map(draftRooms.map(r=>[r.id,r]));
    roomsOf().forEach(r=>{const d=byId.get(r.id);if(d)r.assembly={x:poseOf(d).x,z:poseOf(d).z,rot:poseOf(d).rot||0};});
    data.roomLinks=draftLinks.map(l=>({...l})); viewMode3D='map'; save(); render();
  };
  cv.onpointerdown=e=>{
    const rect=cv.getBoundingClientRect(),wx=(e.clientX-rect.left)*(W/rect.width),wz=(e.clientY-rect.top)*(H/rect.height),world={x:(wx-originX)/scale,z:(wz-originZ)/scale};
    const hit=[...draftRooms].reverse().find(r=>hitPolygon(world,corners(r)));
    if(!hit)return;
    selectedId=hit.id; const p=poseOf(hit); dragging={room:hit,dx:p.x-world.x,dz:p.z-world.z}; roomSelect.value=selectedId; cv.setPointerCapture(e.pointerId); render(false);
  };
  cv.onpointermove=e=>{
    if(!dragging)return; const rect=cv.getBoundingClientRect(),wx=(e.clientX-rect.left)*(W/rect.width),wz=(e.clientY-rect.top)*(H/rect.height),p=poseOf(dragging.room);
    const worldX=(wx-originX)/scale,worldZ=(wz-originZ)/scale;
    applyRoomSnap(dragging.room,worldX+dragging.dx,worldZ+dragging.dz); render(false);
  };
  function applyRoomSnap(moving,baseX,baseZ) {
    const p=poseOf(moving);p.x=baseX;p.z=baseZ;snapPreview=null;
    if(!$('assemblySnap').checked)return;
    const cosLimit=Math.cos(8*Math.PI/180); let best=null;
    const sidesOf=r=>[
      {name:'north',a:point(r,-r.w/2,-r.d/2),b:point(r,r.w/2,-r.d/2),n:vector(r,0,-1)},
      {name:'east',a:point(r,r.w/2,-r.d/2),b:point(r,r.w/2,r.d/2),n:vector(r,1,0)},
      {name:'south',a:point(r,r.w/2,r.d/2),b:point(r,-r.w/2,r.d/2),n:vector(r,0,1)},
      {name:'west',a:point(r,-r.w/2,r.d/2),b:point(r,-r.w/2,-r.d/2),n:vector(r,-1,0)}
    ];
    for(const other of draftRooms){if(other===moving)continue;for(const a of sidesOf(moving))for(const b of sidesOf(other)){
      const al=Math.hypot(a.b.x-a.a.x,a.b.z-a.a.z),bl=Math.hypot(b.b.x-b.a.x,b.b.z-b.a.z); if((a.n.x*b.n.x+a.n.z*b.n.z)>-cosLimit||al<0.01||bl<0.01)continue;
      const tx=(a.b.x-a.a.x)/al,tz=(a.b.z-a.a.z)/al,mx=(a.a.x+a.b.x)/2,mz=(a.a.z+a.b.z)/2,bx=(b.a.x+b.b.x)/2,bz=(b.a.z+b.b.z)/2;
      const normal=(bx-mx)*a.n.x+(bz-mz)*a.n.z, dot=(bx-mx)*tx+(bz-mz)*tz;
      const score=Math.hypot(normal,dot);
      if(score<=SNAP_RANGE&&(!best||score<best.score))best={score,dx:a.n.x*normal+tx*dot,dz:a.n.z*normal+tz*dot,movingSide:a.name,otherSide:b.name,other};
    }}
    if(!best)return;
    const t=Math.max(0,Math.min(1,(SNAP_RANGE-best.score)/(SNAP_RANGE-SNAP_LOCK))),strength=t*t*(3-2*t);
    snapPreview={moving,other:best.other,movingSide:best.movingSide,otherSide:best.otherSide,strength};
    p.x+=best.dx*strength;p.z+=best.dz*strength;
    if (best.score <= SNAP_RANGE * 0.6) {
      $('linkRoomA').value = moving.id; $('linkWallA').value = best.movingSide;
      $('linkRoomB').value = best.other.id; $('linkWallB').value = best.otherSide;
    }
  }
  cv.onpointerup=cv.onpointercancel=()=>{dragging=null;snapPreview=null;render(true);};
})();

/* ---- Sequence Quick-Search & Primer Pair Matcher ---- */
(function () {
  const dlg = $('seqDlg'), sqIn = $('sqInput'), sqOut = $('sqResults'), sqStats = $('sqStats');
  const ppF = $('ppFwd'), ppR = $('ppRev'), ppT = $('ppTpl'), ppOut = $('ppOut');

  const rc = s => [...s].reverse().map(c => COMP[c] || c).join('');
  const calcTm = q => {
    const n = (q.match(/[ACGT]/g) || []).length;
    if (n !== q.length || q.length < 8) return null;
    const gc = (q.match(/[GC]/g) || []).length;
    return q.length < 14 ? 2 * (q.length - gc) + 4 * gc : 64.9 + 41 * (gc - 16.4) / q.length;
  };
  const gcPct = q => q.length ? Math.round(100 * (q.match(/[GC]/g) || []).length / q.length) : 0;

  $('seqBtn').onclick = () => { dlg.showModal(); runSeqSearch(); runPrimerPair(); };
  $('seqClose').onclick = () => dlg.close();
  $('sqTab1').onclick = () => { $('sqTab1').classList.add('active'); $('sqTab2').classList.remove('active'); $('sqPanel1').hidden = false; $('sqPanel2').hidden = true; };
  $('sqTab2').onclick = () => { $('sqTab2').classList.add('active'); $('sqTab1').classList.remove('active'); $('sqPanel2').hidden = false; $('sqPanel1').hidden = true; };

  function findSeqMatches(query) {
    if (query.length < 6) return [];
    const rev = rc(query), hits = [];
    allItems().forEach(f => {
      const s = cleanSeq(f.item.seq || '');
      if (!s) return;
      let kind = '';
      if (s === query) kind = 'Exact match';
      else if (s === rev) kind = 'Exact reverse complement';
      else if (s.includes(query) || query.includes(s)) kind = 'Contains / Substring';
      else if (s.includes(rev) || rev.includes(s)) kind = 'Reverse-comp overlap';
      else if (query.length >= 12 && s.length >= 12) {
        for (let i = 0; i <= query.length - 12; i++) {
          const kmer = query.slice(i, i + 12);
          if (s.includes(kmer)) { kind = '≥12-nt overlap'; break; }
          if (s.includes(rc(kmer))) { kind = '≥12-nt RC overlap'; break; }
        }
      }
      if (kind) hits.push({ f, kind, seq: s });
    });
    return hits;
  }

  function runSeqSearch() {
    const q = cleanSeq(sqIn.value);
    if (!q) { sqStats.textContent = 'Enter ≥6 nt/aa to search sequences across all cryo-boxes.'; sqOut.replaceChildren(); return; }
    const tm = calcTm(q);
    sqStats.textContent = `Query: ${q.length} nt/aa · GC ${gcPct(q)}%${tm !== null ? ` · Tm ≈ ${tm.toFixed(1)} °C` : ''}`;
    const hits = findSeqMatches(q);
    if (!hits.length) {
      sqOut.replaceChildren(el('div', { textContent: 'No matching sequences found in current profile cryo-boxes.', style: 'color:var(--steel);font-size:12px' }));
      return;
    }
    sqOut.replaceChildren(...hits.map(({ f, kind, seq }) =>
      btn(`${f.item.name} [${kind}] → ${f.unit.name} / ${f.box.name} / ${label(f.pos)} (${seq.length} nt)`, () => { dlg.close(); goTo(f); }, 'link')
    ));
  }
  sqIn.oninput = runSeqSearch;

  function runPrimerPair() {
    const fSeq = cleanSeq(ppF.value), rSeq = cleanSeq(ppR.value), tpl = cleanSeq(ppT.value);
    if (!fSeq && !rSeq) { ppOut.textContent = 'Enter Forward and Reverse primers to check Tm compatibility, existing stock matches, and optional amplicon size.'; return; }
    const fTm = calcTm(fSeq), rTm = calcTm(rSeq);
    const fHits = findSeqMatches(fSeq), rHits = findSeqMatches(rSeq);
    const lines = [];
    if (fSeq) lines.push(`Forward (${fSeq.length} nt): GC ${gcPct(fSeq)}%${fTm !== null ? ` · Tm ${fTm.toFixed(1)} °C` : ''} · Stock: ${fHits.length ? fHits.map(h => `${h.f.item.name} (${h.f.box.name} ${label(h.f.pos)})`).join(', ') : 'Not found in stock'}`);
    if (rSeq) lines.push(`Reverse (${rSeq.length} nt): GC ${gcPct(rSeq)}%${rTm !== null ? ` · Tm ${rTm.toFixed(1)} °C` : ''} · Stock: ${rHits.length ? rHits.map(h => `${h.f.item.name} (${h.f.box.name} ${label(h.f.pos)})`).join(', ') : 'Not found in stock'}`);
    if (fTm !== null && rTm !== null) {
      const diff = Math.abs(fTm - rTm);
      const ta = (Math.min(fTm, rTm) - 3).toFixed(1);
      lines.push(`ΔTm = ${diff.toFixed(1)} °C (${diff <= 5 ? 'Compatible ✓' : '⚠ >5 °C mismatch'}) · Suggested Ta ≈ ${ta} °C`);
    }
    if (tpl && fSeq.length >= 10 && rSeq.length >= 10) {
      const fIdx = tpl.indexOf(fSeq), rRc = rc(rSeq), rIdx = tpl.indexOf(rRc);
      if (fIdx !== -1 && rIdx !== -1 && rIdx > fIdx) {
        lines.push(`Template binding: Amplicon = ${(rIdx + rRc.length) - fIdx} bp (pos ${fIdx + 1}..${rIdx + rRc.length})`);
      } else {
        lines.push('Template binding: Exact forward + reverse-complement pair not found in template.');
      }
    }
    ppOut.replaceChildren(...lines.map(t => el('div', { textContent: t, style: t.includes('Compatible') || t.includes('Amplicon') ? 'color:var(--gfp)' : t.includes('⚠') ? 'color:var(--warn)' : '' })));
  }
  ppF.oninput = ppR.oninput = ppT.oninput = runPrimerPair;
})();

function switchProfile(id) { openProfile(id); $('search').value = ''; save(); render(); }
function renderProfiles() {
  $('profile').replaceChildren(...store.profiles.map(p => el('option', { value: p.id, textContent: p.name })));
  $('profile').value = data.id;
  $('deleteProfile').disabled = store.profiles.length === 1;
  $('pubProfile').checked = !!data.public;
}
$('profile').onchange = () => switchProfile($('profile').value);
$('pubProfile').onchange = () => { data.public = $('pubProfile').checked; save(); };
$('addProfile').onclick = () => {
  const name = ask('Profile name (for example, the PI or lab name)'); if (!name) return;
  const p = { id: uid(), name, units: [] };
  store.profiles.push(p); switchProfile(p.id);
};
$('renameProfile').onclick = () => rename(data);
$('deleteProfile').onclick = () => {
  if (store.profiles.length === 1 || !confirm(`Delete the profile "${data.name}" and all its fridges and reagents?`)) return;
  store.profiles.splice(store.profiles.indexOf(data), 1); switchProfile(store.profiles[0].id);
};

function renderNote() {
  if (!viewer || !store.updated) return;
  $('viewNote').textContent = `View only · last updated ${new Date(store.updated).toLocaleString()}` + (SNAP ? '' : ' · refreshes automatically');
}
$('view3d').closest('.panel').classList.add('reagentonly'); $('results').classList.add('reagentonly');

let tab = 'reagents', stockEdit = null;
const UNITS = ['', 'g', 'kg', 'mL', 'L', 'bottles'];
const STOCK = {
  equipment: { title: 'Equipment & consumables', singular: 'Equipment item', add: '+ Add equipment',
    cats: ['Pipettes', 'Pipette tips', 'Tubes & falcons', 'Microplates & dishes', 'Glassware', 'Instruments', 'Gloves & PPE', 'Other'],
    fields: [['name', 'Name', 'text'], ['category', 'Category', 'cat'], ['qty', 'Quantity', 'number'], ['unit', 'Counted in', 'select', ['', 'pieces', 'packs', 'boxes']],
      ['min', 'Low-stock alert at or below', 'number'], ['lastUsed', 'Last used', 'date'], ['location', 'Shelf / location', 'shelf'], ['supplier', 'Supplier', 'text'],
      ['catalog', 'Catalog number', 'text'], ['notes', 'Notes', 'area']] },
  chemicals: { title: 'Chemical bottles', singular: 'Chemical', add: '+ Add chemical',
    cats: ['Salts & powders', 'Acids', 'Bases', 'Solvents', 'Media & agar', 'Detergents & solutions', 'Stains & dyes', 'Other'],
    fields: [['name', 'Name', 'text'], ['category', 'Category', 'cat'], ['conc', 'Concentration (if a solution)', 'text'], ['qty', 'Amount left', 'number'], ['unit', 'Unit', 'select', UNITS],
      ['min', 'Low-stock alert at or below', 'number'], ['lastUsed', 'Last used', 'date'], ['location', 'Shelf / location', 'shelf'], ['cas', 'CAS number', 'text'], ['lot', 'Lot number', 'text'],
      ['expiry', 'Expiry date', 'date'], ['hazard', 'Hazard', 'select', ['', 'Corrosive', 'Flammable', 'Toxic', 'Irritant', 'Oxidiser', 'Other']],
      ['supplier', 'Supplier', 'text'], ['notes', 'Notes', 'area']] }
};
const stockFlagged = () => ['equipment', 'chemicals'].flatMap(k => (data[k] || []).filter(i => status(i)).map(item => ({ k, item })));

function openStock(kind, item) {
  const cfg = STOCK[kind]; stockEdit = { kind, item };
  $('stockTitle').textContent = item ? `${cfg.singular}: ${item.name}` : `Add ${cfg.singular.toLowerCase()}`;
  const used = [...new Set((data[kind] || []).map(i => i.category).filter(Boolean))];
  $('stockCats').replaceChildren(...[...new Set([...cfg.cats, ...used])].map(c => el('option', { value: c })));
  $('stockShelfList').replaceChildren(...(data.stockShelves?.[kind] || []).map(c => el('option', { value: c })));
  $('stockFields').replaceChildren(...cfg.fields.map(([k, text, type, opts]) => {
    let input;
    if (type === 'area') input = el('textarea', { name: k, rows: 2 });
    else if (type === 'select') input = el('select', { name: k }, ...opts.map(o => el('option', { value: o, textContent: o || '—' })));
    else {
      input = el('input', { name: k, type: ['cat', 'shelf'].includes(type) ? 'text' : type, required: k === 'name' });
      if (type === 'number') { input.min = 0; input.step = 'any'; }
      if (type === 'cat') input.setAttribute('list', 'stockCats');
      if (type === 'shelf') input.setAttribute('list', 'stockShelfList');
    }
    if (item && item[k] !== undefined) input.value = item[k];
    input.disabled = viewer;
    return el('label', {}, text + ' ', input);
  }));
  $('stockSave').hidden = viewer; $('stockRemove').hidden = viewer || !item;
  $('stockCancel').textContent = viewer ? 'Close' : 'Cancel';
  $('stockDlg').showModal();
}
$('stockForm').onsubmit = () => {
  if (viewer) return;
  const v = Object.fromEntries(new FormData($('stockForm'))), { kind, item } = stockEdit;
  if (item) Object.assign(item, v); else (data[kind] ||= []).push({ id: uid(), ...v });
  save(); render();
};
$('stockCancel').onclick = () => $('stockDlg').close();
$('stockRemove').onclick = () => {
  if (!confirm('Delete this entry?')) return;
  const { kind, item } = stockEdit; data[kind] = data[kind].filter(i => i !== item);
  $('stockDlg').close(); save(); render();
};

const shelfList = () => ((data.stockShelves ||= {})[tab] ||= []);
function addShelf() {
  const n = ask('Shelf or cabinet name'); if (!n) return;
  if (shelfList().includes(n)) { alert('That shelf already exists.'); return; }
  shelfList().push(n); save(); render();
}
function renameShelf(old) {
  const n = ask('New name', old); if (!n || n === old) return;
  if (shelfList().includes(n)) { alert('That shelf already exists.'); return; }
  const l = shelfList(); l[l.indexOf(old)] = n;
  (data[tab] || []).forEach(i => { if (i.location === old) i.location = n; });
  save(); render();
}
function deleteShelf(name) {
  if (!confirm(`Delete the shelf "${name}"? Its items stay in the list under "No shelf".`)) return;
  const l = shelfList(); l.splice(l.indexOf(name), 1);
  (data[tab] || []).forEach(i => { if (i.location === name) i.location = ''; });
  save(); render();
}
function renderStock() {
  const cfg = STOCK[tab], list = data[tab] || [], shelves = shelfList(), q = $('search').value.trim().toLowerCase();
  const match = i => !q || matchesQuery(i, q);
  const names = [...shelves, ...new Set(list.map(i => i.location).filter(l => l && !shelves.includes(l)))];
  const groups = [...names, ''].map(n => ({ n, items: list.filter(i => (i.location || '') === n && match(i))
      .sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name)) }))
    .filter(g => g.items.length || (!q && shelves.includes(g.n)));
  const td = (t, extra = '') => el('td', { textContent: t, style: 'padding:8px 10px;border-top:1px solid var(--line);' + extra });
  const row = i => el('tr', { style: 'cursor:pointer', tabIndex: 0, onclick: () => openStock(tab, i), onkeydown: e => { if (e.key === 'Enter') openStock(tab, i); } },
    td(i.conc ? `${i.name} (${i.conc})` : i.name), td(i.category || ''), td([i.qty, i.unit].filter(Boolean).join(' ')),
    td(i.hazard || ''), td(status(i), 'color:#ff6a1a'),
    el('td', { style: 'padding:8px 10px;border-top:1px solid var(--line)' }, btn('Use one', e => { e.stopPropagation(); useOne(i); save(); render(); })));
  const table = items => el('div', { className: 'scroll' }, el('table', { style: 'width:100%;border-collapse:collapse;font-size:13.5px' },
    el('thead', {}, el('tr', {}, ...['Name', 'Category', 'Amount', 'Hazard', 'Status', ''].map(h => el('th', { textContent: h, style: 'text-align:left;padding:8px 10px;font:11px ui-monospace,Consolas,monospace;color:var(--cyan);text-transform:uppercase;letter-spacing:.1em' })))),
    el('tbody', {}, ...items.map(row))));
  const group = g => el('div', { style: 'margin-bottom:14px' },
    el('div', { className: 'row' }, el('h3', { textContent: g.n || (shelves.length ? 'No shelf' : 'All items') }),
      ...(shelves.includes(g.n) ? [btn('Rename', () => renameShelf(g.n)), btn('Delete', () => deleteShelf(g.n))]
        : !g.n && g.items.length ? [btn('Delete all', () => { if (!confirm(`Delete these ${g.items.length} unshelved items?`)) return; data[tab] = data[tab].filter(i => !g.items.includes(i)); save(); render(); })] : [])),
    g.items.length ? table(g.items) : el('small', { textContent: 'Empty shelf', style: 'color:var(--steel)' }));
  $('content').replaceChildren(el('div', { className: 'panel panel-hud' },
    el('div', { className: 'row' }, el('h2', { textContent: cfg.title }), btn(cfg.add, () => openStock(tab)), btn('+ Shelf', addShelf)),
    ...(groups.length ? groups.map(group) : [el('p', { textContent: list.length ? 'No matches.' : 'Nothing here yet. Add a shelf or an item.', style: 'color:var(--steel)' })])));
}
function renderTabs() {
  document.body.classList.toggle('stock', tab !== 'reagents');
  const count = { reagents: allItems().length, equipment: (data.equipment || []).length, chemicals: (data.chemicals || []).length };
  $('tabs').replaceChildren(...[['reagents', 'Reagents'], ['equipment', 'Equipment'], ['chemicals', 'Chemicals']]
    .map(([k, t]) => btn(`${t} (${count[k]})`, () => { tab = k; hit = null; render(); }, k === tab ? 'active' : '')));
}
document.body.append(el('div', { id: 'printArea' }));
$('printBox').onclick = () => {
  if (viewer) return;
  let found = null;
  data.units.forEach(unit => unit.sections.forEach(section => section.boxes.forEach(box => { if (box.id === boxId) found = { unit, section, box }; })));
  if (!found) { alert('Open a box first (reagents tab, then click a box).'); return; }
  const { unit, section, box } = found, n = Array.from({ length: box.size }, (_, i) => i);
  const cell = (t, tag = 'td') => el(tag, { textContent: t });
  const grid = el('table', {}, el('tr', {}, cell('', 'th'), ...n.map(c => cell(c + 1, 'th'))),
    ...n.map(r => el('tr', {}, cell(String.fromCharCode(65 + r), 'th'), ...n.map(c => { const it = box.items[`${r}-${c}`]; const td = cell(it ? it.name : ''); td.style.cssText = 'height:34px;min-width:46px;font-size:10px;overflow-wrap:anywhere'; return td; }))));
  const keys = ['name', 'type', 'lot', 'conc', 'aliquot', 'qty', 'expiry'];
  const list = el('table', { style: 'margin-top:14px' }, el('tr', {}, cell('Pos', 'th'), ...['Name', 'Type', 'Lot', 'Conc.', 'Aliquot', 'Qty', 'Expiry'].map(h => cell(h, 'th'))),
    ...Object.keys(box.items).sort(sortPos).map(pos => el('tr', {}, cell(label(pos)), ...keys.map(k => cell(box.items[pos][k] || '')))));
  $('printArea').replaceChildren(el('h2', { textContent: box.name, style: 'margin:0 0 4px;color:#000' }),
    el('div', { textContent: `${data.name} · ${unit.name} · ${shelfName(section)} · printed ${new Date().toLocaleDateString()}` }), el('div', { style: 'height:10px' }), grid, list);
  window.print();
};
const csvQuote = v => { let t = String(v ?? ''); if (/^[=+\-@]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
const toCsv = rows => '\ufeff' + rows.map(r => r.map(csvQuote).join(',')).join('\n');
$('shop').onclick = () => {
  const need = f => /low stock|expired|expires soon/.test(f);
  const rows = [
    ...allItems().filter(f => need(status(f.item, f.section))).map(f => ['Reagent', f.item.name, f.item.type, f.item.qty, '', f.item.min, status(f.item, f.section), '', '', `${f.unit.name} / ${f.section.name} / ${f.box.name} ${label(f.pos)}`]),
    ...['equipment', 'chemicals'].flatMap(k => (data[k] || []).filter(i => need(status(i))).map(i =>
      [k === 'equipment' ? 'Equipment' : 'Chemical', i.name, i.category, i.qty, i.unit, i.min, status(i), i.supplier, i.catalog || i.cas, i.location]))];
  if (!rows.length) { alert('Nothing is low or expired right now.'); return; }
  download('shopping-list.csv', toCsv([['kind', 'name', 'type/category', 'quantity', 'unit', 'low-stock level', 'why', 'supplier', 'catalog/CAS', 'location'], ...rows]), 'text/csv');
};

function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  const d = !text.includes(',') && text.includes('\t') ? '\t' : ',';
  text = text.replace(/^\ufeff/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === d) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
async function readTable(file) {
  if (/\.(csv|tsv|txt)$/i.test(file.name)) return parseCSV(await file.text());
  await loadExcel();
  const book = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  const iso = v => v instanceof Date ? new Date(v - v.getTimezoneOffset() * 60000).toISOString().slice(0, 10) : String(v);
  return XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, raw: true, defval: '' })
    .map(r => r.map(iso)).filter(r => r.some(x => x.trim()));
}
const bulkFields = () => tab === 'reagents' ? [['box', 'Box'], ...FIELDS] : STOCK[tab].fields.map(f => [f[0], f[1]]);
$('bulkTpl').onclick = () => download(`${tab}-template.csv`, toCsv([bulkFields().map(f => f[0])]), 'text/csv');
$('bulkBtn').onclick = () => $('bulkFile').click();
$('bulkFile').onchange = async () => {
  const file = $('bulkFile').files[0]; $('bulkFile').value = ''; if (!file) return;
  let rows;
  try { rows = await readTable(file); } catch (e) { alert('Could not read that file. Excel files need an internet connection; CSV works offline.'); return; }
  const norm = t => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
  const map = { shelf: 'location' };
  bulkFields().forEach(([k, l]) => { map[norm(k)] = k; map[norm(l)] = k; });
  const cols = (rows.shift() || []).map(h => map[norm(h)]);
  const objs = rows.map(r => { const o = {}; cols.forEach((k, i) => { if (k && String(r[i] ?? '').trim()) o[k] = String(r[i]).trim(); }); return o; }).filter(o => o.name);
  if (!objs.length) { alert('No rows with a name were found. Use the Template button for the right columns.'); return; }
  if (!confirm(`Import ${objs.length} row(s) into ${tab}?`)) return;
  let done = 0, skipped = 0;
  if (tab === 'reagents') {
    const boxes = data.units.flatMap(u => u.sections.flatMap(s => s.boxes));
    const types = ['Enzyme', 'Primer', 'gRNA', 'Antibody', 'Plasmid', 'Chemical', 'Buffer', 'Cells', 'Other'];
    objs.forEach(o => {
      const box = boxes.find(b => b.name.toLowerCase() === (o.box || '').toLowerCase());
      let pos = null;
      if (box) for (let r = 0; r < box.size && !pos; r++) for (let c = 0; c < box.size && !pos; c++) if (!box.items[`${r}-${c}`]) pos = `${r}-${c}`;
      if (!pos) { skipped++; return; }
      delete o.box;
      o.type = types.find(t => t.toLowerCase() === (o.type || '').toLowerCase()) || 'Other';
      if (o.seq) { o.seq = cleanSeq(o.seq); if (!SEQ_OK[o.seqKind]?.test(o.seq)) { delete o.seq; delete o.seqKind; } } else delete o.seqKind;
      box.items[pos] = o; done++;
    });
  } else { objs.forEach(o => { (data[tab] ||= []).push({ id: uid(), ...o }); done++; }); }
  save(); render();
  alert(`Imported ${done} row(s).` + (skipped ? ` Skipped ${skipped}: the box name was not found or the box is full.` : ''));
};
let _t3; $('search').oninput = () => { if (tab !== 'reagents') renderStock(); renderSearch(); clearTimeout(_t3); _t3 = setTimeout(update3D, 180); };
$('search').onkeydown = e => { if (e.key === 'Enter') $('gresults').querySelector('button')?.click(); };

function render() { renderSummary(); renderTabs(); renderProfiles(); if (tab === 'reagents') { renderSidebar(); renderContent(); } else renderStock(); update3D(); renderSearch(); renderAlerts(); renderNote(); }

const CLOUD = { url: 'https://oghknjqpynleotghteav.supabase.co', key: 'sb_publishable_FOExlwlcolEhrdKGRsA36w_1sKQIGyG' };
const CLOUD_KEY = 'azizlab.cloud', CLOUD_SESS = 'azizlab.cloudsess', CLOUD_STAMP = 'azizlab.cloudstamp', CLOUD_PEND = 'azizlab.cloudpending';
let cloud = {}, sess = null, stamp = null, pending = false, cloudTimer = null, cloudBusy = false, cloudDirty = false, seq = 0;
try { cloud = JSON.parse(localStorage.getItem(CLOUD_KEY)) || {}; sess = JSON.parse(localStorage.getItem(CLOUD_SESS)); stamp = localStorage.getItem(CLOUD_STAMP); pending = localStorage.getItem(CLOUD_PEND) === '1'; } catch (e) {}
const cloudUrl = () => (CLOUD.url || cloud.url || '').replace(/\/+$/, ''), cloudApiKey = () => CLOUD.key || cloud.key || '';
const cloudOn = () => !viewer && !!cloudUrl() && !!cloudApiKey() && !!sess;
const setCloud = t => { $('cloudStatus').textContent = t; };
const setPending = v => { pending = v; try { localStorage.setItem(CLOUD_PEND, v ? '1' : '0'); } catch (e) {} };
const setStamp = v => { stamp = v; try { v ? localStorage.setItem(CLOUD_STAMP, v) : localStorage.removeItem(CLOUD_STAMP); } catch (e) {} };

async function authCall(grant, body) {
  const r = await fetch(`${cloudUrl()}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: cloudApiKey(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error_description || 'Sign-in failed');
  const j = await r.json();
  sess = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000 };
  localStorage.setItem(CLOUD_SESS, JSON.stringify(sess));
}
async function db(method, query, body, prefer, table = 'azizlab_inventory') {
  if (Date.now() > sess.exp) await authCall('refresh_token', { refresh_token: sess.refresh });
  const headers = { apikey: cloudApiKey(), Authorization: `Bearer ${sess.access}`, 'Content-Type': 'application/json' };
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(`${cloudUrl()}/rest/v1/${table}${query}`, { method, headers, body: body && JSON.stringify(body) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); const e = new Error(`Cloud error ${r.status}${j.message ? ': ' + j.message : ''}`); e.status = r.status; throw e; }
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
function adopt(row) {
  const next = upgrade(row.data); if (!next) throw new Error('Cloud data is not a valid inventory');
  const keep = { profile: data.id, unit: unitId, box: boxId };
  store = next; data = store.profiles.find(p => p.id === keep.profile) || store.profiles[0]; store.current = data.id;
  unitId = data.units.some(u => u.id === keep.unit) ? keep.unit : data.units[0]?.id;
  boxId = data.units.some(u => u.sections.some(s => s.boxes.some(b => b.id === keep.box))) ? keep.box : null; hit = null;
  if (!boxId) viewMode3D = 'unit';
  setStamp(row.updated_at); setPending(false);
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
  render();
}
async function pushPublic() {
  const shared = store.profiles.filter(p => p.public);
  const pub = { current: shared[0]?.id, updated: Date.now(), profiles: shared.map(publicCopy) };
  await db('POST', '?on_conflict=id', { id: 'main', data: pub, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal', 'azizlab_public');
}
async function applyShare() {
  try { if (cloud.share) await pushPublic(); else await db('DELETE', '?id=eq.main', null, null, 'azizlab_public'); }
  catch (e) { setCloud(`Public copy: ${e.message}`); }
}
async function cloudConflict(given) {
  const rows = given || await db('GET', '?select=data,updated_at');
  if (!rows.length) { setStamp(null); cloudSoon(); return; }
  if (confirm("The cloud copy was changed from another device.\n\nOK = load the cloud copy here (this device's unsaved changes are replaced).\nCancel = overwrite the cloud with this device's copy.")) { adopt(rows[0]); setCloud('Loaded newer cloud copy'); }
  else { setStamp(rows[0].updated_at); cloudSoon(); }
}
function cloudSoon() {
  if (!cloudOn()) return;
  seq++; setPending(true); setCloud('Saving to cloud…');
  clearTimeout(cloudTimer); cloudTimer = setTimeout(cloudPush, 1500);
}
async function cloudPush() {
  if (!cloudOn()) return;
  if (cloudBusy) { cloudDirty = true; return; }
  cloudBusy = true; cloudDirty = false;
  const mine = seq;
  try {
    const body = { data: store, updated_at: new Date().toISOString() };
    let rows;
    if (!stamp) rows = await db('POST', '', body, 'return=representation').catch(e => { if (e.status === 409) return null; throw e; });
    else rows = await db('PATCH', `?updated_at=eq.${encodeURIComponent(stamp)}`, body, 'return=representation');
    if (!rows || !rows.length) await cloudConflict();
    else {
      setStamp(rows[0].updated_at); if (mine === seq) setPending(false);
      try { if (cloud.share) await pushPublic(); setCloud('Saved to cloud ✓'); } catch (e) { setCloud(`Saved privately; public copy failed (${e.message})`); }
    }
  } catch (e) { setCloud(`Not saved to cloud (${e.message}). Kept on this device; retries on the next change.`); }
  finally { cloudBusy = false; if (cloudDirty) cloudSoon(); }
}
async function cloudStart() {
  if (!cloudOn()) { setCloud(cloudUrl() ? 'Cloud: signed out' : ''); return; }
  if (cloudBusy || document.querySelector('dialog[open]')) return;
  try {
    const rows = await db('GET', '?select=data,updated_at');
    if (!rows.length) { setStamp(null); cloudSoon(); }
    else if (rows[0].updated_at === stamp) { if (pending) cloudSoon(); else setCloud('Cloud ✓ up to date'); }
    else if (pending) await cloudConflict(rows);
    else { adopt(rows[0]); setCloud('Loaded latest from cloud ✓'); }
  } catch (e) { setCloud(`Cloud unavailable (${e.message}). Working from this device's copy.`); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) cloudStart(); });
window.addEventListener('online', cloudStart);

$('cloudBtn').onclick = () => {
  const f = $('cloudForm').elements;
  f.url.value = cloudUrl(); f.key.value = cloudApiKey();
  f.email.value = viewer ? '' : (cloud.email || ''); f.password.value = '';
  f.share.checked = !!cloud.share || (viewer && !!lastShared);
  f.url.closest('label').style.display = viewer ? 'none' : '';
  f.key.closest('label').style.display = viewer ? 'none' : '';
  $('cloudMsg').textContent = viewer ? 'Sign in with the owner email and password to edit.'
    : sess ? 'Connected. Sign in again to change account.' : '';
  $('cloudDlg').showModal();
};
$('ownerBtn').onclick = () => $('cloudBtn').onclick();
$('cloudCancel').onclick = () => $('cloudDlg').close();
$('cloudOff').onclick = () => { sess = null; localStorage.removeItem(CLOUD_SESS); setCloud('Cloud: signed out'); $('cloudDlg').close(); };
$('cloudForm').onsubmit = async e => {
  e.preventDefault();
  const f = $('cloudForm').elements;
  cloud = { url: f.url.value.trim(), key: f.key.value.trim(), email: f.email.value.trim(), share: f.share.checked };
  localStorage.setItem(CLOUD_KEY, JSON.stringify(cloud));
  try {
    if (f.password.value || !sess) {
      if (!f.password.value) throw new Error('Enter your password');
      $('cloudMsg').textContent = 'Connecting…';
      await authCall('password', { email: cloud.email, password: f.password.value });
      f.password.value = '';
      const rows = await db('GET', '?select=data,updated_at');
      const wasViewer = viewer;
      if (wasViewer) {
        if (!rows.length) throw new Error('Signed in, but no private inventory was found in the cloud.');
        viewer = false;
        document.body.classList.remove('viewer');
        $('ownerBtn').hidden = true;
        try { localStorage.setItem('azizlab.owner', '1'); } catch (e) {}
      }
      if (!rows.length) { setStamp(null); cloudSoon(); }
      else if (wasViewer || localStorage.getItem(KEY) === null || confirm("The cloud already has an inventory.\n\nOK = load it here (replaces this device's data).\nCancel = overwrite the cloud with this device's data.")) adopt(rows[0]);
      else { setStamp(rows[0].updated_at); cloudSoon(); }
    }
    await applyShare();
    $('cloudDlg').close();
  } catch (err) { $('cloudMsg').textContent = err.message; }
};
cloudStart();

if (viewer && !SNAP) $('viewNote').textContent = 'Loading inventory…'; else render();
loadShared();

/* ---- Workflow shortcuts & tools menu auto-close ---- */
document.addEventListener('click', e => {
  const tm = $('toolsMenu');
  if (tm?.open && (!tm.contains(e.target) || e.target.closest('.tools-drop button'))) tm.open = false;
});
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.target?.closest?.('input, textarea, select')) return;
  if (e.key === '/') { e.preventDefault(); $('search')?.focus(); }
  else if (e.key === 'o' || e.key === 'O') { if (!$('door')?.hidden) $('door').click(); }
  else if (e.key === 'Escape') {
    if (viewMode3D === 'box') { viewMode3D = 'unit'; update3D(); }
    else if (viewMode3D === 'unit' && boxId) { boxId = null; render(); }
    else if (viewMode3D === 'unit') { viewMode3D = 'map'; update3D(); }
  }
});
