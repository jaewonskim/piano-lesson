# 작업 기록 (Work Log)

> 최종 업데이트: 2027-01-01  
> 저장소: https://github.com/jaewonskim/piano-lesson  
> GitHub Pages: https://jaewonskim.github.io/piano-lesson/  
> 원본(upstream): https://github.com/myroot/piano-lesson

---

## 1. 프로젝트 개요

`myroot/piano-lesson`(React 19 + TypeScript + Vite + Web MIDI + VexFlow)을 가져와 로컬 및 GitHub Pages 환경에 맞춰 구성한 개인 피아노 MIDI 연습 앱입니다.

- **핵심 기능**: MIDI 파일 업로드/드래그 앤 드롭, 큰보표 악보 렌더링, Web MIDI 디지털 키보드 입력 대기형(Wait-for-note) 연습, 손가락 번호(1~5) DP 자동 추천, PC 키보드(`A~K` / `W E T Y U`) 및 가상 건반 테스트
- **보안 컨텍스트**: `http://localhost:5173/` 및 GitHub Pages(`https://`) 모두 Web MIDI API 지원

---

## 2. 참고 MIDI 사이트

| 사이트 | 주소 | 특징 |
| --- | --- | --- |
| **BitMidi** | https://bitmidi.com | 가볍고 단순한 옛날 스타일 MIDI 아카이브 (게임 BGM, 90~00년대 곡 다수) |
| **VGMusic** | https://www.vgmusic.com | 게임 OST 전문 (콘솔/아케이드 MIDI 다수) |
| **Ichigo's Sheet Music** | https://ichigos.com | 애니/게임/영화 음악 PDF 악보 + MIDI 제공 |
| **The Mutopia Project** | https://www.mutopiaproject.org | 퍼블릭 도메인 기반, 저작권 만료 악보(PDF)와 MIDI(`.mid`)를 무료로 함께 다운로드 |
| **kunstderfuge.com** | https://www.kunstderfuge.com | 바흐·모차르트·베토벤·쇼팽 등 약 19,300개의 클래식 MIDI 보유 (무료 하루 5곡, 무제한·ZIP 일괄 다운로드는 구독) |
| **Classical Piano Midi Page** | http://www.piano-midi.de | 바흐·베토벤·브람스·쇼팽·드뷔시·리스트·모차르트 등 주요 피아노 작품 MIDI 및 MP3 시퀀스 제공 |
| **IMSLP** | https://imslp.org | 퍼블릭 도메인 클래식 악보(PDF)가 가장 방대한 사이트, 곡에 따라 기여자가 올린 MIDI 파일도 다운로드 가능 |
| **MuseScore** | https://musescore.com | 피아노 PDF와 MIDI 다수, K-POP 커버·OST 풍부 — 무료 다운로드 가능한 악보·MIDI만 골라서 활용 (일부 유료/구독 필요) |
| **GitHub (DBraun/kpop_midi)** | https://github.com/DBraun/kpop_midi | 피아노 코드 진행 위주의 소규모 K-POP MIDI 모음 |
| **VocaLoader** | https://vocaloader.app | J-Pop·애니·보컬로이드 `.ust` 보컬 멜로디 시퀀스를 비로그인 무료 다운로드 가능 (`scripts/ust_to_midi.mjs`로 단선율 Easy MIDI 변환) |

### 신규 곡 확보·추가 워크플로
1. **비로그인 공개 MIDI 직링크** (`BitMidi`, `Ichigo's Sheet Music`, `Mutopia Project`, `piano-midi.de` 등)
   - `.mid` 파일을 `public/midi/`에 저장 → `@tonejs/midi`로 트랙·동시 화음·검은건반·음역 실측 → `src/lib/bundledCatalog.ts`의 `BUNDLED_MIDI_SONGS`에 그룹·난이도 태그·메타데이터와 함께 등록
2. **VocaLoader `.ust` 보컬 멜로디 → 단선율 Easy MIDI 변환** (`https://vocaloader.app/sequences/<id>`)
   - 비로그인 무료 GET으로 `.ust` 다운로드 가능 (J-Pop·애니 최신곡 단선율 확보에 매우 유용)
   - `scripts/ust_to_midi.mjs`로 변환:
     - 남성 보컬 등 낮은 음역(`C4` 미만 포함)은 `--transpose 12`로 +1옥타브 올려 오른손 높은음자리표에 맞춤
     - `--max-rest-bars 1`로 보컬 없는 긴 전주(수십 마디)를 제거하고, 간주 쉼표는 4/4 박자 정렬을 유지한 채 1마디로 압축
