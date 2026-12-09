// Kestrel Bay - extras: car smoke, fires and explosions, police helicopter, stunt jumps, saving
window.KB = window.KB || {};
(function () {
  'use strict';
  const X = {};
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  // ---------- vehicle effects ----------
  X.vehicleFx = function (G, dt) {
    const pl = G.playerPos();
    for (const v of G.vehicles) {
      if (Math.abs(v.x - pl.x) > 130 || Math.abs(v.z - pl.z) > 130) continue;
      const fx = Math.sin(v.h), fz = Math.cos(v.h), rx = -fz, rz = fx, L = v.spec.L, Wd = v.spec.W;
      if (!v.air && v.slip > 4 && Math.random() < Math.min(1, (v.slip - 3) * 0.3)) {
        for (const s of [-1, 1]) KB.fx.tire(v.x - fx * L * 0.32 + rx * s * Wd * 0.45, v.y, v.z - fz * L * 0.32 + rz * s * Wd * 0.45);
      }
      if (v.boosting) for (const s of [-1, 1]) KB.fx.flame(v.x - fx * (L / 2 + 0.25) + rx * s * 0.45, v.y + 0.45, v.z - fz * (L / 2 + 0.25) + rz * s * 0.45, -fx * 7 + v.vx * 0.9, -fz * 7 + v.vz * 0.9);
      const hx = v.x + fx * L * 0.33, hz = v.z + fz * L * 0.33;
      if (!v.wreck && v.health < 45 && Math.random() < dt * (v.health < 20 ? 14 : 6)) KB.fx.smoke(hx, v.y + 1.1, hz, v.health < 20);
      if (!v.wreck && v.health < 20 && Math.random() < dt * 8) KB.fx.fire(hx, v.y + 1, hz, 0.5);
      if (v.wreck && !v.exploded) {
        v.burn -= dt;
        if (Math.random() < dt * 30) KB.fx.fire(hx, v.y + 1, hz, 0.9);
        if (Math.random() < dt * 10) KB.fx.smoke(hx, v.y + 1.6, hz, true);
        if (v.burn <= 0) X.explode(G, v.x, v.y, v.z, v);
      } else if (v.exploded && Math.random() < dt * 3) KB.fx.smoke(v.x, v.y + 1, v.z, true);
    }
  };

  X.explode = function (G, x, y, z, src, big) {
    if (src) { src.exploded = true; src.burn = 0; }
    KB.fx.explosion(x, y, z, !!src || !!big);
    const pl = G.playerPos(), d = Math.hypot(pl.x - x, pl.z - z);
    KB.audio.fx.boom(Math.max(0.2, 1 - d / 140)); G.shake = Math.min(0.8, G.shake + Math.max(0, 1 - d / 60));
    for (const v of G.vehicles) {
      if (v === src) continue; const dv = Math.hypot(v.x - x, v.z - z);
      if (dv < 9) { const k = 1 - dv / 9, nx = (v.x - x) / (dv || 1), nz = (v.z - z) / (dv || 1); v.damage(75 * k); v.vx += nx * 9 * k; v.vz += nz * 9 * k; }
    }
    for (const p of G.peds) { const dp = Math.hypot(p.x - x, p.z - z); if (dp < 8) p.knock((p.x - x) / 8, (p.z - z) / 8); else if (dp < 45) p.scare(x, z, 6); }
    for (const o of G.cops) if (o.state !== 'down' && Math.hypot(o.x - x, o.z - z) < 8) { o.state = 'down'; o.t = 7; }
    if (G.state === 'play' && d < 8) { if (G.player.car) { G.player.car.damage(60 * (1 - d / 8)); G.hurt(12 * (1 - d / 8)); } else G.hurt(75 * (1 - d / 8)); }
  };

  // ---------- police helicopter (4+ stars) ----------
  let heliLight = null, beam = null;
  const DOWN = new THREE.Vector3(0, -1, 0), tv = new THREE.Vector3();
  X.init = function (G) {
    heliLight = new THREE.SpotLight(0xe8f4ff, 0, 0, 0.2, 0.45, 0); G.scene.add(heliLight, heliLight.target); // no falloff: it can shine from high up
    const bg = new THREE.ConeGeometry(3.4, 1, 18, 1, true); bg.translate(0, -0.5, 0);
    const bp = bg.attributes.position, bc = new Float32Array(bp.count * 3); // bright at the lamp, fading toward the ground
    for (let i = 0; i < bp.count; i++) { const c = 1 + bp.getY(i) * 0.85; bc[i * 3] = bc[i * 3 + 1] = bc[i * 3 + 2] = c; }
    bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
    beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xe8f4ff, vertexColors: true, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.visible = false; G.scene.add(beam);
  };
  function makeHeli(scene) {
    const g = new THREE.Group(), L = c => new THREE.MeshLambertMaterial({ color: c }), navy = L(0x1b2a4a), white = L(0xf5f6fa), dark = L(0x222222);
    const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
    add(new THREE.SphereGeometry(1.6, 12, 10), navy, 0, 0, 0).scale.set(1, 0.85, 1.5);
    add(new THREE.BoxGeometry(2.9, 0.45, 3), white, 0, -0.35, 0);
    add(new THREE.SphereGeometry(1.05, 10, 8), L(0x8fc8ff), 0, 0.25, 1.4).scale.set(1.05, 0.8, 0.8);
    add(new THREE.BoxGeometry(0.4, 0.4, 5), navy, 0, 0.3, -3.6);
    add(new THREE.BoxGeometry(0.15, 1.3, 0.8), navy, 0, 0.9, -5.9);
    [-1, 1].forEach(s => { add(new THREE.BoxGeometry(0.12, 0.12, 3.4), dark, s * 1.05, -1.5, 0); add(new THREE.BoxGeometry(0.1, 0.8, 0.1), dark, s * 0.9, -1.1, 0.8); add(new THREE.BoxGeometry(0.1, 0.8, 0.1), dark, s * 0.9, -1.1, -0.8); });
    const rotor = add(new THREE.BoxGeometry(10, 0.06, 0.35), dark, 0, 1.55, 0), r2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 10), dark); rotor.add(r2);
    const tailR = add(new THREE.BoxGeometry(0.06, 1.6, 0.2), dark, 0.2, 0.9, -5.9);
    const blink = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.3), new THREE.MeshBasicMaterial({ color: 0xff2033 })); blink.position.set(0, -0.9, -0.6); g.add(blink);
    scene.add(g);
    return { g, rotor, tailR, blink };
  }
  // height of the tallest building whose footprint (grown by pad metres) covers x, z
  function roofAt(x, z, pad) {
    let top = 0;
    for (const c of KB.world.query(x, z, pad + 1)) if (c.r === undefined && c.tall && c.h > top && x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) top = c.h;
    return top;
  }
  X.heli = null; X.heliCd = 0;
  X.updateHeli = function (G, dt) {
    const lvl = G.wanted.level, pl = G.playerPos();
    if (X.heliCd > 0) X.heliCd -= dt;
    if (!X.heli && lvl >= 4 && G.state === 'play' && X.heliCd <= 0) {
      const a = Math.random() * 6.283, m = makeHeli(G.scene);
      X.heli = { m, x: pl.x + Math.cos(a) * 170, y: 70, z: pl.z + Math.sin(a) * 170, yaw: 0, hp: 140, fireT: 2, leave: false, vx: 0, vz: 0, vy: 0, dying: false, alt: 40, altT: 0 };
      KB.hud.feed('Police helicopter inbound');
    }
    const h = X.heli;
    if (!h) { if (heliLight) { heliLight.intensity = 0; beam.visible = false; } return; }
    if (h.dying) { // spinning down in flames, then a big blast where it lands
      h.vy -= 16 * dt; h.y += h.vy * dt; h.x += h.vx * dt; h.z += h.vz * dt; h.vx *= 1 - dt * 0.4; h.vz *= 1 - dt * 0.4; h.yaw += dt * 5;
      const g = h.m.g; g.position.set(h.x, h.y, h.z); g.rotation.set(0.35, h.yaw, 0.25, 'YXZ'); h.m.rotor.rotation.y += dt * 9;
      KB.fx.fire(h.x, h.y, h.z, 1.3); KB.fx.smoke(h.x, h.y + 1, h.z, true);
      const floor = Math.max(KB.world.groundY(h.x, h.z), roofAt(h.x, h.z, 0));
      if (h.y <= floor + 1) { X.explode(G, h.x, floor, h.z, null, true); X.removeHeli(G); }
      beam.visible = false; heliLight.intensity = 0;
      return;
    }
    if (lvl < 4 || G.state !== 'play') h.leave = true;
    const t = G.time * 0.3, R = Math.max(32, (h.alt - 8) * 0.75); // circle wider when flying high, so it stays in view
    const tx = h.leave ? h.x + (h.x - pl.x) : pl.x + Math.cos(t) * R, tz = h.leave ? h.z + (h.z - pl.z) : pl.z + Math.sin(t) * R;
    const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    h.altT = (h.altT || 0) - dt;
    if (h.altT <= 0) { // clear the rooftops under it and on the way ahead
      h.altT = 0.2; const ah = Math.max(25, Math.hypot(h.vx, h.vz) * 1.5);
      h.alt = Math.max(27, roofAt(h.x, h.z, 10) + 12, roofAt(h.x + ux * ah, h.z + uz * ah, 10) + 12, roofAt(h.x + ux * ah * 0.5, h.z + uz * ah * 0.5, 10) + 12);
    }
    const ty = h.leave ? Math.max(130, h.alt) : h.alt, below = Math.max(0, h.alt - h.y);
    const sp = Math.min(h.leave ? 40 : 34, d * 1.3) * Math.max(0.1, 1 - below / 25); // hold back while climbing over a tower
    h.vx = ux * sp; h.vz = uz * sp; h.x += h.vx * dt; h.z += h.vz * dt;
    h.y += Math.max(-12, Math.min(30, (ty - h.y) * 1.5)) * dt;
    const want = Math.atan2(pl.x - h.x, pl.z - h.z); let df = want - h.yaw; while (df > Math.PI) df -= 6.283; while (df < -Math.PI) df += 6.283; h.yaw += df * Math.min(1, dt * 1.5);
    const g = h.m.g; g.position.set(h.x, h.y, h.z); g.rotation.set(Math.min(0.3, Math.hypot(h.vx, h.vz) * 0.012), h.yaw, 0, 'YXZ');
    h.m.rotor.rotation.y += dt * 28; h.m.tailR.rotation.x += dt * 35; h.m.blink.visible = Math.floor(G.time * 2) % 2 === 0;
    const hd = flat(h, pl), night = G.night;
    if (!h.leave && hd < 120) {
      tv.set(pl.x - h.x, -h.y + 0.5, pl.z - h.z); const len = tv.length(); tv.normalize();
      beam.visible = night; beam.position.set(h.x, h.y - 1.2, h.z); beam.quaternion.setFromUnitVectors(DOWN, tv); beam.scale.set(1, len, 1);
      heliLight.intensity = night ? 2.2 : 0; heliLight.angle = Math.atan2(5.5, len); heliLight.position.set(h.x, h.y - 1.2, h.z); heliLight.target.position.set(pl.x, 0, pl.z);
      if (hd < 95) { G.wanted.seen = true; G.wanted.cool = 0; }
      if (lvl >= 5) {
        h.fireT -= dt;
        if (h.fireT <= 0) {
          h.fireT = 1.5 + Math.random();
          KB.sys.tracer(G, new THREE.Vector3(h.x, h.y - 1.4, h.z), new THREE.Vector3(pl.x + (Math.random() - 0.5) * 3, G.player.car ? 1 : G.player.y + 1.2, pl.z + (Math.random() - 0.5) * 3), 0xffb36b);
          if (hd < 70) KB.audio.fx.shot();
          if (Math.random() < 0.25) { if (G.player.car) { G.player.car.damage(6); G.hurt(3); } else G.hurt(6); }
        }
      }
    } else { beam.visible = false; heliLight.intensity = 0; }
    if (h.leave && (hd > 260 || h.y > 120)) X.removeHeli(G);
  };
  X.removeHeli = function (G) { if (!X.heli) return; G.scene.remove(X.heli.m.g); X.heli = null; beam.visible = false; heliLight.intensity = 0; };
  X.hitHeli = function (G, dmg) {
    const h = X.heli; if (!h || h.dying) return;
    h.hp -= dmg; KB.fx.sparks(h.x, h.y, h.z, 6);
    if (h.hp <= 0) {
      h.dying = true; h.vy = 2; X.heliCd = 30; // the next one waits a while
      KB.fx.explosion(h.x, h.y, h.z, false); KB.audio.fx.boom(0.7); KB.sys.crime(G, 10, h.x, h.z, true);
      KB.hud.big('Chopper down', 'Get clear!', 2.5, '#ff9f43'); G.stats.helis++;
    }
  };

  // ---------- stunt jumps ----------
  X.landing = function (G, v) {
    const l = v.landed; v.landed = null; if (!l) return;
    if (l.impact > 4) { KB.audio.fx.land(l.impact); KB.fx.dust(v.x, v.y, v.z); G.shake = Math.min(0.5, G.shake + l.impact / 40); }
    if (l.airT > 0.85 && !v.wreck) {
      const bonus = Math.round(l.airT * 10) * 10 + (l.impact < 16 ? 50 : 0); // +$50 for a soft landing
      G.cash += bonus; G.stats.stunts++; G.stats.bestAir = Math.max(G.stats.bestAir, Math.round(l.airT * 10) / 10);
      KB.hud.big('Stunt bonus', l.airT.toFixed(1) + 's of air  +$' + bonus, 2.5, '#ff9f43'); KB.audio.fx.pass();
    }
  };

  // ---------- saving (one browser only, optional) ----------
  const KEY = 'kestrel-bay-save-v1';
  X.load = function () { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && typeof s === 'object' ? s : {}; } catch (e) { return {}; } };
  X.save = function (G) {
    try { localStorage.setItem(KEY, JSON.stringify({ cash: Math.round(G.cash), jobsDone: G.jobsDone, ammo: G.player.ammo, tod: G.tod, stats: G.stats, gfx: G.gfx })); } catch (e) { /* storage may be blocked */ }
  };

  KB.extras = X;
})();
