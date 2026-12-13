import * as THREE from 'three';

/**
 * Rock-steady scenario camera with:
 * - Decoupled base anchor + soft deadzone cushion (no vertical/bobbing/velocity yanking)
 * - Critically damped exponential follow (zero spring overshoot)
 * - Silky mouse-cursor framing shift (max +/- 0.28 rad, no fighting WASD)
 * - Smoothly damped Q/E angular velocity and Mouse Wheel zoom
 * - Gentle +3 deg Flap-Dash FOV kick and cleanly decaying micro-shake
 */
export function createScenarioCamera(aspect) {
  const camera = new THREE.PerspectiveCamera(48, aspect, 0.1, 180);

  let yaw = 0;
  let yawVelocity = 0;
  let targetDistance = 14.5;
  let currentDistance = 14.5;
  const minDistance = 9.0;
  const maxDistance = 26.0;

  let mouseX = 0;
  let mouseY = 0;
  let smoothMouseX = 0;
  let smoothMouseY = 0;
  let interiorBlend = 0;

  // Soft follow cushion + decoupled smoothing vectors
  const HORIZ_CUSHION = 1.1;
  const VERT_CUSHION = 0.6;
  const smoothedFocus = new THREE.Vector3(0, 1.4, 0);
  const currentLookTarget = new THREE.Vector3(0, 1.4, 0);
  const desiredLookTarget = new THREE.Vector3();
  const smoothCamPos = new THREE.Vector3(0, 9, 14.5);
  const desiredPos = new THREE.Vector3();

  let shakeTime = 0;
  let shakeDuration = 0.2;
  let shakeIntensity = 0;

  let viralFocusTime = 0;
  let viralFocusDuration = 0.5;
  const viralFocusTarget = new THREE.Vector3();

  let finaleActive = false;
  const finaleTarget = new THREE.Vector3();
  const finaleCamOffset = new THREE.Vector3(1.6, 3.0, 8.2);
  const titleAnchor = new THREE.Vector3(0, 1.8, 0);

  const BASE_FOV = 48;
  let dashFovTimer = 0;
  let dashFovDuration = 0.26;
  let dashFovDeg = 2.5;
  let uiPulseHandler = null;

  function setUiPulseHandler(fn) {
    uiPulseHandler = typeof fn === 'function' ? fn : null;
  }

  function triggerDashFovKick(duration = 0.26, deg = 2.5) {
    dashFovDuration = duration;
    dashFovTimer = duration;
    dashFovDeg = deg;
  }

  function setMouseNdc(nx, ny) {
    mouseX = THREE.MathUtils.clamp(nx, -1, 1);
    mouseY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  function reset(targetPos, initialYaw = 0, dioramaAnchor = null) {
    yaw = initialYaw;
    yawVelocity = 0;
    targetDistance = 14.5;
    currentDistance = 14.5;
    shakeTime = 0;
    shakeIntensity = 0;
    viralFocusTime = 0;
    finaleActive = false;
    dashFovTimer = 0;
    interiorBlend = 0;
    camera.fov = BASE_FOV;
    camera.updateProjectionMatrix();

    if (dioramaAnchor) {
      titleAnchor.set(dioramaAnchor.x, dioramaAnchor.y ?? 1.8, dioramaAnchor.z);
    } else {
      titleAnchor.set(0, 1.8, 0);
    }

    smoothedFocus.set(targetPos.x, targetPos.y + 0.9, targetPos.z);
    currentLookTarget.copy(smoothedFocus);
    smoothCamPos.set(
      smoothedFocus.x + Math.sin(yaw) * currentDistance,
      smoothedFocus.y + 7.6,
      smoothedFocus.z + Math.cos(yaw) * currentDistance
    );
    camera.position.copy(smoothCamPos);
    camera.lookAt(currentLookTarget);
    camera.updateMatrixWorld(true);
  }

  function setAspect(nextAspect) {
    camera.aspect = nextAspect;
    camera.updateProjectionMatrix();
  }

  function addZoom(deltaY) {
    targetDistance = THREE.MathUtils.clamp(
      targetDistance + deltaY * 0.012,
      minDistance,
      maxDistance
    );
  }

  function addShake(intensity = 0.22, duration = 0.2) {
    shakeIntensity = Math.max(shakeIntensity, intensity);
    shakeDuration = Math.max(0.01, duration);
    shakeTime = Math.max(shakeTime, duration);
  }

  /**
   * Centralized tactile vibration utility:
   * blends smoothly decaying camera tremor, optional UI micro-shake/pulse,
   * and safe hardware haptics (mobile vibrate + dual-rumble gamepad fallback).
   */
  function triggerVibration({ intensity = 0.16, duration = 0.12, hapticMs = 0, uiTarget = null } = {}) {
    if (intensity > 0 && duration > 0) {
      addShake(intensity, duration);
    }
    if (uiTarget && uiPulseHandler) {
      uiPulseHandler(uiTarget);
    }
    if (hapticMs > 0) {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(hapticMs);
        }
        if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
          const pads = navigator.getGamepads();
          if (pads) {
            for (let i = 0; i < pads.length; i++) {
              const act = pads[i]?.vibrationActuator;
              if (act && typeof act.playEffect === 'function') {
                act.playEffect('dual-rumble', {
                  startDelay: 0,
                  duration: Math.min(250, hapticMs),
                  weakMagnitude: Math.min(1, intensity * 2.2),
                  strongMagnitude: Math.min(1, intensity * 1.8),
                }).catch(() => {});
              }
            }
          }
        }
      } catch {
        // Ignore unsupported browser haptic APIs
      }
    }
  }

  function applyVibrationOffset(dt, elapsed) {
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      const ratio = shakeTime / shakeDuration;
      const strength = shakeIntensity * ratio * ratio;
      camera.position.x += Math.sin(elapsed * 85) * strength * 0.72 + (Math.random() - 0.5) * strength * 0.6;
      camera.position.y += Math.cos(elapsed * 97) * strength * 0.56 + (Math.random() - 0.5) * strength * 0.45;
      camera.position.z += Math.sin(elapsed * 73 + 1.3) * strength * 0.72;
      if (shakeTime === 0) shakeIntensity = 0;
    }
  }

  function triggerViralFocus(worldPos, duration = 0.5) {
    viralFocusTarget.set(worldPos.x, (worldPos.y ?? 0) + 1.2, worldPos.z);
    viralFocusDuration = duration;
    viralFocusTime = duration;
  }

  function triggerFinaleFocus(worldPos) {
    finaleTarget.set(worldPos.x, (worldPos.y ?? 1.15) + 1.35, worldPos.z);
    finaleActive = true;
    finaleCamOffset.set(1.6, 3.0, 8.2);
  }

  function setFinaleTarget(worldPos, offsetX = -6.2, offsetY = 4.2, offsetZ = 9.8) {
    if (!worldPos) return;
    finaleTarget.set(worldPos.x, (worldPos.y ?? 0.9) + 1.25, worldPos.z);
    finaleActive = true;
    finaleCamOffset.set(offsetX, offsetY, offsetZ);
  }

  function getYaw() {
    return yaw - smoothMouseX * 0.28;
  }

  function update(
    dt,
    { targetPos, panicPct, keys, isTitle, isFinale = false, inInterior = false, elapsed = 0 }
  ) {
    // 1. Pre-damp raw mouse coordinates smoothly (no sudden snaps)
    const mouseDamp = 1 - Math.exp(-5.0 * dt);
    smoothMouseX += (mouseX - smoothMouseX) * mouseDamp;
    smoothMouseY += (mouseY - smoothMouseY) * mouseDamp;

    if (isFinale && finaleActive) {
      currentLookTarget.lerp(finaleTarget, 1 - Math.exp(-5.0 * dt));
      desiredPos.set(
        finaleTarget.x + finaleCamOffset.x,
        finaleTarget.y + finaleCamOffset.y,
        finaleTarget.z + finaleCamOffset.z
      );
      smoothCamPos.lerp(desiredPos, 1 - Math.exp(-4.2 * dt));
      camera.position.copy(smoothCamPos);
      applyVibrationOffset(dt, elapsed);
      camera.lookAt(currentLookTarget);
      camera.updateMatrixWorld(true);
      return;
    }

    if (isTitle) {
      yaw += dt * 0.14;
      const orbitDist = 15.6;
      desiredLookTarget.set(
        titleAnchor.x + smoothMouseX * 1.15,
        titleAnchor.y + smoothMouseY * 0.48,
        titleAnchor.z
      );
      currentLookTarget.lerp(desiredLookTarget, 1 - Math.exp(-4.5 * dt));

      desiredPos.set(
        titleAnchor.x + Math.sin(yaw) * orbitDist + smoothMouseX * 1.25,
        titleAnchor.y + 4.4 + Math.sin(elapsed * 0.45) * 0.36 - smoothMouseY * 0.65,
        titleAnchor.z + Math.cos(yaw) * orbitDist
      );
      smoothCamPos.lerp(desiredPos, 1 - Math.exp(-4.5 * dt));
      camera.position.copy(smoothCamPos);
      camera.lookAt(currentLookTarget);
      camera.updateMatrixWorld(true);
      return;
    }

    // 2. Smoothly damped Q / E 360-deg orbit & wheel zoom
    const orbitInput = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0);
    const targetYawVel = orbitInput * 2.05;
    yawVelocity += (targetYawVel - yawVelocity) * (1 - Math.exp(-10.0 * dt));
    yaw += yawVelocity * dt;

    currentDistance += (targetDistance - currentDistance) * (1 - Math.exp(-9.0 * dt));

    // Gentle framing yaw shift only (max +/- 0.28 rad), no automatic edge-spinning
    const effectiveYaw = yaw - smoothMouseX * 0.28;

    // 3. Soft Follow Cushion (Deadzone) around pigeon's logical base coords
    const dx = targetPos.x - smoothedFocus.x;
    const dz = targetPos.z - smoothedFocus.z;
    const hDist = Math.hypot(dx, dz);

    let targetFocusX = smoothedFocus.x;
    let targetFocusZ = smoothedFocus.z;
    if (hDist > HORIZ_CUSHION) {
      targetFocusX = targetPos.x - (dx / hDist) * HORIZ_CUSHION;
      targetFocusZ = targetPos.z - (dz / hDist) * HORIZ_CUSHION;
    }

    const baseAnchorY = targetPos.y + 0.9;
    const dy = baseAnchorY - smoothedFocus.y;
    let targetFocusY = smoothedFocus.y;
    if (Math.abs(dy) > VERT_CUSHION) {
      targetFocusY = baseAnchorY - Math.sign(dy) * VERT_CUSHION;
    }

    const tHoriz = 1 - Math.exp(-6.5 * dt);
    const tVert = 1 - Math.exp(-4.5 * dt);
    smoothedFocus.x += (targetFocusX - smoothedFocus.x) * tHoriz;
    smoothedFocus.z += (targetFocusZ - smoothedFocus.z) * tHoriz;
    smoothedFocus.y += (targetFocusY - smoothedFocus.y) * tVert;

    // 4. Gentle cinematic mouse framing pan + viral focus (NO velocity look-ahead)
    const camRightX = Math.cos(effectiveYaw);
    const camRightZ = -Math.sin(effectiveYaw);
    const camFwdX = -Math.sin(effectiveYaw);
    const camFwdZ = -Math.cos(effectiveYaw);

    desiredLookTarget.set(
      smoothedFocus.x + camRightX * smoothMouseX * 0.72 + camFwdX * smoothMouseY * 0.45,
      smoothedFocus.y + smoothMouseY * 0.7,
      smoothedFocus.z + camRightZ * smoothMouseX * 0.72 + camFwdZ * smoothMouseY * 0.45
    );

    interiorBlend += ((inInterior ? 1 : 0) - interiorBlend) * (1 - Math.exp(-6.0 * dt));
    const panicFactor = THREE.MathUtils.clamp(panicPct / 100, 0, 1);
    const altitudeFactor = Math.max(0, targetPos.y - 1.8);

    let effectiveDist =
      currentDistance +
      panicFactor * 5.2 +
      altitudeFactor * 0.56 -
      interiorBlend * 3.8;

    let effectiveHeight =
      7.2 +
      (currentDistance - 10) * 0.4 +
      panicFactor * 2.8 +
      altitudeFactor * 0.22 -
      smoothMouseY * 2.1 -
      interiorBlend * 1.8;

    effectiveHeight = Math.max(2.2, effectiveHeight);
    effectiveDist = Math.max(6.4, effectiveDist);

    if (viralFocusTime > 0) {
      viralFocusTime = Math.max(0, viralFocusTime - dt);
      const pulse = Math.sin((viralFocusTime / viralFocusDuration) * Math.PI);
      desiredLookTarget.lerp(viralFocusTarget, pulse * 0.5);
      effectiveDist -= pulse * 2.2;
      effectiveHeight -= pulse * 0.9;
    }

    // 5. Critically damped independent camera.position & currentLookTarget
    currentLookTarget.lerp(desiredLookTarget, 1 - Math.exp(-8.5 * dt));

    desiredPos.set(
      currentLookTarget.x + Math.sin(effectiveYaw) * effectiveDist,
      currentLookTarget.y + effectiveHeight,
      currentLookTarget.z + Math.cos(effectiveYaw) * effectiveDist
    );
    smoothCamPos.lerp(desiredPos, 1 - Math.exp(-7.5 * dt));

    // Gentle eased FOV kick on [F] Flap-Dash
    let targetFov = BASE_FOV;
    if (dashFovTimer > 0) {
      dashFovTimer = Math.max(0, dashFovTimer - dt);
      const kick = Math.sin((dashFovTimer / dashFovDuration) * Math.PI);
      targetFov = BASE_FOV + kick * dashFovDeg;
    }
    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-10.0 * dt));
      camera.updateProjectionMatrix();
    }

    camera.position.copy(smoothCamPos);
    applyVibrationOffset(dt, elapsed);

    camera.lookAt(currentLookTarget);
    camera.updateMatrixWorld(true);
  }

  return {
    camera,
    setMouseNdc,
    reset,
    setAspect,
    addZoom,
    addShake,
    triggerVibration,
    setUiPulseHandler,
    triggerViralFocus,
    triggerFinaleFocus,
    setFinaleTarget,
    triggerDashFovKick,
    getYaw,
    update,
  };
}
