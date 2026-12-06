import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  UnsignedByteType,
} from "three";
import { CONTINENT_POLYGONS, INLAND_SEAS, LINGUISTIC_HUBS, type LonLatPolygon } from "./geoData";

export interface EarthTextureBundle {
  map: CanvasTexture;
  normalMap: DataTexture;
  roughnessMap: CanvasTexture;
  metalnessMap: CanvasTexture;
  emissiveMap: CanvasTexture;
  dispose: () => void;
}

function projectPoly(ctx: CanvasRenderingContext2D, poly: LonLatPolygon, w: number, h: number) {
  ctx.beginPath();
  for (let i = 0; i < poly.length; i++) {
    const pt = poly[i];
    if (!pt) continue;
    const [lon, lat] = pt;
    const x = ((lon + 180) / 360) * w;
    const y = ((90 - lat) / 180) * h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawPolygons(ctx: CanvasRenderingContext2D, polys: ReadonlyArray<LonLatPolygon>, w: number, h: number) {
  for (const poly of polys) {
    projectPoly(ctx, poly, w, h);
    ctx.fill();
  }
}

function strokePolygons(ctx: CanvasRenderingContext2D, polys: ReadonlyArray<LonLatPolygon>, w: number, h: number) {
  for (const poly of polys) {
    projectPoly(ctx, poly, w, h);
    ctx.stroke();
  }
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function configureCanvasTexture(canvas: HTMLCanvasElement, anisotropy: number, srgb: boolean): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = Math.max(1, Math.min(8, anisotropy));
  if (srgb) {
    tex.colorSpace = SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic 2D value noise for organic bathymetry & continental topography. */
function hash2(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, periodX: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % periodX) + periodX) % periodX;
  const x1 = (x0 + 1) % periodX;
  const a = hash2(x0, iy);
  const b = hash2(x1, iy);
  const c = hash2(x0, iy + 1);
  const d = hash2(x1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(u: number, v: number): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 6;
  for (let o = 0; o < 4; o++) {
    sum += amp * smoothNoise(u * freq, v * (freq * 0.5), freq);
    freq *= 2;
    amp *= 0.5;
  }
  return sum;
}

/**
 * Generates synchronized procedural PBR Earth maps:
 * - Albedo (`map`, sRGB): deep navy-blue oceans with subtle bathymetry & brushed metallic champagne-gold continents
 * - Tangent-space Sobel `normalMap` (linear): realistic coastal bevels + organic terrain relief
 * - `roughnessMap` (linear): calibrated ocean sheen vs brushed metallic land
 * - `metalnessMap` (linear): non-metallic oceans vs brushed gold landmasses
 * - `emissiveMap` (sRGB): subtle restrained coastal & linguistic-hub illumination
 */
export function createProceduralEarthTextures(options: {
  lightweight: boolean;
  anisotropy: number;
}): EarthTextureBundle {
  const width = options.lightweight ? 1024 : 2048;
  const height = options.lightweight ? 512 : 1024;
  const scale = width / 2048;

  // Build clean land-vs-sea mask canvas first so pixel terrain & normal map align 1:1
  const maskCanvas = makeCanvas(width, height);
  const mCtx = maskCanvas.getContext("2d")!;
  mCtx.fillStyle = "#000000";
  mCtx.fillRect(0, 0, width, height);
  mCtx.fillStyle = "#FFFFFF";
  drawPolygons(mCtx, CONTINENT_POLYGONS, width, height);
  mCtx.fillStyle = "#000000";
  drawPolygons(mCtx, INLAND_SEAS, width, height);
  const maskPixels = mCtx.getImageData(0, 0, width, height).data;

  // Also compute soft blurred shelf/edge distance map using downscaled canvas
  const shelfCanvas = makeCanvas(width, height);
  const sCtx = shelfCanvas.getContext("2d")!;
  sCtx.fillStyle = "#000000";
  sCtx.fillRect(0, 0, width, height);
  sCtx.filter = `blur(${Math.max(3, Math.round(7 * scale))}px)`;
  sCtx.drawImage(maskCanvas, 0, 0);
  sCtx.filter = "none";
  const shelfPixels = sCtx.getImageData(0, 0, width, height).data;

  // 1. Albedo & Elevation Heightfield buffers
  const albedoCanvas = makeCanvas(width, height);
  const ctx = albedoCanvas.getContext("2d")!;
  const albedoImg = ctx.createImageData(width, height);
  const aData = albedoImg.data;
  const heightField = new Float32Array(width * height);

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const latFactor = Math.sin(v * Math.PI); // 1 at equator, 0 at poles
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const p4 = idx * 4;
      const u = x / width;
      const land = (maskPixels[p4] ?? 0) / 255;
      const shelf = (shelfPixels[p4] ?? 0) / 255;
      const n = fbm(u, v);

      if (land > 0.45) {
        // Brushed metallic champagne-gold continent with organic topographic shading
        const interiorRidge = Math.max(0, n - 0.35) * 1.45;
        const coastalRim = Math.max(0, 1 - Math.abs(shelf - 0.5) * 3.2);
        const shade = 0.72 + interiorRidge * 0.42 + coastalRim * 0.16;

        // Warm champagne gold gradient: #9E804B -> #DEC082 -> #EFE0B8
        const r = Math.min(255, Math.round((168 + interiorRidge * 54 + coastalRim * 22) * shade));
        const g = Math.min(255, Math.round((137 + interiorRidge * 44 + coastalRim * 20) * shade));
        const b = Math.min(255, Math.round((82 + interiorRidge * 28 + coastalRim * 16) * shade));
        aData[p4] = r;
        aData[p4 + 1] = g;
        aData[p4 + 2] = b;
        aData[p4 + 3] = 255;

        heightField[idx] = 0.42 + interiorRidge * 0.52 + coastalRim * 0.12;
      } else {
        // Deep elegant midnight navy-blue ocean with subtle continental shelf & bathymetry
        const shelfGlow = Math.pow(shelf, 1.35) * 0.75;
        const depthVar = (n - 0.5) * 14;
        const r = Math.max(5, Math.min(48, Math.round(7 + shelfGlow * 22 + latFactor * 3 + depthVar * 0.4)));
        const g = Math.max(12, Math.min(82, Math.round(18 + shelfGlow * 42 + latFactor * 7 + depthVar * 0.6)));
        const b = Math.max(26, Math.min(130, Math.round(40 + shelfGlow * 66 + latFactor * 14 + depthVar)));
        aData[p4] = r;
        aData[p4 + 1] = g;
        aData[p4 + 2] = b;
        aData[p4 + 3] = 255;

        heightField[idx] = 0.04 + n * 0.06 + shelfGlow * 0.08;
      }
    }
  }
  ctx.putImageData(albedoImg, 0, 0);

  // Subtle cartographic graticule lines over ocean
  ctx.save();
  ctx.strokeStyle = "rgba(232, 199, 131, 0.055)";
  ctx.lineWidth = Math.max(0.7, 1 * scale);
  for (let lon = -150; lon <= 180; lon += 30) {
    const gx = ((lon + 180) / 360) * width;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const gy = ((90 - lat) / 180) * height;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp illuminated champagne-gold coastlines + inland sea edges
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(248, 229, 180, 0.78)";
  ctx.lineWidth = Math.max(0.9, 1.45 * scale);
  strokePolygons(ctx, CONTINENT_POLYGONS, width, height);
  strokePolygons(ctx, INLAND_SEAS, width, height);
  ctx.restore();

  // Subtle golden glow on primary linguistic hubs
  for (const hub of LINGUISTIC_HUBS) {
    if (!hub.primary) continue;
    const hx = ((hub.lon + 180) / 360) * width;
    const hy = ((90 - hub.lat) / 180) * height;
    const hr = 18 * scale;
    const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
    hg.addColorStop(0, "rgba(255, 246, 214, 0.92)");
    hg.addColorStop(0.45, "rgba(232, 199, 131, 0.35)");
    hg.addColorStop(1, "rgba(232, 199, 131, 0)");
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Sobel Tangent-Space Normal Map from heightField (linear)
  const normalData = new Uint8Array(width * height * 4);
  const strength = options.lightweight ? 3.2 : 4.6;
  for (let y = 0; y < height; y++) {
    const ym1 = Math.max(0, y - 1);
    const yp1 = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const xm1 = (x - 1 + width) % width;
      const xp1 = (x + 1) % width;

      const tl = heightField[ym1 * width + xm1]!;
      const t = heightField[ym1 * width + x]!;
      const tr = heightField[ym1 * width + xp1]!;
      const l = heightField[y * width + xm1]!;
      const r = heightField[y * width + xp1]!;
      const bl = heightField[yp1 * width + xm1]!;
      const b = heightField[yp1 * width + x]!;
      const br = heightField[yp1 * width + xp1]!;

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const p4 = (y * width + x) * 4;
      normalData[p4] = Math.round((nx * 0.5 + 0.5) * 255);
      normalData[p4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalData[p4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalData[p4 + 3] = 255;
    }
  }
  const normalMap = new DataTexture(normalData, width, height, RGBAFormat, UnsignedByteType);
  normalMap.flipY = true;
  normalMap.wrapS = RepeatWrapping;
  normalMap.wrapT = RepeatWrapping;
  normalMap.minFilter = LinearMipmapLinearFilter;
  normalMap.magFilter = LinearFilter;
  normalMap.generateMipmaps = true;
  normalMap.anisotropy = Math.max(1, Math.min(8, options.anisotropy));
  normalMap.needsUpdate = true;

  // 3. Roughness Map (Oceans satin-glossy ~0.34, Brushed Gold Continents ~0.32, Coastlines ~0.20)
  const roughCanvas = makeCanvas(width, height);
  const rCtx = roughCanvas.getContext("2d")!;
  rCtx.fillStyle = "#5A5A5A"; // ~0.35 ocean sheen
  rCtx.fillRect(0, 0, width, height);
  rCtx.fillStyle = "#525252"; // ~0.32 brushed metallic continents
  drawPolygons(rCtx, CONTINENT_POLYGONS, width, height);
  rCtx.fillStyle = "#5A5A5A";
  drawPolygons(rCtx, INLAND_SEAS, width, height);
  rCtx.strokeStyle = "#323232"; // ~0.20 crisp metallic shoreline highlights
  rCtx.lineWidth = Math.max(1.2, 2.2 * scale);
  rCtx.lineJoin = "round";
  strokePolygons(rCtx, CONTINENT_POLYGONS, width, height);

  // 4. Metalness Map (Oceans low ~0.08 so blue stays deep; Continents high brushed gold ~0.78)
  const metalCanvas = makeCanvas(width, height);
  const metCtx = metalCanvas.getContext("2d")!;
  metCtx.fillStyle = "#141414"; // 0.08 ocean metalness
  metCtx.fillRect(0, 0, width, height);
  metCtx.fillStyle = "#C7C7C7"; // 0.78 brushed gold continents
  drawPolygons(metCtx, CONTINENT_POLYGONS, width, height);
  metCtx.fillStyle = "#141414";
  drawPolygons(metCtx, INLAND_SEAS, width, height);
  metCtx.strokeStyle = "#E6E6E6"; // 0.90 gold coastline rim
  metCtx.lineWidth = Math.max(1.2, 2.4 * scale);
  metCtx.lineJoin = "round";
  strokePolygons(metCtx, CONTINENT_POLYGONS, width, height);

  // 5. Emissive Map (Very restrained golden coastal rim & hub glow for natural night side)
  const emissiveCanvas = makeCanvas(width, height);
  const eCtx = emissiveCanvas.getContext("2d")!;
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, width, height);
  eCtx.lineJoin = "round";
  eCtx.strokeStyle = "rgba(218, 182, 108, 0.36)";
  eCtx.lineWidth = Math.max(1, 1.6 * scale);
  strokePolygons(eCtx, CONTINENT_POLYGONS, width, height);
  strokePolygons(eCtx, INLAND_SEAS, width, height);

  for (const hub of LINGUISTIC_HUBS) {
    const hx = ((hub.lon + 180) / 360) * width;
    const hy = ((90 - hub.lat) / 180) * height;
    const hr = (hub.primary ? 20 : 10) * scale;
    const hg = eCtx.createRadialGradient(hx, hy, 0, hx, hy, hr);
    hg.addColorStop(0, "rgba(255, 240, 198, 0.92)");
    hg.addColorStop(0.45, "rgba(232, 199, 131, 0.4)");
    hg.addColorStop(1, "rgba(0, 0, 0, 0)");
    eCtx.fillStyle = hg;
    eCtx.beginPath();
    eCtx.arc(hx, hy, hr, 0, Math.PI * 2);
    eCtx.fill();
  }

  const map = configureCanvasTexture(albedoCanvas, options.anisotropy, true);
  const roughnessMap = configureCanvasTexture(roughCanvas, options.anisotropy, false);
  const metalnessMap = configureCanvasTexture(metalCanvas, options.anisotropy, false);
  const emissiveMap = configureCanvasTexture(emissiveCanvas, options.anisotropy, true);

  return {
    map,
    normalMap,
    roughnessMap,
    metalnessMap,
    emissiveMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      metalnessMap.dispose();
      emissiveMap.dispose();
    },
  };
}
