import { getLevelConfig } from './levels.js';

export const GAME_PHASE = {
  MENU: 'menu',
  PLAYING: 'playing',
  FINALE: 'finale',
  VICTORY: 'victory',
  TIMEOUT: 'timeout',
};

const STORAGE_KEY_PREFIX = 'tiny_rumor_best_v2_';
const GRADE_ORDER = { S: 5, A: 4, B: 3, C: 2, F: 1 };

export function loadBestRecord(levelId) {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${levelId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.bestScore === 'number' && typeof parsed?.bestGrade === 'string') {
      return parsed;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

export function saveBestRecord(levelId, score, grade) {
  const prev = loadBestRecord(levelId);
  const roundedScore = Math.round(score);
  const nextBestScore = prev ? Math.max(prev.bestScore, roundedScore) : roundedScore;
  const prevRankVal = prev ? GRADE_ORDER[prev.bestGrade] || 0 : 0;
  const currRankVal = GRADE_ORDER[grade] || 0;
  const nextBestGrade =
    currRankVal >= prevRankVal && currRankVal > 0 ? grade : prev?.bestGrade || grade;
  const isNewBest = !prev || roundedScore > prev.bestScore || currRankVal > prevRankVal;

  const record = { bestScore: nextBestScore, bestGrade: nextBestGrade };
  try {
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${levelId}`, JSON.stringify(record));
  } catch {
    // Ignore storage quota / security errors
  }
  return { record, isNewBest };
}

/**
 * Creates a fresh mutable game state object with flat, inflation-free scoring.
 */
export function createGameState(levelIndex = 0) {
  const state = {
    phase: GAME_PHASE.MENU,
    pausedRun: false,
    levelIndex,
    level: getLevelConfig(levelIndex),
    timeLimit: 75,
    timeRemaining: 75,
    elapsedTime: 0,
    infectedCount: 0,
    finalInfectedCount: 0,
    totalNpcs: 20,
    targetInfected: 15,
    panicPct: 0,
    targetPanicPct: 0,
    rumorHeat: 0,
    score: 0,
    displayScore: 0,
    citizenCount: 0,
    citizenPoints: 0,
    chaosBonusPoints: 0,
    speedBonusSeconds: 0,
    speedBonus: 0,
    cleanBonus: 0,
    defenseCount: 0,
    offenseCount: 0,
    penaltyTotal: 0,
    highestTierScored: 1,
    activeRumorTier: 0,
    activeRumorText: '',
    scorePopups: [],
    rank: null,
    rankTitle: '',
    bestRecord: null,
    isNewBest: false,
    finaleTimer: 0,
    finaleDuration: 7.6,
    finaleTriggered: false,
    viralFocusTimer: 0,
    viralFocusPos: { x: 0, y: 1, z: 0 },
    stats: {
      whispers: 0,
      coos: 0,
      sabotages: 0,
      viralWaves: 0,
    },
  };
  resetGameState(state, levelIndex, GAME_PHASE.MENU);
  return state;
}

/**
 * Resets timer, flat score buckets, offense/defense counters, active rumor feed, and panic metrics.
 */
export function resetGameState(state, levelIndex = state.levelIndex, nextPhase = GAME_PHASE.PLAYING) {
  const level = getLevelConfig(levelIndex);
  state.levelIndex = levelIndex;
  state.level = level;
  state.phase = nextPhase;
  state.pausedRun = false;
  state.timeLimit = level.timeLimit;
  state.timeRemaining = level.timeLimit;
  state.elapsedTime = 0;
  state.infectedCount = 0;
  state.finalInfectedCount = 0;
  state.totalNpcs = level.npcTotal;
  state.targetInfected =
    level.targetInfected ?? Math.ceil(level.npcTotal * (level.targetInfectionPct ?? 0.75));
  state.panicPct = 0;
  state.targetPanicPct = 0;
  state.rumorHeat = 0;
  state.score = 0;
  state.displayScore = 0;
  state.citizenCount = 0;
  state.citizenPoints = 0;
  state.chaosBonusPoints = 0;
  state.speedBonusSeconds = 0;
  state.speedBonus = 0;
  state.cleanBonus = 0;
  state.defenseCount = 0;
  state.offenseCount = 0;
  state.penaltyTotal = 0;
  state.highestTierScored = 1;
  state.activeRumorTier = 0;
  state.activeRumorText = level.rumorSeed;
  state.scorePopups.length = 0;
  state.rank = null;
  state.rankTitle = '';
  state.bestRecord = loadBestRecord(level.id);
  state.isNewBest = false;
  state.finaleTimer = 0;
  state.finaleDuration = 7.6;
  state.finaleTriggered = false;
  state.viralFocusTimer = 0;
  state.stats = {
    whispers: 0,
    coos: 0,
    sabotages: 0,
    viralWaves: 0,
  };
}

function syncLiveScore(state) {
  state.score = Math.max(0, state.citizenPoints + state.chaosBonusPoints - state.penaltyTotal);
}

function pushPopup(state, text, worldPos, color, isPenalty = false) {
  if (!worldPos) return;
  if (state.scorePopups.length >= 14) {
    state.scorePopups.shift();
  }
  state.scorePopups.push({
    text,
    x: worldPos.x,
    y: (worldPos.y ?? 0) + 1.85,
    z: worldPos.z,
    age: 0,
    duration: isPenalty ? 1.35 : 1.15,
    color,
    isPenalty,
  });
}

/**
 * Flat +100 per newly infected citizen (called once per NPC).
 */
export function awardCitizenInfected(state, worldPos, isWhisper = false) {
  if (state.phase !== GAME_PHASE.PLAYING) return 0;
  state.citizenCount += 1;
  state.citizenPoints += 100;
  syncLiveScore(state);
  pushPopup(
    state,
    isWhisper ? '+100 WHISPER' : '+100 GOSSIP!',
    worldPos,
    isWhisper ? '#facc15' : '#fb923c',
    false
  );
  return 100;
}

/**
 * Flat Chaos & Story bonus (Rumor Tier milestones +100, Smart Herd +50, VIP Wave +200).
 */
export function awardChaosBonus(state, points, label, worldPos, color = '#38bdf8') {
  if (state.phase !== GAME_PHASE.PLAYING) return 0;
  state.chaosBonusPoints += points;
  syncLiveScore(state);
  pushPopup(state, `+${points} ${label}`, worldPos, color, false);
  return points;
}

/**
 * Logs a clean Self-Defense deflect/scare (0 points, no bonus and no penalty).
 */
export function recordDefense(state, worldPos) {
  if (state.phase !== GAME_PHASE.PLAYING) return;
  state.defenseCount += 1;
  pushPopup(state, 'DEFENSE (0)', worldPos, '#60a5fa', false);
}

/**
 * Flat -100 Unprovoked Offense penalty (clamping displayed score >= 0).
 */
export function applyOffensePenalty(state, worldPos) {
  if (state.phase !== GAME_PHASE.PLAYING) return 0;
  state.offenseCount += 1;
  state.penaltyTotal += 100;
  syncLiveScore(state);
  pushPopup(state, '-100 RUDE!', worldPos, '#ef4444', true);
  return 100;
}

/**
 * Universal grading calibrated to level.parScore and offenseCount.
 */
export function computeRank(state, won = true) {
  if (!won) {
    return { grade: 'F', title: 'Rumor Fizzled' };
  }
  if (state.offenseCount >= 3) {
    return { grade: 'C', title: 'Clumsy Bird' };
  }
  const parScore = state.level.parScore || 2200;
  if (state.score >= parScore && state.offenseCount === 0) {
    return { grade: 'S', title: 'Mastermind Pigeon' };
  }
  if (state.score >= Math.round(parScore * 0.84) && state.offenseCount <= 1) {
    return { grade: 'A', title: 'Chaos Architect' };
  }
  if (state.score >= Math.round(parScore * 0.68) && state.offenseCount <= 2) {
    return { grade: 'B', title: 'Cheeky Gossip' };
  }
  return { grade: 'C', title: 'Clumsy Bird' };
}

/**
 * Finalizes end-of-level bonuses and grade computation with locked finalInfectedCount snapshot.
 */
function finalizeWinScore(state) {
  state.finalInfectedCount = state.infectedCount;
  state.citizenCount = state.finalInfectedCount;
  state.citizenPoints = state.finalInfectedCount * 100;
  state.panicPct = Math.max(state.panicPct, state.targetPanicPct);

  state.speedBonusSeconds = Math.ceil(state.timeRemaining);
  state.speedBonus = state.speedBonusSeconds * 10;
  state.cleanBonus = state.offenseCount === 0 ? 200 : 0;
  state.score = Math.max(
    0,
    state.citizenPoints + state.chaosBonusPoints + state.speedBonus + state.cleanBonus - state.penaltyTotal
  );
  state.displayScore = state.score;

  const result = computeRank(state, true);
  state.rank = result.grade;
  state.rankTitle = result.title;

  const saved = saveBestRecord(state.level.id, state.score, state.rank);
  state.bestRecord = saved.record;
  state.isNewBest = saved.isNewBest;
}

export function skipFinale(state) {
  if (state.phase === GAME_PHASE.FINALE) {
    state.finaleTimer = 0;
    state.displayScore = state.score;
    state.phase = GAME_PHASE.VICTORY;
  }
}

/**
 * Advances active play timers, smooth panic/score roll-up, popups, finale countdown, and win/timeout checks.
 */
export function updateGameTimers(state, dt, { mayorInfected = false } = {}) {
  if (state.phase === GAME_PHASE.FINALE) {
    state.finaleTimer = Math.max(0, state.finaleTimer - dt);
    state.displayScore += (state.score - state.displayScore) * Math.min(1, dt * 12);
    for (let i = state.scorePopups.length - 1; i >= 0; i--) {
      const pop = state.scorePopups[i];
      pop.age += dt;
      pop.y += dt * 1.15;
      if (pop.age >= pop.duration) state.scorePopups.splice(i, 1);
    }
    if (state.finaleTimer <= 0) {
      state.phase = GAME_PHASE.VICTORY;
    }
    return;
  }

  if (state.phase !== GAME_PHASE.PLAYING) return;

  state.elapsedTime += dt;
  state.timeRemaining = Math.max(0, state.timeRemaining - dt);
  state.panicPct += (state.targetPanicPct - state.panicPct) * Math.min(1, dt * 4.5);
  state.displayScore += (state.score - state.displayScore) * Math.min(1, dt * 12);

  for (let i = state.scorePopups.length - 1; i >= 0; i--) {
    const pop = state.scorePopups[i];
    pop.age += dt;
    pop.y += dt * 1.15;
    if (pop.age >= pop.duration) {
      state.scorePopups.splice(i, 1);
    }
  }

  if (state.viralFocusTimer > 0) {
    state.viralFocusTimer = Math.max(0, state.viralFocusTimer - dt);
  }

  const triggeredWin =
    state.infectedCount >= state.targetInfected ||
    (Boolean(state.level.hasMayorFinale) && mayorInfected && state.infectedCount >= 30) ||
    (Boolean(state.level.hasPilotFinale) && mayorInfected && state.infectedCount >= 32);

  if (triggeredWin) {
    finalizeWinScore(state);
    if ((state.level.hasMayorFinale || state.level.hasPilotFinale) && !state.finaleTriggered) {
      state.finaleTriggered = true;
      state.finaleDuration = state.level.hasPilotFinale ? 8.2 : 7.6;
      state.finaleTimer = state.finaleDuration;
      state.phase = GAME_PHASE.FINALE;
    } else {
      state.phase = GAME_PHASE.VICTORY;
    }
  } else if (state.timeRemaining <= 0) {
    state.finalInfectedCount = state.infectedCount;
    state.citizenCount = state.finalInfectedCount;
    state.citizenPoints = state.finalInfectedCount * 100;
    state.panicPct = Math.round(Math.max(state.panicPct, state.targetPanicPct));
    state.phase = GAME_PHASE.TIMEOUT;
    state.speedBonusSeconds = 0;
    state.speedBonus = 0;
    state.cleanBonus = 0;
    const result = computeRank(state, false);
    state.rank = result.grade;
    state.rankTitle = result.title;
    state.bestRecord = loadBestRecord(state.level.id);
    state.isNewBest = false;
  }
}
