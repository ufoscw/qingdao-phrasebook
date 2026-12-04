import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syllableToHangul, toReading } from '../lib/hangul.js';

test('syllableToHangul', () => {
  const cases = [
    ['zhe',4,'쩌'],['ge',0,'거'],['duo',1,'뚜어'],['shao',3,'샤오'],['qian',2,'치엔'],
    ['ni',3,'니'],['xie',4,'시에'],['shi',4,'스'],['zhong',1,'쭝'],['guo',2,'궈'],
    ['you',3,'요우'],['yue',4,'위에'],['qu',4,'취'],['lü',4,'뤼'],['lv',4,'뤼'],
    ['wo',3,'워'],['jiu',3,'지우'],['er',4,'얼'],['hao',3,'하오'],['xiang',3,'샹'],
    ['yi',1,'이'],['wu',3,'우'],['yuan',2,'위엔'],['dui',4,'뚜이'],['ci',4,'츠'],
    ['shang',4,'샹'],['shu',1,'슈'],['shen',2,'션'],['shuo',1,'슈어'],['bei',3,'베이'],['jing',1,'징'],['de',0,'더'],['zai',4,'짜이'],
    ['wen',2,'원'],['wei',4,'웨이'],['jiao',1,'자오'],['qiao',2,'차오'],['jiang',1,'장'],['xiao',3,'샤오'],['piao',4,'피아오'],['biao',3,'비아오'],['liang',3,'량'],['jia',1,'자'],['yan',2,'옌'],
  ];
  for (const [s,t,h] of cases) assert.equal(syllableToHangul(s,t), h, `${s}${t}`);
});

test('toReading sentence', () => {
  assert.deepEqual(toReading('这个多少钱？'), { pinyin: 'zhè ge duō shǎo qián？', hangul: '쩌 거 뚜어 샤오 치엔？' });
});

test('toReading passes through non-han', () => {
  assert.equal(toReading('给5个').hangul, '게이 5 거');
  assert.equal(toReading('WiFi密码').hangul, 'WiFi 미 마');
  assert.equal(toReading('').hangul, '');
  assert.equal(toReading('我（丈夫）').hangul, '워 （짱 푸）');
  assert.equal(toReading('').pinyin, '');
});
