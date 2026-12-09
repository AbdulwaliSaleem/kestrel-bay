// Kestrel Bay - particle effects: tyre smoke, exhaust flames, fire, sparks and explosions
window.KB = window.KB || {};
(function () {
  'use strict';
  const VS = 'attribute float aSize; attribute float aAlpha; attribute vec3 aColor; attribute float aSeed; uniform float uScale; varying float vA; varying vec3 vC; varying float vS;' +
    'void main(){ vA = aAlpha; vC = aColor; vS = aSeed; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / max(0.2, -mv.z); gl_Position = projectionMatrix * mv; }';
  // soft round sprite with a little lumpy variation so smoke reads as puffs, not balls
  const FS = 'varying float vA; varying vec3 vC; varying float vS; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard;' +
    'float n = 0.7 + 0.3 * sin(c.x * 10.0 + vS) * sin(c.y * 9.0 + vS * 1.7 + 1.3);' +
    'gl_FragColor = vec4(vC * (0.82 + 0.3 * n), vA * smoothstep(0.5, 0.08, d) * n); }';
  const rand = (a, b) => a + Math.random() * (b - a);
  let smokeP, fireP, flash, flashT = 0;

  function pool(scene, n, additive) {
    const geo = new THREE.BufferGeometry();
    const P = { n, next: 0, pos: new Float32Array(n * 3), col: new Float32Array(n * 3), size: new Float32Array(n), alpha: new Float32Array(n),
      vel: new Float32Array(n * 3), life: new Float32Array(n), max: new Float32Array(n), s0: new Float32Array(n), grow: new Float32Array(n), a0: new Float32Array(n), up: new Float32Array(n), drag: new Float32Array(n) };
    geo.setAttribute('position', new THREE.BufferAttribute(P.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(P.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(P.size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(P.alpha, 1));
    const seed = new Float32Array(n); for (let i = 0; i < n; i++) seed[i] = Math.random() * 6.283;
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    P.mat = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 500 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    P.geo = geo; P.pts = new THREE.Points(geo, P.mat); P.pts.frustumCulled = false; P.pts.renderOrder = additive ? 3 : 2; scene.add(P.pts);
    return P;
  }
  function emit(P, x, y, z, vx, vy, vz, life, s0, grow, r, g, b, a0, up, drag) {
    const i = P.next; P.next = (i + 1) % P.n; const k = i * 3;
    P.pos[k] = x; P.pos[k + 1] = y; P.pos[k + 2] = z; P.vel[k] = vx; P.vel[k + 1] = vy; P.vel[k + 2] = vz;
    P.col[k] = r; P.col[k + 1] = g; P.col[k + 2] = b; P.life[i] = P.max[i] = life; P.s0[i] = s0; P.grow[i] = grow; P.a0[i] = a0; P.up[i] = up; P.drag[i] = drag == null ? 1.2 : drag;
    P.size[i] = s0; P.alpha[i] = a0;
  }
  function step(P, dt) {
    let live = false;
    for (let i = 0; i < P.n; i++) {
      if (P.life[i] <= 0) { if (P.alpha[i] !== 0) { P.alpha[i] = 0; P.size[i] = 0; live = true; } continue; }
      live = true; P.life[i] -= dt;
      const k = i * 3, t = 1 - Math.max(0, P.life[i]) / P.max[i], dr = Math.max(0, 1 - P.drag[i] * dt);
      P.vel[k] *= dr; P.vel[k + 1] = P.vel[k + 1] * dr + P.up[i] * dt; P.vel[k + 2] *= dr;
      P.pos[k] += P.vel[k] * dt; P.pos[k + 1] += P.vel[k + 1] * dt; P.pos[k + 2] += P.vel[k + 2] * dt;
      P.size[i] = P.s0[i] + P.grow[i] * t; P.alpha[i] = P.a0[i] * (1 - t) * (t < 0.08 ? t / 0.08 : 1);
    }
    if (live) { P.geo.attributes.position.needsUpdate = true; P.geo.attributes.aColor.needsUpdate = true; P.geo.attributes.aSize.needsUpdate = true; P.geo.attributes.aAlpha.needsUpdate = true; }
  }

  KB.fx = {
    init(scene) {
      smokeP = pool(scene, 700, false); fireP = pool(scene, 500, true);
      flash = new THREE.PointLight(0xffa040, 0, 40, 2); scene.add(flash); // created up front so shaders never recompile mid-game
    },
    tire(x, y, z) { emit(smokeP, x, y + 0.3, z, rand(-0.6, 0.6), rand(0.3, 0.9), rand(-0.6, 0.6), rand(0.7, 1.1), 0.7, 2.4, 0.85, 0.85, 0.85, 0.32, 0.4); },
    dust(x, y, z) { for (let i = 0; i < 14; i++) emit(smokeP, x + rand(-1.5, 1.5), y + 0.2, z + rand(-1.5, 1.5), rand(-3, 3), rand(0.5, 2), rand(-3, 3), rand(0.6, 1.1), 0.8, 2.2, 0.9, 0.8, 0.6, 0.45, 0, 2.5); },
    smoke(x, y, z, dark) { const c = dark ? 0.12 : 0.55; emit(smokeP, x + rand(-0.3, 0.3), y, z + rand(-0.3, 0.3), rand(-0.4, 0.4), rand(1.2, 2.2), rand(-0.4, 0.4), rand(1.6, 2.4), 0.8, 3.2, c, c, c, dark ? 0.55 : 0.4, 0.5); },
    fire(x, y, z, s) { s = s || 1; emit(fireP, x + rand(-0.5, 0.5) * s, y, z + rand(-0.5, 0.5) * s, rand(-0.5, 0.5), rand(1.5, 3.5) * s, rand(-0.5, 0.5), rand(0.35, 0.65), 1.4 * s, -0.8 * s, 1, rand(0.35, 0.6), 0.1, 0.85, 1); },
    flame(x, y, z, vx, vz) { emit(fireP, x, y, z, vx + rand(-0.5, 0.5), rand(-0.2, 0.3), vz + rand(-0.5, 0.5), rand(0.08, 0.16), 0.55, -0.3, 0.45, 0.7, 1, 0.95, 0, 0); },
    sparks(x, y, z, n) { for (let i = 0; i < (n || 8); i++) emit(fireP, x, y, z, rand(-5, 5), rand(1, 6), rand(-5, 5), rand(0.25, 0.5), 0.22, -0.1, 1, 0.85, 0.4, 1, -14, 0.5); },
    muzzle(x, y, z) { for (let i = 0; i < 3; i++) emit(fireP, x, y, z, rand(-1, 1), rand(-1, 1), rand(-1, 1), 0.06, 0.5, -0.2, 1, 0.85, 0.4, 1, 0, 0); },
    explosion(x, y, z, big) {
      const s = big ? 1.4 : 1;
      for (let i = 0; i < 46; i++) { const a = rand(0, 6.283), e = rand(-0.2, 1.2), v = rand(4, 11) * s; emit(fireP, x, y + 0.6, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, rand(0.5, 0.9), 2.6 * s, 2.5 * s, 1, rand(0.4, 0.75), 0.12, 1, 1, 3.2); }
      for (let i = 0; i < 28; i++) { const g = rand(0.07, 0.22); emit(smokeP, x + rand(-2.5, 2.5), y + rand(0.5, 3), z + rand(-2.5, 2.5), rand(-3, 3), rand(1.5, 7.5), rand(-3, 3), rand(2, 4), rand(1.4, 2.8) * s, rand(3.5, 6.5) * s, g, g * 0.94, g * 0.88, 0.5, 0.6, 1.1); }
      KB.fx.sparks(x, y + 1, z, 26);
      flash.position.set(x, y + 3, z); flash.intensity = 4; flashT = 0.6;
    },
    update(dt, camera, renderer) {
      if (!smokeP) return;
      const h = renderer.getDrawingBufferSize(new THREE.Vector2()).y, sc = h / (2 * Math.tan(camera.fov * Math.PI / 360));
      smokeP.mat.uniforms.uScale.value = sc; fireP.mat.uniforms.uScale.value = sc;
      step(smokeP, dt); step(fireP, dt);
      if (flashT > 0) { flashT -= dt; flash.intensity = Math.max(0, flashT / 0.6) * 4; }
    }
  };
})();
