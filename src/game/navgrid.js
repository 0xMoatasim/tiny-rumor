import * as THREE from 'three';

/**
 * Computes push vector from a circle, AABB, or OBB footprint onto (px, pz).
 */
export function getFootprintPush(px, pz, fp, margin = 0) {
  if (fp.type === 'aabb') {
    const hw = fp.halfW + margin;
    const hd = fp.halfD + margin;
    const cx = Math.max(fp.x - hw, Math.min(fp.x + hw, px));
    const cz = Math.max(fp.z - hd, Math.min(fp.z + hd, pz));
    const dx = px - cx;
    const dz = pz - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq > 0.000001) return null; // Outside expanded box
    const penLeft = Math.abs(px - (fp.x - hw));
    const penRight = Math.abs(fp.x + hw - px);
    const penTop = Math.abs(pz - (fp.z - hd));
    const penBottom = Math.abs(fp.z + hd - pz);
    const m = Math.min(penLeft, penRight, penTop, penBottom);
    if (m === penLeft) return { nx: -1, nz: 0, pen: m };
    if (m === penRight) return { nx: 1, nz: 0, pen: m };
    if (m === penTop) return { nx: 0, nz: -1, pen: m };
    return { nx: 0, nz: 1, pen: m };
  }

  if (fp.type === 'obb') {
    const hw = fp.halfW + margin;
    const hd = fp.halfD + margin;
    const dxW = px - fp.x;
    const dzW = pz - fp.z;
    const lx = dxW * fp.cosY - dzW * fp.sinY;
    const lz = dxW * fp.sinY + dzW * fp.cosY;
    if (Math.abs(lx) >= hw || Math.abs(lz) >= hd) return null;
    const penX = hw - Math.abs(lx);
    const penZ = hd - Math.abs(lz);
    let lnx = 0;
    let lnz = 0;
    let pen = 0;
    if (penX < penZ) {
      lnx = lx >= 0 ? 1 : -1;
      pen = penX;
    } else {
      lnz = lz >= 0 ? 1 : -1;
      pen = penZ;
    }
    return {
      nx: lnx * fp.cosY + lnz * fp.sinY,
      nz: -lnx * fp.sinY + lnz * fp.cosY,
      pen,
    };
  }

  const r = (fp.radius || 0.7) + margin;
  const dx = px - fp.x;
  const dz = pz - fp.z;
  const distSq = dx * dx + dz * dz;
  if (distSq >= r * r) return null;
  const dist = Math.max(0.001, Math.sqrt(distSq));
  return { nx: dx / dist, nz: dz / dist, pen: r - dist };
}

function approxRadius(fp) {
  if (fp.type === 'aabb' || fp.type === 'obb') {
    return Math.hypot(fp.halfW, fp.halfD);
  }
  return fp.radius || 0.75;
}

/**
 * Checks whether a candidate footprint overlaps any existing footprint with a safety margin.
 */
export function footprintsOverlap(cand, existingList, safetyMargin = 0.75) {
  const cRad = approxRadius(cand);
  for (let i = 0; i < existingList.length; i++) {
    const ex = existingList[i];
    const d = Math.hypot(cand.x - ex.x, cand.z - ex.z);
    if (d < cRad + approxRadius(ex) + safetyMargin * 0.45) {
      // Precise center-to-footprint check
      const hit = getFootprintPush(cand.x, cand.z, ex, cRad * 0.65 + safetyMargin);
      if (hit) return true;
    }
  }
  return false;
}

/**
 * Validates static placement; if overlapping, spirals outward to nearest open slot.
 * Returns { valid, x, z } or { valid: false } if no valid slot exists.
 */
export function validateAndPlaceProp(candidate, existingList, { safetyMargin = 0.75, maxBounds = 29 } = {}) {
  if (!footprintsOverlap(candidate, existingList, safetyMargin)) {
    return { valid: true, x: candidate.x, z: candidate.z };
  }

  for (let ring = 1; ring <= 8; ring++) {
    const stepR = ring * 0.85;
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const nx = candidate.x + Math.cos(ang) * stepR;
      const nz = candidate.z + Math.sin(ang) * stepR;
      if (Math.abs(nx) > maxBounds || Math.abs(nz) > maxBounds) continue;
      const probe = { ...candidate, x: nx, z: nz };
      if (!footprintsOverlap(probe, existingList, safetyMargin)) {
        return { valid: true, x: nx, z: nz };
      }
    }
  }

  return { valid: false, x: candidate.x, z: candidate.z };
}

/**
 * 1.0-unit resolution 2D Walkable NavGrid + fast A* with string-pulling smoothing.
 */
