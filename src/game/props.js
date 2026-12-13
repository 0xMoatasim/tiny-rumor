import * as THREE from 'three';
import { createAwningTexture } from './scene.js';
import { createNavGrid, validateAndPlaceProp } from './navgrid.js';
import { awardChaosBonus } from './state.js';

function createCheckeredTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const cells = 8;
  const s = 256 / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#fff7ed' : '#9a3412';
      ctx.fillRect(c * s, r * s, s, s);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createWoodPlankTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c28550';
  ctx.fillRect(0, 0, 256, 256);
  const tones = ['#b57743', '#c88d58', '#aa6d3a'];
  for (let r = 0; r < 8; r++) {
    ctx.fillStyle = tones[r % tones.length];
    ctx.fillRect(0, r * 32 + 1, 256, 30);
    ctx.fillStyle = 'rgba(60,30,10,0.22)';
    ctx.fillRect(0, r * 32, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

function createHighlightRing(radius, colorHex = 0xfacc15) {
  const geo = new THREE.RingGeometry(radius * 0.8, radius, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.05;
  mesh.visible = false;
  return mesh;
}

function buildFountain(cfg) {
  const group = new THREE.Group();
  group.position.set(cfg.x, 0, cfg.z);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2dcd0, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xc2b9aa, roughness: 0.75 });
  const statueMat = new THREE.MeshStandardMaterial({ color: 0xd6d0c4, roughness: 0.65 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0891b2,
    emissiveIntensity: 0.28,
    roughness: 0.16,
    metalness: 0.18,
  });
  const streamMat = new THREE.MeshStandardMaterial({
    color: 0xa5f3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.72,
    roughness: 0.1,
  });

  const basinBase = new THREE.Mesh(
    new THREE.CylinderGeometry(cfg.radius, cfg.radius + 0.24, cfg.rimHeight, 8),
    stoneMat
  );
  basinBase.position.y = cfg.rimHeight * 0.5;
  basinBase.castShadow = true;
  basinBase.receiveShadow = true;
  group.add(basinBase);

  const basinRim = new THREE.Mesh(
    new THREE.CylinderGeometry(cfg.radius + 0.14, cfg.radius + 0.14, 0.14, 8),
    trimMat
  );
  basinRim.position.y = cfg.rimHeight - 0.04;
  basinRim.castShadow = true;
  basinRim.receiveShadow = true;
  group.add(basinRim);

  const lowerWater = new THREE.Mesh(
    new THREE.CylinderGeometry(cfg.radius - 0.34, cfg.radius - 0.34, 0.14, 8),
    waterMat
  );
  lowerWater.position.y = cfg.rimHeight - 0.02;
  group.add(lowerWater);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.92, 8), trimMat);
  pillar.position.y = cfg.rimHeight + 0.36;
  pillar.castShadow = true;
  group.add(pillar);

  const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 0.62, 0.34, 8), stoneMat);
  upperBowl.position.y = cfg.topHeight - 0.17;
  upperBowl.castShadow = true;
  upperBowl.receiveShadow = true;
  group.add(upperBowl);

  const upperWater = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.08, 8), waterMat);
  upperWater.position.y = cfg.topHeight - 0.02;
  group.add(upperWater);

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 0.88, 6), streamMat);
    stream.position.set(Math.cos(ang) * 1.18, cfg.rimHeight + 0.42, Math.sin(ang) * 1.18);
    stream.rotation.z = Math.cos(ang) * -0.18;
    stream.rotation.x = Math.sin(ang) * 0.18;
    group.add(stream);
  }

  const statuePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.3, 8), trimMat);
  statuePlinth.position.y = cfg.topHeight + 0.14;
  statuePlinth.castShadow = true;
  group.add(statuePlinth);

  const statueTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.44, 10), statueMat);
  statueTorso.position.y = cfg.topHeight + 0.48;
  statueTorso.castShadow = true;
  group.add(statueTorso);

  const statueHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), statueMat);
  statueHead.position.y = cfg.topHeight + 0.8;
  statueHead.castShadow = true;
  group.add(statueHead);

  const statueCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.08, 10), trimMat);
  statueCap.position.y = cfg.topHeight + 0.96;
  statueCap.receiveShadow = true;
  group.add(statueCap);

  const droplets = [];
  const dropGeo = new THREE.SphereGeometry(0.085, 8, 8);
  for (let i = 0; i < 8; i++) {
    const drop = new THREE.Mesh(dropGeo, streamMat);
    group.add(drop);
    droplets.push({ mesh: drop, angle: (i / 8) * Math.PI * 2, phase: (i % 4) * 0.25 });
  }

  return { group, droplets, statueTopY: cfg.topHeight + 1.0 };
}

function buildBench(cfg) {
  const group = new THREE.Group();
  group.position.set(cfg.x, 0, cfg.z);
  group.rotation.y = cfg.rotationY;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45c1e, roughness: 0.72 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.62 });

  for (const sz of [-0.24, 0, 0.24]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.09, 0.2), woodMat);
    slat.position.set(0, 0.65, sz);
    slat.castShadow = true;
    slat.receiveShadow = true;
    group.add(slat);
  }

  for (const by of [0.9, 1.13]) {
    const backSlat = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.16, 0.08), woodMat);
    backSlat.position.set(0, by, -0.36);
    backSlat.rotation.x = -0.14;
    backSlat.castShadow = true;
    group.add(backSlat);
  }

  for (const lx of [-1.08, 1.08]) {
    const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.64, 0.1), ironMat);
    frontLeg.position.set(lx, 0.32, 0.26);
    frontLeg.castShadow = true;
    group.add(frontLeg);

    const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.2, 0.1), ironMat);
    backPost.position.set(lx, 0.6, -0.34);
    backPost.castShadow = true;
    group.add(backPost);

    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.68), ironMat);
    crossbar.position.set(lx, 0.56, -0.04);
    group.add(crossbar);

    const armrest = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.04, 8, 14, Math.PI * 0.72),
      ironMat
    );
    armrest.rotation.y = Math.PI * 0.5;
    armrest.rotation.z = 0.2;
    armrest.position.set(lx, 0.72, -0.02);
    armrest.castShadow = true;
    group.add(armrest);
  }

  return group;
}

function buildTrashCan(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);
  root.rotation.y = cfg.rotationY || 0;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.65 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.55 });

  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.4, 1.05, 14), metalMat);
  can.position.y = 0.525;
  can.castShadow = true;
  can.receiveShadow = true;
  bodyPivot.add(can);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 14), rimMat);
  band.position.y = 0.72;
  bodyPivot.add(band);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 1.06, 0);
  bodyPivot.add(lidPivot);

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 14), rimMat);
  lid.castShadow = true;
  lidPivot.add(lid);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), rimMat);
  handle.position.y = 0.1;
  lidPivot.add(handle);

  const highlightRing = createHighlightRing(1.08, 0xfacc15);
  root.add(highlightRing);

  return {
    type: 'trashcan',
    label: 'Trash Can',
    root,
    bodyPivot,
    lidPivot,
    highlightRing,
    position: root.position,
    tipped: false,
    tipProgress: 0,
    stinkTimer: 0,
    stinkEmitAccum: 0,
    stinkRadius: 3.2,
    squashTimer: 0,
    cooldown: 0,
  };
}

function buildScooter(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);
  root.rotation.y = cfg.rotationY || 0;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paintMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.32 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.55,
  });

  for (const wz of [-0.62, 0.62]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 14), darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.28, wz);
    wheel.castShadow = true;
    bodyPivot.add(wheel);
  }

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 1.35), paintMat);
  deck.position.set(0, 0.42, 0);
  deck.castShadow = true;
  bodyPivot.add(deck);

  const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.78), paintMat);
  rearBody.position.set(0, 0.62, -0.35);
  rearBody.castShadow = true;
  bodyPivot.add(rearBody);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.7), seatMat);
  seat.position.set(0, 0.86, -0.28);
  seat.castShadow = true;
  bodyPivot.add(seat);

  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.28), paintMat);
  stem.position.set(0, 0.8, 0.5);
  stem.rotation.x = -0.18;
  stem.castShadow = true;
  bodyPivot.add(stem);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.76, 8), darkMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.18, 0.46);
  bodyPivot.add(handlebar);

  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), lampMat);
  headlight.position.set(0, 1.06, 0.62);
  bodyPivot.add(headlight);

  const highlightRing = createHighlightRing(1.32, 0x38bdf8);
  root.add(highlightRing);

  return {
    type: 'scooter',
    label: 'Scooter Horn',
    root,
    bodyPivot,
    highlightRing,
    position: root.position,
    squashTimer: 0,
    cooldown: 0,
    staggerTimers: [],
  };
}

function buildCafeCupsProp(x, y, z) {
  const root = new THREE.Group();
  root.position.set(x, y, z);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const plateMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const croissantMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 });
  const cupMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 });

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.03, 12), plateMat);
  plate.position.set(-0.1, 0.02, 0);
  bodyPivot.add(plate);

  const croissant = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.04, 8, 10, Math.PI * 1.1), croissantMat);
  croissant.rotation.x = Math.PI * 0.5;
  croissant.position.set(-0.1, 0.06, 0);
  bodyPivot.add(croissant);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.11, 10), cupMat);
  cup.position.set(0.16, 0.06, 0.05);
  bodyPivot.add(cup);

  const highlightRing = createHighlightRing(0.68, 0xfb923c);
  highlightRing.position.y = 0.02;
  root.add(highlightRing);

  return {
    type: 'cafecups',
    label: 'Coffee & Pastry',
    root,
    bodyPivot,
    highlightRing,
    position: root.position,
    scattered: false,
    squashTimer: 0,
    cooldown: 0,
  };
}

function buildLetterStackProp(x, y, z) {
  const root = new THREE.Group();
  root.position.set(x, y, z);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const newsMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 });

  for (let i = 0; i < 4; i++) {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.32), i % 2 === 0 ? paperMat : newsMat);
    sheet.position.y = 0.03 + i * 0.05;
    sheet.rotation.y = (i - 1.5) * 0.12;
    sheet.castShadow = true;
    bodyPivot.add(sheet);
  }

  const band = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.06), ribbonMat);
  band.position.y = 0.11;
  bodyPivot.add(band);

  const highlightRing = createHighlightRing(0.75, 0xfacc15);
  highlightRing.position.y = 0.02;
  root.add(highlightRing);

  return {
    type: 'letterstack',
    label: 'Mail & Papers',
    root,
    bodyPivot,
    highlightRing,
    position: root.position,
    squashTimer: 0,
    cooldown: 0,
  };
}

function buildWeddingCakeProp(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const clothMat = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.78 });
  const cakeMat = new THREE.MeshStandardMaterial({ color: 0xfdf2f8, roughness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.45 });

  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.05, 0.86, 16), clothMat);
  tableBase.position.y = 0.43;
  tableBase.castShadow = true;
  tableBase.receiveShadow = true;
  root.add(tableBase);

  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.36, 16), cakeMat);
  t1.position.y = 1.04;
  t1.castShadow = true;
  bodyPivot.add(t1);

  const b1 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 6, 16), trimMat);
  b1.rotation.x = Math.PI * 0.5;
  b1.position.y = 1.22;
  bodyPivot.add(b1);

  const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.32, 16), cakeMat);
  t2.position.y = 1.38;
  t2.castShadow = true;
  bodyPivot.add(t2);

  const topTierPivot = new THREE.Group();
  topTierPivot.position.set(0, 1.54, 0);
  const t3 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.28, 14), cakeMat);
  t3.position.y = 0.14;
  t3.castShadow = true;
  topTierPivot.add(t3);
  const topper = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldMat);
  topper.position.y = 0.34;
  topTierPivot.add(topper);
  bodyPivot.add(topTierPivot);

  const highlightRing = createHighlightRing(1.45, 0xf472b6);
  root.add(highlightRing);

  return {
    type: 'cake',
    label: 'Wedding Cake',
    root,
    bodyPivot,
    topTierPivot,
    highlightRing,
    position: root.position,
    tipped: false,
    tipProgress: 0,
    squashTimer: 0,
    cooldown: 0,
  };
}

function buildRallyMicProp(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.x, cfg.y || 1.15, cfg.z);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.8 });

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 8), darkMat);
  stand.position.y = 1.25;
  bodyPivot.add(stand);

  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), silverMat);
  micHead.position.set(0, 1.48, 0.08);
  bodyPivot.add(micHead);

  const highlightRing = createHighlightRing(1.15, 0xfacc15);
  highlightRing.position.y = 0.06;
  root.add(highlightRing);

  return {
    type: 'rallymic',
    label: 'Live Rally Mic',
    root,
    bodyPivot,
    highlightRing,
    position: root.position,
    squashTimer: 0,
    cooldown: 0,
  };
}

function buildSpeakerTowerProp(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);
  root.rotation.y = cfg.rotationY || 0;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const cabMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.4 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.36, 0.9, 8), cabMat);
  stand.position.y = 0.45;
  bodyPivot.add(stand);

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.35, 0.68), cabMat);
  box.position.y = 1.55;
  box.castShadow = true;
  bodyPivot.add(box);

  for (const cy of [1.22, 1.82]) {
    const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.1, 14), coneMat);
    woofer.rotation.x = Math.PI * 0.5;
    woofer.position.set(0, cy, 0.34);
    bodyPivot.add(woofer);
  }

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.05), trimMat);
  badge.position.set(0, 2.15, 0.35);
  bodyPivot.add(badge);

  const highlightRing = createHighlightRing(1.22, 0xfacc15);
  root.add(highlightRing);

  return {
    type: 'speaker',
    label: 'Rally Speaker',
    root,
    bodyPivot,
    highlightRing,
    position: root.position,
    squashTimer: 0,
    cooldown: 0,
  };
}

