import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Pure Node PNG encoder for crisp Terra CAR isometric strata PWA icons
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, {level: 9});
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function pointInDiamond(px, py, cx, cy, rx, ry) {
  return Math.abs(px - cx) / rx + Math.abs(py - cy) / ry <= 1.0;
}

function renderTerraIcon(size, safeMarginRatio = 0.0) {
  const buf = Buffer.alloc(size * size * 4);
  const scale = 1 - safeMarginRatio * 2;
  const cx = size / 2;
  const cy = size / 2;
  const rx = size * 0.32 * scale;
  const ry = size * 0.16 * scale;
  const stepY = size * 0.11 * scale;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Base: Floresta #004D32
      let r = 0, g = 77, b = 50, a = 255;

      // Layer 1 (bottom): Solo #E7D3B2
      if (pointInDiamond(x, y, cx, cy + stepY * 1.15, rx, ry)) {
        r = 231; g = 211; b = 178;
      }
      // Layer 2 (middle): Vegetação #00A83B with Água border
      if (pointInDiamond(x, y, cx, cy + stepY * 0.1, rx, ry)) {
        const d = Math.abs(x - cx) / rx + Math.abs(y - (cy + stepY * 0.1)) / ry;
        if (d > 0.91) {
          r = 41; g = 159; b = 200; // Água #299FC8
        } else {
          r = 0; g = 168; b = 59; // Vegetação #00A83B
        }
      }
      // Layer 3 (top): Lima #C5F64A
      const topCy = cy - stepY * 0.95;
      if (pointInDiamond(x, y, cx, topCy, rx, ry)) {
        r = 197; g = 246; b = 74;
        // Center anchor dot in Floresta #004D32
        const dist = Math.hypot(x - cx, y - topCy);
        if (dist < size * 0.045 * scale) {
          r = 0; g = 77; b = 50;
        }
      }

      const idx = (y * size + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = a;
    }
  }
  return encodePNG(size, size, buf);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, {recursive: true});
fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), renderTerraIcon(192, 0.04));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), renderTerraIcon(512, 0.04));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), renderTerraIcon(512, 0.16));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderTerraIcon(180, 0.04));
console.log('Generated valid PNG PWA icons in public/');
