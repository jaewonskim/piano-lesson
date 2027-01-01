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

---

## 3. 확보한 MIDI / 악보 파일

### 워크스페이스 원본 (`E:\프로그램\MIDI연습\`)
- `Kikujiro - Summer (Easy).mid` (`4,100 bytes`, G장조 4/4, 96 BPM, 479음, 127.5초) — 스캔 악보 2장(`스캔_20270101.png`, `스캔_20270101 (2).png`, 리코더쌤 편곡) 변환
- `Kikujiro - Summer.mid` (`9,482 bytes`, `MThd`, Format 1, 2 Tracks, PPQN 256, SHA-256 앞자리 `2A4D58334C85`) — BitMidi (Ichigo's `pierules321` 버전과 동일 파일)
- `Kikujiro - Summer (full version - illinattta).mid` (`13,828 bytes`, `MThd`, SHA-256 앞자리 `7368EC2F5413`) — Ichigo's Sheet Music
- `Kikujiro - Summer (full version - illinattta).pdf` (`145,062 bytes`, `%PDF`, SHA-256 앞자리 `EB5AB3854A81`) — Ichigo's Sheet Music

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
- `public/midi/zelda-song-of-storms.mid` (`1,208 bytes`, 1트랙 125음) — 폭풍의 노래 Easy 단선율 (BitMidi `#112983`)
- `public/midi/zelda-song-of-storms-full.mid` (`7,627 bytes`, 2트랙 844음) — 폭풍의 노래 풀 버전 (BitMidi `#101406`)
- `public/midi/zelda-sarias-song.mid` (`12,353 bytes`, 2트랙 1,404음) — 사리아의 노래 (BitMidi `#112981`)
- `public/midi/zelda-lullaby.mid` (`1,773 bytes`, 3트랙 178음) — 젤다의 자장가 (BitMidi `#112988`)
- `public/midi/zelda-song-of-time.mid` (`364 bytes`, 17음, 62 BPM) — 시간의 노래 Easy 단선율 (BitMidi `#112984` / Ichigo's `#1405`)
- `public/midi/zelda-gerudo-valley.mid` (`49,359 bytes`, 9트랙 5,616음) — 게루도 계곡 (BitMidi `#112968`)

> **참고**: 저장소가 Public인 경우 저작권이 있는 곡의 MIDI 파일이 외부에 공개되므로, 개인 연습용으로만 사용할 때는 저장소를 Private으로 전환하거나 `public/midi/` 대신 로컬에서 드래그 앤 드롭으로 열어 사용하는 것을 권장합니다.

---

## 4. 코드 변경 사항

### `src/App.tsx`
- `BUNDLED_MIDI_SONGS` 상수 추가 (총 **15곡** 자동 등록):
  - **키쿠지로의 여름 (3곡):** Summer (Easy, 스캔 변환), Summer (풀 버전), Summer
  - **지브리 OST (6곡):** 하울의 움직이는 성(Easy/Piano), 이웃집 토토로(Easy C장조), 센과 치히로의 행방불명(언제나 몇 번이라도 Easy / 생명의 이름 Easy), 마녀 배달부 키키(바다가 보이는 마을 Easy)
  - **젤다의 전설 OoT (6곡):** 폭풍의 노래(Easy/풀), 사리아의 노래, 젤다의 자장가, 시간의 노래(Easy), 게루도 계곡
- 마운트 시 `useEffect`에서 `fetch` + `parseMidiArrayBuffer`로 위 MIDI 파일들을 파싱해 곡 목록(`library`) 맨 앞에 자동 등록 (중복 등록 방지)
- `vite.config.ts`에 `base: './'`가 설정되어 있어 로컬 개발 서버와 GitHub Pages 하위 경로(`/piano-lesson/`) 모두 정상 동작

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
| _(이번 커밋)_ | `WORKLOG.md` 내장 곡 15곡 요약 및 변경 이력 최종 동기화 |

---

## 7. 이어서 작업할 아이디어 (TODO)

- [ ] 곡 선택 드롭다운을 `<optgroup>`으로 그룹화 (`키쿠지로 / 지브리 / 젤다 / 기본 샘플`)
- [ ] `kikujiro-summer-easy.mid` 직접 연주 점검 (특히 `11·19·38·46`마디 잇단음표, `22~23`마디, `50`마디 리듬/음높이) → 수정 필요 시 `scripts/gen_easy_midi.mjs` 편집 후 `node scripts/gen_easy_midi.mjs` 실행
- [ ] 앱 초기 실행 시 기본 선택 곡을 `키쿠지로의 여름 — Summer (Easy)` 또는 원하는 곡으로 자동 지정
- [ ] 재생 속도(템포 배율) 조절 및 구간 반복(A-B 루프) 기능 추가 검토
- [ ] `The Rain` 등 추가 곡 확장 (필요 시)
- [ ] 원본 저장소(`upstream`) 업데이트 동기화 시 `git fetch upstream` 후 병합 검토
- [ ] 저장소 공개 범위(Public/Private) 및 저작권 MIDI 포함 여부 최종 점검
