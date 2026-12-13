import * as THREE from 'three';
import { createEnvelopeMesh, createPigeonVisualRig } from './pigeon.js';

function createCharTexture(text, color = '#facc15', stroke = '#ffffff', fontSpec = 'bold 84px Georgia, serif') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = fontSpec;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, 64, 66);
  ctx.fillStyle = color;
  ctx.fillText(text, 64, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSmileEyeTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(64, 84, 38, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStudioGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, 'rgba(255, 250, 236, 0.92)');
  grad.addColorStop(0.42, 'rgba(254, 245, 224, 0.45)');
  grad.addColorStop(1, 'rgba(235, 230, 220, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDustMoteTexture() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255, 252, 240, 0.95)');
  grad.addColorStop(0.5, 'rgba(253, 230, 175, 0.45)');
  grad.addColorStop(1, 'rgba(253, 230, 175, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFeatherProp() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, 8);
  ctx.quadraticCurveTo(56, 44, 44, 102);
  ctx.quadraticCurveTo(32, 118, 20, 102);
  ctx.quadraticCurveTo(8, 44, 32, 8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(32, 14);
  ctx.lineTo(32, 120);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.3),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  mesh.visible = false;
  return { mesh, tex };
}

function createLightbulbProp() {
  const grp = new THREE.Group();
  grp.visible = false;

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.35,
    roughness: 0.18,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.75,
    roughness: 0.25,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), bulbMat);
  globe.position.y = 0.08;
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.08, 10), brassMat);
  screw.position.y = -0.05;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.21, 24), haloMat);
  halo.position.y = 0.08;

  grp.add(globe, screw, halo);
  return { grp, halo, bulbMat, haloMat };
}

const FLOOR_LETTER_SLOTS = [
  { x: 0.02, z: 0.94, rotY: 0.14 },
  { x: -0.26, z: 1.06, rotY: -0.26 },
  { x: 0.34, z: 1.02, rotY: 0.36 },
];

/**
 * Gallery-grade minimalist 3D studio stage featuring a "Messenger Pigeon
 * Letter-Drop" opening, interactive floor envelopes, a joyful 54-second
 * 6-beat hero pigeon loop, and an energetic PLAY swoop-out transition.
 */
