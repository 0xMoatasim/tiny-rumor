import * as THREE from 'three';
import { createCartoonEyesRig, updateCartoonEyesRig } from './scene.js';
import { separateAgents } from './navgrid.js';

function computeGaze(fromPos, facingYaw, targetPos) {
  if (!targetPos) return { x: null, y: null };
  const dx = targetPos.x - fromPos.x;
  const dz = targetPos.z - fromPos.z;
  if (dx * dx + dz * dz < 0.02) return { x: 0, y: 0 };
  const worldYaw = Math.atan2(dx, dz);
  let rel = worldYaw - facingYaw;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return {
    x: THREE.MathUtils.clamp(Math.sin(rel) * 1.4, -1, 1),
    y: THREE.MathUtils.clamp(((targetPos.y || 0.8) - (fromPos.y + 0.6)) * 0.3, -0.7, 0.7),
  };
}

function buildBarnabyCat(spawn) {
  const root = new THREE.Group();
  root.position.set(spawn.x, 0, spawn.z);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.78 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.8 });

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), orangeMat);
  torso.scale.set(1.05, 0.85, 1.32);
  torso.position.set(0, 0.36, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  for (const sz of [-0.22, 0.04, 0.28]) {
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.05, 6, 14), stripeMat);
    stripe.position.set(0, 0.37, sz);
    bodyPivot.add(stripe);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), orangeMat);
  head.position.set(0, 0.62, 0.42);
  head.castShadow = true;
  bodyPivot.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), bellyMat);
  muzzle.position.set(0, 0.56, 0.66);
  bodyPivot.add(muzzle);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), orangeMat);
    ear.position.set(side * 0.18, 0.88, 0.38);
    ear.rotation.z = side * -0.25;
    bodyPivot.add(ear);
  }

  const eyeRig = createCartoonEyesRig({
    eyeRadius: 0.06,
    spacing: 0.115,
    eyeY: 0.68,
    eyeZ: 0.67,
    splayYaw: 0.18,
    hasBrows: true,
    browColor: 0x9a3412,
  });
  bodyPivot.add(eyeRig.group);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.38, -0.52);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.65, 8), stripeMat);
  tail.rotation.x = -0.9;
  tail.position.set(0, 0.2, -0.22);
  tailPivot.add(tail);
  bodyPivot.add(tailPivot);

  return {
    id: 'cat',
    root,
    bodyPivot,
    tailPivot,
    eyeRig,
    position: root.position,
    home: new THREE.Vector3(spawn.x, 0, spawn.z),
    state: 'SLEEP',
    stateTimer: 0,
    teaseCooldown: 6.5,
    teaseNpc: null,
    teaseTriggered: false,
    fleeTimer: 0,
    fleeTarget: new THREE.Vector3(),
    hopTimer: 0,
    cooldown: 0,
    facingYaw: 0.4,
    isThreateningPlayer: false,
    pounceVel: new THREE.Vector3(),
    bubbleText: 'Zzz',
    headWorldPos: new THREE.Vector3(),
  };
}

function buildCaptainSquawk(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.centerX, cfg.altitude, cfg.centerZ);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), whiteMat);
  body.scale.set(0.85, 0.8, 1.55);
  body.castShadow = true;
  root.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), whiteMat);
  head.position.set(0, 0.22, 0.56);
  head.castShadow = true;
  root.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 8), beakMat);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, 0.18, 0.92);
  root.add(beak);

  const eyeRig = createCartoonEyesRig({
    eyeRadius: 0.056,
    spacing: 0.125,
    eyeY: 0.26,
    eyeZ: 0.78,
    splayYaw: 0.26,
    hasBrows: true,
    browColor: 0x0f172a,
  });
  root.add(eyeRig.group);

  const wingGeo = new THREE.BoxGeometry(1.15, 0.07, 0.46);
  const wingLeftPivot = new THREE.Group();
  wingLeftPivot.position.set(-0.32, 0.12, 0.05);
  const wingLeft = new THREE.Mesh(wingGeo, slateMat);
  wingLeft.position.set(-0.56, 0, -0.05);
  wingLeft.castShadow = true;
  wingLeftPivot.add(wingLeft);
  root.add(wingLeftPivot);

  const wingRightPivot = new THREE.Group();
  wingRightPivot.position.set(0.32, 0.12, 0.05);
  const wingRight = new THREE.Mesh(wingGeo, slateMat);
  wingRight.position.set(0.56, 0, -0.05);
  wingRight.castShadow = true;
  wingRightPivot.add(wingRight);
  root.add(wingRightPivot);

  return {
    id: 'seagull',
    root,
    wingLeftPivot,
    wingRightPivot,
    eyeRig,
    position: root.position,
    cfg,
    angle: 0,
    state: 'PATROL',
    stateTimer: 0,
    fleeTimer: 0,
    fleeTarget: new THREE.Vector3(),
    teaseCooldown: 8.5,
    teaseNpc: null,
    hopTimer: 0,
    cooldown: 0,
    aggroTimer: 0,
    isThreateningPlayer: false,
    bubbleText: '',
    headWorldPos: new THREE.Vector3(),
  };
}

function buildNoodleDog(spawn) {
  const root = new THREE.Group();
  root.position.set(spawn.x, 0, spawn.z);

  const brownMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 });
  const darkBrownMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.15, 10), brownMat);
  torso.rotation.x = Math.PI * 0.5;
  torso.position.set(0, 0.34, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 12), scarfMat);
  scarf.position.set(0, 0.36, 0.44);
  bodyPivot.add(scarf);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), brownMat);
  head.position.set(0, 0.52, 0.58);
  head.castShadow = true;
  bodyPivot.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.28), brownMat);
  snout.position.set(0, 0.47, 0.78);
  bodyPivot.add(snout);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.16), darkBrownMat);
    ear.position.set(side * 0.22, 0.48, 0.52);
    ear.rotation.z = side * 0.25;
    bodyPivot.add(ear);
  }

  const eyeRig = createCartoonEyesRig({
    eyeRadius: 0.048,
    spacing: 0.092,
    eyeY: 0.58,
    eyeZ: 0.76,
    splayYaw: 0.15,
    hasBrows: true,
    browColor: 0x451a03,
  });
  bodyPivot.add(eyeRig.group);

  const legs = [];
  const legGeo = new THREE.CylinderGeometry(0.055, 0.05, 0.24, 8);
  for (const lx of [-0.14, 0.14]) {
    for (const lz of [-0.38, 0.38]) {
      const leg = new THREE.Mesh(legGeo, brownMat);
      leg.position.set(lx, 0.12, lz);
      leg.castShadow = true;
      bodyPivot.add(leg);
      legs.push(leg);
    }
  }

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.35, 8), brownMat);
  tail.position.set(0, 0.44, -0.62);
  tail.rotation.x = -0.6;
  bodyPivot.add(tail);

  return {
    id: 'dog',
    root,
    bodyPivot,
    legs,
    tail,
    eyeRig,
    position: root.position,
    facingYaw: 0,
    waypoint: new THREE.Vector3(spawn.x + 4, 0, spawn.z - 4),
    state: 'WANDER_PLAZA',
    stateTimer: 5.0,
    playerIgnoreTimer: 2.0,
    chaseTimer: 0,
    teaseNpc: null,
    teaseAngle: 0,
    teaseTriggered: false,
    fleeTimer: 0,
    fleeTarget: new THREE.Vector3(),
    hopTimer: 0,
    yapTimer: 0,
    barkNpcTimer: 0,
    runPhase: 0,
    isThreateningPlayer: false,
    bubbleText: '',
    headWorldPos: new THREE.Vector3(),
  };
}