3. **로그인·구독·봇 차단이 있는 사이트** (`MuseScore`, `MidiShow`, `PopPiano` 등)
   - 자동 다운로드가 불가하므로, 브라우저에서 직접 `.mid`(또는 Easy `.pdf`)를 내려받아 워크스페이스 루트(`E:\프로그램\MIDI연습\`)에 보관
   - `.mid`는 바로 `public/midi/`로 복사해 실측 난이도 분류 후 등록, Easy `.pdf`/스캔 악보는 `scripts/gen_easy_midi.mjs` 방식 또는 MuseScore로 MIDI 변환 후 등록

---

## 3. 확보한 MIDI / 악보 파일

### 워크스페이스 원본 (`E:\프로그램\MIDI연습\`)
- `Kikujiro - Summer (Easy).mid` (`4,100 bytes`, G장조 4/4, 96 BPM, 479음, 127.5초) — 스캔 악보 2장(`스캔_20270101.png`, `스캔_20270101 (2).png`, 리코더쌤 편곡) 변환
- `Kikujiro - Summer.mid` (`9,482 bytes`, `MThd`, Format 1, 2 Tracks, PPQN 256, SHA-256 앞자리 `2A4D58334C85`) — BitMidi (Ichigo's `pierules321` 버전과 동일 파일)
- `Kikujiro - Summer (full version - illinattta).mid` (`13,828 bytes`, `MThd`, SHA-256 앞자리 `7368EC2F5413`) — Ichigo's Sheet Music
- `Kikujiro - Summer (full version - illinattta).pdf` (`145,062 bytes`, `%PDF`, SHA-256 앞자리 `EB5AB3854A81`) — Ichigo's Sheet Music
- `DJ Okawari - Flower Dance.mid` (`16,047 bytes`, B장조, 80→101 BPM, 2트랙 2,392음) — Kivo 피아노 편곡 원본

### 앱 번들 (`public/midi/`)
- `public/midi/kikujiro-summer-easy.mid` (`4,100 bytes`) — 키쿠지로의 여름 Easy
- `public/midi/kikujiro-summer-full.mid` (`13,828 bytes`) — 키쿠지로의 여름 풀 버전
- `public/midi/kikujiro-summer.mid` (`9,482 bytes`) — 키쿠지로의 여름 일반
- `public/midi/howls-merry-go-round-easy.mid` (`2,620 bytes`, 1트랙 278음, 98 BPM) — 하울의 움직이는 성 인생의 회전목마 Easy 단선율 (Ichigo's Sheet Music `#3372`)
- `public/midi/howls-merry-go-round-piano.mid` (`16,507 bytes`, 2트랙 2,488음, 136 BPM) — 하울의 움직이는 성 인생의 회전목마 피아노 (Ichigo's Sheet Music `#3624`)
- `public/midi/totoro-main-easy.mid` (`16,744 bytes`, 3트랙 1,409음, 120 BPM) — 이웃집 토토로 메인 테마 Easy C장조 (Ichigo's Sheet Music `#3319`)
- `public/midi/spirited-away-itsumo-easy.mid` (`3,446 bytes`, 1트랙 511음, 120 BPM) — 센과 치히로의 행방불명 언제나 몇 번이라도 Easy 단선율 (Ichigo's Sheet Music `#2297`)
- `public/midi/spirited-away-inochi-easy.mid` (`3,545 bytes`, 1트랙 379음, 90 BPM) — 센과 치히로의 행방불명 생명의 이름 Easy 단선율 (Ichigo's Sheet Music `#4627`)
- `public/midi/kiki-ocean-view-easy.mid` (`7,168 bytes`, 1트랙 689음, 98 BPM) — 마녀 배달부 키키 바다가 보이는 마을 Easy 단선율 (Ichigo's Sheet Music `#4071`)
- `public/midi/laputa-carrying-you-easy.mid` (`1,576 bytes`, 1트랙 159음, 96 BPM, A단조) — 천공의 성 라퓨타 너를 태우고 Easy 단선율 (`#747` -3반음 이조·오른손 멜로디 추출)
- `public/midi/laputa-carrying-you-piano.mid` (`3,328 bytes`, 2트랙 356음, 96 BPM, C단조) — 천공의 성 라퓨타 너를 태우고 피아노 (Ichigo's Sheet Music `#747`)
- `public/midi/totoro-sanpo-easy.mid` (`4,689 bytes`, 1트랙 310음, 120 BPM) — 이웃집 토토로 산책 Easy 단선율 (Ichigo's Sheet Music `#3287`)
- `public/midi/totoro-kaze-no-toori-michi.mid` (`6,701 bytes`, 1트랙 763음, 96 BPM) — 이웃집 토토로 바람이 지나가는 길 피아노 (Ichigo's Sheet Music `#873`)
- `public/midi/nausicaa-requiem.mid` (`4,777 bytes`, 1트랙 543음, 102 BPM) — 바람계곡의 나우시카 레퀴엠 피아노 (Ichigo's Sheet Music `#779`)
- `public/midi/spirited-away-sixth-station.mid` (`5,450 bytes`, 1트랙 599음, 75 BPM) — 센과 치히로 6번째 역 피아노 (Ichigo's Sheet Music `#1650`)
- `public/midi/mononoke-hime.mid` (`6,752 bytes`, 2트랙 745음, 96 BPM) — 모노노케 히메 피아노 (Ichigo's Sheet Music `#809`)
- `public/midi/mononoke-ashitaka-and-san.mid` (`7,092 bytes`, 1트랙 826음, 76 BPM, C장조) — 모노노케 히메 아시타카와 산 피아노 (Ichigo's Sheet Music `#804`)
- `public/midi/porco-rosso-bygone-days.mid` (`13,054 bytes`, 2트랙 1,769음, 72 BPM) — 붉은 돼지 돌아갈 수 없는 날들 콘서트 피아노 (Ichigo's Sheet Music `#4861`)
- `public/midi/zelda-song-of-storms.mid` (`1,208 bytes`, 1트랙 125음) — 폭풍의 노래 Easy 단선율 (BitMidi `#112983`)
- `public/midi/zelda-song-of-storms-full.mid` (`7,627 bytes`, 2트랙 844음) — 폭풍의 노래 풀 버전 (BitMidi `#101406`)
- `public/midi/zelda-sarias-song.mid` (`12,353 bytes`, 2트랙 1,404음) — 사리아의 노래 (BitMidi `#112981`)
- `public/midi/zelda-lullaby.mid` (`1,773 bytes`, 3트랙 178음) — 젤다의 자장가 (BitMidi `#112988`)
- `public/midi/zelda-song-of-time.mid` (`364 bytes`, 17음, 62 BPM) — 시간의 노래 Easy 단선율 (BitMidi `#112984` / Ichigo's `#1405`)
- `public/midi/zelda-minuet-of-forest.mid` (`847 bytes`, 1트랙 74음, 100 BPM) — 숲의 미뉴에트 Easy 단선율 (BitMidi `#112977`)
- `public/midi/zelda-nocturne-of-shadow.mid` (`1,077 bytes`, 1트랙 54음, 88 BPM) — 어둠의 녹턴 Easy 단선율 (BitMidi `#112979`)
- `public/midi/zelda-gerudo-valley.mid` (`49,359 bytes`, 9트랙 5,616음) — 게루도 계곡 (BitMidi `#112968`)
- `public/midi/mario-main-easy.mid` (`901 bytes`, 2트랙 110음, 112 BPM) — 슈퍼 마리오 브라더스 메인 테마 Easy 단음 반주 (BitMidi `#98192`)
- `public/midi/mario-main-lh-easy.mid` (`1,182 bytes`, 2트랙 154음, 112 BPM) — 슈퍼 마리오 브라더스 메인 테마 Easy 왼손 코드 (BitMidi `#98191`)
- `public/midi/mario-underground.mid` (`827 bytes`, 2트랙 90음, 110 BPM) — 슈퍼 마리오 브라더스 지하 테마 Easy (BitMidi `#98096`)
- `public/midi/mario-starman.mid` (`505 bytes`, 2트랙 50음, 140 BPM) — 슈퍼 마리오 브라더스 스타맨 Easy (BitMidi `#98095`)
- `public/midi/mario-overworld.mid` (`2,942 bytes`, 1트랙 208음, 150 BPM) — 슈퍼 마리오 브라더스 지상 테마 (BitMidi `#98189`)
- `public/midi/mario-underwater.mid` (`3,931 bytes`, 2트랙 390음, 220 BPM) — 슈퍼 마리오 브라더스 수중 테마 (BitMidi `#98160`)
- `public/midi/mario64-title-easy.mid` (`2,792 bytes`, 2트랙 288음, 175 BPM) — 슈퍼 마리오 64 타이틀 Easy 피아노 (BitMidi `#98146`)
- `public/midi/mario64-dire-dire-docks.mid` (`9,364 bytes`, 1트랙 788음, 136 BPM) — 슈퍼 마리오 64 Dire, Dire Docks (BitMidi `#98128`)
- `public/midi/flower-dance-easy.mid` (`10,341 bytes`, 1트랙 1,241음, 80→101 BPM, C장조) — DJ Okawari Flower Dance Easy 단선율 (원곡 +1반음 이조, 오른손 멜로디 추출)
- `public/midi/flower-dance-piano.mid` (`16,047 bytes`, 2트랙 2,392음, 80→101 BPM, B장조) — DJ Okawari Flower Dance 원곡 피아노 (Kivo 편곡)

> **참고**: 저장소가 Public인 경우 저작권이 있는 곡의 MIDI 파일이 외부에 공개되므로, 개인 연습용으로만 사용할 때는 저장소를 Private으로 전환하거나 `public/midi/` 대신 로컬에서 드래그 앤 드롭으로 열어 사용하는 것을 권장합니다.

---

## 4. 코드 변경 사항

### `src/App.tsx` · `src/lib/bundledCatalog.ts` · `src/components/SongLibraryModal.tsx` · `src/lib/songMeta.ts`
- `src/lib/bundledCatalog.ts`에 `BUNDLED_MIDI_SONGS` 카탈로그(총 **36곡**, BPM·음표 수·트랙 수·길이 메타데이터 포함) 분리 — 초기 렌더링 즉시 전체 40곡 표시(0ms)
- **온디맨드 지연 로딩 + 캐시**: 초기 마운트 시 36곡을 순차 `fetch`하던 지연 제거 → 곡 클릭 시 해당 MIDI 1개만 즉시 `fetch`·파싱 후 메모리 캐시
- 곡 선택 UI를 `<select>` 드롭다운에서 **연습 곡 라이브러리 모달(`SongLibraryModal`)**로 개편:
  - 그룹 탭(`전체 / 키쿠지로의 여름 / 지브리 OST / 젤다의 전설 / 슈퍼 마리오 / 뉴에이지 · 피아노 / 기본 샘플 / 업로드한 곡`)
  - 난이도 필터(`입문 / 초급 / 중급 / 고급`) + 실시간 곡명 검색 + 다열 카드 그리드(BPM·음표 수·트랙 수·연주 시간 표시)
- `vite.config.ts`에 `base: './'`가 설정되어 있어 로컬 개발 서버와 GitHub Pages 하위 경로(`/piano-lesson/`) 모두 정상 동작

### 난이도 선정 기준 (4단계 MIDI 실측 기준)

단순 음표 수나 파일명(`Easy`)이 아니라 `@tonejs/midi`로 **동시 타건 비율(polyphony), 최대 화음 수, 양손 동시 비율, 검은건반 비율, 낮은음자리표(왼손)·C4 보표 교차 비중, 빠른 음표 비율(160ms 미만), 옥타브 도약, 음역(반음 폭)**을 실측해 분류합니다.

| 난이도 | 판정 기준 | 내장 곡 (36곡 + 기본 샘플 4곡) |
| --- | --- | --- |
| **입문** | **느리고 편안한 오른손 단선율(화음 0% · 빠른 음 0% · 검은건반 ≤ 8%)** · 좁은 음역(≤ 24반음) | 라퓨타 **너를 태우고 (A단조 Easy)**, 젤다 **시간의 노래**, 치히로 **생명의 이름 (Easy)** *(+ 다장조 기초 연습)* |
| **초급** | 빠른 단선율 · 조표/C4 보표 교차 단선율, 또는 가벼운 2음·양손(동시 ≤ 25%) 곡 | 키쿠지로 **Summer (Easy)**, 치히로 **언제나 몇 번이라도 (Easy)**, 하울 **인생의 회전목마 (Easy)**, 토토로 **산책 (Easy)**, 키키 **바다가 보이는 마을 (Easy)**, 젤다 **어둠의 녹턴** · **젤다의 자장가**, 마리오 **지상 테마** · **메인 테마 (단음 반주)** *(+ 작은 별 · 환희의 송가)* |
| **중급** | 본격 양손 동시 연주(35~70%) · 3~5음 화음 · 고속 단선율(79%) 또는 낮은음자리표 옥타브 도약 | 라퓨타 **너를 태우고 (Piano)**, 나우시카 **레퀴엠**, 치히로 **6번째 역**, **모노노케 히메**, 토토로 **바람이 지나가는 길**, 젤다 **숲의 미뉴에트** · **폭풍의 노래 (Short)**, 마리오 **지하 테마** · **메인 테마 (왼손 코드)** · **스타맨** · **수중 테마** · **마리오 64 타이틀** · **Dire, Dire Docks**, **Flower Dance (C장조 Easy)** *(+ 엘리제를 위하여)* |
| **고급** | 대곡 · 4~8음 밀집 화음 · 넓은 음역(52~72반음) · 고속 양손 연주 | 키쿠지로 **Summer** · **Summer (풀 버전)**, 모노노케 **아시타카와 산**, **토토로 메인 테마**, 붉은 돼지 **돌아갈 수 없는 날들**, 하울 **인생의 회전목마 (Piano)**, 젤다 **폭풍의 노래 (풀 버전)** · **사리아의 노래** · **게루도 계곡**, **Flower Dance (원곡 Piano)** |

---

## 5. 실행 / 빌드 / 배포 명령어

### 실행 / 빌드 / Easy MIDI 재생성

```powershell
# 의존성 설치
npm install

# 로컬 개발 서버 실행 (http://localhost:5173/)
npm run dev

# 타입 체크 & 프로덕션 빌드 (dist/)
npm run build

# 스캔 기반 Easy MIDI 재생성 (마디 수정 후 실행)
node scripts/gen_easy_midi.mjs

# VocaLoader 등 UST 보컬 멜로디 → 단선율 Easy MIDI 변환
node scripts/ust_to_midi.mjs --input "<파일.ust>" --output "public/midi/<출력.mid>" --transpose 12 --key G --max-rest-bars 1
```

### Git 원격 구성
- `origin`: `https://github.com/jaewonskim/piano-lesson.git`
- `upstream`: `https://github.com/myroot/piano-lesson.git`

### GitHub Pages 배포
- 워크플로 파일: `.github/workflows/deploy.yml`
- `main` 브랜치 push 또는 `workflow_dispatch` 시 `dist/`를 빌드해 GitHub Pages(`build_type: workflow`)로 자동 배포
- 배포 URL: `https://jaewonskim.github.io/piano-lesson/`

---

## 6. 변경 이력

| 커밋 | 내용 |
| --- | --- |
| `6f46e2a` | `myroot/piano-lesson` 기반 로컬 포팅, `Kikujiro - Summer` 일반/풀 버전 MIDI 번들 추가 (`src/App.tsx`, `public/midi/`) |
| `eea6028` | `WORKLOG.md` 초기 작성 및 GitHub Pages 활성화/배포 (`build_type: workflow`, run `53110380432` 성공) |
| `3d7e80d` | 스캔 악보 2장(리코더쌤 편곡) 변환 → `Kikujiro - Summer (Easy).mid` 추가 및 `WORKLOG.md` 갱신 |
| `9cc8399` | `scripts/gen_easy_midi.mjs` 저장소 편입(재생성 가능화) 및 변경 이력/인계 가이드 보강 |
| `8623be4` | 젤다의 전설 Ocarina of Time MIDI 5곡 추가 (폭풍의 노래 Easy/풀, 사리아의 노래, 젤다의 자장가, 게루도 계곡) |
| `a6265c2` | 하울의 움직이는 성 인생의 회전목마 Easy 단선율 / 피아노 2종 추가 |
| `28f270e` | 젤다의 전설 시간의 노래 Easy 단선율 추가 |
| `6b969e7` | 지브리 Easy 4곡 추가 (이웃집 토토로, 센과 치히로의 행방불명 2곡, 마녀 배달부 키키) |
| `f1c5203` | `WORKLOG.md` 내장 곡 15곡 요약 및 변경 이력 최종 동기화 |
| `5f3befb` | 슈퍼 마리오 8곡 + 젤다 워프곡 2곡(숲의 미뉴에트, 어둠의 녹턴) 추가, 난이도 태그(`[입문]~[고급]`) 및 `<optgroup>` 그룹 선택 UI 적용 |
| `675f6cc` | K-POP MIDI 참고 사이트(MuseScore, `DBraun/kpop_midi`) 추가 |
| `7c70aa0` | 곡 선택 드롭다운을 **연습 곡 라이브러리 모달**(`SongLibraryModal`)로 개편 — 그룹 탭·난이도 필터·실시간 검색·다열 카드 그리드 적용 |
| `c79c368` | 전 곡 MIDI 실측 기반 4단계 난이도 재선정 및 난이도 기준표 `WORKLOG.md` 반영 |
| `c186c22` | **VocaLoader** 참고 사이트 및 곡 확보·변환 워크플로 문서화, `scripts/ust_to_midi.mjs` 추가 및 **Vaundy — 踊り子 (Easy 단선율)** 등록 |
| `115e0bb` | `vaundy-odoriko-easy.mid` 삭제 (보컬 단선율 반복 과다, `ust_to_midi.mjs` 도구·가이드는 유지) |
| `2ab3c34` | **DJ Okawari — Flower Dance** 2종 추가 (`C장조 Easy 단선율` + `원곡 Piano B장조`, `뉴에이지 · 피아노` 그룹) |
| `369879c` | MIDI 오류 복구 기능 추가 (`useWebMidi.recover()`, 상단 원클릭 `복구` 버튼, 모달 원인별 안내) |
| `644696d` | `Platform dependent initialization failed` 자동 복구 감지 추가 — 케이블 분리 시 자동으로 `장치 대기 중` 진입 후 재연결 자동 인식 |
| `9f40be3` | 그룹명 `젤다의 전설 OoT` → `젤다의 전설`로 정리 |
| `fc8d742` | 지브리 OST 9곡 추가 (라퓨타 너를 태우고 Easy/Piano, 토토로 산책/바람이 지나가는 길, 나우시카 레퀴엠, 치히로 6번째 역, 모노노케 히메/아시타카와 산, 붉은 돼지 돌아갈 수 없는 날들) — 총 36곡 |
| `d1f6713` | 전 곡 난이도 재점검(빠른 음표·낮은음자리표·C4 보표 교차·옥타브 도약 반영) — 5곡 상향 조정 |
| `460fc35` | 초기 곡 로딩 딜레이 제거 — `src/lib/bundledCatalog.ts` 정적 카탈로그 분리 및 클릭 시 온디맨드 지연 로딩·캐시 적용 |

---

## 7. 이어서 작업할 아이디어 (TODO)

- [x] 곡 선택 드롭다운을 `<optgroup>`으로 그룹화 (`키쿠지로 / 지브리 / 젤다 / 슈퍼 마리오 / 기본 샘플 / 업로드한 곡`)
- [ ] `kikujiro-summer-easy.mid` 직접 연주 점검 (특히 `11·19·38·46`마디 잇단음표, `22~23`마디, `50`마디 리듬/음높이) → 수정 필요 시 `scripts/gen_easy_midi.mjs` 편집 후 `node scripts/gen_easy_midi.mjs` 실행
- [ ] 앱 초기 실행 시 기본 선택 곡을 `키쿠지로의 여름 — Summer (Easy)` 또는 원하는 곡으로 자동 지정
- [ ] 재생 속도(템포 배율) 조절 및 구간 반복(A-B 루프) 기능 추가 검토
- [ ] `The Rain` 등 추가 곡 확장 (필요 시)
- [ ] 원본 저장소(`upstream`) 업데이트 동기화 시 `git fetch upstream` 후 병합 검토
- [ ] 저장소 공개 범위(Public/Private) 및 저작권 MIDI 포함 여부 최종 점검
