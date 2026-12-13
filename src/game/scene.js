import * as THREE from 'three';
import { validateAndPlaceProp } from './navgrid.js';

function createCobblestoneTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#afa28f';
  ctx.fillRect(0, 0, size, size);

  const stoneColors = ['#e6dbc9', '#ddd0bc', '#d2c3ad', '#ebe2d3', '#c8b8a0'];
  const rows = 12;
  const cols = 10;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 2.5;
      const y = r * rowH + 2.5;
      const w = colW - 5;
      const h = rowH - 5;
      const color = stoneColors[(r * 7 + c * 3 + 20) % stoneColors.length];

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 7);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 250, 240, 0.25)';
      ctx.fillRect(x + 4, y + 3, w - 8, 4);

      ctx.fillStyle = 'rgba(110, 95, 78, 0.16)';
      ctx.fillRect(x + 4, y + h - 5, w - 8, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function createFacadeTexture(wallHex, shutterHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillRect(0, 126, 256, 10);
  ctx.fillStyle = 'rgba(90,70,50,0.14)';
  ctx.fillRect(0, 232, 256, 24);

  for (const wx of [44, 152]) {
    ctx.fillStyle = shutterHex;
    ctx.fillRect(wx - 16, 38, 14, 58);
    ctx.fillRect(wx + 62, 38, 14, 58);

    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(wx, 34, 60, 64);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(wx + 5, 40, 23, 24);
    ctx.fillRect(wx + 32, 40, 23, 24);
    ctx.fillRect(wx + 5, 68, 23, 24);
    ctx.fillRect(wx + 32, 68, 23, 24);

    ctx.fillStyle = '#92400e';
    ctx.fillRect(wx - 2, 96, 64, 10);
    const blossoms = ['#f472b6', '#facc15', '#fb923c', '#f472b6'];
    blossoms.forEach((col, i) => {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(wx + 10 + i * 14, 94, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(wx + 10 + i * 14, 92, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.fillStyle = '#5c3a21';
  ctx.fillRect(28, 152, 54, 104);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(36, 162, 38, 44);
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(73, 206, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(102, 154, 122, 74);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(108, 160, 110, 62);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(114, 164, 14, 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAwningTexture(stripeColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const stripes = 8;
  const sw = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeColor : '#fffdf7';
    ctx.fillRect(i * sw, 0, sw, canvas.height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRingPool(scene, count) {
  const pool = [];
  const geo = new THREE.RingGeometry(0.76, 1.0, 32);
  geo.rotateX(-Math.PI / 2);

  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    pool.push({
      active: false,
      mesh,
      age: 0,
      duration: 0.6,
      maxRadius: 6,
    });
  }
  return pool;
}

function createBlobPool(scene, count, geometry) {
  const pool = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      metalness: 0.05,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.visible = false;
    scene.add(mesh);
    pool.push({
      active: false,
      kind: 'generic',
      mesh,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      age: 0,
      duration: 1,
      gravity: 0,
      startScale: 1,
      endScale: 1,
    });
  }
  return pool;
}

/**
 * Reusable particle pool for feathers, stink clouds, shockwaves, confetti,
 * water drops, paper flurries, sweat drops, and golden dust motes.
 */
export function createParticlePool(scene) {
  const puffGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const chipGeo = new THREE.BoxGeometry(0.14, 0.06, 0.22);
  const featherGeo = new THREE.PlaneGeometry(0.24, 0.1, 2, 1);
  const fPos = featherGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    fPos.setZ(i, Math.abs(x) * 0.18);
  }
  featherGeo.computeVertexNormals();

  const puffs = createBlobPool(scene, 140, puffGeo);
  const chips = createBlobPool(scene, 130, chipGeo);
  const feathers = createBlobPool(scene, 72, featherGeo);
  for (let i = 0; i < feathers.length; i++) {
    feathers[i].mesh.material.side = THREE.DoubleSide;
  }
  const rings = createRingPool(scene, 24);

  function acquire(pool) {
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) return pool[i];
    }
    return pool[0];
  }

  function spawnFeathers(pos, count = 3, moveDir = null) {
    const baseVx = moveDir ? -moveDir.x * 1.6 : 0;
    const baseVz = moveDir ? -moveDir.z * 1.6 : 0;
    for (let i = 0; i < count; i++) {
      const p = acquire(feathers);
      p.active = true;
      p.kind = 'feather';
      p.age = 0;
      p.duration = 1.45 + Math.random() * 0.65;
      p.gravity = -1.7;
      p.startScale = 0.95 + Math.random() * 0.35;
      p.endScale = 0.65;
      p.vx = baseVx + (Math.random() - 0.5) * 2.4;
      p.vy = 1.1 + Math.random() * 1.5;
      p.vz = baseVz + (Math.random() - 0.5) * 2.4;
      p.rx = (Math.random() - 0.5) * 3.5;
      p.ry = (Math.random() - 0.5) * 4.5;
      p.rz = (Math.random() - 0.5) * 3.5;
      p.mesh.material.color.setHex(i % 2 === 0 ? 0xffffff : 0xe2e8f0);
      p.mesh.material.emissive.setHex(0x334155);
      p.mesh.material.emissiveIntensity = 0.15;
      p.mesh.material.opacity = 0.95;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.35,
        pos.y + 0.35 + Math.random() * 0.3,
        pos.z + (Math.random() - 0.5) * 0.35
      );
      p.mesh.scale.setScalar(p.startScale);
      p.mesh.visible = true;
    }
  }

  function spawnPaperFlurry(pos, count = 14) {
    for (let i = 0; i < count; i++) {
      const p = acquire(chips);
      p.active = true;
      p.kind = 'paper';
      p.age = 0;
      p.duration = 1.1 + Math.random() * 0.6;
      p.gravity = -3.2;
      p.startScale = 1.25;
      p.endScale = 0.95;
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.8;
      p.vx = Math.cos(a) * spd;
      p.vy = 2.6 + Math.random() * 2.4;
      p.vz = Math.sin(a) * spd;
      p.rx = (Math.random() - 0.5) * 10;
      p.ry = (Math.random() - 0.5) * 10;
      p.rz = (Math.random() - 0.5) * 10;
      p.mesh.material.color.setHex(i % 3 === 0 ? 0xfef3c7 : 0xffffff);
      p.mesh.material.emissive.setHex(0x111111);
      p.mesh.material.opacity = 0.96;
      p.mesh.position.set(pos.x, pos.y + 0.5, pos.z);
      p.mesh.scale.setScalar(p.startScale);
      p.mesh.visible = true;
    }
  }

  function spawnSweatDrops(pos, count = 3) {
    for (let i = 0; i < count; i++) {
      const p = acquire(puffs);
      p.active = true;
      p.kind = 'spark';
      p.age = 0;
      p.duration = 0.42;
      p.gravity = -9.5;
      p.startScale = 0.36;
      p.endScale = 0.08;
      const a = Math.random() * Math.PI * 2;
      p.vx = Math.cos(a) * 1.9;
      p.vy = 2.4 + Math.random() * 1.4;
      p.vz = Math.sin(a) * 1.9;
      p.rx = 3;
      p.ry = 3;
      p.rz = 3;
      p.mesh.material.color.setHex(0x7dd3fc);
      p.mesh.material.emissive.setHex(0x38bdf8);
      p.mesh.material.emissiveIntensity = 0.4;
      p.mesh.material.opacity = 0.9;
      p.mesh.position.set(pos.x, pos.y + 1.65, pos.z);
      p.mesh.scale.setScalar(p.startScale);
      p.mesh.visible = true;
    }
  }

  function spawnAmbientMote() {
    const p = acquire(chips);
    p.active = true;
    p.kind = 'mote';
    p.age = 0;
    p.duration = 3.2 + Math.random() * 1.6;
    p.gravity = 0;
    p.startScale = 0.42;
    p.endScale = 0.32;
    p.vx = 0.35 + (Math.random() - 0.5) * 0.4;
    p.vy = 0.16 + Math.random() * 0.18;
    p.vz = (Math.random() - 0.5) * 0.45;
    p.rx = 1.8;
    p.ry = 1.8;
    p.rz = 1.8;
    const cols = [0xfef08a, 0xfbcfe8, 0xffffff];
    p.mesh.material.color.setHex(cols[Math.floor(Math.random() * cols.length)]);
    p.mesh.material.emissive.setHex(0xfef08a);
    p.mesh.material.emissiveIntensity = 0.35;
    p.mesh.material.opacity = 0.65;
    p.mesh.position.set((Math.random() - 0.5) * 44, 0.8 + Math.random() * 5.2, (Math.random() - 0.5) * 44);
    p.mesh.scale.setScalar(p.startScale);
    p.mesh.visible = true;
  }

  function spawnExhaustSmoke(pos, count = 2) {
    for (let i = 0; i < count; i++) {
      const p = acquire(puffs);
      p.active = true;
      p.kind = 'stink';
      p.age = 0;
      p.duration = 0.75 + Math.random() * 0.35;
      p.gravity = 0.9;
      p.startScale = 0.45 + Math.random() * 0.25;
      p.endScale = 1.65 + Math.random() * 0.5;
      p.vx = (Math.random() - 0.5) * 1.1;
      p.vy = 0.8 + Math.random() * 0.7;
      p.vz = -1.6 - Math.random() * 1.1;
      p.rx = (Math.random() - 0.5) * 2.5;
      p.ry = (Math.random() - 0.5) * 2.5;
      p.rz = 0;
      p.mesh.material.color.setHex(i % 2 === 0 ? 0xcbd5e1 : 0x94a3b8);
      p.mesh.material.emissive.setHex(0x475569);
      p.mesh.material.emissiveIntensity = 0.15;
      p.mesh.material.opacity = 0.78;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.35,
        pos.y + 0.25,
        pos.z + (Math.random() - 0.5) * 0.25
      );
      p.mesh.scale.setScalar(p.startScale);
      p.mesh.visible = true;
    }
  }

  function spawnStinkCloud(pos) {
    const p = acquire(puffs);
    p.active = true;
    p.kind = 'stink';
    p.age = 0;
    p.duration = 1.4 + Math.random() * 0.6;
    p.gravity = 0.45;
    p.startScale = 0.55 + Math.random() * 0.4;
    p.endScale = 1.9 + Math.random() * 0.6;
    p.vx = (Math.random() - 0.5) * 0.85;
    p.vy = 0.95 + Math.random() * 0.7;
    p.vz = (Math.random() - 0.5) * 0.85;
    p.rx = (Math.random() - 0.5) * 2;
    p.ry = (Math.random() - 0.5) * 2;
    p.rz = 0;
    p.mesh.material.color.setHex(Math.random() > 0.4 ? 0x84cc16 : 0x65a30d);
    p.mesh.material.emissive.setHex(0x365314);
    p.mesh.material.opacity = 0.68;
    p.mesh.position.set(
      pos.x + (Math.random() - 0.5) * 1.4,
      pos.y + 0.35,
      pos.z + (Math.random() - 0.5) * 1.4
    );
    p.mesh.scale.setScalar(p.startScale);
    p.mesh.visible = true;
  }

  function spawnExhaustSmoke(pos, count = 2) {
    for (let i = 0; i < count; i++) {
      const p = acquire(puffs);
      p.active = true;
      p.kind = 'stink';
      p.age = 0;
      p.duration = 0.75 + Math.random() * 0.35;
      p.gravity = 0.9;
      p.startScale = 0.45 + Math.random() * 0.25;
      p.endScale = 1.65 + Math.random() * 0.5;
      p.vx = (Math.random() - 0.5) * 1.1;
      p.vy = 0.8 + Math.random() * 0.7;
      p.vz = -1.6 - Math.random() * 1.1;
      p.rx = (Math.random() - 0.5) * 2.5;
      p.ry = (Math.random() - 0.5) * 2.5;
      p.rz = 0;
      p.mesh.material.color.setHex(i % 2 === 0 ? 0xcbd5e1 : 0x94a3b8);
      p.mesh.material.emissive.setHex(0x475569);
      p.mesh.material.emissiveIntensity = 0.15;
      p.mesh.material.opacity = 0.78;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.35,
        pos.y + 0.25,
        pos.z + (Math.random() - 0.5) * 0.25
      );
      p.mesh.scale.setScalar(p.startScale);
      p.mesh.visible = true;
    }
  }

  function spawnWaterSplash(pos, angle) {
    const p = acquire(puffs);
    p.active = true;
    p.kind = 'water';
    p.age = 0;
    p.duration = 0.55;
    p.gravity = -8.2;
    p.startScale = 0.36;
    p.endScale = 0.14;
    const speed = 1.2 + Math.random() * 0.5;
    p.vx = Math.cos(angle) * speed;
    p.vy = 1.6 + Math.random() * 0.6;
    p.vz = Math.sin(angle) * speed;
    p.rx = 2;
    p.ry = 2;
    p.rz = 2;
    p.mesh.material.color.setHex(0xe0f7ff);
    p.mesh.material.emissive.setHex(0x38bdf8);
    p.mesh.material.emissiveIntensity = 0.3;
    p.mesh.material.opacity = 0.82;
    p.mesh.position.set(pos.x, pos.y, pos.z);
    p.mesh.scale.setScalar(p.startScale);
    p.mesh.visible = true;
  }

  function spawnExhaustSmoke(pos, count = 2) {
    for (let i = 0; i < count; i++) {
      const p = acquire(puffs);
      p.active = true;
      p.kind = 'stink';
      p.age = 0;
      p.duration = 0.75 + Math.random() * 0.35;
      p.gravity = 0.9;
      p.startScale = 0.45 + Math.random() * 0.25;
      p.endScale = 1.65 + Math.random() * 0.5;
      p.vx = (Math.random() - 0.5) * 1.1;
      p.vy = 0.8 + Math.random() * 0.7;
      p.vz = -1.6 - Math.random() * 1.1;
      p.rx = (Math.random() - 0.5) * 2.5;
      p.ry = (Math.random() - 0.5) * 2.5;
      p.rz = 0;
      p.mesh.material.color.setHex(i % 2 === 0 ? 0xcbd5e1 : 0x94a3b8);
      p.mesh.material.emissive.setHex(0x475569);
      p.mesh.material.emissiveIntensity = 0.15;
      p.mesh.material.opacity = 0.78;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.35,
        pos.y + 0.25,
        pos.z + (Math.random() - 0.5) * 0.25
      );
      p.mesh.scale.setScalar(p.startScale);
      p.mesh.visible = true;
    }
  }

  function spawnShockwave(pos, colorHex = 0x38bdf8, maxRadius = 8, duration = 0.55) {
    const r = acquire(rings);
    r.active = true;
    r.age = 0;
    r.duration = duration;
    r.maxRadius = maxRadius;
    r.mesh.material.color.setHex(colorHex);
    r.mesh.material.opacity = 0.88;
    r.mesh.position.set(pos.x, 0.08, pos.z);
    r.mesh.scale.setScalar(0.35);
    r.mesh.visible = true;
  }

  function spawnConfetti(pos, count = 14) {
    const palette = [0xfacc15, 0xfb923c, 0xef4444, 0xc026d3, 0x38bdf8, 0x4ade80];
    for (let i = 0; i < count; i++) {
      const p = acquire(chips);
      p.active = true;
      p.kind = 'confetti';
      p.age = 0;
      p.duration = 0.9 + Math.random() * 0.65;
      p.gravity = -8.5;
      p.startScale = 1.0 + Math.random() * 0.5;
      p.endScale = 0.3;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.8 + Math.random() * 4.5;
      p.vx = Math.cos(angle) * speed;
      p.vy = 3.8 + Math.random() * 3.8;
      p.vz = Math.sin(angle) * speed;
      p.rx = (Math.random() - 0.5) * 14;
      p.ry = (Math.random() - 0.5) * 14;
      p.rz = (Math.random() - 0.5) * 14;
      const col = palette[i % palette.length];
      p.mesh.material.color.setHex(col);
      p.mesh.material.emissive.setHex(col);
      p.mesh.material.emissiveIntensity = 0.25;
      p.mesh.material.opacity = 1;
      p.mesh.position.set(pos.x, pos.y + 1.1, pos.z);
      p.mesh.scale.setScalar(p.startScale);
      p.mesh.visible = true;
    }
  }

  function spawnImpactSparks(pos, colorHex = 0xfef08a) {
    for (let i = 0; i < 8; i++) {
      const p = acquire(puffs);
      p.active = true;
      p.kind = 'spark';
      p.age = 0;
      p.duration = 0.34 + Math.random() * 0.16;
      p.gravity = -9;
      p.startScale = 0.55;
      p.endScale = 0.05;
      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 2.4 + Math.random() * 2.4;
      p.vx = Math.cos(angle) * speed;
      p.vy = 2.2 + Math.random() * 2.0;
      p.vz = Math.sin(angle) * speed;
      p.rx = 4;
      p.ry = 4;
      p.rz = 4;
      p.mesh.material.color.setHex(colorHex);
      p.mesh.material.emissive.setHex(colorHex);
      p.mesh.material.opacity = 0.95;
      p.mesh.position.set(pos.x, pos.y + 0.55, pos.z);
      p.mesh.scale.setScalar(p.startScale);
      p.mesh.visible = true;
    }
  }

  function updateBlobList(pool, dt) {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.duration) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.duration;
      p.vy += p.gravity * dt;
      if (p.kind === 'feather') {
        // Gentle sine-wave lateral flutter drift & soft descent
        p.vy = Math.max(-1.15, p.vy);
        p.vx *= Math.max(0, 1 - 1.8 * dt);
        p.vz *= Math.max(0, 1 - 1.8 * dt);
        const flutter = Math.sin(p.age * 9.5 + i * 1.7) * 0.85;
        p.mesh.position.x += (p.vx + flutter) * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += (p.vz + Math.cos(p.age * 7.5 + i) * 0.45) * dt;
      } else {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
      }
      const floorY = p.kind === 'water' ? 0.72 : 0.06;
      if (p.mesh.position.y < floorY && p.vy < 0) {
        p.mesh.position.y = floorY;
        p.vy *= p.kind === 'water' ? -0.15 : p.kind === 'feather' ? 0 : -0.35;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      p.mesh.rotation.z += p.rz * dt;
      const scale = p.startScale + (p.endScale - p.startScale) * t;
      p.mesh.scale.setScalar(scale);
      const baseOp = p.kind === 'stink' ? 0.65 : p.kind === 'mote' ? 0.6 : 0.92;
      p.mesh.material.opacity = baseOp * (p.kind === 'mote' ? Math.sin(t * Math.PI) : 1 - t);
    }
  }

  let moteAccum = 0;
  function update(dt) {
    moteAccum += dt;
    if (moteAccum >= 0.14) {
      moteAccum = 0;
      spawnAmbientMote();
    }
    updateBlobList(puffs, dt);
    updateBlobList(chips, dt);
    updateBlobList(feathers, dt);
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.duration) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.duration;
      const eased = 1 - Math.pow(1 - t, 2.2);
      const radius = 0.4 + (r.maxRadius - 0.4) * eased;
      r.mesh.scale.setScalar(radius);
      r.mesh.material.opacity = 0.85 * (1 - t);
    }
  }

  function clear() {
    for (const p of puffs) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const p of chips) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const p of feathers) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const r of rings) {
      r.active = false;
      r.mesh.visible = false;
    }
  }

  return {
    spawnFeathers,
    spawnPaperFlurry,
    spawnSweatDrops,
    spawnStinkCloud,
    spawnExhaustSmoke,
    spawnWaterSplash,
    spawnShockwave,
    spawnConfetti,
    spawnImpactSparks,
    update,
    clear,
  };
}