function buildCameraTripodProp(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);
  root.rotation.y = cfg.rotationY || 0;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.6 });
  const camMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 0.5,
  });

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 1.25, 6), legMat);
    leg.position.set(Math.cos(a) * 0.22, 0.58, Math.sin(a) * 0.22);
    leg.rotation.z = Math.cos(a) * 0.28;
    leg.rotation.x = -Math.sin(a) * 0.28;
    bodyPivot.add(leg);
  }

  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.48), camMat);
  camBody.position.set(0, 1.32, 0);
  camBody.castShadow = true;
  bodyPivot.add(camBody);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.24, 12), legMat);
  lens.rotation.x = Math.PI * 0.5;
  lens.position.set(0, 1.3, 0.32);
  bodyPivot.add(lens);

  const flash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.12), bulbMat);
  flash.position.set(0, 1.56, 0.08);
  bodyPivot.add(flash);

  const highlightRing = createHighlightRing(1.05, 0x38bdf8);
  root.add(highlightRing);

  return {
    type: 'camera',
    label: 'Press Camera',
    root,
    bodyPivot,
    highlightRing,
    position: root.position,
    squashTimer: 0,
    cooldown: 0,
  };
}

function buildBanquetTableProp(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);
  root.rotation.y = cfg.rotationY || 0;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const clothMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.78 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbaf2ef, roughness: 0.15, transparent: true, opacity: 0.82 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.82, 1.05), clothMat);
  base.position.y = 0.41;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  const band = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 1.1), skirtMat);
  band.position.y = 0.74;
  root.add(band);

  for (const px of [-0.65, 0.65]) {
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.05, 12), silverMat);
    tray.position.set(px, 0.86, 0);
    bodyPivot.add(tray);
  }
  for (const gx of [-0.18, 0, 0.18]) {
    const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.035, 0.22, 8), glassMat);
    flute.position.set(gx, 0.96, 0.06);
    bodyPivot.add(flute);
  }

  const highlightRing = createHighlightRing(1.55, 0xfb923c);
  root.add(highlightRing);

  return {
    type: 'banquet',
    label: 'Banquet Table',
    root,
    bodyPivot,
    highlightRing,
    position: root.position,
    scattered: false,
    squashTimer: 0,
    cooldown: 0,
  };
}

function buildPressVanProp(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);
  root.rotation.y = cfg.rotationY || 0;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.2 });

  for (const lx of [-0.95, 0.95]) {
    for (const lz of [-1.25, 1.25]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 14), darkMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(lx, 0.38, lz);
      wheel.castShadow = true;
      bodyPivot.add(wheel);
    }
  }

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.55, 3.85), bodyMat);
  hull.position.set(0, 1.15, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  bodyPivot.add(hull);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.34, 3.88), stripeMat);
  stripe.position.set(0, 1.05, 0);
  bodyPivot.add(stripe);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.58, 0.14), glassMat);
  windshield.position.set(0, 1.48, 1.9);
  bodyPivot.add(windshield);

  const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.55, 8), darkMat);
  dishMast.position.set(0, 2.2, -0.4);
  bodyPivot.add(dishMast);
  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.26, 12, 1, true), bodyMat);
  dish.position.set(0, 2.52, -0.4);
  dish.rotation.x = 0.65;
  bodyPivot.add(dish);

  const highlightRing = createHighlightRing(2.35, 0x38bdf8);
  root.add(highlightRing);

  return {
    type: 'pressvan',
    label: 'Press Van Horn',
    root,
    bodyPivot,
    highlightRing,
    position: root.position,
    squashTimer: 0,
    cooldown: 0,
    staggerTimers: [],
  };
}

function buildMayoralLimousine(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);
  root.rotation.y = cfg.facingYaw || 0;

  const limoPivot = new THREE.Group();
  root.add(limoPivot);

  const glossMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.55 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.1, metalness: 0.75 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    emissive: 0xef4444,
    emissiveIntensity: 0.6,
    roughness: 0.25,
  });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.6 });

  // Stretched glossy black limousine chassis & cabin
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.72, 6.2), glossMat);
  hull.position.set(0, 0.68, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  limoPivot.add(hull);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.58, 3.65), glossMat);
  cabin.position.set(0, 1.28, -0.35);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  limoPivot.add(cabin);

  // Dark tinted windows
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.38, 3.25), winMat);
  sideWin.position.set(0, 1.28, -0.35);
  limoPivot.add(sideWin);
  const windShield = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.42, 0.14), winMat);
  windShield.position.set(0, 1.26, 1.48);
  windShield.rotation.x = -0.35;
  limoPivot.add(windShield);

  // Chrome bumpers & grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.36, 0.12), chromeMat);
  grille.position.set(0, 0.66, 3.12);
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.2), chromeMat);
  fBumper.position.set(0, 0.38, 3.16);
  const rBumper = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.2), chromeMat);
  rBumper.position.set(0, 0.38, -3.16);
  limoPivot.add(grille, fBumper, rBumper);

  // Headlights, taillights & twin front hood flags
  for (const sx of [-0.78, 0.78]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10), headMat);
    hl.rotation.x = Math.PI * 0.5;
    hl.position.set(sx, 0.68, 3.12);
    limoPivot.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), tailMat);
    tl.position.set(sx, 0.72, -3.12);
    limoPivot.add(tl);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), goldMat);
    pole.position.set(sx * 1.05, 1.22, 2.7);
    limoPivot.add(pole);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.26), redMat);
    flag.position.set(sx * 1.05, 1.34, 2.57);
    limoPivot.add(flag);
  }

  // Rear passenger door pivot (West side -X facing plaza)
  const rearDoorPivot = new THREE.Group();
  rearDoorPivot.position.set(-1.06, 0.85, -0.35);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 1.15), glossMat);
  doorPanel.position.set(0, 0, -0.56);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.22), chromeMat);
  handle.position.set(-0.04, 0.12, -0.92);
  rearDoorPivot.add(doorPanel, handle);
  limoPivot.add(rearDoorPivot);

  // Tailpipe
  const tailpipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 8), chromeMat);
  tailpipe.rotation.x = Math.PI * 0.5;
  tailpipe.position.set(0.65, 0.34, -3.18);
  limoPivot.add(tailpipe);

  // 4 rotating wheels
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 16);
  wheelGeo.rotateZ(Math.PI * 0.5);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 10);
  hubGeo.rotateZ(Math.PI * 0.5);
  for (const wx of [-1.02, 1.02]) {
    for (const wz of [-2.05, 2.05]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.36, wz);
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.castShadow = true;
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      wg.add(tire, hub);
      limoPivot.add(wg);
      wheels.push(wg);
    }
  }

  // Ambient Chauffeur Driver standing beside front-left door (-X)
  const driverGroup = new THREE.Group();
  driverGroup.position.set(cfg.x - 1.55, 0, cfg.z + 1.1);
  driverGroup.rotation.y = Math.PI * 0.45;
  driverGroup.userData.isAmbient = true;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.72 });
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 });
  for (const lx of [-0.11, 0.11]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.52, 0.17), suitMat);
    leg.position.set(lx, 0.26, 0);
    driverGroup.add(leg);
  }
  const dTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.64, 10), suitMat);
  dTorso.position.y = 0.84;
  dTorso.castShadow = true;
  driverGroup.add(dTorso);
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 10), skinMat);
  dHead.position.y = 1.38;
  driverGroup.add(dHead);
  const dCap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.23, 0.14, 10), suitMat);
  dCap.position.y = 1.58;
  const dVisor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.18), glossMat);
  dVisor.position.set(0, 1.52, 0.2);
  driverGroup.add(dCap, dVisor);

  // Tiny coffee cup held by chauffeur
  const cupMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.045, 0.13, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
  );
  cupMesh.position.set(0.28, 0.92, 0.22);
  driverGroup.add(cupMesh);

  return {
    root,
    limoPivot,
    rearDoorPivot,
    headMat,
    wheels,
    driverGroup,
    cupMesh,
    spawnX: cfg.x,
    spawnZ: cfg.z,
    driverSpawnX: cfg.x - 1.55,
    driverSpawnZ: cfg.z + 1.1,
    cupDropped: false,
    cupPosY: 0.92,
    cupVelY: 0,
    sputterPlayed: false,
    screechPlayed: false,
    smokeAccum: 0,
    speedZ: 0,
    bubbleText: 'Zzz',
    headWorldPos: new THREE.Vector3(cfg.x - 1.55, 1.95, cfg.z + 1.1),
  };
}

function buildPerfumePyramidProp(x, y, z) {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const bottleColors = [0xf472b6, 0x38bdf8, 0xc084fc, 0xfacc15];
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.05, 0.72),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
  );
  bodyPivot.add(tray);

  const offsets = [
    [-0.24, 0.14, 0.14],
    [0, 0.14, 0.14],
    [0.24, 0.14, 0.14],
    [-0.12, 0.14, -0.14],
    [0.12, 0.14, -0.14],
    [0, 0.38, 0.02],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const [bx, by, bz] = offsets[i];
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8),
      new THREE.MeshStandardMaterial({
        color: bottleColors[i % bottleColors.length],
        emissive: bottleColors[i % bottleColors.length],
        emissiveIntensity: 0.25,
        roughness: 0.18,
      })
    );
    b.position.set(bx, by, bz);
    bodyPivot.add(b);
  }

  const ring = createHighlightRing(0.82);
  ring.position.y = 0.03;
  root.add(ring);

  return {
    type: 'perfume',
    label: 'Perfume Pyramid',
    root,
    bodyPivot,
    highlightRing: ring,
    position: root.position,
    squashTimer: 0,
    cooldown: 0,
    herdedScored: false,
    scattered: false,
  };
}

function buildGatePaProp(pCfg) {
  const root = new THREE.Group();
  root.position.set(pCfg.x, 0, pCfg.z);
  root.rotation.y = pCfg.rotationY || 0;
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const deskMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 1.05), deskMat);
  counter.position.y = 0.58;
  counter.castShadow = true;
  counter.receiveShadow = true;
  bodyPivot.add(counter);

  const topStrip = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.1, 1.12), trimMat);
  topStrip.position.y = 1.18;
  bodyPivot.add(topStrip);

  const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), darkMat);
  micStem.position.set(0.45, 1.42, 0.2);
  micStem.rotation.x = -0.25;
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), trimMat);
  micHead.position.set(0.45, 1.62, 0.12);
  bodyPivot.add(micStem, micHead);

  const ring = createHighlightRing(1.55);
  ring.position.y = 0.04;
  root.add(ring);

  return {
    type: 'gatepa',
    label: pCfg.label || 'Gate PA Mic',
    root,
    bodyPivot,
    highlightRing: ring,
    position: root.position,
    squashTimer: 0,
    cooldown: 0,
    herdedScored: false,
  };
}

function buildLuggageCartProp(pCfg) {
  const root = new THREE.Group();
  root.position.set(pCfg.x, 0, pCfg.z);
  root.rotation.y = pCfg.rotationY || 0;
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.72, roughness: 0.25 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.95), chromeMat);
  deck.position.y = 0.28;
  deck.castShadow = true;
  bodyPivot.add(deck);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.95), chromeMat);
  handle.position.set(-0.72, 0.72, 0);
  bodyPivot.add(handle);

  const bagColors = [0xef4444, 0x3b82f6, 0xfacc15];
  for (let i = 0; i < 3; i++) {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.36, 0.65),
      new THREE.MeshStandardMaterial({ color: bagColors[i], roughness: 0.68 })
    );
    bag.position.set(0.12 - i * 0.12, 0.52 + i * 0.34, (i - 1) * 0.08);
    bag.rotation.y = (i - 1) * 0.18;
    bag.castShadow = true;
    bodyPivot.add(bag);
  }

  const ring = createHighlightRing(1.25);
  ring.position.y = 0.04;
  root.add(ring);

  return {
    type: 'luggagecart',
    label: pCfg.label || 'Luggage Cart',
    root,
    bodyPivot,
    highlightRing: ring,
    position: root.position,
    squashTimer: 0,
    cooldown: 0,
    herdedScored: false,
    scattered: false,
  };
}

function buildBaggageCarousel(cCfg, parentGroup, obstacles, perches, interactables) {
  const grp = new THREE.Group();
  grp.position.set(cCfg.x, 0, cCfg.z);
  parentGroup.add(grp);

  const beltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.55, roughness: 0.32 });
  const islandMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55 });

  // Oval conveyor belt
  const centerBox = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.56, 3.6), beltMat);
  centerBox.position.y = 0.28;
  centerBox.castShadow = true;
  centerBox.receiveShadow = true;
  grp.add(centerBox);

  for (const sx of [-2.4, 2.4]) {
    const endCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.56, 20), beltMat);
    endCyl.position.set(sx, 0.28, 0);
    endCyl.castShadow = true;
    endCyl.receiveShadow = true;
    grp.add(endCyl);
  }

  // Raised chrome + teal center divider island
  const island = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 1.3), islandMat);
  island.position.y = 0.76;
  island.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(4.52, 0.08, 1.4), trimMat);
  trim.position.y = 0.98;
  grp.add(island, trim);

  // Orbiting bright low-poly suitcases
  const bagColors = [0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6, 0xf97316, 0xa855f7, 0xec4899, 0x14b8a6];
  const bagGeo = new THREE.BoxGeometry(0.68, 0.42, 0.48);
  const strapGeo = new THREE.BoxGeometry(0.7, 0.44, 0.09);
  const bags = [];
  for (let i = 0; i < 8; i++) {
    const bGrp = new THREE.Group();
    const bMesh = new THREE.Mesh(
      bagGeo,
      new THREE.MeshStandardMaterial({ color: bagColors[i % bagColors.length], roughness: 0.62 })
    );
    bMesh.position.y = 0.21;
    bMesh.castShadow = true;
    const strap = new THREE.Mesh(strapGeo, trimMat);
    strap.position.y = 0.21;
    bGrp.add(bMesh, strap);
    grp.add(bGrp);
    bags.push({ mesh: bGrp, phase: i / 8 });
  }

  obstacles.push({ type: 'aabb', x: cCfg.x, z: cCfg.z, halfW: 4.35, halfD: 2.0 });
  perches.push({
    shape: 'box',
    x: cCfg.x,
    z: cCfg.z,
    halfW: 4.0,
    halfD: 1.75,
    cosY: 1,
    sinY: 0,
    y: 0.58,
  });
  perches.push({
    shape: 'box',
    x: cCfg.x,
    z: cCfg.z,
    halfW: 2.2,
    halfD: 0.68,
    cosY: 1,
    sinY: 0,
    y: 1.02,
  });

  // Interactive Carousel Turbo Switch Pillar
  const swRoot = new THREE.Group();
  swRoot.position.set(cCfg.switchX, 0, cCfg.switchZ);
  parentGroup.add(swRoot);
  const bodyPivot = new THREE.Group();
  swRoot.add(bodyPivot);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.05, 10), trimMat);
  post.position.y = 0.52;
  post.castShadow = true;
  const btnCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.35 })
  );
  btnCap.position.y = 1.1;
  bodyPivot.add(post, btnCap);

  const ring = createHighlightRing(0.85);
  ring.position.y = 0.04;
  swRoot.add(ring);

  obstacles.push({ type: 'circle', x: cCfg.switchX, z: cCfg.switchZ, radius: 0.5 });

  const carouselRef = {
    x: cCfg.x,
    z: cCfg.z,
    bags,
    orbitOffset: 0,
    turboTimer: 0,
  };

  interactables.push({
    type: 'carouselswitch',
    label: 'Carousel Turbo Switch',
    root: swRoot,
    bodyPivot,
    highlightRing: ring,
    position: swRoot.position,
    squashTimer: 0,
    cooldown: 0,
    herdedScored: false,
    carouselRef,
  });

  return carouselRef;
}

