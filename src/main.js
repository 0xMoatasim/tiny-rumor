import './style.css';
import * as THREE from 'three';
import {
  createGameState,
  GAME_PHASE,
  resetGameState,
  skipFinale,
  updateGameTimers,
} from './game/state.js';
import { createPlazaScene } from './game/scene.js';
import { createScenarioCamera } from './game/camera.js';
import { createPropsManager } from './game/props.js';
import { createPigeonPlayer } from './game/pigeon.js';
import { createNpcManager } from './game/npcs.js';
import { createRivalsManager } from './game/rivals.js';
import { createAudioEngine } from './game/audio.js';
import { createGameUI } from './game/ui.js';
import { createManpuSystem } from './game/manpu.js';
import { createMenuScene } from './game/menuScene.js';

const canvas = document.getElementById('game-canvas');
const gameRoot = document.getElementById('game-root');

const state = createGameState(0);
const sceneCtx = createPlazaScene(canvas, state.level);
const manpu = createManpuSystem(sceneCtx.scene);
const cameraCtrl = createScenarioCamera(window.innerWidth / window.innerHeight);
const pigeon = createPigeonPlayer(sceneCtx.scene, state.level, manpu);
const audio = createAudioEngine();

let propsMgr = createPropsManager(
  sceneCtx.scene,
  state.level,
  sceneCtx.sceneryObstacles,
  sceneCtx.sceneryPerches,
  manpu
);
let npcMgr = createNpcManager(
  sceneCtx.scene,
  state.level,
  propsMgr.navGrid,
  {
    cafeChairs: propsMgr.cafeChairs,
    benchSeats: propsMgr.benchSeats,
  },
  manpu
);
let rivalsMgr = createRivalsManager(sceneCtx.scene, state.level, propsMgr.navGrid, manpu);

let menuScene = null;
let menuLaunching = false;

function runMenuLaunch(actionFn) {
  if (menuLaunching) return;
  if (!menuScene || state.phase !== GAME_PHASE.MENU) {
    actionFn();
    return;
  }
  menuLaunching = true;
  canvas.style.cursor = 'crosshair';
  menuScene.startLaunch(() => {
    menuLaunching = false;
    actionFn();
  });
}

function pushHistoryScreen(screen) {
  try {
    if (window.history.state?.screen !== screen) {
      window.history.pushState({ screen }, '');
    }
  } catch {
    // Ignore restricted history contexts
  }
}

function replaceHistoryScreen(screen) {
  try {
    window.history.replaceState({ screen }, '');
  } catch {
    // Ignore restricted history contexts
  }
}

const ui = createGameUI({
  onStart: () => {
    audio.unlock({ playChime: true });
    runMenuLaunch(() => beginFromMenu());
  },
  onResume: () => {
    audio.unlock();
    runMenuLaunch(() => resumePausedRun());
  },
  onRestart: () => {
    audio.unlock();
    if (state.phase === GAME_PHASE.MENU) {
      runMenuLaunch(() => restartLevel(GAME_PHASE.PLAYING));
    } else {
      restartLevel(GAME_PHASE.PLAYING);
    }
  },
  onNewGame: () => {
    audio.unlock({ playChime: true });
    runMenuLaunch(() => switchLevel(0, GAME_PHASE.PLAYING));
  },
  onSelectLevel: (levelIdx, startImmediately) => {
    audio.unlock({ playChime: startImmediately });
    if (startImmediately && state.phase === GAME_PHASE.MENU) {
      runMenuLaunch(() => switchLevel(levelIdx, GAME_PHASE.PLAYING));
    } else {
      switchLevel(levelIdx, startImmediately ? GAME_PHASE.PLAYING : GAME_PHASE.MENU);
    }
  },
  onNextLevel: () => {
    audio.unlock({ playChime: true });
    switchLevel(state.levelIndex + 1, GAME_PHASE.PLAYING);
  },
  onToggleMute: () => {
    audio.unlock();
    return audio.toggleMute();
  },
  onEscapeMenu: () => {
    if (state.phase === GAME_PHASE.PLAYING) {
      returnToMainMenu(true);
      replaceHistoryScreen('menu');
    }
  },
  onEndMenu: () => {
    returnToMainMenu(false);
    replaceHistoryScreen('menu');
  },
  onMenuHoverReaction: (kind) => {
    if (menuScene) menuScene.setHoverReaction(kind);
  },
  onOpenModal: () => pushHistoryScreen('modal'),
  onCloseModal: () => {
    if (window.history.state?.screen === 'modal') {
      replaceHistoryScreen(state.phase === GAME_PHASE.MENU ? 'menu' : 'playing');
    }
  },
});