function buildDeciduousTree(x, z, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 2.2, 9), trunkMat);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const foliageSpecs = [
    { x: 0, y: 2.85, z: 0, r: 1.35, color: 0x56b947 },
    { x: -0.75, y: 2.55, z: 0.45, r: 0.98, color: 0x6fd158 },
    { x: 0.78, y: 2.6, z: -0.35, r: 1.0, color: 0x4aa63c },
    { x: 0.15, y: 2.65, z: 0.75, r: 0.9, color: 0x6fd158 },
    { x: -0.1, y: 3.65, z: -0.1, r: 0.96, color: 0x7ae061 },
  ];
  for (const spec of foliageSpecs) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(spec.r, 12, 10),
      new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.85 })
    );
    puff.position.set(spec.x, spec.y, spec.z);
    puff.castShadow = true;
    puff.receiveShadow = true;
    group.add(puff);
  }

  group.scale.setScalar(scale);
  return group;
}

function buildFlowerPlanter(x, z, rotationY, width = 3.3, depth = 1.55) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotationY;

  const curbMat = new THREE.MeshStandardMaterial({ color: 0xded3c1, roughness: 0.82 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x62be52, roughness: 0.92 });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x45a03c, roughness: 0.88 });

  const curb = new THREE.Mesh(new THREE.BoxGeometry(width, 0.36, depth), curbMat);
  curb.position.y = 0.18;
  curb.castShadow = true;
  curb.receiveShadow = true;
  group.add(curb);

  const soilGrass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.35, 0.1, depth - 0.35), grassMat);
  soilGrass.position.y = 0.35;
  soilGrass.receiveShadow = true;
  group.add(soilGrass);

  const bushSpecs = [
    [-width * 0.28, 0.56, -0.12, 0.4],
    [0.0, 0.64, 0.04, 0.5],
    [width * 0.28, 0.55, -0.08, 0.38],
  ];
  for (const [bx, by, bz, br] of bushSpecs) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 8), bushMat);
    bush.position.set(bx, by, bz);
    bush.castShadow = true;
    group.add(bush);
  }

  const flowerColors = [0xf472b6, 0xfacc15, 0xa855f7, 0xfb923c];
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 });
  for (let i = 0; i < 12; i++) {
    const fx = -width * 0.36 + (i % 6) * (width * 0.145) + (Math.random() - 0.5) * 0.12;
    const fz = (i < 6 ? -depth * 0.22 : depth * 0.22) + (Math.random() - 0.5) * 0.12;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 6), stemMat);
    stem.position.set(fx, 0.48, fz);
    group.add(stem);

    const bloom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.095, 0),
      new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.6 })
    );
    bloom.position.set(fx, 0.62, fz);
    group.add(bloom);
  }

  return group;
}