function buildGrannyCrumb(spawn) {
  const root = new THREE.Group();
  root.position.set(spawn.x, 0, spawn.z);

  const cardiganMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.76 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.88 });

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.62, 12), skirtMat);
  skirt.position.y = 0.34;
  skirt.castShadow = true;
  root.add(skirt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.56, 12), cardiganMat);
  torso.position.y = 0.86;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skinMat);
  head.position.y = 1.32;
  head.castShadow = true;
  root.add(head);

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), hairMat);
  bun.position.set(0, 1.48, -0.14);
  root.add(bun);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hairCap.position.y = 1.35;
  root.add(hairCap);

  const eyeRig = createCartoonEyesRig({
    eyeRadius: 0.044,
    spacing: 0.078,
    eyeY: 1.34,
    eyeZ: 0.195,
    splayYaw: 0.12,
    hasBrows: true,
    browColor: 0xcbd5e1,
  });
  root.add(eyeRig.group);

  const glassMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 6, 12), glassMat);
    rim.position.set(side * 0.08, 1.34, 0.22);
    root.add(rim);
  }

  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.18), bagMat);
  bag.position.set(0.24, 0.82, 0.24);
  bag.castShadow = true;
  root.add(bag);

  return {
    id: 'granny',
    root,
    bag,
    eyeRig,
    position: root.position,
    facingYaw: 0,
    waypoint: new THREE.Vector3(-4, 0, 5),
    state: 'STROLL',
    fleeTimer: 0,
    fleeTarget: new THREE.Vector3(),
    hopTimer: 0,
    tossTimer: 3.5,
    bagCooldown: 0,
    bubbleTimer: 0,
    isThreateningPlayer: false,
    bubbleText: '',
    headWorldPos: new THREE.Vector3(),
  };
}

function buildPoliceOfficer(cfg, idx, levelId = 2) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);

  const navyMat = new THREE.MeshStandardMaterial({
    color: levelId === 3 ? 0x38bdf8 : 0x1e3a8a,
    roughness: 0.72,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.5 });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const legGeo = new THREE.BoxGeometry(0.17, 0.54, 0.19);
  const legLeftPivot = new THREE.Group();
  legLeftPivot.position.set(-0.12, 0.54, 0);
  const legL = new THREE.Mesh(legGeo, darkMat);
  legL.position.y = -0.27;
  legLeftPivot.add(legL);

  const legRightPivot = new THREE.Group();
  legRightPivot.position.set(0.12, 0.54, 0);
  const legR = new THREE.Mesh(legGeo, darkMat);
  legR.position.y = -0.27;
  legRightPivot.add(legR);
  bodyPivot.add(legLeftPivot, legRightPivot);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.68, 12), navyMat);
  torso.position.y = 0.88;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12), darkMat);
  belt.position.y = 0.62;
  bodyPivot.add(belt);

  const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), goldMat);
  badge.position.set(0.12, 1.02, 0.26);
  bodyPivot.add(badge);

  const armGeo = new THREE.BoxGeometry(0.14, 0.5, 0.15);
  const armLeftPivot = new THREE.Group();
  armLeftPivot.position.set(-0.33, 1.12, 0);
  const armL = new THREE.Mesh(armGeo, navyMat);
  armL.position.y = -0.21;
  armLeftPivot.add(armL);

  const armRightPivot = new THREE.Group();
  armRightPivot.position.set(0.33, 1.12, 0);
  const armR = new THREE.Mesh(armGeo, navyMat);
  armR.position.y = -0.21;
  armRightPivot.add(armR);
  bodyPivot.add(armLeftPivot, armRightPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), skinMat);
  head.position.y = 1.44;
  head.castShadow = true;
  bodyPivot.add(head);

  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.16, 12), navyMat);
  capCrown.position.y = 1.66;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.22), darkMat);
  visor.position.set(0, 1.59, 0.22);
  const capCrest = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldMat);
  capCrest.position.set(0, 1.68, 0.25);
  bodyPivot.add(capCrown, visor, capCrest);

  const eyeRig = createCartoonEyesRig({
    eyeRadius: 0.048,
    spacing: 0.088,
    eyeY: 1.48,
    eyeZ: 0.225,
    splayYaw: 0.14,
    hasBrows: true,
    browColor: 0x0f172a,
  });
  bodyPivot.add(eyeRig.group);

  // Soft red patrol alert ring
  const alertRingMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const alertRing = new THREE.Mesh(new THREE.RingGeometry(3.3, 3.65, 28), alertRingMat);
  alertRing.rotation.x = -Math.PI / 2;
  alertRing.position.y = 0.05;
  root.add(alertRing);

  return {
    id: `officer-${idx}`,
    isOfficer: true,
    cfg,
    root,
    bodyPivot,
    legLeftPivot,
    legRightPivot,
    armLeftPivot,
    armRightPivot,
    eyeRig,
    alertRing,
    alertRingMat,
    position: root.position,
    facingYaw: 0,
    state: 'PATROL',
    patrolToB: true,
    chaseTimer: 0,
    cooldown: 0,
    fleeTimer: 0,
    fleeTarget: new THREE.Vector3(),
    hopTimer: 0,
    walkPhase: Math.random() * Math.PI * 2,
    isThreateningPlayer: false,
    bubbleTimer: 0,
    bubbleText: '',
    headWorldPos: new THREE.Vector3(),
  };
}

function pickFleeDestination(fromPos, level) {
  const halfW = level.plaza.width * 0.5 - 4.0;
  const minZ = -level.plaza.depth * 0.5 + 4.0;
  const maxZ = level.plaza.playableMaxZ ? level.plaza.playableMaxZ - 2.0 : level.plaza.depth * 0.5 - 4.0;
  const dx = (Math.random() - 0.5) * 8 - fromPos.x * 0.6;
  const dz = (Math.random() - 0.5) * 8 - fromPos.z * 0.6;
  const len = Math.max(0.01, Math.hypot(dx, dz));
  return new THREE.Vector3(
    THREE.MathUtils.clamp((dx / len) * 24, -halfW, halfW),
    0,
    THREE.MathUtils.clamp((dz / len) * 24, minZ, maxZ)
  );
}

/**
 * Manages rivals per level:
 * - Level 1: Barnaby Cat, Captain Squawk Seagull, Noodle Wiener Dog, Granny Crumb
 * - Level 2: 2 Patrolling Police Officers + Captain Squawk Seagull
 */
