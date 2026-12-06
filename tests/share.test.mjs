import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeShare, decodeShare } from '../lib/share.js';

test('round trip keeps fields', () => {
  const p = [{ id: 'u-1', cat: '호텔', ko: '택배 5박스 찾으러 왔어요', zh: '我来取五个快递箱', en: 'Picking up 5 boxes', hangul: '워 라이', user: true }];
  const s = encodeShare(p);
  assert.match(s, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeShare(s), [{ cat: '호텔', ko: '택배 5박스 찾으러 왔어요', zh: '我来取五个快递箱', en: 'Picking up 5 boxes', hangul: '워 라이' }]);
});

test('invalid input returns null', () => {
  assert.equal(decodeShare('garbage!!'), null);
  assert.equal(decodeShare(''), null);
  assert.equal(decodeShare('x'.repeat(20001)), null);
  assert.equal(decodeShare(Buffer.from('{"v":2,"p":[]}').toString('base64url')), null);
  assert.equal(decodeShare(Buffer.from('{"v":1,"p":[{"ko":1,"zh":"a"}]}').toString('base64url')), null);
});

test('unknown category falls back to 기본', () => {
  const s = Buffer.from(JSON.stringify({ v: 1, p: [{ cat: '없음', ko: 'a', zh: '你' }] })).toString('base64url');
  assert.deepEqual(decodeShare(s), [{ cat: '기본', ko: 'a', zh: '你' }]);
});
