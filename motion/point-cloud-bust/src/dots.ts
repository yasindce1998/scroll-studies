import { Mesh, Object3D, Vector3 } from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';

export const TOTAL = 66000;

export const PART_BUST = 1;
export const PART_LEAF = 2;
export const PART_FRAME = 3;
export const PART_LENS = 4;

export interface DotData {
  count: number;
  position: Float32Array;
  normal: Float32Array;
  rand: Float32Array;
  shade: Float32Array;
  part: Float32Array;
  glintMin: number;
  glintMax: number;
}

export function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;

function findMesh(root: Object3D): Mesh | undefined {
  let found: Mesh | undefined;
  root.traverse(object => {
    if (!found && (object as Mesh).isMesh) found = object as Mesh;
  });
  return found;
}

interface Visor {
  count: number;
  data: Float32Array;
}

const VISOR_PARTS = { top: 950, lower: 380, end: 70, lens: 1500, arm: 70 };
const VISOR_COUNT = VISOR_PARTS.top + VISOR_PARTS.lower + VISOR_PARTS.end * 2 + VISOR_PARTS.lens + VISOR_PARTS.arm * 2;

function buildVisor(cx: Float32Array, cy: Float32Array, cz: Float32Array, nz: Float32Array, rand: Rand): Visor {
  const W = 0.215;
  const clearance = 0.028;
  const NX = 68;
  const NY = 30;
  const OX = 34;
  const OY = 19;
  const face = new Float32Array(NX * NY).fill(-Infinity);
  for (let i = 0; i < cx.length; i++) {
    const x = cx[i];
    const y = cy[i];
    if (nz[i] < 0.2 || x < -0.32 || x > 0.32 || y < 0.2 || y > 0.45) continue;
    const gx = Math.floor(x / 0.01) + OX;
    const gy = Math.floor(y / 0.01) - OY;
    if (gx < 0 || gx >= NX || gy < 0 || gy >= NY) continue;
    const index = gy * NX + gx;
    if (cz[i] > face[index]) face[index] = cz[i];
  }
  const faceAt = (x: number, y: number) => {
    const gx = Math.floor(x / 0.01) + OX;
    const gy = Math.floor(y / 0.01) - OY;
    let max = -Infinity;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ix = gx + dx;
        const iy = gy + dy;
        if (ix < 0 || ix >= NX || iy < 0 || iy >= NY) continue;
        max = Math.max(max, face[iy * NX + ix]);
      }
    }
    return max;
  };

  const top = (x: number) => 0.378 - 0.022 * (x / W) ** 2;
  const low = (x: number) => 0.282 + 0.032 * Math.exp(-((x / 0.034) ** 2)) + 0.026 * (x / W) ** 4;

  let front = -Infinity;
  for (let xi = -6; xi <= 6; xi++) {
    for (let yi = 30; yi <= 36; yi++) front = Math.max(front, faceAt(xi * 0.01, yi * 0.01));
  }
  if (!Number.isFinite(front)) front = 0.3;
  front += clearance;

  let wrap = Infinity;
  for (let x = -W; x <= W + 1e-9; x += 0.01) {
    if (Math.abs(x) < 0.05) continue;
    let need = -Infinity;
    const lo = low(x);
    const hi = top(x);
    for (let y = lo; y <= hi + 1e-9; y += 0.01) need = Math.max(need, faceAt(x, y));
    if (!Number.isFinite(need)) continue;
    wrap = Math.min(wrap, (front - need - 0.7 * clearance) / (x * x));
  }
  if (!Number.isFinite(wrap) || wrap <= 0) wrap = 2.4;

  const zAt = (x: number) => front - wrap * x * x;
  const data = new Float32Array(VISOR_COUNT * 7);
  let n = 0;
  const jitter = (size: number) => (rand() - 0.5) * size;
  const push = (x: number, y: number, z: number, nx: number, ny: number, nzz: number, part: number) => {
    const length = Math.hypot(nx, ny, nzz) || 1;
    data.set([x, y, z, nx / length, ny / length, nzz / length, part], n * 7);
    n++;
  };
  const lensNormal = (x: number) => [2 * wrap * x, 0, 1] as const;

  for (let i = 0; i < VISOR_PARTS.top; i++) {
    const x = -W + 2 * W * rand();
    const y = top(x) - rand() ** 2 * 0.016 + jitter(0.002);
    push(x + jitter(0.002), y, zAt(x) + 0.004 + jitter(0.002), ...lensNormal(x), PART_FRAME);
  }
  for (let i = 0; i < VISOR_PARTS.lower; i++) {
    const x = -W + 2 * W * rand();
    const y = low(x) + jitter(0.002);
    push(x + jitter(0.002), y, zAt(x) + 0.002 + jitter(0.002), ...lensNormal(x), PART_FRAME);
  }
  for (const side of [-1, 1]) {
    const x = side * W;
    for (let i = 0; i < VISOR_PARTS.end; i++) {
      const y = low(x) + (top(x) - low(x)) * rand();
      push(x + jitter(0.004), y, zAt(x) + 0.002 + jitter(0.004), ...lensNormal(x), PART_FRAME);
    }
  }
  for (let i = 0; i < VISOR_PARTS.lens; i++) {
    const x = -W + 2 * W * rand();
    const y = low(x) + (top(x) - low(x)) * rand();
    push(x, y, zAt(x) + jitter(0.003), ...lensNormal(x), PART_LENS);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < VISOR_PARTS.arm; i++) {
      const t = rand();
      const x = side * (W + 0.03 * t);
      push(x, top(W) - 0.008 + jitter(0.004), zAt(W) - 0.15 * t + jitter(0.003), side, 0, 0.3, PART_FRAME);
    }
  }
  return { count: n, data };
}

