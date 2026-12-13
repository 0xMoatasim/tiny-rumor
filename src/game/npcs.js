import * as THREE from 'three';
import { createCartoonEyesRig, updateCartoonEyesRig } from './scene.js';
import { separateAgents } from './navgrid.js';
import { awardCitizenInfected, awardChaosBonus } from './state.js';

export const NPC_STATE = {
  STROLL: 'STROLL',
  CURIOUS: 'CURIOUS',
  ANNOYED: 'ANNOYED',
  TIER_1: 'TIER_1',
  TIER_2: 'TIER_2',
  TIER_3: 'TIER_3',
  TIER_4: 'TIER_4',
};

export const PERSONALITIES = ['SHY', 'GRUMPY', 'CHATTY', 'DRAMATIC', 'CURIOUS', 'NORMAL'];
export const ROUTINES = ['READ_BOOK', 'WATCH_PHONE', 'TALK_PHONE', 'PLAZA_STROLL'];

const SKIN_PALETTE = [0xfde68a, 0xfdba74, 0xe09f67, 0xb87b44, 0xfecdd3];

// Module-level shared BufferGeometries & cached palette Materials for rock-solid 60 FPS with 50+ NPCs
const GEO = {
  leg: new THREE.BoxGeometry(0.16, 0.54, 0.18),
  torso: new THREE.CylinderGeometry(0.24, 0.27, 0.66, 10),
  vest: new THREE.CylinderGeometry(0.255, 0.282, 0.5, 10),
  gown: new THREE.CylinderGeometry(0.26, 0.44, 0.72, 12),
  sash: new THREE.BoxGeometry(0.12, 0.66, 0.56),
  bowtie: new THREE.BoxGeometry(0.18, 0.08, 0.08),
  lanyard: new THREE.BoxGeometry(0.12, 0.16, 0.06),
  arm: new THREE.BoxGeometry(0.13, 0.5, 0.14),
  head: new THREE.SphereGeometry(0.25, 12, 10),
  mouthPlane: new THREE.PlaneGeometry(0.34, 0.3),
  hairCap: new THREE.SphereGeometry(0.265, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.54),
  bun: new THREE.SphereGeometry(0.11, 8, 8),
  veil: new THREE.BoxGeometry(0.56, 0.78, 0.06),
  goldBrim: new THREE.CylinderGeometry(0.4, 0.4, 0.06, 14),
  goldCrown: new THREE.CylinderGeometry(0.23, 0.26, 0.28, 14),
  sunBrim: new THREE.CylinderGeometry(0.38, 0.4, 0.04, 12),
  sunTop: new THREE.CylinderGeometry(0.18, 0.23, 0.16, 12),
  sunRibbon: new THREE.CylinderGeometry(0.235, 0.235, 0.04, 12),
  capDome: new THREE.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
  capVisor: new THREE.BoxGeometry(0.26, 0.04, 0.22),
  topHatBrim: new THREE.CylinderGeometry(0.35, 0.35, 0.05, 12),
  topHatTop: new THREE.CylinderGeometry(0.21, 0.22, 0.32, 12),
  fascinator: new THREE.CylinderGeometry(0.17, 0.15, 0.11, 10),
  bookPage: new THREE.BoxGeometry(0.16, 0.21, 0.025),
  bookSpine: new THREE.BoxGeometry(0.04, 0.22, 0.04),
  phoneBody: new THREE.BoxGeometry(0.1, 0.17, 0.024),
  phoneScreen: new THREE.PlaneGeometry(0.08, 0.14),
  micStick: new THREE.CylinderGeometry(0.025, 0.025, 0.28, 6),
  micBall: new THREE.SphereGeometry(0.065, 8, 8),
  vipStar: new THREE.OctahedronGeometry(0.11, 0),
  sweatCone: new THREE.ConeGeometry(0.09, 0.22, 10),
  sweatBulb: new THREE.SphereGeometry(0.09, 10, 10),
  sweatHi: new THREE.SphereGeometry(0.032, 6, 6),
  sweatConeOut: new THREE.ConeGeometry(0.105, 0.24, 10),
  sweatBulbOut: new THREE.SphereGeometry(0.105, 10, 10),
  neckPillow: new THREE.TorusGeometry(0.18, 0.062, 8, 14, Math.PI * 1.45),
  backpack: new THREE.BoxGeometry(0.38, 0.46, 0.2),
  hpBand: new THREE.TorusGeometry(0.265, 0.032, 8, 16, Math.PI),
  hpCup: new THREE.CylinderGeometry(0.088, 0.088, 0.07, 10),
  selfieStick: new THREE.CylinderGeometry(0.018, 0.022, 0.72, 6),
  pilotCapTop: new THREE.CylinderGeometry(0.28, 0.24, 0.14, 12),
  pilotVisor: new THREE.BoxGeometry(0.28, 0.04, 0.2),
  pilotShades: new THREE.BoxGeometry(0.32, 0.075, 0.05),
  pilotCup: new THREE.CylinderGeometry(0.06, 0.045, 0.13, 8),
  ring: new THREE.RingGeometry(0.46, 0.66, 20),
};
GEO.ring.rotateX(-Math.PI / 2);

const MAT_CACHE = new Map();
function getSharedMat(colorHex, roughness = 0.78) {
  const key = `${colorHex}_${roughness}`;
  let mat = MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness });
    MAT_CACHE.set(key, mat);
  }
  return mat;
}

function createNoteSpriteTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 48px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText('♪', 32, 34);
  ctx.fillStyle = '#ef4444';
  ctx.fillText('♪', 32, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
let SHARED_HP_NOTE_TEX = null;

function createMouthTexture(mode) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  // Subtle cheek blush (soft pink for shy, red for annoyed, rosy otherwise)
  ctx.fillStyle =
    mode === 'annoyed'
      ? 'rgba(239, 68, 68, 0.58)'
      : mode === 'shy'
        ? 'rgba(244, 114, 182, 0.68)'
        : 'rgba(244, 114, 182, 0.36)';
  ctx.beginPath();
  ctx.arc(28, 76, 12, 0, Math.PI * 2);
  ctx.arc(100, 76, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1b1726';
  ctx.fillStyle = '#1b1726';
  ctx.lineCap = 'round';

  if (mode === 'calm' || mode === 'shy') {
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 78, 14, 0.25, Math.PI - 0.25);
    ctx.stroke();
  } else if (mode === 'curious') {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(64, 88, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.stroke();
  } else if (mode === 'annoyed') {
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(46, 92);
    ctx.quadraticCurveTo(64, 80, 82, 92);
    ctx.stroke();
  } else if (mode === 'gossip') {
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(64, 78, 17, 0.15, Math.PI - 0.15);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(64, 91, 16, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(64, 99, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNpcMesh(index, isChatterbox, mouthTextures, wardrobe, routine, role = 'stroll', levelId = 1) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const tops = wardrobe?.tops || [0x60a5fa, 0xf472b6, 0x34d399, 0xfbbf24];
  const bottoms = wardrobe?.bottoms || [0x1e293b, 0x334155, 0x475569];
  const accessories = wardrobe?.accessories || ['sunhat', 'cap', 'vest', 'none'];
  const accessory = isChatterbox ? 'goldhat' : accessories[index % accessories.length];

  let shirtColor = isChatterbox ? 0xf59e0b : tops[index % tops.length];
  let pantsColor = bottoms[index % bottoms.length];
  if (role === 'bride') {
    shirtColor = 0xffffff;
    pantsColor = 0xffffff;
  } else if (role === 'groom') {
    shirtColor = 0x0f172a;
    pantsColor = 0x0f172a;
  } else if (role === 'mayor') {
    shirtColor = 0x1e293b;
    pantsColor = 0x0f172a;
  } else if (role === 'pilot') {
    shirtColor = 0x0f172a;
    pantsColor = 0x0f172a;
  } else if (isChatterbox && levelId === 3) {
    shirtColor = index === 3 ? 0xf43f5e : 0x0369a1;
    pantsColor = 0x0f172a;
  }

  const skinColor = SKIN_PALETTE[index % SKIN_PALETTE.length];
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 });
  const pantsMat = getSharedMat(pantsColor, 0.8);
  const skinMat = getSharedMat(skinColor, 0.7);
  const hairColors = [0x292524, 0x78350f, 0xd97706, 0x4b5563];
  const hairColorHex = role === 'mayor' ? 0xe2e8f0 : hairColors[index % hairColors.length];
  const hairMat = getSharedMat(hairColorHex, 0.85);

  const legLeftPivot = new THREE.Group();
  legLeftPivot.position.set(-0.12, 0.54, 0);
  const legLeft = new THREE.Mesh(GEO.leg, pantsMat);
  legLeft.position.y = -0.27;
  legLeftPivot.add(legLeft);
  bodyPivot.add(legLeftPivot);

  const legRightPivot = new THREE.Group();
  legRightPivot.position.set(0.12, 0.54, 0);
  const legRight = new THREE.Mesh(GEO.leg, pantsMat);
  legRight.position.y = -0.27;
  legRightPivot.add(legRight);
  bodyPivot.add(legRightPivot);

  const torso = new THREE.Mesh(GEO.torso, shirtMat);
  torso.position.y = 0.87;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  if (role === 'bride') {
    const gown = new THREE.Mesh(GEO.gown, shirtMat);
    gown.position.y = 0.44;
    gown.castShadow = true;
    bodyPivot.add(gown);
  } else if (role === 'mayor') {
    const sash = new THREE.Mesh(GEO.sash, getSharedMat(0xdc2626, 0.6));
    sash.position.y = 0.87;
    sash.rotation.z = 0.42;
    bodyPivot.add(sash);
  } else if (role === 'pilot') {
    const sash = new THREE.Mesh(GEO.bowtie, getSharedMat(0xfacc15, 0.35));
    sash.position.set(0, 1.15, 0.24);
    bodyPivot.add(sash);
  } else if (isChatterbox && levelId === 3 && index < 3) {
    // Crisp teal flight attendant scarf
    const scarf = new THREE.Mesh(GEO.bowtie, getSharedMat(0x2dd4bf, 0.5));
    scarf.position.set(0, 1.15, 0.24);
    bodyPivot.add(scarf);
  } else if (accessory === 'neckpillow') {
    const pillow = new THREE.Mesh(GEO.neckPillow, getSharedMat(0xf472b6, 0.72));
    pillow.rotation.x = Math.PI * 0.5;
    pillow.rotation.z = -Math.PI * 0.72;
    pillow.position.set(0, 1.2, 0.02);
    bodyPivot.add(pillow);
  } else if (accessory === 'backpack') {
    const pack = new THREE.Mesh(GEO.backpack, getSharedMat(0x0284c7, 0.75));
    pack.position.set(0, 0.9, -0.28);
    pack.castShadow = true;
    bodyPivot.add(pack);
  } else if (accessory === 'vest') {
    const vest = new THREE.Mesh(GEO.vest, getSharedMat(0x92400e, 0.8));
    vest.position.y = 0.91;
    bodyPivot.add(vest);
  } else if (accessory === 'bowtie' || role === 'groom') {
    const bowtie = new THREE.Mesh(GEO.bowtie, getSharedMat(role === 'groom' ? 0xef4444 : 0xec4899, 0.55));
    bowtie.position.set(0, 1.14, 0.25);
    bodyPivot.add(bowtie);
  } else if (accessory === 'lanyard') {
    const badge = new THREE.Mesh(GEO.lanyard, getSharedMat(0x38bdf8, 0.45));
    badge.position.set(0.08, 0.96, 0.26);
    bodyPivot.add(badge);
  }

  const armLeftPivot = new THREE.Group();
  armLeftPivot.position.set(-0.31, 1.12, 0);
  const armLeft = new THREE.Mesh(GEO.arm, shirtMat);
  armLeft.position.y = -0.21;
  armLeftPivot.add(armLeft);
  bodyPivot.add(armLeftPivot);

  const armRightPivot = new THREE.Group();
  armRightPivot.position.set(0.31, 1.12, 0);
  const armRight = new THREE.Mesh(GEO.arm, shirtMat);
  armRight.position.y = -0.21;
  armRightPivot.add(armRight);
  bodyPivot.add(armRightPivot);

  // Daily-life handheld props (Book / Phone / Press Mic / Vlogger Selfie Stick / Pilot Cup)
  let bookProp = null;
  let phoneProp = null;
  let pilotCupProp = null;

  if (role === 'pilot') {
    pilotCupProp = new THREE.Mesh(GEO.pilotCup, getSharedMat(0xffffff, 0.35));
    pilotCupProp.position.set(0, -0.42, 0.12);
    armRightPivot.add(pilotCupProp);
  } else if (isChatterbox && levelId === 3 && index === 3) {
    // Travel Vlogger VIP selfie stick + glowing phone
    const vlogGrp = new THREE.Group();
    vlogGrp.position.set(0, -0.35, 0.2);
    vlogGrp.rotation.x = 0.75;
    const stick = new THREE.Mesh(GEO.selfieStick, getSharedMat(0x1e293b, 0.4));
    stick.position.y = 0.25;
    const ph = new THREE.Mesh(GEO.phoneBody, getSharedMat(0x38bdf8, 0.25));
    ph.position.y = 0.62;
    vlogGrp.add(stick, ph);
    armRightPivot.add(vlogGrp);
  } else if (isChatterbox && levelId === 2) {
    const micGrp = new THREE.Group();
    micGrp.position.set(0, -0.34, 0.14);
    micGrp.rotation.x = 0.5;
    const stick = new THREE.Mesh(GEO.micStick, getSharedMat(0x1e293b, 0.4));
    const ball = new THREE.Mesh(GEO.micBall, getSharedMat(0xfacc15, 0.35));
    ball.position.y = 0.16;
    micGrp.add(stick, ball);
    armRightPivot.add(micGrp);
  } else if (routine === 'READ_BOOK') {
    bookProp = new THREE.Group();
    bookProp.position.set(-0.14, -0.34, 0.22);
    bookProp.rotation.set(-0.55, 0.12, 0);
    const coverMat = getSharedMat(0x2563eb, 0.7);
    const pageMat = getSharedMat(0xfffbeb, 0.9);
    const leftP = new THREE.Mesh(GEO.bookPage, pageMat);
    leftP.position.x = -0.07;
    leftP.rotation.y = 0.35;
    const rightP = new THREE.Mesh(GEO.bookPage, pageMat);
    rightP.position.x = 0.07;
    rightP.rotation.y = -0.35;
    const spine = new THREE.Mesh(GEO.bookSpine, coverMat);
    bookProp.add(leftP, rightP, spine);
    armRightPivot.add(bookProp);
  } else if (routine === 'WATCH_PHONE' || routine === 'TALK_PHONE') {
    phoneProp = new THREE.Group();
    phoneProp.position.set(0, -0.4, 0.1);
    const bodyM = new THREE.Mesh(GEO.phoneBody, getSharedMat(0x1e293b, 0.35));
    const screenM = new THREE.Mesh(GEO.phoneScreen, getSharedMat(0x7dd3fc, 0.2));
    screenM.position.z = 0.014;
    phoneProp.add(bodyM, screenM);
    armRightPivot.add(phoneProp);
  }

  // Head + Mouth/Cheek Texture + Real 3D Dynamic Eyes
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.22, 0);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(GEO.head, skinMat);
  head.position.y = 0.23;
  head.castShadow = true;
  headPivot.add(head);

  const mouthMat = new THREE.MeshBasicMaterial({
    map: mouthTextures.calm,
    transparent: true,
    depthWrite: false,
  });
  const mouthPlane = new THREE.Mesh(GEO.mouthPlane, mouthMat);
  mouthPlane.position.set(0, 0.21, 0.246);
  headPivot.add(mouthPlane);

  const eyeRig = createCartoonEyesRig({
    eyeRadius: 0.048,
    spacing: 0.088,
    eyeY: 0.275,
    eyeZ: 0.226,
    splayYaw: 0.14,
    hasBrows: true,
    browColor: hairColorHex,
  });
  headPivot.add(eyeRig.group);

  // Wardrobe Head Accessories
  let vipStar = null;
  let sweatGroup = null;
  let headphonesGroup = null;
  let hpNoteSprite = null;
  if (isChatterbox) {
    const hatColor = levelId === 3 && index < 3 ? 0x0369a1 : 0xfacc15;
    const goldMat = getSharedMat(hatColor, 0.28);
    const brim = new THREE.Mesh(GEO.goldBrim, goldMat);
    brim.position.y = 0.42;
    const crown = new THREE.Mesh(GEO.goldCrown, goldMat);
    crown.position.y = 0.56;
    vipStar = new THREE.Mesh(
      GEO.vipStar,
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    vipStar.position.y = 0.88;
    headPivot.add(brim, crown, vipStar);
  } else if (role === 'pilot') {
    const hair = new THREE.Mesh(GEO.hairCap, hairMat);
    hair.position.y = 0.26;
    hair.rotation.x = -0.22;
    const cap = new THREE.Mesh(GEO.pilotCapTop, getSharedMat(0x0f172a, 0.45));
    cap.position.y = 0.48;
    const visor = new THREE.Mesh(GEO.pilotVisor, getSharedMat(0x020617, 0.35));
    visor.position.set(0, 0.41, 0.21);
    const goldBadge = new THREE.Mesh(GEO.vipStar, getSharedMat(0xfacc15, 0.25));
    goldBadge.scale.setScalar(0.55);
    goldBadge.position.set(0, 0.5, 0.27);
    const aviators = new THREE.Mesh(GEO.pilotShades, getSharedMat(0x020617, 0.15));
    aviators.position.set(0, 0.275, 0.245);
    headPivot.add(hair, cap, visor, goldBadge, aviators);
  } else if (role === 'headphone') {
    const hair = new THREE.Mesh(GEO.hairCap, hairMat);
    hair.position.y = 0.26;
    hair.rotation.x = -0.22;
    headPivot.add(hair);

    headphonesGroup = new THREE.Group();
    const hpMat = getSharedMat(0xef4444, 0.32);
    const band = new THREE.Mesh(GEO.hpBand, hpMat);
    band.position.y = 0.28;
    headphonesGroup.add(band);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(GEO.hpCup, hpMat);
      cup.rotation.z = Math.PI * 0.5;
      cup.position.set(side * 0.27, 0.24, 0);
      headphonesGroup.add(cup);
    }
    headPivot.add(headphonesGroup);

    if (!SHARED_HP_NOTE_TEX) SHARED_HP_NOTE_TEX = createNoteSpriteTex();
    hpNoteSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: SHARED_HP_NOTE_TEX, transparent: true, depthWrite: false })
    );
    hpNoteSprite.scale.setScalar(0.32);
    hpNoteSprite.position.set(0.24, 0.68, 0);
    headPivot.add(hpNoteSprite);
  } else if (role === 'bride') {
    const hair = new THREE.Mesh(GEO.hairCap, hairMat);
    hair.position.y = 0.26;
    hair.rotation.x = -0.22;
    const veil = new THREE.Mesh(GEO.veil, getSharedMat(0xf8fafc, 0.7));
    veil.position.set(0, 0.12, -0.26);
    veil.rotation.x = 0.18;
    const tiara = new THREE.Mesh(GEO.fascinator, getSharedMat(0xfde047, 0.35));
    tiara.position.y = 0.47;
    vipStar = new THREE.Mesh(
      GEO.vipStar,
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    vipStar.position.y = 0.74;
    headPivot.add(hair, veil, tiara, vipStar);
  } else if (accessory === 'tophat' || role === 'groom') {
    const hatMat = getSharedMat(0x0f172a, 0.6);
    const brim = new THREE.Mesh(GEO.topHatBrim, hatMat);
    brim.position.y = 0.42;
    const top = new THREE.Mesh(GEO.topHatTop, hatMat);
    top.position.y = 0.58;
    if (role === 'groom') {
      vipStar = new THREE.Mesh(
        GEO.vipStar,
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      vipStar.position.y = 0.88;
      headPivot.add(vipStar);
    }
    headPivot.add(brim, top);
  } else if (accessory === 'fascinator') {
    const hair = new THREE.Mesh(GEO.hairCap, hairMat);
    hair.position.y = 0.26;
    hair.rotation.x = -0.22;
    const hat = new THREE.Mesh(GEO.fascinator, getSharedMat(0xf472b6, 0.6));
    hat.position.set(0.14, 0.46, 0.04);
    hat.rotation.z = -0.32;
    headPivot.add(hair, hat);
  } else if (accessory === 'sunhat') {
    const hatMat = getSharedMat(0xfde68a, 0.78);
    const brim = new THREE.Mesh(GEO.sunBrim, hatMat);
    brim.position.y = 0.41;
    const top = new THREE.Mesh(GEO.sunTop, hatMat);
    top.position.y = 0.49;
    const ribbon = new THREE.Mesh(GEO.sunRibbon, getSharedMat(0xf472b6, 0.6));
    ribbon.position.y = 0.44;
    headPivot.add(brim, top, ribbon);
  } else if (accessory === 'cap') {
    const capMat = getSharedMat(0x3b82f6, 0.7);
    const dome = new THREE.Mesh(GEO.capDome, capMat);
    dome.position.y = 0.26;
    const visor = new THREE.Mesh(GEO.capVisor, capMat);
    visor.position.set(0, 0.35, 0.24);
    headPivot.add(dome, visor);
  } else {
    const hair = new THREE.Mesh(GEO.hairCap, hairMat);
    hair.position.y = 0.26;
    hair.rotation.x = -0.22;
    headPivot.add(hair);
    if (index % 3 === 0) {
      const bun = new THREE.Mesh(GEO.bun, hairMat);
      bun.position.set(0, 0.46, -0.16);
      headPivot.add(bun);
    }
  }

  // Oversized glossy 3D anime sweatdrop attached to Mayor's or Pilot's temple (hidden by default)
  if (role === 'mayor' || role === 'pilot') {
    sweatGroup = new THREE.Group();
    sweatGroup.position.set(0.26, 0.39, 0.1);
    sweatGroup.rotation.z = -0.22;
    const dropMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const outMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const coneOut = new THREE.Mesh(GEO.sweatConeOut, outMat);
    coneOut.position.set(0, 0.09, -0.012);
    const bulbOut = new THREE.Mesh(GEO.sweatBulbOut, outMat);
    bulbOut.position.set(0, -0.015, -0.012);

    const cone = new THREE.Mesh(GEO.sweatCone, dropMat);
    cone.position.y = 0.09;
    const bulb = new THREE.Mesh(GEO.sweatBulb, dropMat);
    bulb.position.y = -0.015;
    const hi1 = new THREE.Mesh(GEO.sweatHi, hiMat);
    hi1.position.set(-0.032, 0.01, 0.078);
    const hi2 = new THREE.Mesh(GEO.sweatHi, hiMat);
    hi2.scale.setScalar(0.65);
    hi2.position.set(-0.02, -0.04, 0.082);

    sweatGroup.add(coneOut, bulbOut, cone, bulb, hi1, hi2);
    sweatGroup.visible = false;
    headPivot.add(sweatGroup);
  }

  // Minimal translucent glowing color-coded emotion ring at feet (hidden when calm)
  const statusRing = new THREE.Mesh(
    GEO.ring,
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  statusRing.position.y = 0.04;
  statusRing.visible = false;
  root.add(statusRing);

  return {
    root,
    bodyPivot,
    headPivot,
    armLeftPivot,
    armRightPivot,
    legLeftPivot,
    legRightPivot,
    torso,
    shirtMat,
    mouthMat,
    eyeRig,
    statusRing,
    bookProp,
    phoneProp,
    vipStar,
    sweatGroup,
    headphonesGroup,
    hpNoteSprite,
    pilotCupProp,
  };
}

function computeGazeToTarget(npcPos, npcYaw, targetPos) {
  if (!targetPos) return { x: null, y: null };
  const dx = targetPos.x - npcPos.x;
  const dz = targetPos.z - npcPos.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.05) return { x: 0, y: 0 };
  const worldYaw = Math.atan2(dx, dz);
  let rel = worldYaw - npcYaw;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return {
    x: THREE.MathUtils.clamp(Math.sin(rel) * 1.4, -1, 1),
    y: THREE.MathUtils.clamp(((targetPos.y || 1.2) - 1.4) * 0.35, -0.7, 0.7),
  };
}

/**
 * Curiosity (?) + 4-Tier Rumor AI engine with A* NavGrid pathfinding,
 * Daily Life Routines, 5 Personalities, Minimal Color-Coded Emotions,
 * and Score + Active Rumor Tracking.
 */
export function createNpcManager(scene, level, navGrid, seatInfo = {}, manpu = null) {
  const npcsRoot = new THREE.Group();
  scene.add(npcsRoot);

  const mouthTextures = {
    calm: createMouthTexture('calm'),
    shy: createMouthTexture('shy'),
    curious: createMouthTexture('curious'),
    annoyed: createMouthTexture('annoyed'),
    gossip: createMouthTexture('gossip'),
    panic: createMouthTexture('panic'),
  };

  const cafeChairs = seatInfo.cafeChairs || [];
  const benchSeats = seatInfo.benchSeats || [];

  const nCfg = level.npcs;
  const roleQueue = [];
  for (let k = 0; k < (nCfg.chatterboxes || 0); k++) roleQueue.push({ role: 'chatterbox', slot: k });
  for (let k = 0; k < (nCfg.headphoneTravelers || 0); k++) roleQueue.push({ role: 'headphone', slot: k });
  for (let k = 0; k < (nCfg.dutyFree || 0); k++) roleQueue.push({ role: 'dutyfree', slot: k });
  for (let k = 0; k < (nCfg.carouselWatchers || 0); k++) roleQueue.push({ role: 'carousel', slot: k });
  for (let k = 0; k < (nCfg.seatedCafe || 0); k++) roleQueue.push({ role: 'cafe', slot: k });
  for (let k = 0; k < (nCfg.bookshop || 0); k++) roleQueue.push({ role: 'bookshop', slot: k });
  for (let k = 0; k < (nCfg.benchReaders || 0); k++) roleQueue.push({ role: 'bench', slot: k });
  for (let k = 0; k < (nCfg.seatedWedding || 0); k++) roleQueue.push({ role: 'bench', slot: k });
  for (let k = 0; k < (nCfg.pavilion || 0); k++) roleQueue.push({ role: 'pavilion', slot: k });
  for (let k = 0; k < (nCfg.rallySpectators || 0); k++) roleQueue.push({ role: 'rally', slot: k });
  if (nCfg.hasBrideGroom) {
    roleQueue.push({ role: 'bride', slot: 0 });
    roleQueue.push({ role: 'groom', slot: 0 });
  }
  if (nCfg.hasMayor) {
    roleQueue.push({ role: 'mayor', slot: 0 });
  }
  if (nCfg.hasPilot) {
    roleQueue.push({ role: 'pilot', slot: 0 });
  }
  for (let k = 0; k < (nCfg.strolling || 0); k++) roleQueue.push({ role: 'stroll', slot: k });

  const MAX_REPATHS_PER_FRAME = 4;
  let repathsThisFrame = 0;
  let mayorNpc = null;
  let pilotNpc = null;
  let mayorFleeing = false;
  let mayorFinaleBeat = 0;
  let mayorPupilScale = 1.0;
  let finaleBeat2Fired = false;
  let finaleBeat5Fired = false;

  const npcs = [];
  for (let i = 0; i < roleQueue.length; i++) {
    const { role, slot } = roleQueue[i];
    const isChatterbox = role === 'chatterbox';
    const isWeddingVip = role === 'bride' || role === 'groom';
    let personality;
    if (isChatterbox || isWeddingVip) {
      personality = 'CHATTY';
    } else if (role === 'mayor' || role === 'pilot') {
      personality = 'DRAMATIC';
    } else if ((level.id === 2 || level.id === 3) && (i % 10 === 1 || i % 10 === 4 || i % 10 === 7)) {
      personality = 'GRUMPY';
    } else {
      personality = PERSONALITIES[i % PERSONALITIES.length];
    }

    const maxSpreads = isChatterbox
      ? 6
      : isWeddingVip
        ? 8
        : personality === 'SHY'
          ? 1
          : personality === 'CHATTY' || personality === 'DRAMATIC'
            ? 4
            : 2;

    let routine = 'PLAZA_STROLL';
    if (role === 'bench' || role === 'cafe') {
      routine = 'READ_BOOK';
    } else if (!isChatterbox && !isWeddingVip && role !== 'mayor' && role !== 'pilot') {
      const rChoice = i % 3;
      routine = rChoice === 0 ? 'WATCH_PHONE' : rChoice === 1 ? 'TALK_PHONE' : 'PLAZA_STROLL';
    }

    const rig = createNpcMesh(i, isChatterbox, mouthTextures, level.wardrobe, routine, role, level.id);
    npcsRoot.add(rig.root);

    const npc = {
      id: i,
      role,
      roleSlot: slot,
      isChatterbox,
      isWeddingVip,
      isStageSpeaker: role === 'mayor' || role === 'pilot',
      hasHeadphones: role === 'headphone',
      headphonesKnockedOff: false,
      scoredInfection: false,
      vipWaveScored: false,
      personality,
      maxSpreads,
      spreadsUsed: 0,
      absorbDelay: 0,
      chatCooldown: 0,
      whisperTarget: null,
      whisperBeatTimer: 0,
      whisperTierToSend: 1,
      mayorSweatTimer: 0,
      mayorSweatCooldown: 0,
      nosebleedCooldown: 0,
      ghostCooldown: 0,
      routine,
      routineInterrupted: false,
      isSeated: false,
      rig,
      position: rig.root.position,
      facingYaw: Math.random() * Math.PI * 2,
      state: NPC_STATE.STROLL,
      tier: 0,
      heat: 0,
      isolatedTimer: 0,
      path: [],
      pathIndex: 0,
      targetWaypoint: new THREE.Vector3(),
      rushTarget: null,
      rushTimer: 0,
      repathTimer: (i % 8) * 0.22,
      curiousTarget: new THREE.Vector3(),
      gazeTargetPos: new THREE.Vector3(),
      hasGazeTarget: false,
      curiousTimer: 0,
      curiousReason: '',
      annoyedTimer: 0,
      shyTimer: 0,
      grumpyScoffed: false,
      slapAnimTimer: 0,
      counterBubbleTimer: 0,
      counterBubbleText: '',
      headPerchTimer: 0,
      stompPenaltyCooldown: 0,
      buzzCooldown: 0,
      spreadCooldown: (i % 5) * 0.16,
      confettiCooldown: 0,
      sweatCooldown: 0,
      escalateCooldown: 0,
      infectPopTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      speechText: '',
      emotionColor: null,
      lastUpdatedAt: 0,
      headWorldPos: new THREE.Vector3(),
    };
    if (role === 'mayor') mayorNpc = npc;
    if (role === 'pilot') pilotNpc = npc;
    npcs.push(npc);
  }

  function pickZoneWaypoint(npc) {
    const maxX = level.plaza.width * 0.5 - 3.5;
    const minZ = -level.plaza.depth * 0.5 + 3.5;
    const maxZ = level.plaza.playableMaxZ || level.plaza.depth * 0.5 - 3.5;

    if (npc.personality === 'SHY') {
      const corners =
        level.id === 3
          ? [
              [-36, -24],
              [-36, 24],
              [-28, 0],
              [28, 22],
            ]
          : level.id === 2
          ? [
              [-32, 16],
              [-32, -12],
              [33, 15],
              [34, -10],
            ]
          : [
              [24, 12],
              [24, -12],
              [-24, 16],
              [-24, -16],
              [16, 22],
            ];
      const c = corners[Math.floor(Math.random() * corners.length)];
      return navGrid.findRandomWalkablePoint(c[0] - 4, c[0] + 4, c[1] - 4, c[1] + 4);
    }
    return navGrid.findRandomWalkablePoint(-maxX, maxX, minZ, maxZ);
  }

  function syncEmotionVisuals(npc) {
    let targetMouth = mouthTextures.calm;
    let ringColor = null;

    if (npc.tier >= 3) {
      targetMouth = mouthTextures.panic;
      ringColor = 0xa855f7; // Electric Purple: Full Panic / Hysteria
      npc.emotionColor = '#a855f7';
    } else if (npc.tier >= 1) {
      targetMouth = mouthTextures.gossip;
      ringColor = 0xfb923c; // Bright Orange: Excited Gossip
      npc.emotionColor = '#fb923c';
    } else if (npc.state === NPC_STATE.ANNOYED) {
      targetMouth = mouthTextures.annoyed;
      ringColor = 0xef4444; // Red: Angry / Annoyed
      npc.emotionColor = '#ef4444';
    } else if (npc.shyTimer > 0) {
      targetMouth = mouthTextures.shy;
      ringColor = 0xf472b6; // Soft Pink: Shy / Timid
      npc.emotionColor = '#f472b6';
    } else if (npc.state === NPC_STATE.CURIOUS) {
      targetMouth = mouthTextures.curious;
      ringColor = 0xfacc15; // Warm Yellow: Curious
      npc.emotionColor = '#facc15';
    } else {
      npc.emotionColor = null; // Calm / Busy in routine: no ring
    }

    if (npc.rig.mouthMat.map !== targetMouth) {
      npc.rig.mouthMat.map = targetMouth;
      npc.rig.mouthMat.needsUpdate = true;
    }

    if (ringColor !== null) {
      npc.rig.statusRing.visible = true;
      npc.rig.statusRing.material.color.setHex(ringColor);
      npc.rig.statusRing.material.opacity = 0.65;
    } else {
      npc.rig.statusRing.visible = false;
    }
  }

  function standUp(npc) {
    if (!npc.isSeated) return;
    npc.isSeated = false;
    npc.position.y = 0;
    npc.infectPopTimer = 0.28;
    npc.rig.legLeftPivot.rotation.x = 0;
    npc.rig.legRightPivot.rotation.x = 0;
    npc.rig.bodyPivot.position.y = 0;
  }

  function interruptRoutine(npc) {
    if (npc.routineInterrupted) return;
    npc.routineInterrupted = true;
    if (npc.rig.bookProp) npc.rig.bookProp.visible = false;
    if (npc.rig.phoneProp) npc.rig.phoneProp.visible = false;
  }

  function reset() {
    mayorFleeing = false;
    mayorFinaleBeat = 0;
    mayorPupilScale = 1.0;
    finaleBeat2Fired = false;
    finaleBeat5Fired = false;
    repathsThisFrame = 0;
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      npc.rig.root.visible = true;
      if (npc.rig.sweatGroup) {
        npc.rig.sweatGroup.visible = false;
        npc.rig.sweatGroup.position.set(0.26, 0.39, 0.1);
        npc.rig.sweatGroup.scale.setScalar(1);
      }
      npc.isSeated = false;
      npc.routineInterrupted = false;
      if (npc.rig.bookProp) npc.rig.bookProp.visible = true;
      if (npc.rig.phoneProp) npc.rig.phoneProp.visible = true;
      if (npc.rig.pilotCupProp) npc.rig.pilotCupProp.visible = true;
      if (npc.rig.headphonesGroup) npc.rig.headphonesGroup.visible = true;
      if (npc.rig.hpNoteSprite) npc.rig.hpNoteSprite.visible = true;

      npc.state = NPC_STATE.STROLL;
      npc.tier = 0;
      npc.heat = 0;
      npc.spreadsUsed = 0;
      npc.absorbDelay = 0;
      npc.chatCooldown = 0;
      npc.whisperTarget = null;
      npc.whisperBeatTimer = 0;
      npc.whisperTierToSend = 1;
      npc.mayorSweatTimer = 0;
      npc.mayorSweatCooldown = 0;
      npc.nosebleedCooldown = 0;
      npc.ghostCooldown = 0;
      npc.isolatedTimer = 0;
      npc.path = [];
      npc.pathIndex = 0;
      npc.rushTarget = null;
      npc.rushTimer = 0;
      npc.repathTimer = (i % 8) * 0.22;
      npc.curiousTimer = 0;
      npc.annoyedTimer = 0;
      npc.shyTimer = 0;
      npc.grumpyScoffed = false;
      npc.slapAnimTimer = 0;
      npc.counterBubbleTimer = 0;
      npc.counterBubbleText = '';
      npc.headPerchTimer = 0;
      npc.stompPenaltyCooldown = 0;
      npc.headphonesKnockedOff = false;
      npc.scoredInfection = false;
      npc.vipWaveScored = false;
      npc.buzzCooldown = 0;
      npc.spreadCooldown = (i % 5) * 0.16;
      npc.confettiCooldown = 0;
      npc.sweatCooldown = 0;
      npc.escalateCooldown = 0;
      npc.infectPopTimer = 0;
      npc.hasGazeTarget = false;
      npc.speechText = '';
      npc.emotionColor = null;
      npc.lastUpdatedAt = 0;

      if (npc.role === 'cafe' && cafeChairs[npc.roleSlot]) {
        const ch = cafeChairs[npc.roleSlot];
        npc.position.set(ch.x, 0, ch.z);
        npc.facingYaw = ch.facingYaw;
        npc.isSeated = true;
      } else if (npc.role === 'bench' && benchSeats[npc.roleSlot]) {
        const bs = benchSeats[npc.roleSlot];
        npc.position.set(bs.x, 0, bs.z);
        npc.facingYaw = bs.facingYaw;
        npc.isSeated = true;
      } else if (npc.role === 'bookshop') {
        const bx = npc.roleSlot === 0 ? -8.6 : -4.4;
        const bz = npc.roleSlot === 0 ? -20.0 : -22.8;
        npc.position.set(bx, 0, bz);
        npc.facingYaw = 0.4;
      } else if (npc.role === 'pavilion') {
        const px = -1.5 + (npc.roleSlot % 2 === 0 ? -1.4 : 1.4) + (npc.roleSlot - 2.5) * 0.4;
        const pz = 8.5 + ((npc.roleSlot % 3) - 1) * 1.4;
        npc.position.set(px, 0, pz);
        npc.facingYaw = Math.random() * Math.PI * 2;
      } else if (npc.role === 'rally') {
        const rx = 16.5 + (npc.roleSlot % 5) * 2.6;
        const rz = -12.0 + Math.floor(npc.roleSlot / 5) * 3.0;
        npc.position.set(rx, 0, rz);
        npc.facingYaw = Math.PI;
      } else if (npc.role === 'bride') {
        const wl = level.weddingLawn;
        npc.position.set(wl.x - 0.85, 0, wl.arch.z + 1.1);
        npc.facingYaw = 0.25;
      } else if (npc.role === 'groom') {
        const wl = level.weddingLawn;
        npc.position.set(wl.x + 0.85, 0, wl.arch.z + 1.1);
        npc.facingYaw = -0.25;
      } else if (npc.role === 'mayor') {
        const st = level.rallyStage;
        npc.position.set(st.podiumPos.x, st.height, st.podiumPos.z - 0.95);
        npc.facingYaw = 0;
      } else if (npc.role === 'pilot') {
        const pp = level.jumboJet.pilotPos;
        npc.position.set(pp.x, pp.y, pp.z);
        npc.facingYaw = -Math.PI * 0.45;
      } else if (npc.role === 'dutyfree') {
        npc.position.set(-7.6 + npc.roleSlot * 1.6, 0, -24.2 + (npc.roleSlot % 2) * 1.8);
        npc.facingYaw = 0.2;
      } else if (npc.role === 'carousel') {
        const cIdx = npc.roleSlot < 3 ? 0 : 1;
        const c = level.carousels[cIdx];
        const side = (npc.roleSlot % 3) - 1;
        npc.position.set(c.x + side * 2.4, 0, c.z + (cIdx === 0 ? -3.1 : 3.1));
        npc.facingYaw = cIdx === 0 ? 0 : Math.PI;
      } else {
        const pt = pickZoneWaypoint(npc);
        npc.position.copy(pt);
        npc.facingYaw = Math.random() * Math.PI * 2;
      }

      const wp = pickZoneWaypoint(npc);
      npc.targetWaypoint.copy(wp);
      npc.rig.statusRing.visible = false;
      npc.rig.shirtMat.emissive.setHex(0x000000);
      npc.rig.headPivot.rotation.set(0, 0, 0);
      npc.rig.bodyPivot.rotation.set(0, 0, 0);
      npc.rig.bodyPivot.position.set(0, 0, 0);
      npc.rig.bodyPivot.scale.set(1, 1, 1);
      syncEmotionVisuals(npc);
    }
  }

  function applyTierVisuals(npc) {
    if (npc.tier <= 0) {
      npc.rig.shirtMat.emissive.setHex(0x000000);
      npc.speechText = '';
      syncEmotionVisuals(npc);
      return;
    }
    standUp(npc);
    interruptRoutine(npc);
    const cfg = level.rumors[npc.tier];
    npc.state = NPC_STATE[`TIER_${npc.tier}`];
    npc.speechText = cfg.text;
    syncEmotionVisuals(npc);
  }

  function setNpcTier(
    npc,
    nextTier,
    { particles, audio, camera, state, ui, allowChatterUpgrade = true, source = 'chain', fromVip = false }
  ) {
    const prevTier = npc.tier;

    // HEADPHONE TRAVELER (Level 3): Immune to Tier 1-2 rumors until headphones are knocked off!
    if (prevTier === 0 && npc.hasHeadphones && !npc.headphonesKnockedOff && nextTier <= 2) {
      npc.counterBubbleTimer = 1.35;
      npc.counterBubbleText = "Can't hear you!";
      if (manpu) manpu.spawnSighPuff(npc);
      audio.playNpcAnnoyed();
      return 'headphones_blocked';
    }

    // GRUMPY / SKEPTIC: immune to Tier 1 whispers from normal NPCs; converts only on Tier 2+,
    // VIP/Chatterbox waves, or a 2nd direct whisper from the pigeon!
    if (prevTier === 0 && nextTier === 1 && npc.personality === 'GRUMPY') {
      const isDirectSecondWhisper = source === 'whisper' && npc.grumpyScoffed;
      if (!fromVip && !isDirectSecondWhisper) {
        if (source === 'whisper') npc.grumpyScoffed = true;
        standUp(npc);
        interruptRoutine(npc);
        npc.state = NPC_STATE.ANNOYED;
        npc.annoyedTimer = 1.9;
        npc.counterBubbleTimer = 1.45;
        npc.counterBubbleText =
          level.id === 2 && source !== 'whisper' ? 'Fake news!' : 'Hmph! Nonsense!';
        syncEmotionVisuals(npc);
        audio.playNpcAnnoyed();
        if (manpu) manpu.spawnSighPuff(npc);
        return 'scoffed';
      }
    }

    let finalTier = Math.min(4, Math.max(1, nextTier));
    let triggeredChatterWave = false;

    // DRAMATIC personality escalates any heard rumor by +1 Tier!
    if (npc.personality === 'DRAMATIC' && finalTier > prevTier && finalTier < 4) {
      finalTier = Math.min(4, finalTier + 1);
    }

    if (npc.isChatterbox && allowChatterUpgrade && finalTier > prevTier) {
      finalTier = Math.min(4, finalTier + 1);
      triggeredChatterWave = true;
    }

    if (finalTier > prevTier) {
      npc.tier = finalTier;
      npc.heat = 95;
      npc.isolatedTimer = 0;
      npc.infectPopTimer = 0.35;
      if (prevTier === 0) {
        // Shock/absorb beat before spreading onward
        npc.absorbDelay = 1.4;
        npc.chatCooldown = 0.2;
      }
      npc.lastUpdatedAt = state.elapsedTime;
      applyTierVisuals(npc);

      const cfg = level.rumors[npc.tier];
      particles.spawnImpactSparks(npc.position, cfg.hex);
      if (npc.tier === 4) {
        particles.spawnConfetti(npc.position, 14);
      }

      // Manpu comedy triggers on rumor transitions
      if (manpu) {
        if (npc.personality === 'GRUMPY' && prevTier < 2 && finalTier >= 2) {
          manpu.spawnSteamPuffs(npc);
          manpu.spawnVeins(npc);
        }
        if (
          finalTier >= 3 &&
          (npc.personality === 'DRAMATIC' || npc.isChatterbox) &&
          npc.nosebleedCooldown <= 0 &&
          Math.random() < 0.28
        ) {
          npc.nosebleedCooldown = 14.0;
          manpu.spawnNosebleed(npc);
        }
        if (npc.isWeddingVip && prevTier === 0) {
          manpu.spawnGhostSoul(npc);
        } else if (finalTier === 4 && prevTier < 4 && npc.ghostCooldown <= 0 && Math.random() < 0.35) {
          npc.ghostCooldown = 12.0;
          manpu.spawnGhostSoul(npc);
        }
      }

      if (prevTier === 0 && !npc.scoredInfection) {
        npc.scoredInfection = true;
        awardCitizenInfected(state, npc.position, source === 'whisper');
      }

      const TIER_UP_LABELS = { 2: 'TIER 2 GOSSIP!', 3: 'TIER 3 CONSPIRACY!', 4: 'TIER 4 HYSTERIA!' };
      while (finalTier > state.highestTierScored && state.highestTierScored < 4) {
        state.highestTierScored += 1;
        const milestone = state.highestTierScored;
        awardChaosBonus(
          state,
          100,
          TIER_UP_LABELS[milestone] || `TIER ${milestone}!`,
          npc.position,
          level.rumors[milestone]?.color || '#fb923c'
        );
      }

      if (triggeredChatterWave || (npc.isWeddingVip && allowChatterUpgrade)) {
        if (!npc.vipWaveScored) {
          npc.vipWaveScored = true;
          awardChaosBonus(state, 200, 'VIP WAVE!', npc.position, '#facc15');
        }
        state.stats.viralWaves += 1;
        camera.triggerViralFocus(npc.position, 0.5);
        if (camera.triggerVibration) {
          camera.triggerVibration({ intensity: 0.22, duration: 0.18, hapticMs: 28, uiTarget: 'rumor' });
        }
        const mult = npc.isWeddingVip ? 1.85 : level.id === 2 ? 1.9 : 2.0;
        const waveRadius = Math.max(5.5, cfg.spreadRadius * mult);
        particles.spawnShockwave(npc.position, npc.isWeddingVip ? 0xf472b6 : 0xfacc15, waveRadius, 0.72);
        audio.playRumorJump(npc.tier, true);

        if (npc.isWeddingVip) {
          npc.counterBubbleTimer = 2.6;
          npc.counterBubbleText = 'THE WEDDING IS RUINED?!';
          ui.showToast('WEDDING PANIC! Guests are rushing into the Capitol Rally!');
        } else {
          const vipTitle =
            level.id === 3
              ? npc.roleSlot < 3
                ? 'FLIGHT ATTENDANT VIP!'
                : 'TRAVEL VLOGGER VIP!'
              : level.id === 2
                ? 'PRESS REPORTER!'
                : 'GOLD CHATTERBOX!';
          ui.showToast(`${vipTitle} Upgraded to Tier ${npc.tier} Viral Wave!`);
        }

        // Convert up to maxSpreads nearest listeners in range cleanly (ordered closest-first)
        const candidates = [];
        for (let i = 0; i < npcs.length; i++) {
          const other = npcs[i];
          if (other === npc) continue;
          const d = Math.hypot(other.position.x - npc.position.x, other.position.z - npc.position.z);
          if (d <= waveRadius && other.tier < npc.tier) {
            candidates.push({ other, d });
          }
          if (npc.isWeddingVip && d <= 16.0 && !other.isStageSpeaker) {
            other.rushTarget = { x: 18.0 + (Math.random() - 0.5) * 6, z: -7.5 + (Math.random() - 0.5) * 6 };
            other.rushTimer = 7.0;
            other.path = [];
          }
        }
        candidates.sort((a, b) => a.d - b.d);
        const budget = Math.max(1, npc.maxSpreads - npc.spreadsUsed);
        let converted = 0;
        for (let k = 0; k < candidates.length && converted < budget; k++) {
          const res = setNpcTier(candidates[k].other, npc.tier, {
            particles,
            audio,
            camera,
            state,
            ui,
            allowChatterUpgrade: false,
            source: 'chain',
            fromVip: true,
          });
          if (res === 'infected' || res === 'viral') {
            converted += 1;
            npc.spreadsUsed += 1;
          }
        }
        if (npc.isWeddingVip) {
          npc.rushTarget = { x: 18.0, z: -7.5 };
          npc.rushTimer = 7.0;
          npc.path = [];
        }
        return 'viral';
      }
      audio.playRumorJump(npc.tier, false);
      return 'infected';
    }

    npc.heat = Math.min(100, Math.max(npc.heat, 82));
    npc.isolatedTimer = 0;
    return false;
  }

  function broadcastActiveRumor(originPos, radius, tier, ctx) {
    let affected = 0;
    const isFromVipSource = tier >= 2;
    for (let i = 0; i < npcs.length; i++) {
      const other = npcs[i];
      const d = Math.hypot(other.position.x - originPos.x, other.position.z - originPos.z);
      if (d <= radius && other.tier < tier) {
        setNpcTier(other, tier, { ...ctx, allowChatterUpgrade: true, source: 'chain', fromVip: isFromVipSource });
        affected += 1;
      }
    }
    return affected;
  }

  function whisperToNpc(npc, tier, ctx) {
    return setNpcTier(npc, tier, { ...ctx, source: 'whisper' });
  }

  function triggerCuriosity(originPos, radius, reason, audio) {
    let count = 0;
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (npc.tier > 0) continue;
      const effectiveRadius = npc.personality === 'CURIOUS' ? radius * 1.5 : radius;
      const d = Math.hypot(npc.position.x - originPos.x, npc.position.z - originPos.z);
      if (d <= effectiveRadius) {
        standUp(npc);
        interruptRoutine(npc);
        npc.state = NPC_STATE.CURIOUS;
        npc.curiousReason = reason;
        npc.curiousTimer = 4.2;
        npc.gazeTargetPos.set(originPos.x, 1.0, originPos.z);
        npc.hasGazeTarget = true;
        const angle = Math.atan2(npc.position.z - originPos.z, npc.position.x - originPos.x);
        const standOff = reason === 'trash' ? 3.55 : 1.9 + (i % 3) * 0.45;
        npc.curiousTarget.set(
          originPos.x + Math.cos(angle) * standOff,
          0,
          originPos.z + Math.sin(angle) * standOff
        );
        npc.path = [];
        npc.repathTimer = 0;
        syncEmotionVisuals(npc);
        count += 1;
      }
    }
    if (count > 0 && audio) {
      audio.playCuriosity();
      audio.playNpcCurious();
    }
    return count;
  }

  function triggerStartle(originPos, radius, audio) {
    let startled = 0;
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (npc.tier > 0) continue;
      const d = Math.hypot(npc.position.x - originPos.x, npc.position.z - originPos.z);
      if (d <= radius) {
        standUp(npc);
        interruptRoutine(npc);
        npc.state = NPC_STATE.ANNOYED;
        npc.annoyedTimer = 2.6;
        npc.infectPopTimer = 0.3;
        npc.gazeTargetPos.set(originPos.x, 1.0, originPos.z);
        npc.hasGazeTarget = true;
        syncEmotionVisuals(npc);
        startled += 1;
        if (manpu && npc.personality === 'SHY') {
          manpu.spawnGloom(npc);
        }
      }
    }
    if (startled > 0 && audio) {
      audio.playNpcAnnoyed();
    }
    return startled;
  }

  function shooHeadPerch(npc, { audio, particles, ui }) {
    standUp(npc);
    interruptRoutine(npc);
    npc.headPerchTimer = 0;
    if (npc.tier === 0) {
      npc.state = NPC_STATE.ANNOYED;
      npc.annoyedTimer = 2.8;
      syncEmotionVisuals(npc);
    }
    npc.infectPopTimer = 0.35;
    audio.playNpcAnnoyed();
    audio.playNpcGasp();
    if (manpu) {
      manpu.spawnVeins(npc);
      if (npc.personality === 'SHY') manpu.spawnGloom(npc);
    }
    particles.spawnImpactSparks(npc.position, 0xfb7185);
    triggerCuriosity(npc.position, 8.8, 'headperch', audio);
    ui.showToast('SHOOED! Nearby citizens saw you riding their head!');
  }

  function findNearestCitizen(pos, maxDist = 2.4) {
    let best = null;
    let bestDist = maxDist;
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (Math.abs(pos.y - npc.position.y) > 2.6) continue;
      const d = Math.hypot(npc.position.x - pos.x, npc.position.z - pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = { npc, dist: d };
      }
    }
    return best;
  }

  function annoyByPlayer(npc, fromPos, { audio, particles }) {
    if (!npc) return 'ignored';
    if (npc.hasHeadphones && !npc.headphonesKnockedOff) {
      npc.headphonesKnockedOff = true;
      if (npc.rig.headphonesGroup) npc.rig.headphonesGroup.visible = false;
      if (npc.rig.hpNoteSprite) npc.rig.hpNoteSprite.visible = false;
      standUp(npc);
      interruptRoutine(npc);
      npc.state = NPC_STATE.CURIOUS;
      npc.curiousTimer = 4.5;
      npc.counterBubbleTimer = 1.3;
      npc.counterBubbleText = 'WHOA?! WHAT?!';
      syncEmotionVisuals(npc);
      audio.playCartoonBonk();
      particles.spawnImpactSparks(npc.position, 0x38bdf8);
      triggerCuriosity(npc.position, 6.5, 'headphones', audio);
      return 'headphones';
    }
    standUp(npc);
    interruptRoutine(npc);
    if (npc.tier === 0) {
      npc.state = NPC_STATE.ANNOYED;
      npc.annoyedTimer = 2.6;
      syncEmotionVisuals(npc);
    }
    npc.infectPopTimer = 0.3;
    npc.counterBubbleTimer = 1.4;
    npc.counterBubbleText = 'HEY!! RUDE!';
    if (fromPos) {
      npc.facingYaw = Math.atan2(fromPos.x - npc.position.x, fromPos.z - npc.position.z);
      npc.gazeTargetPos.set(fromPos.x, 1.0, fromPos.z);
      npc.hasGazeTarget = true;
    }
    if (manpu) {
      manpu.spawnVeins(npc);
      if (npc.personality === 'SHY') manpu.spawnGloom(npc);
    }
    particles.spawnImpactSparks(npc.position, 0xef4444);
    return 'penalized';
  }

  function teaseByRival(npc, rivalPos, rivalKind, { audio, particles }) {
    if (!npc) return false;
    const counters = Math.random() < 0.46;
    if (counters) {
      standUp(npc);
      interruptRoutine(npc);
      if (npc.tier === 0) {
        npc.state = NPC_STATE.ANNOYED;
        npc.annoyedTimer = 2.4;
        syncEmotionVisuals(npc);
      }
      npc.slapAnimTimer = 0.45;
      npc.counterBubbleTimer = 1.65;
      npc.counterBubbleText =
        rivalKind === 'dog' ? 'BAD DOG!' : rivalKind === 'cat' ? 'SHOO!' : 'HEY!!';
      npc.facingYaw = Math.atan2(rivalPos.x - npc.position.x, rivalPos.z - npc.position.z);
      npc.gazeTargetPos.set(rivalPos.x, 0.8, rivalPos.z);
      npc.hasGazeTarget = true;
      audio.playCartoonBonk();
      particles.spawnImpactSparks(rivalPos, 0xfacc15);
      if (manpu) manpu.spawnVeins(npc);
      return true;
    }

    if (npc.tier === 0 && !npc.isSeated) {
      interruptRoutine(npc);
      npc.state = NPC_STATE.CURIOUS;
      npc.curiousTimer = 2.5;
      npc.gazeTargetPos.set(rivalPos.x, 0.8, rivalPos.z);
      npc.hasGazeTarget = true;
      syncEmotionVisuals(npc);
    }
    return false;
  }

  function coolQuietWhispers(originPos, radius) {
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (npc.tier === 1) {
        const d = Math.hypot(npc.position.x - originPos.x, npc.position.z - originPos.z);
        if (d <= radius) {
          npc.heat = Math.max(0, npc.heat - 45);
          if (npc.heat <= 18) {
            npc.tier = 0;
            npc.state = NPC_STATE.STROLL;
            applyTierVisuals(npc);
          }
        }
      }
    }
  }

  /**
   * Follows A* smoothed NavGrid path toward (goalX, goalZ) with stink avoidance.
   */
  function followNavPath(npc, goalX, goalZ, speed, dt, hazards) {
    npc.repathTimer -= dt;
    const goalMoved =
      Math.hypot(goalX - npc.targetWaypoint.x, goalZ - npc.targetWaypoint.z) > 2.2;

    if (npc.path.length === 0 || npc.pathIndex >= npc.path.length || (goalMoved && npc.repathTimer <= 0)) {
      npc.targetWaypoint.set(goalX, 0, goalZ);
      if (repathsThisFrame < MAX_REPATHS_PER_FRAME) {
        repathsThisFrame += 1;
        npc.path = navGrid.findPath(npc.position.x, npc.position.z, goalX, goalZ);
        npc.pathIndex = 0;
        npc.repathTimer = 1.25 + Math.random() * 0.5;
      }
    }

    const wp = npc.path[npc.pathIndex] || npc.targetWaypoint;
    let dx = wp.x - npc.position.x;
    let dz = wp.z - npc.position.z;
    let dist = Math.hypot(dx, dz);

    if (dist < 0.55) {
      npc.pathIndex += 1;
      if (npc.pathIndex >= npc.path.length) return false;
      const nextWp = npc.path[npc.pathIndex];
      dx = nextWp.x - npc.position.x;
      dz = nextWp.z - npc.position.z;
      dist = Math.hypot(dx, dz);
    }

    if (dist < 0.05) return false;
    let sx = dx / dist;
    let sz = dz / dist;

    for (let h = 0; h < hazards.length; h++) {
      const hz = hazards[h];
      const hx = npc.position.x - hz.x;
      const hzDist = npc.position.z - hz.z;
      const d = Math.hypot(hx, hzDist);
      const avoidR = hz.radius + 0.9;
      if (d < avoidR && d > 0.01) {
        const strength = (avoidR - d) / avoidR;
        sx += (hx / d) * strength * 2.4;
        sz += (hzDist / d) * strength * 2.4;
      }
    }

    const len = Math.hypot(sx, sz);
    if (len > 0.001) {
      sx /= len;
      sz /= len;
    }

    npc.position.x += sx * speed * dt;
    npc.position.z += sz * speed * dt;

    const desiredYaw = Math.atan2(sx, sz);
    let diff = desiredYaw - npc.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    npc.facingYaw += diff * Math.min(1, dt * 10);
    return true;
  }

  function animateNpc(npc, i, moving, moveSpeed, dt, elapsed, hazards, halfW, minZ, maxZ, pigeonPos) {
    if (!npc.isSeated && !npc.isStageSpeaker) {
      navGrid.resolveCollisions(npc.position, 0.48);

      for (let h = 0; h < hazards.length; h++) {
        const hz = hazards[h];
        const dx = npc.position.x - hz.x;
        const dz = npc.position.z - hz.z;
        const d = Math.hypot(dx, dz);
        if (d < hz.radius && d > 0.001) {
          npc.position.x = hz.x + (dx / d) * hz.radius;
          npc.position.z = hz.z + (dz / d) * hz.radius;
        }
      }

      npc.position.x = THREE.MathUtils.clamp(npc.position.x, -halfW, halfW);
      npc.position.z = THREE.MathUtils.clamp(npc.position.z, minZ, maxZ);
    }

    npc.rig.root.rotation.y = npc.facingYaw;

    // 3D Eye Animations
    let gazeX = null;
    let gazeY = null;
    let widen = 1.0;
    let browAngle = 0;
    let browLift = 0;
    let jitter = 0;
    let pupilScale = 1.0;

    if ((npc === mayorNpc || npc === pilotNpc) && mayorFleeing) {
      if (mayorFinaleBeat === 1) {
        widen = 1.28;
        browLift = 0.03;
        pupilScale = mayorPupilScale;
        gazeX = 0;
        gazeY = 0;
      } else if (mayorFinaleBeat === 4) {
        widen = 1.42;
        browAngle = 0.35;
        browLift = 0.025;
        jitter = 1.1;
        gazeX = Math.sin(elapsed * 5.5) * 0.85;
        gazeY = 0.1;
      } else {
        widen = 1.45;
        browAngle = 0.38;
        browLift = 0.03;
        jitter = 1.5;
      }
    } else if (npc.tier >= 3) {
      widen = 1.38;
      browAngle = 0.35;
      browLift = 0.025;
      jitter = 1.4;
    } else if (npc.tier >= 1) {
      widen = 1.15;
      if (npc.hasGazeTarget) {
        const g = computeGazeToTarget(npc.position, npc.facingYaw, npc.gazeTargetPos);
        gazeX = g.x * 0.7 + Math.sin(elapsed * 2.8 + i) * 0.45;
        gazeY = g.y;
      }
    } else if (npc.state === NPC_STATE.ANNOYED) {
      widen = 0.92;
      browAngle = -0.45;
      browLift = -0.01;
      const target = npc.hasGazeTarget ? npc.gazeTargetPos : pigeonPos;
      if (target) {
        const g = computeGazeToTarget(npc.position, npc.facingYaw, target);
        gazeX = g.x;
        gazeY = g.y;
      }
    } else if (npc.state === NPC_STATE.CURIOUS) {
      widen = 1.24;
      browAngle = 0.18;
      browLift = 0.022;
      const target = npc.hasGazeTarget ? npc.gazeTargetPos : pigeonPos;
      if (target) {
        const g = computeGazeToTarget(npc.position, npc.facingYaw, target);
        gazeX = g.x;
        gazeY = g.y;
      }
    } else if (npc.isStageSpeaker && !mayorFleeing && npc.tier === 0) {
      // Pompous Mayor Rally speech gestures behind podium
      npc.rig.bodyPivot.rotation.x = 0.05;
      npc.rig.headPivot.rotation.y = Math.sin(elapsed * 1.4) * 0.28;
      npc.rig.headPivot.rotation.x = Math.sin(elapsed * 3.1) * 0.1;
      npc.rig.armLeftPivot.rotation.x = -1.25 + Math.sin(elapsed * 4.2) * 0.55;
      npc.rig.armRightPivot.rotation.x = -1.45 + Math.cos(elapsed * 3.6) * 0.65;
      npc.rig.armLeftPivot.rotation.z = -0.25;
      npc.rig.armRightPivot.rotation.z = 0.25;
    } else if (!npc.routineInterrupted && npc.routine === 'WATCH_PHONE') {
      gazeX = 0;
      gazeY = -0.55;
    } else if (!npc.routineInterrupted && npc.routine === 'READ_BOOK') {
      gazeX = Math.sin(elapsed * 1.4 + i) * 0.45;
      gazeY = -0.5;
    }
    updateCartoonEyesRig(npc.rig.eyeRig, dt, {
      gazeX,
      gazeY,
      widen,
      browAngle,
      browLift,
      jitter,
      pupilScale,
    });

    if (npc.rig.vipStar) {
      npc.rig.vipStar.rotation.y += dt * 2.4;
      npc.rig.vipStar.position.y =
        (npc.role === 'bride' ? 0.74 : 0.88) + Math.sin(elapsed * 3.6 + i) * 0.045;
    }
    if (npc.rig.hpNoteSprite && npc.rig.hpNoteSprite.visible) {
      npc.rig.hpNoteSprite.position.y = 0.68 + Math.sin(elapsed * 4.5 + i) * 0.06;
    }

    if (npc.isSeated) {
      npc.rig.bodyPivot.position.y = -0.22;
      npc.rig.legLeftPivot.rotation.x = -Math.PI * 0.46;
      npc.rig.legRightPivot.rotation.x = -Math.PI * 0.46;
      npc.rig.armLeftPivot.rotation.x = -0.55;
      npc.rig.armRightPivot.rotation.x = -0.65;
      npc.rig.headPivot.rotation.x = 0.25 + Math.sin(elapsed * 2.2 + i) * 0.06;
      npc.rig.headPivot.rotation.z = 0;
      npc.rig.bodyPivot.rotation.x = 0;
      npc.headWorldPos.set(npc.position.x, 1.78, npc.position.z);
      return;
    }

    npc.rig.bodyPivot.position.y = 0;
    npc.walkPhase += dt * (moving ? moveSpeed * 4.4 : 2.0);
    const stride = moving ? Math.sin(npc.walkPhase) : 0;

    npc.rig.legLeftPivot.rotation.x = stride * 0.65;
    npc.rig.legRightPivot.rotation.x = -stride * 0.65;

    if ((npc === mayorNpc || npc === pilotNpc) && mayorFleeing && mayorFinaleBeat === 1) {
      npc.rig.bodyPivot.rotation.set(0, 0, 0);
      npc.rig.headPivot.rotation.set(-0.08, 0, 0);
      npc.rig.armLeftPivot.rotation.set(-0.2, 0, -0.08);
      npc.rig.armRightPivot.rotation.set(-0.2, 0, 0.08);
    } else if ((npc === mayorNpc || npc === pilotNpc) && mayorFleeing && mayorFinaleBeat === 4) {
      npc.rig.bodyPivot.rotation.x = 0.14;
      npc.rig.headPivot.rotation.y = Math.sin(elapsed * 4.5) * 0.65;
      npc.rig.headPivot.rotation.z = Math.sin(elapsed * 14) * 0.08;
      npc.rig.armRightPivot.rotation.x = -1.35 + Math.sin(elapsed * 22) * 0.45;
      npc.rig.armLeftPivot.rotation.x = -2.2 + Math.sin(elapsed * 12) * 0.25;
      npc.rig.legLeftPivot.rotation.x = 0;
      npc.rig.legRightPivot.rotation.x = Math.abs(Math.sin(elapsed * 18)) * 0.35;
    } else if (npc.slapAnimTimer > 0) {
      npc.slapAnimTimer = Math.max(0, npc.slapAnimTimer - dt);
      const swing = Math.sin((npc.slapAnimTimer / 0.45) * Math.PI * 2);
      npc.rig.armRightPivot.rotation.x = -1.6 + swing * 1.1;
      npc.rig.armLeftPivot.rotation.x = -1.2;
      npc.rig.bodyPivot.position.y = Math.abs(swing) * 0.14;
    } else if (npc.state === NPC_STATE.ANNOYED) {
      npc.rig.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 11 + i)) * 0.16;
      npc.rig.bodyPivot.rotation.x = 0;
      npc.rig.headPivot.rotation.z = Math.sin(elapsed * 16) * 0.14;
      npc.rig.armLeftPivot.rotation.x = -2.4 + Math.sin(elapsed * 18) * 0.6;
      npc.rig.armRightPivot.rotation.x = -2.4 - Math.sin(elapsed * 18) * 0.6;
      npc.rig.armLeftPivot.rotation.z = -0.35;
      npc.rig.armRightPivot.rotation.z = 0.35;
    } else if (npc.state === NPC_STATE.CURIOUS) {
      npc.rig.bodyPivot.rotation.x = 0.14;
      npc.rig.headPivot.rotation.z = 0.34 + Math.sin(elapsed * 4.5 + i) * 0.08;
      npc.rig.headPivot.rotation.x = -0.1;
      npc.rig.armLeftPivot.rotation.x = -stride * 0.4;
      npc.rig.armRightPivot.rotation.x = stride * 0.4;
      npc.rig.armLeftPivot.rotation.z = 0;
      npc.rig.armRightPivot.rotation.z = 0;
    } else if (npc.tier === 1 || npc.tier === 2) {
      npc.rig.bodyPivot.rotation.x = npc.whisperTarget ? 0.28 : 0.12;
      npc.rig.headPivot.rotation.z = 0;
      npc.rig.headPivot.rotation.x = npc.whisperTarget ? 0.18 : Math.sin(elapsed * 8 + i) * 0.14;
      npc.rig.armLeftPivot.rotation.x = -0.75 + Math.sin(elapsed * 9 + i) * 0.35;
      npc.rig.armRightPivot.rotation.x = -0.75 - Math.sin(elapsed * 9 + i) * 0.35;
      npc.rig.armLeftPivot.rotation.z = 0.15;
      npc.rig.armRightPivot.rotation.z = -0.15;
    } else if (npc.tier === 3) {
      npc.rig.bodyPivot.rotation.x = 0.08;
      npc.rig.headPivot.rotation.z = Math.sin(elapsed * 8 + i) * 0.12;
      npc.rig.armLeftPivot.rotation.x = -2.2 + Math.sin(elapsed * 14 + i) * 0.7;
      npc.rig.armRightPivot.rotation.x = -2.2 - Math.sin(elapsed * 14 + i) * 0.7;
      npc.rig.armLeftPivot.rotation.z = -0.3;
      npc.rig.armRightPivot.rotation.z = 0.3;
    } else if (npc.tier === 4) {
      npc.rig.bodyPivot.rotation.x = 0.15;
      npc.rig.headPivot.rotation.z = Math.sin(elapsed * 18 + i) * 0.22;
      npc.rig.armLeftPivot.rotation.x = -2.7 + Math.sin(elapsed * 24 + i) * 0.8;
      npc.rig.armRightPivot.rotation.x = -2.7 - Math.sin(elapsed * 24 + i) * 0.8;
      npc.rig.armLeftPivot.rotation.z = -0.55;
      npc.rig.armRightPivot.rotation.z = 0.55;
      const flash = 0.5 + 0.5 * Math.sin(elapsed * 18 + i);
      npc.rig.shirtMat.emissive.setHex(0xc026d3);
      npc.rig.shirtMat.emissiveIntensity = flash * 0.65;
    } else if (npc.isStageSpeaker && !mayorFleeing && npc.tier === 0) {
      // Pompous Mayor Rally speech gestures behind podium
      npc.rig.bodyPivot.rotation.x = 0.05;
      npc.rig.headPivot.rotation.y = Math.sin(elapsed * 1.4) * 0.28;
      npc.rig.headPivot.rotation.x = Math.sin(elapsed * 3.1) * 0.1;
      npc.rig.armLeftPivot.rotation.x = -1.25 + Math.sin(elapsed * 4.2) * 0.55;
      npc.rig.armRightPivot.rotation.x = -1.45 + Math.cos(elapsed * 3.6) * 0.65;
      npc.rig.armLeftPivot.rotation.z = -0.25;
      npc.rig.armRightPivot.rotation.z = 0.25;
    } else if (!npc.routineInterrupted && npc.routine === 'WATCH_PHONE') {
      npc.rig.bodyPivot.rotation.x = 0.06;
      npc.rig.headPivot.rotation.x = 0.28;
      npc.rig.headPivot.rotation.z = 0;
      npc.rig.armRightPivot.rotation.x = -1.05 + Math.sin(elapsed * 7 + i) * 0.06;
      npc.rig.armLeftPivot.rotation.x = -stride * 0.35;
      npc.rig.armLeftPivot.rotation.z = 0;
      npc.rig.armRightPivot.rotation.z = -0.18;
    } else if (!npc.routineInterrupted && npc.routine === 'TALK_PHONE') {
      npc.rig.bodyPivot.rotation.x = 0;
      npc.rig.headPivot.rotation.x = Math.sin(elapsed * 4 + i) * 0.08;
      npc.rig.headPivot.rotation.z = -0.12;
      npc.rig.armRightPivot.rotation.x = -2.25;
      npc.rig.armRightPivot.rotation.z = -0.2;
      npc.rig.armLeftPivot.rotation.x = -0.8 + Math.sin(elapsed * 6 + i) * 0.45;
      npc.rig.armLeftPivot.rotation.z = 0.15;
    } else {
      npc.rig.bodyPivot.rotation.x = 0;
      npc.rig.headPivot.rotation.z = 0;
      npc.rig.headPivot.rotation.x = 0;
      npc.rig.armLeftPivot.rotation.x = -stride * 0.55;
      npc.rig.armRightPivot.rotation.x = stride * 0.55;
      npc.rig.armLeftPivot.rotation.z = 0;
      npc.rig.armRightPivot.rotation.z = 0;
      npc.rig.shirtMat.emissiveIntensity = 0;
    }

    if (npc.infectPopTimer > 0) {
      const s = 1 + Math.sin((npc.infectPopTimer / 0.35) * Math.PI) * 0.28;
      npc.rig.bodyPivot.scale.set(s, s, s);
    } else {
      npc.rig.bodyPivot.scale.set(1, 1, 1);
    }

    npc.headWorldPos.set(npc.position.x, npc.position.y + 2.02, npc.position.z);
  }

  function updateTitleStroll(dt, elapsed) {
    repathsThisFrame = 0;
    const halfW = level.plaza.width * 0.5 - level.plaza.boundaryPadding;
    const minZ = -level.plaza.depth * 0.5 + level.plaza.boundaryPadding;
    const maxZ = level.plaza.playableMaxZ || level.plaza.depth * 0.5 - level.plaza.boundaryPadding;
    separateAgents(npcs, 1.0);
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (npc.isSeated || npc.isStageSpeaker) {
        animateNpc(npc, i, false, 0, dt, elapsed, [], halfW, minZ, maxZ, null);
        continue;
      }
      const speed = npc.routine === 'WATCH_PHONE' ? 1.1 : 1.65;
      const moving = followNavPath(
        npc,
        npc.targetWaypoint.x,
        npc.targetWaypoint.z,
        speed,
        dt,
        []
      );
      if (!moving && repathsThisFrame < MAX_REPATHS_PER_FRAME) {
        repathsThisFrame += 1;
        const pt = pickZoneWaypoint(npc);
        npc.path = navGrid.findPath(npc.position.x, npc.position.z, pt.x, pt.z);
        npc.pathIndex = 0;
        npc.targetWaypoint.copy(pt);
      }
      animateNpc(npc, i, moving, speed, dt, elapsed, [], halfW, minZ, maxZ, null);
    }
  }

  function update(dt, elapsed, { hazards, particles, camera, audio, state, ui, pigeonPos, pigeonDashing, crumbs = [] }) {
    repathsThisFrame = 0;
    const halfW = level.plaza.width * 0.5 - level.plaza.boundaryPadding;
    const minZ = -level.plaza.depth * 0.5 + level.plaza.boundaryPadding;
    const maxZ = level.plaza.playableMaxZ || level.plaza.depth * 0.5 - level.plaza.boundaryPadding;

    // Agent-vs-agent separation (minimum 1.0 unit spacing)
    separateAgents(npcs, 1.0);

    let infectedCount = 0;
    let tierSum = 0;
    let heatSum = 0;
    let maxActiveTier = 0;

    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (npc.spreadCooldown > 0) npc.spreadCooldown = Math.max(0, npc.spreadCooldown - dt);
      if (npc.absorbDelay > 0) npc.absorbDelay = Math.max(0, npc.absorbDelay - dt);
      if (npc.chatCooldown > 0) npc.chatCooldown = Math.max(0, npc.chatCooldown - dt);
      if (npc.confettiCooldown > 0) npc.confettiCooldown = Math.max(0, npc.confettiCooldown - dt);
      if (npc.sweatCooldown > 0) npc.sweatCooldown = Math.max(0, npc.sweatCooldown - dt);
      if (npc.escalateCooldown > 0) npc.escalateCooldown = Math.max(0, npc.escalateCooldown - dt);
      if (npc.infectPopTimer > 0) npc.infectPopTimer = Math.max(0, npc.infectPopTimer - dt);
      if (npc.buzzCooldown > 0) npc.buzzCooldown = Math.max(0, npc.buzzCooldown - dt);
      if (npc.stompPenaltyCooldown > 0) npc.stompPenaltyCooldown = Math.max(0, npc.stompPenaltyCooldown - dt);
      if (npc.nosebleedCooldown > 0) npc.nosebleedCooldown = Math.max(0, npc.nosebleedCooldown - dt);
      if (npc.ghostCooldown > 0) npc.ghostCooldown = Math.max(0, npc.ghostCooldown - dt);

      // Mayor / Pilot mid-speech nervous anime sweatdrop pulse when Town Panic >= 50%
      const focalVip = mayorNpc || pilotNpc;
      if (npc === focalVip && npc.rig.sweatGroup && !mayorFleeing) {
        if (npc.mayorSweatCooldown > 0) npc.mayorSweatCooldown = Math.max(0, npc.mayorSweatCooldown - dt);
        if (state.panicPct >= 50 && npc.mayorSweatTimer <= 0 && npc.mayorSweatCooldown <= 0) {
          npc.mayorSweatTimer = 1.6;
          npc.mayorSweatCooldown = 4.2;
        }
        if (npc.mayorSweatTimer > 0) {
          npc.mayorSweatTimer = Math.max(0, npc.mayorSweatTimer - dt);
          npc.rig.sweatGroup.visible = true;
          const p = 1 - npc.mayorSweatTimer / 1.6;
          npc.rig.sweatGroup.position.set(0.26, 0.42 - p * 0.14, 0.1);
          npc.rig.sweatGroup.scale.setScalar(1.0 + Math.sin(p * Math.PI) * 0.18);
        } else {
          npc.rig.sweatGroup.visible = false;
        }
      }
      if (npc.shyTimer > 0) {
        npc.shyTimer = Math.max(0, npc.shyTimer - dt);
        if (npc.shyTimer === 0) syncEmotionVisuals(npc);
      }
      if (npc.counterBubbleTimer > 0) {
        npc.counterBubbleTimer = Math.max(0, npc.counterBubbleTimer - dt);
        if (npc.counterBubbleTimer === 0) npc.counterBubbleText = '';
      }

      // SHY personality: turns shy-pink and steps slightly back when pigeon approaches closely
      if (
        pigeonPos &&
        npc.personality === 'SHY' &&
        npc.tier === 0 &&
        !npc.isSeated &&
        pigeonPos.y < 1.8
      ) {
        const pd = Math.hypot(pigeonPos.x - npc.position.x, pigeonPos.z - npc.position.z);
        if (pd < 2.8 && pd > 0.1) {
          if (npc.shyTimer <= 0) {
            npc.shyTimer = 1.6;
            syncEmotionVisuals(npc);
            if (manpu) manpu.spawnGloom(npc);
          }
          npc.position.x -= ((pigeonPos.x - npc.position.x) / pd) * 1.4 * dt;
          npc.position.z -= ((pigeonPos.z - npc.position.z) / pd) * 1.4 * dt;
        }
      }

      if (pigeonPos && pigeonDashing && npc.tier === 0 && npc.buzzCooldown <= 0) {
        const bd = Math.hypot(pigeonPos.x - npc.position.x, pigeonPos.z - npc.position.z);
        if (bd < 1.8 && pigeonPos.y < 2.2) {
          npc.buzzCooldown = 3.5;
          standUp(npc);
          interruptRoutine(npc);
          npc.state = NPC_STATE.ANNOYED;
          npc.annoyedTimer = 1.8;
          npc.gazeTargetPos.copy(pigeonPos);
          npc.hasGazeTarget = true;
          syncEmotionVisuals(npc);
          audio.playNpcAnnoyed();
        }
      }

      let nearestNeighborDist = Infinity;
      let nearestNeighbor = null;
      let nearestUninfected = null;
      let nearestUninfectedDist = Infinity;

      for (let j = 0; j < npcs.length; j++) {
        if (i === j) continue;
        const other = npcs[j];
        const d = Math.hypot(other.position.x - npc.position.x, other.position.z - npc.position.z);
        if (d < nearestNeighborDist) {
          nearestNeighborDist = d;
          nearestNeighbor = other;
        }
        if (other.tier === 0 && d < nearestUninfectedDist) {
          nearestUninfectedDist = d;
          nearestUninfected = other;
        }
      }

      if (npc.tier === 0 && npc.state === NPC_STATE.STROLL && !npc.isSeated) {
        for (let h = 0; h < hazards.length; h++) {
          const hz = hazards[h];
          const d = Math.hypot(npc.position.x - hz.x, npc.position.z - hz.z);
          const pullR = npc.personality === 'CURIOUS' ? hz.radius + 2.7 : hz.radius + 1.8;
          if (d < pullR) {
            interruptRoutine(npc);
            npc.state = NPC_STATE.CURIOUS;
            npc.curiousReason = 'trash';
            npc.curiousTimer = 3.2;
            npc.gazeTargetPos.set(hz.x, 0.5, hz.z);
            npc.hasGazeTarget = true;
            const ang = Math.atan2(npc.position.z - hz.z, npc.position.x - hz.x);
            npc.curiousTarget.set(
              hz.x + Math.cos(ang) * (hz.radius + 0.7),
              0,
              hz.z + Math.sin(ang) * (hz.radius + 0.7)
            );
            npc.path = [];
            syncEmotionVisuals(npc);
            break;
          }
        }
      }

      if (npc.tier > 0) {
        if (nearestNeighborDist > 5.8) {
          npc.isolatedTimer += dt;
          if (npc.isolatedTimer > 1.45) {
            npc.heat = Math.max(0, npc.heat - 12 * dt);
            if (npc.heat <= 12) {
              npc.tier -= 1;
              if (npc.tier === 0) {
                npc.state = NPC_STATE.STROLL;
                npc.heat = 0;
              } else {
                npc.heat = 58;
              }
              applyTierVisuals(npc);
              if (manpu) manpu.spawnGloom(npc);
            }
          }
        } else {
          npc.isolatedTimer = 0;
          npc.heat = Math.min(100, npc.heat + 6 * dt);
        }
      }

      if (npc.rushTimer > 0) {
        npc.rushTimer = Math.max(0, npc.rushTimer - dt);
        if (npc.rushTimer === 0) npc.rushTarget = null;
      }

      let moving = false;
      let moveSpeed = 1.65;

      if (npc.isStageSpeaker && !mayorFleeing) {
        moving = false;
      } else if (npc.tier === 0) {
        if (npc.isSeated) {
          moving = false;
        } else if (npc.rushTarget) {
          moveSpeed = 4.4;
          moving = followNavPath(npc, npc.rushTarget.x, npc.rushTarget.z, moveSpeed, dt, hazards);
          if (!moving) npc.rushTarget = null;
        } else if (npc.state === NPC_STATE.ANNOYED) {
          npc.annoyedTimer -= dt;
          if (npc.hasGazeTarget) {
            npc.facingYaw = Math.atan2(
              npc.gazeTargetPos.x - npc.position.x,
              npc.gazeTargetPos.z - npc.position.z
            );
          }
          if (npc.annoyedTimer <= 0) {
            npc.state = NPC_STATE.STROLL;
            npc.hasGazeTarget = false;
            syncEmotionVisuals(npc);
          }
        } else if (npc.state === NPC_STATE.CURIOUS) {
          npc.curiousTimer -= dt;
          moveSpeed = 2.75;
          const distToTarget = Math.hypot(
            npc.curiousTarget.x - npc.position.x,
            npc.curiousTarget.z - npc.position.z
          );
          if (distToTarget > 0.75) {
            moving = followNavPath(
              npc,
              npc.curiousTarget.x,
              npc.curiousTarget.z,
              moveSpeed,
              dt,
              hazards
            );
          } else {
            const lookYaw = Math.atan2(
              npc.curiousTarget.x - npc.position.x,
              npc.curiousTarget.z - npc.position.z
            );
            npc.facingYaw += (lookYaw - npc.facingYaw) * Math.min(1, dt * 6);
          }
          if (npc.curiousTimer <= 0) {
            npc.state = NPC_STATE.STROLL;
            npc.hasGazeTarget = false;
            syncEmotionVisuals(npc);
          }
        } else {
          // Predefined daily-life strolling routine via NavGrid A*
          moveSpeed = npc.routine === 'WATCH_PHONE' ? 1.1 : 1.7;
          moving = followNavPath(
            npc,
            npc.targetWaypoint.x,
            npc.targetWaypoint.z,
            moveSpeed,
            dt,
            hazards
          );
          if (!moving && repathsThisFrame < MAX_REPATHS_PER_FRAME) {
            repathsThisFrame += 1;
            const pt = pickZoneWaypoint(npc);
            npc.path = navGrid.findPath(npc.position.x, npc.position.z, pt.x, pt.z);
            npc.pathIndex = 0;
            npc.targetWaypoint.copy(pt);
          }
        }
      } else {
        const cfg = level.rumors[npc.tier];
        moveSpeed = cfg.speed;

        if (nearestUninfected) {
          npc.gazeTargetPos.set(nearestUninfected.position.x, 1.4, nearestUninfected.position.z);
          npc.hasGazeTarget = true;
        } else if (nearestNeighbor) {
          npc.gazeTargetPos.set(nearestNeighbor.position.x, 1.4, nearestNeighbor.position.z);
          npc.hasGazeTarget = true;
        }

        let crumbPause = false;
        if (npc.tier <= 2) {
          for (let c = 0; c < crumbs.length; c++) {
            if (crumbs[c].active) {
              const cd = Math.hypot(crumbs[c].position.x - npc.position.x, crumbs[c].position.z - npc.position.z);
              if (cd < 3.4) {
                crumbPause = true;
                break;
              }
            }
          }
        }

        if (crumbPause) moveSpeed *= 0.25;

        // Rush wedding guests to Capitol Rally OR CHATTY/Tier 2-4 seeks uninfected
        if (npc.rushTarget) {
          moving = followNavPath(
            npc,
            npc.rushTarget.x,
            npc.rushTarget.z,
            Math.max(moveSpeed, 4.7),
            dt,
            hazards
          );
          if (!moving) npc.rushTarget = null;
        } else if (
          (npc.personality === 'CHATTY' || npc.tier >= 2) &&
          nearestUninfected &&
          nearestUninfectedDist < 13.0
        ) {
          moving = followNavPath(
            npc,
            nearestUninfected.position.x,
            nearestUninfected.position.z,
            moveSpeed,
            dt,
            hazards
          );
        } else {
          moving = followNavPath(
            npc,
            npc.targetWaypoint.x,
            npc.targetWaypoint.z,
            moveSpeed,
            dt,
            hazards
          );
          if (!moving && repathsThisFrame < MAX_REPATHS_PER_FRAME) {
            repathsThisFrame += 1;
            const pt = pickZoneWaypoint(npc);
            npc.path = navGrid.findPath(npc.position.x, npc.position.z, pt.x, pt.z);
            npc.pathIndex = 0;
            npc.targetWaypoint.copy(pt);
          }
        }

        if (npc.tier >= 3 && npc.sweatCooldown <= 0) {
          npc.sweatCooldown = 0.55 + Math.random() * 0.35;
          particles.spawnSweatDrops(npc.position, 2);
        }

        if (npc.tier === 4 && npc.confettiCooldown <= 0) {
          npc.confettiCooldown = 1.05 + Math.random() * 0.45;
          particles.spawnConfetti(npc.position, 6);
        }

        if (!crumbPause && npc.spreadsUsed < npc.maxSpreads && npc.absorbDelay <= 0) {
          const baseRadius = npc.isChatterbox
            ? 5.8
            : npc.isWeddingVip
              ? 5.5
              : npc.personality === 'SHY'
                ? 2.4
                : npc.personality === 'CHATTY' || npc.personality === 'DRAMATIC'
                  ? 4.2
                  : 3.0;
          const tierBoostR = npc.tier >= 3 ? cfg.spreadRadius * 0.2 : 0;
          const effectiveSpreadR = Math.max(baseRadius, cfg.spreadRadius * 0.72 + tierBoostR);

          // Pull curious bystanders from farther away when Tier 3+
          if (npc.spreadCooldown <= 0 && npc.tier >= 3) {
            npc.spreadCooldown = 0.9;
            for (let j = 0; j < npcs.length; j++) {
              if (i === j) continue;
              const other = npcs[j];
              if (other.tier !== 0) continue;
              const d = Math.hypot(other.position.x - npc.position.x, other.position.z - npc.position.z);
              const pullR =
                other.personality === 'CURIOUS' ? cfg.curiousPullRadius * 1.5 : cfg.curiousPullRadius;
              if (d <= pullR && d > effectiveSpreadR) {
                standUp(other);
                interruptRoutine(other);
                other.state = NPC_STATE.CURIOUS;
                other.curiousTimer = 2.8;
                other.gazeTargetPos.set(npc.position.x, 1.4, npc.position.z);
                other.hasGazeTarget = true;
                other.curiousTarget.set(npc.position.x, 0, npc.position.z);
                other.path = [];
                syncEmotionVisuals(other);
              }
            }
          }

          // Active 0.6s face-to-face lean-in whisper beat before transferring rumor
          if (npc.whisperTarget) {
            const target = npc.whisperTarget;
            const dTarget = Math.hypot(
              target.position.x - npc.position.x,
              target.position.z - npc.position.z
            );
            const stillEligible =
              target.tier === 0 || (target.tier < npc.whisperTierToSend && dTarget <= 2.6);
            if (!stillEligible || dTarget > effectiveSpreadR + 1.1) {
              npc.whisperTarget = null;
              npc.whisperBeatTimer = 0;
            } else {
              npc.facingYaw = Math.atan2(
                target.position.x - npc.position.x,
                target.position.z - npc.position.z
              );
              npc.gazeTargetPos.set(target.position.x, 1.4, target.position.z);
              npc.hasGazeTarget = true;
              npc.whisperBeatTimer -= dt;
              if (npc.whisperBeatTimer <= 0) {
                const isVipSender = Boolean(npc.isChatterbox || npc.isWeddingVip);
                const result = setNpcTier(target, npc.whisperTierToSend, {
                  particles,
                  audio,
                  camera,
                  state,
                  ui,
                  source: 'chain',
                  fromVip: isVipSender,
                });
                npc.spreadsUsed += 1;
                npc.chatCooldown = 1.6;
                npc.whisperTarget = null;
                if (result === 'infected' || result === 'viral') {
                  npc.heat = Math.min(100, npc.heat + 12);
                } else if (result === false && target.tier >= npc.whisperTierToSend) {
                  // Escalate existing rumor gently
                  target.escalateCooldown = 3.2;
                  npc.escalateCooldown = 3.2;
                }
              }
            }
          } else if (npc.chatCooldown <= 0) {
            let bestCand = null;
            let bestDist = Infinity;
            let bestTier = 1;
            for (let j = 0; j < npcs.length; j++) {
              if (i === j) continue;
              const other = npcs[j];
              const d = Math.hypot(other.position.x - npc.position.x, other.position.z - npc.position.z);
              if (d > effectiveSpreadR) continue;

              if (other.tier === 0) {
                // Shy/Grumpy skeptics won't endlessly steal focus after scoffing at Tier 1 from normal NPCs
                if (
                  other.personality === 'GRUMPY' &&
                  npc.tier === 1 &&
                  !npc.isChatterbox &&
                  !npc.isWeddingVip &&
                  other.state === NPC_STATE.ANNOYED
                ) {
                  continue;
                }
                if (d < bestDist) {
                  bestDist = d;
                  bestCand = other;
                  bestTier = npc.tier >= 4 ? 3 : npc.tier >= 2 ? npc.tier - 1 : 1;
                }
              } else if (
                d <= 2.4 &&
                other.escalateCooldown <= 0 &&
                npc.escalateCooldown <= 0 &&
                other.tier < Math.min(4, Math.max(npc.tier, other.tier) + 1)
              ) {
                if (d < bestDist) {
                  bestDist = d;
                  bestCand = other;
                  bestTier = Math.min(4, Math.max(npc.tier, other.tier) + 1);
                }
              }
            }

            if (bestCand) {
              npc.whisperTarget = bestCand;
              npc.whisperBeatTimer = 0.6;
              npc.whisperTierToSend = bestTier;
            }
          }
        }
      }

      animateNpc(npc, i, moving, moveSpeed, dt, elapsed, hazards, halfW, minZ, maxZ, pigeonPos);

      if (npc.tier > 0) {
        infectedCount += 1;
        tierSum += npc.tier;
        heatSum += npc.heat;
        if (npc.tier > maxActiveTier) maxActiveTier = npc.tier;
      }
    }

    state.infectedCount = infectedCount;
    const countPct = npcs.length > 0 ? (infectedCount / npcs.length) * 100 : 0;
    const tierIntensityPct = npcs.length > 0 ? (tierSum / npcs.length) * 4.2 : 0;
    state.targetPanicPct = Math.min(100, Math.round(countPct * 0.9 + tierIntensityPct));
    state.rumorHeat = infectedCount > 0 ? Math.round(heatSum / infectedCount) : 0;

    // Synchronize Live Rumor Feed headline with highest active mutated rumor tier
    state.activeRumorTier = maxActiveTier;
    state.activeRumorText =
      maxActiveTier > 0 ? level.rumors[maxActiveTier].text : level.rumorSeed;
  }

  function triggerMayorFinale({ particles, audio, camera }) {
    const focal = level.hasPilotFinale ? pilotNpc : mayorNpc;
    if (!focal) return null;
    mayorFleeing = true;
    mayorFinaleBeat = 1;
    mayorPupilScale = 0.36;
    finaleBeat2Fired = false;
    finaleBeat5Fired = false;

    if (level.hasPilotFinale) {
      const pp = level.jumboJet.pilotPos;
      focal.position.set(pp.x, pp.y, pp.z);
      focal.facingYaw = -Math.PI * 0.45;
      focal.counterBubbleText = 'Wait... did they check my license?!';
    } else {
      const st = level.rallyStage;
      focal.position.set(st.podiumPos.x, st.height, st.podiumPos.z - 0.95);
      focal.facingYaw = 0;
      focal.counterBubbleText = 'Wait... are they talking about ME?!';
    }

    focal.rig.root.visible = true;
    focal.counterBubbleTimer = 2.0;
    if (focal.rig.sweatGroup) {
      focal.rig.sweatGroup.visible = true;
      focal.rig.sweatGroup.position.set(0.26, 0.44, 0.1);
      focal.rig.sweatGroup.scale.setScalar(1.3);
    }
    syncEmotionVisuals(focal);

    if (camera) camera.triggerFinaleFocus(focal.position);
    if (audio) audio.playAnimeSweatdrop();
    if (manpu) {
      manpu.spawnGloom(focal, { offsetY: 2.18, duration: 2.0 });
      manpu.spawnGhostSoul(focal, { offsetY: 1.62, duration: 1.6 });
    }
    return focal;
  }

  function triggerCakeSabotageShock(cakePos) {
    if (!manpu) return;
    let extraCount = 0;
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (npc.isWeddingVip) {
        manpu.spawnSteamPuffs(npc);
      } else if (
        extraCount < 2 &&
        Math.hypot(npc.position.x - cakePos.x, npc.position.z - cakePos.z) < 7.5
      ) {
        standUp(npc);
        manpu.spawnSteamPuffs(npc);
        extraCount += 1;
      }
    }
  }

  function updateFinale(dt, elapsed, finaleElapsed = 0, { particles, audio, camera, limoPos } = {}) {
    const halfW = level.plaza.width * 0.5 - level.plaza.boundaryPadding;
    const minZ = -level.plaza.depth * 0.5 + level.plaza.boundaryPadding;
    const maxZ = level.plaza.playableMaxZ || level.plaza.depth * 0.5 - level.plaza.boundaryPadding;
    const targetLimoX = limoPos ? limoPos.x : 35.5;
    const targetLimoZ = limoPos ? limoPos.z : -5.5;
    const doorX = targetLimoX - 1.75;
    const doorZ = targetLimoZ + 0.55;

    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (level.hasPilotFinale && npc === pilotNpc && mayorFleeing) {
        const tugX = limoPos ? limoPos.x : 24.5;
        const tugZ = limoPos ? limoPos.z : 6.5;
        const pp = level.jumboJet.pilotPos;
        if (finaleElapsed < 1.1) {
          // Beat 1 (0..1.1s): Freeze atop boarding stairs + anime sweatdrop + ghost soul
          mayorFinaleBeat = 1;
          mayorPupilScale = 0.36;
          npc.counterBubbleTimer = 1.0;
          npc.counterBubbleText = 'Wait... did they check my license?!';
          if (npc.rig.sweatGroup) {
            const p = finaleElapsed / 1.1;
            npc.rig.sweatGroup.visible = true;
            npc.rig.sweatGroup.position.set(0.26, 0.44 - p * 0.16, 0.1);
            npc.rig.sweatGroup.scale.setScalar(1.32);
          }
          animateNpc(npc, i, false, 0, dt, elapsed, [], halfW, minZ, maxZ, null);
        } else if (finaleElapsed < 2.2) {
          // Beat 2 (1.1..2.2s): Fling coffee & manual pages skyward, scramble down stairs
          mayorFinaleBeat = 2;
          mayorPupilScale = 1.0;
          if (!finaleBeat2Fired) {
            finaleBeat2Fired = true;
            npc.tier = 4;
            npc.state = NPC_STATE.TIER_4;
            npc.infectPopTimer = 0.45;
            if (npc.rig.pilotCupProp) npc.rig.pilotCupProp.visible = false;
            syncEmotionVisuals(npc);
            if (particles) {
              particles.spawnPaperFlurry(npc.position, 30);
              particles.spawnConfetti(npc.position, 24);
            }
            if (audio) audio.playMayorPanicFinale();
          }
          npc.counterBubbleTimer = 1.4;
          npc.counterBubbleText = 'MAYDAY!! CANCEL FLIGHT 101!!';
          const downT = Math.min(1, (finaleElapsed - 1.1) / 1.0);
          npc.position.set(
            THREE.MathUtils.lerp(pp.x, pp.x - 2.6, downT),
            THREE.MathUtils.lerp(pp.y, 0, downT),
            pp.z
          );
          npc.facingYaw = -Math.PI * 0.5;
          if (npc.rig.sweatGroup) {
            npc.rig.sweatGroup.visible = true;
            npc.rig.sweatGroup.position.set(0.26, 0.36 + Math.sin(elapsed * 16) * 0.03, 0.1);
          }
          animateNpc(npc, i, true, 5.2, dt, elapsed, [], halfW, minZ, maxZ, null);
        } else if (finaleElapsed < 4.2) {
          // Beat 3 (2.2..4.2s): Frantic tarmac sprint toward yellow Baggage Tug Cart
          mayorFinaleBeat = 3;
          npc.position.y = 0;
          npc.counterBubbleTimer = 1.4;
          npc.counterBubbleText = 'START THE TUG!! MOVE IT!!';
          const dx = tugX - npc.position.x;
          const dz = tugZ + 0.15 - npc.position.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.25) {
            const spd = 9.8;
            npc.position.x += (dx / d) * Math.min(d, spd * dt);
            npc.position.z += (dz / d) * Math.min(d, spd * dt);
            npc.facingYaw = Math.atan2(dx, dz);
          }
          if (npc.rig.sweatGroup) {
            npc.rig.sweatGroup.visible = true;
            npc.rig.sweatGroup.position.set(0.26, 0.37 + Math.sin(elapsed * 20) * 0.04, 0.1);
          }
          if (particles && npc.sweatCooldown <= 0) {
            npc.sweatCooldown = 0.26;
            particles.spawnSweatDrops(npc.position, 2);
          }
          animateNpc(npc, i, d > 0.25, 9.8, dt, elapsed, [], halfW, minZ, maxZ, null);
        } else {
          // Beats 4-5 (4.2..8.2s): Pilot rides in the yellow Tug Cart seat as it sputters & shoots south!
          mayorFinaleBeat = finaleElapsed < 6.2 ? 4 : 5;
          npc.position.set(tugX, 0.72, tugZ + 0.2);
          npc.facingYaw = 0;
          npc.isSeated = true;
          npc.counterBubbleTimer = finaleElapsed < 6.2 ? 1.0 : 1.5;
          npc.counterBubbleText = finaleElapsed < 6.2 ? 'HIT THE GAS!! GO!!' : 'SEE YA IN PIGEONVILLE!!';
          if (npc.rig.sweatGroup) {
            npc.rig.sweatGroup.visible = finaleElapsed < 6.2;
            npc.rig.sweatGroup.position.set(0.26, 0.38 + Math.sin(elapsed * 18) * 0.03, 0.1);
          }
          animateNpc(npc, i, false, 0, dt, elapsed, [], halfW, minZ, maxZ, null);
        }
        if (camera) {
          if (mayorFinaleBeat <= 2) {
            camera.setFinaleTarget(npc.position, -3.2, 3.6, 8.8);
          } else {
            camera.setFinaleTarget(npc.position, -7.2, 4.6, 10.2);
          }
        }
      } else if (npc === mayorNpc && mayorFleeing) {
        if (finaleElapsed < 0.8) {
          // Beat 1 (0.0 - 0.8s): Frozen realization + tiny pinprick pupils + sliding anime sweatdrop
          mayorFinaleBeat = 1;
          mayorPupilScale = 0.36;
          npc.counterBubbleTimer = 1.0;
          npc.counterBubbleText = 'Wait... are they talking about ME?!';
          if (npc.rig.sweatGroup) {
            const p = finaleElapsed / 0.8;
            npc.rig.sweatGroup.visible = true;
            npc.rig.sweatGroup.position.set(0.26, 0.44 - p * 0.16, 0.1);
            npc.rig.sweatGroup.scale.setScalar(1.32);
          }
          animateNpc(npc, i, false, 0, dt, elapsed, [], halfW, minZ, maxZ, null);
        } else if (finaleElapsed < 2.0) {
          // Beat 2 (0.8 - 2.0s): Stage meltdown, papers fly, confetti erupts
          mayorFinaleBeat = 2;
          mayorPupilScale = 1.0;
          if (!finaleBeat2Fired) {
            finaleBeat2Fired = true;
            npc.tier = 4;
            npc.state = NPC_STATE.TIER_4;
            npc.infectPopTimer = 0.45;
            syncEmotionVisuals(npc);
            if (particles) {
              particles.spawnPaperFlurry(npc.position, 28);
              particles.spawnConfetti(npc.position, 28);
            }
            if (audio) audio.playMayorPanicFinale();
          }
          npc.counterBubbleTimer = 1.5;
          npc.counterBubbleText = 'ABORT RALLY!! START THE LIMO!!';
          const hopBack = Math.min(1, (finaleElapsed - 0.8) / 0.45);
          npc.position.x = THREE.MathUtils.lerp(level.rallyStage.podiumPos.x, level.rallyStage.podiumPos.x + 1.4, hopBack);
          npc.position.z = THREE.MathUtils.lerp(level.rallyStage.podiumPos.z - 0.95, level.rallyStage.podiumPos.z - 2.2, hopBack);
          npc.facingYaw = Math.sin(elapsed * 9) * 0.25;
          if (npc.rig.sweatGroup) {
            npc.rig.sweatGroup.visible = true;
            npc.rig.sweatGroup.position.set(0.26, 0.36 + Math.sin(elapsed * 16) * 0.03, 0.1);
            npc.rig.sweatGroup.scale.setScalar(1.35);
          }
          animateNpc(npc, i, false, 0, dt, elapsed, [], halfW, minZ, maxZ, null);
        } else if (finaleElapsed < 4.1) {
          // Beat 3 (2.0 - 4.1s): Frantic escape sprint across East Plaza to parked Limo
          mayorFinaleBeat = 3;
          npc.counterBubbleTimer = 1.5;
          npc.counterBubbleText = 'MOVE!! OUT OF MY WAY!!';
          if (npc.position.y > 0) {
            npc.position.y = Math.max(0, npc.position.y - 3.8 * dt);
          }
          const dx = doorX - npc.position.x;
          const dz = doorZ - npc.position.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.25) {
            const spd = 7.6;
            npc.position.x += (dx / d) * Math.min(d, spd * dt);
            npc.position.z += (dz / d) * Math.min(d, spd * dt);
            npc.facingYaw = Math.atan2(dx, dz);
          }
          if (npc.rig.sweatGroup) {
            npc.rig.sweatGroup.visible = true;
            npc.rig.sweatGroup.position.set(0.26, 0.37 + Math.sin(elapsed * 20) * 0.04, 0.1);
            npc.rig.sweatGroup.scale.setScalar(1.35);
          }
          if (particles && npc.sweatCooldown <= 0) {
            npc.sweatCooldown = 0.28;
            particles.spawnSweatDrops(npc.position, 2);
          }
          animateNpc(npc, i, d > 0.25, 7.6, dt, elapsed, [], halfW, minZ, maxZ, null);
        } else if (finaleElapsed < 6.1) {
          // Beat 4 (4.1 - 6.1s): Yanking locked Limo door while driver panics
          mayorFinaleBeat = 4;
          npc.position.set(doorX, 0, doorZ);
          npc.facingYaw = Math.PI * 0.5;
          npc.counterBubbleTimer = 1.2;
          npc.counterBubbleText =
            finaleElapsed < 5.1 ? 'UNLOCK IT!! HURRY!!' : 'WHERE ARE THE KEYS?!';
          if (npc.rig.sweatGroup) {
            const slideLoop = ((finaleElapsed - 4.1) * 1.1) % 1;
            npc.rig.sweatGroup.visible = true;
            npc.rig.sweatGroup.position.set(0.26, 0.44 - slideLoop * 0.16, 0.1);
            npc.rig.sweatGroup.scale.setScalar(1.35 + Math.sin(elapsed * 14) * 0.14);
          }
          animateNpc(npc, i, false, 0, dt, elapsed, [], halfW, minZ, maxZ, null);
        } else {
          // Beat 5 (6.1 - 7.6s): Dives inside Limo!
          mayorFinaleBeat = 5;
          if (!finaleBeat5Fired) {
            finaleBeat5Fired = true;
            npc.rig.root.visible = false;
            npc.counterBubbleTimer = 0;
            npc.counterBubbleText = '';
            if (particles) particles.spawnImpactSparks({ x: doorX + 0.6, y: 0.9, z: doorZ }, 0xfacc15);
          }
        }
        if (camera && mayorFinaleBeat < 5) {
          if (mayorFinaleBeat <= 2) {
            camera.setFinaleTarget(npc.position, 1.8, 3.0, 8.0);
          } else {
            camera.setFinaleTarget(npc.position, -6.2, 4.2, 9.5);
          }
        }
      } else {
        animateNpc(npc, i, false, 0, dt, elapsed, [], halfW, minZ, maxZ, null);
      }
    }
  }

  function isMayorInfected() {
    const focal = level.hasPilotFinale ? pilotNpc : mayorNpc;
    return Boolean(focal && focal.tier > 0);
  }

  function dispose() {
    scene.remove(npcsRoot);
    for (const tex of Object.values(mouthTextures)) {
      tex.dispose();
    }
    for (let i = 0; i < npcs.length; i++) {
      const r = npcs[i].rig;
      r.shirtMat.dispose();
      r.mouthMat.dispose();
      r.statusRing.material.dispose();
      if (r.vipStar) r.vipStar.material.dispose();
      if (r.hpNoteSprite) r.hpNoteSprite.material.dispose();
      if (r.sweatGroup) {
        const seen = new Set();
        r.sweatGroup.traverse((c) => {
          if (c.material && !seen.has(c.material)) {
            seen.add(c.material);
            c.material.dispose();
          }
        });
      }
    }
  }

  reset();

  return {
    npcs,
    reset,
    whisperToNpc,
    broadcastActiveRumor,
    triggerCuriosity,
    triggerStartle,
    shooHeadPerch,
    findNearestCitizen,
    annoyByPlayer,
    teaseByRival,
    coolQuietWhispers,
    triggerMayorFinale,
    triggerCakeSabotageShock,
    updateFinale,
    isMayorInfected,
    updateTitleStroll,
    update,
    dispose,
  };
}
