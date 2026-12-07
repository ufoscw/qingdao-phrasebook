import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, BASE_PHRASES } from '../data/phrases.js';
import { allPhrases, withReading, newId, mergeImported } from '../lib/phrases.js';

const ORDER = ['기본', '짧은 말', '입국심사', '공항 도착', '이동', '호텔', '산책', '식당', '칭다오', '결제·쇼핑', '귀국', '긴급'];

test('categories fixed order', () => {
  assert.deepEqual(CATEGORIES.map((c) => c.id), ORDER);
});

test('base phrases valid', () => {
  const ids = new Set();
  for (const p of BASE_PHRASES) {
    assert.ok(ORDER.includes(p.cat), p.id);
    assert.ok(!ids.has(p.id), `dup ${p.id}`); ids.add(p.id);
    assert.match(p.id, /^b-/);
    assert.ok(p.ko.trim() && p.zh.trim(), p.id);
  }
  for (const c of ORDER) {
    const n = BASE_PHRASES.filter((p) => p.cat === c).length;
    assert.ok(n >= 8 && n <= (c === '짧은 말' ? 40 : 20), `${c}: ${n}`);
  }
});

test('every base phrase gets a full hangul reading', () => {
  for (const p of BASE_PHRASES) {
    const r = withReading(p);
    if (!/[A-Za-z]/.test(p.zh)) assert.doesNotMatch(r.hangul, /[a-zü]/, `${p.id} ${p.zh} → ${r.hangul}`);
    assert.ok(r.pinyin.length > 0, p.id);
  }
});

test('hangul override wins', () => {
  const r = withReading({ id: 'x', cat: '기본', ko: 'a', zh: '你好', hangul: 'X' });
  assert.equal(r.hangul, 'X');
  assert.equal(withReading({ id: 'x', cat: '기본', ko: 'a', zh: '你好' }).hangul, '니 하오');
});

test('allPhrases keeps category order and appends user', () => {
  const u = [{ id: 'u-1', cat: '기본', ko: 'a', zh: '好', user: true }];
  const all = allPhrases(u);
  assert.equal(all.length, BASE_PHRASES.length + 1);
  const basic = all.filter((p) => p.cat === '기본');
  assert.equal(basic[basic.length - 1].id, 'u-1');
});

test('newId unique', () => {
  const a = new Set(Array.from({ length: 200 }, newId));
  assert.equal(a.size, 200);
  for (const id of a) assert.match(id, /^u-/);
});

test('mergeImported skips duplicates by cat+zh', () => {
  const user = [{ id: 'u-1', cat: '식당', ko: '물', zh: '水', user: true }];
  const r1 = mergeImported(user, [{ cat: '식당', ko: '물이요', zh: '水' }]);
  assert.equal(r1.added, 0); assert.equal(r1.list.length, 1);
  const base = BASE_PHRASES[0];
  assert.equal(mergeImported([], [{ cat: base.cat, ko: base.ko, zh: base.zh }]).added, 0);
  const r2 = mergeImported(user, [{ cat: '식당', ko: '차', zh: '茶' }, { cat: '식당', ko: '차', zh: '茶' }]);
  assert.equal(r2.added, 1); assert.equal(r2.list.length, 2);
  assert.equal(r2.list[1].user, true); assert.match(r2.list[1].id, /^u-/);
});

test('review fixes: natural phrases present', () => {
  const zh = BASE_PHRASES.map((p) => p.zh);
  assert.ok(!zh.some((z) => z.includes('丈夫')), 'no 太太（丈夫）');
  for (const z of ['我们是夫妻，一起来的', '收件人手机尾号是这个', '我来取快递，收件人是我', '快递一共有五箱', '快递箱也请帮我和行李一起寄存', '我们去国际出发', '出境边检往哪里走？']) {
    assert.ok(zh.includes(z), z);
  }
  assert.ok(!BASE_PHRASES.some((p) => p.ko === '오늘 밤 몇 시 비행기예요'));
});

test('every base phrase has English', async () => {
  const { BASE_PHRASES } = await import('../data/phrases.js');
  const missing = BASE_PHRASES.filter((p) => !p.en?.trim()).map((p) => p.zh);
  assert.deepEqual(missing, []);
});
