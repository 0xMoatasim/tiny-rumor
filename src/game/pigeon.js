import * as THREE from 'three';
import {
  createCartoonEyesRig,
  updateCartoonEyesRig,
} from './scene.js';
import { getFootprintPush } from './navgrid.js';
import { recordDefense, applyOffensePenalty, awardChaosBonus } from './state.js';

function pointOverPerch(x, z, perch) {
  if (perch.shape === 'circle') {
    const dx = x - perch.x;
    const dz = z - perch.z;
    return dx * dx + dz * dz <= perch.radius * perch.radius;
  }
  const dx = x - perch.x;
  const dz = z - perch.z;
  const lx = dx * perch.cosY - dz * perch.sinY;
  const lz = dx * perch.sinY + dz * perch.cosY;
  return Math.abs(lx) <= perch.halfW && Math.abs(lz) <= perch.halfD;
}

/**
 * Builds a wing hinged strictly from the shoulder (0,0,0) extending outward along side * X.
 */
function buildShoulderWing(side, wingMat, tipMat) {
  const pivot = new THREE.Group();
  pivot.position.set(side * 0.34, 0.54, 0.05);

  // Inner shoulder covert extending outward
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), wingMat);
  inner.scale.set(1.28, 0.36, 0.85);
  inner.position.set(side * 0.22, 0, -0.04);
  inner.castShadow = true;
  pivot.add(inner);

  // Mid wing span
  const mid = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), wingMat);
  mid.scale.set(1.35, 0.26, 0.72);
  mid.position.set(side * 0.42, -0.01, -0.09);
  mid.castShadow = true;
  pivot.add(mid);

  // Layered primary flight feather tips
  for (let i = 0; i < 3; i++) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), tipMat);
    tip.scale.set(1.45 - i * 0.14, 0.18, 0.42);
    tip.position.set(side * (0.58 - i * 0.07), -0.015, -0.04 - i * 0.09);
    tip.rotation.y = side * -0.18;
    tip.castShadow = true;
    pivot.add(tip);
  }

  return pivot;
}

/**
 * Builds a crisp low-poly 3D wax-sealed parchment envelope (shared between Menu & aerial gameplay).
 */
export function createEnvelopeMesh(scale = 1) {
  const grp = new THREE.Group();
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xfaf3e3,
    roughness: 0.72,
    metalness: 0.02,
  });
  const flapMat = new THREE.MeshStandardMaterial({
    color: 0xf3e8d0,
    roughness: 0.76,
    metalness: 0.02,
  });
  const foldMat = new THREE.MeshStandardMaterial({
    color: 0xd6c7ac,
    roughness: 0.85,
  });
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.18,
    roughness: 0.28,
    metalness: 0.12,
  });
  const waxRimMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.32,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.026, 0.24), paperMat);
  body.castShadow = true;
  body.receiveShadow = true;
  grp.add(body);

  // Crisp subtle top triangular flap layer + V-fold crease lines
  const topFlap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.01, 0.13), flapMat);
  topFlap.position.set(0, 0.015, -0.05);
  grp.add(topFlap);

  for (const side of [-1, 1]) {
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.008, 0.01), foldMat);
    crease.position.set(side * 0.088, 0.019, -0.045);
    crease.rotation.y = side * 0.56;
    grp.add(crease);

    const botCrease = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.006, 0.008), foldMat);
    botCrease.position.set(side * 0.095, 0.015, 0.055);
    botCrease.rotation.y = -side * 0.5;
    grp.add(botCrease);
  }

  // Glossy crimson-red circular wax seal embossed in the center
  const waxDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.018, 16), waxMat);
  waxDisc.position.set(0, 0.024, 0.012);
  grp.add(waxDisc);

  const waxInner = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 6, 14), waxRimMat);
  waxInner.rotation.x = Math.PI * 0.5;
  waxInner.position.set(0, 0.032, 0.012);
  grp.add(waxInner);

  if (scale !== 1) grp.scale.setScalar(scale);
  return grp;
}

/**
 * Builds the plump stylized procedural 3D pigeon visual rig
 * (shared between gameplay player and the minimalist Main Menu studio scene).
 */
export function createPigeonVisualRig() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const slateMat = new THREE.MeshStandardMaterial({ color: 0x7e91ab, roughness: 0.68 });
  const darkSlateMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 });
  const chestMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.76 });
  const neckMat = new THREE.MeshStandardMaterial({
    color: 0x14b8a6,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.28,
    roughness: 0.28,
    metalness: 0.35,
  });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.55 });

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 14), slateMat);
  torso.scale.set(0.95, 0.9, 1.26);
  torso.position.set(0, 0.44, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 12), chestMat);
  chest.scale.set(0.9, 0.88, 0.95);
  chest.position.set(0, 0.46, 0.17);
  bodyPivot.add(chest);

  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.38, -0.44);
  tailGroup.rotation.x = 0.26;
  for (const ang of [-0.24, 0, 0.24]) {
    const feather = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), darkSlateMat);
    feather.scale.set(0.62, 0.22, 1.55);
    feather.position.set(Math.sin(ang) * 0.14, 0, -0.14);
    feather.rotation.y = ang;
    feather.castShadow = true;
    tailGroup.add(feather);
  }
  bodyPivot.add(tailGroup);

  const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.068, 10, 18), neckMat);
  neckRing.rotation.x = Math.PI * 0.46;
  neckRing.position.set(0, 0.69, 0.2);
  bodyPivot.add(neckRing);

  // Expressive Head + Beak + Real 3D Dynamic Eyes
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.74, 0.23);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), slateMat);
  head.position.set(0, 0.12, 0.03);
  head.castShadow = true;
  headPivot.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 10), beakMat);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, 0.1, 0.28);
  headPivot.add(beak);

  const eyeRig = createCartoonEyesRig({
    eyeRadius: 0.06,
    spacing: 0.145,
    eyeY: 0.165,
    eyeZ: 0.165,
    splayYaw: 0.42,
    hasBrows: true,
    browColor: 0x334155,
  });
  headPivot.add(eyeRig.group);

  // Miniature Cartoon "Deal With It" Sunglasses (hidden by default)
  const sunglassesGroup = new THREE.Group();
  sunglassesGroup.visible = false;
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.25,
    metalness: 0.45,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x020617,
    emissive: 0x1e293b,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.7,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.035), frameMat);
  bridge.position.set(0, 0.185, 0.265);
  sunglassesGroup.add(bridge);

  for (const side of [-1, 1]) {
    const lensWrap = new THREE.Group();
    lensWrap.position.set(side * 0.165, 0.17, 0.215);
    lensWrap.rotation.y = side * 0.44;

    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.096, 0.03), frameMat);
    lensWrap.add(rim);

    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.072, 0.036), lensMat);
    lensWrap.add(lens);

    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.055, 0.042), glintMat);
    glint.position.set(-0.02, 0.004, 0);
    glint.rotation.z = -0.45;
    lensWrap.add(glint);

    sunglassesGroup.add(lensWrap);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.24), frameMat);
    arm.position.set(side * 0.225, 0.175, 0.075);
    sunglassesGroup.add(arm);
  }
  headPivot.add(sunglassesGroup);

  // Tiny Gleaming Golden Crown at 80%+ Town Panic
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 0.35, 0.02);
  crownGroup.visible = false;
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.72,
  });
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.07, 12), goldMat);
  crownGroup.add(crownBand);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 6), goldMat);
    spike.position.set(Math.cos(a) * 0.088, 0.065, Math.sin(a) * 0.088);
    crownGroup.add(spike);
  }
  const gem = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.5 })
  );
  gem.position.set(0, 0.02, 0.115);
  crownGroup.add(gem);
  headPivot.add(crownGroup);

  // Dedicated Shoulder-Hinged Wings
  const leftWingPivot = buildShoulderWing(-1, slateMat, darkSlateMat);
  const rightWingPivot = buildShoulderWing(1, slateMat, darkSlateMat);
  bodyPivot.add(leftWingPivot, rightWingPivot);

  // Pattering Pink Feet
  const footLeftPivot = new THREE.Group();
  footLeftPivot.position.set(-0.13, 0.14, 0.04);
  const footLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.17), pinkMat);
  footLeft.position.set(0, -0.07, 0.03);
  footLeftPivot.add(footLeft);
  bodyPivot.add(footLeftPivot);

  const footRightPivot = new THREE.Group();
  footRightPivot.position.set(0.13, 0.14, 0.04);
  const footRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.17), pinkMat);
  footRight.position.set(0, -0.07, 0.03);
  footRightPivot.add(footRight);
  bodyPivot.add(footRightPivot);

  return {
    root,
    bodyPivot,
    headPivot,
    eyeRig,
    sunglassesGroup,
    crownGroup,
    leftWingPivot,
    rightWingPivot,
    footLeftPivot,
    footRightPivot,
  };
}