export function createRivalsManager(scene, level, navGrid, manpu = null) {
  const rivalsRoot = new THREE.Group();
  scene.add(rivalsRoot);

  const rCfg = level.rivals;
  const seagull = buildCaptainSquawk(rCfg.seagull);
  rivalsRoot.add(seagull.root);

  const cat = rCfg.cat ? buildBarnabyCat(rCfg.cat) : null;
  const dog = rCfg.dog ? buildNoodleDog(rCfg.dog) : null;
  const granny = rCfg.granny ? buildGrannyCrumb(rCfg.granny) : null;
  if (cat) rivalsRoot.add(cat.root);
  if (dog) rivalsRoot.add(dog.root);
  if (granny) rivalsRoot.add(granny.root);

  const officers = (rCfg.officers || []).map((oCfg, idx) => {
    const off = buildPoliceOfficer(oCfg, idx, level.id);
    rivalsRoot.add(off.root);
    return off;
  });

  const crumbClusters = [];
  if (granny) {
    const crumbMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.5,
    });
    const crumbGeo = new THREE.DodecahedronGeometry(0.11, 0);

    for (let i = 0; i < 8; i++) {
      const grp = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const bit = new THREE.Mesh(crumbGeo, crumbMat);
        bit.position.set((Math.random() - 0.5) * 0.85, 0.08, (Math.random() - 0.5) * 0.85);
        grp.add(bit);
      }
      grp.visible = false;
      rivalsRoot.add(grp);
      crumbClusters.push({ active: false, group: grp, position: grp.position, timer: 0, isShower: false });
    }
  }

  let giantCrumbTarget = null;
  let giantCrumbTimer = 0;

  function spawnCrumbCluster(pos, isShower = false) {
    const slot = crumbClusters.find((c) => !c.active) || crumbClusters[0];
    slot.active = true;
    slot.isShower = isShower;
    slot.timer = isShower ? 7.5 : 8.5;
    slot.position.set(pos.x, 0, pos.z);
    slot.group.scale.setScalar(isShower ? 1.85 : 1.0);
    slot.group.visible = true;
    if (isShower) {
      giantCrumbTarget = slot.position.clone();
      giantCrumbTimer = 5.5;
    }
  }

  function steerGroundAgent(actor, targetPos, speed, dt) {
    actor.repathTimer = (actor.repathTimer || 0) - dt;
    if (!actor.navGoal) actor.navGoal = new THREE.Vector3(999, 0, 999);
    if (!actor.path) actor.path = [];

    const goalMoved = Math.hypot(targetPos.x - actor.navGoal.x, targetPos.z - actor.navGoal.z) > 1.8;
    if (actor.path.length === 0 || actor.pathIndex >= actor.path.length || (goalMoved && actor.repathTimer <= 0)) {
      actor.navGoal.set(targetPos.x, 0, targetPos.z);
      actor.path = navGrid.findPath(actor.position.x, actor.position.z, targetPos.x, targetPos.z);
      actor.pathIndex = 0;
      actor.repathTimer = 0.85;
    }

    const wp = actor.path[actor.pathIndex] || targetPos;
    let dx = wp.x - actor.position.x;
    let dz = wp.z - actor.position.z;
    let d = Math.hypot(dx, dz);
    if (d < 0.5 && actor.pathIndex < actor.path.length - 1) {
      actor.pathIndex += 1;
      const nwp = actor.path[actor.pathIndex];
      dx = nwp.x - actor.position.x;
      dz = nwp.z - actor.position.z;
      d = Math.hypot(dx, dz);
    }

    if (d < 0.22) return { yaw: actor.facingYaw, moving: false };

    const nx = dx / d;
    const nz = dz / d;
    actor.position.x += nx * speed * dt;
    actor.position.z += nz * speed * dt;
    navGrid.resolveCollisions(actor.position, 0.48);

    const halfW = level.plaza.width * 0.5 - level.plaza.boundaryPadding;
    const minZ = -level.plaza.depth * 0.5 + level.plaza.boundaryPadding;
    const maxZ = level.plaza.playableMaxZ || level.plaza.depth * 0.5 - level.plaza.boundaryPadding;
    actor.position.x = THREE.MathUtils.clamp(actor.position.x, -halfW, halfW);
    actor.position.z = THREE.MathUtils.clamp(actor.position.z, minZ, maxZ);

    const desiredYaw = Math.atan2(nx, nz);
    let diff = desiredYaw - actor.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return { yaw: actor.facingYaw + diff * Math.min(1, dt * 10), moving: true };
  }

  function reset() {
    seagull.position.set(seagull.cfg.centerX, seagull.cfg.altitude, seagull.cfg.centerZ);
    seagull.angle = 0;
    seagull.state = 'PATROL';
    seagull.cooldown = 0;
    seagull.aggroTimer = 0;
    seagull.teaseCooldown = 8.0;
    seagull.teaseNpc = null;
    seagull.fleeTimer = 0;
    seagull.isThreateningPlayer = false;
    seagull.bubbleText = '';

    if (cat) {
      cat.position.copy(cat.home);
      cat.state = 'SLEEP';
      cat.cooldown = 0;
      cat.stateTimer = 0;
      cat.teaseCooldown = 6.5;
      cat.teaseNpc = null;
      cat.teaseTriggered = false;
      cat.fleeTimer = 0;
      cat.hopTimer = 0;
      cat.isThreateningPlayer = false;
      cat.bubbleText = 'Zzz';
      cat.bodyPivot.scale.set(1, 1, 1);
    }

    if (dog) {
      dog.position.set(rCfg.dog.x, 0, rCfg.dog.z);
      dog.state = 'WANDER_PLAZA';
      dog.stateTimer = 4.5;
      dog.playerIgnoreTimer = 3.0;
      dog.chaseTimer = 0;
      dog.teaseNpc = null;
      dog.teaseTriggered = false;
      dog.fleeTimer = 0;
      dog.hopTimer = 0;
      dog.yapTimer = 0;
      dog.barkNpcTimer = 0;
      dog.isThreateningPlayer = false;
      dog.bubbleText = '';
    }

    if (granny) {
      granny.position.set(rCfg.granny.x, 0, rCfg.granny.z);
      granny.state = 'STROLL';
      granny.fleeTimer = 0;
      granny.hopTimer = 0;
      granny.tossTimer = 3.2;
      granny.bagCooldown = 0;
      granny.bubbleTimer = 0;
      granny.isThreateningPlayer = false;
      granny.bubbleText = '';
    }

    for (let i = 0; i < officers.length; i++) {
      const off = officers[i];
      off.position.set(off.cfg.x, 0, off.cfg.z);
      off.state = 'PATROL';
      off.patrolToB = true;
      off.chaseTimer = 0;
      off.cooldown = 0;
      off.fleeTimer = 0;
      off.hopTimer = 0;
      off.isThreateningPlayer = false;
      off.bubbleTimer = 0;
      off.bubbleText = '';
      off.path = [];
      off.alertRingMat.opacity = 0.22;
    }

    giantCrumbTarget = null;
    giantCrumbTimer = 0;
    for (const c of crumbClusters) {
      c.active = false;
      c.group.visible = false;
    }
  }

  function findNearestScareTarget(pigeonPos, maxDist = 4.2) {
    const actors = [seagull, ...officers];
    if (cat) actors.push(cat);
    if (dog) actors.push(dog);
    if (granny) actors.push(granny);

    let best = null;
    let bestDist = maxDist;
    for (let i = 0; i < actors.length; i++) {
      const actor = actors[i];
      if (actor.state === 'SCARED_FLEE') continue;
      const d = Math.hypot(
        actor.position.x - pigeonPos.x,
        actor.position.y + 0.5 - pigeonPos.y,
        actor.position.z - pigeonPos.z
      );
      if (d < bestDist) {
        bestDist = d;
        best = { actor, dist: d };
      }
    }
    return best;
  }

  function scareAwayRival(actor, fromPos, { particles, audio, ui, camera, wasDefense = false }) {
    if (!actor) return false;
    actor.state = 'SCARED_FLEE';
    actor.isThreateningPlayer = false;
    actor.fleeTimer = 8.5 + Math.random() * 3.5;
    actor.fleeTarget.copy(pickFleeDestination(fromPos, level));
    actor.hopTimer = 0.36;

    particles.spawnImpactSparks(actor.position, wasDefense ? 0x60a5fa : 0xef4444);
    particles.spawnSweatDrops(actor.position, 4);
    if (manpu) {
      if (actor === cat) manpu.popSnot('cat_snot');
      manpu.spawnSpirals(actor, {
        ownerId: actor.isOfficer ? `off_${officers.indexOf(actor)}` : actor.id || 'rival',
        offsetY: actor === seagull ? 1.15 : actor.isOfficer ? 1.98 : actor === granny ? 1.85 : 1.25,
        duration: 1.8,
      });
    }
    if (camera) camera.addShake(0.24, 0.18);

    if (actor.isOfficer) {
      actor.cooldown = 8.0;
      actor.bubbleText = wasDefense ? 'WHISTLE DROPPED!' : 'HEY! ASSAULT!';
      ui.showToast(
        wasDefense ? 'SELF-DEFENSE! Officer backed off!' : 'RUDE (-100)! Officer wasn’t chasing you!'
      );
    } else if (actor === cat) {
      cat.bubbleText = 'MRROW?!';
      ui.showToast(
        wasDefense ? 'SELF-DEFENSE! Barnaby backed off!' : 'RUDE (-100)! Barnaby was just chilling!'
      );
    } else if (actor === dog) {
      dog.bubbleText = 'YELP!';
      dog.playerIgnoreTimer = 12.5;
      ui.showToast(
        wasDefense ? 'SELF-DEFENSE! Noodle backed off!' : 'RUDE (-100)! Noodle wasn’t chasing you!'
      );
    } else if (actor === seagull) {
      seagull.bubbleText = 'MY FEATHERS!!';
      seagull.fleeTarget.y = seagull.cfg.altitude + 2.5;
      particles.spawnFeathers(seagull.position, 5, null);
      ui.showToast(
        wasDefense ? 'SELF-DEFENSE! Captain Squawk backed off!' : 'RUDE (-100)! Squawk was just circling!'
      );
    } else if (actor === granny) {
      granny.bubbleText = 'OH MY!';
      granny.bagCooldown = 7.0;
      audio.playCrumbSprinkle();
      spawnCrumbCluster(granny.position, true);
      ui.showToast('RUDE (-100)! Don’t peck Granny Crumb!');
    }
    return true;
  }

  function notifyPlayerCommotion(originPos, pigeonPos, audio) {
    if (!officers.length || !pigeonPos || pigeonPos.y > 2.8) return;
    for (let i = 0; i < officers.length; i++) {
      const off = officers[i];
      if (off.state !== 'PATROL' || off.cooldown > 0) continue;
      const d = Math.hypot(originPos.x - off.position.x, originPos.z - off.position.z);
      if (d <= 10.5) {
        off.state = 'CHASE_PLAYER';
        off.chaseTimer = 3.5;
        off.isThreateningPlayer = true;
        off.bubbleText = 'HEY! HALT, BIRD!';
        off.bubbleTimer = 1.6;
        off.veinCooldown = 1.1;
        if (audio) audio.playPoliceWhistle();
        if (manpu) {
          manpu.spawnSteamPuffs(off, { offsetY: 1.72 });
          manpu.spawnVeins(off, { ownerId: `off_${i}`, offsetY: 1.92 });
        }
      }
    }
  }

  function notifyAerialCoo(pigeonPos, audio) {
    if (seagull.cooldown > 0 || seagull.state === 'SCARED_FLEE') return;
    const d = Math.hypot(pigeonPos.x - seagull.position.x, pigeonPos.z - seagull.position.z);
    if (d < 22) {
      seagull.state = 'SWOOP';
      seagull.aggroTimer = 3.2;
      seagull.bubbleText = level.id === 3 ? 'MY RUNWAY!!' : 'MINE!!';
      audio.playSeagullSquawk();
    }
  }

  function pickTargetNpc(npcs, nearPos) {
    const list = npcs.npcs;
    if (!list.length) return null;
    const candidates = list.filter(
      (n) => Math.hypot(n.position.x - nearPos.x, n.position.z - nearPos.z) < 22
    );
    const pool = candidates.length ? candidates : list;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function updateTitleAmbient(dt, elapsed) {
    seagull.angle += dt * 0.42;
    const sx = seagull.cfg.centerX + Math.cos(seagull.angle) * seagull.cfg.radiusX;
    const sz = seagull.cfg.centerZ + Math.sin(seagull.angle) * seagull.cfg.radiusZ;
    const nextX = seagull.cfg.centerX + Math.cos(seagull.angle + 0.05) * seagull.cfg.radiusX;
    const nextZ = seagull.cfg.centerZ + Math.sin(seagull.angle + 0.05) * seagull.cfg.radiusZ;
    seagull.position.set(sx, seagull.cfg.altitude + Math.sin(elapsed * 1.6) * 0.5, sz);
    seagull.root.rotation.y = Math.atan2(nextX - sx, nextZ - sz);
    const flap = Math.sin(elapsed * 8.5) * 0.45;
    seagull.wingLeftPivot.rotation.z = -flap;
    seagull.wingRightPivot.rotation.z = flap;
    updateCartoonEyesRig(seagull.eyeRig, dt, {});

    if (cat) {
      cat.tailPivot.rotation.z = Math.sin(elapsed * 2.5) * 0.25;
      updateCartoonEyesRig(cat.eyeRig, dt, {});
      if (manpu) {
        manpu.keepSnotBubble('cat_snot', cat.position, cat.root, { offsetY: 0.56, forwardDist: 0.74 });
      }
    }
    if (dog) updateCartoonEyesRig(dog.eyeRig, dt, {});
    if (granny) updateCartoonEyesRig(granny.eyeRig, dt, {});
    for (const off of officers) {
      updateCartoonEyesRig(off.eyeRig, dt, {});
    }
  }

  function update(dt, elapsed, { pigeon, props, npcs, particles, audio, ui, camera = null }) {
    const pPos = pigeon.position;
    const inInterior = Boolean(props.isPointInInterior(pPos));
    const groundActors = [...officers];
    if (cat) groundActors.push(cat);
    if (dog) groundActors.push(dog);
    if (granny) groundActors.push(granny);
    separateAgents([...groundActors, ...npcs.npcs], 1.0);

    if (giantCrumbTimer > 0) {
      giantCrumbTimer = Math.max(0, giantCrumbTimer - dt);
      if (giantCrumbTimer === 0) giantCrumbTarget = null;
    }

    // ------------------------------------------------------------------------
    // LEVEL 1: BARNABY THE CHONKY ALLEY CAT
    // ------------------------------------------------------------------------
    if (cat) {
    if (cat.cooldown > 0) cat.cooldown = Math.max(0, cat.cooldown - dt);
    if (cat.hopTimer > 0) cat.hopTimer = Math.max(0, cat.hopTimer - dt);
    const catDist = Math.hypot(pPos.x - cat.position.x, pPos.z - cat.position.z);
    let catGazeTarget = null;

    if (cat.state === 'SCARED_FLEE') {
      cat.fleeTimer -= dt;
      const step = steerGroundAgent(cat, cat.fleeTarget, 9.2, dt);
      cat.facingYaw = step.yaw;
      catGazeTarget = pPos;
      if (cat.fleeTimer <= 0 || !step.moving) {
        cat.state = 'COOLDOWN';
        cat.stateTimer = 1.5;
        cat.cooldown = 3.0;
        cat.bubbleText = '';
      }
    } else if (giantCrumbTarget && cat.state !== 'POUNCE') {
      if (manpu) manpu.popSnot('cat_snot');
      const step = steerGroundAgent(cat, giantCrumbTarget, 4.5, dt);
      cat.facingYaw = step.yaw;
      cat.bubbleText = 'Ooh crumbs!';
      catGazeTarget = giantCrumbTarget;
    } else if (cat.state === 'SLEEP') {
      cat.bubbleText = 'Zzz';
      cat.bodyPivot.scale.set(1, 1 + Math.sin(elapsed * 2.2) * 0.04, 1);
      if (manpu) {
        manpu.keepSnotBubble('cat_snot', cat.position, cat.root, { offsetY: 0.56, forwardDist: 0.74 });
      }
      cat.teaseCooldown -= dt;
      if (!inInterior && cat.cooldown <= 0 && catDist < 4.5 && pPos.y < 1.35) {
        cat.state = 'ALERT';
        cat.stateTimer = 0.42;
        cat.bubbleText = 'HISS!';
        audio.playCatHiss();
        if (manpu) manpu.popSnot('cat_snot');
      } else if (cat.teaseCooldown <= 0) {
        cat.teaseCooldown = 11 + Math.random() * 5;
        cat.teaseNpc = pickTargetNpc(npcs, cat.position);
        if (cat.teaseNpc) {
          cat.state = 'TEASE_NPC';
          cat.stateTimer = 3.6;
          cat.teaseTriggered = false;
          cat.bubbleText = 'MEOW!';
          if (manpu) manpu.popSnot('cat_snot');
        }
      }
    } else if (cat.state === 'TEASE_NPC') {
      cat.stateTimer -= dt;
      const npc = cat.teaseNpc;
      if (!npc || cat.stateTimer <= 0) {
        cat.state = 'COOLDOWN';
        cat.stateTimer = 1.2;
      } else {
        catGazeTarget = npc.position;
        const dNpc = Math.hypot(npc.position.x - cat.position.x, npc.position.z - cat.position.z);
        if (dNpc > 1.15) {
          const step = steerGroundAgent(cat, npc.position, 4.2, dt);
          cat.facingYaw = step.yaw;
        } else if (!cat.teaseTriggered) {
          cat.teaseTriggered = true;
          audio.playCatHiss();
          const beaten = npcs.teaseByRival(npc, cat.position, 'cat', { audio, particles });
          if (beaten) {
            cat.state = 'SCARED_FLEE';
            cat.fleeTimer = 8.0;
            cat.fleeTarget.copy(pickFleeDestination(npc.position, level));
            cat.hopTimer = 0.35;
            cat.bubbleText = 'MRROW?!';
            particles.spawnSweatDrops(cat.position, 3);
            if (manpu) manpu.spawnSpirals(cat, { ownerId: 'cat', offsetY: 1.2 });
          }
        }
      }
    } else if (cat.state === 'ALERT') {
      cat.stateTimer -= dt;
      cat.facingYaw = Math.atan2(pPos.x - cat.position.x, pPos.z - cat.position.z);
      catGazeTarget = pPos;
      cat.bodyPivot.scale.set(1.22, 1.28, 1.15);
      if (cat.stateTimer <= 0) {
        cat.state = 'POUNCE';
        cat.stateTimer = 0.65;
        const dx = pPos.x - cat.position.x;
        const dz = pPos.z - cat.position.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        cat.pounceVel.set((dx / len) * 11.2, 0, (dz / len) * 11.2);
      }
    } else if (cat.state === 'POUNCE') {
      cat.stateTimer -= dt;
      catGazeTarget = pPos;
      cat.position.x += cat.pounceVel.x * dt;
      cat.position.z += cat.pounceVel.z * dt;
      navGrid.resolveCollisions(cat.position, 0.48);
      cat.bodyPivot.scale.set(0.95, 0.85, 1.25);
      const hitDist = Math.hypot(pPos.x - cat.position.x, pPos.z - cat.position.z);
      if (hitDist < 0.98 && pPos.y < 1.3 && !inInterior) {
        pigeon.applyKnockback(cat.pounceVel.x * 0.95, 8.2, cat.pounceVel.z * 0.95, 0.8, particles);
        if (camera?.triggerVibration) {
          camera.triggerVibration({ intensity: 0.22, duration: 0.14, hapticMs: 24 });
        }
        audio.playCatHiss();
        ui.showToast('BARNABY SWATTED YOU! Left-Click him or fly overhead!');
        cat.state = 'COOLDOWN';
        cat.cooldown = 3.2;
        cat.stateTimer = 1.6;
      } else if (cat.stateTimer <= 0) {
        cat.state = 'COOLDOWN';
        cat.cooldown = 2.4;
        cat.stateTimer = 1.4;
        cat.bubbleText = catDist < 6 && pPos.y >= 1.3 ? 'Grrr...' : '';
      }
    } else if (cat.state === 'COOLDOWN') {
      cat.stateTimer -= dt;
      const step = steerGroundAgent(cat, cat.home, 3.2, dt);
      cat.facingYaw = step.yaw;
      if (!step.moving && cat.stateTimer <= 0) {
        cat.state = 'SLEEP';
      }
    }

    cat.isThreateningPlayer = cat.state === 'ALERT' || cat.state === 'POUNCE';
    cat.root.rotation.y = cat.facingYaw;
    cat.bodyPivot.position.y = cat.hopTimer > 0 ? Math.sin((cat.hopTimer / 0.36) * Math.PI) * 0.85 : 0;
    cat.tailPivot.rotation.z = Math.sin(elapsed * 6) * 0.35;
    cat.headWorldPos.set(cat.position.x, 1.25 + cat.bodyPivot.position.y, cat.position.z);
    const catGaze = computeGaze(cat.position, cat.facingYaw, catGazeTarget);
    updateCartoonEyesRig(cat.eyeRig, dt, {
      gazeX: catGaze.x,
      gazeY: catGaze.y,
      widen: cat.state === 'SCARED_FLEE' ? 1.45 : cat.state === 'ALERT' ? 1.2 : 1.0,
      browAngle: cat.state === 'SCARED_FLEE' ? 0.35 : -0.35,
      browLift: cat.state === 'SCARED_FLEE' ? 0.03 : 0,
    });
    } // end cat

    // ------------------------------------------------------------------------
    // 2. CAPTAIN SQUAWK THE RIVAL SEAGULL
    // ------------------------------------------------------------------------
    if (seagull.cooldown > 0) seagull.cooldown = Math.max(0, seagull.cooldown - dt);
    let gullGazeTarget = null;

    if (seagull.state === 'SCARED_FLEE') {
      seagull.fleeTimer -= dt;
      const dx = seagull.fleeTarget.x - seagull.position.x;
      const dy = (seagull.cfg.altitude + 3.0) - seagull.position.y;
      const dz = seagull.fleeTarget.z - seagull.position.z;
      const d = Math.max(0.01, Math.hypot(dx, dy, dz));
      seagull.position.x += (dx / d) * 14.5 * dt;
      seagull.position.y += (dy / d) * 7.5 * dt;
      seagull.position.z += (dz / d) * 14.5 * dt;
      seagull.root.rotation.y = Math.atan2(dx, dz);
      if (seagull.fleeTimer <= 0 || d < 1.5) {
        seagull.state = 'PATROL';
        seagull.cooldown = 4.0;
        seagull.bubbleText = '';
      }
    } else if (inInterior) {
      seagull.state = 'PATROL';
      seagull.bubbleText = '';
    } else if (seagull.state === 'PATROL') {
      seagull.angle += dt * 0.45;
      const tx = seagull.cfg.centerX + Math.cos(seagull.angle) * seagull.cfg.radiusX;
      const tz = seagull.cfg.centerZ + Math.sin(seagull.angle) * seagull.cfg.radiusZ;
      const ty = seagull.cfg.altitude + Math.sin(elapsed * 1.6) * 0.5;
      seagull.root.rotation.y = Math.atan2(tx - seagull.position.x, tz - seagull.position.z);
      seagull.position.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 3));
      seagull.bubbleText = '';

      seagull.teaseCooldown -= dt;
      const dHoriz = Math.hypot(pPos.x - seagull.position.x, pPos.z - seagull.position.z);
      if (seagull.cooldown <= 0 && pPos.y > 4.5 && dHoriz < 14.5) {
        seagull.state = 'SWOOP';
        seagull.aggroTimer = 3.0;
        seagull.bubbleText = level.id === 3 ? 'MY RUNWAY!!' : 'MINE!!';
        audio.playSeagullSquawk();
      } else if (seagull.teaseCooldown <= 0) {
        seagull.teaseCooldown = 10 + Math.random() * 5;
        seagull.teaseNpc = pickTargetNpc(npcs, seagull.position);
        if (seagull.teaseNpc) {
          seagull.state = 'SWOOP_NPC';
          seagull.aggroTimer = 3.2;
          seagull.bubbleText = level.id === 3 ? 'MY RUNWAY!!' : 'MINE!';
          audio.playSeagullSquawk();
        }
      }
    } else if (seagull.state === 'SWOOP_NPC') {
      seagull.aggroTimer -= dt;
      const npc = seagull.teaseNpc;
      if (!npc || seagull.aggroTimer <= 0) {
        seagull.state = 'PATROL';
        seagull.bubbleText = '';
      } else {
        gullGazeTarget = npc.position;
        const dx = npc.position.x - seagull.position.x;
        const dy = 2.2 - seagull.position.y;
        const dz = npc.position.z - seagull.position.z;
        const d = Math.max(0.01, Math.hypot(dx, dy, dz));
        seagull.position.x += (dx / d) * 11.0 * dt;
        seagull.position.y += (dy / d) * 8.0 * dt;
        seagull.position.z += (dz / d) * 11.0 * dt;
        seagull.root.rotation.y = Math.atan2(dx, dz);
        if (d < 1.3) {
          const beaten = npcs.teaseByRival(npc, seagull.position, 'seagull', { audio, particles });
          if (beaten) {
            seagull.state = 'SCARED_FLEE';
            seagull.fleeTimer = 8.0;
            seagull.fleeTarget.copy(pickFleeDestination(npc.position, level));
            seagull.bubbleText = 'MY FEATHERS!!';
            particles.spawnFeathers(seagull.position, 4, null);
            if (manpu) manpu.spawnSpirals(seagull, { ownerId: 'seagull', offsetY: 1.15 });
          } else {
            seagull.state = 'PATROL';
            seagull.bubbleText = '';
          }
        }
      }
    } else if (seagull.state === 'SWOOP') {
      seagull.aggroTimer -= dt;
      gullGazeTarget = pPos;
      const dx = pPos.x - seagull.position.x;
      const dy = pPos.y + 0.35 - seagull.position.y;
      const dz = pPos.z - seagull.position.z;
      const d = Math.max(0.01, Math.hypot(dx, dy, dz));
      seagull.position.x += (dx / d) * 12.2 * dt;
      seagull.position.y += (dy / d) * 10.5 * dt;
      seagull.position.z += (dz / d) * 12.2 * dt;
      seagull.root.rotation.y = Math.atan2(dx, dz);

      if (d < 1.15) {
        pigeon.applyKnockback((dx / d) * 9.5, 2.2, (dz / d) * 9.5, 0.55, particles);
        if (camera?.triggerVibration) {
          camera.triggerVibration({ intensity: 0.22, duration: 0.14, hapticMs: 24 });
        }
        audio.playSeagullSquawk();
        ui.showToast('CAPTAIN SQUAWK! Left-Click him or Dive [C]!');
        seagull.state = 'PATROL';
        seagull.cooldown = 4.2;
        seagull.bubbleText = '';
      } else if (seagull.aggroTimer <= 0 || pPos.y < 3.4) {
        seagull.state = 'PATROL';
        seagull.cooldown = 2.6;
        seagull.bubbleText = '';
        if (manpu) manpu.spawnSighPuff(seagull, { offsetY: 0.72, forwardDist: 0.42 });
      }
    }

    seagull.isThreateningPlayer = seagull.state === 'SWOOP';
    const gullFlap = Math.sin(elapsed * (seagull.state === 'PATROL' ? 9 : 17)) * 0.52;
    seagull.wingLeftPivot.rotation.z = -gullFlap;
    seagull.wingRightPivot.rotation.z = gullFlap;
    seagull.headWorldPos.set(seagull.position.x, seagull.position.y + 0.9, seagull.position.z);
    const gullGaze = computeGaze(seagull.position, seagull.root.rotation.y, gullGazeTarget);
    updateCartoonEyesRig(seagull.eyeRig, dt, {
      gazeX: gullGaze.x,
      gazeY: gullGaze.y,
      widen: seagull.state === 'SCARED_FLEE' ? 1.48 : 1.05,
      browAngle: seagull.state === 'SCARED_FLEE' ? 0.35 : -0.45,
      browLift: seagull.state === 'SCARED_FLEE' ? 0.03 : 0,
    });

    // ------------------------------------------------------------------------
    // LEVEL 1: NOODLE THE YAPPY WIENER DOG
    // ------------------------------------------------------------------------
    if (dog) {
    if (dog.yapTimer > 0) dog.yapTimer = Math.max(0, dog.yapTimer - dt);
    if (dog.barkNpcTimer > 0) dog.barkNpcTimer = Math.max(0, dog.barkNpcTimer - dt);
    if (dog.playerIgnoreTimer > 0) dog.playerIgnoreTimer = Math.max(0, dog.playerIgnoreTimer - dt);
    if (dog.hopTimer > 0) dog.hopTimer = Math.max(0, dog.hopTimer - dt);

    const dogDist = Math.hypot(pPos.x - dog.position.x, pPos.z - dog.position.z);
    let dogGazeTarget = null;
    let dogMoving = false;
    let dogSpeed = 3.0;

    if (dog.state === 'SCARED_FLEE') {
      dog.fleeTimer -= dt;
      dogSpeed = 9.4;
      const step = steerGroundAgent(dog, dog.fleeTarget, dogSpeed, dt);
      dog.facingYaw = step.yaw;
      dogMoving = step.moving;
      dogGazeTarget = pPos;
      if (dog.fleeTimer <= 0 || !step.moving) {
        dog.state = 'WANDER_PLAZA';
        dog.stateTimer = 5.0;
        dog.bubbleText = '';
      }
    } else if (giantCrumbTarget) {
      dogSpeed = 6.2;
      const step = steerGroundAgent(dog, giantCrumbTarget, dogSpeed, dt);
      dog.facingYaw = step.yaw;
      dogMoving = step.moving;
      dog.bubbleText = 'CRUMBS!!';
      dogGazeTarget = giantCrumbTarget;
    } else if (dog.state === 'CHASE_PLAYER') {
      dog.chaseTimer -= dt;
      dogGazeTarget = pPos;
      dogSpeed = 6.0;
      if (inInterior || pPos.y > 1.8 || dogDist > 12.5 || dog.chaseTimer <= 0) {
        dog.playerIgnoreTimer = 10.0 + Math.random() * 4.0;
        if (manpu) manpu.spawnSighPuff(dog, { offsetY: 0.68, forwardDist: 0.55 });
        if (pPos.y >= 0.55 && pPos.y <= 1.8 && dogDist < 4.0 && !inInterior) {
          dog.state = 'BARK_UP';
          dog.stateTimer = 2.0;
        } else {
          dog.state = 'WANDER_PLAZA';
          dog.stateTimer = 5.5;
          dog.bubbleText = '';
        }
      } else {
        const step = steerGroundAgent(dog, pPos, dogSpeed, dt);
        dog.facingYaw = step.yaw;
        dogMoving = step.moving;
        dog.bubbleText = 'YAP! YAP!';
        if (dog.yapTimer <= 0) {
          dog.yapTimer = 0.72;
          audio.playDogYap();
        }
        if (dog.barkNpcTimer <= 0) {
          dog.barkNpcTimer = 1.4;
          npcs.coolQuietWhispers(dog.position, 4.4);
        }
      }
    } else if (dog.state === 'BARK_UP') {
      dog.stateTimer -= dt;
      dogGazeTarget = pPos;
      dog.facingYaw = Math.atan2(pPos.x - dog.position.x, pPos.z - dog.position.z);
      dog.bubbleText = 'YAP! YAP!';
      if (dog.yapTimer <= 0) {
        dog.yapTimer = 0.75;
        audio.playDogYap();
      }
      if (dog.barkNpcTimer <= 0) {
        dog.barkNpcTimer = 1.3;
        npcs.triggerCuriosity(dog.position, 8.5, 'dog', audio);
      }
      if (dog.stateTimer <= 0 || dogDist > 5.2) {
        dog.state = 'WANDER_PLAZA';
        dog.stateTimer = 5.0;
        dog.bubbleText = '';
      }
    } else if (dog.state === 'TEASE_NPC') {
      dog.stateTimer -= dt;
      const npc = dog.teaseNpc;
      if (!npc || dog.stateTimer <= 0) {
        dog.state = 'WANDER_PLAZA';
        dog.stateTimer = 4.5 + Math.random() * 2.5;
        dog.bubbleText = '';
      } else {
        dogGazeTarget = npc.position;
        dog.teaseAngle += dt * 4.4;
        const circleTarget = {
          x: npc.position.x + Math.cos(dog.teaseAngle) * 1.15,
          z: npc.position.z + Math.sin(dog.teaseAngle) * 1.15,
        };
        dogSpeed = 5.4;
        const step = steerGroundAgent(dog, circleTarget, dogSpeed, dt);
        dog.facingYaw = step.yaw;
        dogMoving = step.moving;
        dog.bubbleText = 'YAP! YAP!';
        if (dog.yapTimer <= 0) {
          dog.yapTimer = 0.78;
          audio.playDogYap();
        }
        if (!dog.teaseTriggered && Math.hypot(npc.position.x - dog.position.x, npc.position.z - dog.position.z) < 1.6) {
          dog.teaseTriggered = true;
          const beaten = npcs.teaseByRival(npc, dog.position, 'dog', { audio, particles });
          if (beaten) {
            dog.state = 'SCARED_FLEE';
            dog.fleeTimer = 8.0;
            dog.fleeTarget.copy(pickFleeDestination(npc.position, level));
            dog.hopTimer = 0.35;
            dog.playerIgnoreTimer = 11.0;
            dog.bubbleText = 'YELP!';
            particles.spawnSweatDrops(dog.position, 4);
            if (manpu) manpu.spawnSpirals(dog, { ownerId: 'dog', offsetY: 1.0 });
          }
        }
      }
    } else {
      dog.stateTimer -= dt;
      dog.bubbleText = '';
      dogSpeed = 3.1;
      const step = steerGroundAgent(dog, dog.waypoint, dogSpeed, dt);
      dog.facingYaw = step.yaw;
      dogMoving = step.moving;
      if (!step.moving || Math.hypot(dog.waypoint.x - dog.position.x, dog.waypoint.z - dog.position.z) < 0.9) {
        dog.waypoint.copy(navGrid.findRandomWalkablePoint(-25, 25, -24, 24));
      }

      if (!inInterior && dog.playerIgnoreTimer <= 0 && dogDist < 8.5 && pPos.y < 1.35) {
        dog.state = 'CHASE_PLAYER';
        dog.chaseTimer = 3.5;
      } else if (dog.stateTimer <= 0) {
        dog.teaseNpc = pickTargetNpc(npcs, dog.position);
        if (dog.teaseNpc) {
          dog.state = 'TEASE_NPC';
          dog.stateTimer = 4.0;
          dog.teaseTriggered = false;
        } else {
          dog.stateTimer = 4.5;
        }
      }
    }

    if (dogMoving) {
      dog.runPhase += dt * dogSpeed * 3.8;
      for (let l = 0; l < dog.legs.length; l++) {
        dog.legs[l].rotation.x = Math.sin(dog.runPhase + (l % 2) * Math.PI) * 0.7;
      }
    } else {
      for (let l = 0; l < dog.legs.length; l++) dog.legs[l].rotation.x = 0;
    }

    dog.isThreateningPlayer = dog.state === 'CHASE_PLAYER';
    const dogHopY = dog.hopTimer > 0 ? Math.sin((dog.hopTimer / 0.36) * Math.PI) * 0.85 : 0;
    dog.bodyPivot.position.y =
      dogHopY + (dog.state === 'BARK_UP' ? Math.abs(Math.sin(elapsed * 12)) * 0.12 : Math.abs(Math.sin(dog.runPhase)) * 0.04);
    dog.root.rotation.y = dog.facingYaw;
    dog.tail.rotation.z = Math.sin(elapsed * 14) * 0.45;
    dog.headWorldPos.set(dog.position.x, 1.05 + dog.bodyPivot.position.y, dog.position.z);

    const dogGaze = computeGaze(dog.position, dog.facingYaw, dogGazeTarget);
    updateCartoonEyesRig(dog.eyeRig, dt, {
      gazeX: dogGaze.x,
      gazeY: dogGaze.y,
      widen: dog.state === 'SCARED_FLEE' ? 1.48 : 1.08,
      browAngle: dog.state === 'SCARED_FLEE' ? 0.35 : -0.15,
      browLift: dog.state === 'SCARED_FLEE' ? 0.03 : 0,
    });
    } // end dog

    // ------------------------------------------------------------------------
    // LEVEL 1: GRANNY CRUMB (SWEET BREADCRUMB SABOTEUR)
    // ------------------------------------------------------------------------
    if (granny) {
    if (granny.bagCooldown > 0) granny.bagCooldown = Math.max(0, granny.bagCooldown - dt);
    if (granny.hopTimer > 0) granny.hopTimer = Math.max(0, granny.hopTimer - dt);
    if (granny.bubbleTimer > 0) {
      granny.bubbleTimer = Math.max(0, granny.bubbleTimer - dt);
      if (granny.bubbleTimer === 0 && granny.state !== 'SCARED_FLEE') granny.bubbleText = '';
    }

    if (granny.state === 'SCARED_FLEE') {
      granny.fleeTimer -= dt;
      const step = steerGroundAgent(granny, granny.fleeTarget, 4.4, dt);
      granny.facingYaw = step.yaw;
      if (granny.fleeTimer <= 0 || !step.moving) {
        granny.state = 'STROLL';
        granny.bubbleText = '';
      }
    } else {
      granny.tossTimer -= dt;
      if (granny.tossTimer <= 0) {
        granny.tossTimer = 5.4;
        const tossPos = {
          x: granny.position.x + Math.sin(granny.facingYaw) * 1.1,
          z: granny.position.z + Math.cos(granny.facingYaw) * 1.1,
        };
        spawnCrumbCluster(tossPos, false);
        audio.playCrumbSprinkle();
        granny.bubbleText = 'Here, sweetie!';
        granny.bubbleTimer = 2.0;
      }

      const step = steerGroundAgent(granny, granny.waypoint, 1.5, dt);
      granny.facingYaw = step.yaw;
      if (!step.moving || Math.hypot(granny.waypoint.x - granny.position.x, granny.waypoint.z - granny.position.z) < 0.9) {
        granny.waypoint.copy(navGrid.findRandomWalkablePoint(-20, 20, -20, 20));
      }
    }

    granny.isThreateningPlayer = false;
    granny.position.y = granny.hopTimer > 0 ? Math.sin((granny.hopTimer / 0.36) * Math.PI) * 0.55 : 0;
    granny.root.rotation.y = granny.facingYaw;
    granny.headWorldPos.set(granny.position.x, 1.85 + granny.position.y, granny.position.z);
    updateCartoonEyesRig(granny.eyeRig, dt, {
      widen: granny.state === 'SCARED_FLEE' ? 1.4 : 1.0,
      browAngle: granny.state === 'SCARED_FLEE' ? 0.3 : 0.1,
    });

    // Update breadcrumb clusters
    for (let i = 0; i < crumbClusters.length; i++) {
      const c = crumbClusters[i];
      if (!c.active) continue;
      c.timer -= dt;
      if (c.timer <= 0) {
        c.active = false;
        c.group.visible = false;
        continue;
      }
      c.group.rotation.y += dt * 0.6;
      if (!c.isShower && pPos.y < 0.55) {
        const pd = Math.hypot(pPos.x - c.position.x, pPos.z - c.position.z);
        if (pd < 1.25) {
          pigeon.applyCrumbPull(c.position, 0.7);
          audio.playPeck();
          c.active = false;
          c.group.visible = false;
          ui.showToast('Nom nom! Distracted by Granny’s breadcrumbs! Dash [F]!');
        }
      }
    }
    } // end granny

    // ------------------------------------------------------------------------
    // LEVEL 2: PATROLLING POLICE OFFICERS (2 officers between Wedding & Rally)
    // ------------------------------------------------------------------------
    for (let i = 0; i < officers.length; i++) {
      const off = officers[i];
      if (off.cooldown > 0) off.cooldown = Math.max(0, off.cooldown - dt);
      if (off.hopTimer > 0) off.hopTimer = Math.max(0, off.hopTimer - dt);
      if (off.bubbleTimer > 0) {
        off.bubbleTimer = Math.max(0, off.bubbleTimer - dt);
        if (off.bubbleTimer === 0 && off.state !== 'CHASE_PLAYER' && off.state !== 'SCARED_FLEE') {
          off.bubbleText = '';
        }
      }

      const dPlayer = Math.hypot(pPos.x - off.position.x, pPos.z - off.position.z);
      let offMoving = false;
      let offSpeed = 2.65;
      let offGaze = null;

      if (off.state === 'SCARED_FLEE') {
        off.isThreateningPlayer = false;
        off.fleeTimer -= dt;
        offSpeed = 8.4;
        const step = steerGroundAgent(off, off.fleeTarget, offSpeed, dt);
        off.facingYaw = step.yaw;
        offMoving = step.moving;
        offGaze = pPos;
        if (off.fleeTimer <= 0 || !step.moving) {
          off.state = 'PATROL';
          off.cooldown = 8.0;
          off.bubbleText = '';
        }
      } else if (off.state === 'CHASE_PLAYER') {
        off.chaseTimer -= dt;
        offSpeed = 6.2;
        offGaze = pPos;

        if (inInterior || pPos.y > 2.2 || dPlayer > 14.0 || off.chaseTimer <= 0) {
          off.state = 'PATROL';
          off.cooldown = 8.0;
          off.isThreateningPlayer = false;
          off.bubbleText = '';
          if (manpu) manpu.spawnSighPuff(off, { offsetY: 1.48, forwardDist: 0.34 });
        } else {
          off.isThreateningPlayer = true;
          off.veinCooldown = (off.veinCooldown || 0) - dt;
          if (manpu && off.veinCooldown <= 0) {
            off.veinCooldown = 1.1;
            manpu.spawnVeins(off, { ownerId: `off_${i}`, offsetY: 1.92 });
          }
          const step = steerGroundAgent(off, pPos, offSpeed, dt);
          off.facingYaw = step.yaw;
          offMoving = step.moving;
          if (dPlayer < 1.15 && pPos.y < 2.2) {
            const dx = (pPos.x - off.position.x) || 0.5;
            const dz = (pPos.z - off.position.z) || 0.5;
            const len = Math.max(0.01, Math.hypot(dx, dz));
            pigeon.applyKnockback((dx / len) * 9.0, 6.2, (dz / len) * 9.0, 0.75, particles);
            if (camera?.triggerVibration) {
              camera.triggerVibration({ intensity: 0.2, duration: 0.14, hapticMs: 22 });
            }
            audio.playPoliceWhistle();
            ui.showToast('SHOOED BY OFFICER! Fly high (>2.2m) or Left-Click in Self-Defense!');
            off.state = 'PATROL';
            off.cooldown = 8.0;
            off.isThreateningPlayer = false;
            off.bubbleText = '';
          }
        }
      } else {
        off.isThreateningPlayer = false;
        const targetPt = off.patrolToB ? off.cfg.patrolB : off.cfg.patrolA;
        const step = steerGroundAgent(off, targetPt, offSpeed, dt);
        off.facingYaw = step.yaw;
        offMoving = step.moving;
        const distWp = Math.hypot(targetPt.x - off.position.x, targetPt.z - off.position.z);
        if (!step.moving || distWp < 0.85) {
          off.patrolToB = !off.patrolToB;
        }
      }

      off.walkPhase += dt * (offMoving ? offSpeed * 4.2 : 2.0);
      const stride = offMoving ? Math.sin(off.walkPhase) : 0;
      off.legLeftPivot.rotation.x = stride * 0.65;
      off.legRightPivot.rotation.x = -stride * 0.65;
      off.armLeftPivot.rotation.x = -stride * 0.55;
      off.armRightPivot.rotation.x = stride * 0.55;
      off.bodyPivot.position.y = off.hopTimer > 0 ? Math.sin((off.hopTimer / 0.36) * Math.PI) * 0.65 : 0;
      off.root.rotation.y = off.facingYaw;
      off.alertRingMat.opacity = off.isThreateningPlayer ? 0.55 : 0.2;
      off.headWorldPos.set(off.position.x, 2.02 + off.bodyPivot.position.y, off.position.z);

      const g = computeGaze(off.position, off.facingYaw, offGaze);
      updateCartoonEyesRig(off.eyeRig, dt, {
        gazeX: g.x,
        gazeY: g.y,
        widen: off.state === 'SCARED_FLEE' ? 1.45 : off.isThreateningPlayer ? 1.2 : 1.0,
        browAngle: off.isThreateningPlayer ? -0.35 : off.state === 'SCARED_FLEE' ? 0.35 : 0,
      });
    }
  }

  function getActiveBubbleActors() {
    const actors = [seagull, ...officers];
    if (cat) actors.push(cat);
    if (dog) actors.push(dog);
    if (granny) actors.push(granny);
    return actors;
  }

  function getActiveCrumbs() {
    return crumbClusters;
  }

  function dispose() {
    scene.remove(rivalsRoot);
    const geometries = new Set();
    const materials = new Set();
    rivalsRoot.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) materials.add(m);
      }
    });
    for (const m of materials) m.dispose();
    for (const g of geometries) g.dispose();
  }

  reset();

  return {
    reset,
    notifyAerialCoo,
    notifyPlayerCommotion,
    findNearestScareTarget,
    scareAwayRival,
    updateTitleAmbient,
    update,
    getActiveBubbleActors,
    getActiveCrumbs,
    dispose,
  };
}