function buildSplitFlapDepartureBoard(cfg, obstacles, perches) {
  const grp = new THREE.Group();
  grp.position.set(cfg.x, 0, cfg.z);
  grp.rotation.y = cfg.rotationY || 0;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  function draw(flipped = false) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = flipped ? '#facc15' : '#0284c7';
    ctx.fillRect(0, 0, 512, 46);

    ctx.fillStyle = flipped ? '#0f172a' : '#ffffff';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(flipped ? '⚠ PRIORITY DEPARTURE — FLAP ALERT' : '✈ DEPARTURES  •  TERMINAL 1', 18, 31);

    const rows = flipped
      ? [
          ['PIGEONVILLE', 'NOW', 'BOARDING'],
          ['PIGEONVILLE', 'NOW', 'BOARDING'],
          ['PIGEONVILLE', 'NOW', 'BOARDING'],
          ['PIGEONVILLE', 'NOW', 'BOARDING'],
        ]
      : [
          ['HYD -> LON', '06:15', 'ON TIME'],
          ['HYD -> NYC', '06:40', 'BOARDING'],
          ['HYD -> TYO', '07:05', 'ON TIME'],
          ['FLT 101', '06:30', 'ON TIME'],
        ];

    for (let r = 0; r < rows.length; r++) {
      const ry = 62 + r * 46;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(16, ry, 480, 38);
      ctx.fillStyle = flipped ? '#facc15' : r === 1 ? '#38bdf8' : '#fef3c7';
      ctx.font = 'bold 23px monospace';
      ctx.fillText(rows[r][0], 26, ry + 26);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(rows[r][1], 255, ry + 26);
      ctx.fillStyle = flipped ? '#4ade80' : r === 1 ? '#facc15' : '#4ade80';
      ctx.fillText(rows[r][2], 355, ry + 26);
    }
    tex.needsUpdate = true;
  }

  draw(false);

  const colMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.35 });
  for (const sx of [-3.6, 3.6]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 6.2, 10), colMat);
    col.position.set(sx, 3.1, 0);
    col.castShadow = true;
    grp.add(col);
  }

  const housing = new THREE.Mesh(new THREE.BoxGeometry(9.2, 4.3, 0.48), colMat);
  housing.position.set(0, 4.2, 0);
  housing.castShadow = true;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 3.9),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
  );
  screen.position.set(0, 4.2, 0.26);
  grp.add(housing, screen);

  const cosY = Math.cos(cfg.rotationY || 0);
  const sinY = Math.sin(cfg.rotationY || 0);
  for (const sx of [-3.6, 3.6]) {
    const wx = cfg.x + sx * cosY;
    const wz = cfg.z - sx * sinY;
    obstacles.push({ type: 'circle', x: wx, z: wz, radius: 0.55 });
  }
  perches.push({
    shape: 'box',
    x: cfg.x,
    z: cfg.z,
    halfW: 4.5,
    halfD: 0.35,
    cosY,
    sinY,
    y: 6.36,
  });

  return { group: grp, draw, tex, flipped: false };
}

function buildJumboJet(cfg, obstacles, perches) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);
  root.rotation.y = cfg.rotationY || 0;

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.12 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.4 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

  // Fuselage (length along local Z)
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.65, 16.5, 18), whiteMat);
  fuselage.rotation.x = Math.PI * 0.5;
  fuselage.position.set(0, 2.5, 0);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  root.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.75, 3.6, 18), whiteMat);
  nose.rotation.x = Math.PI * 0.5;
  nose.position.set(0, 2.5, 10.05);
  nose.castShadow = true;
  root.add(nose);

  const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 1.35), darkMat);
  cockpitGlass.position.set(0, 3.15, 8.6);
  cockpitGlass.rotation.x = 0.25;
  root.add(cockpitGlass);

  const bellyStripe = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.38, 15.8), tealMat);
  bellyStripe.position.set(0, 2.15, 0);
  root.add(bellyStripe);

  // Main Swept Wings + Twin Turbofan Engines
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.22, 3.4), whiteMat);
    wing.position.set(side * 5.2, 2.1, -0.6);
    wing.rotation.y = side * -0.22;
    wing.castShadow = true;
    wing.receiveShadow = true;
    root.add(wing);

    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.52, 2.2, 12), tealMat);
    eng.rotation.x = Math.PI * 0.5;
    eng.position.set(side * 4.4, 1.55, 0.35);
    eng.castShadow = true;
    root.add(eng);
  }

  // Tall Teal Tailfin + Horizontal Stabilizers
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 2.6), tealMat);
  tailFin.position.set(0, 5.4, -7.2);
  tailFin.rotation.x = -0.25;
  tailFin.castShadow = true;
  root.add(tailFin);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 1.6), whiteMat);
  hStab.position.set(0, 3.1, -7.6);
  root.add(hStab);

  // Landing Gear Tires
  for (const [gx, gz] of [
    [0, 6.2],
    [-1.4, -0.8],
    [1.4, -0.8],
  ]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.32, 12), tireMat);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(gx, 0.45, gz);
    root.add(wheel);
  }

  // World-space Roll-up Boarding Stairs leading to Captain Wingman's platform
  const stairsGrp = new THREE.Group();
  stairsGrp.position.set(cfg.stairsPos.x, 0, cfg.stairsPos.z);
  const stairStepMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
  for (let s = 0; s < 7; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.32, 0.45), stairStepMat);
    step.position.set(-1.35 + s * 0.36, 0.18 + s * 0.32, 0);
    step.castShadow = true;
    stairsGrp.add(step);
  }
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 2.2), stairStepMat);
  platform.position.set(0.2, 2.22, 0);
  platform.castShadow = true;
  platform.receiveShadow = true;
  stairsGrp.add(platform);
  root.parent?.add(stairsGrp);

  const cosY = Math.cos(cfg.rotationY || 0);
  const sinY = Math.sin(cfg.rotationY || 0);
  obstacles.push({
    type: 'obb',
    x: cfg.x,
    z: cfg.z,
    halfW: 8.8,
    halfD: 9.8,
    cosY,
    sinY,
  });
  obstacles.push({
    type: 'aabb',
    x: cfg.stairsPos.x - 0.3,
    z: cfg.stairsPos.z,
    halfW: 2.2,
    halfD: 1.4,
  });

  // Perchable Jumbo Jet Wings, Fuselage, Tailfin, and Boarding Platform
  perches.push({ shape: 'box', x: cfg.x, z: cfg.z, halfW: 1.5, halfD: 8.2, cosY, sinY, y: 4.25 });
  perches.push({ shape: 'box', x: cfg.x, z: cfg.z, halfW: 8.2, halfD: 1.9, cosY, sinY, y: 2.24 });
  perches.push({
    shape: 'box',
    x: cfg.stairsPos.x + 0.2,
    z: cfg.stairsPos.z,
    halfW: 1.15,
    halfD: 1.15,
    cosY: 1,
    sinY: 0,
    y: 2.35,
  });

  return { root, stairsGrp };
}

function buildBaggageTug(cfg) {
  const root = new THREE.Group();
  root.position.set(cfg.x, 0, cfg.z);

  const tugPivot = new THREE.Group();
  root.add(tugPivot);

  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.65,
  });

  // Yellow Tractor Cab
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.68, 2.3), yellowMat);
  cabBody.position.set(0, 0.52, 0.4);
  cabBody.castShadow = true;
  tugPivot.add(cabBody);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.42, 0.95), yellowMat);
  hood.position.set(0, 0.98, 1.05);
  hood.castShadow = true;
  tugPivot.add(hood);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.75), darkMat);
  seat.position.set(0, 0.96, 0.15);
  tugPivot.add(seat);

  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 14), darkMat);
  steerWheel.position.set(0, 1.25, 0.68);
  steerWheel.rotation.x = 0.65;
  tugPivot.add(steerWheel);

  for (const lx of [-0.52, 0.52]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), headMat);
    hl.position.set(lx, 0.65, 1.56);
    tugPivot.add(hl);
  }

  // Hitched Rear Luggage Trailer
  const hitch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.9), darkMat);
  hitch.position.set(0, 0.36, -1.0);
  tugPivot.add(hitch);

  const trailer = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.18, 2.6), darkMat);
  trailer.position.set(0, 0.42, -2.6);
  trailer.castShadow = true;
  tugPivot.add(trailer);

  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
  for (const [wx, wz] of [
    [-0.88, 1.15],
    [0.88, 1.15],
    [-0.88, -0.35],
    [0.88, -0.35],
    [-0.92, -1.85],
    [0.92, -1.85],
    [-0.92, -3.35],
    [0.92, -3.35],
  ]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI * 0.5;
    w.position.set(wx, 0.32, wz);
    w.castShadow = true;
    tugPivot.add(w);
    wheels.push(w);
  }

  // 4 Colorful Trailer Suitcases (bounce/tumble off in Beat 5!)
  const bagColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf97316];
  const looseSuitcases = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.42, 0.54),
      new THREE.MeshStandardMaterial({ color: bagColors[i], roughness: 0.6 })
    );
    const lx = (i % 2 === 0 ? -0.44 : 0.44);
    const ly = i < 2 ? 0.72 : 1.15;
    const lz = i < 2 ? -2.25 : -2.95;
    b.position.set(lx, ly, lz);
    b.castShadow = true;
    tugPivot.add(b);
    looseSuitcases.push({
      mesh: b,
      homePos: new THREE.Vector3(lx, ly, lz),
      detached: false,
      vel: new THREE.Vector3(),
      spin: new THREE.Vector3(),
    });
  }

  // Ambient Baggage Handler NPC (isAmbient: true) dozing beside the Tug Cart
  const handlerGroup = new THREE.Group();
  const handlerSpawnX = cfg.x - 1.55;
  const handlerSpawnZ = cfg.z + 0.85;
  handlerGroup.position.set(handlerSpawnX, 0, handlerSpawnZ);
  handlerGroup.rotation.y = Math.PI * 0.5;
  handlerGroup.userData.isAmbient = true;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.72 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.4 });

  for (const lx of [-0.11, 0.11]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.52, 0.17), pantsMat);
    leg.position.set(lx, 0.26, 0);
    handlerGroup.add(leg);
  }
  const hTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.26, 0.64, 10), vestMat);
  hTorso.position.y = 0.84;
  hTorso.castShadow = true;
  const hHead = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 10), skinMat);
  hHead.position.y = 1.38;
  const hCap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
  hCap.position.y = 1.44;
  handlerGroup.add(hTorso, hHead, hCap);

  return {
    root,
    tugPivot,
    headMat,
    wheels,
    looseSuitcases,
    handlerGroup,
    spawnX: cfg.x,
    spawnZ: cfg.z,
    handlerSpawnX,
    handlerSpawnZ,
    handlerWoken: false,
    sputterPlayed: false,
    screechPlayed: false,
    bagsDropped: false,
    smokeAccum: 0,
    speedZ: 0,
    bubbleText: 'Zzz',
    headWorldPos: new THREE.Vector3(handlerSpawnX, 1.95, handlerSpawnZ),
  };
}

