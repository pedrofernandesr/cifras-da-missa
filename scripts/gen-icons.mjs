/**
 * Gera os ícones PNG do PWA (192, 512, maskable e apple-touch-icon) usando apenas
 * módulos nativos do Node (zlib + fs), sem precisar de canvas/sharp.
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function makePng(size, pixelFn) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelFn(x / size, y / size);
      const o = y * stride + 1 + x * 4;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
      raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// Desenha uma cruz + cabeça de nota musical em dourado sobre fundo azul escuro
function draw(u, v) {
  const bg = [30, 58, 95, 255];
  const fg = [251, 191, 36, 255];
  // haste vertical
  const stem = u >= 0.48 && u <= 0.57 && v >= 0.16 && v <= 0.78;
  // braço horizontal da cruz
  const bar = u >= 0.34 && u <= 0.71 && v >= 0.28 && v <= 0.37;
  // cabeça da nota (elipse inclinada embaixo à esquerda da haste)
  const dx = (u - 0.42) / 0.14;
  const dy = (v - 0.76) / 0.11;
  const head = dx * dx + dy * dy <= 1;
  return stem || bar || head ? fg : bg;
}

mkdirSync('public', { recursive: true });
for (const [name, size] of [
  ['pwa-192.png', 192],
  ['pwa-512.png', 512],
  ['maskable-512.png', 512],
  ['apple-touch-icon.png', 180],
]) {
  writeFileSync(join('public', name), makePng(size, draw));
}
console.log('Ícones gerados em public/');