function buildGazebo(cfg) {
  const group = new THREE.Group();
  group.position.set(cfg.x, 0, cfg.z);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe5ddd0, roughness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45c1e, roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xd97746, roughness: 0.75 });

  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(cfg.radius, cfg.radius + 0.2, cfg.floorY, 8),
    stoneMat
  );
  floor.position.y = cfg.floorY * 0.5;
  floor.castShadow = true;
  floor.receiveShadow = true;
  group.add(floor);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, cfg.roofY - cfg.floorY, 8), woodMat);
    post.position.set(
      Math.cos(ang) * (cfg.radius - 0.35),
      cfg.floorY + (cfg.roofY - cfg.floorY) * 0.5,
      Math.sin(ang) * (cfg.radius - 0.35)
    );
    post.castShadow = true;
    group.add(post);
  }

  const roofH = cfg.peakY - cfg.roofY;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(cfg.radius + 0.55, roofH, 8), roofMat);
  roof.position.y = cfg.roofY + roofH * 0.5;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), woodMat);
  finial.position.y = cfg.peakY + 0.08;
  group.add(finial);

  return group;
}

function buildTownhouse({ x, z, rotationY, width, depth, height, wallHex, shutterHex, roofHex, awningHex }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotationY;

  const facadeTex = createFacadeTexture(wallHex, shutterHex);
  const facadeMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.82 });
  const sideWallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.78 });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    [sideWallMat, sideWallMat, roofMat, sideWallMat, facadeMat, facadeMat]
  );
  body.position.y = height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const roofH = 1.65;
  const roofGeo = new THREE.ConeGeometry(Math.max(width, depth) * 0.76, roofH, 4);
  roofGeo.rotateY(Math.PI * 0.25);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.scale.set(width / Math.max(width, depth), 1, depth / Math.max(width, depth));
  roof.position.y = height + roofH * 0.5 - 0.04;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  if (awningHex) {
    const awningTex = createAwningTexture(awningHex);
    const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.7 });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, 0.12, 1.35), awningMat);
    awning.position.set(width * 0.1, 2.75, depth * 0.5 + 0.58);
    awning.rotation.x = 0.34;
    awning.castShadow = true;
    awning.receiveShadow = true;
    group.add(awning);
  }

  return { group, roofPerchY: height + 0.5 };
}

function buildStringFlagGarland(p1, p2) {
  const group = new THREE.Group();
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dz = p2.z - p1.z;
  const dist = Math.hypot(dx, dy, dz);
  const flagColors = [0xef4444, 0xfacc15, 0x38bdf8, 0x4ade80, 0xf472b6, 0xfb923c];
  const flags = [];
  const count = Math.max(8, Math.floor(dist / 1.1));

  const stringMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, dist, 5), stringMat);
  cord.position.set((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5 - 0.18, (p1.z + p2.z) * 0.5);
  cord.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(dx, dy, dz).normalize()
  );
  group.add(cord);

  const flagGeo = new THREE.ConeGeometry(0.18, 0.34, 3);
  flagGeo.rotateX(Math.PI);

  for (let i = 1; i < count; i++) {
    const t = i / count;
    const sag = Math.sin(t * Math.PI) * 0.45;
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ color: flagColors[i % flagColors.length], roughness: 0.65 })
    );
    flag.position.set(
      p1.x + dx * t,
      p1.y + dy * t - sag - 0.18,
      p1.z + dz * t
    );
    group.add(flag);
    flags.push({ mesh: flag, phase: i * 0.55 });
  }

  return { group, flags };
}

function buildCafeTable(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.5 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc27c43, roughness: 0.72 });
  const cupMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.18, 0.72, 8), ironMat);
  ped.position.y = 0.36;
  ped.castShadow = true;
  group.add(ped);

  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.07, 16), woodMat);
  top.position.y = 0.74;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.09, 8), cupMat);
  cup.position.set(0.12, 0.82, 0.08);
  group.add(cup);

  for (const side of [-1, 1]) {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 10), woodMat);
    seat.position.set(side * 0.74, 0.46, 0);
    seat.castShadow = true;
    group.add(seat);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.46, 8), ironMat);
    leg.position.set(side * 0.74, 0.23, 0);
    group.add(leg);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.34), ironMat);
    back.position.set(side * 0.94, 0.65, 0);
    group.add(back);
  }

  return group;
}

function buildLamppost(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.45, 8), ironMat);
  base.position.y = 0.225;
  base.castShadow = true;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 3.5, 8), ironMat);
  pole.position.y = 1.95;
  pole.castShadow = true;
  group.add(pole);

  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde047,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    })
  );
  lantern.position.y = 3.85;
  group.add(lantern);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.25, 8), ironMat);
  cap.position.y = 4.16;
  group.add(cap);

  return group;
}

function disposeObject3D(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        materials.add(m);
        for (const key of ['map', 'emissiveMap', 'alphaMap', 'roughnessMap']) {
          if (m[key]) textures.add(m[key]);
        }
      }
    }
  });

  for (const t of textures) t.dispose();
  for (const m of materials) m.dispose();
  for (const g of geometries) g.dispose();
}

function createMarbleTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f5efe6';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  const tones = ['#faf6f0', '#f3eadf', '#eee3d5', '#f7f1e8'];
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      ctx.fillStyle = tones[(r * 3 + c) % tones.length];
      ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
      ctx.strokeStyle = 'rgba(212, 175, 118, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c * step + 12, r * step + 18);
      ctx.quadraticCurveTo(c * step + step * 0.5, r * step + step * 0.45, c * step + step - 14, r * step + step - 20);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = 'rgba(170, 150, 128, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 13);
  return tex;
}

function createBannerTexture(labelText, bgHex = '#b91c1c', borderHex = '#facc15') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 112);

  ctx.fillStyle = '#fffbeb';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, 128, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCypressTree(x, z, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.26, 1.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.9 })
  );
  trunk.position.y = 0.7;
  trunk.castShadow = true;
  group.add(trunk);

  const greens = [0x15803d, 0x166534, 0x14532d];
  for (let i = 0; i < 4; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.92 - i * 0.16, 1.85 - i * 0.18, 10),
      new THREE.MeshStandardMaterial({ color: greens[i % greens.length], roughness: 0.85 })
    );
    cone.position.y = 1.8 + i * 0.95;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);
  }

  group.scale.setScalar(scale);
  return group;
}

function buildWaterfrontCanal(level, obstacles, perches) {
  const group = new THREE.Group();
  const wf = level.waterfront;
  const bz = wf.balustradeZ;

  // Reflecting turquoise sunset canal/lake
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0369a1,
    emissiveIntensity: 0.35,
    roughness: 0.14,
    metalness: 0.25,
  });
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(wf.canalWidth, 0.25, wf.canalDepth),
    waterMat
  );
  water.position.set(0, -0.22, wf.canalCenterZ);
  water.receiveShadow = true;
  group.add(water);

  // Shimmering sunset water reflection bands (animated softly)
  const shimmerBand = new THREE.Mesh(
    new THREE.PlaneGeometry(wf.canalWidth * 0.85, 1.9),
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  shimmerBand.rotation.x = -Math.PI / 2;
  shimmerBand.position.set(0, -0.06, wf.canalCenterZ - 1.5);
  group.add(shimmerBand);

  // Cream stone quay edge & balustrade railing
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf3eadf, roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.5 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });

  const quayWall = new THREE.Mesh(new THREE.BoxGeometry(88, 0.55, 1.0), stoneMat);
  quayWall.position.set(0, 0.14, bz);
  quayWall.receiveShadow = true;
  quayWall.castShadow = true;
  group.add(quayWall);

  const railBar = new THREE.Mesh(new THREE.BoxGeometry(84, 0.14, 0.3), stoneMat);
  railBar.position.set(0, 0.96, bz);
  railBar.castShadow = true;
  group.add(railBar);

  // Solid waterline balustrade collider so NPCs never wander into canal
  obstacles.push({ type: 'aabb', x: 0, z: bz, halfW: 44, halfD: 0.55, isWall: true });

  // Balustrade stone pillars + golden globe lamps overlooking the water
  for (let px = -36; px <= 36; px += 8) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.32, 0.68), stoneMat);
    pillar.position.set(px, 0.66, bz);
    pillar.castShadow = true;
    group.add(pillar);
    perches.push({
      shape: 'box',
      x: px,
      z: bz,
      halfW: 0.38,
      halfD: 0.38,
      cosY: 1,
      sinY: 0,
      y: 1.36,
    });

    if (Math.abs(px) % 16 === 4 || Math.abs(px) === 20 || Math.abs(px) === 36) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.35, 8), goldMat);
      post.position.set(px, 1.98, bz);
      group.add(post);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), lampGlowMat);
      globe.position.set(px, 2.75, bz);
      group.add(globe);
      perches.push({ shape: 'circle', x: px, z: bz, radius: 0.35, y: 3.04 });
    }
  }

  // Two perchable lakeside stone piers extending over water
  for (const pierX of [-24, 18]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 4.6), stoneMat);
    pier.position.set(pierX, 0.12, bz + 2.6);
    pier.receiveShadow = true;
    pier.castShadow = true;
    group.add(pier);
    perches.push({
      shape: 'box',
      x: pierX,
      z: bz + 2.6,
      halfW: 1.7,
      halfD: 2.3,
      cosY: 1,
      sinY: 0,
      y: 0.28,
    });
  }

  return { group, shimmerBand };
}

