// Kestrel Bay - wanted level, police, jobs, pickups, population and effects
window.KB = window.KB || {};
(function () {
  'use strict';
  const E = () => KB.ent, Wd = () => KB.world;
  const STAR_PTS = [1, 6, 14, 26, 40];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const rand = (a, b) => a + Math.random() * (b - a);

  // ---------- markers & effects ----------
  function makeMarker(scene, color, r) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.14, 6, 36), new THREE.MeshBasicMaterial({ color }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.35; g.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 26, 28, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 13; g.add(beam); scene.add(g); g.userData = { ring, beam, r };
    return g;
  }
  function tracer(G, a, b, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: color || 0xfff3a0, transparent: true, opacity: 1 }));
    G.scene.add(line); G.fx.push({ line, t: 0.09 });
  }
  function updateFx(G, dt) {
    for (let i = G.fx.length - 1; i >= 0; i--) {
      const f = G.fx[i]; f.t -= dt; f.line.material.opacity = Math.max(0, f.t / 0.09);
      if (f.t <= 0) { G.scene.remove(f.line); f.line.geometry.dispose(); f.line.material.dispose(); G.fx.splice(i, 1); }
    }
  }

  // ---------- wanted ----------
  function policeNear(G, p, r) {
    for (const v of G.police) if (!v.wreck && dist(v, p) < r) return true;
    for (const o of G.cops) if (o.state !== 'down' && dist(o, p) < r) return true;
    return false;
  }
  function crime(G, pts, x, z, force) {
    const p = { x, z };
    let seen = force || policeNear(G, p, 80);
    if (!seen) { for (const ped of G.peds) if (ped.state !== 'down' && dist(ped, p) < 35) { seen = Math.random() < 0.4; break; } }
    if (!seen) return;
    const w = G.wanted, old = w.level;
    w.pts = Math.min(60, w.pts + pts); w.level = STAR_PTS.filter(t => w.pts >= t).length; w.cool = 0;
    if (w.level > old) { KB.audio.fx.star(); KB.hud.feed(w.level === 1 ? 'Someone called the cops' : 'Wanted level ' + w.level); }
  }
  function setWanted(G, level) { const w = G.wanted; w.level = level; w.pts = level ? STAR_PTS[level - 1] : 0; w.cool = 0; }
  function updateWanted(G, dt) {
    const w = G.wanted, pl = G.playerPos();
    if (w.level === 0) { w.seen = false; return; }
    let seen = false;
    for (const v of G.police) if (!v.wreck) { const d = dist(v, pl); if (d < 25 || (d < 80 && !Wd().lineBlocked(v.x, v.z, pl.x, pl.z))) { seen = true; break; } }
    if (!seen) for (const o of G.cops) if (o.state !== 'down' && dist(o, pl) < 45) { seen = true; break; }
    w.seen = seen;
    if (seen) w.cool = 0; else w.cool += dt;
    if (w.cool > 8 + w.level * 3) {
      setWanted(G, w.level - 1);
      if (w.level === 0) { KB.hud.feed('You lost the cops'); KB.audio.fx.pickup(); }
    }
  }

  // ---------- police ----------
  function spawnPolice(G) {
    const pl = G.playerPos(), W = Wd();
    for (let tries = 0; tries < 30; tries++) {
      const n = W.nodes[Math.floor(Math.random() * W.nodes.length)], d = dist(n, pl);
      if (d < 85 || d > 170) continue;
      if (G.vehicles.some(o => dist(o, n) < 9)) continue;
      const nb = W.neighbors(n).sort((a, b) => dist(a, pl) - dist(b, pl))[0];
      const v = new (E().Vehicle)('police', G.scene);
      v.place(n.x, n.z, Math.atan2(nb.x - n.x, nb.z - n.z));
      v.ai = { kind: 'police', from: n, to: nb, deployed: false, bust: 0, cruise: 12, wait: 0 };
      G.vehicles.push(v); G.police.push(v); return;
    }
  }
  function spawnOfficer(G, v, side) {
    const c = E().makeChar({ shirt: 0x1b2a4a, pants: 0x1b2a4a, hair: 0x101820, cap: true });
    const rx = -Math.cos(v.h) * side, rz = Math.sin(v.h) * side;
    const o = { c, x: v.x + rx * 1.8, z: v.z + rz * 1.8, y: 0, h: v.h, state: 'run', t: 0, fireT: 1 + Math.random(), phase: 0, car: v };
    c.gun.visible = true; G.scene.add(c.root); G.cops.push(o);
  }
  function updatePolice(G, dt) {
    const W = Wd(), lvl = G.wanted.level, pl = G.playerPos(), pc = G.player.car;
    const want = lvl === 0 ? 0 : Math.min(6, lvl + 1);
    const active = G.police.filter(v => !v.wreck && v.ai && v.ai.kind === 'police').length;
    G.spawnT = (G.spawnT || 0) - dt;
    if (active < want && G.spawnT <= 0) { spawnPolice(G); G.spawnT = 2.5; }
    for (let i = G.police.length - 1; i >= 0; i--) {
      const v = G.police[i], ai = v.ai, d = dist(v, pl);
      if (v === pc) continue;
      if (v.wreck || !ai) { v.drive(dt, 0, 0, true); if (d > 160) removeVehicle(G, v); continue; }
      if (lvl === 0) {
        v.siren = false; ai.kind = 'police';
        if (dist(v, ai.to) > 200) { ai.from = W.nearestNode(v.x, v.z); ai.to = W.neighbors(ai.from)[0]; }
        E().updateTraffic(v, dt, G.vehicles, G.peds, null);
        if (d > 120) removeVehicle(G, v);
        continue;
      }
      v.siren = true;
      if (d > 240) { removeVehicle(G, v); continue; }
      const direct = d < 55 && !W.lineBlocked(v.x, v.z, pl.x, pl.z);
      if (!pc && d < 18 && !ai.deployed) {
        E().steerTo(v, pl.x, pl.z, 0, dt);
        if (Math.abs(v.vf) < 2.5) { ai.deployed = true; spawnOfficer(G, v, 1); if (lvl >= 2) spawnOfficer(G, v, -1); }
      } else if (!pc && ai.deployed && d < 70) {
        v.drive(dt, 0, 0, true);
      } else if (direct) {
        const lead = pc ? 0.6 : 0.2, tx = pl.x + (pc ? pc.vx : 0) * lead, tz = pl.z + (pc ? pc.vz : 0) * lead;
        E().steerTo(v, tx, tz, Math.min(v.spec.max, 12 + d * 0.6), dt);
        if (!pc && d > 30) ai.deployed = false;
      } else {
        if (dist(v, ai.to) < 9) {
          const nb = W.neighbors(ai.to).filter(n => n !== ai.from);
          const list = nb.length ? nb : W.neighbors(ai.to);
          const best = list.sort((a, b) => dist(a, pl) - dist(b, pl))[0];
          ai.from = ai.to; ai.to = best;
        }
        E().steerTo(v, ai.to.x, ai.to.z, 24, dt);
      }
      // pinned-in arrest while the player sits in a slow car
      if (pc && Math.abs(pc.vf) < 1.8 && d < 6 && lvl <= 3) { ai.bust += dt; if (ai.bust > 2.5) { ai.bust = 0; G.busted(); return; } }
      else ai.bust = Math.max(0, ai.bust - dt);
    }
    // officers on foot
    for (let i = G.cops.length - 1; i >= 0; i--) {
      const o = G.cops[i], d = dist(o, pl);
      if (o.state === 'down') {
        o.t -= dt; o.c.body.rotation.x = -Math.min(1, (7 - o.t) * 4) * Math.PI / 2;
        if (o.t <= 0) { G.scene.remove(o.c.root); G.cops.splice(i, 1); }
        continue;
      }
      if (d > 110 || (lvl === 0 && d > 30)) { G.scene.remove(o.c.root); G.cops.splice(i, 1); continue; }
      const clear = !W.lineBlocked(o.x, o.z, pl.x, pl.z), keep = lvl >= 2 ? 11 : 1.1;
      let moving = 0;
      if (lvl > 0 && (d > keep || !clear)) {
        const dx = (pl.x - o.x) / d, dz = (pl.z - o.z) / d, sp = 5.1;
        o.x += dx * sp * dt; o.z += dz * sp * dt; W.resolveCircle(o, 0.35); moving = 1;
      }
      o.h = Math.atan2(pl.x - o.x, pl.z - o.z);
      if (lvl >= 2 && d < 32 && clear) {
        o.fireT -= dt;
        if (o.fireT <= 0) {
          o.fireT = 1.1 + Math.random() * 1.3;
          const from = new THREE.Vector3(o.x, o.y + 1.45, o.z), to = new THREE.Vector3(pl.x + rand(-1, 1), (pc ? 1 : G.player.y + 1.2) + rand(-0.4, 0.4), pl.z + rand(-1, 1));
          tracer(G, from, to, 0xffb36b); if (d < 45) KB.audio.fx.shot();
          if (Math.random() < (pc ? 0.22 : 0.3)) { if (pc) { pc.damage(5); G.hurt(3); } else G.hurt(7); }
        }
      }
      if (lvl <= 1 && !pc && d < 1.6) { G.bustT += dt; if (G.bustT > 1.2) { G.bustT = 0; G.busted(); return; } }
      o.phase += dt * 11; o.y = W.groundY(o.x, o.z);
      o.c.root.position.set(o.x, o.y, o.z); o.c.root.rotation.y = o.h;
      E().animChar(o.c, o.phase, moving, lvl >= 2 && clear && d < 32);
    }
  }

  // ---------- population ----------
  function removeVehicle(G, v) {
    v.remove(); G.vehicles.splice(G.vehicles.indexOf(v), 1);
    const pi = G.police.indexOf(v); if (pi >= 0) G.police.splice(pi, 1);
  }
  function spawnTraffic(G, near) {
    const W = Wd(), pl = G.playerPos();
    for (let t = 0; t < 12; t++) {
      const rp = W.randomRoadPoint(), d = Math.hypot(rp.x - pl.x, rp.z - pl.z);
      if (near ? d > 120 : (d < 75 || d > 170)) continue;
      const dx = rp.to.x - rp.from.x, dz = rp.to.z - rp.from.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      const x = rp.x - uz * 3.4, z = rp.z + ux * 3.4;
      if (G.vehicles.some(o => Math.abs(o.x - x) < 9 && Math.abs(o.z - z) < 9)) continue;
      if (Math.hypot(x - pl.x, z - pl.z) < 12) continue;
      const type = E().pick(['sedan', 'sedan', 'sedan', 'taxi', 'van', 'sport']);
      const v = new (E().Vehicle)(type, G.scene); v.place(x, z, Math.atan2(ux, uz));
      v.ai = { kind: 'traffic', from: rp.from, to: rp.to, cruise: rand(10, 14), wait: 0 };
      const s = v.ai.cruise * 0.8; v.vx = ux * s; v.vz = uz * s;
      G.vehicles.push(v); return v;
    }
    return null;
  }
  function spawnParked(G, x, z, h, type) {
    const v = new (E().Vehicle)(type || E().pick(['sedan', 'sport', 'van', 'sedan']), G.scene);
    v.place(x, z, h); v.ai = null; v.parked = true; G.vehicles.push(v); return v;
  }
  function spawnPed(G, near) {
    const W = Wd(), pl = G.playerPos();
    const pbx = Math.floor((pl.x - W.O) / W.P), pbz = Math.floor((pl.z - W.O) / W.P);
    for (let t = 0; t < 8; t++) {
      const bx = Math.max(0, Math.min(W.N - 1, pbx + Math.floor(rand(-2, 3)))), bz = Math.max(0, Math.min(W.N - 1, pbz + Math.floor(rand(-2, 3))));
      const p = new (E().Ped)(G.scene, bx, bz);
      const d = dist(p, pl);
      if ((near ? d < 8 : d < 35) || d > 115) { p.remove(); continue; }
      G.peds.push(p); return;
    }
  }
  function populate(G, dt) {
    const pl = G.playerPos();
    G.popT = (G.popT || 0) - dt; if (G.popT > 0) return; G.popT = 0.5;
    for (let i = G.vehicles.length - 1; i >= 0; i--) {
      const v = G.vehicles[i], d = dist(v, pl);
      if (v === G.player.car || v === (G.mission && G.mission.car) || G.police.includes(v)) continue;
      if ((v.ai && v.ai.kind === 'traffic' && d > 200) || (!v.ai && d > 260)) removeVehicle(G, v);
    }
    const traffic = G.vehicles.filter(v => v.ai && v.ai.kind === 'traffic').length;
    for (let k = 0; k < Math.min(3, Math.ceil((22 - traffic) / 6)); k++) spawnTraffic(G, false); // refill faster when the streets are empty
    const parkedNear = G.vehicles.filter(v => !v.ai && !v.wreck && dist(v, pl) < 130).length;
    if (parkedNear < 5) {
      const W = Wd(), rp = W.randomRoadPoint(), d = Math.hypot(rp.x - pl.x, rp.z - pl.z);
      if (d > 60 && d < 140) { const dx = rp.to.x - rp.from.x, dz = rp.to.z - rp.from.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; const x = rp.x - uz * 5.6, z = rp.z + ux * 5.6; if (!G.vehicles.some(o => dist(o, { x, z }) < 7)) spawnParked(G, x, z, Math.atan2(ux, uz)); }
    }
    for (let i = G.peds.length - 1; i >= 0; i--) { const p = G.peds[i]; if (dist(p, pl) > 135 || (p.state === 'down' && p.t <= 0)) { p.remove(); G.peds.splice(i, 1); } }
    for (let k = 0; k < Math.min(4, Math.ceil((34 - G.peds.length) / 5)); k++) spawnPed(G, false);
  }

  // ---------- jobs ----------
  const JOBS = {
    courier: { title: 'Package run', label: 'C', blurb: 'Deliver a package across town before the clock runs out.' },
    race: { title: 'Sunset sprint', label: 'R', blurb: 'Hit every checkpoint in a car. Needs a car.' },
    repo: { title: 'Repo job', label: 'V', blurb: 'Lift a sports car and drop it at the lock-up.' },
    grab: { title: 'Corner store score', label: '$', blurb: 'Grab the till, then shake off three stars of heat.' }
  };
  function randomCurb(minFrom, minD, maxD) {
    const W = Wd();
    for (let t = 0; t < 60; t++) {
      const bx = Math.floor(Math.random() * W.N), bz = Math.floor(Math.random() * W.N);
      const p = W.curbSpot(bx, bz, Math.floor(Math.random() * 4), rand(0.2, 0.8)), d = dist(p, minFrom);
      if (d >= minD && d <= maxD) return p;
    }
    return W.curbSpot(1, 1, 0, 0.5);
  }
  function placeJobs(G) {
    const types = Object.keys(JOBS), pl = G.playerPos();
    while (G.jobs.length < 3) {
      const used = G.jobs.map(j => j.type), type = types.find(t => !used.includes(t) && t !== G.lastJob) || types[Math.floor(Math.random() * types.length)];
      let p = randomCurb(pl, 50, 260);
      if (G.jobs.length === 0 && !G.firstJobPlaced) { p = G.firstJobSpot || p; G.firstJobPlaced = true; }
      const m = makeMarker(G.scene, 0xffd27a, 1.6); m.position.set(p.x, Wd().groundY(p.x, p.z), p.z);
      G.jobs.push({ type, x: p.x, z: p.z, mesh: m });
    }
  }
  function startJob(G, job) {
    const pl = G.playerPos(), info = JOBS[job.type], W = Wd();
    if (job.type === 'race' && !G.player.car) { KB.hud.tip('Sunset sprint needs a car. Grab one and come back.', 3); return false; }
    G.scene.remove(job.mesh); G.jobs.splice(G.jobs.indexOf(job), 1); G.lastJob = job.type;
    const M = { type: job.type, title: info.title, stage: 0, timer: null, reward: 0, target: null };
    if (job.type === 'courier') {
      M.target = randomCurb(pl, 230, 430); const d = dist(M.target, pl);
      M.timer = Math.round(d / 10 + 25); M.reward = Math.round((d * 1.2 + 150) / 10) * 10; M.text = 'Take the package to the yellow marker.';
    } else if (job.type === 'race') {
      let n = W.nearestNode(pl.x, pl.z), prev = null; const cps = [], seen = new Set([n]);
      for (let i = 0; i < 9; i++) {
        const opts = W.neighbors(n).filter(x => !seen.has(x)); const nx = opts.length ? opts[Math.floor(Math.random() * opts.length)] : W.neighbors(n).filter(x => x !== prev)[0];
        prev = n; n = nx; seen.add(n); cps.push({ x: n.x, z: n.z });
      }
      M.cps = cps; M.cp = 0; M.target = cps[0]; M.timer = 9 * W.P / 21 + 8; M.reward = 900; M.text = 'Checkpoint 1 of ' + cps.length;
    } else if (job.type === 'repo') {
      const rp = W.randomRoadPoint(); let tries = 0;
      while (Math.hypot(rp.x - pl.x, rp.z - pl.z) < 140 && tries++ < 20) Object.assign(rp, W.randomRoadPoint());
      const dx = rp.to.x - rp.from.x, dz = rp.to.z - rp.from.z, l = Math.hypot(dx, dz);
      M.car = spawnParked(G, rp.x - dz / l * 5.6, rp.z + dx / l * 5.6, Math.atan2(dx, dz), 'sport');
      M.car.ref.paint.color.setHex(0xff3f6c); M.target = { x: M.car.x, z: M.car.z }; M.reward = 1100; M.text = 'Find the pink sports car and get in.';
    } else if (job.type === 'grab') {
      G.cash += 250; KB.audio.fx.pickup(); setWanted(G, 3); KB.audio.fx.star();
      M.reward = 1400; M.text = 'Lose the cops to keep the cash.'; KB.hud.feed('+$250 from the till');
    }
    G.mission = M; KB.hud.big(info.title, info.blurb, 3, '#ffd27a'); KB.audio.fx.pickup();
    return true;
  }
  function endMission(G, ok, why) {
    const M = G.mission; if (!M) return;
    if (ok) { G.cash += M.reward; G.jobsDone++; KB.hud.big('Job done', '+$' + M.reward.toLocaleString('en-US'), 3.5, '#7dffb0'); KB.audio.fx.pass(); }
    else { KB.hud.big('Job failed', why || '', 3.5, '#ff5a5f'); KB.audio.fx.fail(); }
    if (M.car && M.car !== G.player.car) M.car.parked = true;
    G.mission = null; G.targetMarker.visible = false; placeJobs(G);
  }
  function updateMission(G, dt) {
    const M = G.mission, pl = G.playerPos(), pc = G.player.car;
    for (const j of G.jobs) {
      j.mesh.userData.ring.scale.setScalar(1 + Math.sin(G.time * 4) * 0.08);
      if (!M && dist(j, pl) < (pc ? 4 : 2.4)) { if (startJob(G, j)) return; }
    }
    if (!M) { KB.hud.mission(null); return; }
    if (M.timer != null) { M.timer -= dt; if (M.timer <= 0) { endMission(G, false, 'Out of time'); return; } }
    if (M.type === 'courier') { if (dist(M.target, pl) < (pc ? 5 : 2.6)) endMission(G, true); }
    else if (M.type === 'race') {
      if (dist(M.target, pl) < 8) {
        if (!pc) KB.hud.tip('Stay in a car for the race.', 2);
        else { M.cp++; KB.audio.fx.pickup(); if (M.cp >= M.cps.length) { endMission(G, true); return; } M.target = M.cps[M.cp]; M.timer += 3; M.text = 'Checkpoint ' + (M.cp + 1) + ' of ' + M.cps.length; }
      }
    } else if (M.type === 'repo') {
      if (M.car.wreck) { endMission(G, false, 'The car was wrecked'); return; }
      if (M.stage === 0) { M.target = { x: M.car.x, z: M.car.z }; if (pc === M.car) { M.stage = 1; crime(G, 6, pl.x, pl.z, true); M.target = randomCurb(pl, 220, 420); M.text = 'Drop the car at the lock-up. Keep it in one piece.'; KB.hud.feed('Car alarm! The cops are coming'); } }
      else {
        if (pc !== M.car) M.text = 'Get back in the pink sports car.'; else M.text = 'Drop the car at the lock-up. Damage ' + Math.round(100 - M.car.health) + '%';
        if (pc === M.car && dist(M.target, pl) < 6) { M.reward = Math.round(M.reward * (0.4 + 0.6 * M.car.health / 100) / 10) * 10; endMission(G, true); return; }
      }
    } else if (M.type === 'grab') {
      M.text = G.wanted.level ? 'Lose the cops to keep the cash. Hide or reach a Fresh Coat garage.' : 'Clean.';
      if (G.wanted.level === 0) { endMission(G, true); return; }
    }
    if (!G.mission) return;
    const tm = G.targetMarker;
    if (M.target) { tm.visible = true; tm.position.set(M.target.x, Wd().groundY(M.target.x, M.target.z), M.target.z); tm.userData.ring.scale.setScalar(1 + Math.sin(G.time * 5) * 0.1); }
    else tm.visible = false;
    KB.hud.mission(M.title, M.text, M.timer);
  }

  // ---------- pickups, garages, clinic ----------
  function initPickups(G) {
    const W = Wd(), cashGeo = new THREE.BoxGeometry(0.7, 0.36, 0.36), cashMat = new THREE.MeshLambertMaterial({ color: 0x2ecc71, emissive: 0x0a5c2c });
    const hpMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 }), red = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
    const ammoMat = new THREE.MeshLambertMaterial({ color: 0xff9f43, emissive: 0x5a2a00 }), ammoGeo = new THREE.BoxGeometry(0.7, 0.45, 0.45);
    for (let i = 0; i < 36; i++) {
      const kind = i < 24 ? 'cash' : i < 30 ? 'health' : 'ammo', bx = Math.floor(Math.random() * W.N), bz = Math.floor(Math.random() * W.N);
      const p = W.curbSpot(bx, bz, Math.floor(Math.random() * 4), Math.random());
      let mesh;
      if (kind === 'cash') mesh = new THREE.Mesh(cashGeo, cashMat);
      else if (kind === 'ammo') mesh = new THREE.Mesh(ammoGeo, ammoMat);
      else { mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), hpMat); const a = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), red), b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.62), red); mesh.add(a, b); }
      mesh.position.set(p.x, 1, p.z); G.scene.add(mesh);
      G.pickups.push({ x: p.x, z: p.z, kind, mesh, wait: 0 });
    }
    G.garages = W.places.garages.map(p => { const m = makeMarker(G.scene, 0xff6fb5, 3.2); m.position.set(p.x, W.groundY(p.x, p.z), p.z); return { x: p.x, z: p.z, mesh: m, cd: 0 }; });
    const cp = W.places.clinic, cm = makeMarker(G.scene, 0xffffff, 1.4); cm.position.set(cp.x, W.groundY(cp.x, cp.z), cp.z); G.clinic = { x: cp.x, z: cp.z, mesh: cm, cd: 0 };
    G.targetMarker = makeMarker(G.scene, 0xffd27a, 2.4); G.targetMarker.visible = false;
  }
  function updatePickups(G, dt) {
    const pl = G.playerPos(), pc = G.player.car;
    for (const p of G.pickups) {
      if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) p.mesh.visible = true; continue; }
      p.mesh.rotation.y += dt * 2; p.mesh.position.y = 0.9 + Math.sin(G.time * 3 + p.x) * 0.15;
      if (dist(p, pl) < (pc ? 3 : 1.5)) {
        if (p.kind === 'cash') { const a = 20 + Math.floor(Math.random() * 13) * 10; G.cash += a; KB.hud.feed('+$' + a); KB.audio.fx.pickup(); p.mesh.visible = false; p.wait = 70; }
        else if (p.kind === 'ammo') { if (G.player.ammo < 200) { G.player.ammo = Math.min(200, G.player.ammo + 24); KB.hud.feed('+24 pistol ammo'); KB.audio.fx.pickup(); p.mesh.visible = false; p.wait = 80; } }
        else if (!pc && G.player.health < 100) { G.player.health = Math.min(100, G.player.health + 50); KB.hud.feed('+50 health'); KB.audio.fx.pickup(); p.mesh.visible = false; p.wait = 60; }
      }
    }
    for (const g of G.garages) {
      g.mesh.userData.beam.material.opacity = 0.12 + Math.sin(G.time * 3) * 0.05;
      if (g.cd > 0) { if (dist(g, pl) > 10) g.cd = 0; continue; }
      if (pc && dist(g, pl) < 4.5) {
        g.cd = 1; const cost = G.wanted.level ? 250 : 100;
        if (G.cash < cost) { KB.hud.tip('Fresh Coat costs $' + cost + '. Come back with cash.', 3); continue; }
        G.cash -= cost; pc.health = 100; pc.wreck = false; pc.ref.paint.color.setHSL(Math.random(), 0.75, 0.55);
        if (G.wanted.level) { setWanted(G, 0); KB.hud.big('Fresh coat', 'New paint, no heat. -$' + cost, 3, '#ff6fb5'); }
        else KB.hud.big('Fresh coat', 'Repaired and repainted. -$' + cost, 3, '#ff6fb5');
        KB.audio.fx.pass();
      }
    }
    const c = G.clinic;
    if (c.cd > 0) { if (dist(c, pl) > 6) c.cd = 0; }
    else if (!pc && dist(c, pl) < 2 && G.player.health < 100) { c.cd = 1; const cost = 50; if (G.cash >= cost) { G.cash -= cost; G.player.health = 100; KB.hud.feed('Patched up at the clinic -$50'); KB.audio.fx.pickup(); } else KB.hud.tip('The clinic charges $50.', 3); }
  }

  function blips(G) {
    const out = [], t = G.time;
    for (const j of G.jobs) out.push({ x: j.x, z: j.z, color: '#ffd27a', size: 11, label: JOBS[j.type].label, edge: true });
    for (const g of G.garages) out.push({ x: g.x, z: g.z, color: '#ff6fb5', size: 8, shape: 'sq', edge: false });
    out.push({ x: G.clinic.x, z: G.clinic.z, color: '#ffffff', size: 8, label: '+', shape: 'sq', edge: false });
    for (const p of G.pickups) if (p.wait <= 0 && p.kind !== 'health') out.push({ x: p.x, z: p.z, color: p.kind === 'cash' ? '#2ecc71' : '#ff9f43', size: 4 });
    const hl = KB.extras && KB.extras.heli; if (hl) out.push({ x: hl.x, z: hl.z, color: Math.floor(t * 4) % 2 ? '#ff2033' : '#ffffff', size: 9, shape: 'sq', edge: true });
    if (G.waypoint) out.push({ x: G.waypoint.x, z: G.waypoint.z, color: '#c08bff', size: 10, edge: true });
    if (G.mission && G.mission.target) out.push({ x: G.mission.target.x, z: G.mission.target.z, color: '#ffd27a', size: 12, edge: true });
    const flash = Math.floor(t * 4) % 2 ? '#ff2033' : '#2a6bff';
    for (const v of G.police) if (!v.wreck && v !== G.player.car) out.push({ x: v.x, z: v.z, color: G.wanted.level ? flash : '#6a8cff', size: 7 });
    for (const o of G.cops) if (o.state !== 'down') out.push({ x: o.x, z: o.z, color: flash, size: 4 });
    return out;
  }

  KB.sys = { makeMarker, tracer, updateFx, crime, setWanted, updateWanted, updatePolice, populate, spawnTraffic, spawnParked, spawnPed, removeVehicle, placeJobs, updateMission, endMission, initPickups, updatePickups, blips, JOBS };
})();
