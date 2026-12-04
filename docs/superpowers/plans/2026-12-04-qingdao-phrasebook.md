# 칭다오 회화 문구집 웹앱 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 아이폰 두 대에 홈 화면 웹앱으로 설치해 오프라인으로 쓰는 칭다오 당일 여행용 회화 문구집(중국어·한글 발음·병음·음성·문구 추가·링크 공유).

**Architecture:** 빌드 단계 없는 정적 사이트. 순수 로직(병음→한글, 공유 인코딩, 저장소, 문구 병합)은 ES 모듈로 분리해 Node 내장 테스트 러너로 검증하고, `app.js`가 DOM·음성·이벤트를 담당. Service Worker가 모든 파일을 캐시해 오프라인 보장. GitHub Pages로 배포.

**Tech Stack:** HTML/CSS/vanilla JS(ES modules), `pinyin-pro@3.29.5`(vendored ESM), Web Speech API, Service Worker, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-04-qingdao-phrasebook-design.md`

## Global Constraints

- 설치 후 완전 오프라인 동작. 런타임에 외부 URL(CDN 포함) 요청 금지.
- 원하는 문구까지 탭 2번 이내 (카테고리 탭 → 문구 카드).
- 사용자 문구·즐겨찾기는 `localStorage`, 모든 읽기/쓰기 try/catch. 저장소가 막혀도 기본 문구는 표시.
- 음성: `speechSynthesis`, `lang = "zh-CN"`, 속도 보통 `1.0` / 느리게 `0.6`.
- 카테고리 11개(순서 고정): 기본, 입국심사, 공항 도착, 이동, 호텔, 산책, 식당, 칭다오, 결제·쇼핑, 귀국, 긴급.
- 개인정보(호텔명·주소·이름·전화번호)는 저장소/기본 문구에 넣지 않는다. 사용자가 앱에서 직접 추가.
- UI 문구는 한국어.

## Review Focus

1. iOS 사파리에서 `speechSynthesis.getVoices()`가 처음엔 빈 배열 → `voiceschanged` 후 zh-CN 음성 재선택, 음성 없으면 `lang`만 지정해 재생. 재생 중 다른 카드를 누르면 `cancel()` 후 새로 재생.
2. 사용자가 붙여 넣은 중국어에 문장부호·숫자·영문(`5个`, `WiFi`)이 섞임 → 한글 발음에서 그대로 통과, 크래시 없음. (Task 1 테스트)
3. 다음자(行·长·了) 오변환 → 추가/수정 폼에서 자동 생성된 한글 발음을 사람이 고칠 수 있음(`hangul` 필드 덮어쓰기). (Task 3 테스트: override 우선)
4. 깨진/조작된 공유 링크(`#import=garbage`, 거대 payload) → 오류 안내만, 기존 문구 보존. 같은 문구 재가져오기 시 중복 생성 안 함. (Task 2 테스트)
5. `localStorage` 접근 시 예외(사생활 보호 모드 등) → 기본 문구로 정상 렌더, 저장 실패 시 토스트 안내. (Task 2 테스트)

---

## File Structure

```
index.html              앱 셸(헤더, 카테고리 탭, 목록, 크게보기·편집 다이얼로그)
styles.css              모바일 우선 스타일, 다크 모드, safe-area
app.js                  DOM 렌더·이벤트·음성·import 처리 (lib 사용)
lib/hangul.js           병음 음절 → 한글, 중국어 문장 → {pinyin, hangul}
lib/share.js            문구 배열 ↔ URL 해시 payload
lib/store.js            localStorage 래퍼(사용자 문구, 즐겨찾기)
lib/phrases.js          기본+사용자 문구 병합, id 생성, 중복 판정
data/phrases.js         CATEGORIES, BASE_PHRASES
vendor/pinyin-pro.mjs   node_modules/pinyin-pro/dist/index.mjs 복사본
sw.js                   precache + cache-first
manifest.webmanifest, icons/icon-180.png, icons/icon-512.png
tests/*.test.mjs        node --test
package.json            "type":"module", scripts.test = "node --test tests/"
```

---

### Task 1: 프로젝트 초기화 + 병음→한글 변환

**Files:** Create `package.json`, `.gitignore`(node_modules), `vendor/pinyin-pro.mjs`, `lib/hangul.js`, `tests/hangul.test.mjs`

