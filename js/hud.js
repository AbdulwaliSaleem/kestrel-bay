// Kestrel Bay - HUD, minimap and input (keyboard, mouse, touch)
window.KB = window.KB || {};
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = {
    cash: $('cash'), stars: $('stars'), weap: $('weap'), hp: $('hp'), mission: $('mission'), mtitle: $('mtitle'), mtext: $('mtext'), mtime: $('mtime'),
    tip: $('tip'), big: $('big'), feed: $('feed'), radio: $('radio'), zone: $('zone'), speed: $('speed'), spv: $('spv'), cross: $('cross'), map: $('minimap'),
    nitro: $('nitro'), nitrobar: $('nitrobar'), mapscreen: $('mapscreen'), bigmap: $('bigmap')
  };
  let shownCash = 0, tipT = 0, bigT = 0, radioT = 0, zoneT = 0, lastStars = '', lastWeap = '';
  const mctx = el.map.getContext('2d');

  const H = {
    cash(n, dt) {
      shownCash += (n - shownCash) * Math.min(1, dt * 6); if (Math.abs(n - shownCash) < 1) shownCash = n;
      el.cash.textContent = '$' + Math.round(shownCash).toLocaleString('en-US');
    },
    stars(level, flash) {
      const key = level + (flash ? 'f' : '');
      if (key === lastStars) return; lastStars = key;
      let s = ''; for (let i = 0; i < 5; i++) s += i < level ? '<b>★</b>' : '★';
      el.stars.innerHTML = s; el.stars.classList.toggle('flash', !!flash && level > 0);
    },
    health(p) { el.hp.style.width = Math.max(0, Math.min(100, p)) + '%'; el.hp.style.background = p < 30 ? '#ff5a5f' : ''; },
    weapon(t) { if (t !== lastWeap) { lastWeap = t; el.weap.textContent = t; } },
    mission(title, text, time) {
      if (!title) { el.mission.style.display = 'none'; return; }
      el.mission.style.display = 'block'; el.mtitle.textContent = title; el.mtext.textContent = text;
      el.mtime.textContent = time == null ? '' : Math.max(0, Math.ceil(time)) + 's';
      el.mtime.style.color = time != null && time < 10 ? '#ff5a5f' : '#fff';
    },
    tip(t, secs) { el.tip.textContent = t; el.tip.style.display = 'block'; tipT = secs || 4; },
    big(t, sub, secs, color) {
      el.big.innerHTML = ''; el.big.appendChild(document.createTextNode(t));
      if (sub) { const s = document.createElement('small'); s.textContent = sub; el.big.appendChild(s); }
      el.big.style.color = color || '#ffd27a'; el.big.style.opacity = 1; bigT = secs || 3;
    },
    feed(t) {
      const d = document.createElement('div'); d.textContent = t; el.feed.appendChild(d);
      setTimeout(() => d.remove(), 4200); while (el.feed.children.length > 4) el.feed.firstChild.remove();
    },
    radio(name) { el.radio.textContent = name; el.radio.style.opacity = 1; radioT = 3; },
    zone(name) { el.zone.textContent = name; el.zone.style.opacity = 1; zoneT = 3; },
    speed(kmh) { if (kmh == null) { el.speed.style.display = 'none'; return; } el.speed.style.display = 'block'; el.spv.textContent = Math.round(kmh); },
    cross(on) { el.cross.style.display = on ? 'block' : 'none'; },
    nitro(v) { if (v == null) { el.nitrobar.style.display = 'none'; return; } el.nitrobar.style.display = 'block'; el.nitro.style.width = Math.round(v * 100) + '%'; },
    // full-screen city map; returns the world point under a click
    bigMap(st) {
      const Wd = KB.world, cv = el.bigmap, S = cv.width, c = cv.getContext('2d'), span = Wd.MAPMAX - Wd.MAPMIN, k = S / span;
      const P = (x, z) => [(x - Wd.MAPMIN) * k, (z - Wd.MAPMIN) * k];
      c.clearRect(0, 0, S, S); c.drawImage(Wd.mapCanvas, 0, 0, S, S);
      if (st.route && st.route.length > 1) { c.beginPath(); st.route.forEach((p, i) => { const [a, b] = P(p.x, p.z); if (i) c.lineTo(a, b); else c.moveTo(a, b); }); c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 10; c.stroke(); c.strokeStyle = st.routeColor || '#ffd27a'; c.lineWidth = 5; c.stroke(); }
      for (const b of st.blips) {
        const [a, bb] = P(b.x, b.z), s = Math.max(5, b.size * 0.9); c.fillStyle = b.color; c.strokeStyle = '#000'; c.lineWidth = 2.5; c.beginPath();
        if (b.shape === 'sq') c.rect(a - s, bb - s, s * 2, s * 2); else c.arc(a, bb, s, 0, Math.PI * 2);
        c.stroke(); c.fill();
        if (b.label) { c.fillStyle = '#000'; c.font = 'bold 13px Rubik,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.label, a, bb + 1); }
      }
      if (st.waypoint) { const [a, b] = P(st.waypoint.x, st.waypoint.z); c.fillStyle = '#c08bff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.moveTo(a, b); c.lineTo(a - 9, b - 22); c.lineTo(a + 9, b - 22); c.closePath(); c.stroke(); c.fill(); }
      const [px, pz] = P(st.x, st.z); c.save(); c.translate(px, pz); c.rotate(Math.atan2(Math.cos(st.heading), Math.sin(st.heading)) + Math.PI / 2);
      c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.stroke(); c.fill(); c.restore();
    },
    mapPoint(ev) {
      const Wd = KB.world, cv = el.bigmap, r = cv.getBoundingClientRect(), span = Wd.MAPMAX - Wd.MAPMIN;
      return { x: Wd.MAPMIN + (ev.clientX - r.left) / r.width * span, z: Wd.MAPMIN + (ev.clientY - r.top) / r.height * span };
    },
    showMap(on) { el.mapscreen.style.display = on ? 'flex' : 'none'; },
    tick(dt) {
      if (tipT > 0 && (tipT -= dt) <= 0) el.tip.style.display = 'none';
      if (bigT > 0 && (bigT -= dt) <= 0) el.big.style.opacity = 0;
      if (radioT > 0 && (radioT -= dt) <= 0) el.radio.style.opacity = 0;
      if (zoneT > 0 && (zoneT -= dt) <= 0) el.zone.style.opacity = 0;
    },
    // minimap: rotates so the camera's forward direction points up
    map(st) {
      const Wd = KB.world, S = el.map.width, r = S / 2, mpp = Wd.MAPPX / (Wd.MAPMAX - Wd.MAPMIN);
      const radiusM = st.inCar ? 190 : 120, k = r / radiusM;
      const phi = -Math.PI / 2 - Math.atan2(Math.cos(st.yaw), Math.sin(st.yaw));
      const c = mctx; c.save(); c.clearRect(0, 0, S, S);
      c.beginPath(); c.arc(r, r, r - 2, 0, Math.PI * 2); c.clip();
      c.fillStyle = '#2a79a8'; c.fillRect(0, 0, S, S);
      c.translate(r, r); c.rotate(phi); c.scale(k / mpp, k / mpp);
      c.translate(-(st.x - Wd.MAPMIN) * mpp, -(st.z - Wd.MAPMIN) * mpp);
      c.drawImage(Wd.mapCanvas, 0, 0);
      c.restore();
      const cs = Math.cos(phi), sn = Math.sin(phi);
      c.save(); c.beginPath(); c.arc(r, r, r - 2, 0, Math.PI * 2); c.clip();
      if (st.route && st.route.length > 1) { // GPS line
        c.beginPath();
        st.route.forEach((p, i) => { const dx = (p.x - st.x) * k, dz = (p.z - st.z) * k, sx = r + dx * cs - dz * sn, sy = r + dx * sn + dz * cs; if (i) c.lineTo(sx, sy); else c.moveTo(sx, sy); });
        c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 13; c.stroke(); c.strokeStyle = st.routeColor || '#ffd27a'; c.lineWidth = 7; c.stroke();
      }
      for (const b of st.blips) {
        let dx = (b.x - st.x) * k, dz = (b.z - st.z) * k, sx = dx * cs - dz * sn, sy = dx * sn + dz * cs;
        const d = Math.hypot(sx, sy), lim = r - 16;
        if (d > lim) { if (!b.edge) continue; sx *= lim / d; sy *= lim / d; }
        c.fillStyle = b.color; c.strokeStyle = '#000'; c.lineWidth = 3;
        c.beginPath();
        if (b.shape === 'sq') c.rect(r + sx - b.size, r + sy - b.size, b.size * 2, b.size * 2);
        else c.arc(r + sx, r + sy, b.size, 0, Math.PI * 2);
        c.stroke(); c.fill();
        if (b.label) { c.fillStyle = '#000'; c.font = 'bold 18px Rubik,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.label, r + sx, r + sy + 1); }
      }
      // player arrow
      const fx = Math.sin(st.heading), fz = Math.cos(st.heading), ax = fx * cs - fz * sn, ay = fx * sn + fz * cs, ang = Math.atan2(ay, ax);
      c.translate(r, r); c.rotate(ang + Math.PI / 2);
      c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, -16); c.lineTo(11, 12); c.lineTo(0, 6); c.lineTo(-11, 12); c.closePath(); c.stroke(); c.fill();
      c.restore();
    }
  };
  KB.hud = H;

  // ---------- input ----------
  const keys = new Set(), edges = new Set();
  const I = { lookDX: 0, lookDY: 0, mouseDown: false, locked: false, touchMove: { x: 0, y: 0 }, touchFire: false, touchJump: false, lastLook: 0 };
  const EDGE_KEYS = ['KeyF', 'KeyE', 'KeyQ', 'KeyR', 'KeyP', 'Escape', 'KeyM'];
  window.addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code) && EDGE_KEYS.includes(e.code)) edges.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); I.mouseDown = false; });
  const canvas = $('game');
  canvas.addEventListener('mousedown', e => {
    if (e.button === 0) I.mouseDown = true;
    if (!I.locked && KB.G && KB.G.state === 'play') { try { const p = canvas.requestPointerLock && canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* sandbox may refuse */ } }
  });
  window.addEventListener('mouseup', e => { if (e.button === 0) I.mouseDown = false; });
  window.addEventListener('mousemove', e => {
    if (I.locked || e.buttons) { I.lookDX += e.movementX || 0; I.lookDY += e.movementY || 0; I.lastLook = performance.now(); }
  });
  document.addEventListener('pointerlockchange', () => { I.locked = document.pointerLockElement === canvas; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // touch: joystick, look-drag and buttons
  const stick = $('stick'), knob = $('knob');
  let stickId = null, lookId = null, lx = 0, ly = 0;
  function stickPos(t) {
    const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2); const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; }
    I.touchMove.x = dx; I.touchMove.y = -dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`;
  }
  stick.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; stickId = t.identifier; stickPos(t); }, { passive: false });
  canvas.addEventListener('touchstart', e => { const t = e.changedTouches[0]; if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; } }, { passive: true });
  window.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) stickPos(t);
      else if (t.identifier === lookId) { I.lookDX += (t.clientX - lx) * 1.6; I.lookDY += (t.clientY - ly) * 1.6; lx = t.clientX; ly = t.clientY; I.lastLook = performance.now(); }
    }
  }, { passive: true });
  window.addEventListener('touchend', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) { stickId = null; I.touchMove.x = I.touchMove.y = 0; knob.style.transform = ''; }
      if (t.identifier === lookId) lookId = null;
    }
  });
  const hold = (id, prop) => { const b = $(id); b.addEventListener('touchstart', e => { e.preventDefault(); I[prop] = true; b.classList.add('on'); }, { passive: false }); b.addEventListener('touchend', () => { I[prop] = false; b.classList.remove('on'); }); };
  hold('tFire', 'touchFire'); hold('tJump', 'touchJump');
  $('tCar').addEventListener('touchstart', e => { e.preventDefault(); edges.add('KeyF'); }, { passive: false });
  $('tRadio').addEventListener('touchstart', e => { e.preventDefault(); edges.add('KeyR'); }, { passive: false });
  el.map.addEventListener('click', () => { I.mapClick = true; });

  I.state = function () {
    const k = c => keys.has(c);
    let mx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0) + I.touchMove.x;
    let my = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0) + I.touchMove.y;
    mx = Math.max(-1, Math.min(1, mx)); my = Math.max(-1, Math.min(1, my));
    const out = {
      mx, my, sprint: k('ShiftLeft') || k('ShiftRight') || Math.hypot(I.touchMove.x, I.touchMove.y) > 0.95,
      jump: k('Space') || I.touchJump, fire: I.mouseDown || I.touchFire || k('KeyK'), horn: k('KeyH'),
      enter: edges.has('KeyF') || edges.has('KeyE'), weapon: edges.has('KeyQ'), radio: edges.has('KeyR'),
      pause: edges.has('KeyP') || edges.has('Escape'), lookDX: I.lookDX, lookDY: I.lookDY, lastLook: I.lastLook,
      map: edges.has('KeyM') || I.mapClick, nitro: k('KeyN')
    };
    edges.clear(); I.lookDX = 0; I.lookDY = 0; I.mapClick = false;
    return out;
  };
  I.reset = function () { keys.clear(); edges.clear(); I.mouseDown = false; I.lookDX = I.lookDY = 0; };
  I.unlock = function () { try { if (document.exitPointerLock && I.locked) document.exitPointerLock(); } catch (e) { /* ignore */ } };
  KB.input = I;
})();
