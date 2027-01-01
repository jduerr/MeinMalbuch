import { readFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

function wave(kind: 'water' | 'chime') {
  const rate = 22050;
  const count = Math.round(rate * (kind === 'water' ? 1.08 : 0.6));
  const buffer = Buffer.alloc(44 + count * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(count * 2, 40);
  let seed = 120017;
  let filtered = 0;
  for (let i = 0; i < count; i++) {
    const time = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    filtered += 0.16 * ((seed / 2147483648 - 1) - filtered);
    const swell = Math.sin(Math.PI * i / count) ** 2;
    const water = filtered * swell * (0.32 + 0.16 * Math.sin(time * 17))
      + 0.037 * swell * Math.sin(2 * Math.PI * (150 * time + 180 * time ** 2));
    const bell = (Math.sin(time * 2 * Math.PI * 730) + 0.22 * Math.sin(time * 2 * Math.PI * 1721))
      * Math.min(1, time * 150) * Math.exp(-8 * time) * swell ** 0.25 * 0.22;
    buffer.writeInt16LE(Math.round(32767 * (kind === 'water' ? water : bell)), 44 + i * 2);
  }
  return buffer;
}

export function resources() {
  const svg = readFileSync('public/icon.svg', 'utf8');
  const maskable = svg.replace('rx="98"', '').replace('<path d="M153', '<g transform="translate(51.2 51.2) scale(.8)"><path d="M153')
    .replace('</svg>', '</g></svg>');
  const icon = (source: string, value: number) => new Resvg(source, { fitTo: { mode: 'width', value } }).render().asPng();
  return new Map<string, Buffer>([
    ['icon-192.png', icon(svg, 192)], ['icon-512.png', icon(svg, 512)],
    ['icon-maskable.png', icon(maskable, 512)],
    ['sounds/water.wav', wave('water')], ['sounds/chime.wav', wave('chime')],
  ]);
}