function buildEnterableBuilding(bCfg, parentGroup, perches, obstacles, interactables, cafeChairs) {
  const group = new THREE.Group();
  const cutawayGroup = new THREE.Group();
  parentGroup.add(group);
  group.add(cutawayGroup);

  const wallMat = new THREE.MeshStandardMaterial({ color: bCfg.wallHex, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: bCfg.roofHex, roughness: 0.76 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45c1e, roughness: 0.72 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.5 });

  const hw = bCfg.width * 0.5;
  const hd = bCfg.depth * 0.5;
  const wallH = bCfg.wallHeight;
  const t = 0.32;

  // Solid pitched roof + upper facade in cutawayGroup (hides cleanly when pigeon enters!)
  const roofH = bCfg.roofHeight;
  const roofGeo = new THREE.ConeGeometry(Math.max(bCfg.width, bCfg.depth) * 0.78, roofH, 4);
  roofGeo.rotateY(Math.PI * 0.25);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.scale.set(bCfg.width / Math.max(bCfg.width, bCfg.depth), 1, bCfg.depth / Math.max(bCfg.width, bCfg.depth));
  roof.position.set(bCfg.x, wallH + roofH * 0.5, bCfg.z);
  roof.castShadow = true;
  roof.receiveShadow = true;
  cutawayGroup.add(roof);

  // Roof deck slab so cutaway transitions look super crisp
  const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(bCfg.width + 0.4, 0.22, bCfg.depth + 0.4), wallMat);
  ceilingSlab.position.set(bCfg.x, wallH, bCfg.z);
  ceilingSlab.castShadow = true;
  ceilingSlab.receiveShadow = true;
  cutawayGroup.add(ceilingSlab);

  const roofPerch = {
    shape: 'box',
    x: bCfg.x,
    z: bCfg.z,
    halfW: hw + 0.2,
    halfD: hd + 0.2,
    cosY: 1,
    sinY: 0,
    y: wallH + 0.55,
    isBuildingRoof: bCfg.id,
  };
  perches.push(roofPerch);

  if (bCfg.id === 'cafe') {
    // Checkered floor
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(bCfg.width, 0.06, bCfg.depth),
      new THREE.MeshStandardMaterial({ map: createCheckeredTexture(), roughness: 0.75 })
    );
    floor.position.set(bCfg.x, 0.03, bCfg.z);
    floor.receiveShadow = true;
    group.add(floor);

    // Back wall (West)
    const backW = new THREE.Mesh(new THREE.BoxGeometry(t, wallH, bCfg.depth), wallMat);
    backW.position.set(bCfg.x - hw, wallH * 0.5, bCfg.z);
    backW.castShadow = true;
    backW.receiveShadow = true;
    group.add(backW);

    // North & South walls with wide open windows
    for (const sz of [-1, 1]) {
      const sideBase = new THREE.Mesh(new THREE.BoxGeometry(bCfg.width, 1.0, t), wallMat);
      sideBase.position.set(bCfg.x, 0.5, bCfg.z + sz * hd);
      sideBase.castShadow = true;
      group.add(sideBase);

      for (const px of [-hw + 1.1, hw - 1.1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.8, wallH, t), wallMat);
        pillar.position.set(bCfg.x + px, wallH * 0.5, bCfg.z + sz * hd);
        pillar.castShadow = true;
        group.add(pillar);
      }
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(bCfg.width, 1.0, t), wallMat);
      topBeam.position.set(bCfg.x, wallH - 0.5, bCfg.z + sz * hd);
      cutawayGroup.add(topBeam);
    }

    // East front wall with wide open central archway (z in [-6.3, -0.7] open!)
    for (const pz of [-hd + 1.2, hd - 1.2]) {
      const fPillar = new THREE.Mesh(new THREE.BoxGeometry(t, wallH, 2.4), wallMat);
      fPillar.position.set(bCfg.x + hw, wallH * 0.5, bCfg.z + pz);
      fPillar.castShadow = true;
      group.add(fPillar);
      obstacles.push({ type: 'aabb', x: bCfg.x + hw, z: bCfg.z + pz, halfW: 0.25, halfD: 1.25, isWall: true });
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(t, 1.1, bCfg.depth), wallMat);
    header.position.set(bCfg.x + hw, wallH - 0.55, bCfg.z);
    cutawayGroup.add(header);

    // Striped shop awning on East front (perchable!)
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.12, bCfg.depth * 0.78),
      new THREE.MeshStandardMaterial({ map: createAwningTexture(bCfg.awningHex), roughness: 0.7 })
    );
    awning.position.set(bCfg.x + hw + 0.68, 2.85, bCfg.z);
    awning.rotation.z = -0.32;
    awning.castShadow = true;
    group.add(awning);
    perches.push({
      shape: 'box',
      x: bCfg.x + hw + 0.68,
      z: bCfg.z,
      halfW: 0.75,
      halfD: bCfg.depth * 0.39,
      cosY: 1,
      sinY: 0,
      y: 2.95,
    });

    // Exact AABB wall perimeter colliders (leaving wide front doorway clear!)
    obstacles.push({ type: 'aabb', x: bCfg.x - hw, z: bCfg.z, halfW: 0.25, halfD: hd + 0.2, isWall: true });
    obstacles.push({ type: 'aabb', x: bCfg.x, z: bCfg.z - hd, halfW: hw + 0.2, halfD: 0.25, isWall: true });
    obstacles.push({ type: 'aabb', x: bCfg.x, z: bCfg.z + hd, halfW: hw + 0.2, halfD: 0.25, isWall: true });

    // Wooden Pastry Counter + Espresso Machine (perchable!)
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.02, 5.2), woodMat);
    counter.position.set(bCfg.x - 2.9, 0.51, bCfg.z);
    counter.castShadow = true;
    counter.receiveShadow = true;
    group.add(counter);
    perches.push({
      shape: 'box',
      x: bCfg.x - 2.9,
      z: bCfg.z,
      halfW: 0.65,
      halfD: 2.6,
      cosY: 1,
      sinY: 0,
      y: 1.04,
    });
    obstacles.push({ type: 'aabb', x: bCfg.x - 2.9, z: bCfg.z, halfW: 0.72, halfD: 2.68 });

    const espresso = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.55, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.25 })
    );
    espresso.position.set(bCfg.x - 2.9, 1.3, bCfg.z - 1.3);
    group.add(espresso);

    // 3 Indoor Café Tables + Chairs + Interactive Coffee/Croissant Plates
    const tableOffsets = [-3.0, 0.0, 3.0];
    for (let tIdx = 0; tIdx < tableOffsets.length; tIdx++) {
      const tx = bCfg.x + 0.9;
      const tz = bCfg.z + tableOffsets[tIdx];

      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 0.72, 8), ironMat);
      ped.position.set(tx, 0.36, tz);
      group.add(ped);

      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 14), woodMat);
      top.position.set(tx, 0.74, tz);
      top.castShadow = true;
      top.receiveShadow = true;
      group.add(top);

      perches.push({ shape: 'circle', x: tx, z: tz, radius: 0.6, y: 0.79 });
      obstacles.push({ type: 'circle', x: tx, z: tz, radius: 0.72 });

      const cupProp = buildCafeCupsProp(tx, 0.78, tz);
      group.add(cupProp.root);
      interactables.push(cupProp);

      // Chair next to each table for seated cafe patrons
      const chairX = tx - 0.85;
      const chairSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10), woodMat);
      chairSeat.position.set(chairX, 0.46, tz);
      group.add(chairSeat);
      const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.42), ironMat);
      chairBack.position.set(chairX - 0.22, 0.68, tz);
      group.add(chairBack);

      cafeChairs.push({ x: chairX, y: 0.46, z: tz, facingYaw: Math.PI * 0.5 });
    }
  } else if (bCfg.id === 'bookshop') {
    // Corner Bookshop & Post (facing South +Z)
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(bCfg.width, 0.06, bCfg.depth),
      new THREE.MeshStandardMaterial({ map: createWoodPlankTexture(), roughness: 0.82 })
    );
    floor.position.set(bCfg.x, 0.03, bCfg.z);
    floor.receiveShadow = true;
    group.add(floor);

    // Back wall (North)
    const backW = new THREE.Mesh(new THREE.BoxGeometry(bCfg.width, wallH, t), wallMat);
    backW.position.set(bCfg.x, wallH * 0.5, bCfg.z - hd);
    backW.castShadow = true;
    group.add(backW);

    // Side walls (West & East) with open window cutouts
    for (const sx of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(t, 1.0, bCfg.depth), wallMat);
      base.position.set(bCfg.x + sx * hw, 0.5, bCfg.z);
      group.add(base);
      for (const pz of [-hd + 1.0, hd - 1.0]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(t, wallH, 1.8), wallMat);
        pil.position.set(bCfg.x + sx * hw, wallH * 0.5, bCfg.z + pz);
        pil.castShadow = true;
        group.add(pil);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(t, 1.0, bCfg.depth), wallMat);
      beam.position.set(bCfg.x + sx * hw, wallH - 0.5, bCfg.z);
      cutawayGroup.add(beam);
    }

    // South front wall with wide central doorway (x in [-9.2, -3.8] open!)
    for (const px of [-hw + 1.3, hw - 1.3]) {
      const fPil = new THREE.Mesh(new THREE.BoxGeometry(2.6, wallH, t), wallMat);
      fPil.position.set(bCfg.x + px, wallH * 0.5, bCfg.z + hd);
      fPil.castShadow = true;
      group.add(fPil);
      obstacles.push({ type: 'aabb', x: bCfg.x + px, z: bCfg.z + hd, halfW: 1.35, halfD: 0.25, isWall: true });
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(bCfg.width, 1.1, t), wallMat);
    header.position.set(bCfg.x, wallH - 0.55, bCfg.z + hd);
    cutawayGroup.add(header);

    // Striped green/white awning on South front (perchable!)
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(bCfg.width * 0.76, 0.12, 1.45),
      new THREE.MeshStandardMaterial({ map: createAwningTexture(bCfg.awningHex), roughness: 0.7 })
    );
    awning.position.set(bCfg.x, 2.85, bCfg.z + hd + 0.68);
    awning.rotation.x = 0.32;
    awning.castShadow = true;
    group.add(awning);
    perches.push({
      shape: 'box',
      x: bCfg.x,
      z: bCfg.z + hd + 0.68,
      halfW: bCfg.width * 0.38,
      halfD: 0.75,
      cosY: 1,
      sinY: 0,
      y: 2.95,
    });

    // Exact AABB perimeter walls for Bookshop (front doorway open!)
    obstacles.push({ type: 'aabb', x: bCfg.x, z: bCfg.z - hd, halfW: hw + 0.2, halfD: 0.25, isWall: true });
    obstacles.push({ type: 'aabb', x: bCfg.x - hw, z: bCfg.z, halfW: 0.25, halfD: hd + 0.2, isWall: true });
    obstacles.push({ type: 'aabb', x: bCfg.x + hw, z: bCfg.z, halfW: 0.25, halfD: hd + 0.2, isWall: true });

    // Colorful Bookshelves along North & West walls (perchable tops!)
    const shelfSpecs = [
      { x: bCfg.x - 1.8, z: bCfg.z - hd + 0.55, w: 3.4, d: 0.75 },
      { x: bCfg.x + 2.2, z: bCfg.z - hd + 0.55, w: 3.4, d: 0.75 },
      { x: bCfg.x - hw + 0.55, z: bCfg.z, w: 0.75, d: 3.8 },
    ];
    const bookColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x10b981, 0xa855f7];
    for (const sh of shelfSpecs) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(sh.w, 2.1, sh.d), trimMat);
      shelf.position.set(sh.x, 1.05, sh.z);
      shelf.castShadow = true;
      group.add(shelf);
      perches.push({
        shape: 'box',
        x: sh.x,
        z: sh.z,
        halfW: sh.w * 0.5,
        halfD: sh.d * 0.5,
        cosY: 1,
        sinY: 0,
        y: 2.12,
      });
      obstacles.push({ type: 'aabb', x: sh.x, z: sh.z, halfW: sh.w * 0.54, halfD: sh.d * 0.54 });

      // Colorful book rows
      for (let b = 0; b < 5; b++) {
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.34, 0.28),
          new THREE.MeshStandardMaterial({ color: bookColors[b % bookColors.length], roughness: 0.7 })
        );
        const offset = (b - 2) * 0.45;
        book.position.set(
          sh.w > sh.d ? sh.x + offset : sh.x + 0.15,
          1.4,
          sh.w > sh.d ? sh.z + 0.15 : sh.z + offset
        );
        group.add(book);
      }
    }

    // Central Reading Desk + Interactive Stacks of Letters/Newspapers
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.82, 1.3), woodMat);
    desk.position.set(bCfg.x + 0.6, 0.41, bCfg.z + 0.3);
    desk.castShadow = true;
    desk.receiveShadow = true;
    group.add(desk);
    perches.push({
      shape: 'box',
      x: bCfg.x + 0.6,
      z: bCfg.z + 0.3,
      halfW: 1.6,
      halfD: 0.65,
      cosY: 1,
      sinY: 0,
      y: 0.84,
    });
    obstacles.push({ type: 'aabb', x: bCfg.x + 0.6, z: bCfg.z + 0.3, halfW: 1.68, halfD: 0.72 });

    const stack1 = buildLetterStackProp(bCfg.x - 0.1, 0.84, bCfg.z + 0.3);
    const stack2 = buildLetterStackProp(bCfg.x + 1.3, 0.84, bCfg.z + 0.25);
    group.add(stack1.root, stack2.root);
    interactables.push(stack1, stack2);
  } else if (bCfg.id === 'pavilion') {
    // Level 2: Grand Open-Archway VIP & Press Pavilion (enterable from all sides!)
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(bCfg.width, 0.08, bCfg.depth),
      new THREE.MeshStandardMaterial({ color: 0xf7f0e6, roughness: 0.68 })
    );
    floor.position.set(bCfg.x, 0.04, bCfg.z);
    floor.receiveShadow = true;
    group.add(floor);

    const trimStrip = new THREE.Mesh(
      new THREE.BoxGeometry(bCfg.width + 0.3, 0.06, bCfg.depth + 0.3),
      new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.45 })
    );
    trimStrip.position.set(bCfg.x, 0.015, bCfg.z);
    group.add(trimStrip);

    // 4 Corner + 2 Side Colonnade Pillars (open arches on North, South, East, West!)
    const pillarCoords = [
      [-hw + 0.45, -hd + 0.45],
      [hw - 0.45, -hd + 0.45],
      [-hw + 0.45, hd - 0.45],
      [hw - 0.45, hd - 0.45],
    ];
    for (const [px, pz] of pillarCoords) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, wallH, 12), wallMat);
      col.position.set(bCfg.x + px, wallH * 0.5, bCfg.z + pz);
      col.castShadow = true;
      group.add(col);
      obstacles.push({ type: 'circle', x: bCfg.x + px, z: bCfg.z + pz, radius: 0.52, isWall: true });
    }

    // Upper archway beams inside cutawayGroup so interior opens smoothly when inside
    const northBeam = new THREE.Mesh(new THREE.BoxGeometry(bCfg.width, 0.9, 0.42), wallMat);
    northBeam.position.set(bCfg.x, wallH - 0.45, bCfg.z - hd + 0.45);
    const southBeam = new THREE.Mesh(new THREE.BoxGeometry(bCfg.width, 0.9, 0.42), wallMat);
    southBeam.position.set(bCfg.x, wallH - 0.45, bCfg.z + hd - 0.45);
    cutawayGroup.add(northBeam, southBeam);

    // Press Release Desk + Hors d'oeuvres Banquet Table inside Pavilion
    const pressDesk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.84, 1.25), woodMat);
    pressDesk.position.set(bCfg.x + 2.3, 0.42, bCfg.z);
    pressDesk.castShadow = true;
    pressDesk.receiveShadow = true;
    group.add(pressDesk);
    perches.push({
      shape: 'box',
      x: bCfg.x + 2.3,
      z: bCfg.z,
      halfW: 1.5,
      halfD: 0.65,
      cosY: 1,
      sinY: 0,
      y: 0.86,
    });
    obstacles.push({ type: 'aabb', x: bCfg.x + 2.3, z: bCfg.z, halfW: 1.6, halfD: 0.72 });

    const pStack = buildLetterStackProp(bCfg.x + 2.3, 0.86, bCfg.z);
    pStack.label = 'Press Releases';
    group.add(pStack.root);
    interactables.push(pStack);

    const horsTray = buildBanquetTableProp({ x: bCfg.x - 2.3, z: bCfg.z, rotationY: Math.PI * 0.5 });
    horsTray.label = "Hors d'oeuvres Tray";
    group.add(horsTray.root);
    interactables.push(horsTray);
    obstacles.push({ type: 'aabb', x: bCfg.x - 2.3, z: bCfg.z, halfW: 0.65, halfD: 1.32 });
    perches.push({
      shape: 'box',
      x: bCfg.x - 2.3,
      z: bCfg.z,
      halfW: 0.55,
      halfD: 1.2,
      cosY: 1,
      sinY: 0,
      y: 0.88,
    });
  } else if (bCfg.id === 'dutyfree') {
    // Level 3: Enterable Duty-Free Café & Gift Lounge (facing South +Z)
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(bCfg.width, 0.06, bCfg.depth),
      new THREE.MeshStandardMaterial({ map: createCheckeredTexture(), roughness: 0.55 })
    );
    floor.position.set(bCfg.x, 0.03, bCfg.z);
    floor.receiveShadow = true;
    group.add(floor);

    // North Back Wall + East/West Side Walls with wide glass openings
    const backW = new THREE.Mesh(new THREE.BoxGeometry(bCfg.width, wallH, t), wallMat);
    backW.position.set(bCfg.x, wallH * 0.5, bCfg.z - hd);
    backW.castShadow = true;
    group.add(backW);

    for (const sx of [-1, 1]) {
      const sideW = new THREE.Mesh(new THREE.BoxGeometry(t, 1.1, bCfg.depth), wallMat);
      sideW.position.set(bCfg.x + sx * hw, 0.55, bCfg.z);
      sideW.castShadow = true;
      group.add(sideW);
    }

    // Front South Piers framing wide open entrance
    for (const sx of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.8, wallH, t), wallMat);
      pier.position.set(bCfg.x + sx * (hw - 0.9), wallH * 0.5, bCfg.z + hd);
      pier.castShadow = true;
      group.add(pier);
      obstacles.push({
        type: 'aabb',
        x: bCfg.x + sx * (hw - 0.9),
        z: bCfg.z + hd,
        halfW: 1.0,
        halfD: 0.28,
        isWall: true,
      });
    }
    obstacles.push({ type: 'aabb', x: bCfg.x, z: bCfg.z - hd, halfW: hw + 0.2, halfD: 0.25, isWall: true });
    obstacles.push({ type: 'aabb', x: bCfg.x - hw, z: bCfg.z, halfW: 0.25, halfD: hd + 0.2, isWall: true });
    obstacles.push({ type: 'aabb', x: bCfg.x + hw, z: bCfg.z, halfW: 0.25, halfD: hd + 0.2, isWall: true });

    // Espresso Counter + Perfume Display Shelf + Interactive Props
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.94, 1.2), trimMat);
    counter.position.set(bCfg.x - 2.3, 0.47, bCfg.z - 1.5);
    counter.castShadow = true;
    group.add(counter);
    obstacles.push({ type: 'aabb', x: bCfg.x - 2.3, z: bCfg.z - 1.5, halfW: 1.98, halfD: 0.68 });
    perches.push({
      shape: 'box',
      x: bCfg.x - 2.3,
      z: bCfg.z - 1.5,
      halfW: 1.9,
      halfD: 0.62,
      cosY: 1,
      sinY: 0,
      y: 0.96,
    });

    const cups = buildCafeCupsProp(bCfg.x - 2.3, 0.96, bCfg.z - 1.5);
    group.add(cups.root);
    interactables.push(cups);

    const displayTbl = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.25), woodMat);
    displayTbl.position.set(bCfg.x + 2.3, 0.425, bCfg.z - 0.2);
    displayTbl.castShadow = true;
    group.add(displayTbl);
    obstacles.push({ type: 'aabb', x: bCfg.x + 2.3, z: bCfg.z - 0.2, halfW: 1.38, halfD: 0.72 });
    perches.push({
      shape: 'box',
      x: bCfg.x + 2.3,
      z: bCfg.z - 0.2,
      halfW: 1.3,
      halfD: 0.65,
      cosY: 1,
      sinY: 0,
      y: 0.88,
    });

    const perfume = buildPerfumePyramidProp(bCfg.x + 2.3, 0.88, bCfg.z - 0.2);
    group.add(perfume.root);
    interactables.push(perfume);
  }

  return {
    id: bCfg.id,
    name: bCfg.name,
    bounds: {
      minX: bCfg.x - hw - 0.25,
      maxX: bCfg.x + hw + 0.25,
      minZ: bCfg.z - hd - 0.25,
      maxZ: bCfg.z + hd + 0.25,
      roofY: wallH - 0.15,
    },
    cutawayGroup,
  };
}

