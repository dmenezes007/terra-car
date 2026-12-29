import * as THREE from 'three';
import type { BiomePreset } from '../../state/AppStateContext';
import { BIOME_PRESETS } from '../timeline/narrativeTimeline';

/**
 * Deterministic 2D value noise + domain-warped FBM for authentic Brazilian Serra & valley relief.
 * Shared across terrain displacement, distant mountain horizon, vegetation grounding, river carving,
 * and analytical spatial aggregation so every layer aligns with zero floating offsets.
 */
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm(x: number, y: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.49;
  }
  return value;
}

/**
 * Irregular 10-vertex organic rural parcel perimeter (clockwise in XZ plane, within [-4, 4])
 * inspired by Brazilian Serra-valley property geometry rather than a generic square block.
 */
export const PARCEL_POLYGON_2D: ReadonlyArray<readonly [number, number]> = [
  [-3.45, -2.55],
  [-1.15, -3.55],
  [1.75, -3.35],
  [3.42, -1.68],
  [3.68, 0.95],
  [2.55, 3.22],
  [0.12, 3.65],
  [-2.42, 3.15],
  [-3.62, 1.38],
  [-3.72, -0.78],
];

/**
 * Ray-casting point-in-polygon test against the irregular rural parcel boundary.
 */
export function isPointInParcel(x: number, z: number): boolean {
  let inside = false;
  const poly = PARCEL_POLYGON_2D;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Minimum Euclidean distance from (x, z) to any edge of PARCEL_POLYGON_2D.
 * Positive inside, negative outside.
 */
export function signedParcelDistance(x: number, z: number): number {
  const poly = PARCEL_POLYGON_2D;
  let minDistSq = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    const abx = bx - ax;
    const abz = bz - az;
    const apx = x - ax;
    const apz = z - az;
    const t = Math.max(0, Math.min(1, (apx * abx + apz * abz) / (abx * abx + abz * abz + 1e-9)));
    const dx = x - (ax + abx * t);
    const dz = z - (az + abz * t);
    const d2 = dx * dx + dz * dz;
    if (d2 < minDistSq) minDistSq = d2;
  }
  const dist = Math.sqrt(minDistSq);
  return isPointInParcel(x, z) ? dist : -dist;
}

/**
 * Natural meandering river centerline x(z) crossing the parcel from north-west highlands
 * through the central alluvial valley.
 */
export function riverCenterX(z: number): number {
  return Math.sin(z * 0.48 + 0.55) * 1.18 + Math.cos(z * 0.24 - 0.3) * 0.38 - 0.15;
}

/**
 * Continuous world topography heightfield across both the parcel and surrounding Serra valley.
 * Domain-warped FBM ridges + asymmetric western highland Serra + sculpted fluvial gorge +
 * gently terraced eastern productive slope.
 */
export function groundHeightAt(x: number, z: number): number {
  // Subtle domain warp for realistic geological folding
  const wx = x + (fbm(x * 0.21 + 1.3, z * 0.21 - 2.4, 3) - 0.5) * 1.25;
  const wz = z + (fbm(x * 0.21 - 4.7, z * 0.21 + 3.1, 3) - 0.5) * 1.25;

  const macro = fbm(wx * 0.26 + 4.1, wz * 0.26 + 2.7, 5);
  const ridged = 1.0 - Math.abs(fbm(wx * 0.22 - 1.8, wz * 0.22 + 5.2, 4) * 2.0 - 1.0);
  const serraRidge = Math.pow(Math.max(0, ridged), 2.15) * 1.85;

  // Higher Serra massif on the western Reserva Legal flank, gentler terraced east
  const westMassif = THREE.MathUtils.smoothstep(-x, -1.0, 3.6) * 0.72;
  const eastTerrace = THREE.MathUtils.smoothstep(x, 0.8, 3.5) * 0.22;

  const riverDist = Math.abs(x - riverCenterX(z));
  const mainChannel = Math.exp(-(riverDist * riverDist) / 0.62) * 1.15;
  const floodPlain = Math.exp(-(riverDist * riverDist) / 2.2) * 0.32;

  // Soft elevation continuity beyond the parcel into the surrounding valley
  const dist = Math.hypot(x, z);
  const outerSerra =
    THREE.MathUtils.smoothstep(dist, 5.2, 16.5) *
    (Math.pow(fbm(x * 0.068 + 8.1, z * 0.068 - 4.4, 4), 1.55) * 7.8 + 0.6);

  const rawHeight =
    macro * 0.92 + serraRidge * 0.78 + westMassif - eastTerrace - mainChannel - floodPlain + outerSerra;

  return Math.max(-0.34, rawHeight - 0.18);
}