/**
 * Plump stylized pigeon with true shoulder-hinged wing animation rig,
 * contextual 3D feathers, "Deal With It" sunglasses + 80% crown,
 * living 3D cartoon eyes, 3D flight, and Left-Click rival scare-away.
 */
export function createPigeonPlayer(scene, level, manpu = null) {
  const {
    root,
    bodyPivot,
    headPivot,
    eyeRig,
    sunglassesGroup,
    crownGroup,
    leftWingPivot,
    rightWingPivot,
    footLeftPivot,
    footRightPivot,
  } = createPigeonVisualRig();

  // Landing Shadow Ring
  const landingShadowGroup = new THREE.Group();
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 24),
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  landingShadowGroup.add(shadowDisc);

  const shadowOutline = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.48, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  shadowOutline.rotation.x = -Math.PI / 2;
  landingShadowGroup.add(shadowOutline);
  scene.add(landingShadowGroup);

  // 3D Ground Aiming Ring (Right Click)
  const aimGroup = new THREE.Group();
  aimGroup.visible = false;
  const aimOuter = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.38, 32),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  aimOuter.rotation.x = -Math.PI / 2;
  aimGroup.add(aimOuter);

  const aimInner = new THREE.Mesh(
    new THREE.CircleGeometry(0.34, 20),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  aimInner.rotation.x = -Math.PI / 2;
  aimGroup.add(aimInner);
  scene.add(aimGroup);

  // Pooled 3D Wax-Sealed Rumor Letters for aerial Right-Click drops (zero runtime allocations)
  const letterPool = [];
  const letterShadowGeo = new THREE.CircleGeometry(0.24, 16);
  letterShadowGeo.rotateX(-Math.PI / 2);
  const letterShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const mesh = createEnvelopeMesh(1.15);
    mesh.visible = false;
    scene.add(mesh);
    const shadow = new THREE.Mesh(letterShadowGeo, letterShadowMat);
    shadow.visible = false;
    scene.add(shadow);
    letterPool.push({
      active: false,
      mesh,
      shadow,
      startPos: new THREE.Vector3(),
      endPos: new THREE.Vector3(),
      age: 0,
      duration: 0.28,
      kind: 'coo',
      targetNpc: null,
      cooCenter: { x: 0, y: 0, z: 0 },
      originY: 0,
      ctx: null,
    });
  }

  scene.add(root);

  const position = root.position;
  const velocity = new THREE.Vector3();
  const moveDir = new THREE.Vector3();
  const aimPoint = new THREE.Vector3();
  const crumbPullTarget = new THREE.Vector3();

  let facingYaw = Math.PI;
  let grounded = true;
  let jumpQueued = false;
  let peckTimer = 0;
  let wingFlareTimer = 0;
  let dashBurstTimer = 0;
  let dashCooldownTimer = 0;
  let idleRuffleTimer = 0;
  let nextIdleRuffleIn = 3.5;
  let climbFeatherAccum = 0;
  let dashFeatherAccum = 0;
  let flapAudioAccum = 0;
  let flightFlapAccum = 0;
  let walkCycle = 0;
  let squashY = 1;
  let bankAngle = 0;
  let pitchAngle = 0;
  let lockedNpc = null;
  let bossModeUnlocked = false;
  let crownUnlocked = false;
  let sunglassesFlexTimer = 0;
  let sunglassesSlideTimer = 0;
  let perchedNpc = null;
  let tumbleTimer = 0;
  let crumbPullTimer = 0;
  let lessonBotherCooldown = 0;
  let activeLevel = level;

  function setLevel(nextLevel) {
    activeLevel = nextLevel;
  }

  function reset(spawnOverride = null) {
    const spawn = spawnOverride || activeLevel.pigeonSpawn;
    position.set(spawn.x, spawn.y, spawn.z);
    velocity.set(0, 0, 0);
    facingYaw = spawnOverride ? 0.25 : Math.PI;
    root.rotation.set(0, facingYaw, 0);
    bodyPivot.rotation.set(0, 0, 0);
    grounded = true;
    jumpQueued = false;
    peckTimer = 0;
    wingFlareTimer = 0;
    dashBurstTimer = 0;
    dashCooldownTimer = 0;
    idleRuffleTimer = 0;
    nextIdleRuffleIn = 3.0;
    climbFeatherAccum = 0;
    dashFeatherAccum = 0;
    flapAudioAccum = 0;
    flightFlapAccum = 0;
    walkCycle = 0;
    squashY = 1;
    bankAngle = 0;
    pitchAngle = 0;
    lockedNpc = null;
    bossModeUnlocked = false;
    crownUnlocked = false;
    sunglassesFlexTimer = 0;
    sunglassesSlideTimer = 0;
    perchedNpc = null;
    tumbleTimer = 0;
    crumbPullTimer = 0;
    lessonBotherCooldown = 0;
    sunglassesGroup.visible = false;
    sunglassesGroup.position.y = 0;
    crownGroup.visible = false;
    aimGroup.visible = false;
    landingShadowGroup.visible = false;
    for (let i = 0; i < letterPool.length; i++) {
      letterPool[i].active = false;
      letterPool[i].mesh.visible = false;
      letterPool[i].shadow.visible = false;
      letterPool[i].ctx = null;
      letterPool[i].targetNpc = null;
    }
  }

  function triggerSunglassesFlex(duration = 3.5, { particles, audio } = {}) {
    const alreadyOn = bossModeUnlocked || sunglassesFlexTimer > 0;
    sunglassesFlexTimer = Math.max(sunglassesFlexTimer, duration);
    if (!alreadyOn) {
      sunglassesSlideTimer = 0.25;
      if (particles) particles.spawnImpactSparks(position, 0xfacc15);
      if (audio) audio.playDealWithItChord();
    }
  }

  function queueJump() {
    jumpQueued = true;
  }

  function triggerFlapDashBurst(particles, audio, camera = null) {
    if (dashCooldownTimer > 0) return false;
    if (perchedNpc) {
      perchedNpc = null;
      velocity.y = Math.max(velocity.y, 6.0);
    }
    const fwdX = Math.sin(facingYaw);
    const fwdZ = Math.cos(facingYaw);
    dashBurstTimer = 0.26;
    dashCooldownTimer = 1.0;
    velocity.x = fwdX * 22.0;
    velocity.z = fwdZ * 22.0;
    if (!grounded) {
      velocity.y = Math.max(velocity.y, 2.2);
    }
    squashY = 1.22;
    wingFlareTimer = 0.34;
    dashFeatherAccum = 0;
    if (camera && camera.triggerDashFovKick) {
      camera.triggerDashFovKick(0.26, 2.5);
    }
    audio.playFlap();
    // Occasion #2: F Flap-Dash boost drops 4-5 feathers trailing backward
    particles.spawnFeathers(position, 5, { x: fwdX, z: fwdZ });
    return true;
  }

  function applyKnockback(vx, vy, vz, tumbleDuration = 0.8, particles = null) {
    perchedNpc = null;
    grounded = false;
    velocity.set(vx, vy, vz);
    tumbleTimer = tumbleDuration;
    squashY = 0.72;
    if (particles) {
      // Occasion #4: Pounced/bumped by Barnaby or Captain Squawk (8-10 burst feathers)
      particles.spawnFeathers(position, 9, null);
    }
    if (manpu) {
      manpu.spawnSpirals(
        { position },
        { ownerId: 'pigeon', offsetY: 1.08, duration: Math.max(1.2, tumbleDuration + 0.45), scale: 0.34 }
      );
    }
  }

  function applyCrumbPull(targetPos, duration = 0.7) {
    crumbPullTarget.set(targetPos.x, 0, targetPos.z);
    crumbPullTimer = duration;
  }

  function updateAiming(isAiming, groundHitPoint, npcList, elapsed) {
    if (!isAiming) {
      aimGroup.visible = false;
      lockedNpc = null;
      return;
    }

    aimGroup.visible = true;
    const hit = groundHitPoint || {
      x: position.x + Math.sin(facingYaw) * 4,
      y: 0,
      z: position.z + Math.cos(facingYaw) * 4,
    };
    const dx = hit.x - position.x;
    const dz = hit.z - position.z;
    const dist = Math.hypot(dx, dz);
    const maxAimRange = 13.5;
    if (dist > maxAimRange && dist > 0.001) {
      aimPoint.set(
        position.x + (dx / dist) * maxAimRange,
        0.06,
        position.z + (dz / dist) * maxAimRange
      );
    } else {
      aimPoint.set(hit.x, 0.06, hit.z);
    }

    let bestNpc = null;
    let bestD = 2.45;
    for (let i = 0; i < npcList.length; i++) {
      const npc = npcList[i];
      const nd = Math.hypot(npc.position.x - aimPoint.x, npc.position.z - aimPoint.z);
      const pigeonHorizDist = Math.hypot(npc.position.x - position.x, npc.position.z - position.z);
      if (nd < bestD && pigeonHorizDist <= 10.5 && position.y <= 5.5) {
        bestD = nd;
        bestNpc = npc;
      }
    }

    lockedNpc = bestNpc;
    if (lockedNpc) {
      aimGroup.position.set(lockedNpc.position.x, 0.06, lockedNpc.position.z);
      aimOuter.material.color.setHex(0xfacc15);
      aimInner.material.color.setHex(0xfacc15);
      const pulse = 1.0 + Math.sin(elapsed * 12) * 0.1;
      aimGroup.scale.setScalar(pulse);
    } else {
      aimGroup.position.copy(aimPoint);
      aimOuter.material.color.setHex(0x38bdf8);
      aimInner.material.color.setHex(0x38bdf8);
      aimGroup.scale.setScalar(0.95 + Math.sin(elapsed * 6) * 0.05);
    }
  }

  function executeWhisperImpact(target, { particles, audio, camera, npcs, state, ui, rivals }, originPos) {
    state.stats.whispers += 1;
    audio.playWhisper();
    particles.spawnImpactSparks(target.position, 0xfacc15);
    const hadViral = npcs.whisperToNpc(target, 1, { particles, audio, camera, state, ui });
    if (hadViral === 'viral') {
      triggerSunglassesFlex(3.5, { particles, audio });
    }
    if (rivals) rivals.notifyPlayerCommotion(target.position, originPos, audio);
    ui.showToast('Whispered Tier 1 rumor!');
    return 'whisper';
  }

  function executeCooImpact(
    cooCenter,
    { particles, audio, camera, npcs, state, ui, rivals, props },
    originPos,
    launchY
  ) {
    state.stats.coos += 1;
    audio.playCoo();

    if (props && props.triggerMicBroadcast(cooCenter, { particles, camera, audio, npcs, ui, state })) {
      if (rivals) rivals.notifyPlayerCommotion(cooCenter, originPos, audio);
      return 'rallymic';
    }

    particles.spawnShockwave(cooCenter, 0x38bdf8, 11.2, 0.62);
    const affected = npcs.triggerCuriosity(cooCenter, 11.2, 'coo', audio);
    if (rivals) {
      if (launchY > 4.2) rivals.notifyAerialCoo(originPos, audio);
      rivals.notifyPlayerCommotion(cooCenter, originPos, audio);
    }
    if (affected > 0) {
      ui.showToast(`COO! ${affected} citizen${affected > 1 ? 's' : ''} curious!`);
    } else {
      ui.showToast('COO! (Aim closer to citizens to lure them)');
    }
    return 'coo';
  }

  function acquireAerialLetter() {
    for (let i = 0; i < letterPool.length; i++) {
      if (!letterPool[i].active) return letterPool[i];
    }
    return letterPool[0];
  }

  function updateAerialLetters(dt) {
    for (let i = 0; i < letterPool.length; i++) {
      const l = letterPool[i];
      if (!l.active) continue;
      l.age += dt;
      const t = Math.min(1, l.age / l.duration);
      const easeT = 1 - Math.pow(1 - t, 1.4);

      const flutterX = Math.sin(t * Math.PI * 4.5) * 0.16 * (1 - t);
      const arcY = Math.sin(t * Math.PI) * 0.32;
      l.mesh.position.set(
        THREE.MathUtils.lerp(l.startPos.x, l.endPos.x, easeT) + flutterX,
        THREE.MathUtils.lerp(l.startPos.y, l.endPos.y, t * t * 0.35 + t * 0.65) + arcY,
        THREE.MathUtils.lerp(l.startPos.z, l.endPos.z, easeT)
      );
      l.mesh.rotation.set(
        Math.sin(t * Math.PI * 5.2) * 0.42,
        t * Math.PI * 1.4,
        Math.cos(t * Math.PI * 4.5) * 0.48
      );

      l.shadow.position.set(l.mesh.position.x, 0.04, l.mesh.position.z);
      l.shadow.scale.setScalar(0.65 + t * 0.55);

      if (t >= 1) {
        l.active = false;
        l.mesh.visible = false;
        l.shadow.visible = false;
        const ctx = l.ctx;
        const landPos = l.endPos;
        if (ctx) {
          ctx.audio.playPaperPop();
          ctx.particles.spawnImpactSparks(landPos, l.kind === 'whisper' ? 0xfacc15 : 0x38bdf8);
          if (ctx.particles.spawnPaperFlurry) {
            ctx.particles.spawnPaperFlurry(landPos, 4);
          }
          if (l.kind === 'whisper' && l.targetNpc) {
            executeWhisperImpact(l.targetNpc, ctx, position);
          } else {
            executeCooImpact(l.cooCenter, ctx, position, l.originY);
          }
        }
        l.ctx = null;
        l.targetNpc = null;
      }
    }
  }

  function fireAimedAction(actionCtx) {
    const { audio } = actionCtx;
    aimGroup.visible = false;
    const isAerial = position.y > 1.6;
    const target = lockedNpc;
    lockedNpc = null;

    if (isAerial) {
      const destX = target ? target.position.x : aimGroup.position.x;
      const destZ = target ? target.position.z : aimGroup.position.z;
      facingYaw = Math.atan2(destX - position.x, destZ - position.z);
      peckTimer = 0.18;
      squashY = 1.18;
      audio.playPaperTap();

      const slot = acquireAerialLetter();
      slot.active = true;
      slot.age = 0;
      slot.duration = 0.28;
      slot.kind = target ? 'whisper' : 'coo';
      slot.targetNpc = target;
      slot.cooCenter = { x: destX, y: 0, z: destZ };
      slot.originY = position.y;
      slot.ctx = actionCtx;
      slot.startPos.set(
        position.x + Math.sin(facingYaw) * 0.24,
        position.y + 0.52,
        position.z + Math.cos(facingYaw) * 0.24
      );
      slot.endPos.set(destX, 0.08, destZ);
      slot.mesh.position.copy(slot.startPos);
      slot.mesh.visible = true;
      slot.shadow.position.set(slot.startPos.x, 0.04, slot.startPos.z);
      slot.shadow.visible = true;
      return target ? 'whisper' : 'coo';
    }

    if (target) {
      peckTimer = 0.18;
      facingYaw = Math.atan2(target.position.x - position.x, target.position.z - position.z);
      return executeWhisperImpact(target, actionCtx, position);
    }

    squashY = 1.24;
    const cooCenter = { x: aimGroup.position.x, y: 0, z: aimGroup.position.z };
    return executeCooImpact(cooCenter, actionCtx, position, position.y);
  }

  function triggerPeck({ props, particles, camera, audio, npcs, state, ui, rivals, ambientLessonArea }) {
    peckTimer = 0.24;
    squashY = 0.84;

    // Prioritize closest rival (<= 4.2 units), interactive prop (<= 2.75 units), ambient lesson, or citizen
    const rivalHit = rivals ? rivals.findNearestScareTarget(position, 4.2) : null;
    const propHit = props.getNearestInteractable(position, 2.75);
    const citizenHit = npcs ? npcs.findNearestCitizen(position, 2.35) : null;

    const rivalDist = rivalHit ? rivalHit.dist : Infinity;
    const propDist = propHit
      ? Math.hypot(propHit.position.x - position.x, propHit.position.z - position.z)
      : Infinity;

    if (rivalHit && rivalDist <= propDist + 0.5) {
      const targetPos = rivalHit.actor.position;
      const isDefense = Boolean(rivalHit.actor.isThreateningPlayer);
      facingYaw = Math.atan2(targetPos.x - position.x, targetPos.z - position.z);
      wingFlareTimer = 0.36;
      // Occasion #3: Left Click scare-pecking a rival drops 2-3 feathers
      particles.spawnFeathers(position, 3, { x: Math.sin(facingYaw), z: Math.cos(facingYaw) });
      rivals.scareAwayRival(rivalHit.actor, position, {
        particles,
        audio,
        ui,
        camera,
        wasDefense: isDefense,
      });
      if (isDefense) {
        audio.playDefenseWhoosh();
        recordDefense(state, targetPos);
        if (camera?.triggerVibration) {
          camera.triggerVibration({ intensity: 0.22, duration: 0.14, hapticMs: 24 });
        }
      } else {
        audio.playOffenseBuzz();
        applyOffensePenalty(state, targetPos);
        if (camera?.triggerVibration) {
          camera.triggerVibration({ intensity: 0.16, duration: 0.18, hapticMs: 25, uiTarget: 'score' });
        }
      }
      state.stats.sabotages += 1;
      return true;
    }

    if (propHit) {
      facingYaw = Math.atan2(propHit.position.x - position.x, propHit.position.z - position.z);
      const acted = props.peckProp(propHit, { particles, camera, audio, npcs, ui, state });
      if (acted) {
        state.stats.sabotages += 1;
        if (rivals) rivals.notifyPlayerCommotion(propHit.position, position, audio);
        return true;
      }
    }

    if (
      ambientLessonArea &&
      lessonBotherCooldown <= 0 &&
      position.y < 2.4 &&
      Math.hypot(position.x - ambientLessonArea.x, position.z - ambientLessonArea.z) <= ambientLessonArea.radius + 0.9
    ) {
      lessonBotherCooldown = 2.4;
      ambientLessonArea.bother();
      audio.playOffenseBuzz();
      applyOffensePenalty(state, { x: ambientLessonArea.x, y: 0.7, z: ambientLessonArea.z });
      if (camera?.triggerVibration) {
        camera.triggerVibration({ intensity: 0.16, duration: 0.18, hapticMs: 25, uiTarget: 'score' });
      }
      particles.spawnImpactSparks({ x: ambientLessonArea.x, y: 0.8, z: ambientLessonArea.z }, 0xef4444);
      ui.showToast('RUDE (-100)! Don’t bother the kids’ outdoor lesson!');
      return true;
    }

    if (citizenHit) {
      const npc = citizenHit.npc;
      facingYaw = Math.atan2(npc.position.x - position.x, npc.position.z - position.z);
      const outcome = npcs.annoyByPlayer(npc, position, { audio, particles, ui });
      if (outcome === 'headphones') {
        awardChaosBonus(state, 50, 'SMART HERD', npc.position, '#38bdf8');
        if (camera?.triggerVibration) {
          camera.triggerVibration({ intensity: 0.14, duration: 0.1, hapticMs: 18 });
        }
        ui.showToast('HEADPHONES OFF (+50)! Now they can hear your rumors!');
      } else if (outcome === 'penalized') {
        audio.playOffenseBuzz();
        applyOffensePenalty(state, npc.position);
        if (camera?.triggerVibration) {
          camera.triggerVibration({ intensity: 0.16, duration: 0.18, hapticMs: 25, uiTarget: 'score' });
        }
        ui.showToast('RUDE (-100)! Don’t peck peaceful citizens!');
      }
      return true;
    }

    audio.playPeck();
    particles.spawnImpactSparks(
      {
        x: position.x + Math.sin(facingYaw) * 0.55,
        y: position.y,
        z: position.z + Math.cos(facingYaw) * 0.55,
      },
      0xffffff
    );
    return false;
  }

  function findSupportBelow(x, z, maxY, perches, npcList) {
    let bestY = 0;
    for (let i = 0; i < perches.length; i++) {
      const perch = perches[i];
      if (perch.y > bestY && perch.y <= maxY && pointOverPerch(x, z, perch)) {
        bestY = perch.y;
      }
    }
    for (let i = 0; i < npcList.length; i++) {
      const npc = npcList[i];
      const npcHeadY = npc.isSeated ? 1.5 : 1.72;
      if (npcHeadY > bestY && npcHeadY <= maxY) {
        const d = Math.hypot(x - npc.position.x, z - npc.position.z);
        if (d < 0.55) {
          bestY = npcHeadY;
        }
      }
    }
    return bestY;
  }

  function updateSunglassesAndCrown(dt, panicPct, particles, audio, ui) {
    if (!bossModeUnlocked && panicPct >= 75) {
      bossModeUnlocked = true;
      sunglassesSlideTimer = 0.25;
      audio.playDealWithItChord();
      // Occasion #5: Entering Boss Mode (75%+ panic) drops 3-4 celebratory feathers
      particles.spawnFeathers(position, 4, null);
      particles.spawnImpactSparks(position, 0xfacc15);
      ui.showToast('75% PANIC! BOSS MODE SUNGLASSES ACTIVATED!');
    }

    if (!crownUnlocked && panicPct >= 80) {
      crownUnlocked = true;
      crownGroup.visible = true;
      audio.playCrownUnlock();
      particles.spawnConfetti(position, 18);
      ui.showToast('80% PANIC! PIGEON OVERLORD CROWN UNLOCKED!');
    }
    if (crownUnlocked) {
      crownGroup.rotation.y += dt * 1.4;
    }

    if (sunglassesFlexTimer > 0) {
      sunglassesFlexTimer = Math.max(0, sunglassesFlexTimer - dt);
    }

    const showShades = bossModeUnlocked || sunglassesFlexTimer > 0;
    sunglassesGroup.visible = showShades;
    if (showShades) {
      if (sunglassesSlideTimer > 0) {
        sunglassesSlideTimer = Math.max(0, sunglassesSlideTimer - dt);
        const progress = 1 - sunglassesSlideTimer / 0.25;
        const eased = 1 - Math.pow(1 - progress, 3);
        sunglassesGroup.position.y = (1 - eased) * 0.26;
      } else {
        sunglassesGroup.position.y = 0;
      }
    }
  }

  function update(
    dt,
    elapsed,
    {
      keys,
      cameraYaw,
      perches,
      particles,
      audio,
      panicPct,
      ui,
      npcs,
      props,
      camera,
      state,
      ambientLessonArea,
      mouseX = 0,
      mouseY = 0,
    }
  ) {
    updateAerialLetters(dt);
    updateSunglassesAndCrown(dt, panicPct, particles, audio, ui);

    if (tumbleTimer > 0) tumbleTimer = Math.max(0, tumbleTimer - dt);
    if (lessonBotherCooldown > 0) lessonBotherCooldown = Math.max(0, lessonBotherCooldown - dt);
    if (wingFlareTimer > 0) wingFlareTimer = Math.max(0, wingFlareTimer - dt);
    if (dashBurstTimer > 0) dashBurstTimer = Math.max(0, dashBurstTimer - dt);
    if (dashCooldownTimer > 0) dashCooldownTimer = Math.max(0, dashCooldownTimer - dt);

    let forward = 0;
    let right = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) forward += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) forward -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) right += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) right -= 1;

    const camFwdX = -Math.sin(cameraYaw);
    const camFwdZ = -Math.cos(cameraYaw);
    const camRightX = Math.cos(cameraYaw);
    const camRightZ = -Math.sin(cameraYaw);

    moveDir.set(camFwdX * forward + camRightX * right, 0, camFwdZ * forward + camRightZ * right);
    const isMoving = moveDir.lengthSq() > 0.001;
    if (isMoving) moveDir.normalize();

    const isDashing = dashBurstTimer > 0;
    const isClimbing = keys.has('Space');
    const isDiving = !grounded && keys.has('KeyC');

    // Allow holding F to re-trigger Flap-Dash immediately once 0.9s cooldown completes
    if (keys.has('KeyF') && dashCooldownTimer <= 0 && tumbleTimer <= 0) {
      triggerFlapDashBurst(particles, audio, camera);
    }

    if (perchedNpc && (jumpQueued || isDashing || isClimbing)) {
      perchedNpc = null;
    }

    if (perchedNpc) {
      const npcHeadY = perchedNpc.isSeated ? 1.5 : 1.72;
      position.set(perchedNpc.position.x, npcHeadY, perchedNpc.position.z);
      velocity.set(0, 0, 0);
      grounded = true;
      perchedNpc.headPerchTimer += dt;
      if (perchedNpc.headPerchTimer >= 1.45) {
        const shooed = perchedNpc;
        perchedNpc = null;
        grounded = false;
        velocity.y = 6.2;
        velocity.x = (Math.random() - 0.5) * 4.5;
        velocity.z = (Math.random() - 0.5) * 4.5;
        npcs.shooHeadPerch(shooed, { audio, particles, ui });
      }
    } else {
      if (crumbPullTimer > 0) {
        crumbPullTimer = Math.max(0, crumbPullTimer - dt);
        const dx = crumbPullTarget.x - position.x;
        const dz = crumbPullTarget.z - position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.15 && !isDashing) {
          velocity.x += (dx / d) * 18 * dt;
          velocity.z += (dz / d) * 18 * dt;
        }
      }

      const isGliding = !grounded && !isClimbing && !isDiving && tumbleTimer <= 0;
      const dashDirX = Math.sin(facingYaw);
      const dashDirZ = Math.cos(facingYaw);

      let targetSpeed = 0;
      let dirX = moveDir.x;
      let dirZ = moveDir.z;

      if (tumbleTimer > 0) {
        targetSpeed = 0;
      } else if (isDashing) {
        targetSpeed = 22.0; // Snappy 22 units/sec Flap-Dash burst
        dirX = isMoving ? moveDir.x : dashDirX;
        dirZ = isMoving ? moveDir.z : dashDirZ;
      } else if (isGliding) {
        targetSpeed = 13.5; // Smooth 13.5 units/sec mid-air soar/glide cruise
        dirX = isMoving ? moveDir.x : Math.sin(facingYaw);
        dirZ = isMoving ? moveDir.z : Math.cos(facingYaw);
      } else if (isMoving) {
        targetSpeed = grounded ? 8.5 : 13.5; // Balanced 8.5 u/s ground trot
      }

      // Smooth exponential acceleration & deceleration damping (zero snappy velocity jumps)
      const accelRate = isDashing ? 22 : grounded ? (isMoving ? 15 : 14) : 8.5;
      const velDamp = 1 - Math.exp(-accelRate * dt);
      if (tumbleTimer <= 0) {
        velocity.x += (dirX * targetSpeed - velocity.x) * velDamp;
        velocity.z += (dirZ * targetSpeed - velocity.z) * velDamp;
      }

      let steerDelta = 0;
      if ((isMoving || isDashing) && tumbleTimer <= 0) {
        const desiredYaw = Math.atan2(dirX, dirZ);
        let diff = desiredYaw - facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        steerDelta = diff;
        facingYaw += diff * (1 - Math.exp(-(grounded ? 15 : 10) * dt));
      }

      const maxAltitude = 16.0;
      if (jumpQueued) {
        jumpQueued = false;
        if (grounded) {
          velocity.y = 8.8;
          grounded = false;
          squashY = 1.24;
          audio.playFlap();
          particles.spawnFeathers(position, 2, moveDir);
        } else if (position.y < maxAltitude) {
          velocity.y = Math.min(9.5, Math.max(velocity.y + 5.2, 8.0));
          audio.playFlap();
          particles.spawnFeathers(position, 1, moveDir);
        }
      }

      if (!grounded && isClimbing && tumbleTimer <= 0) {
        if (position.y < maxAltitude) {
          velocity.y = Math.min(9.5, velocity.y + 30 * dt); // Steady 9.5 u/s upward climb
        } else {
          velocity.y = Math.min(0, velocity.y);
        }
        flightFlapAccum += dt;
        climbFeatherAccum += dt;
        if (flightFlapAccum >= 0.2) {
          flightFlapAccum = 0;
          audio.playFlap();
        }
        if (climbFeatherAccum >= 0.44) {
          climbFeatherAccum = 0;
          particles.spawnFeathers(position, 1, moveDir);
        }
      } else if (isDiving && tumbleTimer <= 0) {
        velocity.y = Math.max(-13.5, velocity.y - 42 * dt); // Controlled -13.5 u/s swoop-dive
      } else if (!grounded && tumbleTimer <= 0) {
        velocity.y += (-1.35 - velocity.y) * Math.min(1, 5.5 * dt);
      } else {
        velocity.y -= 28 * dt;
      }

      const prevY = position.y;
      const prevVy = velocity.y;
      position.x += velocity.x * dt;
      position.z += velocity.z * dt;
      position.y += velocity.y * dt;

      const halfW = activeLevel.plaza.width * 0.5 - activeLevel.plaza.boundaryPadding;
      const halfD = activeLevel.plaza.depth * 0.5 - activeLevel.plaza.boundaryPadding;
      if (position.x <= -halfW) {
        position.x = -halfW;
        if (velocity.x < 0) velocity.x = 0;
      } else if (position.x >= halfW) {
        position.x = halfW;
        if (velocity.x > 0) velocity.x = 0;
      }
      if (position.z <= -halfD) {
        position.z = -halfD;
        if (velocity.z < 0) velocity.z = 0;
      } else if (position.z >= halfD) {
        position.z = halfD;
        if (velocity.z > 0) velocity.z = 0;
      }
      position.y = Math.min(position.y, maxAltitude + 0.5);

      // Smooth slide-along-normal clamping against building walls when below roof height
      if (props && position.y < 3.85) {
        const wallObstacles = props.getNavObstacles();
        for (let w = 0; w < wallObstacles.length; w++) {
          const ob = wallObstacles[w];
          if (!ob.isWall) continue;
          const hit = getFootprintPush(position.x, position.z, ob, 0.42);
          if (hit && hit.pen > 0) {
            position.x += hit.nx * hit.pen;
            position.z += hit.nz * hit.pen;
            const vn = velocity.x * hit.nx + velocity.z * hit.nz;
            if (vn < 0) {
              velocity.x -= vn * hit.nx;
              velocity.z -= vn * hit.nz;
            }
          }
        }
      }

      let supportY = 0;
      let landedNpc = null;

      for (let i = 0; i < perches.length; i++) {
        const perch = perches[i];
        if (perch.y > supportY && prevY >= perch.y - 0.25 && pointOverPerch(position.x, position.z, perch)) {
          supportY = perch.y;
        }
      }

      if (velocity.y <= 0.2 && npcs && tumbleTimer <= 0) {
        for (let i = 0; i < npcs.npcs.length; i++) {
          const npc = npcs.npcs[i];
          const npcHeadY = npc.isSeated ? 1.5 : 1.72;
          if (npcHeadY > supportY && prevY >= npcHeadY - 0.24) {
            const d = Math.hypot(position.x - npc.position.x, z - npc.position.z);
            if (d < 0.56) {
              supportY = npcHeadY;
              landedNpc = npc;
            }
          }
        }
      }

      if (position.y <= supportY) {
        if (!grounded && prevVy < -3.5) {
          squashY = 0.74;
          // Occasion #3: Fast C swoop-landing impact drops 2-3 feathers
          if (prevVy < -7.5) {
            particles.spawnFeathers(position, 3, moveDir);
          }
        }
        position.y = supportY;
        velocity.y = 0;
        grounded = true;
        if (landedNpc) {
          const isNewStomp = perchedNpc !== landedNpc;
          perchedNpc = landedNpc;
          if (isNewStomp && state) {
            if (landedNpc.hasHeadphones && !landedNpc.headphonesKnockedOff) {
              npcs.annoyByPlayer(landedNpc, position, { audio, particles, ui });
              awardChaosBonus(state, 50, 'SMART HERD', landedNpc.position, '#38bdf8');
              if (camera?.triggerVibration) {
                camera.triggerVibration({ intensity: 0.14, duration: 0.1, hapticMs: 18 });
              }
              ui.showToast('HEADPHONES OFF (+50)! Now they can hear your rumors!');
            } else if (landedNpc.stompPenaltyCooldown <= 0) {
              landedNpc.stompPenaltyCooldown = 3.0;
              audio.playOffenseBuzz();
              applyOffensePenalty(state, landedNpc.position);
              if (camera?.triggerVibration) {
                camera.triggerVibration({ intensity: 0.16, duration: 0.18, hapticMs: 25, uiTarget: 'score' });
              }
              ui.showToast('RUDE (-100)! Quit head-stomping peaceful citizens!');
            } else {
              ui.showToast('Perched on a citizen’s head! Hold on!');
            }
          } else {
            ui.showToast('Perched on a citizen’s head! Hold on!');
          }
        }
      } else if (position.y > supportY + 0.08) {
        grounded = false;
      }

      if (
        state &&
        ambientLessonArea &&
        lessonBotherCooldown <= 0 &&
        position.y < 1.45 &&
        Math.hypot(position.x - ambientLessonArea.x, position.z - ambientLessonArea.z) < ambientLessonArea.radius - 0.1
      ) {
        lessonBotherCooldown = 3.0;
        ambientLessonArea.bother();
        audio.playOffenseBuzz();
        applyOffensePenalty(state, { x: ambientLessonArea.x, y: 0.7, z: ambientLessonArea.z });
        if (camera?.triggerVibration) {
          camera.triggerVibration({ intensity: 0.16, duration: 0.18, hapticMs: 25, uiTarget: 'score' });
        }
        ui.showToast('RUDE (-100)! Don’t crash the kids’ outdoor lesson!');
      }

      const desiredBank = !grounded ? THREE.MathUtils.clamp(-steerDelta * 0.85, -0.58, 0.58) : 0;
      const desiredPitch = isDiving ? 0.52 : isClimbing && !grounded ? -0.22 : 0;
      bankAngle += (desiredBank - bankAngle) * Math.min(1, dt * 8);
      pitchAngle += (desiredPitch - pitchAngle) * Math.min(1, dt * 10);
    }

    // Discrete F Flap-Dash pulse if held continuously
    if (isDashing) {
      dashFeatherAccum += dt;
      flapAudioAccum += dt;
      if (dashFeatherAccum >= 0.45) {
        dashFeatherAccum = 0;
        particles.spawnFeathers(position, 4, moveDir);
      }
      if (flapAudioAccum >= 0.22) {
        flapAudioAccum = 0;
        audio.playFlap();
      }
      if (props) {
        props.triggerNearbyFlapInteractions(position, { particles, camera, audio, npcs, ui, state });
      }
    }

    // Project Landing Shadow Ring onto exact surface below
    const shadowY = findSupportBelow(position.x, position.z, position.y + 0.25, perches, npcs ? npcs.npcs : []);
    const altAbove = Math.max(0, position.y - shadowY);
    landingShadowGroup.visible = true;
    landingShadowGroup.position.set(position.x, shadowY + 0.03, position.z);
    landingShadowGroup.scale.setScalar(1 + Math.min(1.1, altAbove * 0.14));
    shadowDisc.material.opacity = Math.max(0.12, 0.36 - altAbove * 0.025);
    shadowOutline.material.opacity = altAbove > 0.2 ? 0.58 : 0.2;

    // Expressive Procedural Animations & Dynamic Eyes
    root.rotation.y = facingYaw;
    squashY += (1 - squashY) * Math.min(1, dt * 12);
    const invXZ = 1 / Math.sqrt(Math.max(0.5, squashY));
    bodyPivot.scale.set(invXZ, squashY, invXZ);

    if (tumbleTimer > 0) {
      bodyPivot.rotation.z += dt * 14;
      bodyPivot.rotation.x += dt * 9;
    } else {
      bodyPivot.rotation.x = pitchAngle + (wingFlareTimer > 0 ? 0.24 : 0);
      const horizSpeed = Math.hypot(velocity.x, velocity.z);
      if (grounded && horizSpeed > 0.4) {
        walkCycle += dt * (isDashing ? 22 : 13);
        bodyPivot.rotation.z = Math.sin(walkCycle) * 0.1;
        headPivot.position.z = 0.23 + Math.max(0, Math.sin(walkCycle * 2)) * 0.09;
        headPivot.rotation.x = Math.sin(walkCycle * 2) * 0.14;
        footLeftPivot.rotation.x = Math.sin(walkCycle) * 0.65;
        footRightPivot.rotation.x = -Math.sin(walkCycle) * 0.65;
      } else {
        bodyPivot.rotation.z = bankAngle;
        headPivot.position.z = 0.23;
        headPivot.rotation.x = Math.sin(elapsed * 3.5) * 0.05;
        footLeftPivot.rotation.x = grounded ? 0 : 0.45;
        footRightPivot.rotation.x = grounded ? 0 : 0.45;
      }
    }

    if (peckTimer > 0) {
      peckTimer = Math.max(0, peckTimer - dt);
      const lunge = Math.sin((peckTimer / 0.24) * Math.PI);
      headPivot.rotation.x = lunge * 0.95;
      headPivot.position.z = 0.23 + lunge * 0.16;
    }

    // Living Pigeon Eye Movements (track cursor/movement, look down when diving!)
    updateCartoonEyesRig(eyeRig, dt, {
      gazeX: THREE.MathUtils.clamp(mouseX * 0.9 + (isMoving ? -steerDelta * 0.4 : 0), -1, 1),
      gazeY: isDiving ? -0.9 : THREE.MathUtils.clamp(mouseY * 0.6, -0.7, 0.7),
      widen: isDiving || wingFlareTimer > 0 ? 1.12 : 1.0,
      browAngle: wingFlareTimer > 0 || peckTimer > 0 ? -0.35 : 0,
      browLift: 0,
    });

    // Dedicated Shoulder-Hinged Wing Animation Rig (5 distinct states!)
    if (wingFlareTimer > 0 || isDashing) {
      // Fast double-beat wing-flare burst (F Flap-Dash & Left Click Scare-Peck)
      const beat = 0.38 + Math.sin(elapsed * 28) * 0.8;
      leftWingPivot.rotation.set(0.15, 0.12, -beat);
      rightWingPivot.rotation.set(0.15, -0.12, beat);
    } else if (isDiving) {
      // Swoop-Dive (C held): wings swept sharply backward and tucked against flanks
      leftWingPivot.rotation.set(-0.22, 1.32, 0.26);
      rightWingPivot.rotation.set(-0.22, -1.32, -0.26);
    } else if (!grounded && isClimbing) {
      // Hop & Climb (Space held/tapped): wide energetic rhythmic beats (-0.35 to +1.15 rad)
      const beat = 0.4 + Math.sin(elapsed * 15) * 0.75;
      leftWingPivot.rotation.set(0.08, 0.12, -beat);
      rightWingPivot.rotation.set(0.08, -0.12, beat);
    } else if (!grounded) {
      // Soar / Glide (Space released mid-air): extended wide horizontally + subtle tip wobble
      const tipWobble = Math.sin(elapsed * 5.2) * 0.08;
      leftWingPivot.rotation.set(0.04, 0.16, -0.08 - tipWobble);
      rightWingPivot.rotation.set(0.04, -0.16, 0.08 + tipWobble);
    } else {
      // Ground Idle / Waddle: folded neatly against body + breathing flex + occasional ruffle
      nextIdleRuffleIn -= dt;
      if (nextIdleRuffleIn <= 0) {
        idleRuffleTimer = 0.28;
        nextIdleRuffleIn = 3.2 + Math.random() * 2.5;
      }
      if (idleRuffleTimer > 0) idleRuffleTimer = Math.max(0, idleRuffleTimer - dt);
      const ruffle = idleRuffleTimer > 0 ? Math.sin(elapsed * 32) * 0.18 : 0;
      const breath = Math.sin(elapsed * 3.2) * 0.035;
      leftWingPivot.rotation.set(0.08, 1.18, 0.14 + breath + ruffle);
      rightWingPivot.rotation.set(0.08, -1.18, -0.14 - breath - ruffle);
    }
  }

  function setPerchedTitlePose(fountainTopPos, elapsed, mouseX = 0, mouseY = 0) {
    position.copy(fountainTopPos);
    facingYaw = 0.25 + Math.sin(elapsed * 0.45) * 0.1;
    root.rotation.set(0, facingYaw, 0);
    bodyPivot.rotation.set(0, 0, Math.sin(elapsed * 1.4) * 0.03);
    const puff = 1 + Math.sin(elapsed * 2.6) * 0.04;
    bodyPivot.scale.set(puff, 1 + Math.sin(elapsed * 3.0) * 0.025, puff);

    const targetHeadY = THREE.MathUtils.clamp(mouseX * 0.75, -0.85, 0.85);
    const targetHeadX = THREE.MathUtils.clamp(-mouseY * 0.42, -0.45, 0.45);
    headPivot.rotation.y += (targetHeadY - headPivot.rotation.y) * 0.12;
    headPivot.rotation.x += (targetHeadX - headPivot.rotation.x) * 0.12;
    headPivot.position.z = 0.23;

    updateCartoonEyesRig(eyeRig, 0.016, {
      gazeX: THREE.MathUtils.clamp(mouseX, -1, 1),
      gazeY: THREE.MathUtils.clamp(mouseY, -1, 1),
    });

    const shift = Math.pow(Math.max(0, Math.sin(elapsed * 1.2)), 6) * 0.22;
    leftWingPivot.rotation.set(0.08, 1.18 - shift, 0.14 - shift);
    rightWingPivot.rotation.set(0.08, -1.18 + shift, -0.14 + shift);
    footLeftPivot.rotation.x = 0;
    footRightPivot.rotation.x = 0;
    sunglassesGroup.visible = false;
    aimGroup.visible = false;
    landingShadowGroup.visible = false;
  }

  function setVictoryPose(elapsed) {
    // Always wear sunglasses & crown proudly during Victory celebration!
    sunglassesGroup.visible = true;
    sunglassesGroup.position.y = 0;
    crownGroup.visible = true;
    crownGroup.rotation.y = elapsed * 1.8;
    const beat = 0.35 + Math.sin(elapsed * 10) * 0.45;
    leftWingPivot.rotation.set(0.1, 0.2, -beat);
    rightWingPivot.rotation.set(0.1, -0.2, beat);
    bodyPivot.scale.set(1, 1 + Math.abs(Math.sin(elapsed * 5)) * 0.08, 1);
  }

  reset();

  return {
    root,
    position,
    velocity,
    setLevel,
    reset,
    queueJump,
    triggerFlapDashBurst,
    triggerSunglassesFlex,
    applyKnockback,
    applyCrumbPull,
    updateAiming,
    fireAimedAction,
    triggerPeck,
    update,
    setPerchedTitlePose,
    setVictoryPose,
  };
}
