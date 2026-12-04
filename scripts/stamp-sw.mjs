// sw.js의 CACHE 이름을 앱 파일 내용 해시로 갱신한다: npm run stamp
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('..', import.meta.url);

export function assetHash(assets) {
  const h = createHash('sha256');
  for (const a of assets) {
    if (a === './') continue;
    h.update(a);
    h.update(readFileSync(new URL(a.replace(/^\.\//, ''), ROOT)));
  }
  return h.digest('hex').slice(0, 8);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const swPath = new URL('sw.js', ROOT);
  const sw = readFileSync(swPath, 'utf8');
  const assets = JSON.parse(sw.match(/const ASSETS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
  const next = sw.replace(/const CACHE = '[^']+'/, `const CACHE = 'qp-${assetHash(assets)}'`);
  writeFileSync(swPath, next);
  console.log(next.match(/const CACHE = '[^']+'/)[0]);
}
