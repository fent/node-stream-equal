import { createRequire } from 'node:module';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { withCodSpeed } from '@codspeed/tinybench-plugin';
import { Bench } from 'tinybench';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const streamEqual = require(path.resolve(__dirname, '..'));

const makeChunks = (totalBytes, chunkSize, flipIndex = -1) => {
  const buf = Buffer.alloc(totalBytes);
  for (let i = 0; i < totalBytes; i++) {
    buf[i] = i & 0xff;
  }
  if (flipIndex >= 0) {
    buf[flipIndex] ^= 0xff;
  }
  const chunks = [];
  for (let offset = 0; offset < totalBytes; offset += chunkSize) {
    chunks.push(buf.subarray(offset, Math.min(offset + chunkSize, totalBytes)));
  }
  return chunks;
};

const chunks1M_16K = makeChunks(1024 * 1024, 16 * 1024);
const chunks1M_4K = makeChunks(1024 * 1024, 4 * 1024);
const chunks4M_64K = makeChunks(4 * 1024 * 1024, 64 * 1024);
const chunks1M_diffLast = makeChunks(1024 * 1024, 16 * 1024, 1024 * 1024 - 1);
const chunks1M_diffFirst = makeChunks(1024 * 1024, 16 * 1024, 0);

const toStream = (chunks) => {
  let i = 0;
  return new Readable({
    read() {
      this.push(i < chunks.length ? chunks[i++] : null);
    },
  });
};

const useCodSpeed = process.argv.includes('--codspeed');
const bench = useCodSpeed
  ? withCodSpeed(new Bench())
  : new Bench({ time: 200 });

bench.add('equal 1MB (16KB chunks)', () =>
  streamEqual(toStream(chunks1M_16K), toStream(chunks1M_16K)),
);
bench.add('equal 1MB (16KB vs 4KB chunks)', () =>
  streamEqual(toStream(chunks1M_16K), toStream(chunks1M_4K)),
);
bench.add('equal 4MB (64KB chunks)', () =>
  streamEqual(toStream(chunks4M_64K), toStream(chunks4M_64K)),
);
bench.add('unequal 1MB (diff at last byte)', () =>
  streamEqual(toStream(chunks1M_16K), toStream(chunks1M_diffLast)),
);
bench.add('unequal 1MB (diff at first byte)', () =>
  streamEqual(toStream(chunks1M_16K), toStream(chunks1M_diffFirst)),
);

await bench.run();
console.table(bench.table());