menuScene = createMenuScene({
  audio,
  onTitleLetterGag: (mode) => ui.setTitleLetterGag(mode),
});
cameraCtrl.setUiPulseHandler(ui.triggerPulse);
audio.setMenuMode(true);

// Browser Back-button protection: anchor sentinel + menu entry
replaceHistoryScreen('sentinel');
pushHistoryScreen('menu');

// Input & Cursor Tracking
const keys = new Set();
const mouseNdc = new THREE.Vector2(0, 0);
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const groundHit = new THREE.Vector3();
let hasGroundHit = false;
let isRightAiming = false;
let prevPhase = state.phase;

function switchLevel(levelIndex, nextPhase = GAME_PHASE.MENU) {
  ui.clearBubbles();
  manpu.clear();
  if (propsMgr) propsMgr.dispose();
  if (npcMgr) npcMgr.dispose();
  if (rivalsMgr) rivalsMgr.dispose();

  resetGameState(state, levelIndex, nextPhase);
  sceneCtx.loadLevel(state.level);
  pigeon.setLevel(state.level);
  audio.setLevelTheme(state.level.id);

  propsMgr = createPropsManager(
    sceneCtx.scene,
    state.level,
    sceneCtx.sceneryObstacles,
    sceneCtx.sceneryPerches,
    manpu
  );
  npcMgr = createNpcManager(
    sceneCtx.scene,
    state.level,
    propsMgr.navGrid,
    {
      cafeChairs: propsMgr.cafeChairs,
      benchSeats: propsMgr.benchSeats,
    },
    manpu
  );
  rivalsMgr = createRivalsManager(sceneCtx.scene, state.level, propsMgr.navGrid, manpu);

  pigeon.reset();
  cameraCtrl.reset(pigeon.position, 0, state.level.dioramaFocus);
  isRightAiming = false;
  prevPhase = state.phase;
  audio.setMenuMode(nextPhase === GAME_PHASE.MENU);
  audio.setMusicPlaying(nextPhase === GAME_PHASE.PLAYING);
  ui.refreshLevelSelect(state.levelIndex);
  if (nextPhase === GAME_PHASE.PLAYING) {
    menuScene.pauseAndReset();
    pushHistoryScreen('playing');
    ui.showToast(
      state.level.id === 3
        ? 'Level 3: Pop traveler Headphones [Left Click] & hijack Gate PA Mics!'
        : state.level.id === 2
          ? 'Level 2: Ruin the Wedding or hijack the Capitol Rally Mic!'
          : 'Right-Click a citizen to Whisper, or Right-Click ground to COO!'
    );
  }
}

function beginFromMenu() {
  menuScene.pauseAndReset();
  resetGameState(state, state.levelIndex, GAME_PHASE.PLAYING);
  sceneCtx.particles.clear();
  manpu.clear();
  propsMgr.reset();
  rivalsMgr.reset();
  npcMgr.reset();
  pigeon.reset();
  cameraCtrl.reset(pigeon.position, 0, state.level.dioramaFocus);
  isRightAiming = false;
  prevPhase = state.phase;
  audio.setMenuMode(false);
  audio.setLevelTheme(state.level.id);
  audio.setMusicPlaying(true);
  pushHistoryScreen('playing');
  ui.showToast(
    state.level.id === 3
      ? 'Knock Headphones off travelers & spin the Baggage Carousels!'
      : state.level.id === 2
        ? 'Crash the Wedding Cake & hijack the Live Rally Mic!'
        : 'Hold [Space] to soar! Right-Click citizens to Whisper or ground to COO!'
  );
}

function returnToMainMenu(preserveRun = true) {
  menuLaunching = false;
  keys.clear();
  isRightAiming = false;
  ui.clearBubbles();
  ui.closeModals(true);
  ui.showMenu();
  if (preserveRun && state.phase === GAME_PHASE.PLAYING) {
    state.pausedRun = true;
  } else {
    state.pausedRun = false;
  }
  state.phase = GAME_PHASE.MENU;
  prevPhase = GAME_PHASE.MENU;
  menuScene.resetGags();
  audio.setMenuMode(true);
  audio.setMusicPlaying(true);
}

function resumePausedRun() {
  if (!state.pausedRun) {
    beginFromMenu();
    return;
  }
  menuScene.pauseAndReset();
  keys.clear();
  isRightAiming = false;
  state.pausedRun = false;
  state.phase = GAME_PHASE.PLAYING;
  prevPhase = GAME_PHASE.PLAYING;
  audio.setMenuMode(false);
  audio.setMusicPlaying(true);
  pushHistoryScreen('playing');
}

