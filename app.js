import { CATEGORIES } from './data/phrases.js';
import { allPhrases, withReading, newId, mergeImported } from './lib/phrases.js';
import { createStore } from './lib/store.js';
import { encodeShare, decodeShare } from './lib/share.js';
import { toReading } from './lib/hangul.js';

const $ = (id) => document.getElementById(id);
const store = createStore((() => { try { return window.localStorage; } catch { return undefined; } })());

const state = {
  user: store.loadUser(),
  favs: new Set(store.loadFavs()),
  tab: readTab(),
  favMode: false,
  editing: null,
  pendingImport: null,
};

function readTab() {
  try {
    const t = localStorage.getItem('qp.tab.v1');
    return CATEGORIES.some((c) => c.id === t) ? t : CATEGORIES[0].id;
  } catch { return CATEGORIES[0].id; }
}
function writeTab(t) { try { localStorage.setItem('qp.tab.v1', t); } catch { /* 무시 */ } }

// ---------- 토스트 ----------
let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

// ---------- 음성 ----------
let voice = null;
function pickVoice() {
  const synth = window.speechSynthesis;
  if (!synth) return;
  const zh = synth.getVoices().filter((v) => /^zh[-_]CN/i.test(v.lang) || /^cmn/i.test(v.lang));
  voice = zh.find((v) => /enhanced|premium|고품질|향상/i.test(v.name)) || zh.find((v) => v.localService) || zh[0] || null;
  $('voice-hint').hidden = synth.getVoices().length === 0 || !!voice;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

let playingCard = null;
function speak(text, slow = false, card = null) {
  const synth = window.speechSynthesis;
  if (!synth) { toast('이 브라우저는 음성을 지원하지 않아요'); return; }
  synth.cancel();
  playingCard?.classList.remove('playing');
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-CN';
  if (voice) u.voice = voice;
  u.rate = slow ? 0.6 : 1.0;
  playingCard = card;
  card?.classList.add('playing');
  const done = () => { card?.classList.remove('playing'); if (playingCard === card) playingCard = null; };
  u.onend = done;
  u.onerror = done;
  synth.speak(u);
}

// ---------- 렌더 ----------
function renderTabs() {
  const tabs = $('tabs');
  tabs.replaceChildren(...CATEGORIES.map((c) => {
    const b = document.createElement('button');
    b.className = 'tab';
    b.role = 'tab';
    b.dataset.cat = c.id;
    b.textContent = `${c.icon} ${c.label}`;
    b.setAttribute('aria-selected', String(!state.favMode && c.id === state.tab));
    b.addEventListener('click', () => {
      state.tab = c.id; state.favMode = false; writeTab(c.id);
      render();
      window.scrollTo({ top: 0 });
    });
    return b;
  }));
  tabs.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

function visiblePhrases() {
  const all = allPhrases(state.user);
  return state.favMode ? all.filter((p) => state.favs.has(p.id)) : all.filter((p) => p.cat === state.tab);
}

function cardFor(p) {
  const r = withReading(p);
  const card = document.createElement('article');
  card.className = 'card';

  const main = document.createElement('button');
  main.className = 'card-main';
  main.setAttribute('aria-label', `${p.ko} 듣기`);
  const line = (cls, text) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; return d; };
  main.append(line('ko', p.ko), line('zh', p.zh), line('hangul', r.hangul), line('pinyin', r.pinyin));
  if (p.en) main.append(line('en', p.en));
  main.addEventListener('click', () => speak(p.zh, false, card));
  card.append(main);

  const actions = document.createElement('div');
  actions.className = 'card-actions';
  const btn = (label, aria, fn, cls = '') => {
    const b = document.createElement('button');
    b.textContent = label; b.setAttribute('aria-label', aria); if (cls) b.className = cls;
    b.addEventListener('click', fn);
    return b;
  };
  if (state.favMode) {
    const cat = CATEGORIES.find((c) => c.id === p.cat);
    const badge = document.createElement('span');
    badge.className = 'badge'; badge.textContent = cat ? cat.label : p.cat;
    card.prepend(badge);
  }
  actions.append(
    btn('🐢', '천천히 듣기', () => speak(p.zh, true, card)),
    btn('⤢', '크게 보기', () => openBig(p)),
  );
  if (p.user) actions.append(btn('✎', '수정', () => openEdit(p)));
  const on = state.favs.has(p.id);
  actions.append(btn(on ? '★' : '☆', on ? '즐겨찾기 해제' : '즐겨찾기', () => toggleFav(p.id), `fav${on ? ' on' : ''}`));
  card.append(actions);
  return card;
}

function render() {
  renderTabs();
  $('btn-favs').setAttribute('aria-pressed', String(state.favMode));
  $('btn-favs').textContent = state.favMode ? '★' : '☆';
  const items = visiblePhrases();
  const list = $('list');
  if (items.length === 0) {
    const e = document.createElement('p');
    e.className = 'empty';
    e.textContent = state.favMode ? '☆를 눌러 자주 쓰는 문구를 모아 보세요' : '문구가 없어요. ＋로 추가해 보세요';
    list.replaceChildren(e);
  } else {
    list.replaceChildren(...items.map(cardFor));
  }
  $('fav-share-wrap').hidden = !(state.favMode && items.length > 0);
}

// ---------- 즐겨찾기 ----------
function toggleFav(id) {
  state.favs.has(id) ? state.favs.delete(id) : state.favs.add(id);
  if (!store.saveFavs([...state.favs])) toast('저장하지 못했어요 (저장 공간을 확인해 주세요)');
  render();
}

// ---------- 크게 보기 ----------
let bigPhrase = null;
function openBig(p) {
  bigPhrase = p;
  const r = withReading(p);
  $('big-zh').textContent = p.zh;
  $('big-hangul').textContent = r.hangul;
  $('big-ko').textContent = p.ko;
  $('big-en').textContent = p.en ?? '';
  $('big').showModal();
}
$('big-zh').addEventListener('click', () => bigPhrase && speak(bigPhrase.zh));
$('big-play').addEventListener('click', () => bigPhrase && speak(bigPhrase.zh));
$('big-slow').addEventListener('click', () => bigPhrase && speak(bigPhrase.zh, true));

// ---------- 추가/수정 ----------
const fCat = $('f-cat');
fCat.replaceChildren(...CATEGORIES.map((c) => new Option(c.label, c.id)));

function updatePreview() {
  const zh = $('f-zh').value.trim();
  const r = toReading(zh);
  const override = $('f-hangul').value.trim();
  $('p-hangul').textContent = override || r.hangul || '한글 발음이 여기에 나와요';
  $('p-pinyin').textContent = r.pinyin;
}
$('f-zh').addEventListener('input', updatePreview);
$('f-hangul').addEventListener('input', updatePreview);
$('p-play').addEventListener('click', () => { const zh = $('f-zh').value.trim(); if (zh) speak(zh); });

function openEdit(p = null) {
  state.editing = p;
  $('edit-title').textContent = p ? '문구 수정' : '문구 추가';
  fCat.value = p?.cat ?? (state.favMode ? CATEGORIES[0].id : state.tab);
  $('f-ko').value = p?.ko ?? '';
  $('f-zh').value = p?.zh ?? '';
  $('f-hangul').value = p?.hangul ?? '';
  $('f-en').value = p?.en ?? '';
  $('f-delete').hidden = !p;
  $('f-share').hidden = !p;
  updatePreview();
  $('edit').showModal();
}
$('btn-add').addEventListener('click', () => openEdit());

const SAVE_FAIL = '저장하지 못했어요 (저장 공간을 확인해 주세요)';
/** 저장 성공 시에만 okMsg 토스트, 실패 시 실패 토스트. 결과 반환 */
function persistUser(okMsg) {
  const ok = store.saveUser(state.user);
  toast(ok ? okMsg : SAVE_FAIL);
  return ok;
}

$('edit-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const ko = $('f-ko').value.trim();
  const zh = $('f-zh').value.trim();
  if (!ko || !zh) { toast('한국어 뜻과 중국어를 입력해 주세요'); return; }
  const hangul = $('f-hangul').value.trim();
  const en = $('f-en').value.trim();
  const data = { cat: fCat.value, ko, zh, ...(en ? { en } : {}), ...(hangul ? { hangul } : {}) };
  if (state.editing) {
    state.user = state.user.map((u) => (u.id === state.editing.id ? { id: u.id, user: true, ...data } : u));
  } else {
    state.user = [...state.user, { id: newId(), user: true, ...data }];
  }
  $('edit').close();
  state.favMode = false; state.tab = data.cat; writeTab(data.cat);
  render();
  persistUser(state.editing ? '수정했어요' : '추가했어요');
});

