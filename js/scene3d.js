
/* AzizLab 3D layer
   WebGL molecular depth field + biological structures + 3D card tilt.
   Dynamic HELIX text exclusion zone with responsive boundary tracking.
*/
(function () {
  'use strict';

  if (!window.THREE) return;

  var reduce = window.matchMedia &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 3D card tilt ---------- */

  var st = document.createElement('style');

  st.textContent =
    '.card .glare{' +
    'position:absolute;inset:0;pointer-events:none;opacity:0;' +
    'transition:opacity .25s;' +
    'background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),' +
    'rgba(255,255,255,.13),transparent 55%)}' +
    '.card:hover .glare{opacity:1}';

  document.head.appendChild(st);

  if (!reduce) {
    Array.prototype.forEach.call(
      document.querySelectorAll('.card'),
      function (c) {
        var g = document.createElement('i');
        g.className = 'glare';
        c.appendChild(g);

        c.addEventListener('pointermove', function (e) {
          if (e.pointerType !== 'mouse') return;

          var r = c.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width - .5;
          var y = (e.clientY - r.top) / r.height - .5;

          c.style.transition =
            'transform .1s ease-out, border-color .3s, background .3s';

          c.style.transform =
            'perspective(900px) rotateX(' +
            (-y * 9).toFixed(2) + 'deg) rotateY(' +
            (x * 11).toFixed(2) + 'deg) translateY(-6px)';

          c.style.setProperty('--gx', (x + .5) * 100 + '%');
          c.style.setProperty('--gy', (y + .5) * 100 + '%');
        });

        c.addEventListener('pointerleave', function () {
          c.style.transition = '';
          c.style.transform = '';
        });
      }
    );
  }

  /* ---------- WebGL depth field ---------- */

  var cv = document.createElement('canvas');
  cv.id = 'bg3d';
  cv.setAttribute('aria-hidden', 'true');

  cv.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;' +
    'z-index:-3;pointer-events:none';

  var bg = document.getElementById('bg');
  if (!bg) return;

  bg.parentNode.insertBefore(cv, bg.nextSibling);

  var rd;

  try {
    rd = new THREE.WebGLRenderer({
      canvas: cv,
      antialias: true,
      alpha: true
    });
  } catch (e) {
    cv.remove();
    return;
  }

  window.LAB3D = true;

  rd.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, 1.5)
  );

  var CYAN = 0x4cc9ff;
  var GFP = 0x39ff88;

  var scene = new THREE.Scene();

  var cam = new THREE.PerspectiveCamera(
    55, 1, .1, 80
  );

  scene.fog = new THREE.Fog(0x04070d, 12, 36);

  var world = new THREE.Group();
  scene.add(world);

  /* ---------- Particle texture ---------- */

  function dotTex() {
    var c = document.createElement('canvas');
    c.width = c.height = 64;

    var x = c.getContext('2d');

    var g = x.createRadialGradient(
      32, 32, 0,
      32, 32, 32
    );

    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(.35, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');

    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);

    return new THREE.CanvasTexture(c);
  }

  /* ---------- Molecular network ---------- */

  var N = 90;
  var BX = 18;
  var BY = 10;
  var BZ = 9;
  var LINK = 4.4;
  var MAXSEG = N * 6;

  var pos = new Float32Array(N * 3);
  var vel = [];

  for (var i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * BX;
    pos[i * 3 + 1] = (Math.random() * 2 - 1) * BY;
    pos[i * 3 + 2] = -Math.random() * BZ * 2 + 2;

    vel.push([
      (Math.random() - .5) * .35,
      (Math.random() - .5) * .35,
      (Math.random() - .5) * .25
    ]);
  }

  var pg = new THREE.BufferGeometry();

  pg.setAttribute(
    'position',
    new THREE.BufferAttribute(pos, 3)
  );

  var pMat = new THREE.PointsMaterial({
    map: dotTex(),
    color: CYAN,
    size: .5,
    transparent: true,
    opacity: .85,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  world.add(new THREE.Points(pg, pMat));

  var lpos = new Float32Array(MAXSEG * 6);
  var lg = new THREE.BufferGeometry();

  lg.setAttribute(
    'position',
    new THREE.BufferAttribute(lpos, 3)
      .setUsage(THREE.DynamicDrawUsage)
  );

  lg.setDrawRange(0, 0);

  var lMat = new THREE.LineBasicMaterial({
    color: CYAN,
    transparent: true,
    opacity: .28,
    depthWrite: false
  });

  world.add(new THREE.LineSegments(lg, lMat));

  /* ---------- Biological structures ---------- */

  var wMat = new THREE.MeshBasicMaterial({
    color: CYAN,
    wireframe: true,
    transparent: true,
    opacity: .3,
    depthWrite: false
  });

  var lgM = new THREE.LineBasicMaterial({
    color: CYAN,
    transparent: true,
    opacity: .45
  });

  var bodies = [];

  function capsid(s) {
    return new THREE.Mesh(
      new THREE.IcosahedronGeometry(s, 1),
      wMat
    );
  }

  function phage(s) {
    var g = new THREE.Group();

    var h = new THREE.Mesh(
      new THREE.IcosahedronGeometry(.5, 0),
      wMat
    );

    h.position.y = .85;
    g.add(h);

    var t = new THREE.Mesh(
      new THREE.CylinderGeometry(.07, .07, 1.2, 6, 4),
      wMat
    );

    t.position.y = -.1;
    g.add(t);

    var pts = [];

    for (var k = 0; k < 6; k++) {
      var a = k * Math.PI / 3;

      pts.push(
        new THREE.Vector3(0, -.65, 0),
        new THREE.Vector3(
          Math.cos(a) * .6,
          -1.25,
          Math.sin(a) * .6
        )
      );
    }

    g.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(pts),
        lgM
      )
    );

    g.scale.setScalar(s);

    return g;
  }

  [
    ['c', 1.7, -12, 6, 5],
    ['p', 1.5, -9, -7, -3],
    ['c', 1.0, -5, 3, -6],
    ['p', 1.1, -14, -5, 4],
    ['c', 2.2, -16, -9, -9],
    ['p', 1.8, -11, 8, -7],
    ['c', .8, -3, -4, 6]
  ].forEach(function (d) {
    var o = d[0] === 'c'
      ? capsid(d[1])
      : phage(d[1]);

    o.position.set(
      d[3] * 1.5,
      d[4],
      d[2]
    );

    o.userData = {
      rx: (Math.random() - .5) * .4,
      ry: (Math.random() - .5) * .5,
      rz: (Math.random() - .5) * .3,
      dy: .15 + Math.random() * .15,
      y0: d[4],
      ph: Math.random() * 6.28,
      homeX: d[3] * 1.5,
      homeY: d[4]
    };

    world.add(o);
    bodies.push(o);
  });

  /* ---------- HELIX exclusion zone ---------- */

  var helixZone = {
    x: 0,
    y: 0,
    radiusX: 1,
    radiusY: 1,
    active: false
  };

  // Find visible text and output inside the floating assistant.
  function findHelixTextBounds() {
    var roots = document.querySelectorAll(
      '.helix .helix-text, .helix .helix-out'
    );

    var elements = [];

    roots.forEach(function (root) {
      elements.push(root);

      root.querySelectorAll('*').forEach(function (child) {
        elements.push(child);
      });
    });

    var bounds = null;

    elements.forEach(function (el) {
      var style = getComputedStyle(el);

      if (
        style.display === 'none' ||
        style.visibility === 'hidden'
      ) return;

      var r = el.getBoundingClientRect();

      if (!r.width || !r.height) return;

      if (
        r.bottom <= 0 ||
        r.top >= innerHeight ||
        r.right <= 0 ||
        r.left >= innerWidth
      ) return;

      if (!bounds) {
        bounds = {
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom
        };
      } else {
        bounds.left = Math.min(bounds.left, r.left);
        bounds.right = Math.max(bounds.right, r.right);
        bounds.top = Math.min(bounds.top, r.top);
        bounds.bottom = Math.max(bounds.bottom, r.bottom);
      }
    });

    return bounds;
  }

  // Convert screen coordinates to molecular-world coordinates.
  function screenToWorld(x, y) {
    var ndc = new THREE.Vector3(
      (x / innerWidth) * 2 - 1,
      -(y / innerHeight) * 2 + 1,
      .5
    );

    ndc.unproject(cam);

    var dir = ndc.sub(cam.position).normalize();
    var planeZ = -4;

    if (Math.abs(dir.z) < .0001) return null;

    var distance = (planeZ - cam.position.z) / dir.z;

    if (distance <= 0) return null;

    var point = cam.position.clone().add(
      dir.multiplyScalar(distance)
    );

    world.updateMatrixWorld(true);

    return world.worldToLocal(point);
  }

  function updateHelixZone() {
    var r = findHelixTextBounds();

    if (!r) {
      helixZone.active = false;
      return;
    }

    var corners = [
      screenToWorld(r.left, r.top),
      screenToWorld(r.right, r.top),
      screenToWorld(r.left, r.bottom),
      screenToWorld(r.right, r.bottom)
    ];

    if (corners.some(function (p) { return !p; })) {
      helixZone.active = false;
      return;
    }

    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    var maxY = -Infinity;

    corners.forEach(function (p) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    });

    helixZone.x = (minX + maxX) / 2;
    helixZone.y = (minY + maxY) / 2;

    var padding = .55;

    helixZone.radiusX = Math.max(
      .7,
      (maxX - minX) / 2 + padding
    );

    helixZone.radiusY = Math.max(
      .55,
      (maxY - minY) / 2 + padding
    );

    helixZone.active = true;
  }

  /* ---------- Smooth particle avoidance ---------- */

  function repelParticle(x, y, vx, vy, dt) {
    if (!helixZone.active || dt <= 0) {
      return [vx, vy];
    }

    var dx = x - helixZone.x;
    var dy = y - helixZone.y;

    var nx = dx / helixZone.radiusX;
    var ny = dy / helixZone.radiusY;

    var d = Math.sqrt(nx * nx + ny * ny);

    if (d < 1.2) {
      var len = Math.max(d, .01);
      var force = (1.2 - d) * 1.8;

      vx += (nx / len) * force * dt;
      vy += (ny / len) * force * dt;
    }

    return [vx, vy];
  }

  /* ---------- Fluorescence mode ---------- */

  function recolour() {
    var f = document.body.classList.contains('fluoro');
    var c = f ? GFP : CYAN;

    pMat.color.setHex(c);
    lMat.color.setHex(c);
    wMat.color.setHex(c);
    lgM.color.setHex(c);

    scene.fog.color.setHex(
      f ? 0x010306 : 0x04070d
    );
  }

  new MutationObserver(recolour).observe(
    document.body,
    {
      attributes: true,
      attributeFilter: ['class']
    }
  );

  recolour();

  /* ---------- Pointer and scroll parallax ---------- */

  var px = 0;
  var py = 0;
  var cx = 0;
  var cy = 0;

  addEventListener('pointermove', function (e) {
    px = e.clientX / innerWidth - .5;
    py = e.clientY / innerHeight - .5;
  });

  function resize() {
    var w = innerWidth;
    var h = innerHeight;

    rd.setSize(w, h, false);

    cam.aspect = w / h;
    cam.updateProjectionMatrix();

    cam.position.set(cx, cy, 12);
    cam.lookAt(0, cy * .3, -4);
    cam.updateMatrixWorld(true);

    updateHelixZone();

    if (reduce) render(0);
  }

  addEventListener('resize', resize);

  /* ---------- Animation loop ---------- */

  var last = 0;

  function render(t) {
    var dt = Math.min((t - last) / 1000, .05);
    last = t;

    if (reduce) dt = 0;

    // Update camera before calculating the exclusion zone.
    var sy = window.scrollY || 0;

    world.rotation.y =
      Math.sin(t / 9000) * .12 + sy * .0004;

    cx += (px * 3.2 - cx) * .05;
    cy += (-py * 2.2 - sy * .004 - cy) * .05;

    cam.position.set(cx, cy, 12);
    cam.lookAt(0, cy * .3, -4);
    cam.updateMatrixWorld(true);

    updateHelixZone();

    var seg = 0;
    var i, j;

    /* ---------- Update molecular nodes ---------- */

    for (i = 0; i < N; i++) {
      var v = vel[i];
      var k = i * 3;

      var avoidance = repelParticle(
        pos[k],
        pos[k + 1],
        v[0],
        v[1],
        dt
      );

      v[0] = avoidance[0];
      v[1] = avoidance[1];

      var speed = Math.sqrt(
        v[0] * v[0] + v[1] * v[1]
      );

      if (speed > .55) {
        v[0] *= .55 / speed;
        v[1] *= .55 / speed;
      }

      pos[k] += v[0] * dt;
      pos[k + 1] += v[1] * dt;
      pos[k + 2] += v[2] * dt;

      if (pos[k] > BX) pos[k] = -BX;
      else if (pos[k] < -BX) pos[k] = BX;

      if (pos[k + 1] > BY) pos[k + 1] = -BY;
      else if (pos[k + 1] < -BY) pos[k + 1] = BY;

      if (pos[k + 2] > 3 || pos[k + 2] < -BZ * 2) {
        v[2] = -v[2];
      }
    }

    /* ---------- Rebuild molecular bonds ---------- */

    for (i = 0; i < N && seg < MAXSEG; i++) {
      for (j = i + 1; j < N && seg < MAXSEG; j++) {
        var dx = pos[i * 3] - pos[j * 3];
        var dy = pos[i * 3 + 1] - pos[j * 3 + 1];
        var dz = pos[i * 3 + 2] - pos[j * 3 + 2];

        if (dx * dx + dy * dy + dz * dz < LINK * LINK) {
          var o = seg * 6;

          lpos[o] = pos[i * 3];
          lpos[o + 1] = pos[i * 3 + 1];
          lpos[o + 2] = pos[i * 3 + 2];

          lpos[o + 3] = pos[j * 3];
          lpos[o + 4] = pos[j * 3 + 1];
          lpos[o + 5] = pos[j * 3 + 2];

          seg++;
        }
      }
    }

    lg.setDrawRange(0, seg * 2);

    lg.attributes.position.needsUpdate = true;
    pg.attributes.position.needsUpdate = true;

    /* ---------- Animate capsids and bacteriophages ---------- */

    bodies.forEach(function (b) {
      var u = b.userData;

      var targetY =
        u.homeY + Math.sin(t / 1000 * u.dy + u.ph) * 1.2;

      var targetX = u.homeX;

      if (helixZone.active) {
        var dx = targetX - helixZone.x;
        var dy = targetY - helixZone.y;

        var nx = dx / (helixZone.radiusX + 1.5);
        var ny = dy / (helixZone.radiusY + 1.0);

        var d = Math.sqrt(nx * nx + ny * ny);

        if (d < 1.25) {
          var len = Math.max(d, .01);
          var push = (1.25 - d) * 1.5;

          targetX += (nx / len) * push;
          targetY += (ny / len) * push;
        }
      }

      b.position.x += (targetX - b.position.x) * .035;
      b.position.y += (targetY - b.position.y) * .035;

      b.rotation.x += u.rx * dt;
      b.rotation.y += u.ry * dt;
      b.rotation.z += u.rz * dt;
    });

    rd.render(scene, cam);

    if (!reduce) {
      requestAnimationFrame(render);
    }
  }

  /* ---------- Initialize ---------- */

  resize();

  if (reduce) {
    render(0);
  } else {
    requestAnimationFrame(render);
  }

})();