function restartLevel(nextPhase = GAME_PHASE.PLAYING) {
  ui.clearBubbles();
  resetGameState(state, state.levelIndex, nextPhase);
  sceneCtx.particles.clear();
  manpu.clear();
  propsMgr.reset();
  rivalsMgr.reset();
  pigeon.reset();
  npcMgr.reset();
  cameraCtrl.reset(pigeon.position, 0, state.level.dioramaFocus);
  isRightAiming = false;
  prevPhase = state.phase;
  audio.setMenuMode(nextPhase === GAME_PHASE.MENU);
  audio.setLevelTheme(state.level.id);
  audio.setMusicPlaying(nextPhase === GAME_PHASE.PLAYING);
  ui.refreshLevelSelect(state.levelIndex);
  if (nextPhase === GAME_PHASE.PLAYING) {
    menuScene.pauseAndReset();
    pushHistoryScreen('playing');
    ui.showToast(
      state.level.id === 3
        ? 'Level 3 Restarted! Ground Flight 101 before boarding closes!'
        : state.level.id === 2
          ? 'Level 2 Restarted! Spread the Mayor rumor across both crowds!'
          : 'Right-Click a citizen to Whisper, or Right-Click ground to COO!'
    );
  }
}

window.addEventListener('popstate', () => {
  if (ui.isModalOpen()) {
    ui.closeModals(true);
    replaceHistoryScreen(state.phase === GAME_PHASE.MENU ? 'menu' : 'playing');
    return;
  }
  if (state.phase !== GAME_PHASE.MENU) {
    returnToMainMenu(state.phase === GAME_PHASE.PLAYING);
    replaceHistoryScreen('menu');
    return;
  }
  pushHistoryScreen('menu');
});

// Disable browser default right-click context menu for aiming
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
gameRoot.addEventListener('contextmenu', (e) => e.preventDefault());

function updateMouseRaycast(clientX, clientY) {
  mouseNdc.x = (clientX / window.innerWidth) * 2 - 1;
  mouseNdc.y = -(clientY / window.innerHeight) * 2 + 1;
  if (state.phase === GAME_PHASE.MENU) {
    menuScene.setMouseNdc(mouseNdc.x, mouseNdc.y);
    canvas.style.cursor = !menuLaunching && menuScene.isHoveringInteractive() ? 'pointer' : 'default';
  } else {
    canvas.style.cursor = 'crosshair';
  }
  cameraCtrl.setMouseNdc(mouseNdc.x, mouseNdc.y);
  raycaster.setFromCamera(mouseNdc, cameraCtrl.camera);
  hasGroundHit = raycaster.ray.intersectPlane(groundPlane, groundHit) !== null;
}

window.addEventListener('keydown', (e) => {
  audio.unlock();

  if (e.code === 'Escape') {
    e.preventDefault();
    if (ui.isModalOpen()) {
      ui.closeModals();
    } else if (state.phase === GAME_PHASE.PLAYING) {
      returnToMainMenu(true);
      replaceHistoryScreen('menu');
    } else if (
      state.phase === GAME_PHASE.VICTORY ||
      state.phase === GAME_PHASE.TIMEOUT ||
      state.phase === GAME_PHASE.FINALE
    ) {
      returnToMainMenu(false);
      replaceHistoryScreen('menu');
    }
    return;
  }

  if (e.code === 'KeyR' && state.phase !== GAME_PHASE.MENU) {
    e.preventDefault();
    restartLevel(GAME_PHASE.PLAYING);
    return;
  }

  if (e.code === 'KeyM') {
    ui.updateMuteIcon(audio.toggleMute());
    return;
  }

  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat && state.phase === GAME_PHASE.PLAYING) {
      pigeon.queueJump();
    } else if (!e.repeat && state.phase === GAME_PHASE.FINALE) {
      skipFinale(state);
    }
  }

  if (e.code === 'KeyF' && !e.repeat && state.phase === GAME_PHASE.PLAYING) {
    pigeon.triggerFlapDashBurst(sceneCtx.particles, audio, cameraCtrl);
  }

  keys.add(e.code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  keys.clear();
  isRightAiming = false;
});