/**
 * Estimates finite-difference terrain slope magnitude at (x, z) for rock/soil/vegetation realism.
 */
export function groundSlopeAt(x: number, z: number): number {
  const eps = 0.08;
  const hx = (groundHeightAt(x + eps, z) - groundHeightAt(x - eps, z)) / (2 * eps);
  const hz = (groundHeightAt(x, z + eps) - groundHeightAt(x, z - eps)) / (2 * eps);
  return Math.hypot(hx, hz);
}

/**
 * Generates high-detail procedural terrain albedo (SRGBColorSpace) with slope-exposed rock strata,
 * riparian alluvial banks, eastern agricultural mosaic tone, and valley ambient occlusion.
 */
export function createTerrainAlbedoTexture(
  biome: BiomePreset,
  maxAnisotropy: number,
  highDetail = true,
): THREE.CanvasTexture {
  const size = highDetail ? 768 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const preset = BIOME_PRESETS[biome];

  const cLow = new THREE.Color(preset.terrainLow);
  const cMid = new THREE.Color(preset.terrainMid);
  const cHigh = new THREE.Color(preset.terrainHigh);
  const cRock = new THREE.Color('#6F6B60');
  const cWaterBank = new THREE.Color('#5A5545');
  const cPasture = new THREE.Color('#8E9664');
  const tmp = new THREE.Color();

  const img = ctx.createImageData(size, size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const v = py / (size - 1);
      const wx = (u - 0.5) * 8.4;
      const wz = (v - 0.5) * 8.4;
      const h = groundHeightAt(wx, wz);
      const slope = groundSlopeAt(wx, wz);
      const riverDist = Math.abs(wx - riverCenterX(wz));

      const microGrain = (noise2(wx * 9.5, wz * 9.5) - 0.5) * 0.065;
      const macroVar = (fbm(wx * 0.9 + 2.1, wz * 0.9 - 1.4, 3) - 0.5) * 0.09;

      if (h < 0.65) {
        tmp.copy(cLow).lerp(cMid, Math.max(0, Math.min(1, (h + 0.15) / 0.8)));
      } else {
        tmp.copy(cMid).lerp(cHigh, Math.max(0, Math.min(1, (h - 0.65) / 1.45)));
      }

      // Subtle cultivated mosaic variation on gentler eastern valley slope
      const eastCultivation =
        THREE.MathUtils.smoothstep(wx, 0.85, 2.2) *
        (1 - THREE.MathUtils.smoothstep(slope, 0.35, 0.72)) *
        (riverDist > 0.75 ? 1 : 0);
      if (eastCultivation > 0.01) {
        const furrow = Math.sin((wx * 3.8 + wz * 1.4) * 3.1) * 0.025;
        tmp.lerp(cPasture, eastCultivation * 0.34);
        tmp.offsetHSL(0, 0, furrow);
      }

      // Expose mineral granite/gneiss rock on steeper Serra escarpments
      const rockMix = THREE.MathUtils.smoothstep(slope, 0.55, 1.18);
      if (rockMix > 0.01) {
        tmp.lerp(cRock, rockMix * 0.68);
      }

      // Dark moist alluvial silt & river pebble banks near channel
      if (riverDist < 0.52) {
        const bankMix = 1 - THREE.MathUtils.smoothstep(riverDist, 0.14, 0.52);
        tmp.lerp(cWaterBank, bankMix * 0.76);
      }

      // Soft baked valley ambient occlusion
      const ao = THREE.MathUtils.clamp(0.82 + h * 0.16, 0.74, 1.06);

      const idx = (py * size + px) * 4;
      img.data[idx] = Math.max(0, Math.min(255, Math.round((tmp.r * ao + microGrain + macroVar) * 255)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round((tmp.g * ao + microGrain + macroVar) * 255)));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round((tmp.b * ao + microGrain + macroVar) * 255)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates micro-relief grayscale bump map for sunlit soil/rock shading crispness.
 */
export function createTerrainBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const wx = (px / (size - 1) - 0.5) * 8.4;
      const wz = (py / (size - 1) - 0.5) * 8.4;
      const fine = fbm(wx * 5.2, wz * 5.2, 4);
      const val = Math.max(0, Math.min(255, Math.round(fine * 255)));
      const idx = (py * size + px) * 4;
      img.data[idx] = val;
      img.data[idx + 1] = val;
      img.data[idx + 2] = val;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a realistic stratified geological cross-section texture (topsoil -> clay/laterite -> saprolite -> bedrock)
 * for the sculpted cutaway side walls of the polygonal rural parcel.
 */
export function createStrataSideTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  const cTopsoil = new THREE.Color('#3C4530');
  const cLaterite = new THREE.Color('#6B513B');
  const cSaprolite = new THREE.Color('#4B463D');
  const cBedrock = new THREE.Color('#202A27');
  const tmp = new THREE.Color();

  for (let py = 0; py < h; py++) {
    const v = py / (h - 1); // 0 = top rim, 1 = bottom bedrock
    for (let px = 0; px < w; px++) {
      const u = px / (w - 1);
      const strataWave = (fbm(u * 6.0, v * 3.0, 3) - 0.5) * 0.12;
      const depth = THREE.MathUtils.clamp(v + strataWave, 0, 1);
      const grain = (noise2(u * 38, v * 28) - 0.5) * 0.06;

      if (depth < 0.14) {
        tmp.copy(cTopsoil).lerp(cLaterite, depth / 0.14);
      } else if (depth < 0.48) {
        tmp.copy(cLaterite).lerp(cSaprolite, (depth - 0.14) / 0.34);
      } else {
        tmp.copy(cSaprolite).lerp(cBedrock, (depth - 0.48) / 0.52);
      }

      // Fine horizontal sedimentary/mineral striations
      const band = Math.sin(depth * 42.0) * 0.018;
      const idx = (py * w + px) * 4;
      img.data[idx] = Math.max(0, Math.min(255, Math.round((tmp.r + grain + band) * 255)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round((tmp.g + grain + band) * 255)));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round((tmp.b + grain + band) * 255)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp cartographic topographic isolines (major in lime, minor in soft atmospheric white)
 * masked cleanly inside the irregular rural parcel polygon.
 */
export function createContourOverlayTexture(maxAnisotropy: number, highDetail = true): THREE.CanvasTexture {
  const size = highDetail ? 768 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const wx = (px / (size - 1) - 0.5) * 8.4;
      const wz = (py / (size - 1) - 0.5) * 8.4;
      const sd = signedParcelDistance(wx, wz);
      const idx = (py * size + px) * 4;

      if (sd < -0.05) {
        img.data[idx + 3] = 0;
        continue;
      }

      const h = groundHeightAt(wx, wz);
      const edgeFade = THREE.MathUtils.smoothstep(sd, -0.05, 0.28);
      const frac = Math.abs((((h * 6.5) % 1) + 1) % 1);
      const isMinor = frac < 0.042 || frac > 0.958;
      const majorFrac = Math.abs((((h * 1.625) % 1) + 1) % 1);
      const isMajor = majorFrac < 0.028 || majorFrac > 0.972;

      if (isMajor) {
        img.data[idx] = 197;
        img.data[idx + 1] = 246;
        img.data[idx + 2] = 74;
        img.data[idx + 3] = Math.round(220 * edgeFade);
      } else if (isMinor) {
        img.data[idx] = 232;
        img.data[idx + 1] = 234;
        img.data[idx + 2] = 226;
        img.data[idx + 3] = Math.round(115 * edgeFade);
      } else {
        img.data[idx + 3] = 0;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates soft radial atmospheric mist / contact grounding texture.
 */
export function createSoftRadialTexture(innerColor: string, outerRgba: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.55, innerColor);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
