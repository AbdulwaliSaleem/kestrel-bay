// Kestrel Bay - main game: setup, player, camera, combat and the frame loop
window.KB = window.KB || {};
(function () {
  'use strict';
  const msg = document.getElementById('loadmsg'), startBtn = document.getElementById('startBtn');
  if (typeof THREE === 'undefined') { msg.textContent = "Couldn't load the 3D engine. Check your connection and reload the page."; return; }
  const W = KB.world, E = KB.ent, S = KB.sys, H = KB.hud, A = KB.audio, I = KB.input;
  const clamp = E.clamp, wrapA = E.wrapA, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  const tFire = document.getElementById('tFire'), tJump = document.getElementById('tJump');
  let renderer, scene, camera, G, last = 0;
  const tmpV = new THREE.Vector3();

  function pointInBuilding(x, y, z) {
    for (const c of W.query(x, z, 0.5)) if (c.tall && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && y < c.h) return true;
    return false;
  }

  function setup(saved) {
    const canvas = document.getElementById('game');
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { msg.textContent = 'Your browser could not start WebGL, which this game needs.'; return false; }
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 1500);
    W.build(scene, renderer);
    window.addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

    const local = KB.extras.load(), num = (a, b, d) => typeof a === 'number' && isFinite(a) ? a : typeof b === 'number' && isFinite(b) ? b : d;
    const st0 = saved.stats || local.stats || {};
    const start = W.curbSpot(6, 3, 1, 0.45);
    const pc = E.makeChar({ shirt: 0x19c3b1, pants: 0x2d3436, hair: 0x1b1b1b, skin: 0xc68642 });
    scene.add(pc.root);
    G = KB.G = {
      scene, camera, state: 'title', time: 0, tod: num(saved.tod, local.tod, 0.34) % 1, cash: Math.max(0, num(saved.cash, local.cash, 500)), jobsDone: num(saved.jobsDone, local.jobsDone, 0),
      player: { x: start.x, z: start.z, y: 0.25, vy: 0, h: Math.PI / 2, c: pc, car: null, health: 100, armed: false, ammo: Math.min(200, Math.max(0, num(saved.ammo, local.ammo, 60))), phase: 0, punchT: 0, fireT: 0, onGround: true, hurtCd: 0 },
      vehicles: [], police: [], peds: [], cops: [], jobs: [], pickups: [], fx: [],
      wanted: { level: 0, pts: 0, cool: 0, seen: false }, mission: null,
      cam: { yaw: Math.PI / 2, pitch: 0.25, dist: 5.5 }, bustT: 0, deadT: 0, zone: '', zoneT: 0, shake: 0, crimeCd: 0,
      firstJobSpot: W.curbSpot(6, 2, 1, 0.5), waypoint: null, route: null, routeT: 0, saveT: 10, night: false,
      stats: { stunts: num(st0.stunts, 0, 0), bestAir: num(st0.bestAir, 0, 0), helis: num(st0.helis, 0, 0) },
      gfx: (saved.gfx || local.gfx) === 'low' || (!(saved.gfx || local.gfx) && coarse) ? 'low' : 'high'
    };
    applyGfx();
    KB.fx.init(scene); KB.extras.init(G);
    G.headlight = new THREE.SpotLight(0xfff2c8, 0, 60, 0.5, 0.5); scene.add(G.headlight, G.headlight.target);
    G.playerPos = () => G.player.car ? { x: G.player.car.x, z: G.player.car.z } : { x: G.player.x, z: G.player.z };
    G.hurt = n => {
      if (G.state !== 'play') return;
      G.player.health -= n; G.shake = Math.min(0.4, G.shake + 0.15);
      if (G.player.health <= 0) { G.player.health = 0; down('wasted'); }
    };
    G.busted = () => down('busted');

    // starter cars right by the spawn point
    const rx = W.O + 7 * W.P;
    S.spawnParked(G, rx - 5.6, start.z + 1, 0, 'sport').ref.paint.color.setHex(0xff5a5f);
    S.spawnParked(G, rx + 5.6, start.z - 10, Math.PI, 'sedan');
    S.spawnParked(G, rx - 5.6, start.z + 22, 0, 'van');
    for (let i = 0; i < 16; i++) S.spawnTraffic(G, true);
    for (let i = 0; i < 22; i++) S.spawnPed(G, true);
    S.initPickups(G); S.placeJobs(G);
    try { window.claude && window.claude.hot && window.claude.hot.snapshot && window.claude.hot.snapshot(() => ({ cash: G.cash, jobsDone: G.jobsDone, tod: G.tod, ammo: G.player.ammo, stats: G.stats, gfx: G.gfx })); } catch (e) { /* optional */ }
    return true;
  }
  // graphics quality: low drops shadows and renders at 1x for weaker devices
  function applyGfx() {
    const hi = G.gfx === 'high';
    renderer.setPixelRatio(hi ? Math.min(window.devicePixelRatio || 1, 1.75) : 1);
    renderer.setSize(innerWidth, innerHeight, false);
    W.sun.castShadow = hi;
    const b = document.getElementById('gfxBtn'); if (b) b.textContent = 'Graphics: ' + (hi ? 'high' : 'low');
  }

  // ---------- death / arrest ----------
  function down(kind) {
    if (G.state !== 'play') return;
    const fee = Math.min(G.cash, Math.max(100, Math.round(G.cash * 0.1 / 10) * 10));
    if (G.mission) { S.endMission(G, false, kind === 'wasted' ? 'You went down' : 'You got arrested'); KB.hud.feed('Job failed'); }
    G.state = 'dead'; G.deadT = 4; G.downKind = kind; G.fee = fee;
    if (kind === 'wasted') H.big('Wasted', 'Clinic bill: $' + fee, 4, '#ff5a5f'); else H.big('Busted', 'Bail: $' + fee + '. They kept half your ammo.', 4, '#6a8cff');
    A.fx.fail(); I.unlock();
  }
  function respawn() {
    const p = G.player, spot = G.downKind === 'wasted' ? W.places.clinic : W.places.station;
    if (p.car) leaveCar(true);
    p.x = spot.x; p.z = spot.z; p.y = W.groundY(p.x, p.z); p.vy = 0; p.health = 100;
    G.cash -= G.fee; if (G.downKind === 'busted') { p.ammo = Math.floor(p.ammo / 2); if (!p.ammo) p.armed = false; }
    S.setWanted(G, 0); G.bustT = 0;
    for (const o of G.cops) G.scene.remove(o.c.root); G.cops.length = 0;
    for (const v of G.police.slice()) S.removeVehicle(G, v);
    for (let i = 0; i < 10; i++) S.spawnTraffic(G, true); // fill the streets around the new spot right away
    for (let i = 0; i < 14; i++) S.spawnPed(G, true);
    G.state = 'play'; G.cam.yaw = 0; G.cam.pitch = 0.25; H.tip(G.downKind === 'wasted' ? 'Back on your feet outside the clinic.' : 'Released from the precinct.', 4);
  }

  // ---------- cars ----------
  // distance from a point to a car's body (oriented box), so long cars are as easy to enter as short ones
  function bodyDist(p, v) {
    const fx = Math.sin(v.h), fz = Math.cos(v.h), dx = p.x - v.x, dz = p.z - v.z;
    const lo = Math.abs(dx * fx + dz * fz) - v.spec.L / 2, la = Math.abs(dx * fz - dz * fx) - v.spec.W / 2;
    return Math.hypot(Math.max(0, lo), Math.max(0, la));
  }
  function nearestCar(p, r) {
    let best = null, bd = r;
    for (const v of G.vehicles) { if (v.wreck || Math.abs(v.x - p.x) > 8 || Math.abs(v.z - p.z) > 8) continue; const d = bodyDist(p, v); if (d < bd) { bd = d; best = v; } }
    return best;
  }
  function enterCar(v) {
    const p = G.player;
    if (v.ai && v.ai.kind === 'traffic') {
      const bx = clamp(Math.floor((v.x - W.O) / W.P), 0, W.N - 1), bz = clamp(Math.floor((v.z - W.O) / W.P), 0, W.N - 1);
      const ped = new E.Ped(scene, bx, bz); ped.x = v.x + Math.cos(v.h) * 1.8; ped.z = v.z - Math.sin(v.h) * 1.8; ped.scare(p.x, p.z, 6); G.peds.push(ped);
      S.crime(G, 2, v.x, v.z, false); H.feed('You took a ' + (v.type === 'van' ? 'van' : v.type === 'sport' ? 'sports car' : v.type));
    } else if (G.police.includes(v)) { S.crime(G, 8, v.x, v.z, true); H.feed('You took a police cruiser'); }
    v.ai = null; v.parked = false; v.driver = 'player'; p.car = v; p.c.root.visible = false;
    A.fx.door(); A.setInCar(true); H.radio(A.name());
  }
  function leaveCar(force) {
    const p = G.player, v = p.car; if (!v) return;
    const lx = Math.cos(v.h), lz = -Math.sin(v.h), off = v.spec.W / 2 + 0.8;
    let placed = false;
    for (const sd of [1, -1]) {
      const x = v.x + lx * off * sd, z = v.z + lz * off * sd;
      if (!W.insideBuilding(x, z)) { p.x = x; p.z = z; placed = true; break; }
    }
    if (!placed) { p.x = v.x + Math.sin(v.h) * (v.spec.L / 2 + 1); p.z = v.z + Math.cos(v.h) * (v.spec.L / 2 + 1); }
    p.y = W.groundY(p.x, p.z); p.h = v.h; v.driver = null; p.car = null; p.c.root.visible = true;
    if (!force) A.fx.door(); A.setInCar(false);
  }
  // keep the walking player out of car bodies
  function pushOutOfCars(p) {
    for (const v of G.vehicles) {
      if (Math.abs(v.x - p.x) > 4 || Math.abs(v.z - p.z) > 4) continue;
      const fx = Math.sin(v.h), fz = Math.cos(v.h), dx = p.x - v.x, dz = p.z - v.z;
      const lo = dx * fx + dz * fz, la = dx * fz - dz * fx, hl = v.spec.L / 2 + 0.35, hw = v.spec.W / 2 + 0.35;
      if (Math.abs(lo) < hl && Math.abs(la) < hw) {
        const pl = hl - Math.abs(lo), pw = hw - Math.abs(la);
        if (pl < pw) { const s = Math.sign(lo) || 1; p.x += fx * s * pl; p.z += fz * s * pl; }
        else { const s = Math.sign(la) || 1; p.x += fz * s * pw; p.z -= fx * s * pw; }
      }
    }
  }

  // ---------- combat ----------
  function punch() {
    const p = G.player; p.punchT = 0.45; A.fx.punch();
    const tryHit = (o, isCop) => {
      if (o.state === 'down' || dist(o, p) > 1.9) return;
      if (Math.abs(wrapA(Math.atan2(o.x - p.x, o.z - p.z) - p.h)) > 0.9) return;
      if (isCop) { o.state = 'down'; o.t = 7; S.crime(G, 8, p.x, p.z, true); }
      else if (o.knock(Math.sin(p.h), Math.cos(p.h))) { S.crime(G, 2, p.x, p.z, false); if (Math.random() < 0.5) { const a = 5 + Math.floor(Math.random() * 6) * 5; G.cash += a; H.feed('+$' + a); } }
    };
    G.peds.forEach(o => tryHit(o, false)); G.cops.forEach(o => tryHit(o, true));
    G.peds.forEach(o => { if (o.state === 'walk' && dist(o, p) < 10) o.scare(p.x, p.z, 4); });
  }
  function shoot() {
    const p = G.player; p.fireT = 0.2; p.ammo--; A.fx.shot(); G.shake = Math.min(0.3, G.shake + 0.06);
    const o = camera.position.clone(), d = new THREE.Vector3(); camera.getWorldDirection(d);
    const startT = Math.max(0, (p.x - o.x) * d.x + (p.y + 1.4 - o.y) * d.y + (p.z - o.z) * d.z);
    let bestT = 120, hit = null;
    for (let t = startT; t < 120; t += 1) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < W.groundY(x, z) || pointInBuilding(x, y, z)) { bestT = t; break; } }
    const test = (obj, cy, r, kind) => {
      const ox = obj.x - o.x, oy = cy - o.y, oz = obj.z - o.z, t = ox * d.x + oy * d.y + oz * d.z;
      if (t < startT || t > bestT) return;
      const qx = ox - d.x * t, qy = oy - d.y * t, qz = oz - d.z * t;
      if (qx * qx + qy * qy + qz * qz < r * r) { bestT = t; hit = { obj, kind }; }
    };
    G.peds.forEach(q => { if (q.state !== 'down') test(q, q.y + 1, 0.6, 'ped'); });
    G.cops.forEach(q => { if (q.state !== 'down') test(q, q.y + 1, 0.6, 'cop'); });
    G.vehicles.forEach(v => { if (v !== p.car) test(v, v.y + 0.9, 1.5, 'car'); });
    const heli = KB.extras.heli; if (heli) test(heli, heli.y, 2.6, 'heli');
    const end = o.clone().addScaledVector(d, bestT), rx = -Math.cos(p.h), rz = Math.sin(p.h);
    const gun = new THREE.Vector3(p.x + rx * 0.38 + Math.sin(p.h) * 0.5, p.y + 1.35, p.z + rz * 0.38 + Math.cos(p.h) * 0.5);
    S.tracer(G, gun, end); KB.fx.muzzle(gun.x, gun.y, gun.z);
    if (hit) {
      if (hit.kind === 'ped') { hit.obj.knock(d.x, d.z); S.crime(G, 3, p.x, p.z, false); }
      else if (hit.kind === 'cop') { hit.obj.state = 'down'; hit.obj.t = 7; S.crime(G, 10, p.x, p.z, true); }
      else if (hit.kind === 'heli') KB.extras.hitHeli(G, 8);
      else { hit.obj.damage(14); KB.fx.sparks(end.x, end.y, end.z, 5); if (G.police.includes(hit.obj)) S.crime(G, 4, p.x, p.z, true); }
    } else if (bestT < 120) KB.fx.sparks(end.x, end.y, end.z, 3);
    G.peds.forEach(q => { if (q.state !== 'down' && dist(q, p) < 40) q.scare(p.x, p.z, 7); });
    S.crime(G, 1, p.x, p.z, false);
  }

  // ---------- player ----------
  function updatePlayer(dt, inp) {
    const p = G.player, cam = G.cam;
    p.punchT -= dt; p.fireT -= dt; p.hurtCd -= dt;
    if (inp.weapon && !p.car) { if (p.ammo > 0) { p.armed = !p.armed; } else { p.armed = false; H.tip('No pistol ammo. Busts and jobs refill it slowly.', 3); } }
    if (inp.enter) {
      if (p.car) { if (Math.abs(p.car.vf) < 12) leaveCar(false); else H.tip('Slow down to get out.', 2); }
      else { const v = nearestCar(p, 2.4); if (v) enterCar(v); }
    }
    if (p.car) {
      const v = p.car;
      const boost = inp.sprint || inp.nitro || (coarse && inp.fire), wasBoost = v.boosting;
      v.drive(dt, inp.my, -inp.mx, inp.jump, boost);
      if (v.boosting && !wasBoost) A.fx.nitro();
      p.x = v.x; p.z = v.z; p.h = v.h; p.y = v.y;
      if (v.lastImpact > 4) { A.fx.crash(v.lastImpact / 20); G.shake = Math.min(0.5, v.lastImpact / 30); if (v.lastImpact > 9) KB.fx.sparks(v.x + Math.sin(v.h) * 2, v.y + 0.6, v.z + Math.cos(v.h) * 2, 10); }
      if (v.landed) KB.extras.landing(G, v);
      if (v.wreck) { leaveCar(true); G.hurt(5); H.big('On fire', 'Get clear before it blows!', 2.5, '#ff9f43'); }
      p.c.gun.visible = false;
      return;
    }
    const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw), rx = -fz, rz = fx;
    const mag = Math.min(1, Math.hypot(inp.mx, inp.my)), sp = (inp.sprint ? 7.6 : 4.4) * mag;
    let dx = fx * inp.my + rx * inp.mx, dz = fz * inp.my + rz * inp.mx; const dl = Math.hypot(dx, dz);
    const aiming = p.armed && (inp.fire || I.locked);
    if (dl > 0.01) { dx /= dl; dz /= dl; p.x += dx * sp * dt; p.z += dz * sp * dt; if (!aiming) p.h += wrapA(Math.atan2(dx, dz) - p.h) * Math.min(1, dt * 12); }
    if (aiming) p.h += wrapA(cam.yaw - p.h) * Math.min(1, dt * 20);
    if (inp.jump && p.onGround) { p.vy = 7.2; p.onGround = false; }
    p.vy -= 24 * dt; p.y += p.vy * dt;
    const gy = W.groundY(p.x, p.z);
    if (p.y <= gy) { p.y = gy; p.vy = 0; p.onGround = true; }
    W.resolveCircle(p, 0.4, p.y); pushOutOfCars(p);
    if (inp.fire) { if (p.armed) { if (p.fireT <= 0) { if (p.ammo > 0) shoot(); else { p.armed = false; H.tip('Out of ammo.', 2); } } } else if (p.punchT <= 0) punch(); }
    p.phase += dt * (sp > 5 ? 11 : 8);
    const c = p.c; c.root.position.set(p.x, p.y, p.z); c.root.rotation.y = p.h; c.gun.visible = p.armed;
    E.animChar(c, p.phase, mag * (p.onGround ? 1 : 0.3), p.armed && aiming);
    if (p.punchT > 0.25) c.armR.rotation.x = -1.6;
    const near = nearestCar(p, 2.4);
    if (near) H.tip(coarse ? 'Tap Car to get in' : 'Press F to get in', 0.3);
  }

  // ---------- vehicles hitting people ----------
  function impacts(dt) {
    const p = G.player, pc = p.car;
    G.crimeCd -= dt;
    for (const v of G.vehicles) {
      const s = Math.abs(v.vf); if (s < 3.5) continue;
      const fx = Math.sin(v.h), fz = Math.cos(v.h), hl = v.spec.L / 2 + 0.4, hw = v.spec.W / 2 + 0.35;
      const inBox = o => { const dx = o.x - v.x, dz = o.z - v.z; if (Math.abs(dx) > 5 || Math.abs(dz) > 5) return false; return Math.abs(dx * fx + dz * fz) < hl && Math.abs(dx * fz - dz * fx) < hw; };
      for (const ped of G.peds) {
        if (ped.state === 'down') continue;
        if (inBox(ped)) { ped.knock(v.vx / s, v.vz / s); if (v === pc) { S.crime(G, 3, v.x, v.z, false); A.fx.punch(); } }
        else if (v === pc && s > 7 && dist(ped, v) < 8 && ped.state === 'walk') ped.scare(v.x, v.z, 3);
      }
      for (const o of G.cops) if (o.state !== 'down' && inBox(o)) { o.state = 'down'; o.t = 7; if (v === pc) S.crime(G, 8, v.x, v.z, true); }
      if (!pc && v.driver !== 'player' && p.hurtCd <= 0 && G.state === 'play' && inBox(p)) {
        p.hurtCd = 1; G.hurt(s * 1.4); const dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz) || 1; p.x += dx / d * 1.5; p.z += dz / d * 1.5; A.fx.punch();
      }
    }
  }
  function onCarHit(a, b, imp) {
    const pc = G.player.car; if (!pc || (a !== pc && b !== pc)) return;
    A.fx.crash(imp / 20); G.shake = Math.min(0.5, imp / 25);
    const other = a === pc ? b : a;
    if (G.crimeCd <= 0 && imp > 3) { G.crimeCd = 2; if (G.police.includes(other)) S.crime(G, 4, pc.x, pc.z, true); else S.crime(G, 1, pc.x, pc.z, false); }
  }

  // ---------- camera ----------
  function updateCamera(dt, inp) {
    const cam = G.cam, p = G.player, v = p.car;
    // with the pistol out you can aim high (at the helicopter); otherwise keep the view near the horizon
    const minPitch = p.armed && !v ? -1.0 : -0.35, tp = clamp(cam.pitch + inp.lookDY * 0.0022, -1.0, 1.1);
    cam.yaw -= inp.lookDX * 0.0026; cam.pitch = tp < minPitch ? tp + (minPitch - tp) * Math.min(1, dt * 6) : tp;
    let tx, ty, tz, want, fov = 65;
    if (v) {
      tx = v.x; ty = v.y + 1.6; tz = v.z; want = 8.5 + Math.abs(v.vf) * 0.05;
      if (performance.now() - inp.lastLook > 1400 && Math.abs(v.vf) > 2) {
        const tgt = v.vf >= 0 ? v.h : v.h; cam.yaw += wrapA(tgt - cam.yaw) * Math.min(1, dt * 2.4); cam.pitch += (0.2 - cam.pitch) * Math.min(1, dt * 2);
      }
      fov = 65 + Math.min(16, Math.abs(v.vf) * 0.32);
    } else { tx = p.x; ty = p.y + 1.65; tz = p.z; want = p.armed ? 4.2 : 5.5; }
    if (G.state === 'dead') { want = 9; cam.yaw += dt * 0.3; cam.pitch += (0.7 - cam.pitch) * dt; }
    const tall = Math.max(0, 1 - camera.aspect); fov += tall * 34; want *= 1 + tall * 0.4; // phones held upright: see more around you
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
    const cp = Math.cos(cam.pitch), dx = Math.sin(cam.yaw) * cp, dy = -Math.sin(cam.pitch), dz = Math.cos(cam.yaw) * cp;
    const sh = p.armed && !v ? 0.7 : 0, rx = -Math.cos(cam.yaw) * sh, rz = Math.sin(cam.yaw) * sh;
    tx += rx; tz += rz;
    let d = want;
    for (let t = 0.5; t <= want; t += 0.4) { const x = tx - dx * t, y = ty - dy * t, z = tz - dz * t; if (y < 0.35 || pointInBuilding(x, y, z)) { d = Math.max(1.1, t - 0.5); break; } }
    cam.dist += (d - cam.dist) * Math.min(1, dt * (d < cam.dist ? 25 : 4));
    camera.position.set(tx - dx * cam.dist, ty - dy * cam.dist, tz - dz * cam.dist);
    if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt); const k = G.shake * 0.5; camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; }
    camera.lookAt(tx, ty, tz);
  }
  function titleCamera(dt) {
    // drift along the shoreline looking back at the skyline
    const a = G.time * 0.05, z = Math.sin(a) * 120;
    camera.position.set(W.SHORE + 30, 22 + Math.sin(a * 1.7) * 4, z); camera.lookAt(W.O + 5 * W.P, 26, z * 0.6);
  }

  // ---------- frame ----------
  const NO_INPUT = { mx: 0, my: 0, sprint: false, jump: false, fire: false, horn: false, enter: false, weapon: false, radio: false, pause: false, lookDX: 0, lookDY: 0, lastLook: 0 };
  function step(dt) {
    G.time += dt; G.tod = (G.tod + dt / 480) % 1;
    const playing = G.state === 'play';
    const inp = playing ? I.state() : (G.state === 'dead' ? (I.state(), NO_INPUT) : NO_INPUT);
    if (playing && inp.pause) { pause(true); return; }
    if (playing && inp.map) { showMap(true); return; }
    if (playing && inp.radio) { const n = A.next(); if (G.player.car) H.radio(n); else H.radio('Radio: ' + n); }
    if (G.state !== 'title') { updatePlayer(dt, playing ? inp : NO_INPUT); updateCamera(dt, inp); }
    else { G.player.c.root.position.set(G.player.x, G.player.y, G.player.z); G.player.c.root.rotation.y = G.player.h; titleCamera(dt); }
    const pc = G.player.car;
    for (const v of G.vehicles) {
      if (v === pc || G.police.includes(v)) continue;
      if (v.ai && v.ai.kind === 'traffic') E.updateTraffic(v, dt, G.vehicles, G.peds, G.player);
      else if (Math.abs(v.vf) > 0.05 || Math.abs(v.vx) + Math.abs(v.vz) > 0.05) v.drive(dt, 0, 0, true);
      if (v.ai && v.ai.honk && playing && dist(v, G.player) < 30) { v.ai.honk = false; v.ai.wait = -2; A.fx.star(); }
    }
    S.updatePolice(G, dt);
    E.collideVehicles(G.vehicles, onCarHit);
    for (const ped of G.peds) ped.update(dt);
    impacts(dt);
    if (playing) { S.updateWanted(G, dt); S.updateMission(G, dt); S.updatePickups(G, dt); }
    S.populate(G, dt); S.updateFx(G, dt);
    KB.extras.vehicleFx(G, dt);
    if (G.state !== 'title') KB.extras.updateHeli(G, dt);
    if (G.state === 'dead') { G.deadT -= dt; if (G.deadT <= 0) respawn(); }
    const focus = G.playerPos(), night = W.setTime(G.tod, focus); G.night = night; W.update(G.time, camera.position);
    for (const v of G.vehicles) v.sync(G.time);
    KB.fx.update(dt, camera, renderer);
    // GPS: route to the job target, or to the waypoint set on the city map
    G.routeT -= dt;
    if (G.routeT <= 0) {
      G.routeT = 0.4;
      if (G.waypoint && dist(G.waypoint, focus) < 14) { G.waypoint = null; H.feed('Waypoint reached'); }
      const tgt = G.mission && G.mission.target ? G.mission.target : G.waypoint;
      G.route = tgt && G.state === 'play' ? W.route(focus.x, focus.z, tgt.x, tgt.z) : null;
      G.routeColor = G.mission && G.mission.target ? '#ffd27a' : '#c08bff';
    }
    if (playing && (G.saveT -= dt) <= 0) { G.saveT = 10; KB.extras.save(G); }
    // HUD
    const p = G.player;
    H.cash(G.cash, dt); H.stars(G.wanted.level, G.wanted.level > 0 && !G.wanted.seen); H.health(p.health);
    H.weapon(p.car ? (p.car.type === 'police' ? 'Police cruiser' : 'Driving') : p.armed ? 'Pistol  ' + p.ammo : 'Fists');
    H.speed(pc ? Math.abs(pc.vf) * 3.6 : null); H.nitro(pc ? pc.nitro : null); H.cross(playing && p.armed && !pc);
    if (coarse) { // touch buttons change meaning in a car
      const fl = pc ? 'Nitro' : p.armed ? 'Fire' : 'Punch', jl = pc ? 'Brake' : 'Jump';
      if (tFire.textContent !== fl) tFire.textContent = fl;
      if (tJump.textContent !== jl) tJump.textContent = jl;
    }
    let nearCop = 999; for (const v of G.police) if (v.siren) nearCop = Math.min(nearCop, dist(v, focus));
    const hl = KB.extras.heli;
    A.update(dt, { inCar: !!pc && G.state !== 'title', rpm: pc ? pc.rpm : 0, sirenDist: nearCop, horn: playing && !!pc && inp.horn, slip: pc && !pc.air ? pc.slip : 0, heliDist: hl ? Math.hypot(hl.x - focus.x, hl.y - 2, hl.z - focus.z) : 999 });
    if (playing && pc && inp.horn) G.peds.forEach(o => { if (o.state === 'walk' && dist(o, pc) < 12) o.scare(pc.x, pc.z, 2); });
    G.zoneT -= dt;
    if (G.zoneT <= 0 && G.state !== 'title') { G.zoneT = 0.5; const z = W.districtAt(focus.x, focus.z); if (z !== G.zone) { G.zone = z; H.zone(z); } }
    H.map({ x: focus.x, z: focus.z, yaw: G.cam.yaw, heading: pc ? pc.h : p.h, inCar: !!pc, blips: S.blips(G), route: G.route, routeColor: G.routeColor });
    H.tick(dt);
    G.headlight.intensity = night && pc ? 1.6 : 0;
    if (pc) { G.headlight.position.set(pc.x + Math.sin(pc.h) * 2, pc.y + 1.2, pc.z + Math.cos(pc.h) * 2); G.headlight.target.position.set(pc.x + Math.sin(pc.h) * 20, 0, pc.z + Math.cos(pc.h) * 20); }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000 || 0.016)); last = now;
    if (G.state !== 'paused' && G.state !== 'map') { try { step(dt); } catch (e) { console.error(e); } }
    renderer.render(scene, camera);
  }

  // ---------- city map ----------
  const mapState = () => { const f = G.playerPos(); return { x: f.x, z: f.z, heading: G.player.car ? G.player.car.h : G.player.h, blips: S.blips(G), route: G.route, routeColor: G.routeColor, waypoint: G.waypoint }; };
  function showMap(on) {
    if (on) { G.state = 'map'; I.unlock(); H.showMap(true); H.bigMap(mapState()); }
    else { H.showMap(false); G.state = 'play'; I.reset(); last = performance.now(); }
  }
  document.getElementById('bigmap').addEventListener('click', e => {
    e.stopPropagation();
    const pt = H.mapPoint(e);
    if (G.waypoint && dist(G.waypoint, pt) < 20) { G.waypoint = null; H.feed('Waypoint cleared'); }
    else { G.waypoint = pt; H.feed('Waypoint set'); }
    const f = G.playerPos(), tgt = G.mission && G.mission.target ? G.mission.target : G.waypoint;
    G.route = tgt ? W.route(f.x, f.z, tgt.x, tgt.z) : null; G.routeColor = G.mission && G.mission.target ? '#ffd27a' : '#c08bff';
    H.bigMap(mapState());
  });
  document.getElementById('mapscreen').addEventListener('click', () => { if (G.state === 'map') showMap(false); });
  window.addEventListener('keydown', e => {
    if (G.state === 'map' && (e.code === 'KeyM' || e.code === 'Escape')) showMap(false);
    else if (G.state === 'paused' && (e.code === 'KeyP' || e.code === 'Escape')) pause(false);
  });

  // ---------- screens ----------
  const title = document.getElementById('title'), pauseEl = document.getElementById('pause');
  function pause(on) {
    if (on) {
      G.state = 'paused'; I.unlock(); A.suspend(); pauseEl.style.display = 'flex';
      const hh = Math.floor(G.tod * 24), mm = Math.floor((G.tod * 24 - hh) * 60);
      const dot = '  ·  ', s = G.stats;
      document.getElementById('pstats').textContent = 'Cash $' + Math.round(G.cash).toLocaleString('en-US') + dot + 'Jobs done ' + G.jobsDone + dot + 'Stunts ' + s.stunts + (s.bestAir ? ' (best ' + s.bestAir.toFixed(1) + 's)' : '') + dot + 'Clock ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      KB.extras.save(G);
    } else { pauseEl.style.display = 'none'; G.state = 'play'; I.reset(); A.resume(); last = performance.now(); }
  }
  document.getElementById('mapBtn').addEventListener('click', () => { pauseEl.style.display = 'none'; A.resume(); showMap(true); });
  document.getElementById('gfxBtn').addEventListener('click', () => { G.gfx = G.gfx === 'high' ? 'low' : 'high'; applyGfx(); KB.extras.save(G); });
  document.getElementById('resumeBtn').addEventListener('click', () => pause(false));
  const muteBtn = document.getElementById('muteBtn');
  muteBtn.addEventListener('click', () => { const m = !A.isMuted(); A.setMuted(m); muteBtn.textContent = m ? 'Sound off' : 'Sound on'; });
  startBtn.addEventListener('click', () => {
    A.init(); title.style.display = 'none'; G.state = 'play'; I.reset(); last = performance.now();
    H.zone(W.districtAt(G.player.x, G.player.z)); G.zone = W.districtAt(G.player.x, G.player.z);
    H.tip(coarse ? 'Your ride is the red sports car. Tap Car to get in. Yellow rings are jobs.' : 'Your ride is the red sports car. Press F to get in. Yellow rings on the map are jobs.', 7);
    try { const cv = document.getElementById('game'); const pr = cv.requestPointerLock && cv.requestPointerLock(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* ignore */ }
  });

  function boot(saved) {
    if (!setup(saved || {})) return;
    msg.textContent = 'City ready. Turn your sound on for the radio.';
    startBtn.disabled = false; startBtn.textContent = 'Start';
    requestAnimationFrame(frame);
    // automated tests only (?test in the URL): advance the game by hand, even in a hidden tab
    if (/[?&]test\b/.test(location.search)) KB.step = (n, dt, quiet) => { for (let i = 0; i < (n || 1); i++) { if (G.state !== 'paused' && G.state !== 'map') step(dt || 1 / 60); } if (!quiet) renderer.render(scene, camera); };
  }
  try {
    const hot = window.claude && window.claude.hot;
    if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
  } catch (e) { console.error(e); msg.textContent = 'Something went wrong while building the city. Reload to try again.'; }
})();