/**
 * Manages fountain, benches, trash cans, scooters, AND both enterable interiors
 * (Le Croissant Café & Corner Bookshop & Post) with smart cutaway roofs.
 */
export function createPropsManager(scene, level, extraObstacles = [], extraPerches = [], manpu = null) {
  const propsRoot = new THREE.Group();
  scene.add(propsRoot);

  const perches = [...extraPerches];
  const obstacles = [...extraObstacles];
  const interactables = [];
  const buildings = [];
  const cafeChairs = [];
  const benchSeats = [];

  // Level 1: 2-Tier Octagonal Fountain with Statue Top Perch
  let fountain = null;
  if (level.fountain) {
    fountain = buildFountain(level.fountain);
    propsRoot.add(fountain.group);

    perches.push({
      shape: 'circle',
      x: level.fountain.x,
      z: level.fountain.z,
      radius: level.fountain.radius + 0.12,
      y: level.fountain.rimHeight,
    });
    perches.push({
      shape: 'circle',
      x: level.fountain.x,
      z: level.fountain.z,
      radius: 1.24,
      y: level.fountain.topHeight,
    });
    perches.push({
      shape: 'circle',
      x: level.fountain.x,
      z: level.fountain.z,
      radius: 0.55,
      y: fountain.statueTopY,
    });
    obstacles.push({
      type: 'circle',
      x: level.fountain.x,
      z: level.fountain.z,
      radius: level.fountain.radius + 0.45,
    });
  }

  // Level 2: Neatly spaced white Wedding Guest Chairs along aisle
  if (level.weddingLawn) {
    const chairWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    const chairCushionMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.72 });
    const seatGeo = new THREE.BoxGeometry(0.56, 0.08, 0.54);
    const backGeo = new THREE.BoxGeometry(0.56, 0.52, 0.08);
    const legGeo = new THREE.BoxGeometry(0.06, 0.44, 0.06);

    const rowZs = [-5.5, -2.5, 0.5, 3.5];
    const colXs = [
      { x: level.weddingLawn.x - 4.3, isSeatNpc: false },
      { x: level.weddingLawn.x - 2.3, isSeatNpc: true },
      { x: level.weddingLawn.x + 2.3, isSeatNpc: true },
      { x: level.weddingLawn.x + 4.3, isSeatNpc: false },
    ];
    for (let r = 0; r < rowZs.length; r++) {
      for (let c = 0; c < colXs.length; c++) {
        const cx = colXs[c].x;
        const cz = rowZs[r];
        const cg = new THREE.Group();
        cg.position.set(cx, 0, cz);
        cg.rotation.y = Math.PI; // Facing North toward Wedding Arch

        const cushion = new THREE.Mesh(seatGeo, chairCushionMat);
        cushion.position.y = 0.45;
        cushion.castShadow = true;
        cg.add(cushion);
        const back = new THREE.Mesh(backGeo, chairWhiteMat);
        back.position.set(0, 0.72, -0.24);
        back.castShadow = true;
        cg.add(back);
        for (const lx of [-0.22, 0.22]) {
          for (const lz of [-0.2, 0.2]) {
            const leg = new THREE.Mesh(legGeo, chairWhiteMat);
            leg.position.set(lx, 0.22, lz);
            cg.add(leg);
          }
        }
        propsRoot.add(cg);

        perches.push({
          shape: 'box',
          x: cx,
          z: cz,
          halfW: 0.3,
          halfD: 0.3,
          cosY: 1,
          sinY: 0,
          y: 0.5,
        });
        obstacles.push({ type: 'circle', x: cx, z: cz, radius: 0.45 });

        if (colXs[c].isSeatNpc) {
          benchSeats.push({ x: cx, y: 0.46, z: cz, facingYaw: Math.PI });
        }
      }
    }
  }

  // Wooden Slatted Benches (exact OBB footprints)
  for (const bCfg of level.benches) {
    const bench = buildBench(bCfg);
    propsRoot.add(bench);
    const benchRot = bCfg.rotationY || 0;
    const cosY = Math.cos(benchRot);
    const sinY = Math.sin(benchRot);
    perches.push({
      shape: 'box',
      x: bCfg.x,
      z: bCfg.z,
      halfW: 1.28,
      halfD: 0.46,
      cosY,
      sinY,
      y: 0.7,
    });
    obstacles.push({
      type: 'obb',
      x: bCfg.x,
      z: bCfg.z,
      halfW: 1.32,
      halfD: 0.52,
      cosY,
      sinY,
    });
    if (bCfg.readerSpot) {
      benchSeats.push({
        x: bCfg.x + Math.sin(benchRot) * 0.12,
        y: 0.66,
        z: bCfg.z + Math.cos(benchRot) * 0.12,
        facingYaw: benchRot,
      });
    }
  }

  // Enterable Buildings
  for (const bCfg of level.buildings || []) {
    buildings.push(
      buildEnterableBuilding(bCfg, propsRoot, perches, obstacles, interactables, cafeChairs)
    );
  }

  // Interactive Props (Level 1 + Level 2, strictly validated zero-overlap)
  for (const pCfg of level.props) {
    if (pCfg.type === 'trashcan') {
      const fp = { type: 'circle', x: pCfg.x, z: pCfg.z, radius: 0.62 };
      const placed = validateAndPlaceProp(fp, obstacles, { safetyMargin: 0.75 });
      if (!placed.valid) continue;
      const can = buildTrashCan({ ...pCfg, x: placed.x, z: placed.z });
      propsRoot.add(can.root);
      interactables.push(can);
      obstacles.push({ ...fp, x: placed.x, z: placed.z });
    } else if (pCfg.type === 'scooter') {
      const scooterRot = pCfg.rotationY || 0;
      const cosY = Math.cos(scooterRot);
      const sinY = Math.sin(scooterRot);
      const fp = { type: 'obb', x: pCfg.x, z: pCfg.z, halfW: 0.5, halfD: 0.94, cosY, sinY };
      const placed = validateAndPlaceProp(fp, obstacles, { safetyMargin: 0.75 });
      if (!placed.valid) continue;
      const scooter = buildScooter({ ...pCfg, x: placed.x, z: placed.z });
      propsRoot.add(scooter.root);
      interactables.push(scooter);
      perches.push({
        shape: 'box',
        x: placed.x,
        z: placed.z,
        halfW: 0.44,
        halfD: 0.88,
        cosY,
        sinY,
        y: 0.94,
      });
      obstacles.push({ ...fp, x: placed.x, z: placed.z });
    } else if (pCfg.type === 'cake') {
      const fp = { type: 'circle', x: pCfg.x, z: pCfg.z, radius: 1.15 };
      const placed = validateAndPlaceProp(fp, obstacles, { safetyMargin: 0.75 });
      if (!placed.valid) continue;
      const cake = buildWeddingCakeProp({ ...pCfg, x: placed.x, z: placed.z });
      propsRoot.add(cake.root);
      interactables.push(cake);
      perches.push({ shape: 'circle', x: placed.x, z: placed.z, radius: 0.6, y: 1.84 });
      obstacles.push({ ...fp, x: placed.x, z: placed.z });
    } else if (pCfg.type === 'rallymic') {
      const mic = buildRallyMicProp(pCfg);
      propsRoot.add(mic.root);
      interactables.push(mic);
    } else if (pCfg.type === 'speaker') {
      const fp = { type: 'circle', x: pCfg.x, z: pCfg.z, radius: 0.75 };
      const placed = validateAndPlaceProp(fp, obstacles, { safetyMargin: 0.6 });
      if (!placed.valid) continue;
      const spk = buildSpeakerTowerProp({ ...pCfg, x: placed.x, z: placed.z });
      propsRoot.add(spk.root);
      interactables.push(spk);
      perches.push({ shape: 'circle', x: placed.x, z: placed.z, radius: 0.55, y: 2.25 });
      obstacles.push({ ...fp, x: placed.x, z: placed.z });
    } else if (pCfg.type === 'camera') {
      const fp = { type: 'circle', x: pCfg.x, z: pCfg.z, radius: 0.6 };
      const placed = validateAndPlaceProp(fp, obstacles, { safetyMargin: 0.75 });
      if (!placed.valid) continue;
      const cam = buildCameraTripodProp({ ...pCfg, x: placed.x, z: placed.z });
      propsRoot.add(cam.root);
      interactables.push(cam);
      perches.push({ shape: 'circle', x: placed.x, z: placed.z, radius: 0.4, y: 1.65 });
      obstacles.push({ ...fp, x: placed.x, z: placed.z });
    } else if (pCfg.type === 'banquet') {
      const rot = pCfg.rotationY || 0;
      const cosY = Math.cos(rot);
      const sinY = Math.sin(rot);
      const fp = { type: 'obb', x: pCfg.x, z: pCfg.z, halfW: 1.32, halfD: 0.66, cosY, sinY };
      const placed = validateAndPlaceProp(fp, obstacles, { safetyMargin: 0.75 });
      if (!placed.valid) continue;
      const banq = buildBanquetTableProp({ ...pCfg, x: placed.x, z: placed.z });
      propsRoot.add(banq.root);
      interactables.push(banq);
      perches.push({
        shape: 'box',
        x: placed.x,
        z: placed.z,
        halfW: 1.2,
        halfD: 0.55,
        cosY,
        sinY,
        y: 0.88,
      });
      obstacles.push({ ...fp, x: placed.x, z: placed.z });
    } else if (pCfg.type === 'pressvan') {
      const rot = pCfg.rotationY || 0;
      const cosY = Math.cos(rot);
      const sinY = Math.sin(rot);
      const fp = { type: 'obb', x: pCfg.x, z: pCfg.z, halfW: 1.15, halfD: 2.1, cosY, sinY };
      const placed = validateAndPlaceProp(fp, obstacles, { safetyMargin: 0.75 });
      if (!placed.valid) continue;
      const van = buildPressVanProp({ ...pCfg, x: placed.x, z: placed.z });
      propsRoot.add(van.root);
      interactables.push(van);
      perches.push({
        shape: 'box',
        x: placed.x,
        z: placed.z,
        halfW: 1.0,
        halfD: 1.95,
        cosY,
        sinY,
        y: 1.96,
      });
      obstacles.push({ ...fp, x: placed.x, z: placed.z });
    } else if (pCfg.type === 'gatepa') {
      const rot = pCfg.rotationY || 0;
      const cosY = Math.cos(rot);
      const sinY = Math.sin(rot);
      const fp = { type: 'obb', x: pCfg.x, z: pCfg.z, halfW: 1.4, halfD: 0.65, cosY, sinY };
      const placed = validateAndPlaceProp(fp, obstacles, { safetyMargin: 0.75 });
      if (!placed.valid) continue;
      const gatePa = buildGatePaProp({ ...pCfg, x: placed.x, z: placed.z });
      propsRoot.add(gatePa.root);
      interactables.push(gatePa);
      perches.push({
        shape: 'box',
        x: placed.x,
        z: placed.z,
        halfW: 1.3,
        halfD: 0.55,
        cosY,
        sinY,
        y: 1.24,
      });
      obstacles.push({ ...fp, x: placed.x, z: placed.z });
    } else if (pCfg.type === 'luggagecart') {
      const rot = pCfg.rotationY || 0;
      const cosY = Math.cos(rot);
      const sinY = Math.sin(rot);
      const fp = { type: 'obb', x: pCfg.x, z: pCfg.z, halfW: 0.9, halfD: 0.65, cosY, sinY };
      const placed = validateAndPlaceProp(fp, obstacles, { safetyMargin: 0.75 });
      if (!placed.valid) continue;
      const lCart = buildLuggageCartProp({ ...pCfg, x: placed.x, z: placed.z });
      propsRoot.add(lCart.root);
      interactables.push(lCart);
      perches.push({
        shape: 'box',
        x: placed.x,
        z: placed.z,
        halfW: 0.75,
        halfD: 0.5,
        cosY,
        sinY,
        y: 1.35,
      });
      obstacles.push({ ...fp, x: placed.x, z: placed.z });
    }
  }

  // Level 3: Spinning Carousels, Split-Flap Departure Board, Jumbo Jet & Baggage Tug
  const carousels = [];
  for (const cCfg of level.carousels || []) {
    carousels.push(buildBaggageCarousel(cCfg, propsRoot, obstacles, perches, interactables));
  }

  let departureBoard = null;
  if (level.departureBoard) {
    departureBoard = buildSplitFlapDepartureBoard(level.departureBoard, obstacles, perches);
    propsRoot.add(departureBoard.group);
  }

  let jumboJet = null;
  if (level.jumboJet) {
    jumboJet = buildJumboJet(level.jumboJet, obstacles, perches);
    propsRoot.add(jumboJet.root, jumboJet.stairsGrp);
  }

  let baggageTug = null;
  if (level.baggageTug) {
    baggageTug = buildBaggageTug(level.baggageTug);
    propsRoot.add(baggageTug.root, baggageTug.handlerGroup);
    obstacles.push({
      type: 'obb',
      x: level.baggageTug.x,
      z: level.baggageTug.z - 0.85,
      halfW: 1.25,
      halfD: 3.1,
      cosY: 1,
      sinY: 0,
    });
    obstacles.push({
      type: 'circle',
      x: baggageTug.handlerSpawnX,
      z: baggageTug.handlerSpawnZ,
      radius: 0.55,
    });
    perches.push({
      shape: 'box',
      x: level.baggageTug.x,
      z: level.baggageTug.z + 0.65,
      halfW: 0.9,
      halfD: 1.15,
      cosY: 1,
      sinY: 0,
      y: 1.18,
    });
  }

  // Level 2: Presidential Limousine & Ambient Chauffeur Driver on East Boulevard
  let limo = null;
  if (level.limo) {
    limo = buildMayoralLimousine(level.limo);
    propsRoot.add(limo.root, limo.driverGroup);
    obstacles.push({
      type: 'obb',
      x: level.limo.x,
      z: level.limo.z,
      halfW: 1.4,
      halfD: 3.45,
      cosY: 1,
      sinY: 0,
    });
    obstacles.push({
      type: 'circle',
      x: limo.driverSpawnX,
      z: limo.driverSpawnZ,
      radius: 0.55,
    });
    perches.push({
      shape: 'box',
      x: level.limo.x,
      z: level.limo.z - 0.35,
      halfW: 1.0,
      halfD: 1.85,
      cosY: 1,
      sinY: 0,
      y: 1.6,
    });
  }

  // Bake 1.0-unit A* NavGrid with explicit walkable building doorways
  const doorwayZones =
    level.id === 3
      ? [
          { minX: -9.5, maxX: -2.5, minZ: -22.2, maxZ: -19.2 }, // Duty-Free doorway
          { minX: 11.5, maxX: 16.5, minZ: -7.5, maxZ: 7.5 }, // Terminal-to-Tarmac Archway
        ]
      : level.id === 2
        ? [{ minX: -8.0, maxX: 5.0, minZ: 4.5, maxZ: 13.5 }]
        : [
            { minX: -18.5, maxX: -15.5, minZ: -6.2, maxZ: -0.8 }, // Le Croissant Café doorway
            { minX: -9.2, maxX: -3.8, minZ: -18.8, maxZ: -15.6 }, // Corner Bookshop doorway
          ];
  const navGrid = createNavGrid(level.plaza.width, level.plaza.depth, obstacles, {
    cellSize: 1.0,
    agentRadius: 0.55,
    doorwayZones,
  });

  const fountainTopPos = level.fountain
    ? new THREE.Vector3(level.fountain.x, fountain.statueTopY, level.fountain.z)
    : new THREE.Vector3(
        level.pigeonSpawn.x,
        level.pigeonSpawn.y,
        level.pigeonSpawn.z
      );
  let splashAccum = 0;

  function isPointInInterior(pos) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i].bounds;
      if (
        pos.x >= b.minX &&
        pos.x <= b.maxX &&
        pos.z >= b.minZ &&
        pos.z <= b.maxZ &&
        pos.y < b.roofY
      ) {
        return buildings[i];
      }
    }
    return null;
  }

  function getNearestInteractable(pos, maxDist = 2.75) {
    let best = null;
    let bestDist = maxDist;
    for (let i = 0; i < interactables.length; i++) {
      const prop = interactables[i];
      if (prop.cooldown > 0) continue;
      const dx = prop.position.x - pos.x;
      const dz = prop.position.z - pos.z;
      const dy = prop.position.y - pos.y;
      const d = Math.hypot(dx, dz);
      if (d < bestDist && Math.abs(dy) < 2.1) {
        bestDist = d;
        best = prop;
      }
    }
    return best;
  }

  function peckProp(prop, { particles, camera, audio, npcs, ui, state }) {
    if (!prop || prop.cooldown > 0) return false;

    prop.squashTimer = 0.45;
    particles.spawnImpactSparks(prop.position, prop.type === 'scooter' ? 0x38bdf8 : 0x84cc16);

    const rewardSmartHerd = (curiousCount) => {
      if (state && curiousCount >= 1 && !prop.herdedScored) {
        prop.herdedScored = true;
        awardChaosBonus(state, 50, 'SMART HERD', prop.position, '#38bdf8');
      }
    };

    if (prop.type === 'trashcan') {
      prop.tipped = true;
      prop.stinkTimer = 14.0;
      prop.cooldown = 1.6;
      camera.triggerVibration({ intensity: 0.16, duration: 0.1, hapticMs: 18 });
      audio.playTrashClatter();
      particles.spawnShockwave(prop.position, 0x84cc16, 7.5, 0.55);
      const curiousCount = npcs.triggerCuriosity(prop.position, 9.2, 'trash', audio);
      rewardSmartHerd(curiousCount);
      ui.showToast('STINKY TRASH TIPPED! Citizens are rerouting & curious!');
      return true;
    }

    if (prop.type === 'scooter') {
      prop.cooldown = 2.4;
      prop.staggerTimers = [0.01, 0.16, 0.32];
      camera.triggerVibration({ intensity: 0.18, duration: 0.11, hapticMs: 20 });
      audio.playScooterHorn();
      const curiousCount = npcs.triggerCuriosity(prop.position, 12.5, 'scooter', audio);
      rewardSmartHerd(curiousCount);
      ui.showToast('HONK HONK! Scooter horn is pulling the crowd in!');
      return true;
    }

    if (prop.type === 'cafecups') {
      prop.cooldown = 2.2;
      prop.scattered = true;
      camera.triggerVibration({ intensity: 0.14, duration: 0.1, hapticMs: 16 });
      audio.playDishClatter();
      npcs.triggerStartle(prop.position, 4.5, audio, ui);
      const curiousCount = npcs.triggerCuriosity(prop.position, 8.0, 'cafe', audio);
      rewardSmartHerd(curiousCount);
      ui.showToast('CRASH! Knocked over café pastries & espresso!');
      return true;
    }

    if (prop.type === 'letterstack') {
      prop.cooldown = 2.0;
      camera.triggerVibration({ intensity: 0.13, duration: 0.1, hapticMs: 15 });
      audio.playPaperScatter();
      particles.spawnPaperFlurry(prop.position, 16);
      npcs.triggerStartle(prop.position, 4.5, audio, ui);
      const curiousCount = npcs.triggerCuriosity(prop.position, 8.5, 'letters', audio);
      rewardSmartHerd(curiousCount);
      ui.showToast('FLURRY! Letters & newspapers scattered everywhere!');
      return true;
    }

    if (prop.type === 'cake') {
      prop.tipped = true;
      prop.cooldown = 2.6;
      camera.triggerVibration({ intensity: 0.24, duration: 0.18, hapticMs: 28, uiTarget: 'rumor' });
      audio.playCakeSplat();
      particles.spawnImpactSparks(prop.position, 0xfbcfe8);
      particles.spawnConfetti(prop.position, 10);
      particles.spawnShockwave(prop.position, 0xf472b6, 13.0, 0.7);
      const curiousCount = npcs.triggerCuriosity(prop.position, 13.5, 'cake', audio);
      if (npcs.triggerCakeSabotageShock) npcs.triggerCakeSabotageShock(prop.position);
      rewardSmartHerd(curiousCount);
      ui.showToast('FROSTING SPLORCH! The 3-tier Wedding Cake is askew!');
      return true;
    }

    if (prop.type === 'rallymic' || prop.type === 'speaker') {
      prop.cooldown = 3.0;
      const tier = state ? Math.max(1, state.activeRumorTier || 0) : 0;
      if (state && state.activeRumorTier >= 2) {
        camera.triggerVibration({ intensity: 0.28, duration: 0.18, hapticMs: 30, uiTarget: 'rumor' });
        audio.playRallyMicFeedback();
        particles.spawnShockwave(prop.position, 0xfacc15, 22.0, 0.85);
        particles.spawnShockwave(prop.position, 0xef4444, 15.0, 0.7);
        const curiousCount = npcs.triggerCuriosity(prop.position, 22.0, 'rallymic', audio);
        rewardSmartHerd(curiousCount);
        npcs.broadcastActiveRumor(prop.position, 12.5, tier, { particles, audio, camera, state, ui });
        ui.showToast('LIVE RALLY MIC!! Rumor echoed across the Capitol Plaza!');
      } else {
        camera.triggerVibration({ intensity: 0.13, duration: 0.1, hapticMs: 14 });
        audio.playPeck();
        particles.spawnShockwave(prop.position, 0x38bdf8, 8.0, 0.55);
        const curiousCount = npcs.triggerCuriosity(prop.position, 8.0, 'rallymic', audio);
        rewardSmartHerd(curiousCount);
        ui.showToast('MIC CHECK! Start a Tier 2+ rumor first to broadcast LIVE!');
      }
      return true;
    }

    if (prop.type === 'camera') {
      prop.cooldown = 2.2;
      camera.triggerVibration({ intensity: 0.14, duration: 0.1, hapticMs: 16 });
      audio.playCameraFlash();
      particles.spawnImpactSparks(prop.position, 0xffffff);
      particles.spawnShockwave(prop.position, 0xfef08a, 10.5, 0.55);
      const curiousCount = npcs.triggerCuriosity(prop.position, 10.5, 'camera', audio);
      rewardSmartHerd(curiousCount);
      ui.showToast('FLASH! Press cameras snapped the chaos!');
      return true;
    }

    if (prop.type === 'banquet') {
      prop.cooldown = 2.2;
      prop.scattered = true;
      camera.triggerVibration({ intensity: 0.16, duration: 0.1, hapticMs: 18 });
      audio.playDishClatter();
      particles.spawnImpactSparks(prop.position, 0xfef08a);
      npcs.triggerStartle(prop.position, 4.5, audio, ui);
      const curiousCount = npcs.triggerCuriosity(prop.position, 9.5, 'banquet', audio);
      rewardSmartHerd(curiousCount);
      ui.showToast('CLATTER! Champagne glasses & hors d’oeuvres everywhere!');
      return true;
    }

    if (prop.type === 'pressvan') {
      prop.cooldown = 2.8;
      prop.staggerTimers = [0.01, 0.16, 0.34];
      camera.triggerVibration({ intensity: 0.2, duration: 0.12, hapticMs: 22 });
      audio.playScooterHorn();
      const curiousCount = npcs.triggerCuriosity(prop.position, 14.5, 'pressvan', audio);
      rewardSmartHerd(curiousCount);
      ui.showToast('HONK HONK! Press van horn is rallying stray voters!');
      return true;
    }

    if (prop.type === 'gatepa') {
      prop.cooldown = 3.0;
      const tier = state ? Math.max(1, state.activeRumorTier || 0) : 0;
      if (state && state.activeRumorTier >= 2) {
        camera.triggerVibration({ intensity: 0.26, duration: 0.18, hapticMs: 30, uiTarget: 'rumor' });
        audio.playRallyMicFeedback();
        particles.spawnShockwave(prop.position, 0x38bdf8, 22.0, 0.85);
        particles.spawnShockwave(prop.position, 0xfacc15, 14.0, 0.65);
        const curiousCount = npcs.triggerCuriosity(prop.position, 20.0, 'gatepa', audio);
        rewardSmartHerd(curiousCount);
        npcs.broadcastActiveRumor(prop.position, 12.5, tier, { particles, audio, camera, state, ui });
        ui.showToast('GATE PA ANNOUNCEMENT!! Rumor echoed across Concourse & Tarmac!');
      } else {
        camera.triggerVibration({ intensity: 0.13, duration: 0.1, hapticMs: 14 });
        audio.playPeck();
        particles.spawnShockwave(prop.position, 0x38bdf8, 8.5, 0.55);
        const curiousCount = npcs.triggerCuriosity(prop.position, 8.5, 'gatepa', audio);
        rewardSmartHerd(curiousCount);
        ui.showToast('PA CHECK! Start a Tier 2+ rumor first to broadcast across gates!');
      }
      return true;
    }

    if (prop.type === 'carouselswitch') {
      prop.cooldown = 3.2;
      if (prop.carouselRef) prop.carouselRef.turboTimer = 3.6;
      camera.triggerVibration({ intensity: 0.18, duration: 0.11, hapticMs: 20 });
      audio.playScooterHorn();
      particles.spawnConfetti(prop.position, 14);
      particles.spawnShockwave(prop.position, 0xfacc15, 11.5, 0.68);
      const curiousCount = npcs.triggerCuriosity(prop.position, 12.0, 'carousel', audio);
      rewardSmartHerd(curiousCount);
      ui.showToast('BAGGAGE TURBO!! Suitcases are flying off the carousel!');
      return true;
    }

    if (prop.type === 'perfume') {
      prop.cooldown = 2.4;
      prop.scattered = true;
      camera.triggerVibration({ intensity: 0.14, duration: 0.1, hapticMs: 16 });
      audio.playDishClatter();
      particles.spawnImpactSparks(prop.position, 0xf472b6);
      particles.spawnShockwave(prop.position, 0xf472b6, 9.5, 0.6);
      npcs.triggerStartle(prop.position, 4.5, audio, ui);
      const curiousCount = npcs.triggerCuriosity(prop.position, 9.5, 'perfume', audio);
      rewardSmartHerd(curiousCount);
      ui.showToast('CRASH! Duty-Free perfume mist & bottles everywhere!');
      return true;
    }

    if (prop.type === 'luggagecart') {
      prop.cooldown = 2.4;
      prop.scattered = true;
      camera.triggerVibration({ intensity: 0.16, duration: 0.1, hapticMs: 18 });
      audio.playTrashClatter();
      particles.spawnImpactSparks(prop.position, 0xfacc15);
      particles.spawnShockwave(prop.position, 0x38bdf8, 11.0, 0.65);
      const curiousCount = npcs.triggerCuriosity(prop.position, 11.5, 'luggage', audio);
      rewardSmartHerd(curiousCount);
      ui.showToast('CLATTER! Suitcases spilled across the boarding ramp!');
      return true;
    }

    return false;
  }

  function triggerMicBroadcast(cooOrigin, { particles, camera, audio, npcs, ui, state }) {
    for (let i = 0; i < interactables.length; i++) {
      const prop = interactables[i];
      if ((prop.type === 'rallymic' || prop.type === 'speaker' || prop.type === 'gatepa') && prop.cooldown <= 0) {
        const d = Math.hypot(prop.position.x - cooOrigin.x, prop.position.z - cooOrigin.z);
        if (d < 4.2) {
          return peckProp(prop, { particles, camera, audio, npcs, ui, state });
        }
      }
    }
    return false;
  }

  function triggerNearbyFlapInteractions(pigeonPos, { particles, camera, audio, npcs, ui, state }) {
    for (let i = 0; i < interactables.length; i++) {
      const prop = interactables[i];
      if (prop.type === 'letterstack' && prop.cooldown <= 0) {
        const d = Math.hypot(prop.position.x - pigeonPos.x, prop.position.z - pigeonPos.z);
        if (d < 2.35 && Math.abs(prop.position.y - pigeonPos.y) < 2.0) {
          peckProp(prop, { particles, camera, audio, npcs, ui, state });
        }
      }
    }
  }

  function getActiveStinkHazards() {
    const hazards = [];
    for (let i = 0; i < interactables.length; i++) {
      const prop = interactables[i];
      if (prop.type === 'trashcan' && prop.stinkTimer > 0) {
        hazards.push({
          x: prop.position.x,
          z: prop.position.z,
          radius: prop.stinkRadius,
        });
      }
    }
    return hazards;
  }

  function update(dt, elapsed, pigeonPos, particles) {
    // Smart cutaway roof visibility based on pigeon position
    const activeBuilding = pigeonPos ? isPointInInterior(pigeonPos) : null;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      b.cutawayGroup.visible = b !== activeBuilding;
    }

    // Fountain cascading droplets (Level 1)
    if (fountain && level.fountain) {
      for (let i = 0; i < fountain.droplets.length; i++) {
        const d = fountain.droplets[i];
        const t = (elapsed * 1.3 + d.phase) % 1;
        const r = 1.05 + t * 0.68;
        const y = level.fountain.topHeight - t * t * (level.fountain.topHeight - level.fountain.rimHeight);
        d.mesh.position.set(Math.cos(d.angle) * r, y, Math.sin(d.angle) * r);
      }

      splashAccum += dt;
      if (splashAccum >= 0.22 && particles) {
        splashAccum = 0;
        const ang = Math.random() * Math.PI * 2;
        particles.spawnWaterSplash(
          {
            x: level.fountain.x + Math.cos(ang) * 1.15,
            y: level.fountain.topHeight - 0.1,
            z: level.fountain.z + Math.sin(ang) * 1.15,
          },
          ang
        );
      }
    }

    const nearest = pigeonPos ? getNearestInteractable(pigeonPos, 2.75) : null;

    for (let i = 0; i < interactables.length; i++) {
      const prop = interactables[i];
      if (prop.cooldown > 0) prop.cooldown = Math.max(0, prop.cooldown - dt);

      if (prop.squashTimer > 0) {
        prop.squashTimer = Math.max(0, prop.squashTimer - dt);
        const phase = (0.45 - prop.squashTimer) / 0.45;
        const amp = Math.sin(phase * Math.PI * 3) * (1 - phase) * 0.28;
        prop.bodyPivot.scale.set(1 + amp, 1 - amp * 0.85, 1 + amp);
        prop.bodyPivot.position.x = Math.sin(phase * Math.PI * 9) * (1 - phase) * 0.055;
        if (
          prop.type === 'cafecups' ||
          prop.type === 'banquet' ||
          prop.type === 'perfume' ||
          prop.type === 'luggagecart'
        ) {
          prop.bodyPivot.rotation.z = Math.sin(phase * Math.PI * 2) * 0.35;
        }
      } else {
        prop.bodyPivot.scale.set(1, 1, 1);
        prop.bodyPivot.position.x = 0;
        if (
          prop.type === 'cafecups' ||
          prop.type === 'banquet' ||
          prop.type === 'perfume' ||
          prop.type === 'luggagecart'
        ) {
          prop.bodyPivot.rotation.z = prop.scattered ? 0.26 : 0;
        }
      }

      if (prop.type === 'cake') {
        const targetTip = prop.tipped ? 1 : 0;
        prop.tipProgress += (targetTip - prop.tipProgress) * Math.min(1, dt * 10);
        prop.topTierPivot.rotation.z = prop.tipProgress * 0.72;
        prop.topTierPivot.position.x = prop.tipProgress * 0.22;
      }

      if (prop.type === 'trashcan') {
        const targetTip = prop.tipped ? 1 : 0;
        prop.tipProgress += (targetTip - prop.tipProgress) * Math.min(1, dt * 10);
        prop.bodyPivot.rotation.z = -prop.tipProgress * (Math.PI * 0.46);
        prop.bodyPivot.position.y = prop.tipProgress * 0.36;
        prop.lidPivot.position.set(
          prop.tipProgress * 0.72,
          1.06 - prop.tipProgress * 0.6,
          prop.tipProgress * 0.35
        );
        prop.lidPivot.rotation.z = prop.tipProgress * 1.25;

        if (prop.stinkTimer > 0) {
          prop.stinkTimer = Math.max(0, prop.stinkTimer - dt);
          prop.stinkEmitAccum += dt;
          if (prop.stinkEmitAccum >= 0.2) {
            prop.stinkEmitAccum = 0;
            particles.spawnStinkCloud(prop.position);
          }
        }
      }

      if ((prop.type === 'scooter' || prop.type === 'pressvan') && prop.staggerTimers.length > 0) {
        for (let s = prop.staggerTimers.length - 1; s >= 0; s--) {
          prop.staggerTimers[s] -= dt;
          if (prop.staggerTimers[s] <= 0) {
            prop.staggerTimers.splice(s, 1);
            particles.spawnShockwave(prop.position, 0x38bdf8, prop.type === 'pressvan' ? 14.5 : 12.2, 0.72);
          }
        }
      }

      const isHighlighted = prop === nearest;
      prop.highlightRing.visible = isHighlighted;
      if (isHighlighted) {
        const pulse = 0.94 + Math.sin(elapsed * 8) * 0.08;
        prop.highlightRing.scale.setScalar(pulse);
        prop.highlightRing.material.opacity = 0.7 + Math.sin(elapsed * 8) * 0.25;
      }
    }

    // Spinning Baggage Carousels (Level 3)
    for (let c = 0; c < carousels.length; c++) {
      const car = carousels[c];
      if (car.turboTimer > 0) car.turboTimer = Math.max(0, car.turboTimer - dt);
      const speed = car.turboTimer > 0 ? 0.55 : 0.14;
      car.orbitOffset = (car.orbitOffset + dt * speed) % 1;
      for (let b = 0; b < car.bags.length; b++) {
        const bg = car.bags[b];
        const t = (car.orbitOffset + bg.phase) % 1;
        const angle = t * Math.PI * 2;
        const straight = 2.4;
        const rx = Math.cos(angle) * 1.32;
        const rz = Math.sin(angle) * 1.32;
        const lx = (Math.cos(angle) >= 0 ? straight : -straight) + rx;
        bg.mesh.position.set(lx, 0.56, rz);
        bg.mesh.rotation.y = -angle;
      }
    }

    if (baggageTug && baggageTug.handlerGroup.visible) {
      baggageTug.handlerGroup.position.y = Math.sin(elapsed * 1.4) * 0.025;
      const nod = Math.sin(elapsed * 1.2);
      baggageTug.bubbleText = nod > 0.35 ? 'Zzz' : '';
      baggageTug.headWorldPos.set(
        baggageTug.handlerGroup.position.x,
        1.95,
        baggageTug.handlerGroup.position.z
      );
      if (manpu && !baggageTug.handlerWoken) {
        manpu.keepSnotBubble('handler_snot', baggageTug.handlerGroup.position, baggageTug.handlerGroup, {
          offsetY: 1.38,
          forwardDist: 0.26,
          scale: 0.25,
        });
      }
    }

    if (limo && limo.driverGroup.visible) {
      limo.driverGroup.position.y = Math.sin(elapsed * 1.4) * 0.025;
      const nod = Math.sin(elapsed * 1.2);
      limo.bubbleText = nod > 0.35 ? 'Zzz' : '';
      limo.headWorldPos.set(limo.driverGroup.position.x, 1.95, limo.driverGroup.position.z);
      if (manpu && !limo.cupDropped) {
        manpu.keepSnotBubble('driver_snot', limo.driverGroup.position, limo.driverGroup, {
          offsetY: 1.38,
          forwardDist: 0.26,
          scale: 0.25,
        });
      }
    }
  }

  function updateFinaleLimo(finaleElapsed, dt, particles, audio, camera = null) {
    if (!limo) return;
    // Beats 1-3 (0..4.1s): Chauffeur casually dozing beside door
    if (finaleElapsed < 4.1) {
      limo.bubbleText = Math.sin(finaleElapsed * 2.5) > 0 ? 'Zzz' : '';
      limo.headWorldPos.set(limo.driverGroup.position.x, 1.95, limo.driverGroup.position.z);
      if (manpu) {
        manpu.keepSnotBubble('driver_snot', limo.driverGroup.position, limo.driverGroup, {
          offsetY: 1.38,
          forwardDist: 0.26,
          scale: 0.25,
        });
      }
      return;
    }

    // Beat 4 (4.1..6.1s): Chauffeur panics, drops coffee, scrambles into cab & sputters engine!
    if (finaleElapsed < 6.1) {
      if (!limo.cupDropped) {
        limo.cupDropped = true;
        limo.cupVelY = 2.4;
        limo.bubbleText = '!';
        if (manpu) manpu.popSnot('driver_snot');
        particles.spawnImpactSparks(limo.driverGroup.position, 0xfacc15);
      }

      if (limo.cupMesh.visible) {
        limo.cupVelY -= 12 * dt;
        limo.cupPosY = Math.max(0.08, limo.cupPosY + limo.cupVelY * dt);
        limo.cupMesh.position.y = limo.cupPosY;
        limo.cupMesh.rotation.z += 6 * dt;
      }

      if (finaleElapsed < 4.9) {
        const tHop = (finaleElapsed - 4.1) / 0.8;
        limo.driverGroup.position.x = THREE.MathUtils.lerp(limo.driverSpawnX, limo.spawnX - 0.5, tHop);
        limo.driverGroup.position.y = Math.sin(tHop * Math.PI) * 0.75;
        limo.headWorldPos.set(
          limo.driverGroup.position.x,
          1.95 + limo.driverGroup.position.y,
          limo.driverGroup.position.z
        );
      } else {
        limo.driverGroup.visible = false;
        limo.bubbleText = '';
        if (!limo.sputterPlayed) {
          limo.sputterPlayed = true;
          audio.playLimoSputter();
          if (camera?.triggerVibration) {
            camera.triggerVibration({ intensity: 0.16, duration: 0.55, hapticMs: 30 });
          }
        }
        // Rattle / bounce limo chassis while cranking ignition
        limo.limoPivot.position.x = Math.sin(finaleElapsed * 68) * 0.04;
        limo.limoPivot.position.y = Math.abs(Math.sin(finaleElapsed * 36)) * 0.08;
        limo.limoPivot.rotation.z = Math.sin(finaleElapsed * 42) * 0.025;
        limo.rearDoorPivot.rotation.y = -0.85; // Door pulled open awaiting Mayor!
        limo.smokeAccum += dt;
        if (limo.smokeAccum >= 0.14) {
          limo.smokeAccum = 0;
          particles.spawnExhaustSmoke(
            {
              x: limo.root.position.x + 0.65,
              y: 0.15,
              z: limo.root.position.z - 3.3,
            },
            2
          );
        }
      }
      return;
    }

    // Beat 5 (6.1..7.6s): Door slams, headlights flare, exhaust puffs & tire-screech getaway south!
    limo.bubbleText = '';
    limo.driverGroup.visible = false;
    limo.limoPivot.position.set(0, 0, 0);
    limo.limoPivot.rotation.z = 0;
    limo.rearDoorPivot.rotation.y += (0 - limo.rearDoorPivot.rotation.y) * Math.min(1, dt * 16);
    limo.headMat.emissiveIntensity = 1.9;

    if (!limo.screechPlayed) {
      limo.screechPlayed = true;
      audio.playTireScreechZoom();
      if (camera?.triggerVibration) {
        camera.triggerVibration({ intensity: 0.22, duration: 0.36, hapticMs: 35 });
      }
      particles.spawnExhaustSmoke(
        {
          x: limo.root.position.x + 0.65,
          y: 0.2,
          z: limo.root.position.z - 3.35,
        },
        4
      );
    }

    limo.speedZ = Math.min(28.0, limo.speedZ + 26.0 * dt);
    limo.root.position.z += limo.speedZ * dt;
    for (let w = 0; w < limo.wheels.length; w++) {
      limo.wheels[w].rotation.x += limo.speedZ * dt * 2.4;
    }
    limo.smokeAccum += dt;
    if (limo.smokeAccum >= 0.08 && limo.root.position.z < 28) {
      limo.smokeAccum = 0;
      particles.spawnExhaustSmoke(
        {
          x: limo.root.position.x + 0.65,
          y: 0.2,
          z: limo.root.position.z - 3.35,
        },
        2
      );
    }
  }

  function getLimoDriverBubble() {
    if (limo && limo.bubbleText) return limo;
    if (baggageTug && baggageTug.bubbleText) return baggageTug;
    return null;
  }

  function getLimoPosition() {
    return limo ? limo.root.position : baggageTug ? baggageTug.root.position : null;
  }

  function flipDepartureBoard(audio) {
    if (departureBoard && !departureBoard.flipped) {
      departureBoard.flipped = true;
      departureBoard.draw(true);
      if (audio && audio.playSplitFlapClack) audio.playSplitFlapClack();
    }
  }

  function updateFinaleTug(finaleElapsed, dt, particles, audio, camera = null) {
    if (!baggageTug) return;
    // Beats 1-3 (0..4.2s): Baggage Handler dozing beside the Tug Cart
    if (finaleElapsed < 4.2) {
      baggageTug.bubbleText = Math.sin(finaleElapsed * 2.5) > 0 ? 'Zzz' : '';
      baggageTug.headWorldPos.set(
        baggageTug.handlerGroup.position.x,
        1.95,
        baggageTug.handlerGroup.position.z
      );
      if (manpu) {
        manpu.keepSnotBubble('handler_snot', baggageTug.handlerGroup.position, baggageTug.handlerGroup, {
          offsetY: 1.38,
          forwardDist: 0.26,
          scale: 0.25,
        });
      }
      return;
    }

    // Beat 4 (4.2..6.2s): Handler wakes startled, snot pops + spirals, gear-grind rattle!
    if (finaleElapsed < 6.2) {
      if (!baggageTug.handlerWoken) {
        baggageTug.handlerWoken = true;
        if (manpu) {
          manpu.popSnot('handler_snot');
          manpu.spawnSpirals(
            { position: baggageTug.handlerGroup.position },
            { ownerId: 'handler', offsetY: 1.92, duration: 1.6 }
          );
        }
        particles.spawnImpactSparks(baggageTug.handlerGroup.position, 0xfacc15);
      }
      baggageTug.bubbleText =
        finaleElapsed < 5.2 ? 'WRONG GEAR!! REVERSE!!' : 'NO, FORWARD!! HOLD ON!!';
      baggageTug.handlerGroup.position.y = Math.abs(Math.sin(finaleElapsed * 18)) * 0.22;
      baggageTug.headWorldPos.set(
        baggageTug.handlerGroup.position.x,
        1.95 + baggageTug.handlerGroup.position.y,
        baggageTug.handlerGroup.position.z
      );
      if (!baggageTug.sputterPlayed) {
        baggageTug.sputterPlayed = true;
        audio.playLimoSputter();
        if (camera?.triggerVibration) {
          camera.triggerVibration({ intensity: 0.16, duration: 0.55, hapticMs: 30 });
        }
      }
      baggageTug.tugPivot.position.x = Math.sin(finaleElapsed * 68) * 0.04;
      baggageTug.tugPivot.position.y = Math.abs(Math.sin(finaleElapsed * 38)) * 0.08;
      baggageTug.tugPivot.rotation.z = Math.sin(finaleElapsed * 44) * 0.03;
      baggageTug.smokeAccum += dt;
      if (baggageTug.smokeAccum >= 0.14) {
        baggageTug.smokeAccum = 0;
        particles.spawnExhaustSmoke(
          {
            x: baggageTug.root.position.x + 0.55,
            y: 0.25,
            z: baggageTug.root.position.z - 0.85,
          },
          2
        );
      }
      return;
    }

    // Beat 5 (6.2..8.2s): Tire-screech runaway south + bouncing suitcases + Departure Board Flip!
    baggageTug.bubbleText = '';
    baggageTug.tugPivot.position.set(0, 0, 0);
    baggageTug.tugPivot.rotation.z = 0;
    baggageTug.headMat.emissiveIntensity = 1.9;
    flipDepartureBoard(audio);

    if (!baggageTug.screechPlayed) {
      baggageTug.screechPlayed = true;
      audio.playTireScreechZoom();
      if (camera?.triggerVibration) {
        camera.triggerVibration({ intensity: 0.22, duration: 0.36, hapticMs: 35 });
      }
    }

    if (!baggageTug.bagsDropped) {
      baggageTug.bagsDropped = true;
      for (let i = 0; i < baggageTug.looseSuitcases.length; i++) {
        const sc = baggageTug.looseSuitcases[i];
        sc.detached = true;
        // Detach into propsRoot world space so suitcases bounce cleanly on tarmac
        const worldP = new THREE.Vector3();
        sc.mesh.getWorldPosition(worldP);
        propsRoot.add(sc.mesh);
        sc.mesh.position.copy(worldP);
        sc.vel.set((i % 2 === 0 ? -1.8 : 1.8) + (Math.random() - 0.5), 4.2 + i * 0.6, -2.5 - i * 0.8);
        sc.spin.set(4 + i, 5, 3 + i);
      }
    }

    for (let i = 0; i < baggageTug.looseSuitcases.length; i++) {
      const sc = baggageTug.looseSuitcases[i];
      if (!sc.detached) continue;
      sc.vel.y -= 15 * dt;
      sc.mesh.position.addScaledVector(sc.vel, dt);
      sc.mesh.rotation.x += sc.spin.x * dt;
      sc.mesh.rotation.y += sc.spin.y * dt;
      if (sc.mesh.position.y < 0.22) {
        sc.mesh.position.y = 0.22;
        sc.vel.y = Math.abs(sc.vel.y) * 0.48;
        sc.vel.x *= 0.82;
        sc.vel.z *= 0.82;
      }
    }

    baggageTug.speedZ = Math.min(26.0, baggageTug.speedZ + 25.0 * dt);
    baggageTug.root.position.z += baggageTug.speedZ * dt;
    for (let w = 0; w < baggageTug.wheels.length; w++) {
      baggageTug.wheels[w].rotation.x += baggageTug.speedZ * dt * 2.5;
    }
    baggageTug.smokeAccum += dt;
    if (baggageTug.smokeAccum >= 0.09 && baggageTug.root.position.z < 30) {
      baggageTug.smokeAccum = 0;
      particles.spawnExhaustSmoke(
        {
          x: baggageTug.root.position.x + 0.55,
          y: 0.25,
          z: baggageTug.root.position.z - 0.85,
        },
        2
      );
    }
  }

  function reset() {
    if (departureBoard) {
      departureBoard.flipped = false;
      departureBoard.draw(false);
    }
    if (baggageTug) {
      baggageTug.root.position.set(baggageTug.spawnX, 0, baggageTug.spawnZ);
      baggageTug.tugPivot.position.set(0, 0, 0);
      baggageTug.tugPivot.rotation.set(0, 0, 0);
      baggageTug.headMat.emissiveIntensity = 0.65;
      baggageTug.handlerGroup.visible = true;
      baggageTug.handlerGroup.position.set(baggageTug.handlerSpawnX, 0, baggageTug.handlerSpawnZ);
      baggageTug.handlerWoken = false;
      baggageTug.sputterPlayed = false;
      baggageTug.screechPlayed = false;
      baggageTug.bagsDropped = false;
      baggageTug.smokeAccum = 0;
      baggageTug.speedZ = 0;
      baggageTug.bubbleText = 'Zzz';
      baggageTug.headWorldPos.set(baggageTug.handlerSpawnX, 1.95, baggageTug.handlerSpawnZ);
      for (const w of baggageTug.wheels) w.rotation.set(0, 0, 0);
      for (const sc of baggageTug.looseSuitcases) {
        sc.detached = false;
        baggageTug.tugPivot.add(sc.mesh);
        sc.mesh.position.copy(sc.homePos);
        sc.mesh.rotation.set(0, 0, 0);
      }
    }
    if (limo) {
      limo.root.position.set(limo.spawnX, 0, limo.spawnZ);
      limo.limoPivot.position.set(0, 0, 0);
      limo.limoPivot.rotation.set(0, 0, 0);
      limo.rearDoorPivot.rotation.set(0, 0, 0);
      limo.headMat.emissiveIntensity = 0.65;
      limo.driverGroup.visible = true;
      limo.driverGroup.position.set(limo.driverSpawnX, 0, limo.driverSpawnZ);
      limo.cupMesh.visible = true;
      limo.cupMesh.position.set(0.28, 0.92, 0.22);
      limo.cupMesh.rotation.set(0, 0, 0);
      limo.cupPosY = 0.92;
      limo.cupVelY = 0;
      limo.cupDropped = false;
      limo.sputterPlayed = false;
      limo.screechPlayed = false;
      limo.smokeAccum = 0;
      limo.speedZ = 0;
      limo.bubbleText = 'Zzz';
      limo.headWorldPos.set(limo.driverSpawnX, 1.95, limo.driverSpawnZ);
      for (const w of limo.wheels) w.rotation.set(0, 0, 0);
    }
    for (let i = 0; i < buildings.length; i++) {
      buildings[i].cutawayGroup.visible = true;
    }
    for (let i = 0; i < interactables.length; i++) {
      const prop = interactables[i];
      prop.squashTimer = 0;
      prop.cooldown = 0;
      prop.herdedScored = false;
      prop.bodyPivot.scale.set(1, 1, 1);
      if (prop.type === 'trashcan') {
        prop.tipped = false;
        prop.tipProgress = 0;
        prop.stinkTimer = 0;
        prop.stinkEmitAccum = 0;
        prop.bodyPivot.rotation.set(0, 0, 0);
        prop.bodyPivot.position.set(0, 0, 0);
        prop.lidPivot.position.set(0, 1.06, 0);
        prop.lidPivot.rotation.set(0, 0, 0);
      } else if (prop.type === 'scooter' || prop.type === 'pressvan') {
        prop.staggerTimers.length = 0;
      } else if (prop.type === 'cafecups' || prop.type === 'banquet' || prop.type === 'perfume' || prop.type === 'luggagecart') {
        prop.scattered = false;
        prop.bodyPivot.rotation.set(0, 0, 0);
      } else if (prop.type === 'carouselswitch' && prop.carouselRef) {
        prop.carouselRef.turboTimer = 0;
      } else if (prop.type === 'cake') {
        prop.tipped = false;
        prop.tipProgress = 0;
        prop.topTierPivot.rotation.set(0, 0, 0);
        prop.topTierPivot.position.x = 0;
      }
      prop.highlightRing.visible = false;
    }
  }

  function getNavObstacles() {
    return obstacles;
  }

  function dispose() {
    scene.remove(propsRoot);
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    propsRoot.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          materials.add(m);
          if (m.map) textures.add(m.map);
        }
      }
    });
    for (const t of textures) t.dispose();
    for (const m of materials) m.dispose();
    for (const g of geometries) g.dispose();
  }

  return {
    perches,
    obstacles,
    navGrid,
    getNavObstacles,
    interactables,
    buildings,
    cafeChairs,
    benchSeats,
    fountainTopPos,
    isPointInInterior,
    getNearestInteractable,
    peckProp,
    triggerMicBroadcast,
    triggerNearbyFlapInteractions,
    getActiveStinkHazards,
    update,
    updateFinaleLimo,
    updateFinaleTug,
    flipDepartureBoard,
    getLimoDriverBubble,
    getLimoPosition,
    reset,
    dispose,
  };
}