window.addEventListener('pointermove', (e) => {
  updateMouseRaycast(e.clientX, e.clientY);
});

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (state.phase === GAME_PHASE.MENU) {
    if (e.button === 0 && !menuLaunching) {
      updateMouseRaycast(e.clientX, e.clientY);
      menuScene.handlePointerDown(mouseNdc.x, mouseNdc.y);
    }
    return;
  }
  if (state.phase !== GAME_PHASE.PLAYING) return;
  updateMouseRaycast(e.clientX, e.clientY);

  if (e.button === 0) {
    pigeon.triggerPeck({
      props: propsMgr,
      particles: sceneCtx.particles,
      camera: cameraCtrl,
      audio,
      npcs: npcMgr,
      state,
      ui,
      rivals: rivalsMgr,
      ambientLessonArea: sceneCtx.ambientLessonArea,
    });
  } else if (e.button === 2) {
    isRightAiming = true;
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.button === 2 && isRightAiming) {
    isRightAiming = false;
    if (state.phase === GAME_PHASE.PLAYING) {
      updateMouseRaycast(e.clientX, e.clientY);
      pigeon.updateAiming(true, hasGroundHit ? groundHit : null, npcMgr.npcs, state.elapsedTime);
      pigeon.fireAimedAction({
        particles: sceneCtx.particles,
        audio,
        camera: cameraCtrl,
        npcs: npcMgr,
        state,
        ui,
        rivals: rivalsMgr,
        props: propsMgr,
      });
    }
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    if (state.phase !== GAME_PHASE.PLAYING) return;
    e.preventDefault();
    cameraCtrl.addZoom(e.deltaY);
  },
  { passive: false }
);

window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  menuScene.setAspect(aspect);
  cameraCtrl.setAspect(aspect);
  sceneCtx.resize(window.innerWidth, window.innerHeight);
});

// Initialize menu & loop
ui.refreshLevelSelect(state.levelIndex);
cameraCtrl.reset(pigeon.position, 0, state.level.dioramaFocus);
let lastTime = performance.now();
let smoothDt = 1 / 60;
let idleClock = 0;

