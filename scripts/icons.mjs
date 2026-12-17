// Draws the app icons (icons/icon.svg and the PNGs) from one pixel design. No dependencies.
// Run: node scripts/icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [0x0e, 0x0d, 0x12], PINK = [0xff, 0x3e, 0xa5], TEAL = [0x1f, 0xe5, 0xcf], CREAM = [0xf5, 0xf1, 0xe8];
// Design on a 32×32 grid: teal block offset behind a pink block with a cream border, and a pixel "D".
// The letter D on a 6×7 grid of 2×2 cells, with a rounded right side.
const D = ['111100', '110110', '110011', '110011', '110011', '110110', '111100'];
function shapes() {
  const s = [];
  s.push({ x: 0, y: 0, w: 32, h: 32, c: BG });
  s.push({ x: 8, y: 8, w: 19, h: 19, c: TEAL });
  s.push({ x: 5, y: 5, w: 19, h: 19, c: CREAM });
  s.push({ x: 6, y: 6, w: 17, h: 17, c: PINK });
  D.forEach((row, y) => [...row].forEach((b, x) => b === '1' && s.push({ x: 9 + x * 2, y: 8 + y * 2, w: 2, h: 2, c: BG })));
  return s;
}

function png(size) {
  const k = size / 32;
  const px = Buffer.alloc(size * size * 3);
  for (const r of shapes()) {
    for (let y = Math.round(r.y * k); y < Math.round((r.y + r.h) * k); y++) {
      for (let x = Math.round(r.x * k); x < Math.round((r.x + r.w) * k); x++) px.set(r.c, (y * size + x) * 3);
    }
  }
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">\n`
  + shapes().map((r) => `  <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${hex(r.c)}"/>`).join('\n') + '\n</svg>\n';
const dir = new URL('../app/icons/', import.meta.url).pathname;
writeFileSync(dir + 'icon.svg', svg);
for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) writeFileSync(dir + name, png(size));
console.log('icons written');