export function createMenuScene({ audio, onTitleLetterGag } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf4f1ea);
  scene.fog = new THREE.Fog(0xf4f1ea, 9.5, 24);

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);
  const camTarget = new THREE.Vector3(-0.6, 1.24, 0.12);
  const desiredCamPos = new THREE.Vector3(0.32, 1.9, 4.95);
  camera.position.copy(desiredCamPos);
  camera.lookAt(camTarget);

  // Soft Gallery 3-Point Lighting: Ambient Fill + Warm Overhead Spotlight + Soft Rim Light
  const hemi = new THREE.HemisphereLight(0xffffff, 0xe7e0d3, 0.96);
  scene.add(hemi);

  const overheadSpot = new THREE.SpotLight(0xfff5df, 24, 16, Math.PI * 0.25, 0.76, 1.35);
  overheadSpot.position.set(0.45, 6.2, 0.85);
  overheadSpot.target.position.set(0.1, 0.2, 0.45);
  overheadSpot.castShadow = true;
  overheadSpot.shadow.mapSize.set(1024, 1024);
  overheadSpot.shadow.bias = -0.0005;
  scene.add(overheadSpot);
  scene.add(overheadSpot.target);

  const fillLight = new THREE.DirectionalLight(0xfff9ef, 0.62);
  fillLight.position.set(3.6, 4.6, 4.0);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.88);
  rimLight.position.set(-4.0, 3.1, -3.5);
  scene.add(rimLight);

  // Seamless studio floor, subtle gallery radial vignette glow & plinth contact shadow
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xe9e3d7, roughness: 0.96, metalness: 0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const glowTex = createStudioGlowTexture();
  const floorGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), floorGlowMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(0.1, 0.002, 0.42);
  scene.add(floorGlow);

  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x18181b,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(1.04, 36), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0.1, 0.004, 0);
  scene.add(contactShadow);

  // Sleek architectural cylindrical pedestal
  const pedestalGroup = new THREE.Group();
  pedestalGroup.position.set(0.1, 0, 0);
  scene.add(pedestalGroup);

  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xfbf9f5, roughness: 0.85, metalness: 0.03 });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xe4dfd5, roughness: 0.72, metalness: 0.05 });

  const plinthBody = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.75, 0.88, 40), plinthMat);
  plinthBody.position.y = 0.44;
  plinthBody.castShadow = true;
  plinthBody.receiveShadow = true;
  pedestalGroup.add(plinthBody);

  const plinthCap = new THREE.Mesh(new THREE.CylinderGeometry(0.71, 0.71, 0.08, 40), lipMat);
  plinthCap.position.y = 0.92;
  plinthCap.castShadow = true;
  plinthCap.receiveShadow = true;
  pedestalGroup.add(plinthCap);

  const plinthBaseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.81, 0.04, 40), lipMat);
  plinthBaseRing.position.y = 0.02;
  plinthBaseRing.receiveShadow = true;
  pedestalGroup.add(plinthBaseRing);

  // Expressive Studio Pigeon + Happy Smile Eye Arcs + Eyelids + Beak Envelope
  const pigeonRig = createPigeonVisualRig();
  pigeonRig.root.position.set(0.1, 0.96, 0);
  scene.add(pigeonRig.root);

  const beakEnvelope = createEnvelopeMesh(0.86);
  beakEnvelope.position.set(0, 0.06, 0.42);
  beakEnvelope.rotation.set(0.14, 0.12, 0);
  beakEnvelope.visible = false;
  pigeonRig.headPivot.add(beakEnvelope);

  const lidMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65 });
  const eyeR = pigeonRig.eyeRig.eyeRadius;
  const upperLidGeo = new THREE.SphereGeometry(eyeR * 1.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const smileTex = createSmileEyeTexture();
  const smileMat = new THREE.MeshBasicMaterial({
    map: smileTex,
    transparent: true,
    depthWrite: false,
  });
  const smileGeo = new THREE.PlaneGeometry(eyeR * 2.15, eyeR * 2.15);

  const rightEye = pigeonRig.eyeRig.eyes[0];
  const leftEye = pigeonRig.eyeRig.eyes[1];

  const attachEyeAccessories = (eye) => {
    const upper = new THREE.Mesh(upperLidGeo, lidMat);
    upper.scale.set(1.03, 1.15, 0.78);
    upper.rotation.x = -0.92;
    eye.eyePivot.add(upper);

    const smilePlane = new THREE.Mesh(smileGeo, smileMat);
    smilePlane.position.set(0, 0, eyeR * 0.74);
    smilePlane.visible = false;
    eye.eyePivot.add(smilePlane);

    return { upper, smilePlane };
  };

  const rightLids = attachEyeAccessories(rightEye);
  const leftLids = attachEyeAccessories(leftEye);

  // Aerodynamic Falling Letter + Drop Shadow
  const fallingEnvelope = createEnvelopeMesh(0.95);
  fallingEnvelope.visible = false;
  scene.add(fallingEnvelope);

  const letterShadowGeo = new THREE.PlaneGeometry(0.4, 0.28);
  letterShadowGeo.rotateX(-Math.PI / 2);
  const fallingShadowMat = new THREE.MeshBasicMaterial({
    color: 0x18181b,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const fallingShadow = new THREE.Mesh(letterShadowGeo, fallingShadowMat);
  fallingShadow.visible = false;
  scene.add(fallingShadow);

  // Interactive Studio Floor Envelopes (up to 3 tidy angled envelopes max)
  const floorEnvelopes = FLOOR_LETTER_SLOTS.map((slot) => {
    const grp = createEnvelopeMesh(0.96);
    grp.position.set(slot.x, 0.015, slot.z);
    grp.rotation.y = slot.rotY;
    grp.visible = false;
    scene.add(grp);

    const shMat = new THREE.MeshBasicMaterial({
      color: 0x18181b,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const sh = new THREE.Mesh(letterShadowGeo, shMat);
    sh.position.set(slot.x, 0.004, slot.z);
    sh.rotation.y = slot.rotY;
    sh.visible = false;
    scene.add(sh);

    return {
      active: false,
      slot,
      grp,
      sh,
      shMat,
      hoverAmt: 0,
      hopTimer: 0,
    };
  });

  // 12 Ultra-Faint Sunlit Studio Dust Motes
  const moteTex = createDustMoteTexture();
  const dustMotes = [];
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.SpriteMaterial({
      map: moteTex,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const scale = 0.04 + (i % 4) * 0.014;
    sp.scale.setScalar(scale);
    const basePos = new THREE.Vector3(
      -0.85 + ((i * 37) % 100) * 0.02,
      0.55 + (i % 5) * 0.56,
      -0.6 + ((i * 53) % 100) * 0.02
    );
    sp.position.copy(basePos);
    scene.add(sp);
    dustMotes.push({
      sp,
      mat,
      basePos,
      speed: 0.45 + (i % 5) * 0.14,
      phase: i * 0.85,
    });
  }

  // Launch Feathers (4 crisp studio feathers during PLAY swoop-out)
  const { mesh: featherMesh, tex: featherTex } = createFeatherProp();
  scene.add(featherMesh);

  const launchFeathers = [];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: featherTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.26), mat);
    mesh.visible = false;
    scene.add(mesh);
    launchFeathers.push({ mesh, mat, vel: new THREE.Vector3(), spin: 0 });
  }

  // Studio Skit Props (Eureka Lightbulb, Gold & Crimson Sparkles ✦)
  const lightbulb = createLightbulbProp();
  scene.add(lightbulb.grp);

  const sparkleTex = createCharTexture('✦', '#facc15', '#ffffff');
  const crimsonSparkleTex = createCharTexture('✦', '#ef4444', '#ffffff');
  const sparkleMat = new THREE.SpriteMaterial({
    map: sparkleTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const sparkleSprite = new THREE.Sprite(sparkleMat);
  sparkleSprite.visible = false;
  scene.add(sparkleSprite);
  const sparkleOrigin = new THREE.Vector3(0.32, 2.02, 0.42);

  function triggerSparkle(pos, useCrimson = false) {
    sparkleMat.map = useCrimson ? crimsonSparkleTex : sparkleTex;
    sparkleMat.needsUpdate = true;
    sparkleOrigin.copy(pos);
    sparkleAge = 0;
    sparkleSprite.visible = true;
  }

  // Raycaster for Interactive Studio Floor Envelopes & Pigeon
  const raycaster = new THREE.Raycaster();
  const rayPointer = new THREE.Vector2();
  let hoveredEnvelopeIndex = -1;
  let hoveredPigeon = false;
  const beakWorldPos = new THREE.Vector3();

  // Letter Drop Physics State
  let fallingActive = false;
  let fallingAge = 0;
  let fallingDuration = 0.88;
  let fallingTargetSlot = 0;
  let nextDropSlot = 0;
  const fallStart = new THREE.Vector3();
  const fallEnd = new THREE.Vector3();
  let fallEndRotY = 0.14;

  function launchEnvelopeDrop(slotIdx, duration = 0.88) {
    pigeonRig.headPivot.updateWorldMatrix(true, false);
    beakEnvelope.getWorldPosition(beakWorldPos);
    if (beakWorldPos.y < 0.5) {
      beakWorldPos.set(0.1, 1.72, 0.45);
    }
    const target = floorEnvelopes[slotIdx % floorEnvelopes.length];
    target.active = false;
    target.grp.visible = false;
    target.sh.visible = false;

    fallingActive = true;
    fallingAge = 0;
    fallingDuration = duration;
    fallingTargetSlot = slotIdx % floorEnvelopes.length;
    fallStart.copy(beakWorldPos);
    fallEnd.set(target.slot.x, 0.015, target.slot.z);
    fallEndRotY = target.slot.rotY;
    fallingEnvelope.position.copy(fallStart);
    fallingEnvelope.visible = true;
    fallingShadow.position.set(fallStart.x, 0.004, fallStart.z);
    fallingShadow.visible = true;
  }

  // Mouse & Hover State
  let mouseX = 0;
  let mouseY = 0;
  let prevMouseX = 0;
  let smoothMouseX = 0;
  let smoothMouseY = 0;
  let wiggleEnergy = 0;
  let lastDir = 0;
  let joyHopTimer = 0;
  let joyHopCooldown = 0;
  let letterWinkTimer = 0;
  let hoverReaction = null;

  // Intro Swoop-In & Launch Out State
  let inIntro = true;
  let introTime = 0;
  let introDropped = false;
  let launchState = {
    active: false,
    age: 0,
    duration: 0.45,
    onDone: null,
    startPos: new THREE.Vector3(),
  };

  // 54-Second Joyful Expression Loop (6 Beats)
  let menuCycleTime = 0;
  let loopCount = 0;
  let beatFlags = {};
  let activeBeat = -1;

  // Smooth Damped Facial & Body Channels
  const cur = {
    posX: 2.9,
    posY: 2.85,
    posZ: -1.7,
    bodyYaw: -0.75,
    bodyPitch: 0.06,
    bodyRoll: 0.24,
    scaleX: 1,
    scaleY: 1,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    lUpper: 0,
    rUpper: 0,
    lBrowY: 0,
    rBrowY: 0,
    lBrowTilt: 0,
    rBrowTilt: 0,
    lGazeX: 0,
    lGazeY: 0,
    rGazeX: 0,
    rGazeY: 0,
    pupilScale: 1.15,
    waveAmt: 0,
    wingSpread: 0.85,
    wingFlap: 0,
  };

  let nextBlink = 2.6;
  let blinkTimer = 0;
  const featherPos = new THREE.Vector3();
  const featherVel = new THREE.Vector3();
  let sparkleAge = -1;
  let bulbAge = -1;

  function updateHoverRaycast(nx, ny) {
    if (inIntro || launchState.active || hoverReaction) {
      hoveredEnvelopeIndex = -1;
      hoveredPigeon = false;
      return;
    }
    rayPointer.set(nx, ny);
    raycaster.setFromCamera(rayPointer, camera);

    hoveredEnvelopeIndex = -1;
    let bestDist = Infinity;
    for (let i = 0; i < floorEnvelopes.length; i++) {
      const env = floorEnvelopes[i];
      if (!env.active) continue;
      const hits = raycaster.intersectObject(env.grp, true);
      if (hits.length > 0 && hits[0].distance < bestDist) {
        bestDist = hits[0].distance;
        hoveredEnvelopeIndex = i;
      }
    }

    if (hoveredEnvelopeIndex >= 0) {
      hoveredPigeon = false;
      return;
    }

    const pHits = raycaster.intersectObject(pigeonRig.root, true);
    hoveredPigeon = pHits.length > 0;
  }

  function setMouseNdc(nx, ny) {
    mouseX = THREE.MathUtils.clamp(nx, -1, 1);
    mouseY = THREE.MathUtils.clamp(ny, -1, 1);
    updateHoverRaycast(mouseX, mouseY);
  }

  function isHoveringInteractive() {
    return hoveredEnvelopeIndex >= 0 || hoveredPigeon;
  }

  function handlePointerDown(nx, ny) {
    if (launchState.active) return false;
    mouseX = THREE.MathUtils.clamp(nx, -1, 1);
    mouseY = THREE.MathUtils.clamp(ny, -1, 1);
    updateHoverRaycast(mouseX, mouseY);

    if (hoveredEnvelopeIndex >= 0) {
      const env = floorEnvelopes[hoveredEnvelopeIndex];
      env.hopTimer = 0.45;
      letterWinkTimer = 1.25;
      triggerSparkle(new THREE.Vector3(env.slot.x, 0.24, env.slot.z), false);
      if (audio) {
        audio.playPaperTap();
        audio.playEurekaPing();
      }
      return true;
    }

    if (hoveredPigeon) {
      joyHopTimer = 1.05;
      joyHopCooldown = 0.6;
      triggerSparkle(new THREE.Vector3(0.28, 2.02, 0.36), false);
      if (audio) audio.playEurekaPing();
      return true;
    }

    return false;
  }

  function setHoverReaction(kind) {
    hoverReaction = kind;
    if (kind) {
      hoveredEnvelopeIndex = -1;
      hoveredPigeon = false;
    }
  }

  function setAspect(aspect) {
    camera.aspect = aspect;
    camTarget.x = aspect < 1.15 ? -0.24 : -0.6;
    camera.position.x = camTarget.x + 0.92;
    camera.lookAt(camTarget);
    camera.updateProjectionMatrix();
  }

  function clearTransientProps() {
    pigeonRig.sunglassesGroup.visible = false;
    pigeonRig.sunglassesGroup.position.set(0, 0, 0);
    beakEnvelope.visible = false;
    fallingActive = false;
    fallingEnvelope.visible = false;
    fallingShadow.visible = false;
    lightbulb.grp.visible = false;
    featherMesh.visible = false;
    sparkleSprite.visible = false;
    for (const lf of launchFeathers) lf.mesh.visible = false;
    sparkleAge = -1;
    bulbAge = -1;
    if (onTitleLetterGag) onTitleLetterGag('fix');
  }

  function startIntroSequence() {
    clearTransientProps();
    for (const env of floorEnvelopes) {
      env.active = false;
      env.grp.visible = false;
      env.sh.visible = false;
      env.hoverAmt = 0;
      env.hopTimer = 0;
    }
    nextDropSlot = 0;
    inIntro = true;
    introTime = 0;
    introDropped = false;
    launchState.active = false;
    launchState.onDone = null;
    cur.posX = 2.9;
    cur.posY = 2.85;
    cur.posZ = -1.7;
    cur.bodyYaw = -0.75;
    cur.bodyPitch = 0.08;
    cur.bodyRoll = 0.24;
    cur.wingSpread = 0.85;
    cur.wingFlap = 0;
  }

  function resetGags() {
    beatFlags = {};
    activeBeat = -1;
    menuCycleTime = 0;
    joyHopTimer = 0;
    letterWinkTimer = 0;
    wiggleEnergy = 0;
    startIntroSequence();
  }

  function pauseAndReset() {
    joyHopTimer = 0;
    letterWinkTimer = 0;
    wiggleEnergy = 0;
    beatFlags = {};
    launchState.active = false;
    launchState.onDone = null;
    clearTransientProps();
  }

  function startLaunch(onDone) {
    if (launchState.active) return;
    clearTransientProps();
    inIntro = false;
    launchState.active = true;
    launchState.age = 0;
    launchState.duration = 0.45;
    launchState.onDone = onDone;
    launchState.startPos.set(cur.posX, cur.posY, cur.posZ);
    beakEnvelope.visible = true;

    for (let i = 0; i < launchFeathers.length; i++) {
      const lf = launchFeathers[i];
      lf.mesh.visible = true;
      lf.mesh.position.set(
        cur.posX + (Math.random() - 0.5) * 0.25,
        cur.posY + 0.4 + Math.random() * 0.25,
        cur.posZ - 0.1
      );
      lf.vel.set((Math.random() - 0.5) * 1.4, 0.9 + Math.random() * 1.2, -1.2 - Math.random() * 0.8);
      lf.spin = (Math.random() - 0.5) * 7;
      lf.mat.opacity = 0.92;
    }
    if (audio) audio.playFlap();
  }

  function updateFallingLetter(dt, elapsed) {
    // Update active floor envelopes (hover wiggle & click hop)
    for (let i = 0; i < floorEnvelopes.length; i++) {
      const env = floorEnvelopes[i];
      if (!env.active) continue;
      const targetHover = hoveredEnvelopeIndex === i ? 1 : 0;
      env.hoverAmt += (targetHover - env.hoverAmt) * (1 - Math.exp(-12 * dt));
      if (env.hopTimer > 0) env.hopTimer = Math.max(0, env.hopTimer - dt);
      const hopY = env.hopTimer > 0 ? Math.sin((1 - env.hopTimer / 0.45) * Math.PI) * 0.14 : 0;
      const wiggleRot = env.hoverAmt > 0.04 ? Math.sin(elapsed * 9) * 0.07 * env.hoverAmt : 0;
      env.grp.position.set(env.slot.x, 0.015 + env.hoverAmt * 0.036 + hopY, env.slot.z);
      env.grp.rotation.set(0, env.slot.rotY + wiggleRot, wiggleRot * 0.7);
      env.shMat.opacity = Math.max(0.05, 0.14 - (env.hoverAmt * 0.04 + hopY * 0.4));
    }

    if (!fallingActive) return;
    fallingAge += dt;
    const t = Math.min(1, fallingAge / fallingDuration);
    const easeY = 1 - Math.pow(1 - t, 1.35);
    const sway = Math.sin(t * Math.PI * 3.8) * 0.26 * (1 - t);
    const glideZ = Math.sin(t * Math.PI * 2.2) * 0.1 * (1 - t);

    fallingEnvelope.position.set(
      THREE.MathUtils.lerp(fallStart.x, fallEnd.x, t) + sway,
      THREE.MathUtils.lerp(fallStart.y, fallEnd.y, easeY),
      THREE.MathUtils.lerp(fallStart.z, fallEnd.z, t) + glideZ
    );
    fallingEnvelope.rotation.set(
      Math.sin(t * Math.PI * 4.2) * 0.34 * (1 - t * 0.65),
      THREE.MathUtils.lerp(0.15, fallEndRotY, t),
      Math.cos(t * Math.PI * 3.8) * 0.52 * (1 - t * 0.7)
    );

    fallingShadow.position.set(fallingEnvelope.position.x, 0.004, fallingEnvelope.position.z);
    fallingShadowMat.opacity = 0.06 + t * 0.09;
    fallingShadow.scale.setScalar(0.7 + t * 0.32);

    if (t >= 1) {
      fallingActive = false;
      fallingEnvelope.visible = false;
      fallingShadow.visible = false;
      const landed = floorEnvelopes[fallingTargetSlot];
      landed.active = true;
      landed.grp.position.set(landed.slot.x, 0.015, landed.slot.z);
      landed.grp.rotation.set(0, landed.slot.rotY, 0);
      landed.grp.visible = true;
      landed.sh.visible = true;
      triggerSparkle(new THREE.Vector3(landed.slot.x, 0.22, landed.slot.z), true);
      if (audio) audio.playPaperTap();
    }
  }

  function update(dt, elapsed) {
    // 0. Update Studio Dust Motes & Envelope Drops
    for (let i = 0; i < dustMotes.length; i++) {
      const m = dustMotes[i];
      const drift = elapsed * m.speed + m.phase;
      m.sp.position.set(
        m.basePos.x + Math.sin(drift * 0.7) * 0.16,
        m.basePos.y + Math.sin(drift * 0.9) * 0.18,
        m.basePos.z + Math.cos(drift * 0.6) * 0.14
      );
      m.mat.opacity = 0.14 + (0.5 + 0.5 * Math.sin(drift * 1.4)) * 0.16;
    }

    updateFallingLetter(dt, elapsed);

    // Handle PLAY Swoop-Out Launch Beat (0.45s)
    if (launchState.active) {
      launchState.age += dt;
      const lt = Math.min(1, launchState.age / launchState.duration);
      const easeIn = lt * lt;

      pigeonRig.root.position.set(
        THREE.MathUtils.lerp(launchState.startPos.x, 0.18, easeIn),
        THREE.MathUtils.lerp(launchState.startPos.y, 2.15, easeIn) + Math.sin(lt * Math.PI) * 0.25,
        THREE.MathUtils.lerp(launchState.startPos.z, 3.35, easeIn)
      );
      pigeonRig.root.rotation.y = THREE.MathUtils.lerp(cur.bodyYaw, 0.06, lt);
      pigeonRig.bodyPivot.rotation.set(-0.24 * lt, 0, Math.sin(lt * 10) * 0.08);
      pigeonRig.headPivot.rotation.set(-0.12, 0, 0);
      const flapBeat = 0.4 + Math.sin(launchState.age * 28) * 0.85;
      pigeonRig.leftWingPivot.rotation.set(0.1, 0.12, -flapBeat);
      pigeonRig.rightWingPivot.rotation.set(0.1, -0.12, flapBeat);

      for (const lf of launchFeathers) {
        if (!lf.mesh.visible) continue;
        lf.mesh.position.addScaledVector(lf.vel, dt);
        lf.vel.y -= 2.2 * dt;
        lf.mesh.rotation.z += lf.spin * dt;
        lf.mat.opacity = Math.max(0, 0.92 * (1 - lt));
      }

      if (lt >= 1) {
        launchState.active = false;
        const done = launchState.onDone;
        launchState.onDone = null;
        if (done) done();
      }
      return;
    }

    // 1. Rapid Cursor Wiggle -> Delighted playful hop!
    const dx = mouseX - prevMouseX;
    prevMouseX = mouseX;
    if (joyHopCooldown > 0) joyHopCooldown = Math.max(0, joyHopCooldown - dt);
    if (joyHopTimer > 0) joyHopTimer = Math.max(0, joyHopTimer - dt);
    if (letterWinkTimer > 0) letterWinkTimer = Math.max(0, letterWinkTimer - dt);

    const dir = Math.abs(dx) > 0.014 ? Math.sign(dx) : 0;
    if (dir !== 0 && dir !== lastDir && Math.abs(dx) > 0.03) {
      wiggleEnergy += 1.0;
      lastDir = dir;
    }
    wiggleEnergy = Math.max(0, wiggleEnergy - dt * 2.8);

    if (!inIntro && wiggleEnergy >= 4.0 && joyHopCooldown <= 0) {
      joyHopTimer = 0.95;
      joyHopCooldown = 2.0;
      wiggleEnergy = 0;
      triggerSparkle(new THREE.Vector3(0.32, 2.02, 0.42), false);
      if (audio) audio.playEurekaPing();
    }

    const mDamp = 1 - Math.exp(-8.5 * dt);
    smoothMouseX += (mouseX - smoothMouseX) * mDamp;
    smoothMouseY += (mouseY - smoothMouseY) * mDamp;

    if (blinkTimer > 0) {
      blinkTimer = Math.max(0, blinkTimer - dt);
    } else {
      nextBlink -= dt;
      if (nextBlink <= 0) {
        blinkTimer = 0.1;
        nextBlink = 2.4 + Math.random() * 2.4;
      }
    }

    let cursorBlend = 0.48;
    const tgt = {
      posX: 0.1,
      posY: 0.96 + Math.abs(Math.sin(elapsed * 2.6)) * 0.025,
      posZ: 0,
      bodyYaw: -0.18,
      bodyPitch: 0,
      bodyRoll: 0,
      scaleX: 1,
      scaleY: 1 + Math.sin(elapsed * 3.0) * 0.03,
      headYaw: 0,
      headPitch: 0,
      headRoll: 0,
      lUpper: 0,
      rUpper: 0,
      lSmile: false,
      rSmile: false,
      lBrowY: 0.015,
      rBrowY: 0.015,
      lBrowTilt: 0.08,
      rBrowTilt: -0.08,
      lGazeX: 0,
      lGazeY: 0,
      rGazeX: 0,
      rGazeY: 0,
      pupilScale: 1.15,
      waveAmt: 0,
      wingSpread: 0,
      wingFlap: 0,
    };

    let showShades = false;
    let shadesY = 0;

    // 2. Opening Swoop-In Carrier Pigeon Intro (First 2.45s)
    if (inIntro) {
      introTime += dt;
      cursorBlend = 0.15;
      if (introTime < 1.28) {
        // Swoop gracefully in from upper-right carrying wax-sealed letter in beak!
        const p = introTime / 1.28;
        const ease = 1 - Math.pow(1 - p, 2.4);
        beakEnvelope.visible = true;
        tgt.posX = THREE.MathUtils.lerp(2.7, 0.1, ease);
        tgt.posY = THREE.MathUtils.lerp(2.65, 0.96, ease) + Math.sin(p * Math.PI) * 0.22;
        tgt.posZ = THREE.MathUtils.lerp(-1.55, 0, ease);
        tgt.bodyYaw = THREE.MathUtils.lerp(-0.72, -0.18, ease);
        tgt.bodyRoll = (1 - ease) * 0.24;
        tgt.wingSpread = p < 0.85 ? 0.85 : THREE.MathUtils.lerp(0.85, 0.35, (p - 0.85) / 0.15);
        tgt.wingFlap = p > 0.72 ? Math.sin(introTime * 22) * 0.42 : Math.sin(introTime * 4) * 0.06;
        if (p > 0.92) {
          tgt.scaleX = 1.09;
          tgt.scaleY = 0.9;
        }
      } else if (introTime < 1.72) {
        // Bright clever side-glance at camera right before releasing letter
        beakEnvelope.visible = true;
        tgt.headYaw = 0.28;
        tgt.headRoll = 0.18;
        tgt.lBrowY = 0.032;
        tgt.rBrowY = 0.032;
        tgt.scaleX = 1.06;
        tgt.scaleY = 1.04;
      } else {
        if (!introDropped) {
          introDropped = true;
          beakEnvelope.visible = false;
          launchEnvelopeDrop(nextDropSlot, 0.86);
          nextDropSlot = (nextDropSlot + 1) % floorEnvelopes.length;
        }
        // Watch letter flutter down onto studio floor with proud chest puff!
        const watchP = Math.min(1, (introTime - 1.72) / 0.73);
        tgt.headPitch = 0.34 * (1 - watchP * 0.4);
        tgt.lGazeY = -0.68;
        tgt.rGazeY = -0.68;
        tgt.scaleX = 1.08;
        tgt.scaleY = 1.06;
        tgt.lSmile = watchP > 0.55;
        tgt.rSmile = watchP > 0.55;
      }

      if (introTime >= 2.45) {
        inIntro = false;
        menuCycleTime = 0;
        beatFlags = {};
        activeBeat = -1;
      }
    } else if (joyHopTimer > 0) {
      // Clicked pigeon or rapid cursor wiggle -> Delighted playful hop & ^ ^ wing wave!
      const p = 1 - joyHopTimer / 0.95;
      tgt.posY = 0.96 + Math.abs(Math.sin(p * Math.PI * 2)) * 0.25;
      tgt.scaleX = 1.08;
      tgt.scaleY = 1.12;
      tgt.lSmile = true;
      tgt.rSmile = true;
      tgt.waveAmt = 0.9;
      tgt.wingSpread = 0.45;
      tgt.wingFlap = Math.sin(elapsed * 24) * 0.35;
      tgt.lBrowY = 0.035;
      tgt.rBrowY = 0.035;
    } else if (letterWinkTimer > 0) {
      // Clicked studio floor letter -> Proud cheeky wink!
      tgt.lSmile = true;
      tgt.headRoll = 0.2;
      tgt.scaleX = 1.1;
      tgt.scaleY = 1.06;
      tgt.lBrowY = 0.034;
      tgt.rBrowY = 0.028;
    } else if (hoverReaction === 'play') {
      // Hovering PLAY / RESUME: eager double-hop + open wing spread!
      cursorBlend = 0.25;
      tgt.bodyPitch = 0.12;
      tgt.posY = 0.96 + Math.abs(Math.sin(elapsed * 9.5)) * 0.16;
      tgt.scaleX = 1.07;
      tgt.scaleY = 1.1;
      tgt.headYaw = -0.22;
      tgt.wingSpread = 0.5;
      tgt.wingFlap = Math.sin(elapsed * 24) * 0.32;
      tgt.lBrowY = 0.034;
      tgt.rBrowY = 0.034;
      tgt.pupilScale = 1.24;
    } else if (hoverReaction === 'controls' || hoverReaction === 'chapters') {
      cursorBlend = 0.2;
      tgt.headYaw = -0.45;
      tgt.headRoll = 0.26;
      tgt.lGazeX = -0.7;
      tgt.rGazeX = -0.7;
      tgt.lBrowY = 0.03;
      tgt.rBrowY = 0.03;
    } else if (hoverReaction === 'sound') {
      cursorBlend = 0.2;
      tgt.headYaw = 0.45;
      tgt.headPitch = -0.25;
      tgt.headRoll = -0.22;
      tgt.lGazeX = 0.7;
      tgt.rGazeX = 0.7;
      tgt.lGazeY = 0.5;
      tgt.rGazeY = 0.5;
    } else if (hoveredEnvelopeIndex >= 0) {
      // Hovering a floor envelope: looks down excitedly at the letter & puffs chest!
      cursorBlend = 0.18;
      tgt.headPitch = 0.36;
      tgt.lGazeY = -0.78;
      tgt.rGazeY = -0.78;
      tgt.scaleX = 1.1;
      tgt.scaleY = 1.05;
      tgt.lBrowY = 0.034;
      tgt.rBrowY = 0.034;
      tgt.pupilScale = 1.26;
    } else {
      // Advance 54-second 6-beat joyful showcase loop
      menuCycleTime += dt;
      if (menuCycleTime >= 54.0) {
        menuCycleTime -= 54.0;
        loopCount += 1;
        beatFlags = {};
        activeBeat = -1;
      }

      const t = menuCycleTime;
      const alt = loopCount % 2 === 1 ? -1 : 1;

      let beat = 1;
      if (t >= 8 && t < 17) beat = 2;
      else if (t >= 17 && t < 26) beat = 3;
      else if (t >= 26 && t < 35) beat = 4;
      else if (t >= 35 && t < 44) beat = 5;
      else if (t >= 44) beat = 6;

      if (beat !== activeBeat) {
        activeBeat = beat;
        if (beat !== 6 && onTitleLetterGag) onTitleLetterGag('fix');
        if (beat !== 4 && featherVel.lengthSq() === 0) featherMesh.visible = false;
        if (beat !== 3) beakEnvelope.visible = false;
      }

      // ------------------------------------------------------------------
      // BEAT 1 (0s-8s): FRIENDLY WELCOME & CHEEKY WINK
      // ------------------------------------------------------------------
      if (beat === 1) {
        const bt = t;
        if (bt < 2.2) {
          const nod = Math.sin(bt * Math.PI * 2);
          tgt.headPitch = Math.max(0, nod) * 0.34;
          tgt.posY = 0.96 + Math.abs(Math.sin(bt * 6.5)) * 0.08;
        } else if (bt < 4.5) {
          tgt.waveAmt = 1;
          tgt.bodyRoll = -0.08;
          tgt.headRoll = 0.14 * alt;
          tgt.wingFlap = Math.sin(bt * 16) * 0.42;
        } else if (bt < 6.6) {
          tgt.lSmile = true;
          tgt.lBrowY = 0.032;
          tgt.rBrowY = 0.028;
          tgt.headRoll = 0.2;
          if (!beatFlags.b1Sparkle) {
            beatFlags.b1Sparkle = true;
            triggerSparkle(new THREE.Vector3(0.32, 2.02, 0.42), false);
            if (audio) audio.playEurekaPing();
          }
        }
      }

      // ------------------------------------------------------------------
      // BEAT 2 (8s-17s): COOL SHADES PEEK-A-BOO
      // ------------------------------------------------------------------
      else if (beat === 2) {
        const bt = t - 8;
        if (bt < 1.3) {
          const side = bt < 0.65 ? -1 : 1;
          tgt.headYaw = side * 0.55;
          tgt.lGazeX = side * 0.85;
          tgt.rGazeX = side * 0.85;
        } else if (bt < 4.6) {
          showShades = true;
          const slide = Math.max(0, 1 - (bt - 1.3) / 0.25);
          shadesY = slide * 0.24;
          if (bt < 1.9) tgt.posY = 0.96 + Math.sin(((bt - 1.3) / 0.6) * Math.PI) * 0.18;
          tgt.bodyRoll = Math.sin((bt - 1.3) * 5.2) * 0.09;
          tgt.scaleX = 1.09;
          tgt.scaleY = 1.07;
        } else if (bt < 7.4) {
          showShades = true;
          shadesY = -0.055;
          tgt.headPitch = 0.36;
          tgt.lGazeY = 0.82;
          tgt.rGazeY = 0.82;
          tgt.lBrowY = 0.038;
          tgt.rBrowY = 0.038;
          tgt.headRoll = Math.sin(bt * 2.5) * 0.14;
        } else {
          showShades = false;
          tgt.posY = 0.96 + Math.sin(((bt - 7.4) / 0.6) * Math.PI) * 0.14;
          tgt.lSmile = bt < 8.3;
          tgt.rSmile = bt < 8.3;
        }
      }

      // ------------------------------------------------------------------
      // BEAT 3 (17s-26s): PRECISION AIR-MAIL DROP
      // ------------------------------------------------------------------
      else if (beat === 3) {
        const bt = t - 17;
        cursorBlend = 0.16;
        if (bt < 3.0) {
          // Smooth low hover above plinth holding fresh wax-sealed letter, scanning target below!
          beakEnvelope.visible = true;
          const lift = Math.min(1, bt / 0.45);
          tgt.posY = 0.96 + lift * 0.54 + Math.sin(bt * 5.5) * 0.04;
          tgt.wingSpread = 0.72;
          tgt.wingFlap = Math.sin(bt * 16.5) * 0.48;
          if (bt > 0.7) {
            tgt.headPitch = 0.34;
            tgt.lGazeY = -0.68;
            tgt.rGazeY = -0.68;
            tgt.lGazeX = Math.sin(bt * 3.6) * 0.45;
            tgt.rGazeX = tgt.lGazeX;
            tgt.lBrowTilt = -0.18;
            tgt.rBrowTilt = 0.18;
          }
        } else if (bt < 4.7) {
          // Pinpoint drop! Envelope flutters cleanly down onto next studio floor slot
          if (!beatFlags.b3Drop) {
            beatFlags.b3Drop = true;
            beakEnvelope.visible = false;
            launchEnvelopeDrop(nextDropSlot, 0.9);
            nextDropSlot = (nextDropSlot + 1) % floorEnvelopes.length;
          }
          const hoverDown = Math.max(0, 1 - Math.max(0, bt - 3.8) / 0.6);
          tgt.posY = 0.96 + hoverDown * 0.52;
          tgt.wingSpread = hoverDown * 0.72;
          tgt.wingFlap = hoverDown > 0.05 ? Math.sin(bt * 15.5) * 0.42 * hoverDown : 0;
          tgt.headPitch = 0.34 * hoverDown;
          tgt.lGazeY = -0.65;
          tgt.rGazeY = -0.65;
        } else {
          // Landed back cleanly on plinth with ^ ^ smiling eyes & proud little chest puff!
          tgt.lSmile = true;
          tgt.rSmile = true;
          tgt.scaleX = 1.1;
          tgt.scaleY = 1.07;
          tgt.posY = 0.96 + Math.abs(Math.sin((bt - 4.7) * 6.5)) * 0.09;
        }
      }

      // ------------------------------------------------------------------
      // BEAT 4 (26s-35s): PLAYFUL FEATHER BOOP-JUGGLE
      // ------------------------------------------------------------------
      else if (beat === 4) {
        const bt = t - 26;
        cursorBlend = 0.22;
        if (!beatFlags.b4Init) {
          beatFlags.b4Init = true;
          featherPos.set(-0.18, 2.52, 0.56);
          featherVel.set(0.08, -0.75, 0);
          featherMesh.visible = true;
        }

        if (bt < 5.6) {
          featherVel.y -= 1.15 * dt;
          featherPos.addScaledVector(featherVel, dt);
          featherPos.x += Math.sin(bt * 4.2) * 0.18 * dt;
          featherMesh.position.copy(featherPos);
          featherMesh.rotation.set(0.2, bt * 2.2, Math.sin(bt * 4) * 0.45);

          if (!beatFlags.boop1 && bt >= 1.65) {
            beatFlags.boop1 = true;
            featherVel.set(0.1, 1.95, 0);
            tgt.posY = 1.12;
            if (audio) audio.playSoftPeck();
          }
          if (!beatFlags.boop2 && bt >= 3.8) {
            beatFlags.boop2 = true;
            featherVel.set(0.65, 2.35, 0.35);
            tgt.posY = 1.16;
            if (audio) audio.playSoftPeck();
          }

          if (bt > 1.5 && bt < 1.95) tgt.headPitch = -0.35;
          if (bt > 3.65 && bt < 4.15) tgt.headPitch = -0.4;

          tgt.lGazeX = THREE.MathUtils.clamp((featherPos.x - 0.1) * 2.2, -0.8, 0.8);
          tgt.rGazeX = tgt.lGazeX;
          tgt.lGazeY = THREE.MathUtils.clamp((featherPos.y - 1.85) * 1.4, -0.6, 0.85);
          tgt.rGazeY = tgt.lGazeY;
        } else {
          featherMesh.visible = false;
          tgt.lSmile = true;
          tgt.rSmile = true;
          tgt.posY = 0.96 + Math.abs(Math.sin((bt - 5.6) * 8.0)) * 0.12;
          tgt.wingSpread = 0.25;
          tgt.wingFlap = Math.sin(bt * 18) * 0.24;
        }
      }

      // ------------------------------------------------------------------
      // BEAT 5 (35s-44s): BRIGHT "AHA!" GENIUS SPARK
      // ------------------------------------------------------------------
      else if (beat === 5) {
        const bt = t - 35;
        if (bt < 2.1) {
          tgt.headRoll = 0.32 * alt;
          tgt.lBrowY = 0.032;
          tgt.pupilScale = 1.2;
        } else if (bt < 5.6) {
          if (!beatFlags.b5Bulb) {
            beatFlags.b5Bulb = true;
            bulbAge = 0;
            lightbulb.grp.visible = true;
            if (audio) audio.playEurekaPing();
          }
          if (bt < 2.8) tgt.posY = 0.96 + Math.sin(((bt - 2.1) / 0.7) * Math.PI) * 0.2;
          tgt.wingSpread = 0.32;
          tgt.wingFlap = Math.sin(bt * 20) * 0.28;
          tgt.headPitch = -0.14;
          tgt.lBrowY = 0.038;
          tgt.rBrowY = 0.038;
        } else {
          tgt.lSmile = true;
          tgt.rSmile = true;
          tgt.bodyRoll = Math.sin(bt * 4.5) * 0.08;
          tgt.scaleX = 1.07;
          tgt.scaleY = 1.06;
        }
      }

      // ------------------------------------------------------------------
      // BEAT 6 (44s-54s): MISCHIEVOUS R-PRANK & POLITE BOW
      // ------------------------------------------------------------------
      else {
        const bt = t - 44;
        cursorBlend = 0.2;
        if (bt < 1.2) {
          tgt.headRoll = 0.16;
          tgt.lGazeX = -0.6;
          tgt.rGazeX = -0.6;
        } else if (bt < 2.3) {
          tgt.bodyYaw = -0.95;
          const wave = Math.sin(((bt - 1.2) / 0.85) * Math.PI);
          tgt.bodyPitch = Math.max(0, wave) * 0.22;
          tgt.headPitch = Math.max(0, wave) * 0.4;
          if (!beatFlags.b6Tilt && bt >= 1.68) {
            beatFlags.b6Tilt = true;
            if (onTitleLetterGag) onTitleLetterGag('tilt');
            if (audio) audio.playSoftPeck();
          }
        } else if (bt < 4.5) {
          tgt.lSmile = true;
          tgt.rSmile = true;
          tgt.posY = 0.96 + Math.abs(Math.sin((bt - 2.3) * 8.5)) * 0.14;
        } else if (bt < 6.3) {
          tgt.bodyYaw = -0.95;
          const nudge = Math.sin(((bt - 4.5) / 0.9) * Math.PI);
          tgt.bodyPitch = Math.max(0, nudge) * 0.18;
          tgt.headPitch = Math.max(0, nudge) * 0.34;
          if (!beatFlags.b6Fix && bt >= 4.95) {
            beatFlags.b6Fix = true;
            if (onTitleLetterGag) onTitleLetterGag('fix');
            if (audio) audio.playSoftPeck();
          }
        } else {
          const bow = bt < 8.8 ? Math.sin(((bt - 6.3) / 2.5) * Math.PI) : 0;
          tgt.bodyPitch = bow * 0.32;
          tgt.headPitch = bow * 0.28;
          tgt.lSmile = bow > 0.35;
          tgt.rSmile = bow > 0.35;
        }
      }
    }

    // Blend smooth live cursor tracking
    const finalHeadYaw = tgt.headYaw + smoothMouseX * 0.45 * cursorBlend;
    const finalHeadPitch = tgt.headPitch - smoothMouseY * 0.3 * cursorBlend;
    const finalLGazeX = THREE.MathUtils.clamp(tgt.lGazeX + smoothMouseX * cursorBlend, -1, 1);
    const finalRGazeX = THREE.MathUtils.clamp(tgt.rGazeX + smoothMouseX * cursorBlend, -1, 1);
    const finalLGazeY = THREE.MathUtils.clamp(tgt.lGazeY + smoothMouseY * cursorBlend, -0.85, 0.85);
    const finalRGazeY = THREE.MathUtils.clamp(tgt.rGazeY + smoothMouseY * cursorBlend, -0.85, 0.85);

    const dFast = 1 - Math.exp(-13 * dt);
    const dMed = 1 - Math.exp(-9.5 * dt);
    const dCam = 1 - Math.exp(-4.5 * dt);

    cur.posX += (tgt.posX - cur.posX) * dFast;
    cur.posY += (tgt.posY - cur.posY) * dFast;
    cur.posZ += (tgt.posZ - cur.posZ) * dFast;
    cur.bodyYaw += (tgt.bodyYaw - cur.bodyYaw) * dMed;
    cur.bodyPitch += (tgt.bodyPitch - cur.bodyPitch) * dMed;
    cur.bodyRoll += (tgt.bodyRoll - cur.bodyRoll) * dMed;
    cur.scaleX += (tgt.scaleX - cur.scaleX) * dMed;
    cur.scaleY += (tgt.scaleY - cur.scaleY) * dMed;

    cur.headYaw += (finalHeadYaw - cur.headYaw) * dFast;
    cur.headPitch += (finalHeadPitch - cur.headPitch) * dFast;
    cur.headRoll += (tgt.headRoll - cur.headRoll) * dMed;

    const blinkOverride = blinkTimer > 0 ? 1.0 : 0;
    cur.lUpper += (Math.max(tgt.lUpper, blinkOverride) - cur.lUpper) * (blinkTimer > 0 ? 0.55 : dFast);
    cur.rUpper += (Math.max(tgt.rUpper, blinkOverride) - cur.rUpper) * (blinkTimer > 0 ? 0.55 : dFast);
    cur.lBrowY += (tgt.lBrowY - cur.lBrowY) * dFast;
    cur.rBrowY += (tgt.rBrowY - cur.rBrowY) * dFast;
    cur.lBrowTilt += (tgt.lBrowTilt - cur.lBrowTilt) * dFast;
    cur.rBrowTilt += (tgt.rBrowTilt - cur.rBrowTilt) * dFast;
    cur.lGazeX += (finalLGazeX - cur.lGazeX) * dFast;
    cur.lGazeY += (finalLGazeY - cur.lGazeY) * dFast;
    cur.rGazeX += (finalRGazeX - cur.rGazeX) * dFast;
    cur.rGazeY += (finalRGazeY - cur.rGazeY) * dFast;
    cur.pupilScale += (tgt.pupilScale - cur.pupilScale) * dFast;
    cur.waveAmt += (tgt.waveAmt - cur.waveAmt) * dMed;
    cur.wingSpread += (tgt.wingSpread - cur.wingSpread) * dFast;
    cur.wingFlap += (tgt.wingFlap - cur.wingFlap) * dFast;

    desiredCamPos.set(camTarget.x + 0.92 + smoothMouseX * 0.14, 1.9 - smoothMouseY * 0.1, 4.95);
    camera.position.lerp(desiredCamPos, dCam);
    camera.lookAt(camTarget);

    pigeonRig.root.rotation.y = cur.bodyYaw;
    pigeonRig.root.position.set(cur.posX, cur.posY, cur.posZ);
    pigeonRig.bodyPivot.rotation.set(cur.bodyPitch, 0, cur.bodyRoll);
    pigeonRig.bodyPivot.scale.set(cur.scaleX, cur.scaleY, cur.scaleX);
    pigeonRig.headPivot.rotation.set(cur.headPitch, cur.headYaw, cur.headRoll);

    const applyEyeState = (eye, lids, upperAmt, isSmile, browY, browTilt, gx, gy) => {
      lids.smilePlane.visible = isSmile;
      lids.upper.visible = !isSmile;
      eye.pupilGroup.visible = !isSmile;
      if (!isSmile) {
        lids.upper.rotation.x = THREE.MathUtils.lerp(-0.92, 0.18, upperAmt);
      }
      if (eye.brow) {
        eye.brow.position.y = pigeonRig.eyeRig.baseEyeY + eyeR * 1.45 + browY;
        eye.brow.rotation.z = browTilt;
      }
      const maxShift = eyeR * 0.36;
      eye.pupilGroup.position.set(gx * maxShift, gy * maxShift * 0.75, eyeR * 0.56);
      eye.pupilGroup.scale.setScalar(cur.pupilScale);
    };
    applyEyeState(rightEye, rightLids, cur.rUpper, tgt.rSmile, cur.rBrowY, cur.rBrowTilt, cur.rGazeX, cur.rGazeY);
    applyEyeState(leftEye, leftLids, cur.lUpper, tgt.lSmile, cur.lBrowY, cur.lBrowTilt, cur.lGazeX, cur.lGazeY);

    pigeonRig.sunglassesGroup.visible = showShades;
    if (showShades) pigeonRig.sunglassesGroup.position.y = shadesY;

    const idleShift = Math.pow(Math.max(0, Math.sin(elapsed * 1.4)), 6) * 0.14;
    pigeonRig.leftWingPivot.rotation.set(
      0.08,
      1.18 - idleShift - cur.wingSpread,
      0.14 - idleShift - cur.wingFlap
    );
    pigeonRig.rightWingPivot.rotation.set(
      0.08 + cur.waveAmt * 0.45,
      -1.18 + idleShift + cur.wingSpread + cur.waveAmt * 0.95,
      -0.14 + idleShift + cur.wingFlap + cur.waveAmt * 0.35
    );

    if (bulbAge >= 0) {
      bulbAge += dt;
      if (bulbAge >= 2.9) {
        bulbAge = -1;
        lightbulb.grp.visible = false;
      } else {
        const pop = bulbAge < 0.25 ? Math.sin((bulbAge / 0.25) * Math.PI * 0.65) * 1.2 : 1;
        const fade = bulbAge > 2.4 ? 1 - (bulbAge - 2.4) / 0.5 : 1;
        lightbulb.grp.position.set(0.1, 2.26 + Math.sin(bulbAge * 5) * 0.03, 0.15);
        lightbulb.grp.scale.setScalar(Math.max(0.01, pop * fade));
        lightbulb.halo.lookAt(camera.position);
        lightbulb.haloMat.opacity = 0.42 * fade;
      }
    }

    if (sparkleAge >= 0) {
      sparkleAge += dt;
      if (sparkleAge >= 1.1) {
        sparkleAge = -1;
        sparkleSprite.visible = false;
      } else {
        const st = sparkleAge / 1.1;
        sparkleSprite.position.set(sparkleOrigin.x, sparkleOrigin.y + st * 0.22, sparkleOrigin.z);
        sparkleSprite.scale.setScalar(0.28 * Math.sin(st * Math.PI));
        sparkleMat.opacity = Math.sin(st * Math.PI);
      }
    }
  }

  function dispose() {
    featherTex.dispose();
    sparkleTex.dispose();
    crimsonSparkleTex.dispose();
    smileTex.dispose();
    glowTex.dispose();
    moteTex.dispose();
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
  }

  // Trigger opening swoop-in right on studio scene init
  startIntroSequence();

  return {
    scene,
    camera,
    setMouseNdc,
    isHoveringInteractive,
    handlePointerDown,
    setHoverReaction,
    setAspect,
    startLaunch,
    resetGags,
    pauseAndReset,
    update,
    dispose,
  };
}
