import * as THREE from 'three';

/**
 * Procedural 3D Cartoon/Anime Expression System ("Manpu")
 * Object-pooled billboarded CanvasTextures with zero external assets.
 *
 * Supported tropes:
 *  - 'veins'     : Red pulsing 4-curve anger cross on forehead
 *  - 'gloom'     : Dark-blue vertical shading bars floating over forehead
 *  - 'snot'      : Glossy inflating/shrinking sleep bubble from nose (pops on wake)
 *  - 'nosebleed' : Brief comical red spurt from lower face
 *  - 'spirals'   : Twin spinning spirals orbiting above dizzy head
 *  - 'steam'     : Paired white cartoon puffs shooting from both sides of head
 *  - 'ghost'     : Tiny wispy cyan/white soul drifting upward from mouth
 *  - 'sigh'      : Soft wispy breath cloud exhaled forward from mouth
 */

function makeCanvas(w = 128, h = 128) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function makeTex(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVeinsTexture() {
  const { c, ctx } = makeCanvas();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawCross = (color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    const arm = (sx, sy) => {
      ctx.beginPath();
      ctx.moveTo(64 + sx * 10, 64 + sy * 44);
      ctx.quadraticCurveTo(64 + sx * 12, 64 + sy * 12, 64 + sx * 44, 64 + sy * 10);
      ctx.stroke();
    };
    arm(-1, -1);
    arm(1, -1);
    arm(-1, 1);
    arm(1, 1);
  };

  drawCross('#450a0a', 18);
  drawCross('#ef4444', 10);
  drawCross('#fecaca', 3);
  return makeTex(c);
}

function createGloomTexture() {
  const { c, ctx } = makeCanvas();
  const grad = ctx.createLinearGradient(0, 12, 0, 114);
  grad.addColorStop(0, 'rgba(30, 58, 138, 0.92)');
  grad.addColorStop(0.55, 'rgba(37, 99, 235, 0.65)');
  grad.addColorStop(1, 'rgba(30, 58, 138, 0)');
  ctx.fillStyle = grad;
  const xs = [24, 42, 60, 78, 96];
  const widths = [7, 9, 8, 9, 7];
  for (let i = 0; i < xs.length; i++) {
    const h = i % 2 === 0 ? 88 : 102;
    ctx.beginPath();
    ctx.roundRect(xs[i], 12, widths[i], h, 4);
    ctx.fill();
  }
  return makeTex(c);
}

function createSnotTexture() {
  const { c, ctx } = makeCanvas();
  const grad = ctx.createRadialGradient(54, 48, 8, 64, 64, 46);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.45, 'rgba(224, 242, 254, 0.84)');
  grad.addColorStop(1, 'rgba(125, 211, 252, 0.72)');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(64, 16);
  ctx.bezierCurveTo(96, 30, 108, 72, 92, 98);
  ctx.bezierCurveTo(78, 118, 50, 118, 36, 98);
  ctx.bezierCurveTo(20, 72, 32, 30, 64, 16);
  ctx.fill();
  ctx.stroke();

  // Crisp cartoon specular highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.ellipse(48, 54, 9, 17, 0.35, 0, Math.PI * 2);
  ctx.fill();
  return makeTex(c);
}

