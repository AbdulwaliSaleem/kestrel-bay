// Kestrel Bay - characters, vehicles, traffic and pedestrian AI
window.KB = window.KB || {};
(function () {
  'use strict';
  const W = () => KB.world;
  const matCache = new Map();
  function mat(hex, basic) {
    const k = hex + (basic ? 'b' : 'l');
    if (!matCache.has(k)) matCache.set(k, basic ? new THREE.MeshBasicMaterial({ color: hex }) : new THREE.MeshLambertMaterial({ color: hex }));
    return matCache.get(k);
  }
  const box = (w, h, d, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.castShadow = true; return me; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrapA = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

  // ---------- characters ----------
  const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0x6b4423];
  const SHIRT = [0xff5a5f, 0x19c3b1, 0xffd27a, 0xffffff, 0x5b7cfa, 0xf78fb3, 0x2d3436, 0x55efc4, 0xfab1a0];
  const PANTS = [0x2d3436, 0x34495e, 0x6c5ce7, 0xb2bec3, 0x1e3799, 0x8e6e53];
  const HAIR = [0x1b1b1b, 0x3b2a1a, 0x8b5a2b, 0xd9b26f, 0x555555];
  function makeChar(o) {
    o = o || {};
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const skin = mat(o.skin || pick(SKIN)), shirt = mat(o.shirt || pick(SHIRT)), pants = mat(o.pants || pick(PANTS));
    const mkLimb = (w, h, d, m, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); const b = box(w, h, d, m); b.position.y = -h / 2; p.add(b); body.add(p); return p; };
    const legL = mkLimb(0.2, 0.9, 0.22, pants, -0.13, 0.95), legR = mkLimb(0.2, 0.9, 0.22, pants, 0.13, 0.95);
    const torso = box(0.52, 0.62, 0.3, shirt); torso.position.y = 1.27; body.add(torso);
    const head = box(0.3, 0.32, 0.3, skin); head.position.y = 1.76; body.add(head);
    const hair = box(0.32, o.cap ? 0.12 : 0.1, 0.33, mat(o.hair || pick(HAIR))); hair.position.set(0, 1.94, o.cap ? 0.04 : -0.01); body.add(hair);
    if (o.cap) { const brim = box(0.3, 0.04, 0.16, mat(o.hair)); brim.position.set(0, 1.9, 0.22); body.add(brim); }
    const armL = mkLimb(0.15, 0.6, 0.17, shirt, -0.34, 1.55), armR = mkLimb(0.15, 0.6, 0.17, shirt, 0.34, 1.55);
    [armL, armR].forEach(a => { const h = box(0.13, 0.13, 0.13, skin); h.position.y = -0.64; a.add(h); });
    const gun = box(0.08, 0.14, 0.34, mat(0x222222)); gun.position.set(0, -0.68, 0.14); gun.visible = false; armR.add(gun);
    return { root, body, legL, legR, armL, armR, gun, torso };
  }
  function animChar(c, phase, amt, aiming) {
    const s = Math.sin(phase) * 0.75 * amt;
    c.legL.rotation.x = s; c.legR.rotation.x = -s;
    c.armL.rotation.x = -s * 0.8;
    c.armR.rotation.x = aiming ? -1.45 : s * 0.8;
    c.body.position.y = Math.abs(Math.cos(phase)) * 0.05 * amt;
  }

  // ---------- vehicles ----------
  const SPECS = {
    sedan: { L: 4.4, W: 1.9, max: 38, acc: 11, grip: 7, steer: 1.9, cols: [0xd63031, 0x0984e3, 0xdfe6e9, 0x2d3436, 0x00b894, 0xe17055, 0x6c5ce7, 0xfdcb6e] },
    sport: { L: 4.3, W: 1.95, max: 54, acc: 17, grip: 8.5, steer: 2.1, cols: [0xff3f6c, 0xffd32a, 0x0be881, 0x18dcff, 0xff9f1a] },
    van: { L: 5.0, W: 2.1, max: 30, acc: 8, grip: 6, steer: 1.6, cols: [0xffffff, 0xf5f6fa, 0x95a5a6, 0x74b9ff] },
    taxi: { L: 4.4, W: 1.9, max: 37, acc: 11, grip: 7, steer: 1.9, cols: [0xffc312] },
    police: { L: 4.6, W: 1.95, max: 48, acc: 15, grip: 8.5, steer: 2.05, cols: [0xf5f6fa] }
  };
  function makeCar(type, color) {
    const s = SPECS[type], g = new THREE.Group(), L = s.L, Wd = s.W;
    const paint = new THREE.MeshLambertMaterial({ color: color || pick(s.cols) });
    const glass = mat(0x1c2a3a), dark = mat(0x1e1e1e), chrome = mat(0x9aa4ad);
    const low = type === 'sport' ? 0.85 : 1;
    const body = box(Wd, 0.62 * low, L, paint); body.position.y = 0.62 * low; g.add(body);
    let cab;
    if (type === 'van') { cab = box(Wd * 0.96, 1.15, L * 0.78, paint); cab.position.set(0, 1.45, -L * 0.08); const ws = box(Wd * 0.9, 0.55, 0.05, glass); ws.position.set(0, 1.55, L * 0.31 + 0.01); g.add(ws); }
    else { cab = box(Wd * 0.84, 0.55 * low, L * (type === 'sport' ? 0.42 : 0.5), glass); cab.position.set(0, 1.18 * low, -L * 0.06); }
    g.add(cab);
    if (type !== 'van') { const roof = box(Wd * 0.8, 0.06, L * (type === 'sport' ? 0.36 : 0.44), paint); roof.position.set(0, 1.47 * low, -L * 0.06); g.add(roof); }
    const fb = box(Wd * 1.02, 0.22, 0.2, dark); fb.position.set(0, 0.42, L / 2); g.add(fb);
    const rb = fb.clone(); rb.position.z = -L / 2; g.add(rb);
    const head = mat(0xfff6d5, true), tail = new THREE.MeshBasicMaterial({ color: 0x8a1010 });
    [-1, 1].forEach(sd => {
      const hl = box(0.36, 0.14, 0.06, head); hl.position.set(sd * Wd * 0.33, 0.72 * low, L / 2 + 0.01); g.add(hl);
      const tl = box(0.36, 0.14, 0.06, tail); tl.position.set(sd * Wd * 0.33, 0.72 * low, -L / 2 - 0.01); g.add(tl);
    });
    const wheels = [], wGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12); wGeo.rotateZ(Math.PI / 2);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
      const piv = new THREE.Group(); piv.position.set(sx * (Wd / 2 - 0.08), 0.38, sz * L * 0.32);
      const w = new THREE.Mesh(wGeo, dark); piv.add(w); const hub = box(0.32, 0.16, 0.16, chrome); hub.castShadow = false; w.add(hub); g.add(piv); wheels.push(piv);
    });
    const ref = { group: g, wheels, paint, bar: null, tail };
    g.traverse(o => { if (o.isMesh && o.geometry.parameters && o.geometry.parameters.width < 0.6) o.castShadow = false; }); // tiny parts skip the shadow pass
    if (type === 'police') {
      const band = box(Wd * 1.01, 0.3, L * 0.5, mat(0x1b2a4a)); band.position.set(0, 0.55, 0); g.add(band);
      const red = new THREE.MeshBasicMaterial({ color: 0xff2033 }), blue = new THREE.MeshBasicMaterial({ color: 0x2a6bff });
      const r = box(0.5, 0.14, 0.24, red), b = box(0.5, 0.14, 0.24, blue); r.position.set(-0.3, 1.58, -L * 0.06); b.position.set(0.3, 1.58, -L * 0.06); g.add(r, b);
      ref.bar = { red, blue };
    }
    if (type === 'taxi') { const sign = box(0.7, 0.22, 0.3, mat(0xffffff, true)); sign.position.set(0, 1.62, -L * 0.06); g.add(sign); }
    if (type === 'sport') { const sp = box(Wd * 0.9, 0.06, 0.35, dark); sp.position.set(0, 1.08, -L / 2 + 0.2); g.add(sp); }
    return ref;
  }

  class Vehicle {
    constructor(type, scene, color) {
      this.type = type; this.spec = SPECS[type]; this.scene = scene;
      this.ref = makeCar(type, color); this.mesh = this.ref.group; scene.add(this.mesh);
      this.x = 0; this.z = 0; this.y = 0; this.h = 0; this.vx = 0; this.vz = 0; this.steer = 0; this.vf = 0;
      this.health = 100; this.driver = null; this.ai = null; this.wreck = false; this.spin = 0; this.stuck = 0; this.rev = 0;
      this.siren = type === 'police'; this.rpm = 0; this.lastImpact = 0;
      this.vy = 0; this.air = false; this.airT = 0; this.climb = 0; this.gy = undefined; this.pitch = 0; this.landed = null;
      this.nitro = 1; this.boosting = false; this.slip = 0; this.braking = false; this.burn = 0; this.exploded = false;
      this.mesh.rotation.order = 'YXZ';
    }
    place(x, z, h) { this.x = x; this.z = z; this.h = h; this.vx = this.vz = 0; this.sync(0); }
    get radius() { return this.spec.W * 0.55 + 0.1; }
    drive(dt, thr, st, hb, boost) {
      const s = this.spec;
      if (this.wreck) { thr = 0; st = 0; hb = true; boost = false; }
      let fx = Math.sin(this.h), fz = Math.cos(this.h), rx = -fz, rz = fx;
      let vf = this.vx * fx + this.vz * fz, vr = this.vx * rx + this.vz * rz;
      this.boosting = !!(boost && thr > 0 && this.nitro > 0 && !this.air);
      if (this.boosting) this.nitro = Math.max(0, this.nitro - dt / 3); else this.nitro = Math.min(1, this.nitro + dt / 14);
      const acc = s.acc * (this.boosting ? 2.1 : 1), top = s.max + (this.boosting ? 16 : 0);
      if (!this.air) {
        if (thr > 0) vf += acc * thr * dt * (vf < 0 ? 2.2 : 1);
        else if (thr < 0) vf += vf > 1 ? thr * 26 * dt : thr * s.acc * 0.7 * dt;
        if (vf > top) vf += (top - vf) * Math.min(1, dt * 2); // ease back down after a boost
        vf = clamp(vf, -13, s.max + 16);
        if (!thr) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 2.5 * dt);
        if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 9 * dt);
        vr *= Math.exp(-(hb ? 1.3 : s.grip) * dt);
      }
      vf -= vf * 0.1 * dt;
      this.slip = Math.abs(vr) + (hb && Math.abs(vf) > 6 ? 4 : 0) + (thr > 0.9 && vf < 7 && vf > 0 && s.acc > 12 ? 3 : 0);
      this.braking = (thr < 0 && vf > 1) || !!hb;
      this.steer += (st - this.steer) * Math.min(1, dt * 7);
      const sf = clamp(vf / 5, -1, 1), hi = 1 / (1 + Math.abs(vf) / 28);
      this.h += this.steer * s.steer * sf * (0.5 + 0.5 * hi) * (hb ? 1.4 : 1) * (this.air ? 0.15 : 1) * dt;
      fx = Math.sin(this.h); fz = Math.cos(this.h); rx = -fz; rz = fx;
      this.vx = fx * vf + rx * vr; this.vz = fz * vf + rz * vr;
      this.x += this.vx * dt; this.z += this.vz * dt;
      this.vf = vf; this.rpm = Math.min(1, Math.abs(vf) / s.max);
      this.collideWorld(fx, fz);
      // vertical motion: follow the ground, launch off ramp edges, land with gravity
      const gy = W().groundY(this.x, this.z);
      if (this.air) {
        this.vy -= 22 * dt; this.y += this.vy * dt; this.airT += dt;
        if (this.y <= gy) { const imp = -this.vy; this.landed = { airT: this.airT, impact: imp }; this.y = gy; this.vy = 0; this.air = false; if (imp > 18) this.damage((imp - 18) * 3); }
      } else {
        const prev = this.gy === undefined ? gy : this.gy, dg = gy - prev;
        if (dg < -0.6 && this.climb > 1) { this.air = true; this.airT = 0; this.vy = this.climb; this.y = prev; }
        else { this.climb = clamp(dg / Math.max(dt, 1e-3), -5, 14); this.y = gy; }
      }
      this.gy = gy;
      const tgtPitch = this.air ? Math.atan2(this.vy, Math.max(4, Math.abs(vf))) * 0.8 : (Math.abs(this.climb) < 13 ? Math.atan2(this.climb, Math.max(4, Math.abs(vf))) : 0);
      this.pitch += (clamp(tgtPitch, -0.6, 0.6) - this.pitch) * Math.min(1, dt * 8);
      this.spin += vf * dt / 0.38;
    }
    collideWorld(fx, fz) {
      const off = this.spec.L * 0.3, r = this.radius; let nx = 0, nz = 0, hit = false;
      for (let it = 0; it < 2; it++) for (const sgn of [1, -1]) {
        const p = { x: this.x + fx * off * sgn, z: this.z + fz * off * sgn }, ox = p.x, oz = p.z, res = W().resolveCircle(p, r, this.y);
        if (res.hit) { this.x += p.x - ox; this.z += p.z - oz; nx = res.nx; nz = res.nz; hit = true; }
      }
      this.lastImpact = 0;
      if (hit) {
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= nx * vn * 1.3; this.vz -= nz * vn * 1.3; this.vx *= 0.9; this.vz *= 0.9;
          const imp = -vn; this.lastImpact = imp; if (imp > 4) this.damage(imp * 1.6);
        }
      }
    }
    damage(a) {
      if (this.wreck) return; this.health -= a;
      if (this.health <= 0) { this.health = 0; this.wreck = true; this.burn = 4.5; this.ref.paint.color.setHex(0x2b2b2b); this.siren = false; }
    }
    sync(t) {
      const m = this.mesh; m.position.set(this.x, this.y, this.z); m.rotation.y = this.h;
      const lean = clamp(this.steer * this.vf * 0.004, -0.06, 0.06); m.rotation.z = lean;
      m.rotation.x = -this.pitch * (this.vf < -0.5 ? -1 : 1);
      this.ref.tail.color.setHex(this.braking ? 0xff3b3b : 0x8a1010);
      this.ref.wheels.forEach((w, i) => { w.children[0].rotation.x = this.spin; if (i < 2) w.rotation.y = this.steer * 0.45; });
      if (this.ref.bar) { const on = this.siren && Math.floor(t * 6) % 2 === 0; this.ref.bar.red.color.setHex(this.siren ? (on ? 0xff2033 : 0x400008) : 0x661018); this.ref.bar.blue.color.setHex(this.siren ? (on ? 0x0a1840 : 0x2a6bff) : 0x102a66); }
    }
    remove() { this.scene.remove(this.mesh); }
  }

  // vehicle vs vehicle collisions (circle approximation)
  function collideVehicles(list, onHit) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz, m = 2.3;
      if (d2 > m * m * 4 || d2 < 1e-6) continue;
      // test two circles per car for a closer fit
      let best = null;
      for (const sa of [-1, 0, 1]) for (const sb of [-1, 0, 1]) {
        const ax = a.x + Math.sin(a.h) * a.spec.L * 0.3 * sa, az = a.z + Math.cos(a.h) * a.spec.L * 0.3 * sa;
        const bx = b.x + Math.sin(b.h) * b.spec.L * 0.3 * sb, bz = b.z + Math.cos(b.h) * b.spec.L * 0.3 * sb;
        const ddx = bx - ax, ddz = bz - az, dd = Math.hypot(ddx, ddz), rr = a.radius + b.radius;
        if (dd < rr && dd > 1e-6 && (!best || rr - dd > best.p)) best = { p: rr - dd, nx: ddx / dd, nz: ddz / dd };
      }
      if (!best) continue;
      a.x -= best.nx * best.p / 2; a.z -= best.nz * best.p / 2; b.x += best.nx * best.p / 2; b.z += best.nz * best.p / 2;
      const rv = (b.vx - a.vx) * best.nx + (b.vz - a.vz) * best.nz;
      if (rv < 0) {
        const jimp = -rv * 0.65; a.vx -= best.nx * jimp; a.vz -= best.nz * jimp; b.vx += best.nx * jimp; b.vz += best.nz * jimp;
        if (-rv > 3) { a.damage(-rv * 1.2); b.damage(-rv * 1.2); }
        if (onHit) onHit(a, b, -rv);
      }
    }
  }

  // AI steering toward a point at a target speed
  function steerTo(v, tx, tz, speed, dt) {
    const want = Math.atan2(tx - v.x, tz - v.z), diff = wrapA(want - v.h);
    let st = clamp(diff * 2.2, -1, 1), thr = clamp((speed - v.vf) * 0.45, -1, 1);
    if (Math.abs(diff) > 1.1 && v.vf > 7) thr = -0.6;
    if (v.rev > 0) { v.rev -= dt; v.drive(dt, -0.8, -st, false); return; }
    if (thr > 0.3 && Math.abs(v.vf) < 0.6) { v.stuck += dt; if (v.stuck > 1.6) { v.stuck = 0; v.rev = 1.1; } } else v.stuck = 0;
    v.drive(dt, speed <= 0.1 ? (v.vf > 0.3 ? -1 : 0) : thr, st, false);
  }

  // traffic lane target: right-hand lanes offset from the road centre line
  const LANE = 3.4;
  function laneTarget(v, look) {
    const a = v.ai.from, b = v.ai.to, dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    const rx = -uz, rz = ux, px = a.x + rx * LANE, pz = a.z + rz * LANE; // keep to the right of travel
    const t = (v.x - px) * ux + (v.z - pz) * uz, remain = len - t;
    return { x: px + ux * (t + look), z: pz + uz * (t + look), remain, ux, uz };
  }
  function chooseNext(ai) {
    const nb = W().neighbors(ai.to).filter(n => n !== ai.from);
    const n = nb.length ? nb[Math.floor(Math.random() * nb.length)] : ai.from;
    ai.from = ai.to; ai.to = n;
  }
  function blockedAhead(v, others, peds, player) {
    const fx = Math.sin(v.h), fz = Math.cos(v.h), reach = 5 + Math.max(0, v.vf) * 0.9;
    const test = (x, z, lat) => { const dx = x - v.x, dz = z - v.z, f = dx * fx + dz * fz; if (f < 0.5 || f > reach) return false; return Math.abs(dx * fz - dz * fx) < lat; };
    for (const o of others) if (o !== v && Math.abs(o.x - v.x) < 16 && Math.abs(o.z - v.z) < 16 && test(o.x, o.z, 2.3)) return true;
    for (const p of peds) if (p.state !== 'down' && Math.abs(p.x - v.x) < 12 && Math.abs(p.z - v.z) < 12 && test(p.x, p.z, 1.6)) return true;
    if (player && !player.car && test(player.x, player.z, 1.6)) return 'player';
    return false;
  }
  function updateTraffic(v, dt, all, peds, player) {
    const ai = v.ai; let lt = laneTarget(v, 9);
    if (lt.remain < 9) { chooseNext(ai); lt = laneTarget(v, 9); }
    const turning = lt.remain < 16 ? 7 : ai.cruise;
    const block = blockedAhead(v, all, peds, player);
    if (block) { ai.wait += dt; if (block === 'player' && ai.wait > 1.5) ai.honk = true; } else { ai.wait = 0; ai.honk = false; }
    steerTo(v, lt.x, lt.z, block ? 0 : turning, dt);
  }

  // ---------- pedestrians ----------
  class Ped {
    constructor(scene, bx, bz, opts) {
      this.c = makeChar(opts); this.scene = scene; scene.add(this.c.root);
      this.bx = bx; this.bz = bz; this.side = (KB.world.P - KB.world.RW) - 3.2; this.s = Math.random() * this.side * 4;
      this.dir = Math.random() < 0.5 ? 1 : -1; this.speed = 1.2 + Math.random() * 0.6; this.state = 'walk';
      this.t = 0; this.phase = Math.random() * 6; this.x = 0; this.z = 0; this.h = 0; this.fx = 0; this.fz = 0; this.fall = 0;
      const p = this.perim(this.s); this.x = p.x; this.z = p.z; this.y = 0.25;
    }
    perim(s) {
      const Wd = KB.world, L = this.side, tot = L * 4; s = ((s % tot) + tot) % tot;
      const x0 = Wd.O + this.bx * Wd.P + Wd.HALF + 1.6, z0 = Wd.O + this.bz * Wd.P + Wd.HALF + 1.6, side = Math.floor(s / L), u = s - side * L;
      if (side === 0) return { x: x0 + u, z: z0 }; if (side === 1) return { x: x0 + L, z: z0 + u };
      if (side === 2) return { x: x0 + L - u, z: z0 + L }; return { x: x0, z: z0 + L - u };
    }
    nearestS() {
      const Wd = KB.world, L = this.side, x0 = Wd.O + this.bx * Wd.P + Wd.HALF + 1.6, z0 = Wd.O + this.bz * Wd.P + Wd.HALF + 1.6;
      const u = clamp(this.x - x0, 0, L), v = clamp(this.z - z0, 0, L), d = [v, L - u, L - v, u], m = Math.min(...d), side = d.indexOf(m);
      return side === 0 ? u : side === 1 ? L + v : side === 2 ? 2 * L + (L - u) : 3 * L + (L - v);
    }
    scare(fromX, fromZ, time) {
      if (this.state === 'down') return;
      this.state = 'flee'; this.t = time || 6; this.fx = this.x - fromX; this.fz = this.z - fromZ;
      const d = Math.hypot(this.fx, this.fz) || 1; this.fx /= d; this.fz /= d;
    }
    knock(dx, dz) {
      if (this.state === 'down') return false;
      this.state = 'down'; this.t = 7; this.fall = 0; this.kx = dx; this.kz = dz; return true;
    }
    update(dt) {
      const Wd = KB.world; let moving = 0;
      if (this.state === 'walk') {
        this.s += this.dir * this.speed * dt; const p = this.perim(this.s), dx = p.x - this.x, dz = p.z - this.z;
        if (dx * dx + dz * dz > 1e-6) this.h = Math.atan2(dx, dz);
        this.x = p.x; this.z = p.z; moving = 0.6;
      } else if (this.state === 'flee') {
        this.t -= dt; const sp = 5.2; this.x += this.fx * sp * dt; this.z += this.fz * sp * dt; this.h = Math.atan2(this.fx, this.fz); moving = 1;
        const r = Wd.resolveCircle(this, 0.35); if (r.hit) { const a = Math.atan2(this.fx, this.fz) + (Math.random() < 0.5 ? 1.2 : -1.2); this.fx = Math.sin(a); this.fz = Math.cos(a); }
        if (this.t <= 0) { this.bx = clamp(Math.floor((this.x - Wd.O) / Wd.P), 0, Wd.N - 1); this.bz = clamp(Math.floor((this.z - Wd.O) / Wd.P), 0, Wd.N - 1); this.state = 'return'; }
      } else if (this.state === 'return') {
        const s = this.nearestS(), p = this.perim(s), dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz);
        if (d < 0.3) { this.s = s; this.state = 'walk'; } else { this.x += dx / d * 2 * dt; this.z += dz / d * 2 * dt; this.h = Math.atan2(dx, dz); moving = 0.7; Wd.resolveCircle(this, 0.35); }
      } else if (this.state === 'down') {
        this.t -= dt; this.fall = Math.min(1, this.fall + dt * 4);
        if (this.fall < 1) { this.x += this.kx * dt * 3; this.z += this.kz * dt * 3; Wd.resolveCircle(this, 0.35); }
      }
      this.phase += dt * (moving > 0.8 ? 11 : 7);
      this.y = Wd.groundY(this.x, this.z);
      const r = this.c.root; r.position.set(this.x, this.y, this.z); r.rotation.y = this.h;
      this.c.body.rotation.x = this.state === 'down' ? -this.fall * Math.PI / 2 : 0;
      this.c.body.position.z = this.state === 'down' ? -this.fall * 0.25 : 0;
      if (this.state !== 'down') animChar(this.c, this.phase, moving, false); else animChar(this.c, 0, 0, false);
    }
    remove() { this.scene.remove(this.c.root); }
  }

  KB.ent = { makeChar, animChar, makeCar, Vehicle, SPECS, collideVehicles, steerTo, updateTraffic, laneTarget, chooseNext, Ped, wrapA, clamp, pick, mat };
})();
