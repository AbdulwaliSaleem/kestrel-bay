// Kestrel Bay - city generation, collision, road graph, lighting
window.KB = window.KB || {};
(function () {
  'use strict';
  const N = 8, P = 64, RW = 14, O = -(N * P) / 2, HALF = RW / 2, SIDE = 4;
  const SHORE = O + N * P + 44; // x where the sand meets the sea
  const bounds = { minX: O - 10, maxX: SHORE - 2, minZ: O - 10, maxZ: O + N * P + 10 };
  const MAPMIN = -300, MAPMAX = 340, MAPPX = 1024;
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const rr = (a, b) => a + rnd() * (b - a);
  const pick = a => a[Math.floor(rnd() * a.length)];

  const colliders = [], cells = new Map(), CELL = 32;
  const cellKey = (cx, cz) => cx * 1000 + cz;
  function addCollider(c) {
    colliders.push(c);
    const x0 = Math.floor(c.minX / CELL), x1 = Math.floor(c.maxX / CELL), z0 = Math.floor(c.minZ / CELL), z1 = Math.floor(c.maxZ / CELL);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const k = cellKey(x, z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(c);
    }
  }
  function query(x, z, r) {
    const out = [], seen = new Set();
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const l = cells.get(cellKey(i, j)); if (!l) continue;
      for (const c of l) if (!seen.has(c)) { seen.add(c); out.push(c); }
    }
    return out;
  }
  // Push a circle at p (object with x,z) out of buildings, trees and the world edge.
  function resolveCircle(p, r, y) {
    let hit = false, nx = 0, nz = 0;
    for (const c of query(p.x, p.z, r + 1)) {
      if (y !== undefined && c.h !== undefined && y > c.h + 0.3) continue; // above it (roofs)
      if (c.r !== undefined) {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = r + c.r;
        if (d < m && d > 1e-6) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); hit = true; nx = dx / d; nz = dz / d; }
        continue;
      }
      const qx = Math.max(c.minX, Math.min(p.x, c.maxX)), qz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
      let dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d < 1e-6) { // centre inside: push out along the shortest axis
          const l = p.x - c.minX, rt = c.maxX - p.x, b = p.z - c.minZ, t = c.maxZ - p.z, m = Math.min(l, rt, b, t);
          if (m === l) { p.x = c.minX - r; nx = -1; nz = 0; } else if (m === rt) { p.x = c.maxX + r; nx = 1; nz = 0; }
          else if (m === b) { p.z = c.minZ - r; nx = 0; nz = -1; } else { p.z = c.maxZ + r; nx = 0; nz = 1; }
        } else { p.x += dx / d * (r - d); p.z += dz / d * (r - d); nx = dx / d; nz = dz / d; }
        hit = true;
      }
    }
    if (p.x < bounds.minX + r) { p.x = bounds.minX + r; hit = true; nx = 1; nz = 0; }
    if (p.x > bounds.maxX - r) { p.x = bounds.maxX - r; hit = true; nx = -1; nz = 0; }
    if (p.z < bounds.minZ + r) { p.z = bounds.minZ + r; hit = true; nx = 0; nz = 1; }
    if (p.z > bounds.maxZ - r) { p.z = bounds.maxZ - r; hit = true; nx = 0; nz = -1; }
    return { hit, nx, nz };
  }
  function insideBuilding(x, z) {
    for (const c of query(x, z, 0.5)) if (c.r === undefined && c.tall && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ) return true;
    return false;
  }
  function lineBlocked(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 4);
    for (let i = 1; i < n; i++) { const t = i / n; if (insideBuilding(ax + (bx - ax) * t, az + (bz - az) * t)) return true; }
    return false;
  }
  // stunt ramps: height rises along the ramp's heading, then drops off the top edge
  const ramps = [];
  function rampHeight(x, z) {
    for (const r of ramps) {
      const dx = x - r.x, dz = z - r.z, s = Math.sin(r.ang), c = Math.cos(r.ang), along = dx * s + dz * c, lat = dx * c - dz * s;
      if (Math.abs(lat) < r.wid / 2 && along > -r.len / 2 && along < r.len / 2) return r.h * (along + r.len / 2) / r.len;
    }
    return 0;
  }
  // sidewalk top is raised slightly
  function groundY(x, z) {
    const lx = x - O, lz = z - O;
    if (lx < 0 || lz < 0 || lx > N * P || lz > N * P) return x > O + N * P ? rampHeight(x, z) : 0;
    const fx = lx % P, fz = lz % P;
    return (fx > HALF && fx < P - HALF && fz > HALF && fz < P - HALF) ? 0.25 : 0;
  }
  function districtAt(x, z) {
    if (x > O + N * P + HALF) return 'Kestrel Beach';
    const bx = Math.floor((x - O) / P), bz = Math.floor((z - O) / P);
    return blockType(bx, bz).name;
  }
  const PARKS = { '2,3': 'Kestrel Park', '5,6': 'Harbor Green' };
  function blockType(bx, bz) {
    if (PARKS[bx + ',' + bz]) return { name: PARKS[bx + ',' + bz], kind: 'park' };
    if (bx >= 7) return { name: 'Sunstrip', kind: 'hotel' };
    if (bz >= 7 || bz < 0) return { name: 'Dockside', kind: 'ware' };
    if (bx >= 3 && bx <= 5 && bz >= 2 && bz <= 5) return { name: 'Downtown', kind: 'tower' };
    if (bx <= 2) return { name: 'Palm Heights', kind: 'house' };
    return { name: 'Old Market', kind: 'mixed' };
  }

  // ---------- textures ----------
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function facade(kind) {
    const S = 256, c = canvas(S, S), e = canvas(S, S), g = c.getContext('2d'), ge = e.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
    const cols = kind === 'house' ? 4 : 8, rows = kind === 'house' ? 4 : 8, cw = S / cols, ch = S / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = i * cw, y = j * ch;
      if (kind === 'tower') { g.fillStyle = j % 2 ? '#3f5f86' : '#4a6d96'; g.fillRect(x + 2, y + 3, cw - 4, ch - 6); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 2, y + 3, cw * 0.35, ch - 6); }
      else if (kind === 'ware') { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + cw / 2, 0, 2, S); if (j === 1) { g.fillStyle = '#4b5966'; g.fillRect(x + 6, y + 8, cw - 12, ch * 0.4); } }
      else { g.fillStyle = kind === 'hotel' ? '#2f8f9a' : '#3d5568'; g.fillRect(x + cw * 0.22, y + ch * 0.2, cw * 0.56, ch * 0.55); if (kind === 'hotel') { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, y + ch * 0.82, cw, 3); } }
      const lit = kind === 'ware' ? (j === 1 && rnd() < 0.3) : rnd() < 0.38;
      if (lit) { ge.fillStyle = pick(['#ffd98a', '#ffe9b8', '#fff3d6', '#bfe8ff']); if (kind === 'tower') ge.fillRect(x + 2, y + 3, cw - 4, ch - 6); else if (kind === 'ware') ge.fillRect(x + 6, y + 8, cw - 12, ch * 0.4); else ge.fillRect(x + cw * 0.22, y + ch * 0.2, cw * 0.56, ch * 0.55); }
    }
    if (kind !== 'ware') { g.fillStyle = 'rgba(0,0,0,.08)'; for (let j = 0; j < rows; j++) g.fillRect(0, j * ch, S, 2); }
    return { map: tex(c), emap: tex(e) };
  }
  function tex(c) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
  function roadTex() {
    const c = canvas(64, 256), g = c.getContext('2d');
    g.fillStyle = '#34373d'; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 500; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.08)'; g.fillRect(rnd() * 64, rnd() * 256, 2, 2); }
    g.fillStyle = '#e8c547'; for (let y = 0; y < 256; y += 64) g.fillRect(30, y + 8, 4, 40);
    g.fillStyle = '#d9d9d9'; g.fillRect(3, 0, 2, 256); g.fillRect(59, 0, 2, 256);
    return tex(c);
  }
  function crossTex() {
    const c = canvas(128, 128), g = c.getContext('2d');
    g.fillStyle = '#34373d'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#e6e6e6';
    for (let i = 0; i < 8; i++) { const o = 14 + i * 13; g.fillRect(o, 2, 7, 14); g.fillRect(o, 112, 7, 14); g.fillRect(2, o, 14, 7); g.fillRect(112, o, 14, 7); }
    return tex(c);
  }

  // merge simple geometries (position+normal) into one non-indexed geometry
  function merge(list) {
    const pos = [], nor = [];
    for (const { geo, m } of list) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) g.applyMatrix4(m);
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return out;
  }
  const M4 = () => new THREE.Matrix4();

  // ---------- build ----------
  const W = { N, P, RW, O, HALF, SHORE, bounds, colliders, query, resolveCircle, lineBlocked, insideBuilding, groundY, districtAt, blockType, MAPMIN, MAPMAX, MAPPX, rnd, rr };
  W.nodes = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) W.nodes.push({ i, j, x: O + i * P, z: O + j * P });
  W.node = (i, j) => (i < 0 || j < 0 || i > N || j > N) ? null : W.nodes[i * (N + 1) + j];
  W.nearestNode = (x, z) => W.node(Math.max(0, Math.min(N, Math.round((x - O) / P))), Math.max(0, Math.min(N, Math.round((z - O) / P))));
  W.neighbors = n => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => W.node(n.i + a, n.j + b)).filter(Boolean);
  W.randomRoadPoint = function () {
    const a = W.nodes[Math.floor(rnd() * W.nodes.length)], nb = W.neighbors(a), b = nb[Math.floor(rnd() * nb.length)], t = rr(0.25, 0.75);
    return { from: a, to: b, t, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  };
  // sidewalk spot next to a road (for markers and pedestrians)
  W.curbSpot = function (bx, bz, side, t) {
    const x0 = O + bx * P + HALF + 1.6, x1 = O + (bx + 1) * P - HALF - 1.6, z0 = O + bz * P + HALF + 1.6, z1 = O + (bz + 1) * P - HALF - 1.6;
    if (side === 0) return { x: x0 + (x1 - x0) * t, z: z0 }; if (side === 1) return { x: x1, z: z0 + (z1 - z0) * t };
    if (side === 2) return { x: x0 + (x1 - x0) * t, z: z1 }; return { x: x0, z: z0 + (z1 - z0) * t };
  };

  W.build = function (scene, renderer) {
    const maxA = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    W.sceneRef = scene;
    // lights
    W.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6b5a45, 0.75); scene.add(W.hemi);
    W.sun = new THREE.DirectionalLight(0xfff1d6, 0.95);
    W.sun.castShadow = true; W.sun.shadow.mapSize.set(2048, 2048);
    const sc = W.sun.shadow.camera; sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 1; sc.far = 400;
    W.sun.shadow.bias = -0.0006; scene.add(W.sun); scene.add(W.sun.target);
    scene.fog = new THREE.Fog(0xbfe3f2, 140, 560);
    scene.background = new THREE.Color(0xbfe3f2);
    W.sunDisc = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff2c4, fog: false }));
    scene.add(W.sunDisc);

    // ground, beach, sea
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ color: 0x5f8a4f }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; ground.receiveShadow = true; scene.add(ground);
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(SHORE - (O + N * P), 1400), new THREE.MeshLambertMaterial({ color: 0xf0d79a }));
    sand.rotation.x = -Math.PI / 2; sand.position.set((O + N * P + SHORE) / 2 + 3, -0.02, 0); sand.receiveShadow = true; scene.add(sand);
    W.seaMat = new THREE.MeshLambertMaterial({ color: 0x1f8fb3, transparent: true, opacity: 0.92 });
    W.sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), W.seaMat);
    W.sea.rotation.x = -Math.PI / 2; W.sea.position.set(SHORE + 700, 0.05, 0); scene.add(W.sea);
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(4, 1400), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
    foam.rotation.x = -Math.PI / 2; foam.position.set(SHORE + 1, 0.08, 0); scene.add(foam); W.foam = foam;

    // roads (instanced segments + intersections)
    const rt = roadTex(); rt.anisotropy = maxA;
    const segLen = P - RW, segGeo = new THREE.PlaneGeometry(RW, segLen); segGeo.rotateX(-Math.PI / 2);
    const uv = segGeo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * segLen / 40);
    const segs = new THREE.InstancedMesh(segGeo, new THREE.MeshLambertMaterial({ map: rt }), (N + 1) * N * 2);
    let si = 0; const m = M4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) {
      m.compose(new THREE.Vector3(O + i * P, 0.01, O + j * P + P / 2), q.setFromAxisAngle(up, 0), one); segs.setMatrixAt(si++, m);
      m.compose(new THREE.Vector3(O + j * P + P / 2, 0.01, O + i * P), q.setFromAxisAngle(up, Math.PI / 2), one); segs.setMatrixAt(si++, m);
    }
    segs.receiveShadow = true; scene.add(segs);
    const ct = crossTex(); const xGeo = new THREE.PlaneGeometry(RW, RW); xGeo.rotateX(-Math.PI / 2);
    const xs = new THREE.InstancedMesh(xGeo, new THREE.MeshLambertMaterial({ map: ct }), W.nodes.length);
    W.nodes.forEach((n, k) => { m.makeTranslation(n.x, 0.012, n.z); xs.setMatrixAt(k, m); });
    xs.receiveShadow = true; scene.add(xs);

    // sidewalks
    const bw = P - RW;
    const walkGeo = new THREE.BoxGeometry(bw, 0.25, bw); walkGeo.translate(0, 0.125, 0);
    const walks = new THREE.InstancedMesh(walkGeo, new THREE.MeshLambertMaterial({ color: 0xb9b3a6 }), N * N);
    let wi = 0;
    for (let bx = 0; bx < N; bx++) for (let bz = 0; bz < N; bz++) { m.makeTranslation(O + bx * P + P / 2, 0, O + bz * P + P / 2); walks.setMatrixAt(wi++, m); }
    walks.receiveShadow = true; scene.add(walks);

    // building materials (vertex colours tint a white facade)
    const kinds = ['tower', 'hotel', 'house', 'ware'], mats = {};
    for (const k of kinds) {
      const f = facade(k); f.map.anisotropy = maxA;
      mats[k] = new THREE.MeshLambertMaterial({ map: f.map, emissiveMap: f.emap, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true });
    }
    W.winMats = Object.values(mats);
    const TILE = { tower: [24, 28], hotel: [24, 28], house: [12, 12], ware: [24, 28] };
    const PAL = {
      tower: [0xdfe6ee, 0xc9d3de, 0xe8e2d6, 0xb8c7d6, 0xf0f0f0],
      hotel: [0xffd1dc, 0xa8e6df, 0xfff0b3, 0xffc8a8, 0xd9c7ff, 0xffffff],
      house: [0xfff3d1, 0xffd6c2, 0xcfeedd, 0xe6dcff, 0xfbe0a8],
      ware: [0xb7b0a3, 0xa9b4bd, 0xc9a98b, 0x9ea89a],
      mixed: [0xf3d7b5, 0xd7e3c8, 0xf6c7b8, 0xe9e2d0]
    };
    // every building of a facade kind is merged into one mesh: 4 draw calls for the whole skyline
    const col = new THREE.Color(), roofCol = new THREE.Color(0x8d8a86), acc = {}, signSpots = [];
    function pushBox(kind, w, h, d, x, y, z, tint, solid) {
      const g = new THREE.BoxGeometry(w, h, d), [tw, th] = TILE[kind], u = g.attributes.uv;
      for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
        const idx = f * 4 + k, side = !solid && (f < 2 || f > 3);
        u.setXY(idx, side ? u.getX(idx) * (f < 2 ? d : w) / tw : 0, side ? u.getY(idx) * h / th : 0);
      }
      const ng = g.toNonIndexed(); ng.translate(x, y + h / 2, z);
      const a = acc[kind] || (acc[kind] = { p: [], n: [], u: [], c: [] });
      const pa = ng.attributes.position.array, na = ng.attributes.normal.array, ua = ng.attributes.uv.array;
      for (let i = 0; i < pa.length; i++) { a.p.push(pa[i]); a.n.push(na[i]); }
      for (let i = 0; i < ua.length; i++) a.u.push(ua[i]);
      for (let v = 0; v < pa.length / 3; v++) { const f = Math.floor(v / 6), c = solid || f === 2 || f === 3 ? roofCol : tint; a.c.push(c.r, c.g, c.b); }
      g.dispose(); ng.dispose();
    }
    function building(x, z, w, d, h, kind, pal, sign) {
      col.setHex(pick(PAL[pal || kind]));
      pushBox(kind, w, h, d, x, 0.25, z, col, false);
      addCollider({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h: h + 0.25, tall: true });
      if (h > 30 && rnd() < 0.7) pushBox(kind, w * rr(0.3, 0.6), rr(3, 8), d * rr(0.3, 0.6), x, h + 0.25, z, col, true); // roof crown
      else if (kind !== 'house' && rnd() < 0.6) pushBox(kind, rr(2, 4), rr(1, 1.8), rr(2, 4), x + rr(-w / 4, w / 4), h + 0.25, z + rr(-d / 4, d / 4), col, true); // rooftop unit
      if (sign) signSpots.push({ x: x + w / 2 + 0.06, y: h + 0.25 - 3.2, z, w: Math.min(d * 0.8, 11) });
    }

    // palms: instanced trunks + crowns
    const palmSpots = [];
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 7, 6); trunkGeo.translate(0, 3.5, 0);
    const frond = new THREE.BoxGeometry(0.9, 0.12, 3.6); frond.translate(0, 0, 1.8);
    const fl = []; for (let k = 0; k < 7; k++) { const fm = M4().makeRotationY(k / 7 * Math.PI * 2).multiply(M4().makeRotationX(0.35)); fl.push({ geo: frond, m: fm }); }
    const crownGeo = merge(fl); crownGeo.translate(0, 7, 0);
    function palm(x, z) { palmSpots.push([x, z, rr(0, 6.28), rr(0.85, 1.25)]); addCollider({ x, z, r: 0.45, minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.45, maxZ: z + 0.45, h: 8 }); }

    // lay out every block
    for (let bx = 0; bx < N; bx++) for (let bz = 0; bz < N; bz++) {
      const t = blockType(bx, bz), cx = O + bx * P + P / 2, cz = O + bz * P + P / 2, lot = bw - SIDE * 2;
      if (t.kind === 'park') {
        const grass = new THREE.Mesh(new THREE.BoxGeometry(lot, 0.1, lot), new THREE.MeshLambertMaterial({ color: 0x4f9a52 }));
        grass.position.set(cx, 0.3, cz); grass.receiveShadow = true; scene.add(grass);
        const pond = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 0.12, 24), new THREE.MeshLambertMaterial({ color: 0x3ab0d0 }));
        pond.position.set(cx + 6, 0.33, cz - 5); scene.add(pond);
        for (let k = 0; k < 14; k++) { const a = rr(0, 6.28), r = rr(8, lot / 2 - 2); palm(cx + Math.cos(a) * r, cz + Math.sin(a) * r); }
        continue;
      }
      const split = t.kind === 'house' ? 3 : t.kind === 'tower' ? 2 : t.kind === 'ware' ? 1 : 2;
      const cellW = lot / split;
      for (let a = 0; a < split; a++) for (let b = 0; b < (t.kind === 'ware' ? 2 : split); b++) {
        const cellD = t.kind === 'ware' ? lot / 2 : cellW;
        const x = cx - lot / 2 + cellW * (a + 0.5), z = cz - lot / 2 + cellD * (b + 0.5);
        const gap = t.kind === 'house' ? 3.5 : 1.5;
        const w = cellW - gap - (t.kind === 'house' ? rr(0, 2) : 0), d = cellD - gap - (t.kind === 'house' ? rr(0, 2) : 0);
        let h, kind = t.kind, pal;
        if (t.kind === 'tower') h = rr(32, 92) * (bx === 4 && bz === 3 ? 1.25 : 1);
        else if (t.kind === 'hotel') h = rr(12, 30);
        else if (t.kind === 'house') h = rr(5.5, 10);
        else if (t.kind === 'ware') h = rr(8, 13);
        else { kind = rnd() < 0.5 ? 'hotel' : 'house'; pal = 'mixed'; h = kind === 'house' ? rr(8, 14) : rr(12, 24); }
        building(x, z, w, d, h, kind, pal, t.kind === 'hotel' && a === split - 1);
      }
      // palms on corners of the sidewalk
      if (t.kind !== 'ware') {
        const e = bw / 2 - 1.3;
        palm(cx - e, cz - e); palm(cx + e, cz + e);
        if (t.kind === 'hotel' || rnd() < 0.5) { palm(cx + e, cz - e); palm(cx - e, cz + e); }
      }
    }
    for (const k of Object.keys(acc)) {
      const a = acc[k], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(a.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(a.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(a.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(a.c, 3));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mats[k]); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
    }
    // neon hotel signs facing the coastal boulevard
    const NEON = ['CORAL', 'LAGOON', 'SUNDOWN', 'MARLIN', 'AZURE', 'PALMA', 'TIDES', 'DRIFT'], NCOL = ['#ff4fa3', '#3ff5ff', '#ffe066', '#9dff6a', '#ff8a3d', '#c08bff'];
    W.neonMats = [];
    signSpots.forEach((s, i) => {
      const c = canvas(256, 64), g = c.getContext('2d'), hue = NCOL[i % NCOL.length];
      g.font = 'bold 46px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = hue; g.shadowBlur = 14; g.fillStyle = hue; g.fillText(NEON[i % NEON.length], 128, 34); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = 0.55; g.fillText(NEON[i % NEON.length], 128, 34);
      const m2 = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, color: 0x8a8a8a });
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.w / 4), m2); sg.position.set(s.x, s.y, s.z); sg.rotation.y = Math.PI / 2; scene.add(sg); W.neonMats.push(m2);
    });
    // stunt ramps on the sand strip beside the coastal boulevard
    const rampMat = new THREE.MeshLambertMaterial({ color: 0xff9f43 }), propMat = new THREE.MeshLambertMaterial({ color: 0x6b4f3a });
    [[O + N * P + 9.5, -150, 0], [O + N * P + 9.5, 40, Math.PI], [O + N * P + 9.5, 175, 0]].forEach(([x, z, ang]) => {
      const len = 9, wid = 5, h = 2.4, tilt = Math.atan2(h, len), grp = new THREE.Group();
      const plank = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.3, Math.hypot(len, h)), rampMat); plank.rotation.x = -tilt; plank.position.y = h / 2; plank.castShadow = plank.receiveShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(wid, h, 0.4), propMat); back.position.set(0, h / 2, len / 2 - 0.2); back.castShadow = true;
      grp.add(plank, back); grp.position.set(x, 0, z); grp.rotation.y = ang; scene.add(grp);
      ramps.push({ x, z, ang, len, wid, h });
      const zc = z + Math.cos(ang) * (len / 2 + 0.2); // low wall behind the top edge so cars can't climb it backwards
      addCollider({ minX: x - wid / 2, maxX: x + wid / 2, minZ: zc - 0.25, maxZ: zc + 0.25, h: 1.2 });
    });

    // beach palms and umbrellas
    for (let k = 0; k < 22; k++) palm(rr(O + N * P + 14, SHORE - 8), rr(O, O + N * P));
    const umbCols = [0xff5a5f, 0x19c3b1, 0xffd27a, 0xffffff];
    for (let k = 0; k < 16; k++) {
      const u2 = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), new THREE.MeshLambertMaterial({ color: 0xffffff }));
      pole.position.y = 1.2; const top = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.6, 8), new THREE.MeshLambertMaterial({ color: pick(umbCols) }));
      top.position.y = 2.4; top.castShadow = true; u2.add(pole, top); u2.position.set(rr(SHORE - 24, SHORE - 6), 0, rr(O + 20, O + N * P - 20)); scene.add(u2);
    }
    // perimeter hedge on the inland sides
    const hedgeMat = new THREE.MeshLambertMaterial({ color: 0x3e6e3a });
    [[O - 12, 0, 4, N * P + 40], [0 + 30, O - 12, N * P + 100, 4], [0 + 30, O + N * P + 12, N * P + 100, 4]].forEach(([x, z, w, d]) => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), hedgeMat); h.position.set(x, 1.5, z); scene.add(h);
    });
    // distant hills for the horizon
    const hillMat = new THREE.MeshLambertMaterial({ color: 0x6f8f6a });
    for (let k = 0; k < 18; k++) {
      const a = Math.PI * 0.5 + (k / 17) * Math.PI, r = rr(420, 520), hh = rr(40, 110);
      const hill = new THREE.Mesh(new THREE.ConeGeometry(rr(80, 140), hh, 7), hillMat); hill.position.set(Math.cos(a) * r, hh / 2 - 5, Math.sin(a) * r * 0.9); scene.add(hill);
    }
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x9b7653 }), palmSpots.length);
    const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshLambertMaterial({ color: 0x2f9e4f, side: THREE.DoubleSide }), palmSpots.length);
    palmSpots.forEach(([x, z, a, s], k) => {
      m.compose(new THREE.Vector3(x, 0.25, z), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s, s)); trunks.setMatrixAt(k, m); crowns.setMatrixAt(k, m);
    });
    trunks.castShadow = crowns.castShadow = true; scene.add(trunks, crowns);

    // street lamps at intersection corners
    const lampSpots = [];
    W.nodes.forEach(n => { if ((n.i + n.j) % 2 === 0) lampSpots.push([n.x + HALF + 1, n.z + HALF + 1]); });
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 6, 6); poleGeo.translate(0, 3, 0);
    const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshLambertMaterial({ color: 0x444a52 }), lampSpots.length);
    W.lampMat = new THREE.MeshBasicMaterial({ color: 0x777777 });
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 8, 6), W.lampMat, lampSpots.length);
    lampSpots.forEach(([x, z], k) => { m.makeTranslation(x, 0.25, z); poles.setMatrixAt(k, m); m.makeTranslation(x, 6.4, z); heads.setMatrixAt(k, m); addCollider({ x, z, r: 0.3, minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, h: 6 }); });
    scene.add(poles, heads);

    // places: clinic, garages, job spots
    W.places = {
      clinic: W.curbSpot(1, 4, 1, 0.5),
      garages: [W.curbSpot(6, 1, 3, 0.5), W.curbSpot(1, 6, 0, 0.5), W.curbSpot(7, 4, 3, 0.3)]
    };
    W.places.station = W.curbSpot(4, 6, 0, 0.5);

    // gradient sky dome, stars and slow clouds (all follow the camera)
    W.skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color(0x3b8fdc) }, bottom: { value: new THREE.Color(0xbfe3f2) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = max(vP.y, 0.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.55)), 1.0); }',
      side: THREE.BackSide, depthWrite: false
    });
    W.sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 12), W.skyMat); W.sky.renderOrder = -2; W.sky.frustumCulled = false; scene.add(W.sky);
    const sp = []; for (let k = 0; k < 700; k++) { const a = rr(0, 6.283), e = Math.asin(rr(0.08, 1)); sp.push(Math.cos(a) * Math.cos(e) * 900, Math.sin(e) * 900, Math.sin(a) * Math.cos(e) * 900); }
    const sg2 = new THREE.BufferGeometry(); sg2.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    W.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
    W.stars = new THREE.Points(sg2, W.starMat); W.stars.renderOrder = -1; W.stars.frustumCulled = false; scene.add(W.stars);
    W.cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), W.cloudMat, 90);
    for (let k = 0, i = 0; k < 18; k++) {
      const a = rr(0, 6.283), r = rr(120, 520), cx2 = Math.cos(a) * r, cz2 = Math.sin(a) * r, cy = rr(140, 190);
      for (let j = 0; j < 5; j++, i++) { m.compose(new THREE.Vector3(cx2 + rr(-30, 30), cy + rr(-4, 4), cz2 + rr(-14, 14)), q.setFromAxisAngle(up, rr(0, 3)), new THREE.Vector3(rr(16, 34), rr(5, 9), rr(12, 22))); puffs.setMatrixAt(i, m); }
    }
    W.clouds = new THREE.Group(); W.clouds.add(puffs); scene.add(W.clouds);

    buildMinimap();
    return W;
  };

  // shortest road route (breadth-first over the intersection grid)
  W.route = function (ax, az, bx, bz) {
    const s = W.nearestNode(ax, az), t = W.nearestNode(bx, bz), prev = new Map([[s, null]]), q = [s];
    while (q.length) { const n = q.shift(); if (n === t) break; for (const nb of W.neighbors(n)) if (!prev.has(nb)) { prev.set(nb, n); q.push(nb); } }
    const path = []; for (let n = t; n; n = prev.get(n)) path.unshift(n);
    const d = (p, x, z) => Math.hypot(p.x - x, p.z - z);
    if (path.length > 1 && d(path[1], ax, az) < d(path[0], path[1].x, path[1].z)) path.shift();
    if (path.length > 1 && d(path[path.length - 2], bx, bz) < d(path[path.length - 1], path[path.length - 2].x, path[path.length - 2].z)) path.pop();
    return [{ x: ax, z: az }].concat(path, [{ x: bx, z: bz }]);
  };

  function buildMinimap() {
    const c = canvas(MAPPX, MAPPX), g = c.getContext('2d'), s = MAPPX / (MAPMAX - MAPMIN), X = v => (v - MAPMIN) * s;
    g.fillStyle = '#4c6b47'; g.fillRect(0, 0, MAPPX, MAPPX);
    g.fillStyle = '#e3cf8f'; g.fillRect(X(O + N * P), 0, MAPPX, MAPPX);
    g.fillStyle = '#2a79a8'; g.fillRect(X(SHORE), 0, MAPPX, MAPPX);
    for (let bx = 0; bx < N; bx++) for (let bz = 0; bz < N; bz++) {
      const t = blockType(bx, bz);
      g.fillStyle = t.kind === 'park' ? '#4f9a52' : '#3a4150';
      g.fillRect(X(O + bx * P + HALF), X(O + bz * P + HALF), (P - RW) * s, (P - RW) * s);
    }
    g.fillStyle = '#6b7385';
    for (const c2 of colliders) if (c2.tall) g.fillRect(X(c2.minX), X(c2.minZ), (c2.maxX - c2.minX) * s, (c2.maxZ - c2.minZ) * s);
    g.fillStyle = '#d4d7de';
    for (let i = 0; i <= N; i++) { g.fillRect(X(O + i * P - HALF), X(O), RW * s, N * P * s); g.fillRect(X(O), X(O + i * P - HALF), N * P * s, RW * s); }
    g.fillStyle = '#ff9f43';
    for (const r of ramps) { g.save(); g.translate(X(r.x), X(r.z)); g.rotate(-r.ang); g.fillRect(-r.wid / 2 * s, -r.len / 2 * s, r.wid * s, r.len * s); g.restore(); }
    W.mapCanvas = c;
  }

  // time of day: t in [0,1), 0.25 = sunrise-ish morning, 0.5 noon, 0.8 dusk
  const skyDay = new THREE.Color(0x9fd8f0), skyDusk = new THREE.Color(0xff9a7a), skyNight = new THREE.Color(0x0b1430), tmp = new THREE.Color();
  W.setTime = function (t, focus) {
    const a = (t - 0.25) * Math.PI * 2, el = Math.sin(a); // sun elevation
    const day = Math.max(0, Math.min(1, el * 3 + 0.3)), dusk = Math.max(0, 1 - Math.abs(el) * 4) ;
    tmp.copy(skyNight).lerp(skyDay, day).lerp(skyDusk, dusk * 0.55);
    W.sceneRef.background.copy(tmp); W.sceneRef.fog.color.copy(tmp);
    W.sun.intensity = 0.15 + 0.85 * day; W.sun.color.setHSL(0.1, 0.6, 0.7 + 0.2 * day);
    W.hemi.intensity = 0.3 + 0.5 * day;
    const sx = Math.cos(a) * 160, sy = Math.max(30, el * 200 + 20), sz = 70;
    W.sun.position.set(focus.x + sx, sy, focus.z + sz); W.sun.target.position.set(focus.x, 0, focus.z);
    W.sunDisc.position.set(focus.x + Math.cos(a) * 480, el * 420, focus.z + 180);
    W.sunDisc.material.color.setHex(el > 0 ? 0xfff2c4 : 0xdfe8ff); W.sunDisc.scale.setScalar(el > 0 ? 1 : 0.6);
    const night = 1 - day;
    for (const mt of W.winMats) mt.emissiveIntensity = night * 0.9;
    W.lampMat.color.setHex(night > 0.45 ? 0xffe3a3 : 0x777777);
    W.seaMat.color.setHex(night > 0.6 ? 0x0f3d5c : 0x1f8fb3);
    W.skyMat.uniforms.bottom.value.copy(tmp);
    W.skyMat.uniforms.top.value.copy(topNight).lerp(topDay, day).lerp(topDusk, dusk * 0.5);
    W.starMat.opacity = Math.max(0, night - 0.35) * 1.4;
    W.cloudMat.color.copy(cloudNight).lerp(cloudDay, day).lerp(skyDusk, dusk * 0.35);
    for (const nm of W.neonMats) nm.color.setHex(night > 0.45 ? 0xffffff : 0x8a8a8a);
    return night > 0.55;
  };
  const topDay = new THREE.Color(0x3b8fdc), topNight = new THREE.Color(0x02060f), topDusk = new THREE.Color(0x6a5aa0);
  const cloudDay = new THREE.Color(0xffffff), cloudNight = new THREE.Color(0x2a3350);
  W.update = function (time, cam) {
    W.foam.position.x = SHORE + 1 + Math.sin(time * 0.8) * 1.2;
    if (cam) { W.sky.position.copy(cam); W.stars.position.copy(cam); }
    W.clouds.rotation.y = time * 0.0025;
  };
  KB.world = W;
})();