export function buildDots(root: Object3D): DotData {
  root.updateMatrixWorld(true);
  const mesh = findMesh(root);
  if (!mesh) throw new Error('The model has no mesh');
  const geometry = mesh.geometry.clone();
  geometry.applyMatrix4(mesh.matrixWorld);
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();

  const rand = mulberry32(0x6e6f61);
  // setRandomGenerator exists in three 0.170 but is missing from @types/three 0.170.
  const sampler = new MeshSurfaceSampler(new Mesh(geometry)) as MeshSurfaceSampler & {
    setRandomGenerator(random: () => number): MeshSurfaceSampler;
  };
  sampler.setRandomGenerator(rand).build();

  const N = TOTAL * 5;
  const cx = new Float32Array(N);
  const cy = new Float32Array(N);
  const cz = new Float32Array(N);
  const nx = new Float32Array(N);
  const ny = new Float32Array(N);
  const nz = new Float32Array(N);
  const target = new Vector3();
  const normal = new Vector3();
  for (let i = 0; i < N; i++) {
    sampler.sample(target, normal);
    cx[i] = target.x;
    cy[i] = target.y;
    cz[i] = target.z;
    nx[i] = normal.x;
    ny[i] = normal.y;
    nz[i] = normal.z;
  }

  const isLeaf = new Uint8Array(N);
  const leafIndices: number[] = [];
  for (let i = 0; i < N; i++) {
    const x = cx[i];
    if (x > 0.13 && cy[i] > 0.6 && (x - 0.02) ** 2 + (cz[i] + 0.06) ** 2 > 0.035) {
      isLeaf[i] = 1;
      leafIndices.push(i);
    }
  }
  const leafKept = leafIndices.slice(0, Math.floor(leafIndices.length * 0.6));

  const visor = buildVisor(cx, cy, cz, nz, rand);
  const bustNeeded = TOTAL - visor.count - leafKept.length;

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < N; i++) {
    minX = Math.min(minX, cx[i]);
    maxX = Math.max(maxX, cx[i]);
    minY = Math.min(minY, cy[i]);
    maxY = Math.max(maxY, cy[i]);
    minZ = Math.min(minZ, cz[i]);
    maxZ = Math.max(maxZ, cz[i]);
  }

  const VOXEL = 0.022;
  const vx = Math.floor((maxX - minX) / VOXEL) + 1;
  const vy = Math.floor((maxY - minY) / VOXEL) + 1;
  const vz = Math.floor((maxZ - minZ) / VOXEL) + 1;
  const voxelOf = new Int32Array(N);
  const counts = new Int32Array(vx * vy * vz);
  for (let i = 0; i < N; i++) {
    if (isLeaf[i]) continue;
    const v =
      Math.floor((cx[i] - minX) / VOXEL) + vx * (Math.floor((cy[i] - minY) / VOXEL) + vy * Math.floor((cz[i] - minZ) / VOXEL));
    voxelOf[i] = v;
    counts[v]++;
  }
  let maxCount = 0;
  for (let v = 0; v < counts.length; v++) maxCount = Math.max(maxCount, counts[v]);
  const histogram = new Int32Array(maxCount + 2);
  for (let v = 0; v < counts.length; v++) histogram[counts[v]]++;
  const wanted = Math.ceil(1.8 * bustNeeded);
  let cap = 0;
  let reached = 0;
  let atLeast = counts.length - histogram[0];
  while (cap < maxCount && reached < wanted) {
    cap++;
    reached += atLeast;
    atLeast -= histogram[cap];
  }

  const used = new Int32Array(counts.length);
  const pool: number[] = [];
  for (let i = 0; i < N; i++) {
    if (isLeaf[i]) continue;
    if (used[voxelOf[i]]++ < cap) pool.push(i);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const bust: number[] = pool.slice(0, bustNeeded);
  for (let i = 0; bust.length < bustNeeded; i++) bust.push(pool[i % pool.length]);

  const mx = new Float32Array(TOTAL);
  const my = new Float32Array(TOTAL);
  const mz = new Float32Array(TOTAL);
  const mnx = new Float32Array(TOTAL);
  const mny = new Float32Array(TOTAL);
  const mnz = new Float32Array(TOTAL);
  const part = new Float32Array(TOTAL);
  let n = 0;
  const take = (list: number[], kind: number) => {
    for (const i of list) {
      mx[n] = cx[i];
      my[n] = cy[i];
      mz[n] = cz[i];
      mnx[n] = nx[i];
      mny[n] = ny[i];
      mnz[n] = nz[i];
      part[n] = kind;
      n++;
    }
  };
  take(bust, PART_BUST);
  take(leafKept, PART_LEAF);
  for (let i = 0; i < visor.count; i++) {
    const o = i * 7;
    mx[n] = visor.data[o];
    my[n] = visor.data[o + 1];
    mz[n] = visor.data[o + 2];
    mnx[n] = visor.data[o + 3];
    mny[n] = visor.data[o + 4];
    mnz[n] = visor.data[o + 5];
    part[n] = visor.data[o + 6];
    n++;
  }

  const R = 0.03;
  const half = N >> 1;
  const gx = Math.floor((maxX - minX) / R) + 3;
  const gy = Math.floor((maxY - minY) / R) + 3;
  const gz = Math.floor((maxZ - minZ) / R) + 3;
  const cellStart = new Int32Array(gx * gy * gz + 1);
  const cellOf = new Int32Array(half);
  for (let i = 0; i < half; i++) {
    const c =
      Math.floor((cx[i] - minX) / R) + 1 + gx * (Math.floor((cy[i] - minY) / R) + 1 + gy * (Math.floor((cz[i] - minZ) / R) + 1));
    cellOf[i] = c;
    cellStart[c + 1]++;
  }
  for (let c = 0; c < gx * gy * gz; c++) cellStart[c + 1] += cellStart[c];
  const fill = cellStart.slice(0, gx * gy * gz);
  const sorted = new Int32Array(half);
  for (let i = 0; i < half; i++) sorted[fill[cellOf[i]]++] = i;

  const ridge = new Float32Array(TOTAL);
  const neighbours = new Float32Array(TOTAL);
  const R2 = R * R;
  for (let d = 0; d < TOTAL; d++) {
    const px = mx[d];
    const py = my[d];
    const pz = mz[d];
    const ix = Math.floor((px - minX) / R) + 1;
    const iy = Math.floor((py - minY) / R) + 1;
    const iz = Math.floor((pz - minZ) / R) + 1;
    let count = 0;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let dz = -1; dz <= 1; dz++) {
      const z = iz + dz;
      if (z < 0 || z >= gz) continue;
      for (let dy = -1; dy <= 1; dy++) {
        const y = iy + dy;
        if (y < 0 || y >= gy) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const x = ix + dx;
          if (x < 0 || x >= gx) continue;
          const c = x + gx * (y + gy * z);
          for (let k = cellStart[c]; k < cellStart[c + 1]; k++) {
            const j = sorted[k];
            const ox = cx[j] - px;
            const oy = cy[j] - py;
            const oz = cz[j] - pz;
            if (ox * ox + oy * oy + oz * oz < R2) {
              count++;
              sx += ox;
              sy += oy;
              sz += oz;
            }
          }
        }
      }
    }
    neighbours[d] = count;
    ridge[d] = count > 0 ? -((sx * mnx[d] + sy * mny[d] + sz * mnz[d]) / count / R) : 0;
  }
  const absRidge = Float32Array.from(ridge, Math.abs).sort();
  const p90 = absRidge[Math.floor(TOTAL * 0.9)] || 1;
  const median = Float32Array.from(neighbours).sort()[TOTAL >> 1] || 1;

  const position = new Float32Array(TOTAL * 3);
  const normals = new Float32Array(TOTAL * 3);
  const randoms = new Float32Array(TOTAL);
  const shade = new Float32Array(TOTAL * 2);
  let glintMin = Infinity;
  let glintMax = -Infinity;
  for (let i = 0; i < TOTAL; i++) {
    const wx = mx[i] * 2.8;
    position[i * 3] = wx;
    position[i * 3 + 1] = my[i] * 2.8 - 0.68;
    position[i * 3 + 2] = mz[i] * 2.8;
    normals[i * 3] = mnx[i];
    normals[i * 3 + 1] = mny[i];
    normals[i * 3 + 2] = mnz[i];
    randoms[i] = rand();
    shade[i * 2] = Math.max(-1, Math.min(1, ridge[i] / p90));
    shade[i * 2 + 1] = Math.max(0, Math.min(1, 1 - neighbours[i] / (0.55 * median)));
    if (part[i] > PART_BUST) {
      glintMin = Math.min(glintMin, wx);
      glintMax = Math.max(glintMax, wx);
    }
  }
  return { count: TOTAL, position, normal: normals, rand: randoms, shade, part, glintMin, glintMax };
}
