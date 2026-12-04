import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../lib/store.js';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };

test('round trip user phrases and favs', () => {
  const s = createStore(mem());
  const p = [{ id: 'u-1', cat: '식당', ko: '물 주세요', zh: '请给我水', user: true }];
  assert.equal(s.saveUser(p), true);
  assert.deepEqual(s.loadUser(), p);
  assert.equal(s.saveFavs(['b-기본-1']), true);
  assert.deepEqual(s.loadFavs(), ['b-기본-1']);
});

test('empty storage loads empty', () => {
  const s = createStore(mem());
  assert.deepEqual(s.loadUser(), []);
  assert.deepEqual(s.loadFavs(), []);
});

test('throwing or missing storage degrades', () => {
  for (const st of [broken, undefined, null]) {
    const s = createStore(st);
    assert.deepEqual(s.loadUser(), []);
    assert.equal(s.saveUser([]), false);
    assert.deepEqual(s.loadFavs(), []);
    assert.equal(s.saveFavs([]), false);
  }
});

test('corrupt json loads empty', () => {
  const m = mem(); m.setItem('qp.user.v1', '{nope'); m.setItem('qp.favs.v1', '"str"');
  const s = createStore(m);
  assert.deepEqual(s.loadUser(), []);
  assert.deepEqual(s.loadFavs(), []);
});
