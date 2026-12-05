const view = document.getElementById('view3d'), hud = document.getElementById('hud3d');
const TYPE_HEX = {
  Enzyme: 0xffb83d, Primer: 0x46a8ff, gRNA: 0x3dffc4, Antibody: 0xb184ff,
  Plasmid: 0xff7a6b, Chemical: 0x8a93ff, Buffer: 0xf2e34c, Cells: 0xff6fa5, Other: 0x9aa8b4
};
try {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  view.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xdff2ff, 0x1a2638, 1.5));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.4); keyLight.position.set(2.5, 4, 4.5); scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x4cc9ff, 1.1); rimLight.position.set(-3, 2, -2); scene.add(rimLight);

  let root = new THREE.Group(), doors = [], lids = [], doorAngle = -1.55, open = true;
  let yaw = 0.22, pitch = 0.2, zoom = 1, panX = 0, panY = 0, targetZ = 0, height = 2, spanX = 1.6, spanZ = 3, panMinX = -0.8, panMaxX = 0.8, panCenterX = 0, panCenterZ = 0, targets = [], hovered = null, mode = 'unit';
  let curYaw = yaw, curPitch = pitch, curZoom = zoom, curPanX = panX, curPanY = panY, curTargetZ = targetZ;
  const baseSpan = 1.6;
  const zoomLimits = () => {
    const scale = Math.max(1, spanX / baseSpan, spanZ / baseSpan);
    return { min: 0.4, max: 3 * scale };
  };
  function setZoom(value) { const limits = zoomLimits(); zoom = Math.max(limits.min, Math.min(limits.max, value)); }
  function setPanSpan(width) { panMinX = -width / 2; panMaxX = width / 2; panCenterX = 0; panCenterZ = 0; }
  function panLimits() { return { minX: panMinX, maxX: panMaxX, minY: -3, maxY: 3 }; }

  const matCache = new Map();
  function makeMesh(parent, geo, x, y, z, matOpts) {
    const k = JSON.stringify(matOpts);
    let mat = matCache.get(k);
    if (!mat) { mat = new THREE.MeshStandardMaterial(matOpts); mat.userData.shared = true; matCache.set(k, mat); }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z); parent.add(mesh); return mesh;
  }
  function makeLabel(parent, value, width, x, y, z, bg = '#060c16', fg = '#e6f0ff', accent = '#4cc9ff') {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = accent; g.lineWidth = 4; g.strokeRect(4, 4, 504, 120);
    g.fillStyle = fg; g.font = '600 42px ui-monospace, Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(value, 256, 64, 480);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide }));
    m.position.set(x, y, z); parent.add(m); return m;
  }
  function addPedestal(yFloor, width = 3.4, centerX = 0, centerZ = 0) {
    const gridSize = Math.max(3.4, width + 1.4);
    const grid = new THREE.GridHelper(gridSize, Math.round(gridSize * 4), 0x2f6bff, 0x16263c);
    grid.position.set(centerX, yFloor - 0.005, centerZ); root.add(grid);
  }
  function addBeacon(parent, x, y, z) {
    const pin = makeMesh(parent, new THREE.OctahedronGeometry(0.11, 0), x, y, z, {
      color: 0xff2bd6, emissive: 0xff2bd6, emissiveIntensity: 0.9
    });
    pin.scale.set(0.8, 1.4, 0.8);
    pin.userData.baseY = y;
    beacons.push(pin);
  }

  /* Lightweight ambient cryo-mist particles */
  const mistCount = 85, mistPos = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i++) {
    mistPos[i * 3] = (Math.random() - 0.5) * 9;
    mistPos[i * 3 + 1] = (Math.random() - 0.5) * 5;
    mistPos[i * 3 + 2] = (Math.random() - 0.5) * 9;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({ color: 0x7fd8ff, size: 0.045, transparent: true, opacity: 0.35, depthWrite: false });
  const mist = new THREE.Points(mistGeo, mistMat);
  scene.add(mist);

  let dirtyFlag = true, lastW = 0, lastH = 0, beacons = [], lastMist = 0;
  function renderFrame() { dirtyFlag = true; }
  function doRender() {
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) { dirtyFlag = true; return; }
    if (w !== lastW || h !== lastH) { renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); lastW = w; lastH = h; }
    const panBound = panLimits();
    panX = Math.max(panBound.minX, Math.min(panBound.maxX, panX));
    panY = Math.max(panBound.minY, Math.min(panBound.maxY, panY));
    setZoom(zoom);
    const fitH = Math.max(height * 1.85, spanX * 0.72);
    const dist = fitH * Math.max(1, 0.85 / camera.aspect) / curZoom;
    camera.position.set(curPanX + dist * Math.sin(curYaw) * Math.cos(curPitch), curPanY + dist * Math.sin(curPitch) + 0.12, curTargetZ + dist * Math.cos(curYaw) * Math.cos(curPitch));
    camera.lookAt(curPanX, curPanY, curTargetZ);
    // Derive the far clip plane from the actual camera position and all scene bounds.
    // Box3 includes each room's world-space offset, so side-by-side maps are covered.
    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    let farthest = 0;
    if (!bounds.isEmpty()) {
      for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
        farthest = Math.max(farthest, camera.position.distanceTo(new THREE.Vector3(x, y, z)));
      }
    }
    const far = Math.max(60, farthest * 1.1 + 1);
    if (Math.abs(camera.far - far) > 0.01) { camera.far = far; camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);
  }

  /* Smooth door, chest-lid, camera damping & cryo-mist loop */
  function tick(now = 0) {
    let dirty = false;
    const damp = 0.11;
    for (const [cur, tgt] of [[curYaw, yaw], [curPitch, pitch], [curZoom, zoom], [curPanX, panX], [curPanY, panY], [curTargetZ, targetZ]]) {
      if (Math.abs(cur - tgt) > 0.0008) { dirty = true; break; }
    }
    if (dirty) {
      curYaw += (yaw - curYaw) * damp;
      curPitch += (pitch - curPitch) * damp;
      curZoom += (zoom - curZoom) * damp;
      curPanX += (panX - curPanX) * damp;
      curPanY += (panY - curPanY) * damp;
      curTargetZ += (targetZ - curTargetZ) * damp;
    } else {
      curYaw = yaw; curPitch = pitch; curZoom = zoom; curPanX = panX; curPanY = panY; curTargetZ = targetZ;
    }
    if (!document.hidden && now - lastMist > 65) {
      mist.rotation.y = now * 0.00004;
      lastMist = now;
      dirty = true;
    }
    if (beacons.length) {
      const bob = Math.sin(now * 0.005) * 0.05;
      beacons.forEach(b => { b.position.y = b.userData.baseY + bob; b.rotation.y = now * 0.0025; });
      dirty = true;
    }
    const targetDoor = open ? -1.55 : 0;
    const targetLid = open ? -1.15 : 0;
    if (doors.length || lids.length) {
      if (Math.abs(doorAngle - targetDoor) > 0.005) {
        doorAngle += (targetDoor - doorAngle) * 0.16;
        doors.forEach(d => { d.rotation.y = doorAngle; });
        const lidA = (doorAngle / -1.55) * -1.15;
        lids.forEach(l => { l.rotation.x = lidA; });
        dirty = true;
      } else {
        doors.forEach(d => { if (d.rotation.y !== targetDoor) { d.rotation.y = targetDoor; dirty = true; } });
        lids.forEach(l => { if (l.rotation.x !== targetLid) { l.rotation.x = targetLid; dirty = true; } });
      }
    }
    if (dirty) dirtyFlag = true;
    if (dirtyFlag) { dirtyFlag = false; doRender(); }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  const boxMatches = (box, q) => q && Object.values(box.items).some(it => Object.values(it).join(' ').toLowerCase().includes(q));

  function buildUnitGroup(parent, unit, model, selected, hitPos, searchQ, isActiveUnit, showTopTag) {
    const grp = new THREE.Group();
    parent.add(grp);
    const { w, h, d, across, chest, color, tempTxt } = model, t = 0.055;
    const metal = { color, metalness: 0.55, roughness: 0.38 };
    let unitHasSearchHit = false;

    if (showTopTag) {
      const tagCol = isActiveUnit ? '#4cc9ff' : '#355075';
      const lbl = makeLabel(grp, `${unit.name} (${tempTxt})`, Math.max(0.95, w * 0.92), 0, h / 2 + 0.30, 0, '#050c17', '#e6f0ff', tagCol);
      lbl.userData = { kind: 'unit', unitId: unit.id, label: `Focus unit: ${unit.name}` };
      targets.push(lbl);
    }

    const tagUnit = m => { m.userData = { kind: 'unit', unitId: unit.id, label: `Open unit: ${unit.name}${model.modelNo ? ' (' + model.modelNo + ')' : ''}` }; targets.push(m); return m; };
    if (chest) {
      /* Horizontal Chest Freezer (-20 °C / -80 °C) */
      tagUnit(makeMesh(grp, new THREE.BoxGeometry(w, h, t), 0, 0, -d / 2, metal));
      tagUnit(makeMesh(grp, new THREE.BoxGeometry(w, h, t), 0, 0, d / 2, metal));
      tagUnit(makeMesh(grp, new THREE.BoxGeometry(t, h, d), -w / 2, 0, 0, metal));
      tagUnit(makeMesh(grp, new THREE.BoxGeometry(t, h, d), w / 2, 0, 0, metal));
      tagUnit(makeMesh(grp, new THREE.BoxGeometry(w, t, d), 0, -h / 2, 0, metal));
      /* Compressor grille & LED controller on front face */
      makeMesh(grp, new THREE.BoxGeometry(w * 0.24, h * 0.42, 0.02), -w * 0.33, -h * 0.18, d / 2 + 0.01, { color: 0x0a111c, roughness: 0.8 });
      makeMesh(grp, new THREE.BoxGeometry(w - 0.02, 0.02, 0.02), 0, h / 2 - 0.02, d / 2 + 0.008, { color: 0x4cc9ff, emissive: 0x4cc9ff, emissiveIntensity: 0.6 });
      makeLabel(grp, model.modelNo ? `${tempTxt} · ${model.modelNo.slice(0, 14)}` : tempTxt, Math.min(0.68, w * 0.4), w * 0.22, 0.14, d / 2 + 0.032, '#040a14', '#4cc9ff', '#4cc9ff');

      /* Side-by-side vertical racks inside chest */
      const count = Math.max(1, unit.sections.length), rackW = (w - 2 * t) / count;
      for (let i = 0; i < count; i++) {
        const rx = -w / 2 + t + rackW * (i + 0.5), section = unit.sections[i];
        if (i > 0) makeMesh(grp, new THREE.BoxGeometry(0.018, h - t * 2, d - t * 2), -w / 2 + t + rackW * i, 0, 0, { color: 0x263852 });
        if (!section) continue;
        const bw = Math.min(rackW * 0.78, 0.32), bd = d * 0.34, bh = Math.min(0.20, (h - 0.18) / Math.max(2, Math.ceil(section.boxes.length / 2)));
        section.boxes.forEach((box, n) => {
          const row = n % 2, stack = Math.floor(n / 2);
          const x = rx, y = -h / 2 + t + bh * (stack + 0.5) + 0.02, z = (row === 0 ? 1 : -1) * (d * 0.21);
          const on = box.id === selected, sHit = boxMatches(box, searchQ);
          if (sHit) unitHasSearchHit = true;
          const used = Object.keys(box.items).length / (box.size * box.size);
          const bodyCol = sHit ? 0xd6006c : on ? 0xff9f1c : 0x2c4263;
          const mesh = makeMesh(grp, new THREE.BoxGeometry(bw, bh * 0.85, bd), x, y, z, {
            color: bodyCol, metalness: 0.25, roughness: 0.45,
            emissive: sHit ? 0x8a0046 : on ? 0x553000 : 0x06101c, emissiveIntensity: 0.75
          });
          makeMesh(grp, new THREE.BoxGeometry(bw + 0.01, bh * 0.18, bd + 0.01), x, y + bh * 0.42, z, { color: on ? 0xffe6b3 : 0xaad8ff, transparent: true, opacity: 0.72 });
          makeMesh(grp, new THREE.BoxGeometry(Math.max(0.02, bw * used), 0.014, 0.01), x - bw * (1 - used) / 2, y - bh * 0.35, z + bd / 2 + 0.004, { color: 0x39ff88, emissive: 0x39ff88, emissiveIntensity: 0.7 });
          mesh.userData = { kind: 'box', unitId: unit.id, id: box.id, label: `${unit.name} · ${box.name} (${Object.keys(box.items).length}/${box.size * box.size})` };
          targets.push(mesh);
        });
      }

      /* Top-hinged chest lid */
      const lid = new THREE.Group(); lid.position.set(0, h / 2, -d / 2);
      lid.rotation.x = open ? -1.15 : 0;
      grp.add(lid); lids.push(lid);
      makeMesh(lid, new THREE.BoxGeometry(w + 0.03, 0.07, d + 0.03), 0, 0.035, d / 2, { color: 0x1b2c44, metalness: 0.55, roughness: 0.35 });
      makeMesh(lid, new THREE.CylinderGeometry(0.016, 0.016, w * 0.45, 10), 0, 0.08, d - 0.05, { color: 0x4cc9ff, emissive: 0x4cc9ff, emissiveIntensity: 0.45 }).rotation.z = Math.PI / 2;
    } else {
      /* Upright Fridge / Freezer */
      tagUnit(makeMesh(grp, new THREE.BoxGeometry(w, h, t), 0, 0, -d / 2, metal));
      tagUnit(makeMesh(grp, new THREE.BoxGeometry(t, h, d), -w / 2, 0, 0, metal));
      tagUnit(makeMesh(grp, new THREE.BoxGeometry(t, h, d), w / 2, 0, 0, metal));
      tagUnit(makeMesh(grp, new THREE.BoxGeometry(w + 0.04, t + 0.06, d + 0.04), 0, h / 2 + 0.02, 0, { color: 0x0e1828, metalness: 0.7, roughness: 0.3 }));
      tagUnit(makeMesh(grp, new THREE.BoxGeometry(w, t, d), 0, -h / 2, 0, metal));
      const stripCol = model.ult ? 0x9b8cff : isActiveUnit ? 0x4cc9ff : 0x2f6bff;
      makeMesh(grp, new THREE.BoxGeometry(0.015, h, 0.015), -w / 2 + 0.02, 0, d / 2 + 0.005, { color: stripCol, emissive: stripCol, emissiveIntensity: isActiveUnit ? 0.8 : 0.4 });
      makeMesh(grp, new THREE.BoxGeometry(0.015, h, 0.015), w / 2 - 0.02, 0, d / 2 + 0.005, { color: stripCol, emissive: stripCol, emissiveIntensity: isActiveUnit ? 0.8 : 0.4 });
      makeLabel(grp, model.modelNo ? `${tempTxt} · ${model.modelNo.slice(0, 12)}` : (tempTxt || unit.name.slice(0, 10)), Math.min(0.68, w * 0.62), 0, h / 2 + 0.025, d / 2 + 0.03, '#040a14', '#4cc9ff', '#4cc9ff');

      const count = Math.max(1, unit.sections.length), gap = h / count;
      for (let i = 0; i < count; i++) {
        const floor = h / 2 - (i + 1) * gap + t / 2, section = unit.sections[i];
        makeMesh(grp, new THREE.BoxGeometry(w - t, 0.022, d - t), 0, floor, 0, { color: 0x243248, metalness: 0.6, roughness: 0.3 });
        const railCol = section?.temp === '4' ? 0x4cc9ff : section?.temp === '-80' ? 0x9b8cff : 0x2f6bff;
        makeMesh(grp, new THREE.BoxGeometry(w - t, 0.026, 0.024), 0, floor, d / 2 - 0.016, { color: railCol, emissive: railCol, emissiveIntensity: 0.55 });
        if (!section) continue;

        const tag = Math.min(0.32, gap * 0.95);
        makeLabel(grp, section.temp === undefined ? section.name : `${section.name} ${section.temp}°`, tag, w / 2 - tag / 2 - 0.04, floor + tag / 8 + 0.01, d / 2 + 0.012);

        const slot = (w - 2 * t - 0.36) / across;
        const layers = Math.max(1, Math.ceil(section.boxes.length / (across * 2)));
        const bh = Math.min(0.30, gap * 0.58, (gap - 0.1) / layers);

        section.boxes.forEach((box, n) => {
          const col = n % across, row = Math.floor(n / across) % 2, layer = Math.floor(n / (across * 2));
          const x = -w / 2 + t + slot * (col + 0.5), y = floor + 0.018 + bh * (layer + 0.5), z = d / 4 - row * d / 2.4;
          const on = box.id === selected, sHit = boxMatches(box, searchQ);
          if (sHit) unitHasSearchHit = true;
          const bw = slot * 0.84, bhh = bh * 0.88, bd = d * 0.35;
          const used = Object.keys(box.items).length / (box.size * box.size);
          const bodyCol = sHit ? 0xd6006c : on ? (hitPos ? 0xd6006c : 0xff9f1c) : 0x2c4263;
          const mesh = makeMesh(grp, new THREE.BoxGeometry(bw, bhh * 0.82, bd), x, y - bhh * 0.08, z, {
            color: bodyCol, metalness: 0.25, roughness: 0.45,
            emissive: sHit ? 0x8a0046 : on ? (hitPos ? 0x6a0036 : 0x553000) : 0x06101c, emissiveIntensity: 0.7
          });
          makeMesh(grp, new THREE.BoxGeometry(bw + 0.012, bhh * 0.22, bd + 0.012), x, y + bhh * 0.36, z, {
            color: on ? 0xffe6b3 : 0xaad8ff, transparent: true, opacity: 0.72, roughness: 0.2
          });
          makeMesh(grp, new THREE.BoxGeometry(Math.max(0.02, bw * used), 0.015, 0.01), x - bw * (1 - used) / 2, y - bhh * 0.42, z + bd / 2 + 0.004, {
            color: 0x39ff88, emissive: 0x39ff88, emissiveIntensity: 0.7
          });
          if (on || sHit) {
            const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(bw + 0.025, bhh + 0.025, bd + 0.025)),
              new THREE.LineBasicMaterial({ color: (sHit || hitPos) ? 0xff2bd6 : 0xffd166 }));
            edges.position.set(x, y, z); grp.add(edges);
          }
          mesh.userData = { kind: 'box', unitId: unit.id, id: box.id, label: `${unit.name} · ${box.name} (${Object.keys(box.items).length}/${box.size * box.size})` };
          targets.push(mesh);
          makeLabel(grp, box.name, slot * 0.78, x, y, z + bd / 2 + 0.005, '#07111f', '#e6f0ff', sHit ? '#ff2bd6' : on ? '#ffd166' : '#4cc9ff');
        });
      }

      const dGrp = new THREE.Group(); dGrp.position.set(-w / 2, 0, d / 2 + 0.03);
      dGrp.rotation.y = open ? -1.55 : 0;
      grp.add(dGrp); doors.push(dGrp);
      makeMesh(dGrp, new THREE.BoxGeometry(w, h, 0.032), w / 2, 0, 0, { color: 0x7fb4ff, transparent: true, opacity: 0.18, roughness: 0.1, metalness: 0.3 });
      makeMesh(dGrp, new THREE.BoxGeometry(0.05, h, 0.045), 0.025, 0, 0, metal);
      makeMesh(dGrp, new THREE.BoxGeometry(0.05, h, 0.045), w - 0.025, 0, 0, metal);
      makeMesh(dGrp, new THREE.CylinderGeometry(0.018, 0.018, h * 0.34, 12), w - 0.09, 0, 0.055, { color: 0x4cc9ff, emissive: 0x4cc9ff, emissiveIntensity: 0.45, metalness: 0.8 });
    }

    if (unitHasSearchHit) addBeacon(grp, 0, h / 2 + (showTopTag ? 0.56 : 0.25), 0);
    return grp;
  }

  function drawUnit3D(unit, model, selected, hitPos, searchQ) {
    mode = 'unit';
    height = model.h; spanX = model.w + 0.5; spanZ = model.d + 0.5; setPanSpan(spanX);
    addPedestal(-model.h / 2 - 0.05, model.w + 0.6);
    buildUnitGroup(root, unit, model, selected, hitPos, searchQ, true, false);
    if (hitPos !== null) open = true;
  }

  function drawLabMap3D(unitsList, activeUnitId, selected, hitPos, searchQ) {
    mode = 'map';
    if (!unitsList.length) { height = 2; spanX = 1.6; spanZ = 3; setPanSpan(spanX); return; }
    const gap = 0.55;
    const totalW = unitsList.reduce((sum, x) => sum + x.model.w, 0) + gap * (unitsList.length - 1);
    const maxH = Math.max(...unitsList.map(x => x.model.h));
    height = maxH; spanX = totalW; spanZ = Math.max(...unitsList.map(x => x.model.d)); setPanSpan(spanX);
    addPedestal(-maxH / 2 - 0.05, totalW);

    let cursorX = -totalW / 2;
    unitsList.forEach(({ unit, model }) => {
      const cx = cursorX + model.w / 2;
      const isAct = unit.id === activeUnitId;
      const g = buildUnitGroup(root, unit, model, selected, hitPos, searchQ, isAct, true);
      g.position.set(cx, -(maxH - model.h) / 2, 0);
      if (isAct) {
        const pad = new THREE.Mesh(new THREE.RingGeometry(model.w * 0.55, model.w * 0.62, 32),
          new THREE.MeshBasicMaterial({ color: 0x4cc9ff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
        pad.rotation.x = -Math.PI / 2; pad.position.set(cx, -maxH / 2 - 0.04, 0); root.add(pad);
      }
      cursorX += model.w + gap;
    });
    if (hitPos !== null || searchQ) open = true;
  }

  const HAZ_COL = { Flammable: 0xff4d6d, Corrosive: 0xff9f1c, Toxic: 0xb184ff, Oxidiser: 0xf2e34c, Irritant: 0x46a8ff };
  function buildCabinetGroup(parent, kind, name, cabItems, searchQ) {
    const isChem = kind === 'chemicals';
    const cw = 1.25, ch = 1.9, cd = 0.72;
    const trimHex = isChem ? 0xffc46b : 0x4cc9ff;
    const trimCss = isChem ? '#ffc46b' : '#4cc9ff';
    const metal = { color: isChem ? 0x1e222e : 0x162234, metalness: 0.55, roughness: 0.38 };
    const meta = window.cabMeta?.(kind, name) || { layout: 'shelves', orient: 'horizontal', count: 3 };
    const n = Math.max(1, Math.min(8, meta.count || 3)), vertical = meta.orient === 'vertical', drawers = meta.layout === 'drawers';

    const grp = new THREE.Group();
    parent.add(grp);
    makeLabel(grp, `${name} (${cabItems.length})`, cw * 0.96, 0, ch / 2 + 0.28, 0, '#050c17', '#e6f0ff', trimCss);

    makeMesh(grp, new THREE.BoxGeometry(cw, ch, 0.05), 0, 0, -cd / 2, metal);
    makeMesh(grp, new THREE.BoxGeometry(0.05, ch, cd), -cw / 2, 0, 0, metal);
    makeMesh(grp, new THREE.BoxGeometry(0.05, ch, cd), cw / 2, 0, 0, metal);
    makeMesh(grp, new THREE.BoxGeometry(cw + 0.04, 0.08, cd + 0.04), 0, ch / 2 + 0.02, 0, { color: trimHex, metalness: 0.4 });
    makeMesh(grp, new THREE.BoxGeometry(cw, 0.05, cd), 0, -ch / 2, 0, metal);

    // horizontal = n stacked bands; vertical = n side-by-side columns, each with 3 levels
    const board = { color: 0x263448, metalness: 0.5 };
    const bandH = ch / n, colW = cw / n, LEVELS = 3, levH = ch / LEVELS;
    const floorH = i => ch / 2 - (i + 1) * bandH + 0.04;
    const floorV = l => ch / 2 - (l + 1) * levH + 0.04;
    const colX = i => -cw / 2 + (i + 0.5) * colW;
    if (!vertical) {
      for (let s = 0; s < n; s++) {
        const y = floorH(s);
        makeMesh(grp, new THREE.BoxGeometry(cw - 0.06, 0.022, cd - 0.06), 0, y, 0, board);
        makeMesh(grp, new THREE.BoxGeometry(cw - 0.06, 0.02, 0.02), 0, y, cd / 2 - 0.02, { color: trimHex, emissive: trimHex, emissiveIntensity: 0.45 });
      }
    } else {
      for (let j = 1; j < n; j++) makeMesh(grp, new THREE.BoxGeometry(0.022, ch, cd - 0.06), -cw / 2 + j * colW, 0, 0, board);
      for (let i = 0; i < n; i++) for (let l = 0; l < LEVELS; l++) makeMesh(grp, new THREE.BoxGeometry(colW - 0.03, 0.022, cd - 0.06), colX(i), floorV(l), 0, board);
    }

    // put each item in the shelf/drawer it was assigned to; unassigned ones fill the first free spots
    const slotNames = Array.from({ length: n }, (_, i) => `${drawers ? 'Drawer' : 'Shelf'} ${i + 1}`);
    const CAP = vertical ? LEVELS : 5, buckets = slotNames.map(() => []), loose = [];
    cabItems.forEach(it => {
      const si = slotNames.findIndex(s => s.toLowerCase() === String(it.slot || '').trim().toLowerCase());
      (si >= 0 ? buckets[si] : loose).push(it);
    });
    loose.forEach(it => (buckets.find(b => b.length < CAP) || buckets[n - 1]).push(it));

    let cabHasHit = false;
    buckets.forEach((list, si) => list.slice(0, CAP).forEach((it, k) => {
      const x = vertical ? colX(si) : -cw / 2 + 0.16 + k * ((cw - 0.32) / 4);
      const y = (vertical ? floorV(k) : floorH(si)) + 0.01;
      const z = (k % 2 === 0 ? 0.12 : -0.10);
      const hitItem = searchQ && Object.values(it).join(' ').toLowerCase().includes(searchQ);
      if (hitItem) cabHasHit = true;

      if (isChem) {
        const capCol = hitItem ? 0xff2bd6 : (HAZ_COL[it.hazard] || 0x4cc9ff);
        const bottle = makeMesh(grp, new THREE.CylinderGeometry(0.065, 0.072, 0.24, 14), x, y + 0.12, z, {
          color: hitItem ? 0xff2bd6 : 0x8b4513, transparent: true, opacity: 0.85, roughness: 0.2,
          emissive: hitItem ? 0x990066 : 0x1a0a00, emissiveIntensity: 0.65
        });
        const cap = makeMesh(grp, new THREE.CylinderGeometry(0.032, 0.032, 0.055, 12), x, y + 0.265, z, {
          color: capCol, emissive: capCol, emissiveIntensity: 0.65
        });
        bottle.userData = cap.userData = { kind: 'stock', stockKind: kind, item: it, label: `${it.name}${it.conc ? ' (' + it.conc + ')' : ''} \u00b7 ${[it.qty, it.unit].filter(Boolean).join(' ') || 'in stock'}` };
        targets.push(bottle, cap);
      } else {
        const crateCol = hitItem ? 0xff2bd6 : 0x3b68a8;
        const crate = makeMesh(grp, new THREE.BoxGeometry(0.16, 0.16, 0.22), x, y + 0.08, z, {
          color: crateCol, metalness: 0.3, roughness: 0.4,
          emissive: hitItem ? 0x8a0055 : 0x0a1c36, emissiveIntensity: 0.65
        });
        crate.userData = { kind: 'stock', stockKind: kind, item: it, label: `${it.name} \u00b7 ${[it.qty, it.unit].filter(Boolean).join(' ') || it.category || 'Equipment'}` };
        targets.push(crate);
      }
    }));

    if (cabHasHit) addBeacon(grp, 0, ch / 2 + 0.56, 0);

    if (drawers) {
      // translucent drawer fronts with a handle, so the contents stay visible
      const front = { color: trimHex, transparent: true, opacity: 0.16, roughness: 0.1 };
      const handle = { color: trimHex, emissive: trimHex, emissiveIntensity: 0.6 };
      for (let i = 0; i < n; i++) {
        if (!vertical) {
          const cy = ch / 2 - (i + 0.5) * bandH;
          makeMesh(grp, new THREE.BoxGeometry(cw - 0.04, bandH - 0.05, 0.03), 0, cy, cd / 2 + 0.03, front);
          makeMesh(grp, new THREE.BoxGeometry(0.34, 0.025, 0.04), 0, cy, cd / 2 + 0.06, handle);
        } else {
          makeMesh(grp, new THREE.BoxGeometry(colW - 0.04, ch - 0.05, 0.03), colX(i), 0, cd / 2 + 0.03, front);
          makeMesh(grp, new THREE.BoxGeometry(0.025, 0.34, 0.04), colX(i), 0, cd / 2 + 0.06, handle);
        }
      }
    } else {
      const dGrp = new THREE.Group(); dGrp.position.set(-cw / 2, 0, cd / 2 + 0.03);
      dGrp.rotation.y = open ? -1.55 : 0; grp.add(dGrp); doors.push(dGrp);
      makeMesh(dGrp, new THREE.BoxGeometry(cw, ch, 0.03), cw / 2, 0, 0, { color: trimHex, transparent: true, opacity: 0.15, roughness: 0.1 });
      makeMesh(dGrp, new THREE.BoxGeometry(0.045, ch, 0.04), 0.02, 0, 0, metal);
      makeMesh(dGrp, new THREE.BoxGeometry(0.045, ch, 0.04), cw - 0.02, 0, 0, metal);
    }
    return grp;
  }

  function drawCabinets3D(kind, cabNames, items, searchQ) {
    mode = 'stock';
    const cw = 1.25, ch = 1.9, gap = 0.45;
    const totalW = cabNames.length * cw + Math.max(0, cabNames.length - 1) * gap;
    height = ch; spanX = totalW; spanZ = 3.2; setPanSpan(spanX);
    addPedestal(-ch / 2 - 0.05, totalW);
    cabNames.forEach((name, idx) => {
      const cx = -totalW / 2 + idx * (cw + gap) + cw / 2;
      const grp = buildCabinetGroup(root, kind, name, items.filter(i => (i.location || 'General Cabinet') === name), searchQ);
      grp.position.set(cx, 0, 0);
    });
    if (searchQ) open = true;
  }

  function buildLandmarkGroup(parent, lm) {
    const grp = new THREE.Group();
    parent.add(grp);
    const k = lm.lmKind, maxH = 1.98;
    const dark = { color: 0x162234, metalness: 0.45, roughness: 0.45 };
    const mint = 0x39ff88;
    if (k === 'fume' || k === 'bsc') {
      const h = 1.85, w = lm.w, d = lm.d;
      makeMesh(grp, new THREE.BoxGeometry(w, 0.72, d), 0, -maxH / 2 + 0.36, 0, dark);
      makeMesh(grp, new THREE.BoxGeometry(w, 1.05, 0.06), 0, -maxH / 2 + 1.24, -d / 2 + 0.03, dark);
      makeMesh(grp, new THREE.BoxGeometry(0.06, 1.05, d), -w / 2 + 0.03, -maxH / 2 + 1.24, 0, dark);
      makeMesh(grp, new THREE.BoxGeometry(0.06, 1.05, d), w / 2 - 0.03, -maxH / 2 + 1.24, 0, dark);
      makeMesh(grp, new THREE.BoxGeometry(w, 0.14, d), 0, -maxH / 2 + 1.8, 0, { color: 0x1e324d, metalness: 0.5 });
      makeMesh(grp, new THREE.BoxGeometry(w - 0.14, 0.55, 0.02), 0, -maxH / 2 + 1.32, d / 2 - 0.05, { color: 0x8fd3ff, transparent: true, opacity: 0.25 });
      makeMesh(grp, new THREE.BoxGeometry(w - 0.16, 0.025, 0.04), 0, -maxH / 2 + 1.72, d / 2 - 0.06, { color: k === 'bsc' ? 0x4cc9ff : mint, emissive: k === 'bsc' ? 0x4cc9ff : mint, emissiveIntensity: 0.75 });
      makeLabel(grp, lm.label, w * 0.9, 0, -maxH / 2 + 2.08, 0, '#04120d', '#e6f0ff', '#39ff88');
    } else if (k === 'door') {
      const w = lm.w;
      makeMesh(grp, new THREE.BoxGeometry(0.08, 1.92, 0.14), -w / 2 + 0.04, 0, 0, { color: mint, emissive: mint, emissiveIntensity: 0.45 });
      makeMesh(grp, new THREE.BoxGeometry(0.08, 1.92, 0.14), w / 2 - 0.04, 0, 0, { color: mint, emissive: mint, emissiveIntensity: 0.45 });
      makeMesh(grp, new THREE.BoxGeometry(w, 0.09, 0.14), 0, 0.96, 0, { color: mint, emissive: mint, emissiveIntensity: 0.45 });
      makeLabel(grp, lm.label, w * 0.95, 0, 1.22, 0, '#04120d', '#39ff88', '#39ff88');
    } else if (k === 'wall') {
      makeMesh(grp, new THREE.BoxGeometry(lm.w, 1.98, lm.d), 0, 0, 0, { color: 0x182538, metalness: 0.4, roughness: 0.6 });
      makeMesh(grp, new THREE.BoxGeometry(lm.w, 0.04, lm.d + 0.02), 0, 0.98, 0, { color: 0x4cc9ff, emissive: 0x4cc9ff, emissiveIntensity: 0.35 });
    } else if (k === 'column') {
      makeMesh(grp, new THREE.BoxGeometry(lm.w, maxH, lm.d), 0, 0, 0, { color: 0x3a4c66, metalness: 0.3, roughness: 0.55 });
      makeMesh(grp, new THREE.BoxGeometry(lm.w + 0.02, 0.03, lm.d + 0.02), 0, maxH / 2 - 0.02, 0, { color: 0x4cc9ff, emissive: 0x4cc9ff, emissiveIntensity: 0.5 });
      makeLabel(grp, lm.label, 0.85, 0, maxH / 2 + 0.25, 0, '#04120d', '#e6f0ff', '#39ff88');
    } else if (k === 'stool') {
      const F = -maxH / 2, seat = { color: 0x0b0f18, roughness: 0.8 };
      makeMesh(grp, new THREE.CylinderGeometry(0.2, 0.2, 0.07, 18), 0, F + 0.62, 0, seat);
      makeMesh(grp, new THREE.CylinderGeometry(0.03, 0.03, 0.6, 10), 0, F + 0.3, 0, { color: 0x9fb4d0, metalness: 0.8 });
      makeMesh(grp, new THREE.CylinderGeometry(0.22, 0.22, 0.04, 18), 0, F + 0.02, 0, seat);
    } else if (k === 'shelf' || k === 'island') {
      const F = -maxH / 2, w = lm.w, d = lm.d, isl = k === 'island', rail = { color: 0x9fb4d0, metalness: 0.7, roughness: 0.4 };
      if (isl) {
        makeMesh(grp, new THREE.BoxGeometry(w, 0.06, d), 0, F + 0.9, 0, { color: 0x24344c, metalness: 0.55 });
        [-1, 1].forEach(sx => makeMesh(grp, new THREE.BoxGeometry(w * 0.28, 0.84, d - 0.1), sx * w * 0.34, F + 0.45, 0, { color: 0x8fa3bf, metalness: 0.3, roughness: 0.5 }));
        makeMesh(grp, new THREE.BoxGeometry(w, 0.02, 0.02), 0, F + 0.9, d / 2, { color: mint, emissive: mint, emissiveIntensity: 0.5 });
      }
      const base = isl ? F + 0.9 : F + 0.55, top = F + 1.52, sd = isl ? 0.34 : d;
      [-1, 1].forEach(sx => makeMesh(grp, new THREE.BoxGeometry(0.04, top - base + 0.2, 0.04), sx * (w / 2 - 0.04), (base + top + 0.2) / 2, 0, rail));
      makeMesh(grp, new THREE.BoxGeometry(w - 0.06, 0.04, sd), 0, top, 0, { color: 0x24344c, metalness: 0.5 });
      makeMesh(grp, new THREE.BoxGeometry(w - 0.06, 0.02, 0.02), 0, top, sd / 2, { color: mint, emissive: mint, emissiveIntensity: 0.5 });
      [0xff4d6d, 0x46a8ff, 0xffd166, 0x39ff88].forEach((c, i) => makeMesh(grp, new THREE.BoxGeometry(0.16, 0.1, 0.12), -w * 0.3 + i * w * 0.2, top + 0.07, 0, { color: c, roughness: 0.5 }));
      makeLabel(grp, lm.label, Math.max(0.85, w * 0.5), 0, F + 1.95, 0, '#04120d', '#e6f0ff', '#39ff88');
    } else if (k === 'undercab') {
      const F = -maxH / 2;
      makeMesh(grp, new THREE.BoxGeometry(lm.w, 0.72, lm.d), 0, F + 0.36, 0, { color: 0x8fa3bf, metalness: 0.3, roughness: 0.5 });
      makeMesh(grp, new THREE.BoxGeometry(0.02, 0.3, 0.02), lm.w * 0.3, F + 0.45, lm.d / 2 + 0.01, { color: 0x4cc9ff, emissive: 0x4cc9ff, emissiveIntensity: 0.6 });
    } else if (k === 'wallcab') {
      const w = lm.w, d = lm.d, ch = 0.78;
      makeMesh(grp, new THREE.BoxGeometry(w, ch, d), 0, 0.48, 0, { color: 0x1a2a42, metalness: 0.55, roughness: 0.35 });
      makeMesh(grp, new THREE.BoxGeometry(w - 0.08, ch - 0.1, 0.02), 0, 0.48, d / 2 + 0.005, { color: 0x7fb4ff, transparent: true, opacity: 0.28 });
      makeMesh(grp, new THREE.BoxGeometry(w - 0.06, 0.02, 0.03), 0, 0.08, d / 2 - 0.02, { color: 0x4cc9ff, emissive: 0x4cc9ff, emissiveIntensity: 0.7 });
      makeLabel(grp, lm.label, Math.max(0.85, w * 0.85), 0, 1.04, 0, '#04120d', '#e6f0ff', '#4cc9ff');
    } else {
      /* Bench, PCR Bench, Microscope Station, or Sink */
      const w = lm.w, d = lm.d;
      makeMesh(grp, new THREE.BoxGeometry(w, 0.06, d), 0, -maxH / 2 + 0.78, 0, { color: 0x24344c, metalness: 0.55 });
      makeMesh(grp, new THREE.BoxGeometry(w, 0.02, 0.02), 0, -maxH / 2 + 0.78, d / 2, { color: mint, emissive: mint, emissiveIntensity: 0.5 });
      [[-w / 2 + 0.06, -d / 2 + 0.06], [w / 2 - 0.06, -d / 2 + 0.06], [-w / 2 + 0.06, d / 2 - 0.06], [w / 2 - 0.06, d / 2 - 0.06]]
        .forEach(([lx, lz]) => makeMesh(grp, new THREE.BoxGeometry(0.06, 0.76, 0.06), lx, -maxH / 2 + 0.38, lz, dark));
      if (k === 'pcr') {
        makeMesh(grp, new THREE.BoxGeometry(0.32, 0.18, 0.28), -w * 0.22, -maxH / 2 + 0.9, 0, { color: 0x4cc9ff, emissive: 0x103050, emissiveIntensity: 0.6 });
        makeMesh(grp, new THREE.BoxGeometry(0.22, 0.24, 0.16), w * 0.22, -maxH / 2 + 0.93, 0, { color: 0x7f8cff });
      } else if (k === 'scope') {
        const bx = 0, by = -maxH / 2 + 0.82;
        makeMesh(grp, new THREE.BoxGeometry(0.24, 0.05, 0.28), bx, by + 0.02, 0, { color: 0xd0dce8, metalness: 0.4 });
        makeMesh(grp, new THREE.BoxGeometry(0.08, 0.30, 0.08), bx, by + 0.18, -0.09, { color: 0xe6f0ff, metalness: 0.5 });
        makeMesh(grp, new THREE.BoxGeometry(0.18, 0.025, 0.18), bx, by + 0.14, 0.02, { color: 0x162438 });
        makeMesh(grp, new THREE.BoxGeometry(0.08, 0.012, 0.05), bx, by + 0.16, 0.02, { color: 0x39ff88, emissive: 0x39ff88, emissiveIntensity: 0.9 });
        const head = makeMesh(grp, new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), bx, by + 0.34, 0.03, { color: 0x4cc9ff, metalness: 0.6 });
        head.rotation.x = 0.55;
      } else if (k === 'sink') {
        makeMesh(grp, new THREE.BoxGeometry(w * 0.65, 0.08, d * 0.6), 0, -maxH / 2 + 0.80, 0, { color: 0x0a1424 });
        makeMesh(grp, new THREE.CylinderGeometry(0.02, 0.02, 0.22, 10), 0, -maxH / 2 + 0.92, -d * 0.26, { color: 0x9fb4d0, metalness: 0.8 });
      }
      makeLabel(grp, lm.label, Math.max(0.85, w * 0.8), 0, -maxH / 2 + 1.28, 0, '#04120d', '#e6f0ff', '#39ff88');
    }
    return grp;
  }

  function roomPoint(r, x, z) {
    const a=r.rot||0, c=Math.cos(a), s=Math.sin(a);
    return {x:r.cx+c*x-s*z,z:r.cz+s*x+c*z};
  }
  function roomVector(r, x, z) {
    const a=r.rot||0, c=Math.cos(a), s=Math.sin(a);
    return {x:c*x-s*z,z:s*x+c*z};
  }
  function wallAnchor(r, side, offset=0) {
    const p=side==='north'?roomPoint(r,offset,-r.d/2):side==='south'?roomPoint(r,offset,r.d/2):side==='west'?roomPoint(r,-r.w/2,offset):roomPoint(r,r.w/2,offset);
    const n=side==='north'?roomVector(r,0,-1):side==='south'?roomVector(r,0,1):side==='west'?roomVector(r,-1,0):roomVector(r,1,0);
    return {...p,nx:n.x,nz:n.z};
  }
  function linkIsAdjacent(link, roomById) {
    const a=roomById.get(link.roomA),b=roomById.get(link.roomB); if(!a||!b)return false;
    const A=wallAnchor(a,link.wallA,link.offsetA||0),B=wallAnchor(b,link.wallB,link.offsetB||0);
    return Math.hypot(A.x-B.x,A.z-B.z)<0.3&&A.nx*B.nx+A.nz*B.nz< -0.98;
  }
  function buildRoomShell(parent, r, doors, openings, fy) {
    const wallM = { color: 0x24364f, metalness: 0.35, roughness: 0.55 };
    const glassM = { color: 0x4cc9ff, transparent: true, opacity: 0.14, roughness: 0.15, metalness: 0.2, depthWrite: false };
    const trim = { color: 0x4cc9ff, emissive: 0x4cc9ff, emissiveIntensity: 0.55 };
    const H = 0.52, GH = 0.32, T = 0.12, nop = m => { m.userData.nopick = true; return m; };
    const x0 = -r.w / 2, x1 = r.w / 2, z0 = -r.d / 2, z1 = r.d / 2;
    nop(makeMesh(parent, new THREE.BoxGeometry(r.w, 0.06, r.d), 0, fy - 0.04, 0, { color: 0x0b1424, metalness: 0.25, roughness: 0.78 }));
    /* Subtle 1m architectural floor grid inside the room */
    const gridN = Math.max(2, Math.round(Math.max(r.w, r.d)));
    const rGrid = new THREE.GridHelper(Math.max(r.w, r.d), gridN, 0x2b5a8c, 0x13243b);
    rGrid.scale.set(r.w / Math.max(r.w, r.d), 1, r.d / Math.max(r.w, r.d));
    rGrid.position.set(0, fy - 0.008, 0);
    rGrid.userData.nopick = true;
    parent.add(rGrid);
    /* Corner architectural pillars */
    for (const cx of [x0, x1]) for (const cz of [z0, z1]) {
      nop(makeMesh(parent, new THREE.BoxGeometry(T + 0.04, H + GH + 0.06, T + 0.04), cx, fy + (H + GH) / 2, cz, { color: 0x18263a, metalness: 0.55, roughness: 0.35 }));
      nop(makeMesh(parent, new THREE.BoxGeometry(0.04, H + GH + 0.08, 0.04), cx, fy + (H + GH) / 2, cz, trim));
    }
    const wall = (a0, a1, fixed, alongX, side) => {
      const gaps = doors.filter(d => (alongX ? Math.abs(d.z - fixed) : Math.abs(d.x - fixed)) < 0.6)
        .map(d => { const c = alongX ? d.x : d.z, h = (alongX ? d.aw : d.az) / 2; return [c - h, c + h]; }).sort((a, b) => a[0] - b[0]);
      openings.filter(o=>o.side===side).forEach(o=>gaps.push([o.offset-o.width/2,o.offset+o.width/2]));
      gaps.sort((a,b)=>a[0]-b[0]);
      let cur = a0;
      const seg = (a, b) => {
        if (b - a < 0.05) return;
        const m = (a + b) / 2, l = b - a, px = alongX ? m : fixed, pz = alongX ? fixed : m;
        nop(makeMesh(parent, new THREE.BoxGeometry(alongX ? l : T, H, alongX ? T : l), px, fy + H / 2, pz, wallM));
        nop(makeMesh(parent, new THREE.BoxGeometry(alongX ? l : T * 0.45, GH, alongX ? T * 0.45 : l), px, fy + H + GH / 2, pz, glassM));
        nop(makeMesh(parent, new THREE.BoxGeometry(alongX ? l : T + 0.02, 0.025, alongX ? T + 0.02 : l), px, fy + H + GH + 0.012, pz, trim));
      };
      gaps.forEach(([a, b]) => { seg(cur, Math.min(a, a1)); cur = Math.max(cur, Math.min(b, a1)); });
      seg(cur, a1);
    };
    wall(x0, x1, z0, true,'north'); wall(x0, x1, z1, true,'south'); wall(z0, z1, x0, false,'west'); wall(z0, z1, x1, false,'east');
    if (r.name) nop(makeLabel(parent, r.name, 2.4, x0 + 1.4, fy + H + GH + 0.35, z0));
  }
  function buildCorridor(link, roomById, fy) {
    const a=roomById.get(link.roomA),b=roomById.get(link.roomB); if(!a||!b)return;
    const A=wallAnchor(a,link.wallA,link.offsetA||0),B=wallAnchor(b,link.wallB,link.offsetB||0),dx=B.x-A.x,dz=B.z-A.z;
    const length=Math.max(0.35,Math.hypot(dx,dz)),width=Math.max(0.8,Math.min(3,Number(link.width)||1.2)),angle=Math.atan2(dx,dz),H=0.55,T=0.08;
    const hall=new THREE.Group(); hall.position.set((A.x+B.x)/2,0,(A.z+B.z)/2); hall.rotation.y=angle; root.add(hall);
    const mat={color:0x14243a,metalness:0.25,roughness:0.7}, trim={color:0x39ff88,emissive:0x39ff88,emissiveIntensity:0.35};
    const floor=makeMesh(hall,new THREE.BoxGeometry(width,0.06,length),0,fy-0.04,0,mat); floor.userData.nopick=true;
    for(const side of [-1,1]){
      const wall=makeMesh(hall,new THREE.BoxGeometry(T,H,length),side*(width/2-T/2),fy+H/2,0,mat); wall.userData.nopick=true;
      const cap=makeMesh(hall,new THREE.BoxGeometry(T+0.02,0.025,length),side*(width/2-T/2),fy+H+0.012,0,trim); cap.userData.nopick=true;
    }
  }

  function drawFullMap(cfg) {
    mode = 'map';
    const { activeUnitId, selected, hitPos, searchQ } = cfg;
    const rooms = cfg.rooms || (cfg.nodes ? [{ id: 'r', name: '', w: 12, d: 7.6, cx: 0, cz: 0, nodes: cfg.nodes }] : []);
    if (!rooms.length) { height = 2; spanX = 1.6; spanZ = 3; setPanSpan(spanX); return; }
    const maxH = 1.98, fy = -maxH / 2 - 0.05;
    const bounds=rooms.flatMap(r=>[roomPoint(r,-r.w/2,-r.d/2),roomPoint(r,r.w/2,-r.d/2),roomPoint(r,r.w/2,r.d/2),roomPoint(r,-r.w/2,r.d/2)]);
    const minX=Math.min(...bounds.map(p=>p.x)),maxX=Math.max(...bounds.map(p=>p.x)),minZ=Math.min(...bounds.map(p=>p.z)),maxZ=Math.max(...bounds.map(p=>p.z));
    height = maxH;
    spanX = Math.max(maxX - minX, (maxZ-minZ) * 1.5) + 0.8;
    spanZ = maxZ - minZ;
    panMinX = minX; panMaxX = maxX;
    panCenterX = (minX + maxX) / 2;
    panCenterZ = (minZ + maxZ) / 2;
    addPedestal(fy, spanX, panCenterX, panCenterZ);
    const roomById=new Map(rooms.map(r=>[r.id,r]));
    const validSides=['north','east','south','west'];
    const allLinks=(Array.isArray(cfg.roomLinks)?cfg.roomLinks:[]).filter(l=>l&&l.roomA!==l.roomB&&roomById.has(l.roomA)&&roomById.has(l.roomB)&&validSides.includes(l.wallA)&&validSides.includes(l.wallB)&&(l.type==='door'||l.type==='corridor'));
    const activeLinks=allLinks.filter(l=>l.type==='corridor'||linkIsAdjacent(l,roomById));
    const doorsFor = r => (r.nodes||[]).filter(n => n.lmKind === 'door').map(n => {
      const q = Math.abs(Math.sin(n.rot || 0)) > 0.7;
      return { x: n.x, z: n.z, aw: q ? n.d : n.w, az: q ? n.w : n.d };
    });

    rooms.forEach(r => {
      const roomGroup=new THREE.Group(); roomGroup.position.set(r.cx,0,r.cz); roomGroup.rotation.y=-(r.rot||0); root.add(roomGroup);
      const openings=activeLinks.flatMap(l=>{const width=Math.max(0.8,Math.min(3,Number(l.width)||1.2));return l.roomA===r.id?[{side:l.wallA,offset:Number(l.offsetA)||0,width}]:l.roomB===r.id?[{side:l.wallB,offset:Number(l.offsetB)||0,width}]:[];});
      buildRoomShell(roomGroup,r,doorsFor(r),openings,fy);
      (r.nodes||[]).forEach(n => {
        let g;
        if (n.type === 'unit') {
          const isAct = n.unit.id === activeUnitId;
          g = buildUnitGroup(roomGroup, n.unit, n.model, selected, hitPos, searchQ, isAct, true);
          g.position.set(n.x, -(maxH - n.model.h) / 2, n.z);
          if (isAct) {
            const pad = new THREE.Mesh(new THREE.RingGeometry(n.w * 0.55, n.w * 0.62, 32),
              new THREE.MeshBasicMaterial({ color: 0x4cc9ff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
            pad.rotation.x = -Math.PI / 2; pad.position.set(n.x, -maxH / 2 - 0.04, n.z); roomGroup.add(pad);
          }
        } else if (n.type === 'landmark') {
          g = buildLandmarkGroup(roomGroup, n);
          g.position.set(n.x, 0, n.z);
        } else {
          g = buildCabinetGroup(roomGroup, n.type, n.cab.name, n.cab.items, searchQ);
          g.position.set(n.x, -(maxH - 1.9) / 2, n.z);
        }
        g.rotation.y = -(n.rot || 0);
      });
    });
    activeLinks.filter(l=>l.type==='corridor').forEach(l=>buildCorridor(l,roomById,fy));
    if (hitPos !== null || searchQ) open = true;
  }

  function drawBox3D(found) {
    mode = 'box';
    const { b: box } = found;
    const n = box.size, trayW = 1.65, step = (trayW - 0.14) / n, tubeR = Math.min(0.065, step * 0.36);
    height = 1.5; spanX = 1.8; spanZ = 1.8; setPanSpan(spanX);
    addPedestal(-0.24, 2.2);

    makeMesh(root, new THREE.BoxGeometry(trayW, 0.18, trayW), 0, -0.1, 0, { color: 0x16243a, metalness: 0.45, roughness: 0.4 });
    makeLabel(root, `${box.name} · ${n}×${n}`, trayW * 0.72, 0, -0.1, trayW / 2 + 0.008);
    const lid = makeMesh(root, new THREE.BoxGeometry(trayW + 0.04, 0.03, trayW + 0.04), 0, 0.42, -trayW * 0.65, { color: 0x8fd3ff, transparent: true, opacity: 0.22, roughness: 0.15 });
    lid.rotation.x = -0.95;

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const pos = `${r}-${c}`, item = box.items[pos];
        const x = -trayW / 2 + 0.07 + step * (c + 0.5), z = -trayW / 2 + 0.07 + step * (r + 0.5);
        const sock = new THREE.Mesh(new THREE.RingGeometry(tubeR * 0.75, tubeR * 1.05, 16),
          new THREE.MeshBasicMaterial({ color: 0x3b5882, side: THREE.DoubleSide }));
        sock.rotation.x = -Math.PI / 2; sock.position.set(x, 0.001, z); root.add(sock);

        if (item) {
          const tCol = TYPE_HEX[item.type] || TYPE_HEX.Other;
          const isHit = pos === found.hitPos;
          const tubeH = tubeR * 3.4;
          const tube = makeMesh(root, new THREE.CylinderGeometry(tubeR * 0.85, tubeR * 0.72, tubeH, 14), x, tubeH / 2, z, {
            color: 0xdff2ff, transparent: true, opacity: 0.55, roughness: 0.15
          });
          makeMesh(root, new THREE.CylinderGeometry(tubeR * 0.7, tubeR * 0.62, tubeH * 0.55, 12), x, tubeH * 0.3, z, {
            color: tCol, emissive: tCol, emissiveIntensity: isHit ? 0.9 : 0.35
          });
          const cap = makeMesh(root, new THREE.CylinderGeometry(tubeR, tubeR, tubeR * 0.75, 14), x, tubeH + tubeR * 0.35, z, {
            color: isHit ? 0xff2bd6 : tCol, emissive: isHit ? 0xff2bd6 : tCol, emissiveIntensity: 0.55
          });
          tube.userData = cap.userData = { kind: 'slot', box, pos, label: `${String.fromCharCode(65 + r)}${c + 1} · ${item.name} (${item.type})` };
          targets.push(tube, cap);
        } else {
          const pad = makeMesh(root, new THREE.CylinderGeometry(tubeR * 0.9, tubeR * 0.9, 0.015, 12), x, 0.008, z, {
            color: 0x0b1424, transparent: true, opacity: 0.6
          });
          pad.userData = { kind: 'slot', box, pos, label: `${String.fromCharCode(65 + r)}${c + 1} · Empty slot (click to add)` };
          targets.push(pad);
        }
      }
    }
  }

  function clearScene() {
    root.traverse(o => { o.geometry?.dispose(); if (o.material && !o.material.userData.shared) { o.material.map?.dispose(); o.material.dispose(); } });
    scene.remove(root); root = new THREE.Group(); scene.add(root);
    targets = []; doors = []; lids = []; beacons = []; hovered = null; hud.textContent = '';
  }

  window.draw3D = cfg => {
    const prevMode = mode;
    const prevPanCenterX = panCenterX;
    clearScene();
    if (cfg.foundBox) {
      drawBox3D({ ...cfg.foundBox, hitPos: cfg.hitPos });
      if (prevMode !== 'box') { yaw = 0.28; pitch = 0.62; zoom = 1.05; }
    } else if (cfg.mode === 'map') {
      drawLabMap3D(cfg.units, cfg.unit?.id, cfg.selected, cfg.hitPos, cfg.searchQ);
      if (prevMode !== 'map') { yaw = 0.08; pitch = 0.22; zoom = 1; }
    } else if (cfg.unit) {
      drawUnit3D(cfg.unit, cfg.model, cfg.selected, cfg.hitPos, cfg.searchQ);
      if (prevMode !== 'unit') { yaw = 0.22; pitch = 0.16; zoom = 1; }
    }
    if (prevMode !== mode) { panX = panCenterX; panY = 0; targetZ = panCenterZ; }
    else if (mode === 'map') { panX += panCenterX - prevPanCenterX; targetZ = panCenterZ; }
    renderFrame();
  };

  window.drawFullMap3D = cfg => {
    const prevMode = mode;
    const prevPanCenterX = panCenterX;
    clearScene();
    try { drawFullMap(cfg); } catch (err) { console.error(err); hud.textContent = '3D map error: ' + err.message; }
    if (prevMode !== 'map') { yaw = 0.25; pitch = 0.46; zoom = 0.95; }
    panX = prevMode === 'map' ? panX + panCenterX - prevPanCenterX : panCenterX;
    targetZ = panCenterZ;
    if (prevMode !== 'map') panY = 0;
    renderFrame();
  };

  window.drawStock3D = (kind, cabNames, items, searchQ) => {
    const prevMode = mode;
    clearScene();
    drawCabinets3D(kind, cabNames, items, searchQ);
    if (prevMode !== 'stock') { yaw = 0.08; pitch = 0.18; zoom = 1; }
    if (prevMode !== 'stock') { panX = panCenterX; panY = 0; targetZ = 0; }
    renderFrame();
  };

  let start = null, last = null, panning = false, pinchDist = null;
  const ptrs = new Map();
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  function hitTest(e) {
    if (dirtyFlag) { dirtyFlag = false; doRender(); }
    const r = view.getBoundingClientRect();
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ptr, camera);
    /* every solid mesh can block a click; glass/transparent ones only count if clickable */
    const pool = [];
    root.traverse(o => { if (o.isMesh && !o.userData.nopick && (o.userData.label || !o.material.transparent)) pool.push(o); });
    return ray.intersectObjects(pool, false)[0]?.object || null;
  }

  view.oncontextmenu = e => e.preventDefault();
  view.addEventListener('wheel', e => {
    e.preventDefault();
    const step = Math.max(-0.07, Math.min(0.07, -e.deltaY * 0.0007));
    setZoom(zoom * (1 + step));
    renderFrame();
  }, { passive: false });

  view.onpointerdown = e => {
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinchDist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      last = null; return;
    }
    panning = e.button === 2 || e.shiftKey;
    start = last = [e.clientX, e.clientY];
    view.setPointerCapture(e.pointerId);
  };
  view.onpointermove = e => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinchDist) { setZoom(zoom * (d / pinchDist)); renderFrame(); }
      pinchDist = d; return;
    }
    if (last) {
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      if (panning) {
        const limits = panLimits();
        const fitH = Math.max(height * 1.85, spanX * 0.72);
        const panSpeed = fitH * Math.max(1, 0.85 / camera.aspect) / zoom / Math.max(1, view.clientHeight);
        panX = Math.max(limits.minX, Math.min(limits.maxX, panX - dx * panSpeed));
        panY = Math.max(limits.minY, Math.min(limits.maxY, panY + dy * panSpeed));
      }
      else { yaw -= dx * 0.0038; pitch = Math.max(-0.35, Math.min(1.48, pitch + dy * 0.003)); }
      last = [e.clientX, e.clientY]; renderFrame();
      return;
    }
    const _n = performance.now(); if (_n - (window._ht || 0) < 60) return; window._ht = _n;
    const hitObj = hitTest(e);
    const next = hitObj?.userData?.label ? hitObj : null;
    if (next !== hovered) {
      hovered = next;
      view.style.cursor = hovered ? 'pointer' : 'grab';
      hud.textContent = hovered ? hovered.userData.label : '';
    }
  };
  view.onpointerup = e => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinchDist = null;
    const tap = !panning && start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 6;
    start = last = null; panning = false;
    if (!tap) return;
    const hitObj = hitTest(e);
    const u = hitObj?.userData;
    if (!u) return;
    if (u.kind === 'box') window.pick3D(u.unitId, u.id);
    else if (u.kind === 'unit') window.pick3D(u.unitId, null, true);
    else if (u.kind === 'slot') window.openSlot3D(u.box, u.pos);
    else if (u.kind === 'stock') window.pickStockItem3D(u.stockKind, u.item);
  };
  view.onpointercancel = e => { ptrs.delete(e.pointerId); pinchDist = null; start = last = null; panning = false; };
  view.ondblclick = () => document.getElementById('front').click();
  document.getElementById('front').onclick = () => {
    const baseYaw = mode === 'box' ? 0 : mode === 'map' || mode === 'stock' ? 0.08 : 0.22;
    const turn = Math.PI * 2;
    yaw = Math.round((yaw - baseYaw) / turn) * turn + baseYaw;
    pitch = mode === 'box' ? 0.55 : 0.22; zoom = 1; panX = mode === 'map' ? panCenterX : 0; panY = 0; targetZ = mode === 'map' ? panCenterZ : 0; renderFrame();
  };
  document.getElementById('topView')?.addEventListener('click', () => {
    const turn = Math.PI * 2;
    yaw = Math.round(yaw / turn) * turn;
    pitch = 1.42; zoom = 1; panX = mode === 'map' ? panCenterX : 0; panY = 0; targetZ = mode === 'map' ? panCenterZ : 0; renderFrame();
  });
  document.getElementById('door').onclick = () => { open = !open; };
  document.getElementById('zoomIn').onclick = () => { setZoom(zoom * 1.1); renderFrame(); };
  document.getElementById('zoomOut').onclick = () => { setZoom(zoom / 1.1); renderFrame(); };
  addEventListener('resize', renderFrame);
  window.update3D();
} catch (err) {
  console.error(err);
  view.textContent = '3D view could not load. The box lists below still work.';
}