function tick(now) {
  requestAnimationFrame(tick);

  // 1) Clamp delta time <= 0.033s and smooth frame-time for camera math
  const rawDt = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(Math.max(rawDt, 0.0001), 0.033);
  smoothDt = smoothDt * 0.8 + dt * 0.2;
  idleClock += dt;

  const isPlaying = state.phase === GAME_PHASE.PLAYING;
  const isFinale = state.phase === GAME_PHASE.FINALE;
  const isMenu = state.phase === GAME_PHASE.MENU;

  // Isolated spoiler-free 3D studio rendering EXCLUSIVELY in Main Menu
  if (isMenu) {
    menuScene.update(smoothDt, idleClock);
    sceneCtx.renderer.render(menuScene.scene, menuScene.camera);
    ui.syncHud(state, dt);
    ui.clearBubbles();
    prevPhase = state.phase;
    return;
  }

  if (isPlaying) {
    // 2) Update pigeon FIRST (all ground/perch/wall collision clamping settles position)
    pigeon.update(dt, state.elapsedTime, {
      keys,
      cameraYaw: cameraCtrl.getYaw(),
      perches: propsMgr.perches,
      particles: sceneCtx.particles,
      audio,
      panicPct: state.panicPct,
      ui,
      npcs: npcMgr,
      props: propsMgr,
      camera: cameraCtrl,
      state,
      ambientLessonArea: sceneCtx.ambientLessonArea,
      mouseX: mouseNdc.x,
      mouseY: mouseNdc.y,
    });

    // 3) Update props, NPCs, rivals, and game timers
    const hazards = propsMgr.getActiveStinkHazards();
    propsMgr.update(dt, state.elapsedTime, pigeon.position, sceneCtx.particles);
    npcMgr.update(dt, state.elapsedTime, {
      hazards,
      particles: sceneCtx.particles,
      camera: cameraCtrl,
      audio,
      state,
      ui,
      pigeonPos: pigeon.position,
      pigeonDashing: keys.has('KeyF'),
      crumbs: rivalsMgr.getActiveCrumbs(),
    });
    rivalsMgr.update(dt, state.elapsedTime, {
      pigeon,
      props: propsMgr,
      npcs: npcMgr,
      particles: sceneCtx.particles,
      audio,
      ui,
      camera: cameraCtrl,
    });

    updateGameTimers(state, dt, { mayorInfected: npcMgr.isMayorInfected() });

    if (prevPhase === GAME_PHASE.PLAYING && state.phase === GAME_PHASE.FINALE) {
      audio.setMusicPlaying(false);
      audio.playDealWithItChord();
      npcMgr.triggerMayorFinale({
        particles: sceneCtx.particles,
        audio,
        camera: cameraCtrl,
      });
      ui.showToast(
        state.level.hasPilotFinale
          ? 'CAPTAIN WINGMAN REALIZED HIS LICENSE IS FAKE!!'
          : 'WAIT... THE MAYOR REALIZED EVERYTHING!!'
      );
    } else if (prevPhase === GAME_PHASE.PLAYING && state.phase === GAME_PHASE.VICTORY) {
      audio.setMusicPlaying(false);
      audio.playVictoryFanfare();
      audio.playDealWithItChord();
      sceneCtx.particles.spawnConfetti(pigeon.position, 32);
      sceneCtx.particles.spawnFeathers(pigeon.position, 4, null);
    } else if (prevPhase === GAME_PHASE.PLAYING && state.phase === GAME_PHASE.TIMEOUT) {
      audio.setMusicPlaying(false);
      audio.playTimeoutCue();
    }
    prevPhase = state.phase;
  } else if (isFinale) {
    const finaleElapsed = Math.max(0, state.finaleDuration - state.finaleTimer);
    propsMgr.update(dt, idleClock, null, sceneCtx.particles);
    if (state.level.hasPilotFinale) {
      propsMgr.updateFinaleTug(finaleElapsed, dt, sceneCtx.particles, audio, cameraCtrl);
    } else {
      propsMgr.updateFinaleLimo(finaleElapsed, dt, sceneCtx.particles, audio, cameraCtrl);
    }
    const escapePos = propsMgr.getLimoPosition();
    npcMgr.updateFinale(dt, idleClock, finaleElapsed, {
      particles: sceneCtx.particles,
      audio,
      camera: cameraCtrl,
      limoPos: escapePos,
    });
    const escapeBeatStart = state.level.hasPilotFinale ? 6.2 : 6.1;
    if (finaleElapsed >= escapeBeatStart && escapePos) {
      cameraCtrl.setFinaleTarget(escapePos, -7.8, 4.8, 10.5);
    }
    pigeon.setVictoryPose(idleClock);
    updateGameTimers(state, dt, { mayorInfected: true });
    if (prevPhase === GAME_PHASE.FINALE && state.phase === GAME_PHASE.VICTORY) {
      if (state.level.hasPilotFinale) propsMgr.flipDepartureBoard(audio);
      audio.playVictoryFanfare();
      sceneCtx.particles.spawnConfetti(pigeon.position, 32);
      sceneCtx.particles.spawnFeathers(pigeon.position, 4, null);
    }
    prevPhase = state.phase;
  } else {
    propsMgr.update(dt, idleClock, null, sceneCtx.particles);
    if (prevPhase === GAME_PHASE.FINALE && state.phase === GAME_PHASE.VICTORY) {
      if (state.level.hasPilotFinale) propsMgr.flipDepartureBoard(audio);
      audio.playVictoryFanfare();
      sceneCtx.particles.spawnConfetti(pigeon.position, 32);
      sceneCtx.particles.spawnFeathers(pigeon.position, 4, null);
    }
    if (state.phase === GAME_PHASE.VICTORY) {
      pigeon.setVictoryPose(idleClock);
    }
    prevPhase = state.phase;
  }

  // 4) Update camera LAST reading pigeon's final settled coordinates for this frame
  const inInterior = isPlaying && Boolean(propsMgr.isPointInInterior(pigeon.position));
  cameraCtrl.update(smoothDt, {
    targetPos: pigeon.position,
    panicPct: state.panicPct,
    keys,
    isTitle: false,
    isFinale,
    inInterior,
    elapsed: idleClock,
  });

  cameraCtrl.camera.updateMatrixWorld(true);

  if (isPlaying) {
    if (isRightAiming) {
      raycaster.setFromCamera(mouseNdc, cameraCtrl.camera);
      hasGroundHit = raycaster.ray.intersectPlane(groundPlane, groundHit) !== null;
    }
    pigeon.updateAiming(
      isRightAiming,
      hasGroundHit ? groundHit : null,
      npcMgr.npcs,
      state.elapsedTime
    );
  }

  // Pass passive panic ratio to decoupled hardware-clock audio scheduler
  audio.setPanicRatio(state.panicPct / 100);

  // 5) Update manpu billboards, render scene and project 2D UI bubbles AFTER camera matrix is updated
  manpu.update(smoothDt, cameraCtrl.camera);
  sceneCtx.updateMood(dt, idleClock, state.panicPct);
  sceneCtx.renderer.render(sceneCtx.scene, cameraCtrl.camera);
  ui.syncHud(state, dt);
  const driverBubble = propsMgr.getLimoDriverBubble();
  ui.updateBubbles(
    npcMgr.npcs,
    rivalsMgr.getActiveBubbleActors(),
    cameraCtrl.camera,
    pigeon.position,
    state,
    driverBubble ? [driverBubble] : []
  );
}

requestAnimationFrame(tick);