function createNosebleedTexture() {
  const { c, ctx } = makeCanvas();
  ctx.lineCap = 'round';
  const spurt = (x1, y1, cx, cy, x2, y2, w) => {
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = w + 6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  };
  spurt(52, 30, 34, 64, 26, 108, 11);
  spurt(72, 30, 88, 62, 98, 106, 10);

  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 3;
  for (const [dx, dy, r] of [
    [22, 116, 7],
    [102, 114, 7],
    [62, 86, 6],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  return makeTex(c);
}

function createSpiralTexture() {
  const { c, ctx } = makeCanvas();
  ctx.lineCap = 'round';
  const drawSpiral = (color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    const turns = 2.65;
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * turns * Math.PI * 2;
      const r = 4 + t * 44;
      const x = 64 + Math.cos(a) * r;
      const y = 64 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  drawSpiral('#ffffff', 14);
  drawSpiral('#0f172a', 7.5);
  return makeTex(c);
}

function createSteamTexture() {
  const { c, ctx } = makeCanvas();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(46, 68, 22, Math.PI * 0.5, Math.PI * 1.6);
  ctx.arc(64, 48, 26, Math.PI, Math.PI * 1.95);
  ctx.arc(84, 66, 22, Math.PI * 1.4, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(226, 232, 240, 0.7)';
  ctx.beginPath();
  ctx.arc(64, 72, 16, 0, Math.PI * 2);
  ctx.fill();
  return makeTex(c);
}

function createGhostTexture() {
  const { c, ctx } = makeCanvas();
  const grad = ctx.createLinearGradient(0, 14, 0, 118);
  grad.addColorStop(0, 'rgba(236, 254, 255, 0.96)');
  grad.addColorStop(0.65, 'rgba(165, 243, 252, 0.85)');
  grad.addColorStop(1, 'rgba(103, 232, 249, 0.1)');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#0e7490';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(64, 48, 28, Math.PI, 0);
  ctx.lineTo(92, 86);
  ctx.quadraticCurveTo(82, 108, 72, 92);
  ctx.quadraticCurveTo(64, 118, 56, 94);
  ctx.quadraticCurveTo(44, 110, 36, 86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute shocked soul face
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(54, 46, 4.5, 0, Math.PI * 2);
  ctx.arc(74, 46, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(64, 60, 5, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  return makeTex(c);
}

function createSighTexture() {
  const { c, ctx } = makeCanvas();
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(18, 66);
  ctx.quadraticCurveTo(42, 42, 72, 46);
  ctx.arc(82, 58, 18, -Math.PI * 0.55, Math.PI * 0.55);
  ctx.quadraticCurveTo(62, 88, 18, 66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(42, 62);
  ctx.quadraticCurveTo(60, 56, 76, 62);
  ctx.stroke();
  return makeTex(c);
}

const POOL_CONFIG = {
  veins: 12,
  gloom: 10,
  snot: 4,
  nosebleed: 6,
  spirals: 16,
  steam: 16,
  ghost: 10,
  sigh: 10,
};

export function createManpuSystem(scene) {
  const root = new THREE.Group();
  root.name = 'ManpuExpressions';
  scene.add(root);

  const textures = {
    veins: createVeinsTexture(),
    gloom: createGloomTexture(),
    snot: createSnotTexture(),
    nosebleed: createNosebleedTexture(),
    spirals: createSpiralTexture(),
    steam: createSteamTexture(),
    ghost: createGhostTexture(),
    sigh: createSighTexture(),
  };

  const pools = {};
  for (const [kind, count] of Object.entries(POOL_CONFIG)) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: textures[kind],
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 15;
      root.add(sprite);
      arr.push({
        kind,
        sprite,
        mat,
        active: false,
        ownerId: null,
        age: 0,
        duration: 1.0,
        baseScale: 0.45,
        anchorPos: new THREE.Vector3(),
        followPos: null,
        followObj: null,
        offsetY: 1.75,
        forwardDist: 0,
        sideSign: 0,
        orbitPhase: 0,
        facingObj: null,
        baseYaw: 0,
        popping: false,
      });
    }
    pools[kind] = arr;
  }

  const camRight = new THREE.Vector3();
  const camFwd = new THREE.Vector3();

  function allocSlot(kind, ownerId = null) {
    const list = pools[kind];
    if (!list) return null;
    if (ownerId !== null) {
      for (let i = 0; i < list.length; i++) {
        if (list[i].active && list[i].ownerId === ownerId) {
          return list[i];
        }
      }
    }
    let oldest = list[0];
    for (let i = 0; i < list.length; i++) {
      if (!list[i].active) return list[i];
      if (list[i].age > oldest.age) oldest = list[i];
    }
    return oldest;
  }

  function initSlot(slot, opts) {
    slot.active = true;
    slot.popping = false;
    slot.age = 0;
    slot.duration = opts.duration ?? 1.2;
    slot.baseScale = opts.scale ?? 0.45;
    slot.ownerId = opts.ownerId ?? null;
    slot.followPos = opts.followPos || null;
    slot.followObj = opts.followObj || null;
    slot.facingObj = opts.facingObj || null;
    slot.baseYaw = opts.yaw ?? 0;
    slot.offsetY = opts.offsetY ?? 1.8;
    slot.forwardDist = opts.forwardDist ?? 0;
    slot.sideSign = opts.sideSign ?? 0;
    slot.orbitPhase = opts.orbitPhase ?? 0;
    if (opts.pos) {
      slot.anchorPos.copy(opts.pos);
    } else if (slot.followPos) {
      slot.anchorPos.copy(slot.followPos);
    }
    slot.mat.opacity = 1;
    slot.mat.rotation = 0;
    slot.sprite.visible = true;
    slot.sprite.scale.setScalar(slot.baseScale);
  }

  // 1. Cross-Popping Veins (forehead anger cross)
  function spawnVeins(target, opts = {}) {
    const owner = opts.ownerId ?? target.id ?? null;
    const slot = allocSlot('veins', owner !== null ? `veins_${owner}` : null);
    if (!slot) return;
    initSlot(slot, {
      ownerId: owner !== null ? `veins_${owner}` : null,
      followPos: target.position || null,
      pos: target.position || target,
      offsetY: opts.offsetY ?? 1.82,
      sideSign: 0.24,
      duration: opts.duration ?? 1.4,
      scale: opts.scale ?? 0.44,
    });
  }

  // 2. Gloom Lines (vertical dark-blue shading lines)
  function spawnGloom(target, opts = {}) {
    const owner = opts.ownerId ?? target.id ?? null;
    const slot = allocSlot('gloom', owner !== null ? `gloom_${owner}` : null);
    if (!slot) return;
    initSlot(slot, {
      ownerId: owner !== null ? `gloom_${owner}` : null,
      followPos: target.position || null,
      pos: target.position || target,
      offsetY: opts.offsetY ?? 1.98,
      duration: opts.duration ?? 1.6,
      scale: opts.scale ?? 0.72,
    });
  }

  // 3. Snot Bubble (continuous sleep bubble; call popSnot(ownerId) when waking!)
  function keepSnotBubble(ownerId, followPos, facingObjOrYaw, opts = {}) {
    const key = `snot_${ownerId}`;
    const list = pools.snot;
    let slot = null;
    for (let i = 0; i < list.length; i++) {
      if (list[i].active && list[i].ownerId === key) {
        slot = list[i];
        break;
      }
    }
    if (!slot) {
      slot = allocSlot('snot', key);
      if (!slot) return;
      initSlot(slot, {
        ownerId: key,
        followPos,
        pos: followPos,
        facingObj: typeof facingObjOrYaw === 'object' ? facingObjOrYaw : null,
        yaw: typeof facingObjOrYaw === 'number' ? facingObjOrYaw : 0,
        offsetY: opts.offsetY ?? 0.56,
        forwardDist: opts.forwardDist ?? 0.74,
        duration: 0.4,
        scale: opts.scale ?? 0.34,
      });
    } else {
      slot.popping = false;
      slot.duration = Math.max(slot.duration, slot.age + 0.32);
      slot.followPos = followPos;
      if (typeof facingObjOrYaw === 'number') slot.baseYaw = facingObjOrYaw;
    }
  }

  function popSnot(ownerId) {
    const key = `snot_${ownerId}`;
    const list = pools.snot;
    for (let i = 0; i < list.length; i++) {
      const slot = list[i];
      if (slot.active && slot.ownerId === key && !slot.popping) {
        slot.popping = true;
        slot.age = 0;
        slot.duration = 0.16;
      }
    }
  }

  // 4. Cartoon Nosebleed (brief comical red spurt)
  function spawnNosebleed(target, opts = {}) {
    const slot = allocSlot('nosebleed');
    if (!slot) return;
    initSlot(slot, {
      followPos: target.position || null,
      pos: target.position || target,
      facingObj: target.rig ? target.rig.root : null,
      yaw: opts.yaw ?? target.facingYaw ?? 0,
      offsetY: opts.offsetY ?? 1.38,
      forwardDist: opts.forwardDist ?? 0.32,
      duration: opts.duration ?? 0.9,
      scale: opts.scale ?? 0.42,
    });
  }

  // 5. Spirals (twin spinning dizzy spirals above head)
  function spawnSpirals(target, opts = {}) {
    const owner = opts.ownerId ?? target.id ?? null;
    const duration = opts.duration ?? 1.65;
    for (let k = 0; k < 2; k++) {
      const key = owner !== null ? `spiral_${owner}_${k}` : null;
      const slot = allocSlot('spirals', key);
      if (!slot) continue;
      initSlot(slot, {
        ownerId: key,
        followPos: target.position || null,
        pos: target.position || target,
        offsetY: opts.offsetY ?? 2.02,
        orbitPhase: k * Math.PI,
        duration,
        scale: opts.scale ?? 0.36,
      });
    }
  }

  // 6. Steam Puff (paired white puffs shooting out both sides of head)
  function spawnSteamPuffs(target, opts = {}) {
    for (const side of [-1, 1]) {
      const slot = allocSlot('steam');
      if (!slot) continue;
      initSlot(slot, {
        followPos: target.position || null,
        pos: target.position || target,
        offsetY: opts.offsetY ?? 1.68,
        sideSign: side,
        duration: opts.duration ?? 0.78,
        scale: opts.scale ?? 0.46,
      });
    }
  }

  // 7. Ghost Soul (tiny wispy floating spirit drifting up from mouth)
  function spawnGhostSoul(target, opts = {}) {
    const owner = opts.ownerId ?? target.id ?? null;
    const slot = allocSlot('ghost', owner !== null ? `ghost_${owner}` : null);
    if (!slot) return;
    initSlot(slot, {
      ownerId: owner !== null ? `ghost_${owner}` : null,
      followPos: target.position || null,
      pos: target.position || target,
      offsetY: opts.offsetY ?? 1.48,
      duration: opts.duration ?? 1.45,
      scale: opts.scale ?? 0.56,
    });
  }

  // 8. Sigh Puff (small wispy cloud exhaled from mouth)
  function spawnSighPuff(target, opts = {}) {
    const slot = allocSlot('sigh');
    if (!slot) return;
    initSlot(slot, {
      followPos: target.position || null,
      pos: target.position || target,
      facingObj: target.rig ? target.rig.root : target.root || null,
      yaw: opts.yaw ?? target.facingYaw ?? 0,
      offsetY: opts.offsetY ?? 1.38,
      forwardDist: opts.forwardDist ?? 0.32,
      duration: opts.duration ?? 0.95,
      scale: opts.scale ?? 0.42,
    });
  }

  function update(dt, camera) {
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    camFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);

    for (const list of Object.values(pools)) {
      for (let i = 0; i < list.length; i++) {
        const slot = list[i];
        if (!slot.active) continue;

        slot.age += dt;
        if (slot.age >= slot.duration) {
          slot.active = false;
          slot.sprite.visible = false;
          continue;
        }

        const t = slot.age / slot.duration;
        const base = slot.followPos || slot.anchorPos;
        const yaw = slot.facingObj ? slot.facingObj.rotation.y : slot.baseYaw;

        if (slot.kind === 'veins') {
          const pulse = 1 + Math.sin(slot.age * 24) * 0.22;
          const fade = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
          slot.sprite.position.set(
            base.x + camRight.x * slot.sideSign - camFwd.x * 0.25,
            base.y + slot.offsetY,
            base.z + camRight.z * slot.sideSign - camFwd.z * 0.25
          );
          slot.sprite.scale.setScalar(slot.baseScale * pulse);
          slot.mat.opacity = fade;
        } else if (slot.kind === 'gloom') {
          const fade = t < 0.15 ? t / 0.15 : t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
          slot.sprite.position.set(
            base.x + camFwd.x * 0.18,
            base.y + slot.offsetY - t * 0.18,
            base.z + camFwd.z * 0.18
          );
          slot.sprite.scale.set(slot.baseScale, slot.baseScale * 0.88, 1);
          slot.mat.opacity = fade * 0.9;
        } else if (slot.kind === 'snot') {
          const fx = Math.sin(yaw) * slot.forwardDist;
          const fz = Math.cos(yaw) * slot.forwardDist;
          slot.sprite.position.set(base.x + fx, base.y + slot.offsetY, base.z + fz);
          if (slot.popping) {
            slot.sprite.scale.setScalar(slot.baseScale * (1.2 + t * 0.85));
            slot.mat.opacity = 1 - t;
          } else {
            const breathe = 0.65 + 0.48 * (0.5 + 0.5 * Math.sin(performance.now() * 0.0042));
            slot.sprite.scale.setScalar(slot.baseScale * breathe);
            slot.mat.opacity = 0.94;
          }
        } else if (slot.kind === 'nosebleed') {
          const fx = Math.sin(yaw) * (slot.forwardDist + t * 0.22);
          const fz = Math.cos(yaw) * (slot.forwardDist + t * 0.22);
          slot.sprite.position.set(base.x + fx, base.y + slot.offsetY - t * 0.24, base.z + fz);
          const pop = t < 0.2 ? t / 0.2 : 1;
          slot.sprite.scale.setScalar(slot.baseScale * (0.8 + pop * 0.3));
          slot.mat.opacity = t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1;
        } else if (slot.kind === 'spirals') {
          const ang = slot.age * 7.5 + slot.orbitPhase;
          const r = 0.3;
          slot.sprite.position.set(
            base.x + Math.cos(ang) * r,
            base.y + slot.offsetY + Math.sin(slot.age * 5) * 0.06,
            base.z + Math.sin(ang) * r
          );
          slot.mat.rotation += dt * 11.0;
          slot.sprite.scale.setScalar(slot.baseScale * (0.9 + Math.sin(slot.age * 10) * 0.1));
          slot.mat.opacity = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
        } else if (slot.kind === 'steam') {
          const dist = 0.26 + t * 0.72;
          slot.sprite.position.set(
            base.x + camRight.x * slot.sideSign * dist,
            base.y + slot.offsetY + t * 0.55,
            base.z + camRight.z * slot.sideSign * dist
          );
          slot.sprite.scale.setScalar(slot.baseScale * (0.65 + t * 0.95));
          slot.mat.opacity = t > 0.45 ? 1 - (t - 0.45) / 0.55 : 0.95;
        } else if (slot.kind === 'ghost') {
          const wiggle = Math.sin(slot.age * 7.5) * 0.14;
          slot.sprite.position.set(
            base.x + camRight.x * wiggle,
            base.y + slot.offsetY + t * 1.65,
            base.z + camRight.z * wiggle
          );
          slot.sprite.scale.setScalar(slot.baseScale * (0.75 + t * 0.35));
          slot.mat.opacity = t < 0.15 ? t / 0.15 : t > 0.6 ? 1 - (t - 0.6) / 0.4 : 0.92;
        } else if (slot.kind === 'sigh') {
          const dist = slot.forwardDist + t * 0.68;
          const fx = Math.sin(yaw) * dist;
          const fz = Math.cos(yaw) * dist;
          slot.sprite.position.set(base.x + fx, base.y + slot.offsetY - t * 0.18, base.z + fz);
          slot.sprite.scale.setScalar(slot.baseScale * (0.6 + t * 0.75));
          slot.mat.opacity = t > 0.45 ? 1 - (t - 0.45) / 0.55 : 0.88;
        }
      }
    }
  }

  function clear() {
    for (const list of Object.values(pools)) {
      for (let i = 0; i < list.length; i++) {
        list[i].active = false;
        list[i].sprite.visible = false;
      }
    }
  }

  function dispose() {
    clear();
    scene.remove(root);
    for (const tex of Object.values(textures)) {
      tex.dispose();
    }
    for (const list of Object.values(pools)) {
      for (let i = 0; i < list.length; i++) {
        list[i].mat.dispose();
      }
    }
  }

  return {
    spawnVeins,
    spawnGloom,
    keepSnotBubble,
    popSnot,
    spawnNosebleed,
    spawnSpirals,
    spawnSteamPuffs,
    spawnGhostSoul,
    spawnSighPuff,
    update,
    clear,
    dispose,
  };
}
