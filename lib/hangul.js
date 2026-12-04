// 병음 → 한글 발음 변환 (오프라인, 순수 함수)
import { pinyin } from '../vendor/pinyin-pro.mjs';

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

const INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's'];
const INITIAL_JAMO = {
  b: 'ㅂ', p: 'ㅍ', m: 'ㅁ', f: 'ㅍ', d: 'ㄸ', t: 'ㅌ', n: 'ㄴ', l: 'ㄹ', g: 'ㄱ', k: 'ㅋ', h: 'ㅎ',
  j: 'ㅈ', q: 'ㅊ', x: 'ㅅ', zh: 'ㅉ', ch: 'ㅊ', sh: 'ㅅ', r: 'ㄹ', z: 'ㅉ', c: 'ㅊ', s: 'ㅆ', '': 'ㅇ',
};
const LENIS = { 'ㅃ': 'ㅂ', 'ㄸ': 'ㄷ', 'ㄲ': 'ㄱ', 'ㅉ': 'ㅈ' };

// 운모 → [첫 모음(성모와 결합), ...뒤따르는 완성 글자], 받침
const FINALS = {
  a: [['ㅏ'], ''], o: [['ㅗ'], ''], e: [['ㅓ'], ''], i: [['ㅣ'], ''], u: [['ㅜ'], ''], 'ü': [['ㅟ'], ''],
  ai: [['ㅏ', '이'], ''], ei: [['ㅔ', '이'], ''], ao: [['ㅏ', '오'], ''], ou: [['ㅓ', '우'], ''],
  an: [['ㅏ'], 'ㄴ'], en: [['ㅓ'], 'ㄴ'], ang: [['ㅏ'], 'ㅇ'], eng: [['ㅓ'], 'ㅇ'], ong: [['ㅜ'], 'ㅇ'], er: [['ㅓ'], 'ㄹ'],
  ia: [['ㅑ'], ''], ie: [['ㅣ', '에'], ''], iao: [['ㅑ', '오'], ''], iu: [['ㅣ', '우'], ''], ian: [['ㅣ', '엔'], ''],
  in: [['ㅣ'], 'ㄴ'], iang: [['ㅑ'], 'ㅇ'], ing: [['ㅣ'], 'ㅇ'], iong: [['ㅛ'], 'ㅇ'],
  ua: [['ㅘ'], ''], uo: [['ㅝ'], ''], uai: [['ㅘ', '이'], ''], ui: [['ㅜ', '이'], ''], uan: [['ㅘ'], 'ㄴ'], un: [['ㅜ'], 'ㄴ'],
  uang: [['ㅘ'], 'ㅇ'], ueng: [['ㅝ'], 'ㅇ'],
  'üe': [['ㅟ', '에'], ''], 'üan': [['ㅟ', '엔'], ''], 'ün': [['ㅟ'], 'ㄴ'],
};
const Y_W = {
  yi: 'i', ya: 'ia', ye: 'ie', yao: 'iao', you: 'iu', yan: 'ian', yin: 'in', yang: 'iang', ying: 'ing', yong: 'iong',
  yu: 'ü', yue: 'üe', yuan: 'üan', yun: 'ün', wu: 'u', wa: 'ua', wo: 'uo', wai: 'uai', wei: 'ui', wan: 'uan', wen: 'un',
  wang: 'uang', weng: 'ueng',
};
const SH_PALATAL = { 'ㅏ': 'ㅑ', 'ㅓ': 'ㅕ', 'ㅜ': 'ㅠ', 'ㅔ': 'ㅖ' };
// 성모 없는 y/w 음절은 익숙한 표기로 직접 매핑
const STANDALONE = {
  yi: '이', ya: '야', ye: '예', yao: '야오', you: '요우', yan: '옌', yin: '인', yang: '양', ying: '잉', yong: '융',
  yu: '위', yue: '위에', yuan: '위엔', yun: '윈', wu: '우', wa: '와', wo: '워', wai: '와이', wei: '웨이', wan: '완',
  wen: '원', wang: '왕', weng: '웡',
};
const IA_FAMILY = new Set(['ia', 'iao', 'iang']);
const IA_SPLIT = new Set(['b', 'p', 'm', 'f', 'd', 't']);
const APICAL = new Set(['zh', 'ch', 'sh', 'r', 'z', 'c', 's']);
const UO_SPLIT = new Set(['d', 't', 'n', 'l', 'z', 'c', 's', 'zh', 'ch', 'sh', 'r']);

