import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.resolve(__dirname, '../public/icons');
fs.mkdirSync(iconsDir, { recursive: true });

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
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
    raw[y * (stride + 1)] = 0; // no filter
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function drawIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = size;
  const radius = s * 0.22;

  const setPixel = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= s || y >= s) return;
    const idx = (y * s + x) * 4;
    const alpha = a / 255;
    const inv = 1 - alpha;
    rgba[idx] = Math.round(r * alpha + rgba[idx] * inv);
    rgba[idx + 1] = Math.round(g * alpha + rgba[idx + 1] * inv);
    rgba[idx + 2] = Math.round(b * alpha + rgba[idx + 2] * inv);
    rgba[idx + 3] = Math.min(255, Math.round(a + rgba[idx + 3] * inv));
  };

  // Rounded dark charcoal background (#18181B) with subtle border
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const cx = Math.min(Math.max(x + 0.5, radius), s - radius);
      const cy = Math.min(Math.max(y + 0.5, radius), s - radius);
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius) {
        const edge = radius - dist;
        const aa = Math.min(1, edge * 1.4);
        const isBorder = edge < Math.max(1, s * 0.04);
        const r = isBorder ? 63 : 24;
        const g = isBorder ? 63 : 24;
        const b = isBorder ? 70 : 27;
        setPixel(x, y, r, g, b, Math.round(255 * aa));
      }
    }
  }

  // Draw a crisp modular 2x2 Lego-inspired block grid in white/indigo accent
  const fillRoundedRect = (rx, ry, rw, rh, rr, r, g, b, a = 255) => {
    for (let y = Math.floor(ry); y < Math.ceil(ry + rh); y++) {
      for (let x = Math.floor(rx); x < Math.ceil(rx + rw); x++) {
        const cx = Math.min(Math.max(x + 0.5, rx + rr), rx + rw - rr);
        const cy = Math.min(Math.max(y + 0.5, ry + rr), ry + rh - rr);
        const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (dist <= rr) {
          const aa = Math.min(1, (rr - dist) * 1.4);
          setPixel(x, y, r, g, b, Math.round(a * aa));
        }
      }
    }
  };

  const pad = s * 0.22;
  const gap = Math.max(1, s * 0.06);
  const block = (s - pad * 2 - gap) / 2;
  const br = Math.max(1, s * 0.05);

  // Top-left block (clean white)
  fillRoundedRect(pad, pad, block, block, br, 244, 244, 245);
  // Top-right block (subtle slate)
  fillRoundedRect(pad + block + gap, pad, block, block, br, 161, 161, 170);
  // Bottom-left block (indigo/blue highlight)
  fillRoundedRect(pad, pad + block + gap, block, block, br, 96, 165, 250);
  // Bottom-right block (clean white)
  fillRoundedRect(pad + block + gap, pad + block + gap, block, block, br, 244, 244, 245);

  return encodePNG(s, s, rgba);
}

for (const size of [16, 48, 128]) {
  fs.writeFileSync(path.join(iconsDir, `icon${size}.png`), drawIcon(size));
}

console.log('Generated icons 16, 48, 128 in public/icons/');
