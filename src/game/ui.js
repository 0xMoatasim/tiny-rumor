import * as THREE from 'three';
import { GAME_PHASE, loadBestRecord } from './state.js';
import { LEVELS } from './levels.js';

/**
 * Comic HUD with synchronized SCORE, Live Rumor Feed tracker,
 * capped 60 FPS NPC speech/emotion bubbles, Level Select, and Score Receipt Card.
 */
export function createGameUI({
  onStart,
  onResume,
  onRestart,
  onNewGame,
  onSelectLevel,
  onNextLevel,
  onToggleMute,
  onEscapeMenu,
  onEndMenu,
  onMenuHoverReaction,
  onOpenModal,
  onCloseModal,
}) {
  const hudTop = document.getElementById('hud-top');
  const hudControls = document.getElementById('hud-controls');
  const hudEscPill = document.getElementById('hud-esc-pill');
  const worldBubbles = document.getElementById('world-bubbles');

  const levelSubtitleEl = document.getElementById('hud-level-subtitle');
  const levelNameEl = document.getElementById('hud-level-name');
  const rumorPanelEl = document.getElementById('hud-rumor-panel');
  const rumorPillEl = document.getElementById('hud-rumor-pill');
  const rumorTierTagEl = document.getElementById('hud-rumor-tier-tag');
  const rumorSeedEl = document.getElementById('hud-rumor-seed');
  const scoreEl = document.getElementById('hud-score');
  const scoreBoxEl = scoreEl ? scoreEl.closest('.score-box') : null;
  const offenseEl = document.getElementById('hud-offense');
  const infectedCountEl = document.getElementById('hud-infected-count');
  const npcTotalEl = document.getElementById('hud-npc-total');
  const targetCountEl = document.getElementById('hud-target-count');
  const panicPctEl = document.getElementById('hud-panic-pct');
  const panicFillEl = document.getElementById('hud-panic-fill');
  const heatPillEl = document.getElementById('hud-heat-pill');
  const timerBoxEl = document.getElementById('hud-timer-box');
  const timerEl = document.getElementById('hud-timer');
  const btnMute = document.getElementById('btn-mute');
  const menuBtnMute = document.getElementById('menu-btn-mute');
  const toastEl = document.getElementById('action-toast');
  const finaleSkipPill = document.getElementById('finale-skip-pill');

  const overlayMenu = document.getElementById('overlay-menu');
  const overlayEnd = document.getElementById('overlay-end');
  const menuGagR = document.getElementById('menu-gag-r');
  const btnPlay = document.getElementById('btn-play');
  const btnResume = document.getElementById('btn-resume');
  const btnMenuRestart = document.getElementById('btn-menu-restart');
  const btnNewGame = document.getElementById('btn-new-game');
  const btnOpenControls = document.getElementById('btn-open-controls');
  const btnOpenChapters = document.getElementById('btn-open-chapters');
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalControls = document.getElementById('modal-controls');
  const modalChapters = document.getElementById('modal-chapters');
  const btnRestart = document.getElementById('btn-restart');
  const btnNextLevel = document.getElementById('btn-next-level');
  const btnEndMenu = document.getElementById('btn-end-menu');
  const endCampaignBadge = document.getElementById('end-campaign-badge');
  const levelPills = Array.from(document.querySelectorAll('.level-pill, .chapter-row'));

  const endKicker = document.getElementById('end-kicker');
  const endHeading = document.getElementById('end-heading');
  const endRankWrap = document.getElementById('end-rank-wrap');
  const endRank = document.getElementById('end-rank');
  const endRankTitle = document.getElementById('end-rank-title');
  const endRankTip = document.getElementById('end-rank-tip');
  const endBestPill = document.getElementById('end-best-pill');
  const receiptCitizensLabel = document.getElementById('receipt-citizens-label');
  const receiptCitizensVal = document.getElementById('receipt-citizens-val');
  const receiptChaosVal = document.getElementById('receipt-chaos-val');
  const receiptSpeedLabel = document.getElementById('receipt-speed-label');
  const receiptSpeedVal = document.getElementById('receipt-speed-val');
  const receiptCleanRow = document.getElementById('receipt-clean-row');
  const receiptCleanLabel = document.getElementById('receipt-clean-label');
  const receiptCleanVal = document.getElementById('receipt-clean-val');
  const receiptPar = document.getElementById('receipt-par');
  const receiptFinal = document.getElementById('receipt-final');
  const endSummary = document.getElementById('end-summary');
  const endInfected = document.getElementById('end-infected');
  const endTime = document.getElementById('end-time');
  const endPanic = document.getElementById('end-panic');

  let menuFadeTimer = 0;
  let menuFadingOut = false;

  function fadeOutMenu() {
    closeModals(true);
    menuFadingOut = true;
    menuFadeTimer = 0.28;
    overlayMenu.classList.add('fading-out');
  }

  function showMenu() {
    menuFadingOut = false;
    menuFadeTimer = 0;
    overlayMenu.classList.remove('hidden', 'fading-out');
  }

  function isModalOpen() {
    return !modalBackdrop.classList.contains('hidden');
  }

  function openModal(kind) {
    modalBackdrop.classList.remove('hidden');
    modalControls.classList.toggle('hidden', kind !== 'controls');
    modalChapters.classList.toggle('hidden', kind !== 'chapters');
    if (onOpenModal) onOpenModal(kind);
  }

  function closeModals(silent = false) {
    const wasOpen = isModalOpen();
    modalBackdrop.classList.add('hidden');
    modalControls.classList.add('hidden');
    modalChapters.classList.add('hidden');
    if (wasOpen && !silent && onCloseModal) onCloseModal();
  }

  function setTitleLetterGag(mode) {
    if (!menuGagR) return;
    menuGagR.classList.toggle('tilted', mode === 'tilt');
  }

  const bindHover = (el, kind) => {
    if (!el || !onMenuHoverReaction) return;
    el.addEventListener('pointerenter', () => onMenuHoverReaction(kind));
    el.addEventListener('pointerleave', () => onMenuHoverReaction(null));
  };
  bindHover(btnPlay, 'play');
  bindHover(btnResume, 'play');
  bindHover(btnOpenControls, 'controls');
  bindHover(btnOpenChapters, 'chapters');
  bindHover(menuBtnMute, 'sound');

  btnPlay.addEventListener('click', () => {
    fadeOutMenu();
    onStart();
  });
  btnResume.addEventListener('click', () => {
    fadeOutMenu();
    if (onResume) onResume();
  });
  btnMenuRestart.addEventListener('click', () => {
    fadeOutMenu();
    onRestart();
  });
  btnNewGame.addEventListener('click', () => {
    fadeOutMenu();
    if (onNewGame) onNewGame();
  });

  btnOpenControls.addEventListener('click', () => openModal('controls'));
  btnOpenChapters.addEventListener('click', () => openModal('chapters'));
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop || e.target.closest('[data-close-modal="true"]')) {
      closeModals();
    }
  });

  if (hudEscPill) {
    hudEscPill.addEventListener('click', () => {
      if (onEscapeMenu) onEscapeMenu();
    });
  }

  btnRestart.addEventListener('click', () => onRestart());
  btnNextLevel.addEventListener('click', () => onNextLevel && onNextLevel());
  if (btnEndMenu) {
    btnEndMenu.addEventListener('click', () => onEndMenu && onEndMenu());
  }

  const handleMuteClick = () => {
    const muted = onToggleMute();
    updateMuteIcon(muted);
  };
  btnMute.addEventListener('click', handleMuteClick);
  if (menuBtnMute) menuBtnMute.addEventListener('click', handleMuteClick);

  for (const pill of levelPills) {
    pill.addEventListener('click', () => {
      const idx = Number(pill.dataset.level || 0);
      const isFromMenuChapter = Boolean(pill.closest('#modal-chapters'));
      const isFromEnd = Boolean(pill.closest('#end-level-select'));
      if (isFromMenuChapter) fadeOutMenu();
      if (onSelectLevel) onSelectLevel(idx, isFromEnd || isFromMenuChapter);
    });
  }

  function refreshLevelSelect(activeIndex = 0) {
    for (const pill of levelPills) {
      const idx = Number(pill.dataset.level || 0);
      pill.classList.toggle('active', idx === activeIndex);
    }
    for (let i = 0; i < LEVELS.length; i++) {
      const rec = loadBestRecord(LEVELS[i].id);
      const gradeText = rec ? rec.bestGrade : '';
      const tBadge = document.getElementById(`title-grade-${i}`);
      const eBadge = document.getElementById(`end-grade-${i}`);
      if (tBadge) tBadge.textContent = gradeText;
      if (eBadge) eBadge.textContent = gradeText;
    }
  }

  function updateMuteIcon(muted) {
    const icon = muted ? '🔇' : '🔊';
    btnMute.textContent = icon;
    if (menuBtnMute) menuBtnMute.textContent = icon;
  }

  // Capped pooled DOM bubbles (10 max active speakers/dots) for 60 FPS with 50+ NPCs
  const MAX_SPEECH_BUBBLES = 10;
  const MAX_EMOTION_DOTS = 10;
  const MAX_RIVAL_BUBBLES = 4;
  const MAX_SCORE_POPUPS = 12;

  const speechPool = [];
  for (let i = 0; i < MAX_SPEECH_BUBBLES; i++) {
    const wrap = document.createElement('div');
    wrap.className = 'bubble-node';
    const inner = document.createElement('div');
    inner.className = 'speech-bubble';
    wrap.appendChild(inner);
    worldBubbles.appendChild(wrap);
    speechPool.push({ wrap, inner });
  }

  const dotPool = [];
  for (let i = 0; i < MAX_EMOTION_DOTS; i++) {
    const wrap = document.createElement('div');
    wrap.className = 'bubble-node';
    const inner = document.createElement('div');
    inner.className = 'emotion-dot';
    wrap.appendChild(inner);
    worldBubbles.appendChild(wrap);
    dotPool.push({ wrap, inner });
  }

  const rivalPool = [];
  for (let i = 0; i < MAX_RIVAL_BUBBLES; i++) {
    const wrap = document.createElement('div');
    wrap.className = 'bubble-node';
    const inner = document.createElement('div');
    inner.className = 'speech-bubble rival-bubble';
    wrap.appendChild(inner);
    worldBubbles.appendChild(wrap);
    rivalPool.push({ wrap, inner });
  }

  const popupPool = [];
  for (let i = 0; i < MAX_SCORE_POPUPS; i++) {
    const wrap = document.createElement('div');
    wrap.className = 'bubble-node';
    const inner = document.createElement('div');
    inner.className = 'score-popup';
    wrap.appendChild(inner);
    worldBubbles.appendChild(wrap);
    popupPool.push({ wrap, inner });
  }

  let toastTimer = 0;
  const projVec = new THREE.Vector3();
  const popVec = new THREE.Vector3();

  function showToast(text, duration = 2.1) {
    toastEl.textContent = text;
    toastEl.classList.add('visible');
    toastTimer = duration;
  }

  function triggerPulse(uiTarget) {
    const el = uiTarget === 'rumor' ? rumorPanelEl : uiTarget === 'score' ? scoreBoxEl : null;
    const cls = uiTarget === 'rumor' ? 'ui-rumor-pulse' : 'ui-offense-shake';
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function clearBubbles() {
    for (const item of speechPool) item.wrap.style.display = 'none';
    for (const item of dotPool) item.wrap.style.display = 'none';
    for (const item of rivalPool) item.wrap.style.display = 'none';
    for (const item of popupPool) item.wrap.style.display = 'none';
  }

  const TIER_TAGS = ['SEED', 'TIER 1 WHISPER', 'TIER 2 GOSSIP', 'TIER 3 CONSPIRACY', 'TIER 4 HYSTERIA'];
  const TIER_COLORS = ['#ffd84d', '#facc15', '#fb923c', '#ef4444', '#c026d3'];

  function syncHud(state, dt) {
    if (toastTimer > 0) {
      toastTimer = Math.max(0, toastTimer - dt);
      if (toastTimer === 0) toastEl.classList.remove('visible');
    }

    if (menuFadeTimer > 0) {
      menuFadeTimer = Math.max(0, menuFadeTimer - dt);
      if (menuFadeTimer === 0) {
        overlayMenu.classList.remove('fading-out');
        overlayMenu.classList.add('hidden');
      }
    }

    const level = state.level;
    levelSubtitleEl.textContent = `${level.subtitle.split('•')[0].trim()} • Live Rumor Feed`;
    levelNameEl.textContent = level.name;

    // Live Rumor Feed tracker mutating with active highest rumor tier
    const rTier = state.activeRumorTier || 0;
    rumorTierTagEl.textContent = TIER_TAGS[rTier] || 'SEED';
    rumorTierTagEl.style.background = TIER_COLORS[rTier] || '#ffd84d';
    rumorTierTagEl.style.color = rTier >= 3 ? '#ffffff' : '#1b1726';
    rumorSeedEl.textContent = `"${state.activeRumorText || level.rumorSeed}"`;
    rumorPillEl.className = `rumor-seed-pill${rTier > 0 ? ` tier-${rTier}` : ''}`;

    // Flat Score & subtle OFFENSES indicator (only when > 0)
    scoreEl.textContent = Math.round(state.displayScore).toLocaleString();
    if (state.offenseCount > 0) {
      offenseEl.textContent = `OFFENSES: ${state.offenseCount}`;
      offenseEl.classList.remove('hidden');
    } else {
      offenseEl.classList.add('hidden');
    }

    const isMenu = state.phase === GAME_PHASE.MENU;
    const isPlaying = state.phase === GAME_PHASE.PLAYING;
    const isFinale = state.phase === GAME_PHASE.FINALE;
    const isEnded = state.phase === GAME_PHASE.VICTORY || state.phase === GAME_PHASE.TIMEOUT;
    const shownInfected =
      (isEnded || isFinale) && state.finalInfectedCount != null
        ? state.finalInfectedCount
        : state.infectedCount;

    npcTotalEl.textContent = String(state.totalNpcs);
    targetCountEl.textContent = String(state.targetInfected);
    infectedCountEl.textContent = String(shownInfected);

    const roundedPanic = Math.round(state.panicPct);
    panicPctEl.textContent = `${roundedPanic}%`;
    panicFillEl.style.width = `${roundedPanic}%`;
    heatPillEl.textContent = `HEAT ${state.rumorHeat}%`;

    const ceilTime = Math.ceil(state.timeRemaining);
    timerEl.textContent = `${ceilTime}s`;
    timerBoxEl.classList.toggle('urgent', state.phase === GAME_PHASE.PLAYING && ceilTime <= 10);

    if (isMenu) {
      if (!menuFadingOut) {
        menuFadeTimer = 0;
        overlayMenu.classList.remove('hidden', 'fading-out');
      }
      const showResume = Boolean(state.pausedRun);
      btnPlay.classList.toggle('hidden', showResume);
      btnResume.classList.toggle('hidden', !showResume);
      btnMenuRestart.classList.toggle('hidden', !showResume);
      btnNewGame.classList.toggle('hidden', !showResume);
    } else {
      menuFadingOut = false;
      if (menuFadeTimer <= 0) {
        overlayMenu.classList.add('hidden');
      }
    }

    overlayEnd.classList.toggle('hidden', !isEnded);
    hudTop.classList.toggle('hud-hidden', !(isPlaying || isFinale));
    hudControls.classList.toggle('hud-hidden', !isPlaying);
    if (hudEscPill) hudEscPill.classList.toggle('hidden', !isPlaying);
    if (finaleSkipPill) finaleSkipPill.classList.toggle('hidden', !isFinale);

    if (isEnded) {
      const won = state.phase === GAME_PHASE.VICTORY;
      const grade = state.rank || (won ? 'C' : 'F');
      const parScore = level.parScore || 2200;
      const finalScore = Math.round(state.score);

      btnNextLevel.classList.toggle('hidden', !(won && state.levelIndex < LEVELS.length - 1));
      if (endCampaignBadge) {
        endCampaignBadge.classList.toggle(
          'hidden',
          !(won && state.levelIndex === LEVELS.length - 1)
        );
      }
      refreshLevelSelect(state.levelIndex);

      endKicker.textContent = won
        ? state.level.id === 3
          ? 'FLIGHT 101 HEADED TO PIGEONVILLE!'
          : 'TOWN SQUARE IN TOTAL CHAOS!'
        : 'RUMOR FIZZLED OUT!';
      endHeading.textContent = won
        ? state.level.id === 3
          ? 'TERMINAL IN HYSTERIA!'
          : 'TOWN IN HYSTERIA!'
        : 'TIME UP!';
      endRankWrap.classList.remove('hidden');
      endRank.textContent = grade;
      endRank.className = `rank-badge rank-${grade.toLowerCase()}`;
      endRankTitle.textContent = state.rankTitle || (won ? 'Clumsy Bird' : 'Rumor Fizzled');

      if (!won) {
        endRankTip.textContent = `Reach ${state.targetInfected} townsfolk before time runs out!`;
      } else if (grade === 'S') {
        endRankTip.textContent = 'Flawless mischief — zero bullying!';
      } else if (state.offenseCount >= 3) {
        endRankTip.textContent = 'Too many offenses — avoid pecking peaceful folks!';
      } else if (finalScore >= parScore && state.offenseCount > 0) {
        endRankTip.textContent = 'Score hit S target! Finish with 0 offenses for S.';
      } else {
        const deficit = Math.max(1, parScore - finalScore);
        endRankTip.textContent = `Earn ${deficit.toLocaleString()} more pts with 0 offenses for S.`;
      }

      if (state.bestRecord) {
        endBestPill.textContent = state.isNewBest
          ? `NEW BEST! ${state.bestRecord.bestScore.toLocaleString()} (${state.bestRecord.bestGrade})`
          : `BEST: ${state.bestRecord.bestScore.toLocaleString()} (${state.bestRecord.bestGrade})`;
        endBestPill.classList.toggle('is-new', Boolean(state.isNewBest));
        endBestPill.classList.remove('hidden');
      } else {
        endBestPill.classList.add('hidden');
      }

      receiptCitizensLabel.textContent = `Townsfolk Panicked (${state.citizenCount} × 100)`;
      receiptCitizensVal.textContent = `+${state.citizenPoints.toLocaleString()}`;
      receiptChaosVal.textContent = `+${state.chaosBonusPoints.toLocaleString()}`;
      receiptSpeedLabel.textContent = `Speed Bonus (${state.speedBonusSeconds}s left × 10)`;
      receiptSpeedVal.textContent = `+${state.speedBonus.toLocaleString()}`;

      if (state.offenseCount > 0) {
        receiptCleanRow.className = 'receipt-row receipt-offense';
        receiptCleanLabel.textContent = `Offense Penalties (${state.offenseCount} × -100)`;
        receiptCleanVal.textContent = `-${state.penaltyTotal.toLocaleString()}`;
      } else {
        receiptCleanRow.className = 'receipt-row receipt-clean';
        receiptCleanLabel.textContent = 'Clean Run Bonus';
        receiptCleanVal.textContent = `+${state.cleanBonus.toLocaleString()}`;
      }

      receiptPar.textContent = `(Target for S: ${parScore.toLocaleString()})`;
      receiptFinal.textContent = finalScore.toLocaleString();

      if (won) {
        const offenseText = `${state.offenseCount} ${state.offenseCount === 1 ? 'offense' : 'offenses'}`;
        const defensePart =
          state.defenseCount > 0
            ? `${state.defenseCount} clean ${state.defenseCount === 1 ? 'defense' : 'defenses'}, `
            : '';
        endSummary.textContent = `You panicked ${shownInfected} townsfolk in ${state.elapsedTime.toFixed(1)}s (${defensePart}${offenseText}).`;
      } else {
        endSummary.textContent = `Reached ${shownInfected}/${state.targetInfected} townsfolk before the square calmed down. Herd crowds closer together!`;
      }

      endInfected.textContent = `${shownInfected} / ${state.totalNpcs}`;
      endTime.textContent = `${state.elapsedTime.toFixed(1)}s`;
      endPanic.textContent = `${roundedPanic}%`;
    }
  }

  function projectToScreen(worldPos, camera, viewW, viewH) {
    projVec.copy(worldPos).project(camera);
    if (projVec.z > 1 || projVec.z < -1) return null;
    const x = Math.round((projVec.x * 0.5 + 0.5) * viewW);
    const y = Math.round((-projVec.y * 0.5 + 0.5) * viewH);
    if (x < -40 || x > viewW + 40 || y < 30 || y > viewH + 20) return null;
    return { x, y };
  }

  function updateBubbles(npcs, rivalActors, camera, pigeonPos, state, extraBubbles = []) {
    if (state.phase !== GAME_PHASE.PLAYING && state.phase !== GAME_PHASE.FINALE) {
      clearBubbles();
      return;
    }

    camera.updateMatrixWorld();

    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    const speechCandidates = [];
    const dotCandidates = [];

    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      const hasCounter = npc.counterBubbleTimer > 0 && npc.counterBubbleText;
      const hasEmotionDot = Boolean(npc.emotionColor);

      if (!hasCounter && npc.tier === 0 && !hasEmotionDot) {
        continue;
      }

      const scr = projectToScreen(npc.headWorldPos, camera, viewW, viewH);
      if (!scr) continue;
      const distToPigeon = Math.hypot(npc.position.x - pigeonPos.x, npc.position.z - pigeonPos.z);

      if (hasCounter) {
        speechCandidates.push({
          text: npc.counterBubbleText,
          cls: 'speech-bubble rival-bubble',
          x: scr.x,
          y: scr.y,
          score: 95 - distToPigeon,
        });
      } else if (npc.tier > 0) {
        const score = npc.tier * 25 + (npc.lastUpdatedAt || 0) * 2 - distToPigeon;
        speechCandidates.push({
          text: npc.speechText,
          cls: `speech-bubble tier-${npc.tier}`,
          x: scr.x,
          y: scr.y,
          score,
        });
      }

      // Minimal color-coded emotion dot above head whenever emotion flares
      if (hasEmotionDot) {
        dotCandidates.push({
          color: npc.emotionColor,
          x: scr.x,
          y: npc.tier > 0 || hasCounter ? scr.y - 44 : scr.y,
          score: (npc.tier + 1) * 15 - distToPigeon,
        });
      }
    }

    speechCandidates.sort((a, b) => b.score - a.score);
    dotCandidates.sort((a, b) => b.score - a.score);

    for (let i = 0; i < MAX_SPEECH_BUBBLES; i++) {
      const node = speechPool[i];
      const cand = speechCandidates[i];
      if (!cand) {
        node.wrap.style.display = 'none';
        continue;
      }
      node.wrap.style.display = 'block';
      node.wrap.style.transform = `translate3d(${cand.x}px, ${cand.y}px, 0)`;
      if (node.inner.textContent !== cand.text) node.inner.textContent = cand.text;
      if (node.inner.className !== cand.cls) node.inner.className = cand.cls;
    }

    for (let i = 0; i < MAX_EMOTION_DOTS; i++) {
      const node = dotPool[i];
      const cand = dotCandidates[i];
      if (!cand) {
        node.wrap.style.display = 'none';
        continue;
      }
      node.wrap.style.display = 'block';
      node.wrap.style.transform = `translate3d(${cand.x}px, ${cand.y}px, 0)`;
      if (node.inner.style.backgroundColor !== cand.color) {
        node.inner.style.backgroundColor = cand.color;
        node.inner.style.color = cand.color;
      }
    }

    // Rival Animal / Granny / Chauffeur Bubbles
    const allRivals = extraBubbles.length > 0 ? rivalActors.concat(extraBubbles) : rivalActors;
    let rUsed = 0;
    for (let i = 0; i < allRivals.length && rUsed < MAX_RIVAL_BUBBLES; i++) {
      const actor = allRivals[i];
      if (!actor.bubbleText) continue;
      const scr = projectToScreen(actor.headWorldPos, camera, viewW, viewH);
      if (!scr) continue;
      const node = rivalPool[rUsed++];
      node.wrap.style.display = 'block';
      node.wrap.style.transform = `translate3d(${scr.x}px, ${scr.y}px, 0)`;
      if (node.inner.textContent !== actor.bubbleText) node.inner.textContent = actor.bubbleText;
    }
    for (let i = rUsed; i < MAX_RIVAL_BUBBLES; i++) {
      rivalPool[i].wrap.style.display = 'none';
    }

    // Floating world-space Score Popups (+100 Whisper, +150 Gossip Chain, etc.)
    let pUsed = 0;
    for (let i = 0; i < state.scorePopups.length && pUsed < MAX_SCORE_POPUPS; i++) {
      const pop = state.scorePopups[i];
      popVec.set(pop.x, pop.y, pop.z);
      const scr = projectToScreen(popVec, camera, viewW, viewH);
      if (!scr) continue;
      const node = popupPool[pUsed++];
      const alpha = 1 - Math.pow(pop.age / pop.duration, 2);
      node.wrap.style.display = 'block';
      node.wrap.style.opacity = alpha.toFixed(2);
      node.wrap.style.transform = `translate3d(${scr.x}px, ${scr.y}px, 0)`;
      if (node.inner.textContent !== pop.text) node.inner.textContent = pop.text;
      if (node.inner.style.color !== pop.color) node.inner.style.color = pop.color;
    }
    for (let i = pUsed; i < MAX_SCORE_POPUPS; i++) {
      popupPool[i].wrap.style.display = 'none';
    }
  }

  return {
    showToast,
    triggerPulse,
    syncHud,
    updateBubbles,
    clearBubbles,
    refreshLevelSelect,
    updateMuteIcon,
    isModalOpen,
    closeModals,
    showMenu,
    setTitleLetterGag,
  };
}