**Interfaces — Produces:**
- `syllableToHangul(syl: string, tone: number): string` — 성조 없는 병음 한 음절(`"zhe"`, `"lü"`/`"lv"`) → 한글.
- `toReading(zh: string): { pinyin: string, hangul: string }` — 문장 전체. pinyin은 성조 기호 포함(`"zhè ge duō shao qián"`), 한자 아닌 문자는 원문 그대로, 한자 음절 사이 공백, 문장부호 앞 공백 없음.

**규칙 (spec이 빌더에게 맡긴 표기를 여기서 고정):**
- 음절 파싱: 성모 최장 일치(zh,ch,sh 우선). y/w는 성모가 아닌 운모 표기로 정규화(yi→i, ya→ia, ye→ie, yao→iao, you→iu, yan→ian, yin→in, yang→iang, ying→ing, yong→iong, yu→ü, yue→üe, yuan→üan, yun→ün, wu→u, wa→ua, wo→uo, wai→uai, wei→ui, wan→uan, wen→un, wang→uang, weng→ueng). j/q/x 뒤 u는 ü.
- 성모: b ㅃ, p ㅍ, m ㅁ, f ㅍ, d ㄸ, t ㅌ, n ㄴ, l ㄹ, g ㄲ, k ㅋ, h ㅎ, j ㅈ, q ㅊ, x ㅅ, zh ㅉ, ch ㅊ, sh ㅅ, r ㄹ, z ㅉ, c ㅊ, s ㅆ, 없음 ㅇ. **경성(tone 0)이면 ㅃㄸㄲㅉ → ㅂㄷㄱㅈ.**
- 운모 = 모음 시퀀스(첫 모음에 성모, 받침은 마지막 글자): a[ㅏ] o[ㅗ] e[ㅓ] i[ㅣ] (zh/ch/sh/r/z/c/s 뒤 i는 [ㅡ]) u[ㅜ] ü[ㅟ] ai[ㅏ,이] ei[ㅔ,이] ao[ㅏ,오] ou[ㅓ,우] an[ㅏ]ㄴ en[ㅓ]ㄴ ang[ㅏ]ㅇ eng[ㅓ]ㅇ ong[ㅜ]ㅇ er[ㅓ]ㄹ ia[ㅑ] ie[ㅣ,에] iao[ㅑ,오] iu[ㅣ,우] ian[ㅣ,엔] in[ㅣ]ㄴ iang[ㅑ]ㅇ ing[ㅣ]ㅇ iong[ㅛ]ㅇ ua[ㅘ] uo[ㅝ] (단 d,t,n,l,z,c,s,zh,ch,sh,r 뒤는 [ㅜ,어]) uai[ㅘ,이] ui[ㅜ,이] uan[ㅘ]ㄴ un[ㅜ]ㄴ uang[ㅘ]ㅇ ueng[ㅝ]ㅇ üe[ㅟ,에] üan[ㅟ,엔] ün[ㅟ]ㄴ.
- 한글 합성: `0xAC00 + (초성*21 + 중성)*28 + 종성`.
- 문장: `pinyin(zh, {type:'all', toneType:'none'})`로 음절·성조(num), `toneType:'symbol'`로 표시용 병음. 토큰 = 한자 음절 하나씩 + 비한자 연속 구간 하나씩, `' '`로 join 후 문장부호(`，。？！、,.?!：:；;`) 앞 공백 제거. pinyin·hangul 모두 같은 규칙.

- [ ] **Step 1:** `git init`, `npm i -D pinyin-pro@3.29.5`, `cp node_modules/pinyin-pro/dist/index.mjs vendor/pinyin-pro.mjs`, package.json/.gitignore 작성.
- [ ] **Step 2: 실패 테스트** `tests/hangul.test.mjs`
```js
assert.equal(syllableToHangul('zhe',4),'쩌'); assert.equal(syllableToHangul('ge',0),'거');
assert.equal(syllableToHangul('duo',1),'뚜어'); assert.equal(syllableToHangul('shao',3),'샤오');
assert.equal(syllableToHangul('qian',2),'치엔'); assert.equal(syllableToHangul('ni',3),'니');
assert.equal(syllableToHangul('xie',4),'시에'); assert.equal(syllableToHangul('shi',4),'스');
assert.equal(syllableToHangul('zhong',1),'쭝'); assert.equal(syllableToHangul('guo',2),'꿔');
assert.equal(syllableToHangul('you',3),'이우'); assert.equal(syllableToHangul('yue',4),'위에');
assert.equal(syllableToHangul('qu',4),'취'); assert.equal(syllableToHangul('lü',4),'뤼');
assert.equal(syllableToHangul('lv',4),'뤼'); assert.equal(syllableToHangul('wo',3),'워');
assert.equal(syllableToHangul('jiu',3),'지우'); assert.equal(syllableToHangul('er',4),'얼');
assert.deepEqual(toReading('这个多少钱？'),{pinyin:'zhè ge duō shao qián？',hangul:'쩌 거 뚜어 샤오 치엔？'});
assert.equal(toReading('给5个').hangul,'게이 5 거'); assert.equal(toReading('WiFi密码').hangul,'WiFi 미 마');
assert.equal(toReading('').hangul,'');
```
(Review Focus 2 포함) 기대값 중 규칙과 어긋나는 것은 규칙 쪽을 따르고 테스트를 고친다.
- [ ] **Step 3:** `npm test` → FAIL. **Step 4:** `lib/hangul.js` 구현 (`import { pinyin } from '../vendor/pinyin-pro.mjs'`). **Step 5:** `npm test` → PASS. **Step 6:** commit `feat: pinyin to hangul reading`.

