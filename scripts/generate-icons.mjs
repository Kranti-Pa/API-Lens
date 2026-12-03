import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icon');

function crc32(buffer) {
  let crc = ~0;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([name, data]);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = pixel(x, y, size);
      const index = row + 1 + x * 4;
      raw[index] = r;
      raw[index + 1] = g;
      raw[index + 2] = b;
      raw[index + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function lens(x, y, size) {
  const px = x + 0.5;
  const py = y + 0.5;
  const radius = size * 0.5;
  const dx = px - radius;
  const dy = py - radius;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const corner = size * 0.22;
  const left = Math.min(px, size - px);
  const top = Math.min(py, size - py);
  const outside =
    left < corner &&
    top < corner &&
    Math.sqrt((corner - left) ** 2 + (corner - top) ** 2) > corner;
  if (outside) return [0, 0, 0, 0];

  const ring = size * 0.28;
  const hole = size * 0.16;
  const pupil = size * 0.07;
  if (Math.abs(distance - ring) <= Math.max(1, size * 0.045)) return [45, 212, 191, 255];
  if (distance <= pupil) return [45, 212, 191, 255];
  if (distance <= hole) return [16, 20, 26, 255];
  return [16, 20, 26, 255];
}

mkdirSync(root, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  writeFileSync(join(root, `${size}.png`), png(size, lens));
}