function buildWeddingLawnAndArch(level, obstacles, perches, garlands) {
  const group = new THREE.Group();
  const wl = level.weddingLawn;

  const grass = new THREE.Mesh(
    new THREE.BoxGeometry(wl.width, 0.05, wl.depth),
    new THREE.MeshStandardMaterial({ color: 0x34a853, roughness: 0.92 })
  );
  grass.position.set(wl.x, 0.015, wl.z);
  grass.receiveShadow = true;
  group.add(grass);

  // Red-trimmed white aisle runner leading to Wedding Arch
  const aisle = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.06, wl.aisleLength),
    new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.85 })
  );
  aisle.position.set(wl.x, 0.028, 0.2);
  aisle.receiveShadow = true;
  group.add(aisle);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.78 });
  for (const sx of [-1.25, 1.25]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, wl.aisleLength), trimMat);
    edge.position.set(wl.x + sx, 0.03, 0.2);
    group.add(edge);
  }

  // White Floral Wedding Archway (wide center open; columns solid, arch top perchable!)
  const archX = wl.arch.x;
  const archZ = wl.arch.z;
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.82 });
  const roseColors = [0xf472b6, 0xfb7185, 0xfef08a, 0xffffff];

  for (const side of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.1, 10), whiteMat);
    col.position.set(archX + side * 2.15, 1.55, archZ);
    col.castShadow = true;
    group.add(col);
    obstacles.push({ type: 'circle', x: archX + side * 2.15, z: archZ, radius: 0.46 });
  }

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.36, 0.55), whiteMat);
  topBeam.position.set(archX, 3.22, archZ);
  topBeam.castShadow = true;
  group.add(topBeam);

  const archCurve = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.22, 8, 20, Math.PI),
    leafMat
  );
  archCurve.position.set(archX, 3.22, archZ);
  archCurve.castShadow = true;
  group.add(archCurve);

  for (let i = 0; i < 11; i++) {
    const a = (i / 10) * Math.PI;
    const fx = archX - Math.cos(a) * 2.15;
    const fy = 3.25 + Math.sin(a) * 2.15;
    const bloom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({ color: roseColors[i % roseColors.length], roughness: 0.55 })
    );
    bloom.position.set(fx, fy, archZ);
    group.add(bloom);
  }

  perches.push({
    shape: 'box',
    x: archX,
    z: archZ,
    halfW: 2.4,
    halfD: 0.45,
    cosY: 1,
    sinY: 0,
    y: 3.45,
  });

  // Wedding string lights to trees
  const g1 = buildStringFlagGarland(
    new THREE.Vector3(archX - 2.2, 3.2, archZ),
    new THREE.Vector3(-34.5, 4.0, -4.0)
  );
  const g2 = buildStringFlagGarland(
    new THREE.Vector3(archX + 2.2, 3.2, archZ),
    new THREE.Vector3(-15.5, 3.6, -4.0)
  );
  group.add(g1.group, g2.group);
  garlands.push(g1, g2);

  return group;
}

function buildCityHallAndStage(level, obstacles, perches, garlands) {
  const group = new THREE.Group();
  const ch = level.cityHall;
  const st = level.rallyStage;

  // Crimson Red Carpet leading from Plaza up to Mayor's Rally Stage
  const carpet = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.04, 28.0),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.85 })
  );
  carpet.position.set(st.x, 0.025, -1.5);
  carpet.receiveShadow = true;
  group.add(carpet);

  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.4 });
  for (const sx of [-3.15, 3.15]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 28.0), goldTrimMat);
    strip.position.set(st.x + sx, 0.028, -1.5);
    group.add(strip);
  }

  // Neoclassical City Hall Facade (columns + pediment + golden clockface + perchable roof)
  const hallMat = new THREE.MeshStandardMaterial({ color: 0xf8f3eb, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe6dccd, roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });

  const hallBody = new THREE.Mesh(new THREE.BoxGeometry(ch.width, ch.wallHeight, ch.depth), hallMat);
  hallBody.position.set(ch.x, ch.wallHeight * 0.5, ch.z);
  hallBody.castShadow = true;
  hallBody.receiveShadow = true;
  group.add(hallBody);
  obstacles.push({
    type: 'aabb',
    x: ch.x,
    z: ch.z,
    halfW: ch.width * 0.52,
    halfD: ch.depth * 0.56,
    isWall: true,
  });

  // Grand roof deck & pediment perch
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(ch.width + 0.8, 0.4, ch.depth + 0.8), trimMat);
  roofSlab.position.set(ch.x, ch.wallHeight + 0.2, ch.z);
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  group.add(roofSlab);
  perches.push({
    shape: 'box',
    x: ch.x,
    z: ch.z,
    halfW: ch.width * 0.52,
    halfD: ch.depth * 0.52,
    cosY: 1,
    sinY: 0,
    y: ch.wallHeight + 0.42,
  });

  // Triangular pediment centered above portico
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-7.2, 0);
  pedShape.lineTo(7.2, 0);
  pedShape.lineTo(0, 2.7);
  pedShape.closePath();
  const pedMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(pedShape, { depth: ch.depth + 1.4, bevelEnabled: false }),
    roofMat
  );
  pedMesh.position.set(ch.x, ch.wallHeight + 0.4, ch.z - (ch.depth + 1.4) * 0.5);
  pedMesh.castShadow = true;
  group.add(pedMesh);

  // Glowing Golden Clockface
  const clockFrame = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.26, 20), goldTrimMat);
  clockFrame.rotation.x = Math.PI * 0.5;
  clockFrame.position.set(ch.x, ch.wallHeight + 1.45, ch.z + ch.depth * 0.5 + 0.68);
  group.add(clockFrame);

  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.86, 0.28, 20),
    new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde047, emissiveIntensity: 0.4 })
  );
  clockFace.rotation.x = Math.PI * 0.5;
  clockFace.position.set(ch.x, ch.wallHeight + 1.45, ch.z + ch.depth * 0.5 + 0.7);
  group.add(clockFace);

  // 6 Tall White Neoclassical Columns along South Front
  for (let c = 0; c < 6; c++) {
    const cx = ch.x - 9.0 + c * 3.6;
    const colZ = ch.z + ch.depth * 0.5 + 0.65;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, ch.wallHeight, 12), hallMat);
    col.position.set(cx, ch.wallHeight * 0.5, colZ);
    col.castShadow = true;
    group.add(col);
    obstacles.push({ type: 'circle', x: cx, z: colZ, radius: 0.58, isWall: true });
  }

  // Campaign Banners ("VOTE MAYOR!")
  const bannerTex = createBannerTexture('VOTE MAYOR!');
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.65 });
  for (const bx of [ch.x - 10.2, ch.x + 10.2]) {
    const banner = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.8, 0.16), bannerMat);
    banner.position.set(bx, 4.4, ch.z + ch.depth * 0.5 + 0.14);
    group.add(banner);
  }

  // Elevated Mayor's Rally Stage + Front Steps + Podium
  const stageDeck = new THREE.Mesh(
    new THREE.BoxGeometry(st.width, st.height, st.depth),
    trimMat
  );
  stageDeck.position.set(st.x, st.height * 0.5, st.z);
  stageDeck.castShadow = true;
  stageDeck.receiveShadow = true;
  group.add(stageDeck);

  const stageCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(st.width - 0.6, 0.06, st.depth - 0.6),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.82 })
  );
  stageCarpet.position.set(st.x, st.height + 0.02, st.z);
  stageCarpet.receiveShadow = true;
  group.add(stageCarpet);

  // Stage skirt banner
  const frontBanner = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 0.1), bannerMat);
  frontBanner.position.set(st.x, st.height * 0.5, st.z + st.depth * 0.5 + 0.06);
  group.add(frontBanner);

  perches.push({
    shape: 'box',
    x: st.x,
    z: st.z,
    halfW: st.width * 0.5,
    halfD: st.depth * 0.5,
    cosY: 1,
    sinY: 0,
    y: st.height + 0.04,
  });
  obstacles.push({
    type: 'aabb',
    x: st.x,
    z: st.z,
    halfW: st.width * 0.53,
    halfD: st.depth * 0.55,
    isWall: true,
  });

  // Wooden Mayor Podium on stage
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 1.15, 0.78),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 })
  );
  podium.position.set(st.podiumPos.x, st.height + 0.58, st.podiumPos.z);
  podium.castShadow = true;
  group.add(podium);
  perches.push({
    shape: 'box',
    x: st.podiumPos.x,
    z: st.podiumPos.z,
    halfW: 0.62,
    halfD: 0.44,
    cosY: 1,
    sinY: 0,
    y: st.height + 1.18,
  });

  // Festive Red-White-Gold Bunting between City Hall columns and Stage/Plaza
  const b1 = buildStringFlagGarland(
    new THREE.Vector3(ch.x - 10.5, 5.2, ch.z + 4.4),
    new THREE.Vector3(st.x - 5.2, 3.6, st.z + 2.1)
  );
  const b2 = buildStringFlagGarland(
    new THREE.Vector3(ch.x + 10.5, 5.2, ch.z + 4.4),
    new THREE.Vector3(st.x + 5.2, 3.6, st.z + 2.1)
  );
  group.add(b1.group, b2.group);
  garlands.push(b1, b2);

  return group;
}

function buildAmbientGrassLesson(cfg) {
  const group = new THREE.Group();
  group.position.set(cfg.x, 0, cfg.z);
  group.rotation.y = cfg.rotationY || 0;

  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.04, 3.0),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.9 })
  );
  matMesh.position.y = 0.03;
  matMesh.receiveShadow = true;
  group.add(matMesh);

  const trimMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.045, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.9 })
  );
  trimMesh.position.y = 0.032;
  trimMesh.receiveShadow = true;
  group.add(trimMesh);

  function buildLessonChar({ x, z, yaw, scale, shirtColor, isTeacher }) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    root.rotation.y = yaw;
    root.scale.setScalar(scale);
    root.userData.isAmbient = true;

    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.72 });
    const hairMat = new THREE.MeshStandardMaterial({
      color: isTeacher ? 0x78350f : 0x292524,
      roughness: 0.85,
    });

    if (isTeacher) {
      for (const lx of [-0.12, 0.12]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.18), pantsMat);
        leg.position.set(lx, 0.26, 0);
        leg.castShadow = true;
        root.add(leg);
      }
    } else {
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.42), pantsMat);
        leg.position.set(side * 0.16, 0.12, 0.14);
        leg.rotation.y = side * -0.55;
        leg.castShadow = true;
        root.add(leg);
      }
    }

    const bodyY = isTeacher ? 0.84 : 0.42;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.6, 10), shirtMat);
    torso.position.y = bodyY;
    torso.castShadow = true;
    root.add(torso);

    const armLeftPivot = new THREE.Group();
    armLeftPivot.position.set(-0.28, bodyY + 0.2, 0);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.12), shirtMat);
    armL.position.y = -0.18;
    armLeftPivot.add(armL);
    root.add(armLeftPivot);

    const armRightPivot = new THREE.Group();
    armRightPivot.position.set(0.28, bodyY + 0.2, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.12), shirtMat);
    armR.position.y = -0.18;
    armRightPivot.add(armR);
    root.add(armRightPivot);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, bodyY + 0.34, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), skinMat);
    head.position.y = 0.2;
    head.castShadow = true;
    headPivot.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hair.position.y = 0.22;
    hair.rotation.x = -0.2;
    headPivot.add(hair);

    const eyeRig = createCartoonEyesRig({
      eyeRadius: 0.046,
      spacing: 0.082,
      eyeY: 0.23,
      eyeZ: 0.21,
      splayYaw: 0.14,
      hasBrows: true,
      browColor: isTeacher ? 0x78350f : 0x292524,
    });
    headPivot.add(eyeRig.group);
    root.add(headPivot);

    return { root, headPivot, armLeftPivot, armRightPivot, eyeRig, isTeacher };
  }

  const chars = [];
  const teacher = buildLessonChar({
    x: 0,
    z: -1.15,
    yaw: 0,
    scale: 1.0,
    shirtColor: 0x10b981,
    isTeacher: true,
  });
  group.add(teacher.root);
  chars.push(teacher);

  const kidColors = [0x3b82f6, 0xf472b6, 0xfacc15, 0xa855f7];
  const kidCount = cfg.kidCount || 4;
  for (let k = 0; k < kidCount; k++) {
    const kx = -1.2 + (k / Math.max(1, kidCount - 1)) * 2.4;
    const kz = 0.65 + (k % 2) * 0.35;
    const kid = buildLessonChar({
      x: kx,
      z: kz,
      yaw: Math.PI + (0 - kx) * 0.25,
      scale: 0.72,
      shirtColor: kidColors[k % kidColors.length],
      isTeacher: false,
    });
    group.add(kid.root);
    chars.push(kid);
  }

  return { group, chars };
}

function createTerrazzoTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e7eff6';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle tile grid & terrazzo flecks
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const flecks = ['#cbd5e1', '#94a3b8', '#bae6fd', '#fde68a'];
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = flecks[i % flecks.length];
    ctx.fillRect((i * 73) % 250, (i * 139) % 250, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function createGateSignTexture(label, sub, bgHex = '#0f172a', accent = '#38bdf8') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 56);
  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(sub, 128, 82);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDawnAirportArchitecture(level, obstacles, perches) {
  const group = new THREE.Group();
  const term = level.terminal;
  const divX = term.dividerX;
  const gapHalfZ = term.archGapHalfZ;

  // West & Central Concourse Terrazzo Floor
  const terrazzoMat = new THREE.MeshStandardMaterial({
    map: createTerrazzoTexture(),
    roughness: 0.42,
    metalness: 0.08,
  });
  const concourseW = 44 + divX;
  const concourseFloor = new THREE.Mesh(
    new THREE.BoxGeometry(concourseW, 0.2, level.plaza.depth + 4),
    terrazzoMat
  );
  concourseFloor.position.set(-44 + concourseW * 0.5, -0.1, 0);
  concourseFloor.receiveShadow = true;
  group.add(concourseFloor);

  // Subtle Teal Wayfinding Stripes across concourse
  const guideMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.5 });
  const mainStrip = new THREE.Mesh(new THREE.BoxGeometry(48, 0.02, 0.55), guideMat);
  mainStrip.position.set(-10, 0.01, 0);
  const gateAStrip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 22), guideMat);
  gateAStrip.position.set(-28, 0.01, -11);
  const gateBStrip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 22), guideMat);
  gateBStrip.position.set(-28, 0.01, 11);
  group.add(mainStrip, gateAStrip, gateBStrip);

  // East Boarding Apron & Runway Tarmac
  const tarmacMat = new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.9 });
  const tarmacW = 54;
  const tarmacFloor = new THREE.Mesh(new THREE.BoxGeometry(tarmacW, 0.2, 110), tarmacMat);
  tarmacFloor.position.set(divX + tarmacW * 0.5, -0.11, 0);
  tarmacFloor.receiveShadow = true;
  group.add(tarmacFloor);

  // Bold Yellow Safety & Runway Stripes
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
  const safetyLine = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 68), lineMat);
  safetyLine.position.set(16.2, 0.005, 0);
  group.add(safetyLine);
  for (let z = -30; z <= 30; z += 7) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 3.6), lineMat);
    dash.position.set(38.0, 0.005, z);
    group.add(dash);
  }

  // Sleek Steel-and-Glass Terminal Divider Wall (leaving wide central Tarmac Archway open!)
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
  });

  const wallSegLen = 34 - gapHalfZ;
  for (const sign of [-1, 1]) {
    const segZ = sign * (gapHalfZ + wallSegLen * 0.5);
    const frameBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, wallSegLen), steelMat);
    frameBase.position.set(divX, 0.55, segZ);
    frameBase.castShadow = true;
    const glassPane = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.4, wallSegLen), glassMat);
    glassPane.position.set(divX, 3.3, segZ);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, wallSegLen), steelMat);
    topBeam.position.set(divX, 5.7, segZ);
    group.add(frameBase, glassPane, topBeam);

    obstacles.push({
      type: 'aabb',
      x: divX,
      z: segZ,
      halfW: 0.55,
      halfD: wallSegLen * 0.5,
      isWall: true,
    });
    perches.push({
      shape: 'box',
      x: divX,
      z: segZ,
      halfW: 0.45,
      halfD: wallSegLen * 0.5,
      cosY: 1,
      sinY: 0,
      y: 5.95,
    });
  }

  // Central Open Tarmac Departure Archway Beam + "FLIGHT 101" Sign
  const archSpan = gapHalfZ * 2;
  const archHeader = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.1, archSpan + 0.6), steelMat);
  archHeader.position.set(divX, 6.1, 0);
  archHeader.castShadow = true;
  group.add(archHeader);
  perches.push({
    shape: 'box',
    x: divX,
    z: 0,
    halfW: 0.5,
    halfD: gapHalfZ,
    cosY: 1,
    sinY: 0,
    y: 6.66,
  });

  const boardSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.6),
    new THREE.MeshBasicMaterial({
      map: createGateSignTexture('TARMAC ACCESS →', 'FLIGHT 101 • GATE 01', '#0f172a', '#facc15'),
      side: THREE.DoubleSide,
    })
  );
  boardSign.rotation.y = -Math.PI * 0.5;
  boardSign.position.set(divX - 0.42, 6.0, 0);
  group.add(boardSign);

  // Curved Open-Air Steel-and-Glass Terminal Arch Ribs Overhead (perchable tops!)
  for (const ax of term.archSpanXs) {
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 7.6, 10), steelMat);
      col.position.set(ax, 3.8, side * 31.8);
      col.castShadow = true;
      group.add(col);
      obstacles.push({ type: 'circle', x: ax, z: side * 31.8, radius: 0.55 });
    }
    // Overhead truss & translucent skylight rib
    const spanBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 64), steelMat);
    spanBar.position.set(ax, 8.2, 0);
    spanBar.castShadow = true;
    const skylight = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 62), glassMat);
    skylight.position.set(ax, 8.45, 0);
    group.add(spanBar, skylight);
    perches.push({
      shape: 'box',
      x: ax,
      z: 0,
      halfW: 1.25,
      halfD: 30,
      cosY: 1,
      sinY: 0,
      y: 8.54,
    });
  }

  // Gate A (North-West) & Gate B (South-West) Overhead Banners
  for (const [gx, gz, name, sub] of [
    [-31, -26.5, 'GATE A', 'LONDON / TOKYO'],
    [-31, 26.5, 'GATE B', 'NEW YORK / PIGEONVILLE'],
  ]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.4, 8), steelMat);
    pole.position.set(gx, 2.2, gz);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.35, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
    );
    panel.position.set(gx, 4.3, gz);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.25),
      new THREE.MeshBasicMaterial({ map: createGateSignTexture(name, sub), side: THREE.DoubleSide })
    );
    face.position.set(gx, 4.3, gz + (gz < 0 ? 0.12 : -0.12));
    if (gz > 0) face.rotation.y = Math.PI;
    group.add(pole, panel, face);
    obstacles.push({ type: 'circle', x: gx, z: gz, radius: 0.45 });
  }

  // Orange Tarmac Traffic Cones (strictly non-overlapping)
  const coneGeo = new THREE.ConeGeometry(0.28, 0.72, 10);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const coneBaseGeo = new THREE.BoxGeometry(0.62, 0.08, 0.62);
  const coneCoords = [
    [17.4, -14.5],
    [17.4, 14.5],
    [20.2, -21.5],
    [29.5, 19.5],
  ];
  for (const [cx, cz] of coneCoords) {
    const fp = { type: 'circle', x: cx, z: cz, radius: 0.48 };
    const placed = validateAndPlaceProp(fp, obstacles, { safetyMargin: 0.65 });
    if (!placed.valid) continue;
    const coneGrp = new THREE.Group();
    coneGrp.position.set(placed.x, 0, placed.z);
    const base = new THREE.Mesh(coneBaseGeo, coneMat);
    base.position.y = 0.04;
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.y = 0.4;
    cone.castShadow = true;
    coneGrp.add(base, cone);
    group.add(coneGrp);
    obstacles.push({ ...fp, x: placed.x, z: placed.z });
  }

  return group;
}

/**
 * Builds the sunlit European neighborhood, validates zero-overlap static placements,
 * and spawns optional Level-1 ambient storytelling scenes (isAmbient: true).
 */