### Task 2: 저장소 · 공유 링크

**Files:** Create `lib/store.js`, `lib/share.js`, `tests/store.test.mjs`, `tests/share.test.mjs`

**Interfaces — Produces:**
- Phrase 타입: `{ id: string, cat: string, ko: string, zh: string, hangul?: string, user?: true }`
- `createStore(storage = globalThis.localStorage): { loadUser(): Phrase[], saveUser(list): boolean, loadFavs(): string[], saveFavs(ids): boolean }` — 키 `qp.user.v1`, `qp.favs.v1`. storage가 없거나 throw → load는 `[]`, save는 `false`.
- `encodeShare(phrases: Phrase[]): string` — `{v:1,p:[{cat,ko,zh,hangul?}]}` JSON → UTF-8 → base64url.
- `decodeShare(s: string): Phrase[] | null` — 실패·형식 불일치·문자열 길이 > 20000 → `null`. 각 항목 `ko`,`zh` 필수 문자열, 알 수 없는 `cat`은 `'기본'`.

- [ ] **Step 1: 실패 테스트**: 왕복 `decodeShare(encodeShare([p]))`가 cat/ko/zh/hangul 보존(한글·한자 포함); `decodeShare('garbage')===null`; `decodeShare('x'.repeat(20001))===null`; throw하는 가짜 storage로 `loadUser()` → `[]`, `saveUser([])` → `false`; 메모리 storage 왕복.
- [ ] **Step 2:** FAIL 확인 → **Step 3:** 구현 → **Step 4:** PASS → **Step 5:** commit `feat: storage and share link`.

### Task 3: 문구 데이터 + 병합

**Files:** Create `data/phrases.js`, `lib/phrases.js`, `tests/phrases.test.mjs`

**Interfaces:**
- Consumes: `toReading` (Task 1), Phrase 타입 (Task 2)
- Produces: `CATEGORIES: {id:string, label:string, icon:string}[]` (Global Constraints 순서, id = label), `BASE_PHRASES: Phrase[]` (id `b-<cat>-<n>`), `allPhrases(user: Phrase[]): Phrase[]` (기본 뒤에 사용자, 카테고리 순서 유지), `withReading(p): Phrase & {pinyin, hangul}` (`p.hangul` 있으면 우선 — Review Focus 3), `newId(): string` (`u-` + 시간+난수), `mergeImported(user, incoming): {list, added:number}` (같은 cat+zh 존재 시 건너뜀 — Review Focus 4).

**내용:** spec "기본 문구 카테고리" 11개 각 10~20개, 자연스러운 중국 본토 표현. 입국심사(spec 2번 항목 전부), 호텔 택배 5박스, 귀국 박스 수하물 포함. 칭다오: 扎啤·青岛啤酒·斤·栈桥·五四广场·青岛啤酒博物馆·胶东国际机场.

- [ ] **Step 1: 실패 테스트**: CATEGORIES 길이 11·순서; 모든 BASE_PHRASES의 cat ∈ CATEGORIES, id 고유, ko/zh 비어있지 않음; 카테고리별 개수 ≥ 8; 각 기본 문구 `withReading(p).hangul`에 라틴 소문자가 없음(=변환 누락 없음, 단 zh에 라틴 있으면 제외); `withReading({...p,hangul:'X'}).hangul==='X'`; `mergeImported` 중복 0건 추가.
- [ ] **Step 2:** FAIL → **Step 3:** 구현·문구 작성 → **Step 4:** PASS. 어색한 자동 발음은 데이터에 `hangul`로 덮어씀. → **Step 5:** commit `feat: base phrases`.