function compose(cho, jung, jong = '') {
  const c = CHO.indexOf(cho), v = JUNG.indexOf(jung), j = JONG.indexOf(jong);
  if (c < 0 || v < 0 || j < 0) throw new Error(`bad jamo ${cho}${jung}${jong}`);
  return String.fromCharCode(0xac00 + (c * 21 + v) * 28 + j);
}

function addJong(ch, jong) {
  if (!jong) return ch;
  const code = ch.charCodeAt(0) - 0xac00;
  return String.fromCharCode(ch.charCodeAt(0) + JONG.indexOf(jong) - (code % 28));
}

function parse(syl) {
  const s = syl.toLowerCase().replace(/v/g, 'ü').replace(/u:/g, 'ü');
  if (Y_W[s]) return ['', Y_W[s]];
  const ini = INITIALS.find((i) => s.startsWith(i)) ?? '';
  let fin = s.slice(ini.length);
  if ((ini === 'j' || ini === 'q' || ini === 'x') && fin.startsWith('u')) fin = 'ü' + fin.slice(1);
  if (fin === 'ue') fin = 'üe';
  return [ini, fin];
}

/** 성조 없는 병음 한 음절 → 한글. tone 0 = 경성 */
export function syllableToHangul(syl, tone) {
  const norm = syl.toLowerCase().replace(/v/g, 'ü').replace(/u:/g, 'ü');
  if (STANDALONE[norm]) return STANDALONE[norm];
  const [ini, fin] = parse(norm);
  let cho = INITIAL_JAMO[ini] ?? 'ㅇ';
  if (tone === 0 && LENIS[cho]) cho = LENIS[cho];
  if (fin === 'i' && APICAL.has(ini)) return compose(cho, 'ㅡ');
  const pal = (v) => (ini === 'sh' && SH_PALATAL[v]) || v;
  if (fin === 'uo' && UO_SPLIT.has(ini)) return compose(cho, pal('ㅜ')) + '어';
  if (IA_FAMILY.has(fin) && (ini === 'j' || ini === 'q')) {
    // 자/차 계열: ㅈ·ㅊ + ㅑ → ㅏ (자오, 장, 차오)
    const tail = { ia: ['', ''], iao: ['오', ''], iang: ['', 'ㅇ'] }[fin];
    return addJong(compose(cho, 'ㅏ'), fin === 'iang' ? 'ㅇ' : '') + tail[0];
  }
  if (IA_FAMILY.has(fin) && IA_SPLIT.has(ini)) {
    const tail = { ia: '아', iao: '아오', iang: '앙' }[fin];
    return compose(cho, 'ㅣ') + tail;
  }
  const f = FINALS[fin];
  if (!f) return syl; // 알 수 없는 음절은 그대로
  const [[v0, ...rest], jong] = f;
  const v = pal(v0);
  const chars = [compose(cho, v), ...rest];
  chars[chars.length - 1] = addJong(chars[chars.length - 1], jong);
  return chars.join('');
}

const PUNCT_BEFORE = /\s+([，。？！、,.?!：:；;）)」』”])/g;
const OPEN_AFTER = /([（(「『“])\s+/g;

function joinTokens(tokens) {
  return tokens.join(' ').replace(PUNCT_BEFORE, '$1').replace(OPEN_AFTER, '$1').trim();
}

/** 중국어 문장 → { pinyin(성조 기호), hangul } */
export function toReading(zh) {
  if (!zh) return { pinyin: '', hangul: '' };
  const plain = pinyin(zh, { type: 'all', toneType: 'none' });
  const marked = pinyin(zh, { type: 'all', toneType: 'symbol' });
  const py = [], hg = [];
  let buf = '';
  const flush = () => { if (buf.trim()) { py.push(buf.trim()); hg.push(buf.trim()); } buf = ''; };
  plain.forEach((o, i) => {
    if (!o.isZh) { buf += o.origin; return; }
    flush();
    py.push(marked[i].pinyin);
    hg.push(syllableToHangul(o.pinyin, o.num));
  });
  flush();
  return { pinyin: joinTokens(py), hangul: joinTokens(hg) };
}