export function createPlazaScene(canvas, initialLevel) {
  const scene = new THREE.Scene();
  const calmSky = new THREE.Color(0xcceaff);
  const midSky = new THREE.Color(0xffe0b2);
  const chaosSky = new THREE.Color(0xe6c7ff);
  const currentSky = calmSky.clone();
  const fogTarget = new THREE.Color(0xe9f1f7);

  scene.background = currentSky;
  scene.fog = new THREE.Fog(0xe9f1f7, 48, 130);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const hemiLight = new THREE.HemisphereLight(0xcdeeff, 0xe8cfa8, 0.98);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
  sunLight.position.set(22, 32, 18);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 115;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const particles = createParticlePool(scene);

  const ctx = {
    scene,
    renderer,
    particles,
    sceneryObstacles: [],
    sceneryPerches: [],
    ambientLessonArea: null,
    loadLevel: null,
    updateMood: null,
    resize: (w, h) => renderer.setSize(w, h),
  };

  let worldGroup = null;
  let treeSwayers = [];
  let garlands = [];
  let waterShimmer = null;
  let ambientLesson = null;
  let activeTheme = 'sunny';

  function loadLevel(level) {
    if (worldGroup) {
      scene.remove(worldGroup);
      disposeObject3D(worldGroup);
      worldGroup = null;
    }

    particles.clear();
    worldGroup = new THREE.Group();
    scene.add(worldGroup);

    ctx.sceneryObstacles = [];
    ctx.sceneryPerches = [];
    ctx.ambientLessonArea = null;
    treeSwayers = [];
    garlands = [];
    waterShimmer = null;
    ambientLesson = null;
    activeTheme = level.theme || 'sunny';

    const { width, depth } = level.plaza;
    const isSunset = activeTheme === 'sunset_civic';
    const isDawnAirport = activeTheme === 'dawn_airport';

    if (isDawnAirport) {
      calmSky.setHex(0xbae6fd);
      midSky.setHex(0xfed7aa);
      chaosSky.setHex(0xc4b5fd);
      fogTarget.setHex(0xdceefa);
      hemiLight.color.setHex(0xe0f2fe);
      hemiLight.groundColor.setHex(0xcbd5e1);
      sunLight.color.setHex(0xffd8a8);
      sunLight.position.set(42, 24, -18);
      const ex = 50;
      sunLight.shadow.camera.left = -ex;
      sunLight.shadow.camera.right = ex;
      sunLight.shadow.camera.top = ex;
      sunLight.shadow.camera.bottom = -ex;
      sunLight.shadow.camera.updateProjectionMatrix();
      scene.fog.near = 60;
      scene.fog.far = 148;

      const outerApron = new THREE.Mesh(
        new THREE.PlaneGeometry(210, 210),
        new THREE.MeshStandardMaterial({ color: 0x3f4754, roughness: 0.94 })
      );
      outerApron.rotation.x = -Math.PI / 2;
      outerApron.position.y = -0.35;
      outerApron.receiveShadow = true;
      worldGroup.add(outerApron);

      worldGroup.add(buildDawnAirportArchitecture(level, ctx.sceneryObstacles, ctx.sceneryPerches));

      currentSky.copy(calmSky);
      scene.background = currentSky;
      scene.fog.color.copy(fogTarget);
      return;
    }

    if (isSunset) {
      calmSky.setHex(0xffc9a6);
      midSky.setHex(0xfda4af);
      chaosSky.setHex(0xc084fc);
      fogTarget.setHex(0xf5cbb8);
      hemiLight.color.setHex(0xffd6b8);
      hemiLight.groundColor.setHex(0xc99c72);
      sunLight.color.setHex(0xffbe7b);
      sunLight.position.set(32, 20, 26);
      const ex = 48;
      sunLight.shadow.camera.left = -ex;
      sunLight.shadow.camera.right = ex;
      sunLight.shadow.camera.top = ex;
      sunLight.shadow.camera.bottom = -ex;
      sunLight.shadow.camera.updateProjectionMatrix();
      scene.fog.near = 56;
      scene.fog.far = 135;

      // Outer sunset ground + marble Civic Esplanade deck
      const apron = new THREE.Mesh(
        new THREE.PlaneGeometry(180, 180),
        new THREE.MeshStandardMaterial({ color: 0xb8a392, roughness: 0.94 })
      );
      apron.rotation.x = -Math.PI / 2;
      apron.position.y = -0.36;
      apron.receiveShadow = true;
      worldGroup.add(apron);

      const marbleTex = createMarbleTexture();
      const esplanadeFloor = new THREE.Mesh(
        new THREE.BoxGeometry(width + 4, 0.2, 52),
        new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.72 })
      );
      esplanadeFloor.position.set(0, -0.1, -2.0);
      esplanadeFloor.receiveShadow = true;
      worldGroup.add(esplanadeFloor);

      // Waterfront Canal + Balustrade + Globe Lamps
      const wf = buildWaterfrontCanal(level, ctx.sceneryObstacles, ctx.sceneryPerches);
      worldGroup.add(wf.group);
      waterShimmer = wf.shimmerBand;

      // West Wedding Lawn + Floral Arch
      worldGroup.add(buildWeddingLawnAndArch(level, ctx.sceneryObstacles, ctx.sceneryPerches, garlands));

      // North-East City Hall + Red Carpet + Mayor Rally Stage
      worldGroup.add(buildCityHallAndStage(level, ctx.sceneryObstacles, ctx.sceneryPerches, garlands));

      // Slender Mediterranean Cypress Trees framing West Lawn & North Perimeter
      const cypressCoords = [
        [-35.8, -14.5, 1.15],
        [-35.8, -4.0, 1.12],
        [-35.8, 7.5, 1.1],
        [-35.8, 16.5, 1.05],
        [-13.5, -16.5, 1.08],
        [-2.0, -24.0, 1.18],
        [5.5, -24.5, 1.15],
        [38.8, -16.5, 1.12],
        [38.8, -9.5, 1.08],
      ];
      for (const [cx, cz, sc] of cypressCoords) {
        const fp = { type: 'circle', x: cx, z: cz, radius: 0.9 * sc };
        const placed = validateAndPlaceProp(fp, ctx.sceneryObstacles, { safetyMargin: 0.75 });
        if (placed.valid) {
          const cypress = buildCypressTree(placed.x, placed.z, sc);
          treeSwayers.push({ mesh: cypress, phase: Math.random() * Math.PI * 2 });
          worldGroup.add(cypress);
          ctx.sceneryObstacles.push({ ...fp, x: placed.x, z: placed.z });
        }
      }

      // Sunset Promenade Golden Globe Lampposts
      const l2Lamps = [
        [-10.5, -15.5],
        [10.2, -14.0],
        [11.0, 4.0],
        [-10.5, 4.0],
        [31.5, -11.5],
        [31.5, 14.5],
      ];
      for (const [lx, lz] of l2Lamps) {
        const fp = { type: 'circle', x: lx, z: lz, radius: 0.5 };
        const placed = validateAndPlaceProp(fp, ctx.sceneryObstacles, { safetyMargin: 0.75 });
        if (placed.valid) {
          worldGroup.add(buildLamppost(placed.x, placed.z));
          ctx.sceneryObstacles.push({ ...fp, x: placed.x, z: placed.z });
          ctx.sceneryPerches.push({ shape: 'circle', x: placed.x, z: placed.z, radius: 0.36, y: 4.18 });
        }
      }

      currentSky.copy(calmSky);
      scene.background = currentSky;
      scene.fog.color.copy(fogTarget);
      return;
    }

    // LEVEL 1: Midday Bright Sunlit European Town Square
    calmSky.setHex(0xcceaff);
    midSky.setHex(0xffe0b2);
    chaosSky.setHex(0xe6c7ff);
    fogTarget.setHex(0xe9f1f7);
    hemiLight.color.setHex(0xcdeeff);
    hemiLight.groundColor.setHex(0xe8cfa8);
    sunLight.color.setHex(0xfff1d6);
    sunLight.position.set(22, 32, 18);
    const shadowExtent = 36;
    sunLight.shadow.camera.left = -shadowExtent;
    sunLight.shadow.camera.right = shadowExtent;
    sunLight.shadow.camera.top = shadowExtent;
    sunLight.shadow.camera.bottom = -shadowExtent;
    sunLight.shadow.camera.updateProjectionMatrix();
    scene.fog.near = 48;
    scene.fog.far = 120;

    const cobbleTex = createCobblestoneTexture();

    const outerApron = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0xc9bca6, roughness: 0.94 })
    );
    outerApron.rotation.x = -Math.PI / 2;
    outerApron.position.y = -0.04;
    outerApron.receiveShadow = true;
    worldGroup.add(outerApron);

    const cobbleFloor = new THREE.Mesh(
      new THREE.BoxGeometry(width + 4, 0.2, depth + 4),
      new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.88 })
    );
    cobbleFloor.position.y = -0.1;
    cobbleFloor.receiveShadow = true;
    worldGroup.add(cobbleFloor);

    const centerHub = new THREE.Mesh(
      new THREE.CylinderGeometry(5.8, 6.0, 0.04, 32),
      new THREE.MeshStandardMaterial({ color: 0xe6dac5, roughness: 0.85 })
    );
    centerHub.position.y = 0.015;
    centerHub.receiveShadow = true;
    worldGroup.add(centerHub);

    const gardenMat = new THREE.MeshStandardMaterial({ color: 0x73ce61, roughness: 0.92 });
    const gardenLawn = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.05, 26), gardenMat);
    gardenLawn.position.set(22.5, 0.01, 0);
    gardenLawn.receiveShadow = true;
    worldGroup.add(gardenLawn);

    const gardenPath = new THREE.Mesh(
      new THREE.BoxGeometry(11.0, 0.065, 3.8),
      new THREE.MeshStandardMaterial({ color: 0xe5d9c3, roughness: 0.88 })
    );
    gardenPath.position.set(17.8, 0.015, 0);
    gardenPath.receiveShadow = true;
    worldGroup.add(gardenPath);

    if (level.gazebo) {
      worldGroup.add(buildGazebo(level.gazebo));
      ctx.sceneryPerches.push({
        shape: 'circle',
        x: level.gazebo.x,
        z: level.gazebo.z,
        radius: level.gazebo.radius,
        y: level.gazebo.floorY,
      });
      ctx.sceneryPerches.push({
        shape: 'circle',
        x: level.gazebo.x,
        z: level.gazebo.z,
        radius: level.gazebo.radius + 0.2,
        y: level.gazebo.roofY + 0.45,
      });
      for (let pIdx = 0; pIdx < 6; pIdx++) {
        const ang = (pIdx / 6) * Math.PI * 2;
        ctx.sceneryObstacles.push({
          type: 'circle',
          x: level.gazebo.x + Math.cos(ang) * (level.gazebo.radius - 0.35),
          z: level.gazebo.z + Math.sin(ang) * (level.gazebo.radius - 0.35),
          radius: 0.32,
        });
      }
    }

    for (const bCfg of level.benches) {
      if (!bCfg.hasPlanter) continue;
      const outDist = 2.05;
      const px = bCfg.x - Math.sin(bCfg.rotationY) * outDist;
      const pz = bCfg.z - Math.cos(bCfg.rotationY) * outDist;
      const fp = {
        type: 'obb',
        x: px,
        z: pz,
        halfW: 1.72,
        halfD: 0.85,
        cosY: Math.cos(bCfg.rotationY),
        sinY: Math.sin(bCfg.rotationY),
      };
      const placed = validateAndPlaceProp(fp, ctx.sceneryObstacles, { safetyMargin: 0.55 });
      if (placed.valid) {
        worldGroup.add(buildFlowerPlanter(placed.x, placed.z, bCfg.rotationY));
        ctx.sceneryObstacles.push({ ...fp, x: placed.x, z: placed.z });
      }
    }

    const gardenBeds = [
      [27.2, 10.6, -0.3],
      [16.2, 11.2, 0.25],
    ];
    for (const [gx, gz, rot] of gardenBeds) {
      const fp = {
        type: 'obb',
        x: gx,
        z: gz,
        halfW: 1.88,
        halfD: 0.92,
        cosY: Math.cos(rot),
        sinY: Math.sin(rot),
      };
      const placed = validateAndPlaceProp(fp, ctx.sceneryObstacles, { safetyMargin: 0.75 });
      if (placed.valid) {
        worldGroup.add(buildFlowerPlanter(placed.x, placed.z, rot, 3.6, 1.7));
        ctx.sceneryObstacles.push({ ...fp, x: placed.x, z: placed.z });
      }
    }

    if (level.ambientScenes?.grassLesson?.enabled) {
      const gl = level.ambientScenes.grassLesson;
      const lessonFp = {
        type: 'obb',
        x: gl.x,
        z: gl.z,
        halfW: 2.1,
        halfD: 1.8,
        cosY: Math.cos(gl.rotationY || 0),
        sinY: Math.sin(gl.rotationY || 0),
      };
      const placed = validateAndPlaceProp(lessonFp, ctx.sceneryObstacles, { safetyMargin: 0.75 });
      if (placed.valid) {
        ambientLesson = buildAmbientGrassLesson({ ...gl, x: placed.x, z: placed.z });
        worldGroup.add(ambientLesson.group);
        ctx.sceneryObstacles.push({ ...lessonFp, x: placed.x, z: placed.z });
        ctx.ambientLessonArea = {
          x: ambientLesson.group.position.x,
          z: ambientLesson.group.position.z,
          radius: 2.35,
          bother: () => {
            ambientLesson.botheredTimer = 2.0;
          },
        };
      }
    }

    const treeCoords = [
      [-13.8, -14.2, 1.1],
      [13.8, -14.2, 1.12],
      [-13.8, 14.2, 1.08],
      [13.8, 14.2, 1.14],
      [28.5, -13.5, 1.18],
      [28.5, 13.5, 1.15],
      [17.5, -12.5, 0.96],
      [17.5, 12.5, 0.98],
      [-26.5, 13.5, 1.06],
    ];
    for (const [tx, tz, sc] of treeCoords) {
      const fp = { type: 'circle', x: tx, z: tz, radius: 0.95 * sc };
      const placed = validateAndPlaceProp(fp, ctx.sceneryObstacles, { safetyMargin: 0.75 });
      if (placed.valid) {
        const tree = buildDeciduousTree(placed.x, placed.z, sc);
        treeSwayers.push({ mesh: tree, phase: Math.random() * Math.PI * 2 });
        worldGroup.add(tree);
        ctx.sceneryObstacles.push({ ...fp, x: placed.x, z: placed.z });
      }
    }

    const lampCoords = [
      [-3.6, -11.5],
      [3.6, 11.5],
      [-12.2, 3.8],
      [12.2, -3.8],
      [-16.2, -11.5],
      [15.8, -10.5],
      [15.8, 10.5],
    ];
    for (const [lx, lz] of lampCoords) {
      const fp = { type: 'circle', x: lx, z: lz, radius: 0.5 };
      const placed = validateAndPlaceProp(fp, ctx.sceneryObstacles, { safetyMargin: 0.75 });
      if (placed.valid) {
        worldGroup.add(buildLamppost(placed.x, placed.z));
        ctx.sceneryObstacles.push({ ...fp, x: placed.x, z: placed.z });
        ctx.sceneryPerches.push({ shape: 'circle', x: placed.x, z: placed.z, radius: 0.36, y: 4.18 });
      }
    }

    const garlandPairs = [
      [new THREE.Vector3(-16.9, 4.1, -8.5), new THREE.Vector3(-12.2, 3.8, 3.8)],
      [new THREE.Vector3(-11.5, 4.1, -17.2), new THREE.Vector3(-3.6, 3.8, -11.5)],
      [new THREE.Vector3(-16.2, 3.8, -11.5), new THREE.Vector3(-3.6, 3.8, -11.5)],
      [new THREE.Vector3(15.8, 3.8, -10.5), new THREE.Vector3(23.2, 3.3, 0)],
      [new THREE.Vector3(15.8, 3.8, 10.5), new THREE.Vector3(23.2, 3.3, 0)],
      [new THREE.Vector3(-3.6, 3.8, -11.5), new THREE.Vector3(13.8, 4.4, -14.2)],
    ];
    for (const [p1, p2] of garlandPairs) {
      const g = buildStringFlagGarland(p1, p2);
      worldGroup.add(g.group);
      garlands.push(g);
    }

    const houses = [
      { x: -24.5, z: -34.2, rotationY: 0, width: 9.2, depth: 5.8, height: 6.4, wallHex: '#fdf4e3', shutterHex: '#4f86c6', roofHex: '#d96b43', awningHex: '#ef4444' },
      { x: 6.5, z: -34.2, rotationY: 0, width: 9.2, depth: 5.8, height: 6.0, wallHex: '#fae39c', shutterHex: '#3b82f6', roofHex: '#cb6043', awningHex: '#22c55e' },
      { x: 18.0, z: -34.2, rotationY: 0, width: 9.6, depth: 5.8, height: 6.6, wallHex: '#f9ccb0', shutterHex: '#3f7d58', roofHex: '#c2593f', awningHex: '#f97316' },
      { x: 28.8, z: -34.2, rotationY: 0, width: 8.6, depth: 5.8, height: 5.8, wallHex: '#b9d9b7', shutterHex: '#92400e', roofHex: '#d96b43', awningHex: null },
      { x: -24.5, z: 34.2, rotationY: Math.PI, width: 9.2, depth: 5.8, height: 6.1, wallHex: '#fae39c', shutterHex: '#2563eb', roofHex: '#cb6043', awningHex: '#ef4444' },
      { x: -13.0, z: 34.2, rotationY: Math.PI, width: 9.4, depth: 5.8, height: 6.4, wallHex: '#c5ddf0', shutterHex: '#475569', roofHex: '#64748b', awningHex: '#f97316' },
      { x: 6.5, z: 34.2, rotationY: Math.PI, width: 9.2, depth: 5.8, height: 5.9, wallHex: '#e58f74', shutterHex: '#fffbeb', roofHex: '#b45309', awningHex: '#22c55e' },
      { x: 18.0, z: 34.2, rotationY: Math.PI, width: 9.4, depth: 5.8, height: 6.3, wallHex: '#fdf4e3', shutterHex: '#15803d', roofHex: '#d96b43', awningHex: null },
      { x: -34.2, z: -24.0, rotationY: Math.PI * 0.5, width: 9.0, depth: 5.8, height: 6.2, wallHex: '#f9ccb0', shutterHex: '#1d4ed8', roofHex: '#d96b43', awningHex: '#22c55e' },
      { x: -34.2, z: 12.5, rotationY: Math.PI * 0.5, width: 9.4, depth: 5.8, height: 6.0, wallHex: '#b9d9b7', shutterHex: '#78350f', roofHex: '#cb6043', awningHex: '#f97316' },
      { x: -34.2, z: 24.0, rotationY: Math.PI * 0.5, width: 9.0, depth: 5.8, height: 6.4, wallHex: '#c5ddf0', shutterHex: '#334155', roofHex: '#64748b', awningHex: null },
      { x: 34.2, z: -22.5, rotationY: -Math.PI * 0.5, width: 9.4, depth: 5.8, height: 6.2, wallHex: '#e58f74', shutterHex: '#fef3c7', roofHex: '#b45309', awningHex: '#f97316' },
      { x: 34.2, z: 22.5, rotationY: -Math.PI * 0.5, width: 9.4, depth: 5.8, height: 6.1, wallHex: '#fdf4e3', shutterHex: '#2563eb', roofHex: '#c2593f', awningHex: '#ef4444' },
    ];
    for (const h of houses) {
      const built = buildTownhouse(h);
      worldGroup.add(built.group);
      const cosY = Math.cos(h.rotationY);
      const sinY = Math.sin(h.rotationY);
      ctx.sceneryPerches.push({
        shape: 'box',
        x: h.x,
        z: h.z,
        halfW: h.width * 0.48,
        halfD: h.depth * 0.48,
        cosY,
        sinY,
        y: built.roofPerchY,
      });
      if (h.awningHex) {
        const awDist = h.depth * 0.5 + 0.58;
        ctx.sceneryPerches.push({
          shape: 'box',
          x: h.x + Math.sin(h.rotationY) * awDist,
          z: h.z + Math.cos(h.rotationY) * awDist,
          halfW: h.width * 0.31,
          halfD: 0.72,
          cosY,
          sinY,
          y: 2.85,
        });
      }
    }

    const cafeCoords = [
      [-14.5, -7.2],
      [-14.5, 0.2],
      [-9.5, -14.6],
      [-3.5, -14.6],
      [11.5, -16.5],
      [-14.5, 16.5],
    ];
    for (const [cx, cz] of cafeCoords) {
      const fp = { type: 'circle', x: cx, z: cz, radius: 1.08 };
      const placed = validateAndPlaceProp(fp, ctx.sceneryObstacles, { safetyMargin: 0.75 });
      if (placed.valid) {
        worldGroup.add(buildCafeTable(placed.x, placed.z));
        ctx.sceneryObstacles.push({ ...fp, x: placed.x, z: placed.z });
        ctx.sceneryPerches.push({ shape: 'circle', x: placed.x, z: placed.z, radius: 0.54, y: 0.78 });
      }
    }

    currentSky.copy(calmSky);
    scene.background = currentSky;
    scene.fog.color.copy(fogTarget);
  }

  function updateMood(dt, elapsed, panicPct) {
    const p = Math.max(0, Math.min(1, panicPct / 100));
    if (p < 0.55) {
      currentSky.copy(calmSky).lerp(midSky, p / 0.55);
    } else {
      currentSky.copy(midSky).lerp(chaosSky, (p - 0.55) / 0.45);
    }
    scene.background = currentSky;
    scene.fog.color.copy(currentSky).lerp(fogTarget, 0.55);
    sunLight.intensity = (activeTheme === 'sunset_civic' ? 1.42 : activeTheme === 'dawn_airport' ? 1.48 : 1.55) - p * 0.16;
    if (activeTheme !== 'sunset_civic' && activeTheme !== 'dawn_airport') {
      sunLight.color.setHex(p > 0.7 ? 0xffe0ee : 0xfff1d6);
    }
    hemiLight.intensity = 0.98 + Math.sin(elapsed * 2.5) * 0.02;

    if (waterShimmer) {
      waterShimmer.material.opacity = 0.22 + Math.sin(elapsed * 2.4) * 0.08;
    }

    for (let i = 0; i < treeSwayers.length; i++) {
      const t = treeSwayers[i];
      t.mesh.rotation.z = Math.sin(elapsed * 1.3 + t.phase) * (0.014 + p * 0.022);
    }

    for (let i = 0; i < garlands.length; i++) {
      const g = garlands[i];
      for (let f = 0; f < g.flags.length; f++) {
        const fl = g.flags[f];
        fl.mesh.rotation.z = Math.sin(elapsed * 3.1 + fl.phase) * 0.22;
      }
    }

    if (ambientLesson) {
      if (ambientLesson.botheredTimer > 0) {
        ambientLesson.botheredTimer = Math.max(0, ambientLesson.botheredTimer - dt);
      }
      for (let i = 0; i < ambientLesson.chars.length; i++) {
        const ch = ambientLesson.chars[i];
        if (ch.isTeacher) {
          if (ambientLesson.botheredTimer > 0) {
            ch.armLeftPivot.rotation.x = -2.3 + Math.sin(elapsed * 16) * 0.6;
            ch.armRightPivot.rotation.x = -2.3 - Math.sin(elapsed * 16) * 0.6;
            ch.headPivot.rotation.y = Math.sin(elapsed * 18) * 0.45;
            updateCartoonEyesRig(ch.eyeRig, dt, {
              gazeY: 0.25,
              browAngle: -0.45,
              browLift: -0.01,
            });
          } else {
            ch.armLeftPivot.rotation.x = -0.9 + Math.sin(elapsed * 3.2) * 0.45;
            ch.armRightPivot.rotation.x = -1.2 + Math.cos(elapsed * 3.8) * 0.55;
            ch.armRightPivot.rotation.z = 0.25 + Math.sin(elapsed * 2.2) * 0.2;
            ch.headPivot.rotation.y = Math.sin(elapsed * 1.4) * 0.32;
            ch.headPivot.rotation.x = Math.sin(elapsed * 2.6) * 0.08;
            updateCartoonEyesRig(ch.eyeRig, dt, {
              gazeX: Math.sin(elapsed * 1.2) * 0.6,
              gazeY: Math.sin(elapsed * 2.1) * 0.25,
              browLift: 0.015,
            });
          }
        } else {
          ch.headPivot.rotation.x = Math.max(0, Math.sin(elapsed * 3.2 + i)) * 0.16;
          updateCartoonEyesRig(ch.eyeRig, dt, {
            gazeX: (i - 1.5) * -0.15,
            gazeY: 0.35,
          });
        }
      }
    }

    particles.update(dt);
  }

  ctx.loadLevel = loadLevel;
  ctx.updateMood = updateMood;
  loadLevel(initialLevel);
  return ctx;
}