export function createNavGrid(
  width,
  depth,
  staticFootprints,
  { cellSize = 1.0, agentRadius = 0.55, doorwayZones = [] } = {}
) {
  const cols = Math.floor(width / cellSize);
  const rows = Math.floor(depth / cellSize);
  const originX = -width * 0.5;
  const originZ = -depth * 0.5;
  const blocked = new Uint8Array(cols * rows);

  function inDoorway(wx, wz) {
    for (let i = 0; i < doorwayZones.length; i++) {
      const d = doorwayZones[i];
      if (wx >= d.minX && wx <= d.maxX && wz >= d.minZ && wz <= d.maxZ) return true;
    }
    return false;
  }

  // Bake static footprints into walkable grid
  for (let gz = 0; gz < rows; gz++) {
    const wz = originZ + (gz + 0.5) * cellSize;
    for (let gx = 0; gx < cols; gx++) {
      const wx = originX + (gx + 0.5) * cellSize;
      // Keep outer 1-cell border blocked
      if (gx === 0 || gz === 0 || gx === cols - 1 || gz === rows - 1) {
        blocked[gz * cols + gx] = 1;
        continue;
      }
      const doorway = inDoorway(wx, wz);
      for (let i = 0; i < staticFootprints.length; i++) {
        const fp = staticFootprints[i];
        if (doorway && fp.isWall) continue;
        if (getFootprintPush(wx, wz, fp, agentRadius)) {
          blocked[gz * cols + gx] = 1;
          break;
        }
      }
    }
  }

  function worldToGrid(wx, wz) {
    const gx = Math.max(0, Math.min(cols - 1, Math.floor((wx - originX) / cellSize)));
    const gz = Math.max(0, Math.min(rows - 1, Math.floor((wz - originZ) / cellSize)));
    return { gx, gz };
  }

  function gridToWorld(gx, gz) {
    return {
      x: originX + (gx + 0.5) * cellSize,
      z: originZ + (gz + 0.5) * cellSize,
    };
  }

  function isBlocked(gx, gz) {
    if (gx < 0 || gz < 0 || gx >= cols || gz >= rows) return true;
    return blocked[gz * cols + gx] === 1;
  }

  function findNearestWalkableCell(gx, gz) {
    if (!isBlocked(gx, gz)) return { gx, gz };
    for (let r = 1; r <= 6; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const nx = gx + dx;
          const nz = gz + dz;
          if (!isBlocked(nx, nz)) return { gx: nx, gz: nz };
        }
      }
    }
    return { gx: Math.floor(cols / 2), gz: Math.floor(rows / 2) };
  }

  function hasLineOfSight(x0, z0, x1, z1) {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.ceil(dist / (cellSize * 0.45));
    if (steps <= 1) return true;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const wx = x0 + (x1 - x0) * t;
      const wz = z0 + (z1 - z0) * t;
      const { gx, gz } = worldToGrid(wx, wz);
      if (isBlocked(gx, gz)) return false;
    }
    return true;
  }

  // Reusable scratch buffers for zero-GC A*
  const totalCells = cols * rows;
  const gScore = new Float32Array(totalCells);
  const fScore = new Float32Array(totalCells);
  const parent = new Int32Array(totalCells);
  const stateArr = new Uint8Array(totalCells); // 0=unvisited, 1=open, 2=closed
  const heap = [];

  function heapPush(idx) {
    heap.push(idx);
    let pos = heap.length - 1;
    while (pos > 0) {
      const p = (pos - 1) >> 1;
      if (fScore[heap[pos]] >= fScore[heap[p]]) break;
      const tmp = heap[pos];
      heap[pos] = heap[p];
      heap[p] = tmp;
      pos = p;
    }
  }

  function heapPop() {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let pos = 0;
      const n = heap.length;
      while (true) {
        const l = pos * 2 + 1;
        const r = l + 1;
        let smallest = pos;
        if (l < n && fScore[heap[l]] < fScore[heap[smallest]]) smallest = l;
        if (r < n && fScore[heap[r]] < fScore[heap[smallest]]) smallest = r;
        if (smallest === pos) break;
        const tmp = heap[pos];
        heap[pos] = heap[smallest];
        heap[smallest] = tmp;
        pos = smallest;
      }
    }
    return top;
  }

  const DIRS = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  function findPath(startX, startZ, goalX, goalZ) {
    const sRaw = worldToGrid(startX, startZ);
    const gRaw = worldToGrid(goalX, goalZ);
    const startCell = findNearestWalkableCell(sRaw.gx, sRaw.gz);
    const goalCell = findNearestWalkableCell(gRaw.gx, gRaw.gz);

    const startIdx = startCell.gz * cols + startCell.gx;
    const goalIdx = goalCell.gz * cols + goalCell.gx;
    if (startIdx === goalIdx) {
      return [new THREE.Vector3(goalX, 0, goalZ)];
    }

    stateArr.fill(0);
    gScore.fill(1e9);
    parent.fill(-1);
    heap.length = 0;

    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(goalCell.gx - startCell.gx, goalCell.gz - startCell.gz);
    stateArr[startIdx] = 1;
    heapPush(startIdx);

    let found = false;
    let bestClosestIdx = startIdx;
    let bestH = fScore[startIdx];
    let iter = 0;

    while (heap.length > 0 && iter < 1400) {
      iter++;
      const cur = heapPop();
      if (cur === goalIdx) {
        found = true;
        break;
      }
      stateArr[cur] = 2;
      const cx = cur % cols;
      const cz = Math.floor(cur / cols);

      for (let d = 0; d < 8; d++) {
        const [dx, dz, cost] = DIRS[d];
        const nx = cx + dx;
        const nz = cz + dz;
        if (isBlocked(nx, nz)) continue;
        // Prevent corner cutting on diagonals
        if (dx !== 0 && dz !== 0 && (isBlocked(cx + dx, cz) || isBlocked(cx, cz + dz))) {
          continue;
        }
        const nIdx = nz * cols + nx;
        if (stateArr[nIdx] === 2) continue;

        const tentativeG = gScore[cur] + cost;
        if (tentativeG < gScore[nIdx]) {
          parent[nIdx] = cur;
          gScore[nIdx] = tentativeG;
          const h = Math.hypot(goalCell.gx - nx, goalCell.gz - nz);
          fScore[nIdx] = tentativeG + h;
          if (h < bestH) {
            bestH = h;
            bestClosestIdx = nIdx;
          }
          if (stateArr[nIdx] === 0) {
            stateArr[nIdx] = 1;
            heapPush(nIdx);
          }
        }
      }
    }

    const endIdx = found ? goalIdx : bestClosestIdx;
    const rawPts = [];
    let trace = endIdx;
    while (trace !== -1 && trace !== startIdx) {
      const tx = trace % cols;
      const tz = Math.floor(trace / cols);
      rawPts.push(gridToWorld(tx, tz));
      trace = parent[trace];
    }
    rawPts.reverse();

    if (rawPts.length === 0) {
      return [new THREE.Vector3(goalX, 0, goalZ)];
    }

    // String-pulling smoothing
    const smoothed = [];
    let anchorX = startX;
    let anchorZ = startZ;
    let i = 0;
    while (i < rawPts.length) {
      let farthest = i;
      for (let j = i + 1; j < rawPts.length; j++) {
        if (hasLineOfSight(anchorX, anchorZ, rawPts[j].x, rawPts[j].z)) {
          farthest = j;
        } else {
          break;
        }
      }
      const chosen = rawPts[farthest];
      smoothed.push(new THREE.Vector3(chosen.x, 0, chosen.z));
      anchorX = chosen.x;
      anchorZ = chosen.z;
      i = farthest + 1;
    }

    return smoothed;
  }

  function findRandomWalkablePoint(minX = -27, maxX = 27, minZ = -27, maxZ = 27) {
    for (let tries = 0; tries < 28; tries++) {
      const wx = minX + Math.random() * (maxX - minX);
      const wz = minZ + Math.random() * (maxZ - minZ);
      const { gx, gz } = worldToGrid(wx, wz);
      if (!isBlocked(gx, gz)) {
        return new THREE.Vector3(wx, 0, wz);
      }
    }
    return new THREE.Vector3(0, 0, 8);
  }

  function resolveCollisions(pos, radius = 0.48) {
    for (let i = 0; i < staticFootprints.length; i++) {
      const hit = getFootprintPush(pos.x, pos.z, staticFootprints[i], radius);
      if (hit && hit.pen > 0) {
        pos.x += hit.nx * hit.pen;
        pos.z += hit.nz * hit.pen;
      }
    }
  }

  return {
    cols,
    rows,
    cellSize,
    findPath,
    findRandomWalkablePoint,
    resolveCollisions,
    isBlockedWorld: (wx, wz) => {
      const { gx, gz } = worldToGrid(wx, wz);
      return isBlocked(gx, gz);
    },
  };
}

/**
 * Smooth agent-vs-agent separation (minimum 1.0 unit spacing).
 */
export function separateAgents(agents, minSep = 1.0) {
  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    if (a.isSeated || a.isAmbient) continue;
    for (let j = i + 1; j < agents.length; j++) {
      const b = agents[j];
      if (b.isSeated || b.isAmbient) continue;
      const dx = b.position.x - a.position.x;
      const dz = b.position.z - a.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minSep * minSep && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const overlap = (minSep - d) * 0.5;
        const nx = dx / d;
        const nz = dz / d;
        a.position.x -= nx * overlap;
        a.position.z -= nz * overlap;
        b.position.x += nx * overlap;
        b.position.z += nz * overlap;
      }
    }
  }
}