### Task 4: 화면 · 음성 · 편집 · 가져오기

**Files:** Create `index.html`, `styles.css`, `app.js`

**Interfaces — Consumes:** Task 1~3 전부.

**동작:**
- 헤더: 제목 "칭다오 문구집", ⭐(즐겨찾기 보기 토글), ＋(추가).
- 카테고리 탭 가로 스크롤(sticky). 마지막 선택 탭 기억(localStorage, 실패 무시).
- 카드: 한국어(작게 위), 중국어(크게), 한글 발음 · 병음(작게). 카드 탭 = 보통 속도 재생. 버튼: 🐢 느리게, ⤢ 크게보기(중국어 화면 가득, 탭하면 재생, 닫기), ☆/★ 즐겨찾기, 사용자 문구엔 ✎ 편집.
- 편집 다이얼로그: 카테고리 select, 한국어, 중국어 입력 → 입력 중 한글 발음·병음 미리보기 자동 갱신, "발음 직접 고치기" 입력(비우면 자동), 저장/삭제/공유. 공유 = `navigator.share({url})` 있으면 사용, 없으면 클립보드 복사, 링크 = `location.origin+location.pathname+'#import='+encodeShare([p])`.
- 즐겨찾기 화면에서 "즐겨찾기 전체 공유" 버튼.
- 로드 시 `#import=` 있으면 decode → 미리보기 목록 + "추가"/"취소", 결과 토스트(`n개 추가됨` / `잘못된 공유 링크예요`), 처리 후 `history.replaceState`로 해시 제거.
- 음성: Review Focus 1. zh-CN 음성 중 이름에 `Enhanced`/`Premium` 포함 우선. 음성 0개면 헤더 아래 한 줄 안내 "설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성에서 중국어를 받아 주세요".
- 스타일: 최소 터치 44px, `env(safe-area-inset-*)`, `prefers-color-scheme: dark`, 중국어 폰트 `"PingFang SC", system-ui`.

- [ ] **Step 1:** 구현. **Step 2: 검증** — `npx http-server -p 8080 -c-1`(또는 `python3 -m http.server`) 후 headless Chrome(`npx playwright` 가능 시) 390×844 스크린샷으로 탭·카드·다이얼로그 렌더 확인, 콘솔 에러 0. 가능하지 않으면 사용자에게 Mac 사파리 확인 요청. **Step 3:** commit `feat: phrasebook UI`.

### Task 5: PWA 오프라인

**Files:** Create `manifest.webmanifest`, `sw.js`, `icons/icon-180.png`, `icons/icon-512.png`, `tests/sw.test.mjs`; Modify `index.html`(manifest·apple-touch-icon·`apple-mobile-web-app-capable`·SW 등록), `app.js`

**Interfaces:** `sw.js`에 `const CACHE = 'qp-v1'`, `const ASSETS = [...]` (상대경로, `./` 포함). 업데이트 시 CACHE 버전 증가.

- [ ] **Step 1: 실패 테스트** `tests/sw.test.mjs`: sw.js 텍스트에서 ASSETS 배열 파싱 → 모든 경로가 실제 파일로 존재, 그리고 저장소의 `index.html, styles.css, app.js, lib/*.js, data/*.js, vendor/*.mjs, manifest.webmanifest, icons/*` 전부 포함; 모든 html/js 파일에 `http://`·`https://` 리소스 import 없음(Global Constraint).
- [ ] **Step 2:** FAIL → **Step 3:** 구현(install: addAll, activate: 옛 캐시 삭제, fetch: cache-first → network → 실패 시 `./index.html`). 아이콘은 `sips`/canvas 스크립트로 생성. → **Step 4:** PASS. 로컬 서버에서 headless로 SW 등록 후 오프라인 리로드 확인. → **Step 5:** commit `feat: offline PWA`.

### Task 6: 배포 · 설치

- [ ] **Step 1:** `gh auth status` 확인. **사용자 확인 후** 공개 저장소 생성·push (`gh repo create <이름> --public --source . --push`), Pages 활성화(`gh api -X POST repos/{owner}/{repo}/pages -f build_type=workflow` 또는 브랜치 소스 main /). 저장소에 개인정보 없음 재확인.
- [ ] **Step 2:** 배포 URL 200 확인, 사용자에게 설치·비행기 모드 점검 체크리스트 전달(두 폰, 고품질 중국어 음성 다운로드, 공유 링크 테스트).