// ============================================================================
// SHARED 3D CARTOON EYE RIG (Pigeon, All 20 NPCs, All 4 Rivals)
// ============================================================================
const SHARED_SCLERA_GEO = new THREE.SphereGeometry(1, 10, 8);
const SHARED_PUPIL_GEO = new THREE.SphereGeometry(1, 8, 8);
const SHARED_BROW_GEO = new THREE.BoxGeometry(1, 0.24, 0.3);
const SHARED_WHITE_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
const SHARED_PUPIL_MAT = new THREE.MeshBasicMaterial({ color: 0x0f172a });
const SHARED_CATCH_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff });

export function createCartoonEyesRig({
  eyeRadius = 0.056,
  spacing = 0.095,
  eyeY = 0.24,
  eyeZ = 0.23,
  splayYaw = 0,
  hasBrows = true,
  browColor = 0x1e293b,
} = {}) {
  const group = new THREE.Group();
  const eyes = [];
  const browMat = new THREE.MeshStandardMaterial({ color: browColor, roughness: 0.7 });

  for (const side of [-1, 1]) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * spacing, eyeY, eyeZ);
    if (splayYaw !== 0) eyePivot.rotation.y = side * splayYaw;

    const sclera = new THREE.Mesh(SHARED_SCLERA_GEO, SHARED_WHITE_MAT);
    sclera.scale.set(eyeRadius, eyeRadius * 1.12, eyeRadius * 0.72);
    eyePivot.add(sclera);

    const pupilGroup = new THREE.Group();
    pupilGroup.position.set(0, 0, eyeRadius * 0.56);

    const pupil = new THREE.Mesh(SHARED_PUPIL_GEO, SHARED_PUPIL_MAT);
    pupil.scale.setScalar(eyeRadius * 0.54);
    pupilGroup.add(pupil);

    const catchlight = new THREE.Mesh(SHARED_PUPIL_GEO, SHARED_CATCH_MAT);
    catchlight.scale.setScalar(eyeRadius * 0.2);
    catchlight.position.set(eyeRadius * 0.16, eyeRadius * 0.18, eyeRadius * 0.38);
    pupilGroup.add(catchlight);

    eyePivot.add(pupilGroup);
    group.add(eyePivot);

    let brow = null;
    if (hasBrows) {
      brow = new THREE.Mesh(SHARED_BROW_GEO, browMat);
      brow.scale.set(eyeRadius * 2.2, eyeRadius * 1.1, eyeRadius * 1.1);
      brow.position.set(side * spacing, eyeY + eyeRadius * 1.45, eyeZ + eyeRadius * 0.45);
      if (splayYaw !== 0) brow.rotation.y = side * splayYaw;
      group.add(brow);
    }

    eyes.push({ side, eyePivot, pupilGroup, brow });
  }

  return {
    group,
    eyes,
    eyeRadius,
    baseEyeY: eyeY,
    nextBlink: 2.2 + Math.random() * 2.8,
    blinkTimer: 0,
    saccadeTimer: 0.5 + Math.random() * 1.5,
    saccadeX: 0,
    saccadeY: 0,
    smoothGazeX: 0,
    smoothGazeY: 0,
  };
}