$('f-delete').addEventListener('click', () => {
  const p = state.editing;
  if (!p || !confirm('이 문구를 삭제할까요?')) return;
  state.user = state.user.filter((u) => u.id !== p.id);
  state.favs.delete(p.id);
  store.saveFavs([...state.favs]);
  $('edit').close();
  render();
  persistUser('삭제했어요');
});

// ---------- 공유 ----------
async function share(phrases) {
  const url = `${location.origin}${location.pathname}#import=${encodeShare(phrases)}`;
  const text = phrases.length === 1 ? `중국어 문구: ${phrases[0].ko}` : `중국어 문구 ${phrases.length}개`;
  try {
    if (navigator.share) { await navigator.share({ title: '칭다오 문구집', text, url }); return; }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }
  try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요. 메신저에 붙여 넣어 보내세요'); }
  catch { prompt('이 링크를 복사해서 보내세요', url); }
}
$('f-share').addEventListener('click', () => state.editing && share([state.editing]));
$('btn-share-favs').addEventListener('click', () => share(visiblePhrases()));

// ---------- 즐겨찾기 모드 ----------
$('btn-favs').addEventListener('click', () => { state.favMode = !state.favMode; render(); window.scrollTo({ top: 0 }); });

// ---------- 가져오기 ----------
function clearHash() { try { history.replaceState(null, '', location.pathname + location.search); } catch { /* 무시 */ } }

