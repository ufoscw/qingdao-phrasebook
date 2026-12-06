// 문구 배열 ↔ URL 해시 payload (base64url UTF-8 JSON)
import { CATEGORY_IDS } from '../data/categories.js';

const MAX_LEN = 20000;

function toB64url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeShare(phrases) {
  const p = phrases.map(({ cat, ko, zh, en, hangul }) => ({ cat, ko, zh, ...(en ? { en } : {}), ...(hangul ? { hangul } : {}) }));
  return toB64url(JSON.stringify({ v: 1, p }));
}

export function decodeShare(s) {
  if (typeof s !== 'string' || !s || s.length > MAX_LEN || !/^[A-Za-z0-9_-]+$/.test(s)) return null;
  try {
    const data = JSON.parse(fromB64url(s));
    if (data?.v !== 1 || !Array.isArray(data.p) || data.p.length === 0) return null;
    const out = [];
    for (const it of data.p) {
      if (typeof it?.ko !== 'string' || typeof it?.zh !== 'string' || !it.ko.trim() || !it.zh.trim()) return null;
      const item = { cat: CATEGORY_IDS.has(it.cat) ? it.cat : '기본', ko: it.ko.trim(), zh: it.zh.trim() };
      if (typeof it.en === 'string' && it.en.trim()) item.en = it.en.trim();
      if (typeof it.hangul === 'string' && it.hangul.trim()) item.hangul = it.hangul.trim();
      out.push(item);
    }
    return out;
  } catch { return null; }
}