export function updateCartoonEyesRig(
  rig,
  dt,
  { gazeX = null, gazeY = null, widen = 1.0, pupilScale = 1.0, browAngle = 0, browLift = 0, jitter = 0 } = {}
) {
  // Natural blinking every 2.2-5.0s -> squash vertical scale to 0.08 for 0.11s
  if (rig.blinkTimer > 0) {
    rig.blinkTimer = Math.max(0, rig.blinkTimer - dt);
  } else {
    rig.nextBlink -= dt;
    if (rig.nextBlink <= 0) {
      rig.blinkTimer = 0.11;
      rig.nextBlink = 2.2 + Math.random() * 2.8;
    }
  }

  // Periodic natural saccades when no explicit target gaze is locked
  let targetX = gazeX;
  let targetY = gazeY;
  if (targetX === null || targetY === null) {
    rig.saccadeTimer -= dt;
    if (rig.saccadeTimer <= 0) {
      rig.saccadeTimer = 0.7 + Math.random() * 1.6;
      rig.saccadeX = (Math.random() - 0.5) * 1.3;
      rig.saccadeY = (Math.random() - 0.5) * 0.6;
    }
    if (targetX === null) targetX = rig.saccadeX;
    if (targetY === null) targetY = rig.saccadeY;
  }

  if (jitter > 0) {
    targetX += (Math.random() - 0.5) * jitter;
    targetY += (Math.random() - 0.5) * jitter;
  }

  const damp = 1 - Math.exp(-16 * dt);
  rig.smoothGazeX += (Math.max(-1, Math.min(1, targetX)) - rig.smoothGazeX) * damp;
  rig.smoothGazeY += (Math.max(-1, Math.min(1, targetY)) - rig.smoothGazeY) * damp;

  const isBlinking = rig.blinkTimer > 0;
  const scaleY = isBlinking ? 0.08 : widen;
  const scaleX = widen > 1.05 ? 1 + (widen - 1) * 0.65 : 1;
  const maxShift = rig.eyeRadius * 0.36;

  for (let i = 0; i < rig.eyes.length; i++) {
    const e = rig.eyes[i];
    e.eyePivot.scale.set(scaleX, scaleY, 1);
    e.pupilGroup.scale.setScalar(pupilScale);
    e.pupilGroup.position.x = rig.smoothGazeX * maxShift;
    e.pupilGroup.position.y = rig.smoothGazeY * maxShift * 0.75;
    if (e.brow) {
      e.brow.position.y = rig.baseEyeY + rig.eyeRadius * 1.45 + browLift;
      e.brow.rotation.z = e.side * browAngle;
    }
  }
}

// ============================================================================
// SHARED OBSTACLE AVOIDANCE & COLLISION RESOLUTION (Circle, AABB, OBB)
// ============================================================================
function getObstaclePushVector(px, pz, ob, agentRadius) {
  if (ob.type === 'aabb') {
    const minX = ob.x - ob.halfW;
    const maxX = ob.x + ob.halfW;
    const minZ = ob.z - ob.halfD;
    const maxZ = ob.z + ob.halfD;
    const cx = Math.max(minX, Math.min(maxX, px));
    const cz = Math.max(minZ, Math.min(maxZ, pz));
    let dx = px - cx;
    let dz = pz - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq >= agentRadius * agentRadius) return null;
    if (distSq < 0.00001) {
      // Inside box: push out nearest edge
      const penLeft = Math.abs(px - minX);
      const penRight = Math.abs(maxX - px);
      const penTop = Math.abs(pz - minZ);
      const penBottom = Math.abs(maxZ - pz);
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);
      if (minPen === penLeft) return { nx: -1, nz: 0, dist: -penLeft, pen: penLeft + agentRadius };
      if (minPen === penRight) return { nx: 1, nz: 0, dist: -penRight, pen: penRight + agentRadius };
      if (minPen === penTop) return { nx: 0, nz: -1, dist: -penTop, pen: penTop + agentRadius };
      return { nx: 0, nz: 1, dist: -penBottom, pen: penBottom + agentRadius };
    }
    const dist = Math.sqrt(distSq);
    return { nx: dx / dist, nz: dz / dist, dist, pen: agentRadius - dist };
  }

  if (ob.type === 'obb') {
    const dxW = px - ob.x;
    const dzW = pz - ob.z;
    const lx = dxW * ob.cosY - dzW * ob.sinY;
    const lz = dxW * ob.sinY + dzW * ob.cosY;
    const cx = Math.max(-ob.halfW, Math.min(ob.halfW, lx));
    const cz = Math.max(-ob.halfD, Math.min(ob.halfD, lz));
    let dlx = lx - cx;
    let dlz = lz - cz;
    const distSq = dlx * dlx + dlz * dlz;
    if (distSq >= agentRadius * agentRadius) return null;
    let lnx = 0;
    let lnz = 0;
    let pen = 0;
    let dist = 0;
    if (distSq < 0.00001) {
      const penX = ob.halfW - Math.abs(lx);
      const penZ = ob.halfD - Math.abs(lz);
      if (penX < penZ) {
        lnx = lx >= 0 ? 1 : -1;
        pen = penX + agentRadius;
      } else {
        lnz = lz >= 0 ? 1 : -1;
        pen = penZ + agentRadius;
      }
    } else {
      dist = Math.sqrt(distSq);
      lnx = dlx / dist;
      lnz = dlz / dist;
      pen = agentRadius - dist;
    }
    const wnx = lnx * ob.cosY + lnz * ob.sinY;
    const wnz = -lnx * ob.sinY + lnz * ob.cosY;
    return { nx: wnx, nz: wnz, dist, pen };
  }

  // Default circle obstacle
  const r = ob.radius || 0.7;
  const dx = px - ob.x;
  const dz = pz - ob.z;
  const distSq = dx * dx + dz * dz;
  const minR = r + agentRadius;
  if (distSq >= minR * minR) return null;
  const dist = Math.max(0.001, Math.sqrt(distSq));
  return { nx: dx / dist, nz: dz / dist, dist: dist - r, pen: minR - dist };
}

/**
 * Smoothly blends tangential steering around any obstacle within ~1.4 units ahead.
 */
export function applyObstacleAvoidance(pos, desiredDir, _dt, obstacles, agentRadius = 0.44) {
  let sx = desiredDir.x;
  let sz = desiredDir.z;
  const lookAhead = 1.45;
  const probeX = pos.x + desiredDir.x * lookAhead * 0.65;
  const probeZ = pos.z + desiredDir.z * lookAhead * 0.65;
  const checkRadius = agentRadius + lookAhead * 0.7;

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    const hit = getObstaclePushVector(probeX, probeZ, ob, checkRadius);
    if (!hit) continue;

    const dot = desiredDir.x * hit.nx + desiredDir.z * hit.nz;
    if (dot < 0.25) {
      // Pick consistent left or right tangent around obstacle edge
      const cross = desiredDir.x * hit.nz - desiredDir.z * hit.nx;
      const sign = cross >= 0 ? 1 : -1;
      const tx = -hit.nz * sign;
      const tz = hit.nx * sign;
      const weight = Math.min(1.6, (hit.pen / checkRadius) * 2.2);
      sx += (tx * 1.45 + hit.nx * 0.7) * weight;
      sz += (tz * 1.45 + hit.nz * 0.7) * weight;
    }
  }

  const len = Math.hypot(sx, sz);
  if (len > 0.001) {
    return { x: sx / len, z: sz / len };
  }
  return desiredDir;
}

/**
 * Final push-out collision resolution so characters never clip inside props, benches, or walls.
 */
export function resolveObstacleCollisions(pos, obstacles, agentRadius = 0.44) {
  for (let i = 0; i < obstacles.length; i++) {
    const hit = getObstaclePushVector(pos.x, pos.z, obstacles[i], agentRadius);
    if (hit && hit.pen > 0) {
      pos.x += hit.nx * hit.pen;
      pos.z += hit.nz * hit.pen;
    }
  }
}