const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const extractPayload = (text) => (String(text).match(/#import=([A-Za-z0-9_-]+)/) || [])[1];

function checkImport() {
  const m = location.hash.match(/^#import=(.*)$/);
  if (!m) return;
  const link = location.href;
  clearHash();
  showImport(m[1], link);
}

/** payload 미리보기. link가 있고 사파리(홈 화면 앱 밖)면 앱으로 옮기는 안내를 보여 준다 */
function showImport(payload, link = null) {
  const items = decodeShare(payload);
  if (!items) { toast('잘못된 공유 링크예요'); return false; }
  const outside = !!link && !isStandalone();
  $('import-outside').hidden = !outside;
  $('import-ok').textContent = outside ? '사파리에만 추가' : '추가';
  $('import-copy').hidden = !outside;
  $('import-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(link); $('import-copy').textContent = '복사했어요 ✓'; }
    catch { prompt('이 링크를 복사하세요', link); }
  };
  state.pendingImport = items;
  $('import-list').replaceChildren(...items.map((p) => {
    const li = document.createElement('li');
    const ko = document.createElement('div'); ko.className = 'ko'; ko.textContent = `${p.cat} · ${p.ko}`;
    const zh = document.createElement('div'); zh.className = 'zh'; zh.textContent = p.zh;
    li.append(ko, zh);
    return li;
  }));
  $('import').showModal();
  return true;
}
$('import-ok').addEventListener('click', () => {
  const { list, added } = mergeImported(state.user, state.pendingImport ?? []);
  state.user = list;
  state.pendingImport = null;
  $('import').close();
  render();
  persistUser(added ? `${added}개 추가했어요` : '이미 있는 문구예요');
});
window.addEventListener('hashchange', checkImport);

// 앱 안에서 공유 링크 붙여넣기 (홈 화면 앱은 링크를 직접 받지 못한다)
$('btn-paste').addEventListener('click', () => { $('edit').close(); $('paste-text').value = ''; $('paste').showModal(); });
$('paste-ok').addEventListener('click', () => {
  const payload = extractPayload($('paste-text').value);
  if (!payload) { $('paste-error').hidden = false; return; }
  $('paste-error').hidden = true;
  $('paste').close();
  showImport(payload);
});

// ---------- 다이얼로그 닫기 ----------
document.querySelectorAll('dialog').forEach((d) => {
  d.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || e.target === d && d.id !== 'big') d.close();
  });
});

render();
checkImport();

// ---------- 오프라인 ----------
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    // 홈 화면 앱은 재실행 없이 재개되므로, 화면에 돌아올 때마다 새 버전을 확인
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => { /* 오프라인 캐시 없이도 동작 */ });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) { toast('새 버전을 받았어요. 다시 불러올게요'); setTimeout(() => location.reload(), 1200); }
  });
}
