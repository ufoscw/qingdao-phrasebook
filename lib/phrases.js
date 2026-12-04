// 문구 병합·발음·id
import { CATEGORIES, BASE_PHRASES } from '../data/phrases.js';
import { toReading } from './hangul.js';

const ORDER = new Map(CATEGORIES.map((c, i) => [c.id, i]));
const cache = new Map();

export function withReading(p) {
  let r = cache.get(p.zh);
  if (!r) { r = toReading(p.zh); cache.set(p.zh, r); }
  return { ...p, pinyin: r.pinyin, hangul: p.hangul?.trim() ? p.hangul : r.hangul };
}

export function allPhrases(user) {
  return [...BASE_PHRASES, ...user]
    .map((p, i) => [p, i])
    .sort((a, b) => (ORDER.get(a[0].cat) ?? 0) - (ORDER.get(b[0].cat) ?? 0) || a[1] - b[1])
    .map(([p]) => p);
}

let seq = 0;
export function newId() {
  return `u-${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const key = (p) => `${p.cat}\u0000${p.zh.trim()}`;

export function mergeImported(user, incoming) {
  const seen = new Set([...BASE_PHRASES, ...user].map(key));
  const list = [...user];
  let added = 0;
  for (const p of incoming) {
    if (seen.has(key(p))) continue;
    seen.add(key(p));
    list.push({ ...p, id: newId(), user: true });
    added++;
  }
  return { list, added };
}
